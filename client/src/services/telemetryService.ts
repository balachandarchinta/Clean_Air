import type { AirTelemetry, HourlyAqiPoint, ReverseGeocodeResult } from '../types/cleanair';
import { findNearestPreset } from '../utils/geo';
import { sanitizeText } from '../utils/sanitize';
import {
  applySimulatedSmog,
  buildFallbackHourly,
  buildRegionalFallbackTelemetry,
  determineDominantPollutant,
} from '../utils/telemetryFallback';
import { roundCoordKey, TtlCache } from '../utils/ttlCache';

export { applySimulatedSmog, buildRegionalFallbackTelemetry };

const TEN_MINUTES_MS = 10 * 60 * 1000;
const telemetryCache = new TtlCache<AirTelemetry>(TEN_MINUTES_MS, 50);
const geocodeCache = new TtlCache<{ label: string; neighborhood: string; city: string }>(
  TEN_MINUTES_MS,
  50
);

export function clearTelemetryCaches(): void {
  telemetryCache.clear();
  geocodeCache.clear();
}

interface OpenMeteoAirResponse {
  current?: {
    us_aqi?: number;
    pm2_5?: number;
    pm10?: number;
    nitrogen_dioxide?: number;
    ozone?: number;
  };
  hourly?: {
    time?: string[];
    us_aqi?: Array<number | null>;
    pm2_5?: Array<number | null>;
  };
}

interface OpenMeteoWeatherResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
  };
}

interface NominatimResponse {
  address?: {
    suburb?: string;
    neighbourhood?: string;
    quarter?: string;
    city_district?: string;
    city?: string;
    town?: string;
    state_district?: string;
    state?: string;
  };
}

function combineAbortSignals(externalSignal?: AbortSignal, timeoutMs = 7000): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(new Error('Request timeout')), timeoutMs);

  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      window.clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

function parseOpenMeteoHourly(
  aqData: OpenMeteoAirResponse,
  fallbackAqi: number,
  fallbackPm25: number
): HourlyAqiPoint[] {
  const times = aqData.hourly?.time ?? [];
  const hourlyAqi = aqData.hourly?.us_aqi ?? [];
  const hourlyPm25 = aqData.hourly?.pm2_5 ?? [];

  if (times.length < 12) {
    return buildFallbackHourly(fallbackAqi, fallbackPm25);
  }

  return times.slice(0, 24).map((iso, idx) => {
    const hourMatch = iso.match(/T(\d{2}:\d{2})/);
    return {
      isoTime: iso,
      hourLabel: hourMatch?.[1] ?? `${String(idx).padStart(2, '0')}:00`,
      usAqi: Math.round(hourlyAqi[idx] ?? fallbackAqi),
      pm25: Math.round((hourlyPm25[idx] ?? fallbackPm25) * 10) / 10,
    };
  });
}

export async function fetchAirTelemetry(
  lat: number,
  lon: number,
  localityLabel: string,
  signal?: AbortSignal
): Promise<AirTelemetry> {
  const cacheKey = roundCoordKey(lat, lon, 3);
  const cached = telemetryCache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      locality: localityLabel,
      source: 'cached',
      isSimulated: false,
      staleNote: 'Served from 10-minute local TTL cache to minimize bandwidth & API calls.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return buildRegionalFallbackTelemetry(
      lat,
      lon,
      localityLabel,
      'Offline mode detected — showing regional fallback telemetry.'
    );
  }

  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    '&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5&forecast_days=1&timezone=auto';

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    '&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=auto';

  const { signal: combinedSignal, cleanup } = combineAbortSignals(signal, 6500);

  try {
    const [aqRes, weatherRes] = await Promise.all([
      fetch(aqUrl, { signal: combinedSignal }),
      fetch(weatherUrl, { signal: combinedSignal }),
    ]);

    if (!aqRes.ok || !weatherRes.ok) {
      throw new Error(`Open-Meteo HTTP ${aqRes.status}/${weatherRes.status}`);
    }

    const aqData = (await aqRes.json()) as OpenMeteoAirResponse;
    const weatherData = (await weatherRes.json()) as OpenMeteoWeatherResponse;

    const pm25 = aqData.current?.pm2_5 ?? 35;
    const pm10 = aqData.current?.pm10 ?? 65;
    const no2 = aqData.current?.nitrogen_dioxide ?? 28;
    const o3 = aqData.current?.ozone ?? 42;
    const usAqi = aqData.current?.us_aqi ?? Math.round(pm25 * 2.4);

    const telemetry: AirTelemetry = {
      locality: localityLabel,
      lat,
      lon,
      usAqi: Math.round(usAqi),
      pm25: Math.round(pm25 * 10) / 10,
      pm10: Math.round(pm10 * 10) / 10,
      no2: Math.round(no2 * 10) / 10,
      o3: Math.round(o3 * 10) / 10,
      dominantPollutant: determineDominantPollutant(pm25, pm10, no2, o3),
      temperatureC: Math.round((weatherData.current?.temperature_2m ?? 26) * 10) / 10,
      humidityPct: Math.round(weatherData.current?.relative_humidity_2m ?? 60),
      windKmh: Math.round((weatherData.current?.wind_speed_10m ?? 9) * 10) / 10,
      hourly: parseOpenMeteoHourly(aqData, usAqi, pm25),
      fetchedAt: new Date().toISOString(),
      source: 'live',
      isSimulated: false,
    };

    telemetryCache.set(cacheKey, telemetry);
    return telemetry;
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    return buildRegionalFallbackTelemetry(
      lat,
      lon,
      localityLabel,
      'Upstream Open-Meteo unreachable or timed out — displaying regional fallback profile.'
    );
  } finally {
    cleanup();
  }
}

export async function reverseGeocodeCoords(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<ReverseGeocodeResult> {
  const key = roundCoordKey(lat, lon, 3);
  const cached = geocodeCache.get(key);
  if (cached) {
    return { ...cached, source: 'cached' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const nearest = findNearestPreset(lat, lon);
    return {
      label: `Near ${nearest.city} (${lat.toFixed(3)}, ${lon.toFixed(3)})`,
      neighborhood: nearest.neighborhood,
      city: nearest.city,
      source: 'fallback',
    };
  }

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&zoom=14&addressdetails=1`;
  const { signal: combinedSignal, cleanup } = combineAbortSignals(signal, 5000);

  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: combinedSignal,
    });

    if (!res.ok) {
      throw new Error(`Nominatim HTTP ${res.status}`);
    }

    const data = (await res.json()) as NominatimResponse;
    const addr = data.address;
    const neighborhood = sanitizeText(
      addr?.neighbourhood ??
        addr?.suburb ??
        addr?.quarter ??
        addr?.city_district ??
        'Local Area',
      60
    );
    const city = sanitizeText(
      addr?.city ?? addr?.town ?? addr?.state_district ?? addr?.state ?? 'Urban Zone',
      60
    );

    const label = neighborhood !== city ? `${city} – ${neighborhood}` : city;
    const result = { label, neighborhood, city };
    geocodeCache.set(key, result);
    return { ...result, source: 'nominatim' };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    const nearest = findNearestPreset(lat, lon);
    return {
      label: `GPS Zone (${lat.toFixed(3)}, ${lon.toFixed(3)})`,
      neighborhood: nearest.neighborhood,
      city: nearest.city,
      source: 'fallback',
    };
  } finally {
    cleanup();
  }
}

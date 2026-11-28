import type { AirTelemetry, DominantPollutant, HourlyAqiPoint } from '../types/cleanair';
import { findNearestPreset } from '../utils/geo';
import { sanitizeText } from '../utils/sanitize';
import { roundCoordKey, TtlCache } from '../utils/ttlCache';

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

export function getTelemetryCacheSize(): number {
  return telemetryCache.size();
}

function determineDominantPollutant(
  pm25: number,
  pm10: number,
  no2: number,
  o3: number
): DominantPollutant {
  const ratios: Array<{ key: DominantPollutant; score: number }> = [
    { key: 'PM2.5', score: pm25 / 35.4 },
    { key: 'PM10', score: pm10 / 154 },
    { key: 'NO2', score: no2 / 100 },
    { key: 'O3', score: o3 / 140 },
  ];
  ratios.sort((a, b) => b.score - a.score);
  return ratios[0]?.key ?? 'PM2.5';
}

function buildFallbackHourly(baselineAqi: number, baselinePm25: number): HourlyAqiPoint[] {
  // Diurnal Indian urban winter-smog curve: morning inversion peak (06-09), afternoon dip (13-16), late evening rise
  const multipliers = [
    1.08, 1.1, 1.12, 1.15, 1.18, 1.22, 1.32, 1.36, 1.28, 1.12, 0.96, 0.84,
    0.76, 0.71, 0.69, 0.72, 0.82, 0.95, 1.1, 1.22, 1.26, 1.22, 1.16, 1.12,
  ];
  const baseDate = new Date();
  baseDate.setMinutes(0, 0, 0);

  return multipliers.map((mult, hour) => {
    const dt = new Date(baseDate.getTime());
    dt.setHours(hour);
    const hourLabel = `${String(hour).padStart(2, '0')}:00`;
    return {
      isoTime: dt.toISOString(),
      hourLabel,
      usAqi: Math.min(480, Math.max(18, Math.round(baselineAqi * mult))),
      pm25: Math.round(baselinePm25 * mult * 10) / 10,
    };
  });
}

export function buildRegionalFallbackTelemetry(
  lat: number,
  lon: number,
  localityOverride?: string,
  staleNote = 'Offline / API unavailable — displaying verified regional fallback profile.'
): AirTelemetry {
  const nearest = findNearestPreset(lat, lon);
  const locality = localityOverride ?? nearest.label;
  const hourly = buildFallbackHourly(nearest.baselineAqi, nearest.baselinePm25);

  return {
    locality,
    lat,
    lon,
    usAqi: nearest.baselineAqi,
    pm25: nearest.baselinePm25,
    pm10: nearest.baselinePm10,
    no2: nearest.baselineNo2,
    o3: nearest.baselineO3,
    dominantPollutant: determineDominantPollutant(
      nearest.baselinePm25,
      nearest.baselinePm10,
      nearest.baselineNo2,
      nearest.baselineO3
    ),
    temperatureC: nearest.baselineTempC,
    humidityPct: nearest.baselineHumidityPct,
    windKmh: nearest.baselineWindKmh,
    hourly,
    fetchedAt: new Date().toISOString(),
    source: 'offline-fallback',
    isSimulated: false,
    staleNote,
  };
}

/**
 * Creates a clearly-marked Severe Winter Smog simulation derived from current location.
 */
export function applySimulatedSmog(base: AirTelemetry): AirTelemetry {
  const simulatedHourly = buildFallbackHourly(265, 215).map((pt, idx) => {
    // Emphasize morning smog peak (06:00-09:00) and midday dispersion window (13:00-16:00)
    const factor = idx >= 6 && idx <= 8 ? 1.22 : idx >= 13 && idx <= 15 ? 0.78 : 1;
    return {
      ...pt,
      usAqi: Math.min(450, Math.round(pt.usAqi * factor)),
      pm25: Math.round(pt.pm25 * factor * 10) / 10,
    };
  });

  return {
    ...base,
    usAqi: 318,
    pm25: 268.4,
    pm10: 384.0,
    no2: 88.5,
    o3: 41.0,
    dominantPollutant: 'PM2.5',
    temperatureC: Math.min(base.temperatureC, 15.5),
    humidityPct: Math.max(base.humidityPct, 78),
    windKmh: 3.4,
    hourly: simulatedHourly,
    fetchedAt: new Date().toISOString(),
    source: 'simulated',
    isSimulated: true,
    staleNote:
      'Simulated Severe Smog Exercise active — not live sensor data. Exercises proactive alerts, ventilation windows, and AI guidance.',
  };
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

    const times = aqData.hourly?.time ?? [];
    const hourlyAqi = aqData.hourly?.us_aqi ?? [];
    const hourlyPm25 = aqData.hourly?.pm2_5 ?? [];

    const hourly: HourlyAqiPoint[] =
      times.length >= 12
        ? times.slice(0, 24).map((iso, idx) => {
            const hourMatch = iso.match(/T(\d{2}:\d{2})/);
            return {
              isoTime: iso,
              hourLabel: hourMatch?.[1] ?? `${String(idx).padStart(2, '0')}:00`,
              usAqi: Math.round(hourlyAqi[idx] ?? usAqi),
              pm25: Math.round((hourlyPm25[idx] ?? pm25) * 10) / 10,
            };
          })
        : buildFallbackHourly(usAqi, pm25);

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
      hourly,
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

interface NominatimResponse {
  display_name?: string;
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

export async function reverseGeocodeCoords(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<{
  label: string;
  neighborhood: string;
  city: string;
  source: 'nominatim' | 'cached' | 'fallback';
}> {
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
      headers: {
        Accept: 'application/json',
      },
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

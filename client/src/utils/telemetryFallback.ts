import type { AirTelemetry, DominantPollutant, HourlyAqiPoint } from '../types/cleanair';
import { findNearestPreset } from './geo';

// Diurnal Indian urban winter-smog curve: morning inversion peak (06-09), afternoon dip (13-16), evening rise
const DIURNAL_MULTIPLIERS: readonly number[] = [
  1.08, 1.1, 1.12, 1.15, 1.18, 1.22, 1.32, 1.36, 1.28, 1.12, 0.96, 0.84,
  0.76, 0.71, 0.69, 0.72, 0.82, 0.95, 1.1, 1.22, 1.26, 1.22, 1.16, 1.12,
];

export function determineDominantPollutant(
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

export function buildFallbackHourly(
  baselineAqi: number,
  baselinePm25: number
): HourlyAqiPoint[] {
  const baseDate = new Date();
  baseDate.setMinutes(0, 0, 0);

  return DIURNAL_MULTIPLIERS.map((mult, hour) => {
    const dt = new Date(baseDate.getTime());
    dt.setHours(hour);
    return {
      isoTime: dt.toISOString(),
      hourLabel: `${String(hour).padStart(2, '0')}:00`,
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

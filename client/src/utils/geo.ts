import type { PresetLocality } from '../types/cleanair';

const DELHI_PRESET: PresetLocality = {
  id: 'delhi-indirapuram',
  label: 'Delhi NCR – Indirapuram',
  city: 'Delhi NCR',
  neighborhood: 'Indirapuram',
  lat: 28.6415,
  lon: 77.3714,
  baselineAqi: 218,
  baselinePm25: 168,
  baselinePm10: 274,
  baselineNo2: 58,
  baselineO3: 39,
  baselineTempC: 19,
  baselineHumidityPct: 68,
  baselineWindKmh: 6,
};

export const PRESET_LOCALITIES: readonly PresetLocality[] = [
  {
    id: 'chennai-thiruvanmiyur',
    label: 'Chennai – Thiruvanmiyur',
    city: 'Chennai',
    neighborhood: 'Thiruvanmiyur',
    lat: 12.983,
    lon: 80.2594,
    baselineAqi: 84,
    baselinePm25: 27,
    baselinePm10: 54,
    baselineNo2: 24,
    baselineO3: 48,
    baselineTempC: 30,
    baselineHumidityPct: 72,
    baselineWindKmh: 14,
  },
  DELHI_PRESET,
  {
    id: 'bengaluru-indiranagar',
    label: 'Bengaluru – Indiranagar',
    city: 'Bengaluru',
    neighborhood: 'Indiranagar',
    lat: 12.9784,
    lon: 77.6408,
    baselineAqi: 96,
    baselinePm25: 33,
    baselinePm10: 66,
    baselineNo2: 34,
    baselineO3: 52,
    baselineTempC: 25,
    baselineHumidityPct: 58,
    baselineWindKmh: 11,
  },
  {
    id: 'mumbai-bandra',
    label: 'Mumbai – Bandra',
    city: 'Mumbai',
    neighborhood: 'Bandra',
    lat: 19.0596,
    lon: 72.8295,
    baselineAqi: 138,
    baselinePm25: 51,
    baselinePm10: 108,
    baselineNo2: 41,
    baselineO3: 44,
    baselineTempC: 29,
    baselineHumidityPct: 66,
    baselineWindKmh: 13,
  },
];

export const DEFAULT_PRESET: PresetLocality = DELHI_PRESET;

export function findPresetById(presetId: string): PresetLocality {
  return PRESET_LOCALITIES.find((preset) => preset.id === presetId) ?? DEFAULT_PRESET;
}

/**
 * Computes great-circle Haversine distance in meters between two WGS84 points.
 */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findNearestPreset(lat: number, lon: number): PresetLocality {
  let closest = DEFAULT_PRESET;
  let minDistance = Infinity;
  for (const preset of PRESET_LOCALITIES) {
    const dist = haversineMeters(lat, lon, preset.lat, preset.lon);
    if (dist < minDistance) {
      minDistance = dist;
      closest = preset;
    }
  }
  return closest;
}

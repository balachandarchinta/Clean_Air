import type {
  AirTelemetry,
  ForecastWindowSummary,
  HourlyAqiPoint,
  IaqHackCard,
  PersonaId,
} from '../types/cleanair';

export interface AqiSeverityMeta {
  level: 'Good' | 'Moderate' | 'Sensitive Groups' | 'Unhealthy' | 'Very Unhealthy' | 'Hazardous';
  badgeBg: string;
  badgeText: string;
  heroGradient: string;
  isProactiveAlert: boolean;
  plainEnglishSummary: string;
}

interface SeverityBand extends Omit<AqiSeverityMeta, 'plainEnglishSummary'> {
  maxAqi: number;
  buildSummary: (group: string) => string;
}

const PERSONA_FOCUS: Readonly<Record<PersonaId, string>> = {
  family: 'children and senior family members',
  commuter: 'daily outdoor commuters',
  student: 'students commuting and playing outdoors',
  workplace: 'commuting staff and office teams',
};

const AQI_SEVERITY_BANDS: readonly SeverityBand[] = [
  {
    maxAqi: 50,
    level: 'Good',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-900',
    heroGradient: 'from-emerald-900 via-emerald-800 to-teal-900',
    isProactiveAlert: false,
    buildSummary: (group) =>
      `Clean ambient air for ${group}. Great time for natural cross-ventilation and outdoor activity.`,
  },
  {
    maxAqi: 100,
    level: 'Moderate',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-950',
    heroGradient: 'from-teal-900 via-slate-800 to-slate-900',
    isProactiveAlert: false,
    buildSummary: (group) =>
      `Acceptable air overall, though sensitive ${group} should prefer side streets away from idling traffic.`,
  },
  {
    maxAqi: 150,
    level: 'Sensitive Groups',
    badgeBg: 'bg-orange-100',
    badgeText: 'text-orange-950',
    heroGradient: 'from-amber-900 via-orange-900 to-slate-900',
    isProactiveAlert: true,
    buildSummary: (group) =>
      `Elevated fine particles can irritate ${group}. Shift outdoor routines to the safest forecast window and limit roadside exposure.`,
  },
  {
    maxAqi: 200,
    level: 'Unhealthy',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-950',
    heroGradient: 'from-rose-900 via-red-900 to-slate-900',
    isProactiveAlert: true,
    buildSummary: (group) =>
      `Unhealthy smog for ${group}. Keep windows closed during peak hours, wet-mop indoors, and wear a snug N95 mask outdoors.`,
  },
  {
    maxAqi: 300,
    level: 'Very Unhealthy',
    badgeBg: 'bg-purple-100',
    badgeText: 'text-purple-950',
    heroGradient: 'from-purple-950 via-rose-950 to-slate-950',
    isProactiveAlert: true,
    buildSummary: (group) =>
      `Severe winter-smog risk for ${group}. Move workouts indoors, seal door drafts, and restrict outdoor outings to essentials with N95 protection.`,
  },
];

const HAZARDOUS_BAND: SeverityBand = {
  maxAqi: Infinity,
  level: 'Hazardous',
  badgeBg: 'bg-red-950',
  badgeText: 'text-red-50',
  heroGradient: 'from-red-950 via-rose-950 to-slate-950',
  isProactiveAlert: true,
  buildSummary: (group) =>
    `Emergency smog conditions for ${group}. Avoid outdoor exertion completely, seal indoor gaps, avoid indoor smoke sources, and wear N95/FFP2 masks if stepping out.`,
};

export function getAqiSeverityMeta(usAqi: number, persona: PersonaId): AqiSeverityMeta {
  const group = PERSONA_FOCUS[persona];
  const band = AQI_SEVERITY_BANDS.find((entry) => usAqi <= entry.maxAqi) ?? HAZARDOUS_BAND;

  return {
    level: band.level,
    badgeBg: band.badgeBg,
    badgeText: band.badgeText,
    heroGradient: band.heroGradient,
    isProactiveAlert: band.isProactiveAlert,
    plainEnglishSummary: band.buildSummary(group),
  };
}

/**
 * Analyzes 24-hour hourly AQI points using 3-hour rolling windows to determine:
 *  - Safest Outdoor / Ventilation Window (minimum average AQI)
 *  - Peak Smog Window (maximum average AQI)
 */
export function analyzeForecastWindows(hourly: HourlyAqiPoint[]): ForecastWindowSummary {
  if (hourly.length < 3) {
    return {
      safestStartIdx: 0,
      safestEndIdx: Math.max(0, hourly.length - 1),
      safestLabel: '13:00–16:00',
      safestAvgAqi: hourly[0]?.usAqi ?? 100,
      peakStartIdx: 0,
      peakEndIdx: Math.max(0, hourly.length - 1),
      peakLabel: '06:00–09:00',
      peakAvgAqi: hourly[0]?.usAqi ?? 150,
    };
  }

  const windowSize = 3;
  let safestStart = 0;
  let safestAvg = Infinity;
  let peakStart = 0;
  let peakAvg = -Infinity;

  for (let i = 0; i <= hourly.length - windowSize; i += 1) {
    let sum = 0;
    for (let j = i; j < i + windowSize; j += 1) {
      sum += hourly[j]?.usAqi ?? 0;
    }
    const avg = sum / windowSize;
    if (avg < safestAvg) {
      safestAvg = avg;
      safestStart = i;
    }
    if (avg > peakAvg) {
      peakAvg = avg;
      peakStart = i;
    }
  }

  const safestEnd = safestStart + windowSize - 1;
  const peakEnd = peakStart + windowSize - 1;

  const formatRange = (startIdx: number, endIdx: number): string => {
    const startLabel = hourly[startIdx]?.hourLabel ?? '13:00';
    const nextLabel = hourly[endIdx + 1]?.hourLabel ?? hourly[endIdx]?.hourLabel ?? '16:00';
    return `${startLabel}–${nextLabel}`;
  };

  return {
    safestStartIdx: safestStart,
    safestEndIdx: safestEnd,
    safestLabel: formatRange(safestStart, safestEnd),
    safestAvgAqi: Math.round(safestAvg),
    peakStartIdx: peakStart,
    peakEndIdx: peakEnd,
    peakLabel: formatRange(peakStart, peakEnd),
    peakAvgAqi: Math.round(peakAvg),
  };
}

/**
 * Generates low-cost Indoor Air Quality (IAQ) hacks & daily routines with
 * transparent personal exposure reduction vs. emissions avoided assumptions.
 */
export function buildIaqHacks(
  telemetry: AirTelemetry,
  persona: PersonaId,
  windows: ForecastWindowSummary
): IaqHackCard[] {
  const highSmog = telemetry.usAqi >= 151 || telemetry.isSimulated;

  return [
    {
      id: 'timed-cross-vent',
      title: 'Timed Cross-Ventilation Flush',
      timingBadge: `Best window: ${windows.safestLabel}`,
      actionSummary: highSmog
        ? `Keep windows shut during peak smog (${windows.peakLabel}). Flush rooms for 10–15 min during ${windows.safestLabel} when dispersion improves.`
        : `Open opposite windows for 20–30 min during ${windows.safestLabel} to clear indoor CO2 and kitchen VOCs at zero cost.`,
      costLabel: '₹0 Low-Cost Hack',
      estimatedExposureReduction: highSmog
        ? 'Est. 25–40% lower indoor PM2.5 infiltration vs. all-day open windows'
        : 'Est. 30–45% lower indoor CO2 & trapped cooking fumes',
      estimatedEmissionsAvoided: 'Saves ~0.2–0.4 kWh mechanical fan/AC load',
      assumptionsNote:
        'Estimate assumes standard urban apartment air-exchange rates; actual drop varies with wind direction and window seal.',
    },
    {
      id: 'wet-mopping',
      title: 'Wet-Mopping Instead of Dry Sweeping',
      timingBadge: 'Daily morning/evening routine',
      actionSummary:
        'Dry brooming kicks settled PM10 and fine soot back to breathing height. Wipe floors and window sills with a damp microfiber cloth.',
      costLabel: '₹0 Behavioral Switch',
      estimatedExposureReduction: 'Est. 20–35% fewer indoor dust resuspension spikes',
      estimatedEmissionsAvoided: 'Zero electricity required (replaces vacuuming)',
      assumptionsNote:
        'Household micro-environment estimate only; does not change ambient outdoor AQI.',
    },
    {
      id: 'draft-sealing',
      title: 'Door-Gap & Window Draft Sealing',
      timingBadge: `Critical during ${windows.peakLabel}`,
      actionSummary:
        persona === 'family'
          ? 'Place rolled damp towels or ₹150 silicone draft strips along bedroom and balcony door bottoms to shield children and seniors overnight.'
          : 'Seal exterior door gaps and roadside window frames with affordable weather-stripping tape before evening inversion sets in.',
      costLabel: '₹0–₹150 DIY Seal',
      estimatedExposureReduction: 'Est. 15–30% lower overnight indoor particle creep',
      estimatedEmissionsAvoided: 'Improves room thermal insulation (~0.3 kWh/day saved)',
      assumptionsNote:
        'Based on typical Indian balcony-door gap leakage; pair with brief daytime airing to avoid CO2 buildup.',
    },
    {
      id: 'kitchen-exhaust',
      title: 'Kitchen Exhaust Timing & Zero-Smoke Indoors',
      timingBadge: 'Start 2 min before cooking',
      actionSummary:
        'Run kitchen exhaust/chimney before heating oil and for 10 min after tadka/frying. Avoid indoor agarbatti, dhoop, or mosquito coils on smog days.',
      costLabel: '₹0 Habit Shift',
      estimatedExposureReduction: 'Est. 40–60% lower peak indoor cooking PM2.5',
      estimatedEmissionsAvoided: 'Eliminates ~10–20g indoor combustion soot',
      assumptionsNote:
        'Indoor combustion is often the #1 controllable home PM2.5 source; impacts household air only.',
    },
  ];
}

import { config } from '../../config.js';
import type { AirContextInput, MissionItem, PersonaId } from '../../types.js';
import { escapePromptDelimiters, sanitizePlainText } from '../../utils/sanitize.js';
import { callGeminiText, PERSONA_LABELS, SYSTEM_GUARDRAILS } from './geminiClient.js';

type PersonaMissionTemplate = Omit<MissionItem, 'persona' | 'adaptedForAqi'>;

const PERSONA_MISSIONS: Readonly<Record<PersonaId, PersonaMissionTemplate>> = {
  family: {
    id: 'family_smoke_free_home',
    title: 'Zero-Incense & Child/Senior Safe Play Check',
    description:
      'Skip indoor agarbatti/mosquito coils today, verify well-fitted N95 masks are ready for elders, and schedule child play indoors during peak traffic hours.',
    category: 'exposure',
    points: 30,
    estimatedExposureReduction: 'Est. 30–50% fewer indoor combustion spikes',
    estimatedEmissionsAvoided: 'Avoids ~15g indoor soot/smoke',
    impactScopeNote: 'Household protection estimate; actual reduction depends on room ventilation.',
  },
  commuter: {
    id: 'commuter_transit_shift',
    title: 'Swap 1 Solo Ride for Metro / Carpool / EV',
    description:
      'Replace one solo petrol/diesel commute leg with Metro, EV auto, or shared carpool and turn off engine at >30s red lights.',
    category: 'low_emission',
    points: 30,
    estimatedExposureReduction: 'Est. 15–20% lower cabin NO2 vs. open idling',
    estimatedEmissionsAvoided: 'Est. 0.8–1.4 kg CO2e & local tailpipe NOx avoided',
    impactScopeNote:
      'Participation & local emission avoidance; city AQI requires collective scale.',
  },
  student: {
    id: 'student_green_route',
    title: 'Side-Street Walk & Zero-Idle Campus Drop-off',
    description:
      'Take shaded residential lanes 100m away from main roads for campus travel and encourage zero engine idling at school/college gates.',
    category: 'low_emission',
    points: 30,
    estimatedExposureReduction: 'Est. 15–25% lower roadside PM2.5 & NO2',
    estimatedEmissionsAvoided: 'Est. 0.5 kg CO2e avoided vs. solo drop-off',
    impactScopeNote: 'Personal route exposure & local gate-emission reduction.',
  },
  workplace: {
    id: 'workplace_hybrid_huddle',
    title: 'Share Smog-Window Alert & Carpool Poll',
    description:
      'Post today’s safest commute window in your team channel and coordinate a 3-person carpool or remote option on high-AQI days.',
    category: 'community',
    points: 30,
    estimatedExposureReduction: 'Helps teammates shift trips out of peak smog',
    estimatedEmissionsAvoided: 'Est. 1.5–2.5 kg CO2e per shared commute',
    impactScopeNote: 'Tracks team participation points separately from municipal AQI trends.',
  },
};

function buildAirConditionMissions(
  ctx: AirContextInput,
  safeWin: string,
  peakWin: string,
  aqiRounded: number
): MissionItem[] {
  const { persona, locality } = ctx;
  const isHighSmog = ctx.usAqi >= 151 || ctx.isSimulated;

  if (isHighSmog) {
    return [
      {
        id: `smog_seal_${persona}`,
        title: 'Seal Drafts & Wet-Mop High-Traffic Rooms',
        description: `Keep roadside windows sealed during ${peakWin} peak smog in ${locality} and damp-mop floors instead of dry sweeping to avoid resuspending settled PM2.5.`,
        category: 'indoor_air',
        points: 30,
        estimatedExposureReduction: 'Est. 25–40% lower indoor PM2.5 resuspension',
        estimatedEmissionsAvoided: '0 kg direct CO2 (exposure shield)',
        impactScopeNote:
          'Personal household exposure reduction only; does not change ambient city AQI.',
        persona,
        adaptedForAqi: aqiRounded,
      },
      {
        id: `smog_window_flush_${persona}`,
        title: `Timed 12-Min Flush (${safeWin})`,
        description: `Open cross-ventilation briefly only during the forecasted safest window (${safeWin}) while running kitchen exhaust during cooking to keep indoor CO2 and particles balanced.`,
        category: 'exposure',
        points: 25,
        estimatedExposureReduction: 'Est. 15–25% lower peak particle ingress',
        estimatedEmissionsAvoided: 'Saves ~0.2 kWh purifier/AC load',
        impactScopeNote: 'Household micro-environment benefit based on 24h dispersion forecast.',
        persona,
        adaptedForAqi: aqiRounded,
      },
    ];
  }

  return [
    {
      id: `vent_cross_${persona}`,
      title: `Cross-Ventilate During ${safeWin}`,
      description: `Open opposite windows for 20 minutes during the cleanest forecast window in ${locality} to flush indoor cooking fumes and CO2 naturally.`,
      category: 'indoor_air',
      points: 30,
      estimatedExposureReduction: 'Est. 20–35% lower indoor VOC/CO2 buildup',
      estimatedEmissionsAvoided: 'Est. 0.3 kWh fan/AC electricity saved',
      impactScopeNote: 'Indoor air benefit only; independent of city-wide ambient AQI.',
      persona,
      adaptedForAqi: aqiRounded,
    },
    {
      id: `wet_mop_${persona}`,
      title: 'Zero-Dust Damp Wipe & Exhaust Routine',
      description:
        'Replace dry brooming with a damp microfiber mop and run kitchen exhaust for 10 minutes after frying or tadka to trap indoor fine particles.',
      category: 'indoor_air',
      points: 25,
      estimatedExposureReduction: 'Est. 20–30% lower indoor PM10/PM2.5 spikes',
      estimatedEmissionsAvoided: 'Zero-cost behavioral protection',
      impactScopeNote: 'Directly protects household lungs; no direct city-scale AQI claim.',
      persona,
      adaptedForAqi: aqiRounded,
    },
  ];
}

export function buildDeterministicMissions(ctx: AirContextInput): MissionItem[] {
  const persona = ctx.persona;
  const aqiRounded = Math.round(ctx.usAqi);
  const safeWin = ctx.safestWindowLabel ?? '13:00–16:00';
  const peakWin = ctx.peakSmogWindowLabel ?? '06:00–09:00';

  const airMissions = buildAirConditionMissions(ctx, safeWin, peakWin, aqiRounded);
  const personaMission: MissionItem = {
    ...PERSONA_MISSIONS[persona],
    persona,
    adaptedForAqi: aqiRounded,
  };
  const communityMission: MissionItem = {
    id: `community_spotter_${persona}`,
    title: 'Log or Verify a Street-Level Smoke Spot',
    description:
      'Report open leaf/waste burning, uncovered construction dust, or diesel generator fumes on the Community tab to alert nearby neighbors.',
    category: 'community',
    points: 20,
    estimatedExposureReduction: 'Helps neighbors route around acute smoke plumes',
    estimatedEmissionsAvoided: 'Supports faster civic dust/burning suppression',
    impactScopeNote: 'Community awareness metric; tracked separately from ambient AQI monitors.',
    persona,
    adaptedForAqi: aqiRounded,
  };

  return [...airMissions, personaMission, communityMission];
}

export async function generateAdaptedMissions(
  context: AirContextInput
): Promise<{ missions: MissionItem[]; source: 'gemini' | 'deterministic-fallback' }> {
  const deterministic = buildDeterministicMissions(context);

  if (!config.geminiApiKey) {
    return { missions: deterministic, source: 'deterministic-fallback' };
  }

  const prompt = [
    '<TELEMETRY_CONTEXT>',
    `Locality: ${escapePromptDelimiters(sanitizePlainText(context.locality, 100))}`,
    `US_AQI: ${Math.round(context.usAqi)} | Dominant: ${context.dominantPollutant} | Persona: ${PERSONA_LABELS[context.persona]}`,
    `SafestWindow: ${escapePromptDelimiters(sanitizePlainText(context.safestWindowLabel ?? '13:00-16:00', 50))}`,
    '</TELEMETRY_CONTEXT>',
    'Return exactly 4 concise mission descriptions separated by "||" tailored to these missions:',
    deterministic.map((m, idx) => `${idx + 1}. ${m.title}`).join('\n'),
  ].join('\n');

  const geminiOut = await callGeminiText(SYSTEM_GUARDRAILS, prompt);
  if (!geminiOut) {
    return { missions: deterministic, source: 'deterministic-fallback' };
  }

  const segments = geminiOut
    .split('||')
    .map((segment) => sanitizePlainText(segment, 220))
    .filter((segment) => segment.length >= 20);

  if (segments.length < 4) {
    return { missions: deterministic, source: 'deterministic-fallback' };
  }

  const personalized = deterministic.map((mission, idx) => ({
    ...mission,
    description: segments[idx] ?? mission.description,
  }));

  return { missions: personalized, source: 'gemini' };
}

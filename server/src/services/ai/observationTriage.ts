import { config } from '../../config.js';
import type { ObservationCategory, ObservationSeverity, TriageResult } from '../../types.js';
import {
  escapePromptDelimiters,
  isPromptInjectionAttempt,
  sanitizePlainText,
} from '../../utils/sanitize.js';
import { callGeminiText, SYSTEM_GUARDRAILS } from './geminiClient.js';

interface TriageCategoryTemplate {
  classification: string;
  likelySource: string;
  buildActions: (landmark: string) => string[];
  escalation: string;
}

const HIGH_URGENCY_KEYWORDS = /thick smoke|breathing|burn|choking|fire|black smoke/i;

const CATEGORY_TEMPLATES: Readonly<Record<ObservationCategory, TriageCategoryTemplate>> = {
  waste_burning: {
    classification: 'Open Biomass / Municipal Waste Burning Plume',
    likelySource: 'Uncontrolled leaf, garbage, or plastic burning (high PM2.5, CO & toxic VOCs)',
    buildActions: (landmark) => [
      `Close downwind windows near ${landmark} immediately until visible smoke clears.`,
      'Keep children, seniors, and asthma patients indoors; wear an N95 mask if crossing the plume.',
      'Avoid drying laundry outside and switch home ventilation to recirculate mode.',
    ],
    escalation:
      'Log photo/location with your Municipal Corporation / Sameer App / CPCB Green Delhi/State PCB helpline for rapid extinguishing.',
  },
  construction_dust: {
    classification: 'Uncovered Construction & Coarse Dust Dispersion',
    likelySource: 'Dry excavation, cement mixing, or uncovered debris hauling (high PM10)',
    buildActions: (landmark) => [
      `Reroute walks 100m upwind of ${landmark} during active earthwork hours.`,
      'Use wet-mopping near balcony doors and rinse face/eyes after passing dust clouds.',
      'Wear a well-fitted mask if waiting at nearby bus stops or school gates.',
    ],
    escalation:
      'Request green-net shrouding and water sprinkling via the local civic grievance portal.',
  },
  traffic_exhaust: {
    classification: 'Severe Roadside Vehicle Idling & Exhaust Pocket',
    likelySource:
      'Diesel/petrol tailpipe congestion (elevated NO2, ultrafine PM2.5 & black carbon)',
    buildActions: () => [
      'Set car/cab AC to internal recirculation while passing this bottleneck.',
      'Pedestrians and cyclists should shift to parallel side streets during peak congestion.',
      'Close street-facing windows within 50m of the junction during rush hour.',
    ],
    escalation:
      'Flag chronic bottleneck idling to local traffic police or RWA green-corridor group.',
  },
  industrial_smoke: {
    classification: 'Point-Source Industrial Stack / Furnace Emission',
    likelySource: 'Industrial boiler, kiln, or chemical exhaust plume (PM2.5, SO2 & NOx)',
    buildActions: (landmark) => [
      `Seal indoor spaces downwind of ${landmark} and monitor for odor or throat irritation.`,
      'Postpone outdoor exercise until wind shifts away from the industrial plume.',
      'Check if symptoms develop and seek medical care if breathing becomes difficult.',
    ],
    escalation:
      'Report time-stamped plume direction to the State Pollution Control Board (SPCB) 24×7 helpline.',
  },
  generator_fumes: {
    classification: 'Diesel Generator (DG Set) Localized Fume Plume',
    likelySource: 'Low-stack backup diesel generator exhaust near residential/office intakes',
    buildActions: (landmark) => [
      `Close ground- and lower-floor windows facing ${landmark} while the DG set runs.`,
      'Keep children and security staff away from the direct exhaust outlet.',
      'Notify building management to inspect exhaust stack height and fuel maintenance.',
    ],
    escalation:
      'Coordinate with RWA/facility manager to enforce acoustic & emission compliance or cleaner backup.',
  },
};

export interface TriageObservationInput {
  category: ObservationCategory;
  locality: string;
  landmark: string;
  description: string;
  severity: ObservationSeverity;
  usAqi?: number;
}

export async function triageObservation(input: TriageObservationInput): Promise<TriageResult> {
  const cleanLocality = sanitizePlainText(input.locality, 100);
  const cleanLandmark = sanitizePlainText(input.landmark, 100);
  const cleanDesc = sanitizePlainText(input.description, 400);

  const highUrgency =
    input.severity === 'high' ||
    (input.usAqi !== undefined && input.usAqi >= 200) ||
    HIGH_URGENCY_KEYWORDS.test(cleanDesc);

  const urgency: TriageResult['urgency'] = highUrgency
    ? 'Immediate'
    : input.severity === 'moderate'
      ? 'Elevated'
      : 'Routine';

  const template = CATEGORY_TEMPLATES[input.category];
  const baseActions = template.buildActions(cleanLandmark);

  if (config.geminiApiKey && !isPromptInjectionAttempt(cleanDesc)) {
    const prompt = [
      '<OBSERVATION_DATA>',
      `Category: ${input.category} | Severity: ${input.severity} | Locality: ${escapePromptDelimiters(cleanLocality)} | Landmark: ${escapePromptDelimiters(cleanLandmark)}`,
      `Description: ${escapePromptDelimiters(cleanDesc)}`,
      '</OBSERVATION_DATA>',
      'Provide one concise sentence classifying the pollution hazard and immediate protective advice.',
    ].join('\n');

    const geminiSummary = await callGeminiText(SYSTEM_GUARDRAILS, prompt);
    if (geminiSummary) {
      return {
        classification: template.classification,
        urgency,
        likelySource: template.likelySource,
        immediateActions: [geminiSummary, ...baseActions.slice(0, 2)],
        escalationGuidance: template.escalation,
        source: 'gemini',
      };
    }
  }

  return {
    classification: template.classification,
    urgency,
    likelySource: template.likelySource,
    immediateActions: baseActions,
    escalationGuidance: template.escalation,
    source: 'deterministic-fallback',
  };
}

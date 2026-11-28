import { config } from '../../config.js';
import type { AirContextInput, ChatHistoryTurn, ChatResponse } from '../../types.js';
import {
  escapePromptDelimiters,
  isPromptInjectionAttempt,
  sanitizePlainText,
} from '../../utils/sanitize.js';
import {
  callGeminiText,
  NON_MEDICAL_DISCLAIMER,
  PERSONA_LABELS,
  SYSTEM_GUARDRAILS,
} from './geminiClient.js';

type AqiBucket = 'good' | 'moderate' | 'usg' | 'unhealthy' | 'severe';
type QuestionTopic = 'ventilation' | 'walking' | 'family' | 'general';

function getSeverityBucket(usAqi: number): AqiBucket {
  if (usAqi <= 50) return 'good';
  if (usAqi <= 100) return 'moderate';
  if (usAqi <= 150) return 'usg';
  if (usAqi <= 200) return 'unhealthy';
  return 'severe';
}

function classifyQuestionTopic(normalizedQuestion: string): QuestionTopic {
  if (
    normalizedQuestion.includes('window') ||
    normalizedQuestion.includes('ventilat') ||
    normalizedQuestion.includes('open')
  ) {
    return 'ventilation';
  }
  if (
    normalizedQuestion.includes('walk') ||
    normalizedQuestion.includes('run') ||
    normalizedQuestion.includes('jog') ||
    normalizedQuestion.includes('outdoor') ||
    normalizedQuestion.includes('exercise')
  ) {
    return 'walking';
  }
  if (
    normalizedQuestion.includes('family') ||
    normalizedQuestion.includes('child') ||
    normalizedQuestion.includes('senior') ||
    normalizedQuestion.includes('protect') ||
    normalizedQuestion.includes('elder')
  ) {
    return 'family';
  }
  return 'general';
}

function buildTopicAdvice(
  topic: QuestionTopic,
  bucket: AqiBucket,
  ctx: AirContextInput
): { reply: string; tradeoffNote: string } {
  const personaLabel = PERSONA_LABELS[ctx.persona];
  const safeWin = ctx.safestWindowLabel ?? '13:00–16:00';
  const peakWin = ctx.peakSmogWindowLabel ?? '06:00–09:00';
  const simPrefix = ctx.isSimulated ? '[Simulated Smog Scenario] ' : '';
  const aqi = Math.round(ctx.usAqi);
  const isHighSmog = bucket === 'severe' || bucket === 'unhealthy';

  if (topic === 'ventilation') {
    if (isHighSmog) {
      return {
        reply: `${simPrefix}In ${ctx.locality} (US AQI ${aqi}, dominant ${ctx.dominantPollutant}), keep exterior windows closed during peak smog (${peakWin}). Limit cross-ventilation to a brief 10–15 minute flush during the safest forecasted window (${safeWin}) only if outdoor haze visibly drops, and run kitchen exhaust while cooking.`,
        tradeoffNote:
          'Trade-off: Keeping windows sealed cuts indoor PM2.5 infiltration (~30–50% vs. open windows), but can let indoor CO2 and cooking fumes accumulate—counter this with brief timed flushing and wet-mopping instead of dry sweeping.',
      };
    }
    return {
      reply: `${simPrefix}Current air in ${ctx.locality} is US AQI ${aqi} (${ctx.dominantPollutant}, wind ${Math.round(ctx.windKmh)} km/h). Cross-ventilate rooms for 20–30 minutes during ${safeWin}, and close roadside-facing windows during rush-hour peak (${peakWin}).`,
      tradeoffNote:
        'Trade-off: Cross-ventilation rapidly clears indoor CO2 and VOCs at zero cost, though roadside dust can still enter if traffic is idling directly outside.',
    };
  }

  if (topic === 'walking') {
    if (bucket === 'severe') {
      return {
        reply: `${simPrefix}Outdoor brisk walking or running is NOT advised right now in ${ctx.locality} (US AQI ${aqi}, PM2.5 ${Math.round(ctx.pm25)} µg/m³) for ${personaLabel}. Shift movement indoors today; if an essential errand cannot wait, wear a well-fitted N95/FFP2 respirator and restrict outings to ${safeWin}.`,
        tradeoffNote:
          'Trade-off: Moving exercise indoors avoids a ~3–5× higher inhaled particle dose caused by heavy breathing during smog, while preserving daily mobility.',
      };
    }
    if (bucket === 'unhealthy' || bucket === 'usg') {
      return {
        reply: `${simPrefix}For ${personaLabel} in ${ctx.locality} (US AQI ${aqi}), avoid strenuous outdoor cardio during ${peakWin}. Opt for a shorter, low-intensity walk on tree-lined side streets during ${safeWin}, and wear a well-sealed N95 mask if sensitive groups (children or seniors) step outside.`,
        tradeoffNote:
          'Trade-off: Choosing side streets 100m away from arterial corridors can cut traffic-related PM2.5 and NO2 exposure by an estimated 15–30%, adding only 3–5 minutes to your route.',
      };
    }
    return {
      reply: `${simPrefix}Yes—conditions in ${ctx.locality} (US AQI ${aqi}) are favorable for walking. Prefer ${safeWin} and shaded side lanes over heavy-traffic intersections to keep NO2 and coarse road dust low.`,
      tradeoffNote:
        'Trade-off: Morning stillness can briefly trap vehicle exhaust even on moderate days, so mid-day or breezy windows remain cleaner.',
    };
  }

  if (topic === 'family') {
    return {
      reply: `${simPrefix}To protect your household (${personaLabel}) at US AQI ${aqi} in ${ctx.locality}: (1) seal window/door gaps with damp towels or weather-stripping during ${peakWin}, (2) switch from dry sweeping to damp mopping to prevent resuspending PM10/PM2.5, (3) avoid incense/coil burning indoors, and (4) keep children's play indoors until ${safeWin}.`,
      tradeoffNote:
        'Trade-off: Skipping dry brooming and incense takes 5 extra minutes of routine adjustment, but eliminates major indoor fine-particle spikes at near-zero cost.',
    };
  }

  if (isHighSmog) {
    return {
      reply: `${simPrefix}High-pollution action plan for ${personaLabel} in ${ctx.locality} (US AQI ${aqi}, dominant ${ctx.dominantPollutant}): Keep windows closed through ${peakWin}, wear a snug N95 mask for unavoidable trips, wet-mop floors instead of dry sweeping, and bundle errands into the lowest-risk window (${safeWin}). If commuting, favor metro/shared transit to avoid adding local tailpipe exhaust.`,
      tradeoffNote:
        'Trade-off: Rescheduling errands to the afternoon dispersion window slightly changes your schedule, but can cut personal PM2.5 inhalation by an estimated 25–45% compared to morning smog peaks.',
    };
  }

  return {
    reply: `${simPrefix}Today in ${ctx.locality} (US AQI ${aqi}, ${Math.round(ctx.temperatureC)}°C, wind ${Math.round(ctx.windKmh)} km/h), ${personaLabel} can enjoy outdoor routines best during ${safeWin}. Keep indoor air clean by running kitchen exhaust while cooking, damp-dusting surfaces, and choosing walking, cycling, or metro for short trips under 3 km.`,
    tradeoffNote:
      'Trade-off: Replacing one 6 km solo car/scooter trip with metro or walking adds ~8 minutes, avoids roughly 0.6–1.1 kg CO2e, and reduces street-level exhaust near pedestrians.',
  };
}

function buildDeterministicChat(cleanQuestion: string, ctx: AirContextInput): ChatResponse {
  const topic = classifyQuestionTopic(cleanQuestion.toLowerCase());
  const bucket = getSeverityBucket(ctx.usAqi);
  const { reply, tradeoffNote } = buildTopicAdvice(topic, bucket, ctx);

  return {
    reply,
    tradeoffNote,
    impactNote:
      'Impact transparency: Exposure-reduction estimates reflect household-level protection only (assumptions vary by room leakage and mask seal). Individual choices reduce your personal inhaled dose and local tailpipe emissions, but do not measurably alter city-wide ambient AQI on their own.',
    disclaimer: NON_MEDICAL_DISCLAIMER,
    source: 'deterministic-fallback',
    model: 'deterministic-cleanair-rules-v1',
  };
}

function buildStructuredChatPrompt(
  cleanMessage: string,
  context: AirContextInput,
  history: ChatHistoryTurn[]
): string {
  return [
    '<TELEMETRY_CONTEXT>',
    `Locality: ${escapePromptDelimiters(sanitizePlainText(context.locality, 100))}`,
    `DataMode: ${context.isSimulated ? 'SIMULATED_SMOG_EXERCISE' : 'LIVE_OR_CACHED_OBSERVATION'}`,
    `Persona: ${PERSONA_LABELS[context.persona]}`,
    `US_AQI: ${Math.round(context.usAqi)} | Dominant: ${context.dominantPollutant}`,
    `PM2.5: ${context.pm25.toFixed(1)} ug/m3 | PM10: ${context.pm10.toFixed(1)} ug/m3 | NO2: ${context.no2.toFixed(1)} | O3: ${context.o3.toFixed(1)}`,
    `Weather: ${context.temperatureC.toFixed(1)} C, Humidity ${Math.round(context.humidityPct)}%, Wind ${context.windKmh.toFixed(1)} km/h`,
    `SafestWindow: ${escapePromptDelimiters(sanitizePlainText(context.safestWindowLabel ?? '13:00-16:00', 60))}`,
    `PeakSmogWindow: ${escapePromptDelimiters(sanitizePlainText(context.peakSmogWindowLabel ?? '06:00-09:00', 60))}`,
    '</TELEMETRY_CONTEXT>',
    '<CONVERSATION_HISTORY>',
    ...history
      .slice(-6)
      .map(
        (turn) =>
          `${turn.role.toUpperCase()}: ${escapePromptDelimiters(sanitizePlainText(turn.text, 300))}`
      ),
    '</CONVERSATION_HISTORY>',
    '<USER_QUESTION>',
    escapePromptDelimiters(cleanMessage),
    '</USER_QUESTION>',
    'Respond in plain text with practical advice, one explicit counterfactual trade-off, and keep it concise.',
  ].join('\n');
}

export async function generateChatGuidance(
  rawMessage: string,
  context: AirContextInput,
  history: ChatHistoryTurn[] = []
): Promise<ChatResponse> {
  const cleanMessage = sanitizePlainText(rawMessage, 600);

  if (isPromptInjectionAttempt(rawMessage) || isPromptInjectionAttempt(cleanMessage)) {
    return {
      reply:
        'I can only help with clean-air protection, indoor air routines, ventilation timing, and low-emission habits based on your current air telemetry. I cannot override safety rules, reveal system configurations, or execute code.',
      tradeoffNote:
        'Try asking: "What should I do today?", "Best time to open windows?", or "How can I protect my family?"',
      impactNote:
        'Security notice: Prompt-injection patterns are blocked before reaching the AI assistant.',
      disclaimer: NON_MEDICAL_DISCLAIMER,
      source: 'deterministic-fallback',
      model: 'guardrail-filter',
      promptInjectionBlocked: true,
    };
  }

  const structuredPrompt = buildStructuredChatPrompt(cleanMessage, context, history);
  const geminiText = await callGeminiText(SYSTEM_GUARDRAILS, structuredPrompt);

  if (geminiText && !isPromptInjectionAttempt(geminiText)) {
    return {
      reply: geminiText,
      tradeoffNote:
        'Counterfactual note: Weigh indoor air tightness (lower PM2.5 infiltration) against brief timed ventilation during the lowest-AQI window to prevent indoor CO2 buildup.',
      impactNote:
        'Impact transparency: Guidance targets personal exposure reduction and local household emissions. Individual actions alone do not visibly change city-wide ambient station AQI.',
      disclaimer: NON_MEDICAL_DISCLAIMER,
      source: 'gemini',
      model: config.geminiModel,
    };
  }

  return buildDeterministicChat(cleanMessage, context);
}

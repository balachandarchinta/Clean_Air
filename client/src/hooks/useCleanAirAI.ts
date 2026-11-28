import { useCallback, useEffect, useRef, useState } from 'react';
import { postAiChat } from '../services/apiClient';
import type { AirContextPayload, ChatMessage } from '../types/cleanair';
import { sanitizeText } from '../utils/sanitize';

const MAX_CHAT_MESSAGES = 50;

const INITIAL_ASSISTANT_MESSAGE: ChatMessage = {
  id: 'msg_welcome',
  role: 'assistant',
  text: 'Welcome to CleanAir AI Guide. Ask about walking safety, window ventilation timing, or low-cost ways to shield your household based on your current air telemetry.',
  tradeoffNote:
    'Every recommendation weighs exposure reduction against comfort, energy use, and daily routine trade-offs.',
  impactNote:
    'Personal protective habits lower your household inhaled particle dose and local emissions, separate from city-wide ambient AQI.',
  disclaimer:
    'Non-medical informational guidance only. Consult a physician for asthma, COPD, cardiac, or pediatric care.',
  source: 'deterministic-fallback',
  timestamp: new Date().toISOString(),
};

function buildLocalOfflineReply(question: string, ctx: AirContextPayload): ChatMessage {
  const safeWin = ctx.safestWindowLabel ?? '13:00–16:00';
  const peakWin = ctx.peakSmogWindowLabel ?? '06:00–09:00';
  const isSevere = ctx.usAqi >= 200 || ctx.isSimulated;
  const q = question.toLowerCase();

  let text = '';
  if (q.includes('window') || q.includes('open') || q.includes('ventilat')) {
    text = isSevere
      ? `[Offline Guide] At US AQI ${Math.round(ctx.usAqi)} in ${ctx.locality}, keep windows sealed during ${peakWin}. Do only a brief 10–15 min cross-ventilation flush during ${safeWin}.`
      : `[Offline Guide] Best time to open windows in ${ctx.locality} (US AQI ${Math.round(ctx.usAqi)}) is ${safeWin} for 20–30 minutes.`;
  } else if (q.includes('walk') || q.includes('outdoor')) {
    text = isSevere
      ? `[Offline Guide] Avoid outdoor walks in ${ctx.locality} (US AQI ${Math.round(ctx.usAqi)}). Shift exercise indoors or wear a tight-fitting N95 mask only during ${safeWin}.`
      : `[Offline Guide] Moderate walks in ${ctx.locality} are safest during ${safeWin} on low-traffic side streets.`;
  } else {
    text = `[Offline Guide] In ${ctx.locality} (US AQI ${Math.round(ctx.usAqi)}, dominant ${ctx.dominantPollutant}), prioritize wet-mopping over dry sweeping, run kitchen exhaust while cooking, and schedule outdoor errands during ${safeWin}.`;
  }

  return {
    id: `msg_offline_${Date.now()}`,
    role: 'assistant',
    text,
    tradeoffNote:
      'Trade-off: Brief scheduled airing balances lower PM2.5 ingress against indoor CO2 buildup without requiring an expensive purifier.',
    impactNote:
      'Offline guidance covers personal exposure reduction only and does not imply changes to city-wide ambient AQI.',
    disclaimer:
      'Non-medical informational guidance only. Consult a physician for medical conditions.',
    source: 'offline-local',
    timestamp: new Date().toISOString(),
  };
}

export function useCleanAirAI(context: AirContextPayload) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_ASSISTANT_MESSAGE]);
  const [sending, setSending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const appendBounded = useCallback((newMsg: ChatMessage) => {
    setMessages((prev) => {
      const next = [...prev, newMsg];
      return next.length > MAX_CHAT_MESSAGES ? next.slice(next.length - MAX_CHAT_MESSAGES) : next;
    });
  }, []);

  const sendMessage = useCallback(
    async (rawInput: string) => {
      const cleaned = sanitizeText(rawInput, 600);
      if (!cleaned || sending) return;

      setError(null);
      const userMsg: ChatMessage = {
        id: `msg_u_${Date.now()}`,
        role: 'user',
        text: cleaned,
        timestamp: new Date().toISOString(),
      };
      appendBounded(userMsg);
      setSending(true);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const history = messagesRef.current.slice(-6).map((m) => ({
        role: m.role,
        text: m.text.slice(0, 400),
      }));

      try {
        const res = await postAiChat(
          {
            message: cleaned,
            context,
            history,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        appendBounded({
          id: `msg_a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          tradeoffNote: res.tradeoffNote,
          impactNote: res.impactNote,
          disclaimer: res.disclaimer,
          source: res.source,
          promptInjectionBlocked: res.promptInjectionBlocked,
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        // Graceful offline deterministic fallback
        appendBounded(buildLocalOfflineReply(cleaned, context));
        setError(
          err instanceof Error
            ? 'API unreachable — served deterministic offline guidance.'
            : 'Served offline guidance.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setSending(false);
        }
      }
    },
    [appendBounded, context, sending]
  );

  const clearHistory = useCallback(() => {
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    setError(null);
  }, []);

  return {
    messages,
    sending,
    error,
    sendMessage,
    clearHistory,
  };
}

import { memo, useState, type FormEvent } from 'react';
import { Bot, Info, Scale, Send, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import type { AirContextPayload, ChatMessage } from '../types/cleanair';

interface AiGuidePanelProps {
  context: AirContextPayload;
  messages: ChatMessage[];
  sending: boolean;
  error: string | null;
  onSendMessage: (text: string) => Promise<void>;
  onClearHistory: () => void;
}

const QUICK_PROMPTS = [
  'What should I do today?',
  'Is it safe to walk?',
  'How can I protect my family?',
  'Best time to open windows?',
] as const;

export const AiGuidePanel = memo(function AiGuidePanel({
  context,
  messages,
  sending,
  error,
  onSendMessage,
  onClearHistory,
}: AiGuidePanelProps) {
  const [draft, setDraft] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  return (
    <section
      aria-labelledby="ai-guide-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      {/* Header & Live Context Injection Pill */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2
            id="ai-guide-heading"
            className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg"
          >
            <Bot className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            AI Clean Air Action Assistant
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Context-aware guidance for <strong>{context.locality}</strong> · US AQI{' '}
            <strong>{Math.round(context.usAqi)}</strong> · Safest window{' '}
            <strong>{context.safestWindowLabel}</strong>
            {context.isSimulated ? ' (Simulated Smog Mode)' : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Reset Chat
        </button>
      </div>

      {/* Non-Medical Disclaimer */}
      <div
        role="note"
        className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          <strong>Non-Medical Advice Disclaimer:</strong> CleanAir AI provides environmental and
          behavioral exposure guidance—not medical diagnosis or treatment. Consult a doctor for
          asthma, COPD, cardiac, or pediatric health decisions.
        </p>
      </div>

      {/* Quick Prompt Chips */}
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-700">Quick Clean-Air Questions:</p>
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending}
              onClick={() => void onSendMessage(prompt)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Messages Thread */}
      <div
        data-testid="ai-chat-thread"
        aria-live="polite"
        className="max-h-[440px] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              data-testid={isUser ? 'chat-msg-user' : 'chat-msg-assistant'}
              className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl p-3.5 text-sm sm:max-w-[85%] ${
                  isUser
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-900 shadow-sm'
                }`}
              >
                {!isUser && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <span className="text-emerald-800">CleanAir AI Guide</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      {msg.source === 'gemini'
                        ? 'Gemini AI'
                        : msg.source === 'offline-local'
                          ? 'Offline Local Guide'
                          : 'Deterministic Fallback'}
                    </span>
                    {msg.promptInjectionBlocked && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-900">
                        Guardrail Active
                      </span>
                    )}
                  </div>
                )}

                <p className="whitespace-pre-line leading-relaxed">{msg.text}</p>

                {!isUser && msg.tradeoffNote && (
                  <div className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-950">
                    <Scale
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>{msg.tradeoffNote}</span>
                  </div>
                )}

                {!isUser && msg.impactNote && (
                  <div className="mt-2 flex items-start gap-1.5 rounded-xl bg-slate-100 p-2.5 text-xs text-slate-700">
                    <Info
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600"
                      aria-hidden="true"
                    />
                    <span>{msg.impactNote}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-600">
              Analyzing local air telemetry and trade-offs…
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="status" className="text-xs font-medium text-amber-900">
          {error}
        </p>
      )}

      {/* Message Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="ai-chat-input" className="sr-only">
          Ask CleanAir AI Guide a question
        </label>
        <input
          id="ai-chat-input"
          data-testid="ai-chat-input"
          type="text"
          maxLength={600}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about walking, masks, cooking smoke, or ventilation…"
          className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700"
        />
        <button
          type="submit"
          data-testid="ai-chat-submit"
          disabled={sending || !draft.trim()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Ask Guide</span>
        </button>
      </form>
    </section>
  );
});

import { memo } from 'react';
import { AlertTriangle, MapPin } from 'lucide-react';
import type { CommunityObservation, TriageResult } from '../../types/cleanair';

const URGENCY_BADGE_CLASSES: Readonly<Record<TriageResult['urgency'], string>> = {
  Immediate: 'bg-rose-100 text-rose-950',
  Elevated: 'bg-amber-100 text-amber-950',
  Routine: 'bg-slate-100 text-slate-800',
};

interface ObservationFeedProps {
  observations: readonly CommunityObservation[];
}

export const ObservationFeed = memo(function ObservationFeed({
  observations,
}: ObservationFeedProps) {
  return (
    <section aria-labelledby="feed-heading" className="space-y-3">
      <h2 id="feed-heading" className="text-base font-bold text-slate-900 sm:text-lg">
        Recent Hyperlocal Street Observations ({observations.length})
      </h2>

      <div data-testid="observations-feed" className="space-y-3">
        {observations.map((obs) => (
          <article
            key={obs.id}
            data-testid="observation-card"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      URGENCY_BADGE_CLASSES[obs.triage.urgency]
                    }`}
                  >
                    {obs.triage.urgency} Urgency
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {obs.triage.classification}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {obs.landmark} · {obs.locality}
                  </span>
                </p>
              </div>
              <span className="text-xs text-slate-500">
                {new Date(obs.reportedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-800">{obs.description}</p>

            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-slate-800">
              <p className="flex items-center gap-1 font-bold text-emerald-950">
                <AlertTriangle className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                AI Triage Protective Steps ({obs.triage.likelySource})
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {obs.triage.immediateActions.map((act) => (
                  <li key={`${obs.id}-${act}`}>{act}</li>
                ))}
              </ul>
              <p className="mt-2 font-medium text-slate-700">
                <strong>Escalation:</strong> {obs.triage.escalationGuidance}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
});

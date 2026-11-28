import { memo } from 'react';
import { CheckCircle2, Users } from 'lucide-react';
import type { CommunityChallenge } from '../../types/cleanair';

interface ChallengeGridProps {
  challenges: readonly CommunityChallenge[];
  togglingId: string | null;
  onToggleChallenge: (challengeId: string) => Promise<void>;
}

export const ChallengeGrid = memo(function ChallengeGrid({
  challenges,
  togglingId,
  onToggleChallenge,
}: ChallengeGridProps) {
  return (
    <section aria-labelledby="challenges-heading" className="space-y-3">
      <h2 id="challenges-heading" className="text-base font-bold text-slate-900 sm:text-lg">
        Joinable Neighborhood, School &amp; Workplace Challenges
      </h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {challenges.map((ch) => {
          const safeTarget = Math.max(1, ch.targetParticipants);
          const clampedParticipants = Math.min(Math.max(0, ch.participantsCount), safeTarget);
          const pct = Math.min(100, Math.round((clampedParticipants / safeTarget) * 100));
          return (
            <article
              key={ch.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                  {ch.groupType}
                </span>
                <h3 className="mt-2 text-sm font-bold text-slate-900">{ch.title}</h3>
                <p className="mt-0.5 text-xs font-medium text-slate-600">{ch.locality}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">{ch.summary}</p>
              </div>

              <div className="mt-3 space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Users className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    {ch.participantsCount} / {ch.targetParticipants} joined
                  </span>
                  <span>{ch.weeklyActionsLogged} logs/wk</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${ch.title} participation progress`}
                  aria-valuemin={0}
                  aria-valuemax={safeTarget}
                  aria-valuenow={clampedParticipants}
                  aria-valuetext={`${ch.participantsCount} of ${ch.targetParticipants} participants joined (${pct}%)`}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <button
                  type="button"
                  aria-pressed={ch.joined}
                  disabled={togglingId === ch.id}
                  onClick={() => void onToggleChallenge(ch.id)}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                    ch.joined
                      ? 'border border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {ch.joined ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      <span>Joined Challenge</span>
                    </>
                  ) : (
                    <span>Join Challenge</span>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
});

import { memo, useMemo } from 'react';
import { Award, CheckCircle2, Circle, Flame, Info, Sparkles } from 'lucide-react';
import type { AirContextPayload, MissionItem, WalletSnapshot } from '../types/cleanair';

interface MissionsPanelProps {
  wallet: WalletSnapshot;
  context: AirContextPayload;
  serverSynced: boolean;
  busyMissionId: string | null;
  adaptingMissions: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onCompleteMission: (missionId: string) => Promise<boolean>;
  onAdaptMissions: (context: AirContextPayload) => Promise<void>;
  onOpenRewards: () => void;
}

const CATEGORY_LABELS: Readonly<Record<MissionItem['category'], string>> = {
  exposure: 'Exposure Shield',
  low_emission: 'Low-Emission Habit',
  indoor_air: 'Indoor Air Hack',
  community: 'Community Action',
};

export const MissionsPanel = memo(function MissionsPanel({
  wallet,
  context,
  serverSynced,
  busyMissionId,
  adaptingMissions,
  statusMessage,
  errorMessage,
  onCompleteMission,
  onAdaptMissions,
  onOpenRewards,
}: MissionsPanelProps) {
  const completedSet = useMemo(
    () => new Set(wallet.completedMissionIds),
    [wallet.completedMissionIds]
  );
  const completedCount = wallet.missions.filter((m) => completedSet.has(m.id)).length;

  return (
    <section aria-labelledby="missions-heading" className="space-y-4">
      {/* Summary Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="missions-heading" className="text-base font-bold text-slate-900 sm:text-lg">
              Daily Clean-Air Missions
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Complete verifiable daily routines tailored to {context.locality} (US AQI{' '}
              {Math.round(context.usAqi)}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
              <Flame className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span data-testid="mission-streak">{wallet.streakDays}-Day Streak</span>
            </span>

            <button
              type="button"
              data-testid="adapt-missions-btn"
              disabled={adaptingMissions}
              onClick={() => void onAdaptMissions(context)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>{adaptingMissions ? 'Adapting…' : 'AI Adapt to Current Air'}</span>
            </button>
          </div>
        </div>

        {/* Progress Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
          <span>
            Completed today:{' '}
            <strong>
              {completedCount} / {wallet.missions.length}
            </strong>
          </span>
          <button
            type="button"
            onClick={onOpenRewards}
            className="inline-flex min-h-[44px] items-center gap-1 font-bold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Spend {wallet.balancePts} Pts in Eco-Rewards Portal</span>
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            data-testid="mission-status-msg"
            className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-950"
          >
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-950"
          >
            {errorMessage}
          </div>
        )}
      </div>

      {/* Mission Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {wallet.missions.map((mission) => {
          const isDone = completedSet.has(mission.id);
          const isBusy = busyMissionId === mission.id;

          return (
            <article
              key={mission.id}
              data-testid={`mission-card-${mission.id}`}
              className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm transition ${
                isDone ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                    {CATEGORY_LABELS[mission.category]}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-900">
                    +{mission.points} Pts
                  </span>
                </div>

                <h3 className="mt-2 text-sm font-bold text-slate-900 sm:text-base">
                  {mission.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {mission.description}
                </p>

                <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700">
                  <p>
                    <strong className="text-emerald-900">Exposure:</strong>{' '}
                    {mission.estimatedExposureReduction}
                  </p>
                  <p>
                    <strong className="text-teal-900">Emissions:</strong>{' '}
                    {mission.estimatedEmissionsAvoided}
                  </p>
                  <p className="text-[11px] text-slate-600">{mission.impactScopeNote}</p>
                </div>
              </div>

              <div className="mt-3 pt-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  data-testid={`complete-mission-${mission.id}`}
                  disabled={isDone || isBusy || !serverSynced}
                  onClick={() => void onCompleteMission(mission.id)}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 ${
                    isDone
                      ? 'bg-emerald-700 text-white opacity-90'
                      : 'bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-slate-600'
                  }`}
                >
                  {isDone ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Completed (+{mission.points} Pts Credited)</span>
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isBusy
                          ? 'Verifying on server…'
                          : `Complete Mission (+${mission.points} Pts)`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Transparency Footer */}
      <div className="flex items-start gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-3.5 text-xs text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
        <p>{wallet.impactDisclosure}</p>
      </div>
    </section>
  );
});

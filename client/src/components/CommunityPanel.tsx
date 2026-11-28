import { memo, useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Info,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  ApiError,
  fetchCommunityData,
  postObservation,
  postToggleChallenge,
} from '../services/apiClient';
import type {
  CommunityChallenge,
  CommunityObservation,
  DualTrackPoint,
  ObservationCategory,
  ObservationSeverity,
} from '../types/cleanair';
import { sanitizeText } from '../utils/sanitize';

interface CommunityPanelProps {
  locality: string;
  usAqi: number;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ value: ObservationCategory; label: string }> = [
  { value: 'waste_burning', label: 'Open Leaf / Waste Burning' },
  { value: 'construction_dust', label: 'Uncovered Construction Dust' },
  { value: 'traffic_exhaust', label: 'Severe Traffic Idling / Exhaust' },
  { value: 'industrial_smoke', label: 'Industrial Smoke Plume' },
  { value: 'generator_fumes', label: 'Diesel Generator Fumes' },
];

const FALLBACK_DUAL_TRACK: DualTrackPoint[] = [
  { day: 'Mon', communityActions: 120, stationUsAqi: 188 },
  { day: 'Tue', communityActions: 156, stationUsAqi: 212 },
  { day: 'Wed', communityActions: 184, stationUsAqi: 195 },
  { day: 'Thu', communityActions: 210, stationUsAqi: 244 },
  { day: 'Fri', communityActions: 248, stationUsAqi: 229 },
  { day: 'Sat', communityActions: 276, stationUsAqi: 174 },
  { day: 'Sun', communityActions: 312, stationUsAqi: 198 },
];

export const CommunityPanel = memo(function CommunityPanel({
  locality,
  usAqi,
}: CommunityPanelProps) {
  const [observations, setObservations] = useState<CommunityObservation[]>([]);
  const [challenges, setChallenges] = useState<CommunityChallenge[]>([]);
  const [dualTrack, setDualTrack] = useState<DualTrackPoint[]>(FALLBACK_DUAL_TRACK);
  const [transparencyNote, setTransparencyNote] = useState<string>(
    'Community Participation measures verified local actions logged by members. Independently Measured Station AQI reflects regional weather, wind inversion, and city-wide emissions—rising participation does NOT imply causality over ambient AQI.'
  );

  const [category, setCategory] = useState<ObservationCategory>('waste_burning');
  const [landmark, setLandmark] = useState('');
  const [severity, setSeverity] = useState<ObservationSeverity>('high');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchCommunityData(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setObservations(data.observations);
        setChallenges(data.challenges);
        setDualTrack(data.dualTrack.series);
        setTransparencyNote(data.dualTrack.transparencyNote);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError('Community server unreachable — showing offline progress overview.');
      });
    return () => controller.abort();
  }, []);

  const handleSubmitObservation = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const cleanLandmark = sanitizeText(landmark, 120);
      const cleanDescription = sanitizeText(description, 500);
      if (cleanLandmark.length < 2 || cleanDescription.length < 5) {
        setError('Please enter a valid street landmark and description (plain text).');
        return;
      }

      setSubmitting(true);
      setError(null);
      setFeedback(null);

      try {
        const res = await postObservation({
          category,
          locality,
          landmark: cleanLandmark,
          description: cleanDescription,
          severity,
          usAqi: Math.round(usAqi),
        });
        setObservations(res.observations);
        setLandmark('');
        setDescription('');
        setFeedback(
          `Observation sanitized, logged, and triaged as "${res.observation.triage.classification}" (${res.observation.triage.urgency} urgency).`
        );
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to submit street report while offline.'
        );
      } finally {
        setSubmitting(false);
      }
    },
    [category, description, landmark, locality, severity, usAqi]
  );

  const handleToggleChallenge = useCallback(async (challengeId: string) => {
    setTogglingId(challengeId);
    try {
      const res = await postToggleChallenge(challengeId);
      setChallenges(res.challenges);
    } catch {
      setError('Challenge updates require a live server connection.');
    } finally {
      setTogglingId(null);
    }
  }, []);

  const maxActions = Math.max(350, ...dualTrack.map((d) => d.communityActions));
  const maxAqi = Math.max(300, ...dualTrack.map((d) => d.stationUsAqi));

  return (
    <div className="space-y-5">
      {/* Hyperlocal Street-Level Observation Report Form */}
      <section
        aria-labelledby="report-observation-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="report-observation-heading"
              className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg"
            >
              <Flag className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              Report Street-Level Smoke or Dust
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Hyperlocal observations are sanitized on client &amp; server and triaged immediately for
              nearby protective steps.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitObservation} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="obs-category"
                className="mb-1 block text-xs font-semibold text-slate-800"
              >
                Pollution Source
              </label>
              <select
                id="obs-category"
                data-testid="obs-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ObservationCategory)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="obs-severity"
                className="mb-1 block text-xs font-semibold text-slate-800"
              >
                Perceived Severity
              </label>
              <select
                id="obs-severity"
                data-testid="obs-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as ObservationSeverity)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                <option value="low">Low — Mild haze / odor</option>
                <option value="moderate">Moderate — Visible dust or exhaust</option>
                <option value="high">High — Thick smoke / eye irritation</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="obs-landmark"
                className="mb-1 block text-xs font-semibold text-slate-800"
              >
                Street / Landmark ({locality})
              </label>
              <input
                id="obs-landmark"
                data-testid="obs-landmark"
                type="text"
                maxLength={120}
                required
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g., Sector 4 Park Gate"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="obs-description"
              className="mb-1 block text-xs font-semibold text-slate-800"
            >
              What do you observe? (Max 500 chars)
            </label>
            <textarea
              id="obs-description"
              data-testid="obs-description"
              rows={2}
              maxLength={500}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe smoke color, wind direction, or nearby schools/residences…"
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <button
            type="submit"
            data-testid="obs-submit-btn"
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Sanitizing & Running AI Triage…' : 'Submit & Triage Report'}</span>
          </button>

          {feedback && (
            <div
              role="status"
              data-testid="obs-feedback"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-950"
            >
              {feedback}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-950"
            >
              {error}
            </div>
          )}
        </form>
      </section>

      {/* Dual-Track Progress Chart: Participation vs. Ambient Station AQI */}
      <section
        aria-labelledby="dual-track-heading"
        data-testid="dual-track-section"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="dual-track-heading" className="text-base font-bold text-slate-900 sm:text-lg">
              Transparent Dual-Track Progress
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Separating <strong>Community Participation</strong> from{' '}
              <strong>Independently Measured Station AQI</strong>.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            No Causality Claimed
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Track 1: Community Participation */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-950">
              Track 1: Community Participation (Actions Logged)
            </h3>
            <svg
              viewBox="0 0 280 120"
              className="mt-2 h-auto w-full"
              role="img"
              aria-label="Bar chart of weekly community clean-air actions logged rising from 120 to 312"
            >
              {dualTrack.map((pt, idx) => {
                const barH = Math.max(10, Math.round((pt.communityActions / maxActions) * 86));
                const x = 10 + idx * 38;
                const y = 96 - barH;
                return (
                  <g key={pt.day}>
                    <rect x={x} y={y} width="24" height={barH} rx="4" fill="#047857">
                      <title>{`${pt.day}: ${pt.communityActions} community actions logged`}</title>
                    </rect>
                    <text
                      x={x + 12}
                      y={y - 3}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#065f46"
                      fontWeight="700"
                    >
                      {pt.communityActions}
                    </text>
                    <text x={x + 12} y="112" textAnchor="middle" fontSize="9" fill="#334155">
                      {pt.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Track 2: Independently Measured Station AQI */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-amber-950">
              Track 2: Measured Station AQI (Independent Ambient Trend)
            </h3>
            <svg
              viewBox="0 0 280 120"
              className="mt-2 h-auto w-full"
              role="img"
              aria-label="Line and bar chart of independently measured station US AQI fluctuating between 174 and 244"
            >
              {dualTrack.map((pt, idx) => {
                const barH = Math.max(10, Math.round((pt.stationUsAqi / maxAqi) * 86));
                const x = 10 + idx * 38;
                const y = 96 - barH;
                return (
                  <g key={pt.day}>
                    <rect x={x} y={y} width="24" height={barH} rx="4" fill="#b45309">
                      <title>{`${pt.day}: Station US AQI ${pt.stationUsAqi}`}</title>
                    </rect>
                    <text
                      x={x + 12}
                      y={y - 3}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#78350f"
                      fontWeight="700"
                    >
                      {pt.stationUsAqi}
                    </text>
                    <text x={x + 12} y="112" textAnchor="middle" fontSize="9" fill="#334155">
                      {pt.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-100 p-3 text-xs text-slate-800">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
          <p>{transparencyNote}</p>
        </div>
      </section>

      {/* Joinable Local Challenges */}
      <section aria-labelledby="challenges-heading" className="space-y-3">
        <h2 id="challenges-heading" className="text-base font-bold text-slate-900 sm:text-lg">
          Joinable Neighborhood, School &amp; Workplace Challenges
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {challenges.map((ch) => {
            const pct = Math.min(
              100,
              Math.round((ch.participantsCount / ch.targetParticipants) * 100)
            );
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
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    aria-pressed={ch.joined}
                    disabled={togglingId === ch.id}
                    onClick={() => void handleToggleChallenge(ch.id)}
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

      {/* Hyperlocal Observations Feed */}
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
                        obs.triage.urgency === 'Immediate'
                          ? 'bg-rose-100 text-rose-950'
                          : obs.triage.urgency === 'Elevated'
                            ? 'bg-amber-100 text-amber-950'
                            : 'bg-slate-100 text-slate-800'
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
                  {obs.triage.immediateActions.map((act, i) => (
                    <li key={i}>{act}</li>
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
    </div>
  );
});

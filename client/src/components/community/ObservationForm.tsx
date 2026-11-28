import { memo, useCallback, useState, type FormEvent } from 'react';
import { Flag, ShieldCheck } from 'lucide-react';
import { ApiError, postObservation } from '../../services/apiClient';
import type {
  CommunityObservation,
  ObservationCategory,
  ObservationSeverity,
} from '../../types/cleanair';
import { sanitizeText } from '../../utils/sanitize';

interface ObservationFormProps {
  locality: string;
  usAqi: number;
  onSubmitted: (updatedObservations: CommunityObservation[]) => void;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ value: ObservationCategory; label: string }> = [
  { value: 'waste_burning', label: 'Open Leaf / Waste Burning' },
  { value: 'construction_dust', label: 'Uncovered Construction Dust' },
  { value: 'traffic_exhaust', label: 'Severe Traffic Idling / Exhaust' },
  { value: 'industrial_smoke', label: 'Industrial Smoke Plume' },
  { value: 'generator_fumes', label: 'Diesel Generator Fumes' },
];

const SEVERITY_OPTIONS: ReadonlyArray<{ value: ObservationSeverity; label: string }> = [
  { value: 'low', label: 'Low — Mild haze / odor' },
  { value: 'moderate', label: 'Moderate — Visible dust or exhaust' },
  { value: 'high', label: 'High — Thick smoke / eye irritation' },
];

function parseCategory(value: string): ObservationCategory {
  const match = CATEGORY_OPTIONS.find((opt) => opt.value === value);
  return match ? match.value : 'waste_burning';
}

function parseSeverity(value: string): ObservationSeverity {
  const match = SEVERITY_OPTIONS.find((opt) => opt.value === value);
  return match ? match.value : 'moderate';
}

export const ObservationForm = memo(function ObservationForm({
  locality,
  usAqi,
  onSubmitted,
}: ObservationFormProps) {
  const [category, setCategory] = useState<ObservationCategory>('waste_burning');
  const [landmark, setLandmark] = useState('');
  const [severity, setSeverity] = useState<ObservationSeverity>('high');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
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
        onSubmitted(res.observations);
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
    [category, description, landmark, locality, onSubmitted, severity, usAqi]
  );

  return (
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

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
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
              onChange={(e) => setCategory(parseCategory(e.target.value))}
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
              onChange={(e) => setSeverity(parseSeverity(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              {SEVERITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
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
  );
});

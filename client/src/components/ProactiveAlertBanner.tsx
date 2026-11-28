import { memo } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ActiveTab, AirTelemetry, ForecastWindowSummary } from '../types/cleanair';
import type { AqiSeverityMeta } from '../utils/forecastAnalyzer';

interface ProactiveAlertBannerProps {
  isSmogSimulated: boolean;
  telemetry: AirTelemetry;
  severityMeta: AqiSeverityMeta;
  forecastWindows: ForecastWindowSummary;
  onNavigateTab: (tab: ActiveTab) => void;
}

export const ProactiveAlertBanner = memo(function ProactiveAlertBanner({
  isSmogSimulated,
  telemetry,
  severityMeta,
  forecastWindows,
  onNavigateTab,
}: ProactiveAlertBannerProps) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="proactive-alert-banner"
      className={`mt-3 rounded-2xl border p-3.5 ${
        isSmogSimulated
          ? 'border-rose-300 bg-rose-50 text-rose-950'
          : 'border-amber-300 bg-amber-50 text-amber-950'
      }`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              isSmogSimulated ? 'text-rose-700' : 'text-amber-700'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold">
                {isSmogSimulated
                  ? 'Simulated Severe Smog Alert'
                  : `Proactive Air Alert: ${severityMeta.level}`}
              </span>
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-bold text-slate-900">
                US AQI {telemetry.usAqi} · {telemetry.dominantPollutant}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed">
              Peak smog expected <strong>{forecastWindows.peakLabel}</strong>. Delay outdoor
              exertion and brief cross-ventilation to{' '}
              <strong>{forecastWindows.safestLabel}</strong> (est. AQI{' '}
              {forecastWindows.safestAvgAqi}).
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('guide')}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            Ask AI Guide
          </button>
        </div>
      </div>
    </div>
  );
});

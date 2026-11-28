import { memo } from 'react';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Car,
  CloudFog,
  GraduationCap,
  LocateFixed,
  MapPin,
  Navigation,
  Users,
  WifiOff,
  Wind,
} from 'lucide-react';
import type {
  ActiveTab,
  AirTelemetry,
  ForecastWindowSummary,
  LocationState,
  PersonaId,
  PresetLocality,
} from '../types/cleanair';
import type { AqiSeverityMeta } from '../utils/forecastAnalyzer';

interface ContextHeaderProps {
  location: LocationState;
  presets: readonly PresetLocality[];
  persona: PersonaId;
  balancePts: number;
  isSmogSimulated: boolean;
  isOnline: boolean;
  telemetry: AirTelemetry;
  severityMeta: AqiSeverityMeta;
  forecastWindows: ForecastWindowSummary;
  onSelectPreset: (presetId: string) => void;
  onToggleLiveGps: () => void;
  onSelectPersona: (persona: PersonaId) => void;
  onToggleSimulateSmog: () => void;
  onOpenRewards: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

const PERSONA_OPTIONS: ReadonlyArray<{
  id: PersonaId;
  label: string;
  shortLabel: string;
  icon: typeof Users;
}> = [
  { id: 'family', label: 'Family (Child + Senior)', shortLabel: 'Family', icon: Users },
  { id: 'commuter', label: 'Daily Commuter', shortLabel: 'Commuter', icon: Car },
  { id: 'student', label: 'Student', shortLabel: 'Student', icon: GraduationCap },
  { id: 'workplace', label: 'Workplace Team', shortLabel: 'Workplace', icon: Briefcase },
];

export const ContextHeader = memo(function ContextHeader({
  location,
  presets,
  persona,
  balancePts,
  isSmogSimulated,
  isOnline,
  telemetry,
  severityMeta,
  forecastWindows,
  onSelectPreset,
  onToggleLiveGps,
  onSelectPersona,
  onToggleSimulateSmog,
  onOpenRewards,
  onNavigateTab,
}: ContextHeaderProps) {
  const showProactiveAlert = severityMeta.isProactiveAlert || isSmogSimulated;

  return (
    <header className="border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto max-w-5xl px-3 py-3 sm:px-6">
        {/* Top Row: Brand + Wallet Badge + Simulate Smog */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Wind className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
                CleanAir
              </h1>
              <p className="truncate text-xs font-medium text-slate-600">
                AI Clean Air Action Companion
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="simulate-smog-btn"
              onClick={onToggleSimulateSmog}
              aria-pressed={isSmogSimulated}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:text-sm ${
                isSmogSimulated
                  ? 'border-rose-700 bg-rose-700 text-white hover:bg-rose-800 focus-visible:ring-rose-700'
                  : 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 focus-visible:ring-amber-600'
              }`}
            >
              <CloudFog className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isSmogSimulated ? 'Exit Smog Sim' : 'Simulate Smog'}</span>
            </button>

            <button
              type="button"
              data-testid="wallet-badge-btn"
              onClick={onOpenRewards}
              aria-label={`Open Eco-Rewards Portal. Current balance: ${balancePts} points`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 sm:text-sm"
            >
              <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span data-testid="header-points-value">{balancePts} Pts</span>
            </button>
          </div>
        </div>

        {/* Location Controls Row */}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="live-gps-btn"
              onClick={onToggleLiveGps}
              aria-pressed={location.mode === 'gps' || location.gpsStatus === 'locating'}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 sm:text-sm ${
                location.mode === 'gps'
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              {location.mode === 'gps' ? (
                <LocateFixed className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <Navigation className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
              )}
              <span>
                {location.gpsStatus === 'locating'
                  ? 'Locating GPS…'
                  : location.mode === 'gps'
                    ? 'Live GPS On'
                    : 'Use Live GPS'}
              </span>
            </button>

            <div className="relative min-w-0 flex-1 sm:flex-initial">
              <label htmlFor="locality-select" className="sr-only">
                Select Indian urban locality
              </label>
              <div className="flex items-center">
                <MapPin
                  className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500"
                  aria-hidden="true"
                />
                <select
                  id="locality-select"
                  data-testid="locality-select"
                  value={location.presetId}
                  onChange={(e) => onSelectPreset(e.target.value)}
                  className="min-h-[44px] w-full appearance-none rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-8 text-xs font-semibold text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 sm:w-64 sm:text-sm"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Coordinates / GPS Accuracy Readout */}
          <div
            data-testid="location-meta"
            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700"
          >
            <span className="font-semibold text-slate-900">{location.label}</span>
            <span className="font-mono text-slate-600">
              ({location.lat.toFixed(4)}, {location.lon.toFixed(4)})
            </span>
            {location.accuracyMeters !== null && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
                ±{location.accuracyMeters}m
              </span>
            )}
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 font-semibold text-slate-900">
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                Offline Mode
              </span>
            )}
          </div>
        </div>

        {/* GPS Status Message (Denied / Locating / Fallback) */}
        {location.gpsMessage && (
          <div
            role="status"
            data-testid="gps-status-banner"
            className="mt-2 rounded-xl border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800"
          >
            {location.gpsMessage}
          </div>
        )}

        {/* Persona Selector */}
        <div className="mt-3" role="group" aria-label="Household or user persona">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PERSONA_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = persona === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`persona-${opt.id}`}
                  aria-pressed={active}
                  onClick={() => onSelectPersona(opt.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1 ${
                    active
                      ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Proactive Alert Banner */}
        {showProactiveAlert && (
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
        )}
      </div>
    </header>
  );
});

import { memo } from 'react';
import { Droplets, Home, Info, RefreshCw, ShieldAlert, Thermometer, Wind } from 'lucide-react';
import type { AirTelemetry, ForecastWindowSummary, IaqHackCard } from '../types/cleanair';
import type { AqiSeverityMeta } from '../utils/forecastAnalyzer';
import { ForecastChart } from './ForecastChart';

interface TodayDashboardProps {
  telemetry: AirTelemetry;
  loading: boolean;
  severityMeta: AqiSeverityMeta;
  forecastWindows: ForecastWindowSummary;
  iaqHacks: IaqHackCard[];
  onRefresh: () => void;
}

const SOURCE_LABELS: Record<AirTelemetry['source'], { label: string; style: string }> = {
  live: {
    label: 'Live Open-Meteo Telemetry',
    style: 'bg-emerald-100 text-emerald-950 border-emerald-300',
  },
  cached: {
    label: 'Cached Telemetry (10m TTL)',
    style: 'bg-sky-100 text-sky-950 border-sky-300',
  },
  'offline-fallback': {
    label: 'Regional Fallback (Not Live)',
    style: 'bg-amber-100 text-amber-950 border-amber-300',
  },
  simulated: {
    label: 'Simulated Smog Mode (Not Live)',
    style: 'bg-rose-100 text-rose-950 border-rose-300',
  },
};

export const TodayDashboard = memo(function TodayDashboard({
  telemetry,
  loading,
  severityMeta,
  forecastWindows,
  iaqHacks,
  onRefresh,
}: TodayDashboardProps) {
  const sourceBadge = SOURCE_LABELS[telemetry.source];

  return (
    <div className="space-y-5">
      {/* US AQI Hero Card */}
      <section
        aria-labelledby="aqi-hero-heading"
        className={`rounded-2xl bg-gradient-to-br ${severityMeta.heroGradient} p-5 text-white shadow-md`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="telemetry-source-badge"
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${sourceBadge.style}`}
              >
                {sourceBadge.label}
              </span>
              <span className="text-xs text-white/80">
                Updated{' '}
                {new Date(telemetry.fetchedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <h2 id="aqi-hero-heading" className="mt-2 text-lg font-bold sm:text-xl">
              {telemetry.locality}
            </h2>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh air quality telemetry"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors motion-reduce:transition-none hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Main AQI Number + Weather Strip */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-6">
            <div className="flex items-baseline gap-3">
              <span
                data-testid="hero-us-aqi"
                className="text-5xl font-extrabold tracking-tight sm:text-6xl"
              >
                {telemetry.usAqi}
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                  US AQI
                </p>
                <span
                  data-testid="hero-severity-level"
                  className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${severityMeta.badgeBg} ${severityMeta.badgeText}`}
                >
                  {severityMeta.level}
                </span>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-white/95">
              {severityMeta.plainEnglishSummary}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:col-span-6">
            <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
              <div className="flex items-center gap-1 text-xs text-white/80">
                <Thermometer className="h-3.5 w-3.5" aria-hidden="true" />
                Temp
              </div>
              <p className="mt-1 text-lg font-bold">{telemetry.temperatureC}°C</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
              <div className="flex items-center gap-1 text-xs text-white/80">
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                Humidity
              </div>
              <p className="mt-1 text-lg font-bold">{telemetry.humidityPct}%</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
              <div className="flex items-center gap-1 text-xs text-white/80">
                <Wind className="h-3.5 w-3.5" aria-hidden="true" />
                Wind
              </div>
              <p className="mt-1 text-lg font-bold">{telemetry.windKmh} km/h</p>
            </div>
          </div>
        </div>

        {/* Pollutant Breakdown Pills */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/15 pt-3 sm:grid-cols-4">
          {(
            [
              { key: 'PM2.5', value: `${telemetry.pm25} µg/m³` },
              { key: 'PM10', value: `${telemetry.pm10} µg/m³` },
              { key: 'NO2', value: `${telemetry.no2} µg/m³` },
              { key: 'O3', value: `${telemetry.o3} µg/m³` },
            ] as const
          ).map((item) => {
            const isDom = telemetry.dominantPollutant === item.key;
            return (
              <div
                key={item.key}
                className={`rounded-xl px-3 py-2 text-xs ${
                  isDom
                    ? 'border border-white/60 bg-white/20 font-bold'
                    : 'bg-white/10 text-white/90'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span>{item.key}</span>
                  {isDom && (
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-slate-900">
                      DOMINANT
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm font-bold text-white">{item.value}</p>
              </div>
            );
          })}
        </div>

        {telemetry.staleNote && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-black/25 px-3 py-2 text-xs text-white/95">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{telemetry.staleNote}</span>
          </p>
        )}
      </section>

      {/* 24-Hour Forecast Chart */}
      <ForecastChart
        hourly={telemetry.hourly}
        windows={forecastWindows}
        isSimulated={telemetry.isSimulated}
      />

      {/* Low-Cost Indoor Air Quality (IAQ) Hacks */}
      <section aria-labelledby="iaq-hacks-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="iaq-hacks-heading" className="text-base font-bold text-slate-900 sm:text-lg">
              Low-Cost Indoor Air Quality (IAQ) Hacks &amp; Routines
            </h2>
            <p className="text-xs text-slate-600">
              Practical, affordable habits tailored to today’s dispersion forecast.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            Personal Exposure Focus
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {iaqHacks.map((hack) => (
            <article
              key={hack.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                    {hack.costLabel}
                  </span>
                  <span className="text-xs font-semibold text-slate-600">{hack.timingBadge}</span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-slate-900 sm:text-base">{hack.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {hack.actionSummary}
                </p>
              </div>

              <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                <p className="font-semibold text-emerald-900">
                  Exposure Reduction:{' '}
                  <span className="font-normal text-slate-800">
                    {hack.estimatedExposureReduction}
                  </span>
                </p>
                <p className="font-semibold text-teal-900">
                  Emissions / Energy:{' '}
                  <span className="font-normal text-slate-800">
                    {hack.estimatedEmissionsAvoided}
                  </span>
                </p>
                <p className="text-[11px] leading-snug text-slate-600">{hack.assumptionsNote}</p>
              </div>
            </article>
          ))}
        </div>

        {/* Impact Transparency Callout */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-300 bg-slate-100 p-4 text-xs text-slate-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Impact Transparency:</strong> Indoor hacks reduce your household’s personal
            inhaled PM2.5/PM10 exposure and avoid small localized emissions. Estimates carry
            uncertainty depending on room leakage, floor level, and outdoor wind, and{' '}
            <strong>do not imply individual actions changed city-wide ambient AQI</strong>.
          </p>
        </div>
      </section>
    </div>
  );
});

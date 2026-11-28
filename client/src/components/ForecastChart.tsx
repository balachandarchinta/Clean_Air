import { memo } from 'react';
import { Clock, ShieldCheck, AlertOctagon } from 'lucide-react';
import type { ForecastWindowSummary, HourlyAqiPoint } from '../types/cleanair';

interface ForecastChartProps {
  hourly: HourlyAqiPoint[];
  windows: ForecastWindowSummary;
  isSimulated: boolean;
}

export const ForecastChart = memo(function ForecastChart({
  hourly,
  windows,
  isSimulated,
}: ForecastChartProps) {
  const maxAqi = Math.max(200, ...hourly.map((pt) => pt.usAqi));
  const chartWidth = 600;
  const chartHeight = 165;
  const barGap = 4;
  const count = Math.max(1, hourly.length);
  const barWidth = Math.max(10, Math.floor((chartWidth - barGap * (count + 1)) / count));

  return (
    <section
      aria-labelledby="forecast-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="forecast-heading" className="text-base font-bold text-slate-900 sm:text-lg">
            24-Hour Air &amp; Ventilation Forecast
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {isSimulated
              ? 'Simulated winter smog curve highlighting afternoon dispersion vs. morning inversion.'
              : 'Hourly US AQI trend highlighting your cleanest ventilation window vs. peak smog.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          3-Hr Rolling Windows
        </span>
      </div>

      {/* Safest vs Peak Window Highlight Cards */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div
          data-testid="safest-window-card"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-900">
            <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Safest Outdoor / Ventilation Window
          </div>
          <p className="mt-1 text-lg font-extrabold text-emerald-950">{windows.safestLabel}</p>
          <p className="text-xs text-emerald-900">
            Forecast avg US AQI <strong>{windows.safestAvgAqi}</strong> · Best time for brief
            cross-ventilation or essential errands.
          </p>
        </div>

        <div
          data-testid="peak-window-card"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-900">
            <AlertOctagon className="h-4 w-4 text-rose-700" aria-hidden="true" />
            Peak Smog Window
          </div>
          <p className="mt-1 text-lg font-extrabold text-rose-950">{windows.peakLabel}</p>
          <p className="text-xs text-rose-900">
            Forecast avg US AQI <strong>{windows.peakAvgAqi}</strong> · Keep exterior windows
            closed &amp; avoid strenuous outdoor workouts.
          </p>
        </div>
      </div>

      {/* Responsive SVG Bar Chart */}
      <div className="mt-4 w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight + 26}`}
          className="h-auto w-full"
          role="img"
          aria-label={`24-hour AQI bar chart. Safest window is ${windows.safestLabel} averaging ${windows.safestAvgAqi} AQI. Peak smog window is ${windows.peakLabel} averaging ${windows.peakAvgAqi} AQI.`}
        >
          {/* Reference gridlines */}
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = chartHeight - Math.round(chartHeight * ratio);
            const labelVal = Math.round(maxAqi * ratio);
            return (
              <g key={ratio}>
                <line
                  x1="0"
                  x2={chartWidth}
                  y1={y}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text x="4" y={Math.max(10, y - 3)} fontSize="9" fill="#64748b">
                  {labelVal}
                </text>
              </g>
            );
          })}

          {hourly.map((pt, idx) => {
            const h = Math.max(8, Math.round((pt.usAqi / maxAqi) * (chartHeight - 16)));
            const x = barGap + idx * (barWidth + barGap);
            const y = chartHeight - h;
            const isSafest = idx >= windows.safestStartIdx && idx <= windows.safestEndIdx;
            const isPeak = idx >= windows.peakStartIdx && idx <= windows.peakEndIdx;

            let fill = '#64748b';
            if (isSafest) fill = '#059669';
            else if (isPeak) fill = '#be123c';
            else if (pt.usAqi > 200) fill = '#9333ea';
            else if (pt.usAqi > 150) fill = '#e11d48';
            else if (pt.usAqi > 100) fill = '#d97706';

            return (
              <g key={pt.isoTime}>
                <rect x={x} y={y} width={barWidth} height={h} rx="3" fill={fill}>
                  <title>{`${pt.hourLabel}: US AQI ${pt.usAqi} (PM2.5 ${pt.pm25} µg/m³)`}</title>
                </rect>
                {idx % 3 === 0 && (
                  <text
                    x={x + barWidth / 2}
                    y={chartHeight + 16}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#334155"
                    fontWeight={isSafest || isPeak ? '700' : '500'}
                  >
                    {pt.hourLabel.slice(0, 2)}h
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-emerald-600" aria-hidden="true" />
          Safest Window ({windows.safestLabel})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-rose-700" aria-hidden="true" />
          Peak Smog ({windows.peakLabel})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-slate-500" aria-hidden="true" />
          Other Hours
        </span>
      </div>
    </section>
  );
});

import { memo } from 'react';
import { Info } from 'lucide-react';
import type { DualTrackPoint } from '../../types/cleanair';

interface TrackBarChartProps {
  title: string;
  ariaLabel: string;
  containerClass: string;
  headingClass: string;
  barFill: string;
  valueFill: string;
  points: ReadonlyArray<{ day: string; value: number; tooltip: string }>;
  maxValue: number;
}

const TrackBarChart = memo(function TrackBarChart({
  title,
  ariaLabel,
  containerClass,
  headingClass,
  barFill,
  valueFill,
  points,
  maxValue,
}: TrackBarChartProps) {
  return (
    <div className={`rounded-xl border p-3.5 ${containerClass}`}>
      <h3 className={`text-xs font-bold uppercase tracking-wide ${headingClass}`}>{title}</h3>
      <svg viewBox="0 0 280 120" className="mt-2 h-auto w-full" role="img" aria-label={ariaLabel}>
        {points.map((pt, idx) => {
          const barH = Math.max(10, Math.round((pt.value / maxValue) * 86));
          const x = 10 + idx * 38;
          const y = 96 - barH;
          return (
            <g key={pt.day}>
              <rect x={x} y={y} width="24" height={barH} rx="4" fill={barFill}>
                <title>{pt.tooltip}</title>
              </rect>
              <text
                x={x + 12}
                y={y - 3}
                textAnchor="middle"
                fontSize="9"
                fill={valueFill}
                fontWeight="700"
              >
                {pt.value}
              </text>
              <text x={x + 12} y="112" textAnchor="middle" fontSize="9" fill="#334155">
                {pt.day}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});

interface DualTrackChartProps {
  series: readonly DualTrackPoint[];
  transparencyNote: string;
}

export const DualTrackChart = memo(function DualTrackChart({
  series,
  transparencyNote,
}: DualTrackChartProps) {
  const maxActions = Math.max(350, ...series.map((d) => d.communityActions));
  const maxAqi = Math.max(300, ...series.map((d) => d.stationUsAqi));

  const actionPoints = series.map((pt) => ({
    day: pt.day,
    value: pt.communityActions,
    tooltip: `${pt.day}: ${pt.communityActions} community actions logged`,
  }));

  const aqiPoints = series.map((pt) => ({
    day: pt.day,
    value: pt.stationUsAqi,
    tooltip: `${pt.day}: Station US AQI ${pt.stationUsAqi}`,
  }));

  return (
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
        <TrackBarChart
          title="Track 1: Community Participation (Actions Logged)"
          ariaLabel="Bar chart of weekly community clean-air actions logged rising from 120 to 312"
          containerClass="border-emerald-200 bg-emerald-50/60"
          headingClass="text-emerald-950"
          barFill="#047857"
          valueFill="#065f46"
          points={actionPoints}
          maxValue={maxActions}
        />

        <TrackBarChart
          title="Track 2: Measured Station AQI (Independent Ambient Trend)"
          ariaLabel="Line and bar chart of independently measured station US AQI fluctuating between 174 and 244"
          containerClass="border-amber-200 bg-amber-50/60"
          headingClass="text-amber-950"
          barFill="#b45309"
          valueFill="#78350f"
          points={aqiPoints}
          maxValue={maxAqi}
        />
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-100 p-3 text-xs text-slate-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
        <p>{transparencyNote}</p>
      </div>
    </section>
  );
});

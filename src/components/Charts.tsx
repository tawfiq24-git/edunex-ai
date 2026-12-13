import React, { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  unit?: string;
}

export function BarComparisonChart({
  data,
  primaryLabel = 'Score',
  secondaryLabel,
  maxValue = 100,
  height = 220,
}: {
  data: BarDatum[];
  primaryLabel?: string;
  secondaryLabel?: string;
  maxValue?: number;
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No chart data available yet.
      </div>
    );
  }

  const width = Math.max(460, data.length * 90);
  const padTop = 20;
  const padBottom = 42;
  const padLeft = 40;
  const padRight = 16;
  const plotHeight = height - padTop - padBottom;
  const plotWidth = width - padLeft - padRight;
  const groupWidth = plotWidth / data.length;

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[420px]">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Comparison chart">
          {[0, 25, 50, 75, 100].map((tick) => {
            const val = (tick / 100) * maxValue;
            const y = padTop + plotHeight - (val / maxValue) * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {Math.round(val)}
                </text>
              </g>
            );
          })}

          {data.map((d, idx) => {
            const centerX = padLeft + idx * groupWidth + groupWidth / 2;
            const hasSecondary = typeof d.secondaryValue === 'number' && Boolean(secondaryLabel);
            const barW = hasSecondary ? Math.min(24, groupWidth * 0.28) : Math.min(34, groupWidth * 0.44);
            const gap = hasSecondary ? 4 : 0;

            const h1 = Math.max(2, (Math.min(maxValue, Math.max(0, d.value)) / maxValue) * plotHeight);
            const y1 = padTop + plotHeight - h1;
            const x1 = hasSecondary ? centerX - barW - gap / 2 : centerX - barW / 2;

            const h2 = hasSecondary
              ? Math.max(2, (Math.min(maxValue, Math.max(0, d.secondaryValue ?? 0)) / maxValue) * plotHeight)
              : 0;
            const y2 = padTop + plotHeight - h2;
            const x2 = centerX + gap / 2;

            const isHovered = hoveredIdx === idx;
            const shortLabel = d.label.length > 12 ? `${d.label.slice(0, 11)}…` : d.label;

            return (
              <g
                key={`${d.label}-${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x1}
                  y={y1}
                  width={barW}
                  height={h1}
                  rx={4}
                  className={isHovered ? 'fill-blue-600' : 'fill-blue-700 dark:fill-blue-500'}
                />
                {hasSecondary && (
                  <rect
                    x={x2}
                    y={y2}
                    width={barW}
                    height={h2}
                    rx={4}
                    className={isHovered ? 'fill-cyan-500' : 'fill-cyan-600 dark:fill-cyan-400'}
                  />
                )}
                <text
                  x={centerX}
                  y={height - 16}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-400 text-[11px]"
                >
                  {shortLabel}
                </text>
                {isHovered && (
                  <g>
                    <rect
                      x={Math.min(width - 148, Math.max(8, centerX - 68))}
                      y={Math.max(4, Math.min(y1, hasSecondary ? y2 : y1) - 34)}
                      width={136}
                      height={26}
                      rx={6}
                      className="fill-slate-900 dark:fill-slate-100"
                    />
                    <text
                      x={Math.min(width - 80, Math.max(76, centerX))}
                      y={Math.max(21, Math.min(y1, hasSecondary ? y2 : y1) - 17)}
                      textAnchor="middle"
                      className="fill-white dark:fill-slate-900 text-[11px] font-mono tabular-nums"
                    >
                      {hasSecondary
                        ? `${Math.round(d.value)}${d.unit ?? '%'} / ${Math.round(d.secondaryValue ?? 0)}${d.unit ?? '%'}`
                        : `${Math.round(d.value)}${d.unit ?? '%'}`}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        <div className="flex items-center gap-6 mt-2 px-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-blue-700 dark:bg-blue-500 inline-block" />
            {primaryLabel}
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-cyan-600 dark:bg-cyan-400 inline-block" />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export interface LineDatum {
  label: string;
  value: number;
}

export function TrendLineChart({
  data,
  unit = '%',
  maxValue = 100,
  height = 200,
}: {
  data: LineDatum[];
  unit?: string;
  maxValue?: number;
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No trend history recorded yet.
      </div>
    );
  }

  const width = 520;
  const padTop = 20;
  const padBottom = 34;
  const padLeft = 40;
  const padRight = 24;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = data.map((d, idx) => {
    const x = data.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (data.length - 1)) * plotW;
    const clamped = Math.min(maxValue, Math.max(0, d.value));
    const y = padTop + plotH - (clamped / maxValue) * plotH;
    return { ...d, x, y };
  });

  const linePath = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
      : '';

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[360px]" role="img" aria-label="Trend line chart">
        <defs>
          <linearGradient id="cpAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((tick) => {
          const val = (tick / 100) * maxValue;
          const y = padTop + plotH - (val / maxValue) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono tabular-nums"
              >
                {Math.round(val)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#cpAreaFill)" />}
        {points.length > 1 && (
          <path d={linePath} fill="none" className="stroke-blue-700 dark:stroke-cyan-400" strokeWidth={2.5} />
        )}

        {points.map((p, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={`${p.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 6 : 4.5}
                className="fill-white dark:fill-slate-900 stroke-blue-700 dark:stroke-cyan-400"
                strokeWidth={2.5}
              />
              <text
                x={p.x}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-600 dark:fill-slate-400 text-[11px]"
              >
                {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
              </text>
              {isHovered && (
                <g>
                  <rect
                    x={Math.min(width - 110, Math.max(8, p.x - 48))}
                    y={Math.max(4, p.y - 34)}
                    width={96}
                    height={24}
                    rx={6}
                    className="fill-slate-900 dark:fill-slate-100"
                  />
                  <text
                    x={Math.min(width - 62, Math.max(56, p.x))}
                    y={Math.max(20, p.y - 18)}
                    textAnchor="middle"
                    className="fill-white dark:fill-slate-900 text-[11px] font-mono tabular-nums"
                  >
                    {p.label}: {Math.round(p.value * 10) / 10}
                    {unit}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ProgressBar({
  value,
  label,
  tone = 'blue',
}: {
  value: number;
  label?: string;
  tone?: 'blue' | 'cyan' | 'emerald' | 'amber';
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  const fillClass =
    tone === 'cyan'
      ? 'bg-cyan-600 dark:bg-cyan-400'
      : tone === 'emerald'
        ? 'bg-emerald-600 dark:bg-emerald-400'
        : tone === 'amber'
          ? 'bg-amber-600 dark:bg-amber-400'
          : 'bg-blue-700 dark:bg-blue-500';

  return (
    <div className="w-full">
      {label && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-slate-600 dark:text-slate-400">{label}</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">{clamped}%</span>
        </div>
      )}
      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${fillClass}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

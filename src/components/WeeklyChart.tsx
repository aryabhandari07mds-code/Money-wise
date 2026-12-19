import { useState } from 'react';
import type { DailyPoint } from '../types/finance';
import { formatINR, pluralize } from '../utils/format';

interface WeeklyChartProps {
  points: DailyPoint[];
  weekOut: number;
  weekIn: number;
}

type TelemetryMode = 'spent' | 'flow';

export function WeeklyChart({ points, weekOut, weekIn }: WeeklyChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [mode, setMode] = useState<TelemetryMode>('spent');

  const maxSpent = points.reduce((max, p) => (p.spent > max ? p.spent : max), 0);
  const maxBoth = points.reduce((max, p) => Math.max(max, p.spent, p.received), 0);
  const rawMax = mode === 'flow' ? maxBoth : maxSpent;
  const scaleMax = rawMax > 0 ? rawMax : 1;

  const noSpendDays = points.filter((p) => p.spent === 0).length;
  const dailyAvg = Math.round(weekOut / 7);
  const activePoint = selectedIndex !== null ? points[selectedIndex] ?? null : null;

  return (
    <section
      aria-labelledby="weekly-chart-heading"
      className="hud-panel flex h-full flex-col rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="weekly-chart-heading" className="text-base font-bold text-ink">
            This week
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">Last 7 days including today</p>
        </div>

        <div
          role="group"
          aria-label="Weekly chart mode"
          className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-canvas p-1"
        >
          <button
            type="button"
            aria-pressed={mode === 'spent'}
            onClick={() => setMode('spent')}
            className={`min-h-[32px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'spent'
                ? 'bg-brand-soft text-brand border border-line-accent'
                : 'border border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            Spent
          </button>
          <button
            type="button"
            aria-pressed={mode === 'flow'}
            onClick={() => setMode('flow')}
            className={`min-h-[32px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'flow'
                ? 'bg-brand-soft text-brand border border-line-accent'
                : 'border border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            In vs Out
          </button>
        </div>
      </div>

      {/* Live readout strip */}
      <div
        aria-live="polite"
        className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line-subtle bg-canvas px-3 py-2 text-xs"
      >
        {activePoint ? (
          <div className="font-data flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-ink">
              {activePoint.isToday ? 'Today' : `${activePoint.weekday} ${activePoint.label}`}
            </span>
            <span className="text-ink-muted">·</span>
            <span className="text-brand">Out {formatINR(activePoint.spent)}</span>
            {activePoint.received > 0 ? (
              <>
                <span className="text-ink-muted">·</span>
                <span className="text-positive">In +{formatINR(activePoint.received)}</span>
              </>
            ) : null}
          </div>
        ) : (
          <span className="text-ink-muted">
            Hover or tap a day to inspect
          </span>
        )}

        <div className="font-data flex items-center gap-3 text-[11px]">
          <span className="text-ink-secondary">Out {formatINR(weekOut)}</span>
          {weekIn > 0 ? <span className="text-positive">In +{formatINR(weekIn)}</span> : null}
        </div>
      </div>

      <div
        className="mt-5 flex flex-1 flex-col justify-end"
        onMouseLeave={() => setSelectedIndex(null)}
      >
        <div className="relative h-[140px] w-full">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col justify-between"
          >
            <div className="relative flex items-center">
              <span className="font-data w-12 pr-2 text-left text-[11px] leading-none text-ink-muted">
                {rawMax > 0 ? formatINR(Math.ceil(rawMax)) : ''}
              </span>
              <div className="h-px flex-1 border-t border-dashed border-line" />
            </div>
            <div className="relative flex items-center">
              <span className="font-data w-12 pr-2 text-left text-[11px] leading-none text-ink-muted">
                {rawMax > 0 ? formatINR(Math.round(rawMax / 2)) : ''}
              </span>
              <div className="h-px flex-1 border-t border-dashed border-line-subtle" />
            </div>
            <div className="relative flex items-center">
              <span className="font-data w-12 pr-2 text-left text-[11px] leading-none text-ink-muted">
                ₹0
              </span>
              <div className="h-px flex-1 bg-line" />
            </div>
          </div>

          <div className="absolute inset-x-0 top-[5px] bottom-[5px] z-10 grid grid-cols-7 items-end gap-1.5 pl-12 sm:gap-2">
            {points.map((point, index) => {
              const isSelected = selectedIndex === index;
              const spentRatio = point.spent > 0 ? Math.max(0.05, point.spent / scaleMax) : 0;
              const inRatio = point.received > 0 ? Math.max(0.05, point.received / scaleMax) : 0;

              return (
                <button
                  key={point.date}
                  type="button"
                  aria-label={`${point.isToday ? 'Today' : `${point.weekday} ${point.label}`}: spent ${formatINR(point.spent)}${point.received > 0 ? `, received ${formatINR(point.received)}` : ''}`}
                  aria-pressed={isSelected}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onFocus={() => setSelectedIndex(index)}
                  onClick={() => setSelectedIndex(isSelected ? null : index)}
                  className="group flex h-full min-w-0 items-end justify-center gap-1 rounded-sm focus-visible:outline-offset-2"
                >
                  {mode === 'flow' ? (
                    <>
                      <div className="flex h-full w-full max-w-[12px] items-end">
                        {point.received > 0 ? (
                          <div
                            className={`h-full w-full origin-bottom rounded-t-sm transition-transform duration-150 ${
                              isSelected ? 'bg-positive' : 'bg-positive/75 group-hover:bg-positive'
                            }`}
                            style={{ transform: `scaleY(${inRatio})` }}
                          />
                        ) : (
                          <div className="h-[2px] w-full rounded-full bg-line-subtle" />
                        )}
                      </div>
                      <div className="flex h-full w-full max-w-[12px] items-end">
                        {point.spent > 0 ? (
                          <div
                            className={`h-full w-full origin-bottom rounded-t-sm transition-transform duration-150 ${
                              isSelected ? 'bg-brand-hover' : 'bg-brand/80 group-hover:bg-brand'
                            }`}
                            style={{ transform: `scaleY(${spentRatio})` }}
                          />
                        ) : (
                          <div className="h-[2px] w-full rounded-full bg-line-subtle" />
                        )}
                      </div>
                    </>
                  ) : point.spent > 0 ? (
                    <div
                      className={`h-full w-full max-w-[24px] origin-bottom rounded-t-sm transition-transform duration-150 ${
                        isSelected
                          ? 'bg-brand-hover'
                          : point.isToday
                            ? 'bg-brand'
                            : 'bg-brand/60 group-hover:bg-brand'
                      }`}
                      style={{ transform: `scaleY(${spentRatio})` }}
                    />
                  ) : (
                    <div
                      className={`h-[3px] w-full max-w-[20px] rounded-full transition-colors duration-150 ${
                        isSelected ? 'bg-brand' : 'bg-line group-hover:bg-ink-muted'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-2 grid grid-cols-7 gap-1.5 pl-12 sm:gap-2">
          {points.map((point, index) => {
            const isSelected = selectedIndex === index;
            return (
              <button
                key={point.date}
                type="button"
                tabIndex={-1}
                onMouseEnter={() => setSelectedIndex(index)}
                onClick={() => setSelectedIndex(isSelected ? null : index)}
                className="font-data flex flex-col items-center leading-tight"
              >
                <span
                  className={`text-[11px] ${
                    point.isToday || isSelected ? 'font-semibold text-brand' : 'text-ink-muted'
                  }`}
                >
                  {point.isToday ? 'Today' : point.weekday}
                </span>
                <span
                  className={`mt-0.5 text-[11px] ${
                    point.isToday || isSelected ? 'text-ink' : 'text-ink-muted'
                  }`}
                >
                  {point.dayNumber}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3 text-xs text-ink-muted">
        <span className="font-data">Average {formatINR(dailyAvg)} / day</span>
        {mode === 'flow' ? (
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-positive" />
              In
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-brand" />
              Out
            </span>
          </div>
        ) : (
          <span className="font-data">{pluralize(noSpendDays, 'no-spend day')}</span>
        )}
      </div>
    </section>
  );
}

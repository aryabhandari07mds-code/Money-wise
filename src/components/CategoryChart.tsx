import { useState } from 'react';
import type { CategorySummary, ChartRange } from '../types/finance';
import { formatINR, formatPercent, pluralize } from '../utils/format';

interface CategoryChartProps {
  items: CategorySummary[];
  total: number;
  range: ChartRange;
  onRangeChange: (range: ChartRange) => void;
  onSelectCategory: (category: string) => void;
  onAddExpense: () => void;
}

const RANGE_OPTIONS: { value: ChartRange; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];

const SIZE = 192;
const STROKE = 22;
const CENTER = SIZE / 2;
const RADIUS = (SIZE - STROKE) / 2 - 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function CategoryChart({
  items,
  total,
  range,
  onRangeChange,
  onSelectCategory,
  onAddExpense,
}: CategoryChartProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const activeItem = hoveredCategory
    ? items.find((item) => item.category === hoveredCategory) ?? null
    : null;

  const gap = items.length > 1 ? 3 : 0;
  let cumulativeFraction = 0;

  const segments = items.map((item) => {
    const fraction = total > 0 ? item.amount / total : 0;
    const rawLength = fraction * CIRCUMFERENCE;
    const dashLength = Math.max(rawLength > 0 ? 2 : 0, rawLength - gap);
    const dashOffset = -cumulativeFraction * CIRCUMFERENCE;
    cumulativeFraction += fraction;
    return {
      item,
      dashLength,
      dashOffset,
    };
  });

  const rangeDescription =
    range === 'week'
      ? 'Last 7 days'
      : range === 'month'
        ? 'Current month'
        : 'All recorded expenses';

  return (
    <section
      aria-labelledby="category-chart-heading"
      className="hud-panel flex h-full flex-col rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="category-chart-heading" className="text-base font-bold text-ink">
            Spending by category
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">{rangeDescription}</p>
        </div>

        <div
          role="group"
          aria-label="Spending chart time range"
          className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-canvas p-1"
        >
          {RANGE_OPTIONS.map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setHoveredCategory(null);
                  onRangeChange(option.value);
                }}
                className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ${
                  active
                    ? 'bg-brand-soft text-brand border border-line-accent'
                    : 'border border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {items.length === 0 || total <= 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
          <p className="text-sm font-semibold text-ink">No expenses in this period</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-muted">
            {range === 'all'
              ? 'Record your first expense to see how your spending splits across categories.'
              : 'Try switching to All time or log a new expense.'}
          </p>
          <button
            type="button"
            onClick={onAddExpense}
            className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-line-accent bg-brand-soft px-4 py-2 text-xs font-semibold text-brand transition-colors duration-150 hover:bg-surface-elevated whitespace-nowrap shrink-0"
          >
            Add expense
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-1 flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div
            className="relative flex shrink-0 items-center justify-center"
            onMouseLeave={() => setHoveredCategory(null)}
          >
            <svg
              width={SIZE}
              height={SIZE}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              role="img"
              aria-label={`Donut chart of spending by category totaling ${formatINR(total)}. Top category is ${items[0].category} at ${formatPercent(items[0].share)}.`}
              className="-rotate-90 overflow-visible"
            >
              {/* Outer telemetry calibration ring */}
              <circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS + 14}
                fill="none"
                stroke="#1e2d42"
                strokeWidth={1}
                strokeDasharray="2 6"
              />
              {/* Inner track */}
              <circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke="#131d2d"
                strokeWidth={STROKE}
              />
              {segments.map(({ item, dashLength, dashOffset }) => {
                const isActive = hoveredCategory === item.category;
                const isDimmed = hoveredCategory !== null && !isActive;
                return (
                  <circle
                    key={item.category}
                    cx={CENTER}
                    cy={CENTER}
                    r={RADIUS}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={isActive ? STROKE + 3 : STROKE}
                    strokeDasharray={`${dashLength} ${CIRCUMFERENCE}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                    className="cursor-pointer transition-opacity duration-150"
                    style={{ opacity: isDimmed ? 0.25 : 1 }}
                    onMouseEnter={() => setHoveredCategory(item.category)}
                    onClick={() => onSelectCategory(item.category)}
                  >
                    <title>
                      {item.category}: {formatINR(item.amount)} ({formatPercent(item.share)})
                    </title>
                  </circle>
                );
              })}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
              <span className="max-w-full truncate text-[11px] text-ink-muted">
                {activeItem ? activeItem.category : 'Total spent'}
              </span>
              <span className="mt-0.5 font-data text-lg font-bold tracking-tight text-ink">
                {formatINR(activeItem ? activeItem.amount : total)}
              </span>
              <span className="font-data text-[11px] text-brand">
                {activeItem
                  ? `${formatPercent(activeItem.share)} share`
                  : pluralize(items.length, 'category', 'categories')}
              </span>
            </div>
          </div>

          <div className="w-full min-w-0 flex-1 space-y-2">
            {items.map((item) => {
              const isHighlighted = hoveredCategory === item.category;
              const isDimmed = hoveredCategory !== null && !isHighlighted;
              const barScale = Math.max(0.02, Math.min(1, item.share / 100));
              return (
                <button
                  key={item.category}
                  type="button"
                  onMouseEnter={() => setHoveredCategory(item.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onFocus={() => setHoveredCategory(item.category)}
                  onBlur={() => setHoveredCategory(null)}
                  onClick={() => onSelectCategory(item.category)}
                  className={`group block w-full rounded-lg border px-2.5 py-2 text-left transition-all duration-150 ${
                    isHighlighted
                      ? 'border-line-accent bg-surface-muted'
                      : 'border-transparent hover:border-line hover:bg-surface-muted/70'
                  } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-sm text-ink group-hover:text-brand">
                        {item.category}
                      </span>
                    </div>
                    <div className="font-data flex shrink-0 items-baseline gap-2.5">
                      <span className="text-sm font-semibold text-ink">
                        {formatINR(item.amount)}
                      </span>
                      <span className="w-9 text-right text-xs text-ink-muted">
                        {formatPercent(item.share)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full w-full origin-left rounded-full transition-transform duration-200"
                      style={{
                        backgroundColor: item.color,
                        transform: `scaleX(${barScale})`,
                      }}
                    />
                  </div>
                </button>
              );
            })}
            <p className="px-2.5 pt-1 text-xs text-ink-muted">
              Select a category to filter its entries in history.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

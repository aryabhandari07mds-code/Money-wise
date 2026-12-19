import { Check, Circle } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type {
  BudgetStatus,
  GoalProgress,
  Milestone,
  MonthlyBudget,
  StreakInfo,
  Transaction,
} from '../types/finance';
import { addDaysISO, formatDisplayDate, formatShortDate, getMonthLabel } from '../utils/date';
import { formatINR, pluralize, validateAmount } from '../utils/format';

interface SavingsPlanViewProps {
  userName: string;
  goalProgress: GoalProgress;
  budget: MonthlyBudget;
  budgetStatus: BudgetStatus;
  streak: StreakInfo;
  milestones: Milestone[];
  transactions: Transaction[];
  balance: number;
  todayISO: string;
  onOpenGoalModal: () => void;
  onSaveBudget: (limit: number) => void;
}

export function SavingsPlanView({
  userName,
  goalProgress,
  budget,
  budgetStatus,
  streak,
  milestones,
  transactions,
  balance,
  todayISO,
  onOpenGoalModal,
  onSaveBudget,
}: SavingsPlanViewProps) {
  const [budgetInput, setBudgetInput] = useState(budget.limit > 0 ? String(budget.limit) : '');
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [budgetSavedNotice, setBudgetSavedNotice] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [boostDaily, setBoostDaily] = useState(30);

  useEffect(() => {
    setBudgetInput(budget.limit > 0 ? String(budget.limit) : '');
    setBudgetError(null);
  }, [budget.limit]);

  const handleBudgetSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = budgetInput.trim();
    if (!trimmed) {
      setBudgetError(null);
      onSaveBudget(0);
      setBudgetSavedNotice(true);
      window.setTimeout(() => setBudgetSavedNotice(false), 2500);
      return;
    }

    const result = validateAmount(trimmed, { allowZero: true, label: 'Monthly budget' });
    if (result.error || result.value === null) {
      setBudgetError(result.error);
      return;
    }

    setBudgetError(null);
    onSaveBudget(result.value);
    setBudgetSavedNotice(true);
    window.setTimeout(() => setBudgetSavedNotice(false), 2500);
  };

  // Last 14 days activity map for the no-spend streak strip
  const spentByDate = new Map<string, number>();
  let earliestDate: string | null = null;
  for (const t of transactions) {
    if (earliestDate === null || t.date < earliestDate) earliestDate = t.date;
    if (t.type === 'out') {
      spentByDate.set(t.date, (spentByDate.get(t.date) ?? 0) + t.amount);
    }
  }

  const last14Days = Array.from({ length: 14 }, (_, idx) => {
    const offset = idx - 13;
    const date = addDaysISO(todayISO, offset);
    const untracked = earliestDate === null || date < earliestDate;
    const spentAmount = spentByDate.get(date) ?? 0;
    return {
      date,
      label: formatShortDate(date),
      spent: spentAmount > 0,
      spentAmount,
      untracked,
      isToday: offset === 0,
    };
  });

  const activeDayInfo = selectedDay
    ? last14Days.find((d) => d.date === selectedDay) ?? null
    : null;

  const unlockedCount = milestones.filter((m) => m.unlocked).length;
  const roundedGoalPct = Math.round(goalProgress.percent);
  const monthLabel = getMonthLabel(todayISO);

  const baseDaily = goalProgress.dailyNeeded ?? 0;
  const boostedDaily = baseDaily + boostDaily;
  const projectedDays =
    goalProgress.remaining > 0 && boostedDaily > 0
      ? Math.ceil(goalProgress.remaining / boostedDaily)
      : 0;
  const daysSaved =
    goalProgress.daysRemaining && goalProgress.daysRemaining > 0 && projectedDays > 0
      ? Math.max(0, goalProgress.daysRemaining - projectedDays)
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          {userName ? `${userName}'s savings plan` : 'Savings plan'}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Simulate daily savings speed, manage your monthly limit, and track streaks and
          milestones.
        </p>
      </div>

      {/* Row 1: Savings goal + Monthly budget */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <section
          aria-labelledby="plan-goal-heading"
          className="hud-panel hud-panel-reticle flex flex-col justify-between rounded-xl p-5 sm:p-7 lg:col-span-7"
        >
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="plan-goal-heading" className="text-base font-bold text-ink">
                  Savings goal
                </h2>
                <p className="font-data mt-0.5 text-xs text-ink-muted">
                  Calculated from your current balance of {formatINR(balance)}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenGoalModal}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-line-accent bg-brand-soft px-3.5 py-2 text-xs font-semibold text-brand transition-colors duration-150 hover:bg-surface-elevated whitespace-nowrap shrink-0"
              >
                {goalProgress.goal ? 'Edit goal' : 'Set goal'}
              </button>
            </div>

            {goalProgress.status === 'none' || !goalProgress.goal ? (
              <div className="mt-8 pb-4">
                <p className="text-sm font-semibold text-ink">No active savings goal</p>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
                  Pick something you are saving for — such as headphones, a book set, or a trip —
                  along with a target date. MoneyWise will calculate how much to save each day.
                </p>
              </div>
            ) : (
              <div className="mt-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-2xl font-bold tracking-tight text-ink">
                    {goalProgress.goal.name}
                  </p>
                  <p className="font-data text-xl font-bold text-ink">
                    {formatINR(goalProgress.goal.targetAmount)}
                  </p>
                </div>

                <div
                  role="progressbar"
                  aria-label={`Progress toward ${goalProgress.goal.name}`}
                  aria-valuenow={roundedGoalPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="relative mt-4 h-3 w-full overflow-hidden rounded-full bg-surface-elevated"
                >
                  <div
                    className={`h-full w-full origin-left rounded-full transition-transform duration-200 ${
                      goalProgress.status === 'reached'
                        ? 'bg-positive'
                        : goalProgress.status === 'overdue'
                          ? 'bg-danger'
                          : 'bg-brand'
                    }`}
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(1, goalProgress.percent / 100))})`,
                    }}
                  />
                  <span aria-hidden="true" className="absolute top-0 bottom-0 left-1/4 w-px bg-canvas/80" />
                  <span aria-hidden="true" className="absolute top-0 bottom-0 left-1/2 w-px bg-canvas/80" />
                  <span aria-hidden="true" className="absolute top-0 bottom-0 left-3/4 w-px bg-canvas/80" />
                </div>

                <div className="font-data mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span>
                    <span className="font-semibold text-ink">{formatINR(goalProgress.saved)}</span>{' '}
                    saved ({roundedGoalPct}%)
                    {goalProgress.remaining > 0
                      ? ` · ${formatINR(goalProgress.remaining)} still needed`
                      : ''}
                  </span>
                  <span>Target date: {formatDisplayDate(goalProgress.goal.targetDate)}</span>
                </div>

                {goalProgress.status === 'on-track' ? (
                  <div className="mt-5 rounded-lg border border-line bg-canvas p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="plan-boost-slider" className="text-xs font-semibold text-ink">
                        Daily boost simulator:{' '}
                        <span className="font-data text-brand">+{formatINR(boostDaily)}/day</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[0, 25, 50, 100].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setBoostDaily(preset)}
                            className={`font-data min-h-[28px] rounded border px-2 text-[11px] font-semibold transition-colors ${
                              boostDaily === preset
                                ? 'border-line-accent bg-brand-soft text-brand'
                                : 'border-line bg-surface text-ink-muted hover:text-ink'
                            }`}
                          >
                            +{formatINR(preset)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <input
                      id="plan-boost-slider"
                      type="range"
                      min={0}
                      max={200}
                      step={5}
                      value={boostDaily}
                      onChange={(e) => setBoostDaily(Number(e.target.value))}
                      className="hud-range mt-3"
                    />

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-ink-secondary">
                        Save{' '}
                        <span className="font-data font-semibold text-ink">
                          {formatINR(boostedDaily)}/day
                        </span>{' '}
                        to finish in{' '}
                        <span className="font-data font-semibold text-brand">
                          {pluralize(projectedDays, 'day')}
                        </span>{' '}
                        ({formatDisplayDate(addDaysISO(todayISO, projectedDays))})
                      </span>
                      <span className="font-data font-semibold text-positive">
                        {daysSaved > 0 ? `${pluralize(daysSaved, 'day')} sooner` : 'Base pace'}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {goalProgress.goal ? (
            <dl className="mt-6 grid grid-cols-3 divide-x divide-line-subtle border-t border-line-subtle pt-5 tabular-nums">
              <div className="pr-3 sm:pr-5">
                <dt className="text-xs text-ink-muted">Save per day</dt>
                <dd className="font-data mt-1 text-lg font-bold text-ink sm:text-xl">
                  {goalProgress.status === 'reached'
                    ? '₹0'
                    : goalProgress.dailyNeeded !== null
                      ? formatINR(goalProgress.dailyNeeded)
                      : '—'}
                </dd>
                <dd className="mt-0.5 text-xs text-ink-muted">
                  {goalProgress.status === 'reached'
                    ? 'Complete'
                    : goalProgress.status === 'overdue'
                      ? 'Past due date'
                      : 'Rounded up'}
                </dd>
              </div>

              <div className="px-3 sm:px-5">
                <dt className="text-xs text-ink-muted">Save per week</dt>
                <dd className="font-data mt-1 text-lg font-bold text-ink sm:text-xl">
                  {goalProgress.status === 'reached'
                    ? '₹0'
                    : goalProgress.weeklyNeeded !== null
                      ? formatINR(goalProgress.weeklyNeeded)
                      : '—'}
                </dd>
                <dd className="mt-0.5 text-xs text-ink-muted">7-day target</dd>
              </div>

              <div className="pl-3 sm:pl-5">
                <dt className="text-xs text-ink-muted">Time left</dt>
                <dd
                  className={`font-data mt-1 text-lg font-bold sm:text-xl ${
                    goalProgress.status === 'reached'
                      ? 'text-positive'
                      : goalProgress.status === 'overdue'
                        ? 'text-danger'
                        : 'text-brand'
                  }`}
                >
                  {goalProgress.daysRemaining === null
                    ? '—'
                    : goalProgress.daysRemaining > 0
                      ? pluralize(goalProgress.daysRemaining, 'day')
                      : goalProgress.daysRemaining === 0
                        ? 'Today'
                        : `${Math.abs(goalProgress.daysRemaining)}d ago`}
                </dd>
                <dd className="mt-0.5 text-xs text-ink-muted">
                  {goalProgress.status === 'reached' ? 'On time' : 'Until target'}
                </dd>
              </div>
            </dl>
          ) : null}
        </section>

        {/* Monthly spending budget */}
        <section
          aria-labelledby="plan-budget-heading"
          className="hud-panel flex flex-col justify-between rounded-xl p-5 sm:p-7 lg:col-span-5"
        >
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="plan-budget-heading" className="text-base font-bold text-ink">
                Monthly budget
              </h2>
              <span className="font-data text-xs text-ink-muted">{monthLabel}</span>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              Optional spending cap for this calendar month. Leave blank to turn off.
            </p>

            {budgetStatus.state !== 'unset' ? (
              <div className="mt-5">
                <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
                  <span className="font-data font-semibold text-ink">
                    {formatINR(budgetStatus.spent)} spent
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      budgetStatus.state === 'over'
                        ? 'text-danger'
                        : budgetStatus.state === 'near'
                          ? 'text-warning'
                          : 'text-positive'
                    }`}
                  >
                    {budgetStatus.state === 'over'
                      ? 'Over budget'
                      : budgetStatus.state === 'near'
                        ? 'Near limit'
                        : 'On track'}
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="Monthly spending budget used"
                  aria-valuenow={Math.min(100, Math.round(budgetStatus.percent))}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-elevated"
                >
                  <div
                    className={`h-full w-full origin-left rounded-full transition-transform duration-200 ${
                      budgetStatus.state === 'over'
                        ? 'bg-danger'
                        : budgetStatus.state === 'near'
                          ? 'bg-warning'
                          : 'bg-brand'
                    }`}
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(1, budgetStatus.percent / 100))})`,
                    }}
                  />
                </div>

                <p className="font-data mt-2 text-xs text-ink-muted">
                  {budgetStatus.state === 'over'
                    ? `${formatINR(budgetStatus.overBy)} over your ${formatINR(budgetStatus.limit)} limit.`
                    : `${formatINR(budgetStatus.remaining)} left of ${formatINR(budgetStatus.limit)} · ${formatINR(budgetStatus.dailyAllowance)}/day for ${pluralize(budgetStatus.daysLeftInMonth, 'day')}.`}
                </p>
              </div>
            ) : (
              <p className="mt-5 text-xs text-ink-muted tabular-nums">
                You have spent{' '}
                <span className="font-data font-semibold text-ink">
                  {formatINR(budgetStatus.spent)}
                </span>{' '}
                in {monthLabel} with no monthly limit set.
              </p>
            )}
          </div>

          <form
            onSubmit={handleBudgetSubmit}
            noValidate
            className="mt-6 border-t border-line-subtle pt-5"
          >
            <label
              htmlFor="monthly-budget-input"
              className="block text-xs font-semibold text-ink-secondary"
            >
              Monthly limit (₹)
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="relative flex-1">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-muted"
                >
                  ₹
                </span>
                <input
                  id="monthly-budget-input"
                  type="text"
                  inputMode="decimal"
                  value={budgetInput}
                  onChange={(e) => {
                    setBudgetInput(e.target.value);
                    if (budgetError) setBudgetError(null);
                  }}
                  placeholder="e.g. 1500"
                  aria-invalid={Boolean(budgetError)}
                  aria-describedby={budgetError ? 'budget-error' : undefined}
                  className={`font-data h-11 w-full rounded-lg border bg-canvas pl-7 pr-3 text-sm text-ink placeholder:text-ink-muted focus:bg-surface-muted ${
                    budgetError
                      ? 'border-danger focus:border-danger'
                      : 'border-line focus:border-brand'
                  }`}
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-brand-ink transition-colors duration-150 hover:bg-brand-hover whitespace-nowrap shrink-0"
              >
                Save
              </button>
            </div>
            {budgetError ? (
              <p id="budget-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                {budgetError}
              </p>
            ) : budgetSavedNotice ? (
              <p role="status" className="mt-1.5 text-xs font-semibold text-positive">
                Monthly budget updated.
              </p>
            ) : null}
          </form>
        </section>
      </div>

      {/* Row 2: Interactive 14-day No-spend streak + Milestones */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <section
          aria-labelledby="streak-heading"
          className="hud-panel flex flex-col justify-between rounded-xl p-5 sm:p-6 lg:col-span-4"
        >
          <div>
            <h2 id="streak-heading" className="text-base font-bold text-ink">
              No-spend streak
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Completed days in a row without expenses
            </p>

            <div className="mt-5 flex items-baseline gap-6 tabular-nums">
              <div>
                <p className="font-data text-3xl font-bold text-brand">
                  {pluralize(streak.current, 'day')}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {!streak.hasAnyEntries
                    ? 'Add an entry to begin'
                    : streak.spentToday
                      ? 'Expense logged today'
                      : 'Today: ₹0 so far'}
                </p>
              </div>
              <div className="border-l border-line-subtle pl-6">
                <p className="font-data text-xl font-bold text-ink-secondary">
                  {pluralize(streak.best, 'day')}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">Best streak</p>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-line-subtle pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink-secondary">Last 14 days</p>
              <span className="font-data text-[11px] text-ink-muted">
                {activeDayInfo
                  ? `${activeDayInfo.isToday ? 'Today' : activeDayInfo.label}: ${
                      activeDayInfo.untracked
                        ? 'Untracked'
                        : activeDayInfo.spent
                          ? formatINR(activeDayInfo.spentAmount)
                          : '₹0 spent'
                    }`
                  : 'Tap a day'}
              </span>
            </div>
            <div
              className="mt-2.5 grid grid-cols-7 gap-1.5"
              role="list"
              aria-label="Last 14 days spending activity"
            >
              {last14Days.map((day) => {
                const statusLabel = day.untracked
                  ? 'Before first entry'
                  : day.spent
                    ? `Spent ${formatINR(day.spentAmount)}`
                    : day.isToday
                      ? 'No spend so far'
                      : 'No spend';
                const isSelected = selectedDay === day.date;
                return (
                  <button
                    key={day.date}
                    type="button"
                    role="listitem"
                    onClick={() => setSelectedDay(isSelected ? null : day.date)}
                    title={`${day.isToday ? 'Today' : day.label}: ${statusLabel}`}
                    className={`font-data flex h-9 flex-col items-center justify-center rounded-md text-[11px] transition-colors ${
                      isSelected ? 'ring-2 ring-brand ring-offset-1 ring-offset-surface' : ''
                    } ${
                      day.untracked
                        ? 'border border-dashed border-line text-ink-muted/60'
                        : day.spent
                          ? 'border border-line bg-surface-muted text-ink-muted hover:text-ink'
                          : day.isToday
                            ? 'border border-line-accent bg-brand-soft font-semibold text-brand'
                            : 'bg-brand font-semibold text-brand-ink'
                    }`}
                  >
                    {Number(day.date.slice(8, 10))}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[2px] bg-brand" />
                No-spend day
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-[2px] border border-line bg-surface-muted"
                />
                Spent
              </span>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="milestones-heading"
          className="hud-panel rounded-xl p-5 sm:p-6 lg:col-span-8"
        >
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 id="milestones-heading" className="text-base font-bold text-ink">
                Savings milestones
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Unlocked automatically from your recorded entries and goal progress
              </p>
            </div>
            <span className="font-data text-xs font-semibold text-brand whitespace-nowrap shrink-0">
              {unlockedCount} of {milestones.length} reached
            </span>
          </div>

          <ul className="mt-4 grid grid-cols-1 divide-y divide-line-subtle sm:grid-cols-2 sm:gap-x-8 sm:divide-y-0">
            {milestones.map((m) => (
              <li
                key={m.id}
                className="flex items-start gap-3 py-3.5 sm:border-t sm:border-line-subtle"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    m.unlocked
                      ? 'bg-positive-soft text-positive border border-positive/30'
                      : 'bg-surface-muted text-ink-muted border border-line'
                  }`}
                >
                  {m.unlocked ? <Check className="h-4 w-4" /> : <Circle className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p
                      className={`text-sm font-semibold ${
                        m.unlocked ? 'text-ink' : 'text-ink-secondary'
                      }`}
                    >
                      {m.title}
                    </p>
                    <span
                      className={`font-data shrink-0 text-xs ${
                        m.unlocked ? 'font-semibold text-positive' : 'text-ink-muted'
                      }`}
                    >
                      {m.progressText}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{m.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Pencil,
  PieChart,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type {
  BudgetStatus,
  CategorySummary,
  ChartRange,
  DailyPoint,
  GoalProgress,
  SmartAlert,
  StreakInfo,
  TotalsSummary,
  Transaction,
  TransactionInput,
} from '../types/finance';
import { addDaysISO, formatDisplayDate } from '../utils/date';
import { formatINR, pluralize } from '../utils/format';
import { CategoryChart } from './CategoryChart';
import { TransactionList } from './TransactionList';
import { WeeklyChart } from './WeeklyChart';

interface OverviewViewProps {
  userName: string;
  onUpdateUserName: (name: string) => void;
  totals: TotalsSummary;
  goalProgress: GoalProgress;
  budgetStatus: BudgetStatus;
  streak: StreakInfo;
  alerts: SmartAlert[];
  categoryData: { items: CategorySummary[]; total: number };
  chartRange: ChartRange;
  onChartRangeChange: (range: ChartRange) => void;
  weeklyPoints: DailyPoint[];
  recentTransactions: Transaction[];
  totalTransactionCount: number;
  todayISO: string;
  showSampleBanner: boolean;
  onDismissSampleBanner: () => void;
  onRequestClearAll: () => void;
  onRequestLoadSample: () => void;
  onQuickLog: (input: TransactionInput) => void;
  onOpenAddEntry: (defaultType?: 'in' | 'out') => void;
  onEditEntry: (tx: Transaction) => void;
  onDeleteEntry: (id: string) => void;
  onOpenGoalModal: () => void;
  onNavigateHistory: (categoryFilter?: string) => void;
  onNavigatePlan: () => void;
}

const QUICK_LOG_PRESETS: { label: string; input: Omit<TransactionInput, 'date'> }[] = [
  {
    label: '+ ₹500 Pocket money',
    input: { type: 'in', category: 'Pocket money', amount: 500, note: 'Quick pocket money log' },
  },
  {
    label: '− ₹40 Snacks',
    input: { type: 'out', category: 'Food and snacks', amount: 40, note: 'Quick snack' },
  },
  {
    label: '− ₹60 Travel',
    input: { type: 'out', category: 'Travel', amount: 60, note: 'Quick travel fare' },
  },
  {
    label: '− ₹150 Books',
    input: { type: 'out', category: 'Books', amount: 150, note: 'Study book' },
  },
];

function AlertIcon({ alert }: { alert: SmartAlert }) {
  if (alert.tone === 'positive') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-positive" aria-hidden="true" />;
  }
  if (alert.tone === 'danger') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />;
  }
  if (alert.tone === 'warning') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />;
  }
  if (alert.id === 'top-category' || alert.id === 'no-expenses') {
    return <PieChart className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />;
  }
  return <CalendarClock className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />;
}

export function OverviewView({
  userName,
  onUpdateUserName,
  totals,
  goalProgress,
  budgetStatus,
  streak,
  alerts,
  categoryData,
  chartRange,
  onChartRangeChange,
  weeklyPoints,
  recentTransactions,
  totalTransactionCount,
  todayISO,
  showSampleBanner,
  onDismissSampleBanner,
  onRequestClearAll,
  onRequestLoadSample,
  onQuickLog,
  onOpenAddEntry,
  onEditEntry,
  onDeleteEntry,
  onOpenGoalModal,
  onNavigateHistory,
  onNavigatePlan,
}: OverviewViewProps) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userName);
  const [extraDailySave, setExtraDailySave] = useState(25);
  const [showSimulator, setShowSimulator] = useState(false);

  useEffect(() => {
    setNameDraft(userName);
  }, [userName]);

  const isNegativeBalance = totals.balance < 0;
  const roundedGoalPct = Math.round(goalProgress.percent);

  const handleAlertAction = (alert: SmartAlert) => {
    if (alert.actionType === 'open-goal') onOpenGoalModal();
    else if (alert.actionType === 'open-entry') onOpenAddEntry();
    else if (alert.actionType === 'open-plan') onNavigatePlan();
    else if (alert.actionType === 'filter-category') onNavigateHistory(alert.actionPayload);
  };

  const handleNameSubmit = (e: FormEvent) => {
    e.preventDefault();
    onUpdateUserName(nameDraft);
    setEditingName(false);
  };

  // Interactive Goal Ring dimensions
  const ringSize = 68;
  const ringStroke = 6;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCirc * (1 - Math.max(0, Math.min(1, goalProgress.percent / 100)));

  // Interactive "What-If" daily simulator math
  const baseDaily = goalProgress.dailyNeeded ?? 0;
  const boostedDaily = baseDaily + extraDailySave;
  const projectedDays =
    goalProgress.remaining > 0 && boostedDaily > 0
      ? Math.ceil(goalProgress.remaining / boostedDaily)
      : 0;
  const daysSaved =
    goalProgress.daysRemaining && goalProgress.daysRemaining > 0 && projectedDays > 0
      ? Math.max(0, goalProgress.daysRemaining - projectedDays)
      : 0;
  const projectedDateISO = projectedDays > 0 ? addDaysISO(todayISO, projectedDays) : todayISO;

  return (
    <div className="space-y-6">
      {/* Personal profile bar + Quick-Log telemetry deck */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {editingName ? (
            <form onSubmit={handleNameSubmit} className="flex flex-wrap items-center gap-2">
              <label htmlFor="inline-profile-name" className="sr-only">
                Your name
              </label>
              <input
                id="inline-profile-name"
                type="text"
                maxLength={40}
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Enter your name"
                className="h-9 w-48 rounded-lg border border-line-accent bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-brand px-3 text-xs font-semibold text-brand-ink hover:bg-brand-hover whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNameDraft(userName);
                  setEditingName(false);
                }}
                className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink-secondary hover:text-ink whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-ink-secondary">
                {userName ? (
                  <>
                    Tracker for <span className="font-semibold text-ink">{userName}</span>
                  </>
                ) : (
                  <span>Personal tracker</span>
                )}
              </p>
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-xs font-semibold text-brand transition-colors hover:border-line-accent hover:bg-brand-soft whitespace-nowrap shrink-0"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>{userName ? 'Edit name' : 'Enter your name'}</span>
              </button>
            </div>
          )}
        </div>

        {/* One-tap Quick Log presets */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="One-tap quick log">
          <span className="mr-1 text-xs font-medium text-ink-muted">Quick log:</span>
          {QUICK_LOG_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onQuickLog({ ...preset.input, date: todayISO })}
              className={`font-data inline-flex min-h-[34px] items-center rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                preset.input.type === 'in'
                  ? 'border-positive/30 bg-positive-soft text-positive hover:border-positive/60'
                  : 'border-line bg-surface text-ink-secondary hover:border-line-accent hover:text-ink'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {showSampleBanner ? (
        <div className="hud-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs text-ink-secondary">
          <p className="min-w-0 leading-snug">
            Sample data for <span className="font-semibold text-ink">Kabir</span> — saved locally
            in this browser.
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onRequestClearAll}
              className="min-h-[34px] rounded-md border border-line-accent bg-brand-soft px-3 font-semibold text-brand transition-colors hover:bg-surface-elevated whitespace-nowrap shrink-0"
            >
              Start blank with my name
            </button>
            <button
              type="button"
              aria-label="Dismiss sample data notice"
              onClick={onDismissSampleBanner}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Row 1: Hero balance + goal progress & Smart alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <section
          aria-labelledby="balance-heading"
          className="hud-panel hud-panel-reticle flex flex-col justify-between rounded-xl p-5 sm:p-7 lg:col-span-7"
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <p id="balance-heading" className="text-xs font-semibold tracking-wide text-ink-muted">
                Current balance
              </p>
              {totalTransactionCount === 0 ? (
                <button
                  type="button"
                  onClick={onRequestLoadSample}
                  className="text-xs font-semibold text-brand hover:underline whitespace-nowrap shrink-0"
                >
                  Load sample data
                </button>
              ) : null}
            </div>

            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1
                className={`font-data text-4xl font-bold tracking-tight sm:text-[2.75rem] sm:leading-tight ${
                  isNegativeBalance ? 'text-danger' : 'text-ink'
                }`}
              >
                {formatINR(totals.balance)}
              </h1>
              {isNegativeBalance ? (
                <span className="text-xs font-semibold text-danger">
                  Over received amount by {formatINR(Math.abs(totals.balance))}
                </span>
              ) : totals.totalIn > 0 ? (
                <span className="font-data text-xs text-brand">
                  {Math.round((totals.balance / totals.totalIn) * 100)}% of money received saved
                </span>
              ) : null}
            </div>

            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line-subtle pt-5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-line-subtle">
              <div className="sm:pr-5">
                <dt className="text-xs text-ink-muted">Total received</dt>
                <dd className="font-data mt-1 text-xl font-bold text-positive">
                  {formatINR(totals.totalIn)}
                </dd>
                <dd className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  {pluralize(totals.inCount, 'entry', 'entries')}
                </dd>
              </div>

              <div className="sm:px-5">
                <dt className="text-xs text-ink-muted">Total spent</dt>
                <dd className="font-data mt-1 text-xl font-bold text-ink">
                  {formatINR(totals.totalOut)}
                </dd>
                <dd className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  {pluralize(totals.outCount, 'entry', 'entries')}
                </dd>
              </div>

              <div className="col-span-2 border-t border-line-subtle pt-4 sm:col-span-1 sm:border-t-0 sm:pt-0 sm:pl-5">
                <dt className="text-xs text-ink-muted">Spent this week</dt>
                <dd className="font-data mt-1 text-xl font-bold text-brand">
                  {formatINR(totals.weekOut)}
                </dd>
                <dd className="mt-0.5 text-xs text-ink-muted">Last 7 days</dd>
              </div>
            </dl>
          </div>

          {/* Savings goal progress + Interactive Simulator */}
          <div className="mt-6 border-t border-line-subtle pt-5">
            {goalProgress.status === 'none' || !goalProgress.goal ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">Savings goal</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Add a target amount and date to calculate how much to save each day.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenGoalModal}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-line-accent bg-brand-soft px-3.5 py-2 text-xs font-semibold text-brand transition-colors duration-150 hover:bg-surface-elevated whitespace-nowrap shrink-0"
                >
                  Set goal
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-4">
                  {/* Circular HUD gauge */}
                  <div className="relative hidden shrink-0 sm:flex sm:items-center sm:justify-center">
                    <svg
                      width={ringSize}
                      height={ringSize}
                      viewBox={`0 0 ${ringSize} ${ringSize}`}
                      className="-rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx={ringSize / 2}
                        cy={ringSize / 2}
                        r={ringRadius}
                        fill="none"
                        stroke="#172336"
                        strokeWidth={ringStroke}
                      />
                      <circle
                        cx={ringSize / 2}
                        cy={ringSize / 2}
                        r={ringRadius}
                        fill="none"
                        stroke={
                          goalProgress.status === 'reached'
                            ? '#34d399'
                            : goalProgress.status === 'overdue'
                              ? '#fb7185'
                              : '#22d3ee'
                        }
                        strokeWidth={ringStroke}
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringDashOffset}
                        strokeLinecap="round"
                        className="transition-all duration-300"
                      />
                    </svg>
                    <span className="font-data absolute text-xs font-bold text-ink">
                      {roundedGoalPct}%
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <h2 className="truncate text-sm font-bold text-ink">
                          Goal · {goalProgress.goal.name}
                        </h2>
                        <span
                          className={`font-data shrink-0 text-xs font-semibold sm:hidden ${
                            goalProgress.status === 'reached'
                              ? 'text-positive'
                              : goalProgress.status === 'overdue'
                                ? 'text-danger'
                                : 'text-brand'
                          }`}
                        >
                          {roundedGoalPct}%
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {goalProgress.status === 'on-track' ? (
                          <button
                            type="button"
                            aria-expanded={showSimulator}
                            onClick={() => setShowSimulator((s) => !s)}
                            className="inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-ink-secondary hover:text-brand whitespace-nowrap shrink-0"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{showSimulator ? 'Hide simulator' : 'Simulate pace'}</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={onOpenGoalModal}
                          className="min-h-[32px] text-xs font-semibold text-brand underline-offset-2 hover:underline whitespace-nowrap shrink-0"
                        >
                          Edit goal
                        </button>
                      </div>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={`Savings progress toward ${goalProgress.goal.name}`}
                      aria-valuenow={roundedGoalPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-surface-elevated"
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
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 left-1/4 w-px bg-canvas/80"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-canvas/80"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 left-3/4 w-px bg-canvas/80"
                      />
                    </div>

                    <div className="font-data mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-muted">
                      <span>
                        <span className="font-semibold text-ink">
                          {formatINR(goalProgress.saved)}
                        </span>{' '}
                        saved of {formatINR(goalProgress.goal.targetAmount)}
                        {goalProgress.remaining > 0 ? (
                          <>
                            <span aria-hidden="true" className="mx-1.5">
                              ·
                            </span>
                            {formatINR(goalProgress.remaining)} left
                          </>
                        ) : (
                          <>
                            <span aria-hidden="true" className="mx-1.5">
                              ·
                            </span>
                            <span className="font-semibold text-positive">Target reached</span>
                          </>
                        )}
                      </span>

                      <span>
                        Due {formatDisplayDate(goalProgress.goal.targetDate)}
                        {goalProgress.status !== 'reached' &&
                        goalProgress.daysRemaining !== null ? (
                          <>
                            <span aria-hidden="true" className="mx-1.5">
                              ·
                            </span>
                            {goalProgress.daysRemaining > 0
                              ? `${pluralize(goalProgress.daysRemaining, 'day')} left`
                              : goalProgress.daysRemaining === 0
                                ? 'Due today'
                                : `${pluralize(Math.abs(goalProgress.daysRemaining), 'day')} overdue`}
                          </>
                        ) : null}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Interactive What-If Daily Savings Simulator */}
                {showSimulator && goalProgress.status === 'on-track' ? (
                  <div className="mt-4 rounded-lg border border-line-accent bg-canvas p-3.5 animate-fade-enter">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="goal-pace-slider"
                        className="text-xs font-semibold text-ink"
                      >
                        What if you save an extra{' '}
                        <span className="font-data text-brand">{formatINR(extraDailySave)}</span>{' '}
                        per day?
                      </label>
                      <span className="font-data text-xs text-ink-secondary">
                        Total pace: {formatINR(boostedDaily)}/day
                      </span>
                    </div>
                    <input
                      id="goal-pace-slider"
                      type="range"
                      min={0}
                      max={200}
                      step={5}
                      value={extraDailySave}
                      onChange={(e) => setExtraDailySave(Number(e.target.value))}
                      className="hud-range mt-3"
                    />
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-ink-secondary">
                        Reach <span className="font-semibold text-ink">{goalProgress.goal.name}</span>{' '}
                        in{' '}
                        <span className="font-data font-semibold text-brand">
                          {pluralize(projectedDays, 'day')}
                        </span>{' '}
                        ({formatDisplayDate(projectedDateISO)})
                      </span>
                      <span className="font-data font-semibold text-positive">
                        {daysSaved > 0
                          ? `${pluralize(daysSaved, 'day')} faster`
                          : 'On current schedule'}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </section>

        {/* Smart alerts panel */}
        <section
          aria-labelledby="alerts-heading"
          className="hud-panel hud-panel-reticle flex flex-col justify-between rounded-xl p-5 sm:p-7 lg:col-span-5"
        >
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="alerts-heading" className="text-base font-bold text-ink">
                Smart alerts
              </h2>
              <span className="font-data text-xs text-ink-muted">
                {pluralize(alerts.length, 'update')}
              </span>
            </div>

            <ul className="mt-3 divide-y divide-line-subtle" aria-live="polite">
              {alerts.map((alert) => {
                const labelTone =
                  alert.tone === 'positive'
                    ? 'text-positive'
                    : alert.tone === 'danger'
                      ? 'text-danger'
                      : alert.tone === 'warning'
                        ? 'text-warning'
                        : 'text-brand';

                return (
                  <li key={alert.id} className="py-3.5 first:pt-2 last:pb-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <AlertIcon alert={alert} />
                        <span className={`text-xs font-semibold ${labelTone}`}>{alert.label}</span>
                      </div>
                      {alert.actionLabel && alert.actionType ? (
                        <button
                          type="button"
                          onClick={() => handleAlertAction(alert)}
                          className="text-xs font-semibold text-brand underline-offset-2 hover:underline whitespace-nowrap shrink-0"
                        >
                          {alert.actionLabel}
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm font-semibold leading-snug text-ink">
                      {alert.message}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-muted tabular-nums">
                      {alert.detail}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-4 grid grid-cols-2 divide-x divide-line-subtle border-t border-line-subtle pt-4">
            <button
              type="button"
              onClick={onNavigatePlan}
              className="group pr-4 text-left"
            >
              <p className="text-xs text-ink-muted">No-spend streak</p>
              <p className="font-data mt-0.5 text-base font-bold text-ink group-hover:text-brand">
                {pluralize(streak.current, 'day')}
              </p>
              <p className="text-xs text-ink-muted">
                {!streak.hasAnyEntries
                  ? 'Add an entry to start'
                  : streak.spentToday
                    ? 'Expense logged today'
                    : 'Today: ₹0 so far'}
              </p>
            </button>

            <button
              type="button"
              onClick={onNavigatePlan}
              className="group pl-4 text-left"
            >
              <p className="text-xs text-ink-muted">Monthly budget</p>
              {budgetStatus.state === 'unset' ? (
                <>
                  <p className="font-data mt-0.5 text-base font-bold text-ink group-hover:text-brand">
                    Not set
                  </p>
                  <p className="text-xs text-brand">Set a limit</p>
                </>
              ) : (
                <>
                  <p
                    className={`font-data mt-0.5 text-base font-bold group-hover:text-brand ${
                      budgetStatus.state === 'over'
                        ? 'text-danger'
                        : budgetStatus.state === 'near'
                          ? 'text-warning'
                          : 'text-ink'
                    }`}
                  >
                    {Math.round(budgetStatus.percent)}% used
                  </p>
                  <p className="font-data text-xs text-ink-muted">
                    {budgetStatus.state === 'over'
                      ? `Over by ${formatINR(budgetStatus.overBy)}`
                      : `${formatINR(budgetStatus.remaining)} left`}
                  </p>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* Row 2: Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-7">
          <CategoryChart
            items={categoryData.items}
            total={categoryData.total}
            range={chartRange}
            onRangeChange={onChartRangeChange}
            onSelectCategory={(cat) => onNavigateHistory(cat)}
            onAddExpense={() => onOpenAddEntry('out')}
          />
        </div>
        <div className="lg:col-span-5">
          <WeeklyChart points={weeklyPoints} weekOut={totals.weekOut} weekIn={totals.weekIn} />
        </div>
      </div>

      {/* Row 3: Recent entries */}
      <section
        aria-labelledby="recent-heading"
        className="hud-panel rounded-xl p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="recent-heading" className="text-base font-bold text-ink">
              Recent entries
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Newest first · saved automatically in this browser
            </p>
          </div>
          <div className="flex items-center gap-3">
            {totalTransactionCount > 0 ? (
              <button
                type="button"
                onClick={() => onNavigateHistory()}
                className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-brand underline-offset-2 hover:underline whitespace-nowrap shrink-0"
              >
                <span>View all {totalTransactionCount}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAddEntry()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-brand-ink hover:bg-brand-hover whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add entry</span>
              </button>
            )}
          </div>
        </div>

        <TransactionList
          transactions={recentTransactions}
          todayISO={todayISO}
          onEdit={onEditEntry}
          onDelete={onDeleteEntry}
          emptyTitle="No entries yet"
          emptyDescription="Use a quick log button above or add your first entry to see totals, charts, and smart alerts update immediately."
          emptyActionLabel="Add first entry"
          onEmptyAction={() => onOpenAddEntry()}
          secondaryActionLabel="Load sample data"
          onSecondaryAction={onRequestLoadSample}
        />
      </section>
    </div>
  );
}

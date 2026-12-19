import { getCategoryColor, getCategoryVerb } from '../constants/categories';
import type {
  BudgetStatus,
  CategorySummary,
  ChartRange,
  DailyPoint,
  GoalProgress,
  HistoryFilters,
  Milestone,
  MonthlyBudget,
  SavingsGoal,
  SmartAlert,
  StreakInfo,
  TotalsSummary,
  Transaction,
} from '../types/finance';
import {
  addDaysISO,
  diffDaysISO,
  formatDisplayDate,
  formatShortDate,
  getDaysLeftInMonth,
  getWeekdayShort,
  isWithinCurrentMonth,
  isWithinThisWeek,
} from './date';
import { formatINR, formatPercent, pluralize, roundRupees } from './format';

export function sortTransactionsNewestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.createdAt !== b.createdAt) return b.createdAt - a.createdAt;
    return b.id.localeCompare(a.id);
  });
}

export function computeTotals(transactions: Transaction[], todayISO: string): TotalsSummary {
  let totalIn = 0;
  let totalOut = 0;
  let inCount = 0;
  let outCount = 0;
  let weekIn = 0;
  let weekOut = 0;
  let weekOutCount = 0;
  let monthIn = 0;
  let monthOut = 0;

  for (const t of transactions) {
    const inWeek = isWithinThisWeek(t.date, todayISO);
    const inMonth = isWithinCurrentMonth(t.date, todayISO);
    if (t.type === 'in') {
      totalIn += t.amount;
      inCount += 1;
      if (inWeek) weekIn += t.amount;
      if (inMonth) monthIn += t.amount;
    } else {
      totalOut += t.amount;
      outCount += 1;
      if (inWeek) {
        weekOut += t.amount;
        weekOutCount += 1;
      }
      if (inMonth) monthOut += t.amount;
    }
  }

  return {
    totalIn: roundRupees(totalIn),
    totalOut: roundRupees(totalOut),
    balance: roundRupees(totalIn - totalOut),
    inCount,
    outCount,
    weekIn: roundRupees(weekIn),
    weekOut: roundRupees(weekOut),
    weekOutCount,
    monthIn: roundRupees(monthIn),
    monthOut: roundRupees(monthOut),
  };
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  range: ChartRange,
  todayISO: string,
): { items: CategorySummary[]; total: number } {
  const buckets = new Map<string, { amount: number; count: number }>();
  let total = 0;

  for (const t of transactions) {
    if (t.type !== 'out') continue;
    if (range === 'week' && !isWithinThisWeek(t.date, todayISO)) continue;
    if (range === 'month' && !isWithinCurrentMonth(t.date, todayISO)) continue;

    const current = buckets.get(t.category) ?? { amount: 0, count: 0 };
    current.amount += t.amount;
    current.count += 1;
    buckets.set(t.category, current);
    total += t.amount;
  }

  const roundedTotal = roundRupees(total);
  const items: CategorySummary[] = Array.from(buckets.entries())
    .map(([category, stats], index) => {
      const amount = roundRupees(stats.amount);
      const share = roundedTotal > 0 ? (amount / roundedTotal) * 100 : 0;
      return {
        category,
        amount,
        count: stats.count,
        share,
        roundedShare: Math.round(share),
        color: getCategoryColor(category, index),
      };
    })
    .sort((a, b) => (b.amount !== a.amount ? b.amount - a.amount : a.category.localeCompare(b.category)));

  return { items, total: roundedTotal };
}

/**
 * Returns the 7 consecutive calendar days ending on todayISO (oldest to newest).
 */
export function computeWeeklySeries(transactions: Transaction[], todayISO: string): DailyPoint[] {
  const spentByDate = new Map<string, number>();
  const receivedByDate = new Map<string, number>();

  for (const t of transactions) {
    if (!isWithinThisWeek(t.date, todayISO)) continue;
    if (t.type === 'out') {
      spentByDate.set(t.date, roundRupees((spentByDate.get(t.date) ?? 0) + t.amount));
    } else {
      receivedByDate.set(t.date, roundRupees((receivedByDate.get(t.date) ?? 0) + t.amount));
    }
  }

  const points: DailyPoint[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const date = addDaysISO(todayISO, offset);
    points.push({
      date,
      weekday: getWeekdayShort(date),
      dayNumber: String(Number(date.slice(8, 10))),
      label: formatShortDate(date),
      spent: spentByDate.get(date) ?? 0,
      received: receivedByDate.get(date) ?? 0,
      isToday: offset === 0,
    });
  }
  return points;
}

export function computeGoalProgress(
  goal: SavingsGoal | null,
  balance: number,
  todayISO: string,
): GoalProgress {
  if (!goal || goal.targetAmount <= 0) {
    return {
      status: 'none',
      goal: null,
      saved: roundRupees(Math.max(0, balance)),
      deficit: roundRupees(Math.max(0, -balance)),
      remaining: 0,
      surplus: 0,
      percent: 0,
      daysRemaining: null,
      dailyNeeded: null,
      weeklyNeeded: null,
    };
  }

  const saved = roundRupees(Math.max(0, balance));
  const deficit = roundRupees(Math.max(0, -balance));
  const remaining = roundRupees(Math.max(0, goal.targetAmount - balance));
  const surplus = roundRupees(Math.max(0, balance - goal.targetAmount));
  const percent = Math.max(0, Math.min(100, (saved / goal.targetAmount) * 100));
  const daysRemaining = diffDaysISO(todayISO, goal.targetDate);

  if (remaining <= 0) {
    return {
      status: 'reached',
      goal,
      saved,
      deficit: 0,
      remaining: 0,
      surplus,
      percent: 100,
      daysRemaining,
      dailyNeeded: 0,
      weeklyNeeded: 0,
    };
  }

  if (daysRemaining < 0) {
    return {
      status: 'overdue',
      goal,
      saved,
      deficit,
      remaining,
      surplus: 0,
      percent,
      daysRemaining,
      dailyNeeded: null,
      weeklyNeeded: null,
    };
  }

  if (daysRemaining === 0) {
    return {
      status: 'due-today',
      goal,
      saved,
      deficit,
      remaining,
      surplus: 0,
      percent,
      daysRemaining: 0,
      dailyNeeded: Math.ceil(remaining),
      weeklyNeeded: Math.ceil(remaining),
    };
  }

  const dailyNeeded = Math.ceil(remaining / daysRemaining);
  const weeks = Math.max(1, daysRemaining / 7);
  const weeklyNeeded = Math.min(Math.ceil(remaining), Math.ceil(remaining / weeks));

  return {
    status: 'on-track',
    goal,
    saved,
    deficit,
    remaining,
    surplus: 0,
    percent,
    daysRemaining,
    dailyNeeded,
    weeklyNeeded,
  };
}

export function computeMonthlyBudgetStatus(
  budget: MonthlyBudget,
  monthOut: number,
  todayISO: string,
): BudgetStatus {
  const daysLeftInMonth = getDaysLeftInMonth(todayISO);
  if (!budget.limit || budget.limit <= 0) {
    return {
      state: 'unset',
      limit: 0,
      spent: roundRupees(monthOut),
      remaining: 0,
      overBy: 0,
      percent: 0,
      daysLeftInMonth,
      dailyAllowance: 0,
    };
  }

  const spent = roundRupees(monthOut);
  const percent = (spent / budget.limit) * 100;
  const remaining = roundRupees(Math.max(0, budget.limit - spent));
  const overBy = roundRupees(Math.max(0, spent - budget.limit));
  const dailyAllowance = remaining > 0 ? Math.floor(remaining / daysLeftInMonth) : 0;

  let state: BudgetStatus['state'] = 'ok';
  if (spent > budget.limit) state = 'over';
  else if (percent >= 80) state = 'near';

  return {
    state,
    limit: roundRupees(budget.limit),
    spent,
    remaining,
    overBy,
    percent,
    daysLeftInMonth,
    dailyAllowance,
  };
}

export function computeNoSpendStreak(transactions: Transaction[], todayISO: string): StreakInfo {
  if (transactions.length === 0) {
    return { current: 0, best: 0, spentToday: false, hasAnyEntries: false };
  }

  const spendDates = new Set<string>();
  let earliestDate = transactions[0].date;

  for (const t of transactions) {
    if (t.date < earliestDate) earliestDate = t.date;
    if (t.type === 'out') spendDates.add(t.date);
  }

  const spentToday = spendDates.has(todayISO);

  // Current streak counts consecutive completed days ending yesterday (since today is still ongoing),
  // capped at earliest recorded date so a brand-new tracker doesn't show an inflated streak.
  let current = 0;
  if (!spentToday) {
    let cursor = addDaysISO(todayISO, -1);
    while (cursor >= earliestDate && !spendDates.has(cursor) && current < 3650) {
      current += 1;
      cursor = addDaysISO(cursor, -1);
    }
  }

  // Best streak scans completed days from earliestDate through yesterday.
  let best = current;
  const yesterday = addDaysISO(todayISO, -1);
  if (earliestDate <= yesterday) {
    const totalSpan = Math.min(3650, diffDaysISO(earliestDate, yesterday) + 1);
    let run = 0;
    for (let i = 0; i < totalSpan; i += 1) {
      const d = addDaysISO(earliestDate, i);
      if (spendDates.has(d)) {
        run = 0;
      } else {
        run += 1;
        if (run > best) best = run;
      }
    }
  }

  return { current, best, spentToday, hasAnyEntries: true };
}

export function computeDaysSinceLastEntry(transactions: Transaction[], todayISO: string): number | null {
  if (transactions.length === 0) return null;
  let latest = transactions[0].date;
  for (const t of transactions) {
    if (t.date > latest) latest = t.date;
  }
  return Math.max(0, diffDaysISO(latest, todayISO));
}

export function computeSmartAlerts(
  totals: TotalsSummary,
  allTimeCategories: { items: CategorySummary[]; total: number },
  goalProgress: GoalProgress,
  budgetStatus: BudgetStatus,
  daysSinceLastEntry: number | null,
): SmartAlert[] {
  const alerts: SmartAlert[] = [];

  // 1. Dated goal pacing alert (always shown first)
  if (goalProgress.status === 'none' || !goalProgress.goal) {
    alerts.push({
      id: 'goal-none',
      label: 'Savings goal',
      message: 'Set a savings goal with a target date to calculate how much to save each day.',
      detail: 'Pick an amount and date to unlock daily pacing.',
      tone: 'neutral',
      actionLabel: 'Set goal',
      actionType: 'open-goal',
    });
  } else if (goalProgress.status === 'reached') {
    alerts.push({
      id: 'goal-reached',
      label: 'Goal reached',
      message: `You reached your ${formatINR(goalProgress.goal.targetAmount)} goal for ${goalProgress.goal.name}.`,
      detail:
        goalProgress.surplus > 0
          ? `${formatINR(goalProgress.surplus)} above your target — ready whenever you are.`
          : `Target date: ${formatDisplayDate(goalProgress.goal.targetDate)}.`,
      tone: 'positive',
      actionLabel: 'Update goal',
      actionType: 'open-goal',
    });
  } else if (goalProgress.status === 'overdue') {
    const overdueDays = Math.abs(goalProgress.daysRemaining ?? 0);
    alerts.push({
      id: 'goal-overdue',
      label: 'Goal overdue',
      message: `Your target date passed ${pluralize(overdueDays, 'day')} ago with ${formatINR(goalProgress.remaining)} still needed.`,
      detail: 'Update your target date to recalculate a daily savings amount.',
      tone: 'danger',
      actionLabel: 'Change date',
      actionType: 'open-goal',
    });
  } else if (goalProgress.status === 'due-today') {
    alerts.push({
      id: 'goal-today',
      label: 'Due today',
      message: `Your ${goalProgress.goal.name} goal is due today — ${formatINR(goalProgress.remaining)} still needed.`,
      detail:
        goalProgress.deficit > 0
          ? `Includes ${formatINR(goalProgress.deficit)} spent over your received pocket money.`
          : `${formatINR(goalProgress.saved)} saved of ${formatINR(goalProgress.goal.targetAmount)}.`,
      tone: 'warning',
      actionLabel: 'Edit goal',
      actionType: 'open-goal',
    });
  } else {
    const days = goalProgress.daysRemaining ?? 1;
    const daily = goalProgress.dailyNeeded ?? 0;
    const message =
      days === 1
        ? `Save ${formatINR(daily)} to reach your goal in 1 day.`
        : `Save ${formatINR(daily)} a day to reach your goal in ${days} days.`;
    const detail =
      goalProgress.deficit > 0
        ? `${formatINR(goalProgress.remaining)} needed by ${formatDisplayDate(goalProgress.goal.targetDate)} (includes ${formatINR(goalProgress.deficit)} negative balance).`
        : `${formatINR(goalProgress.remaining)} left for ${goalProgress.goal.name} by ${formatDisplayDate(goalProgress.goal.targetDate)}.`;
    alerts.push({
      id: 'goal-pace',
      label: 'Daily savings pace',
      message,
      detail,
      tone: daily > 250 && days <= 10 ? 'warning' : 'neutral',
      actionLabel: 'Edit goal',
      actionType: 'open-goal',
    });
  }

  // 2. Top spending category share alert (always shown second)
  const top = allTimeCategories.items[0];
  if (top && allTimeCategories.total > 0) {
    const verb = getCategoryVerb(top.category);
    const shareText = formatPercent(top.share);
    alerts.push({
      id: 'top-category',
      label: 'Top spending category',
      message: `${top.category} ${verb} ${shareText} of your spending.`,
      detail: `${formatINR(top.amount)} of ${formatINR(allTimeCategories.total)} total spent across ${pluralize(top.count, 'entry', 'entries')}.`,
      tone: top.share >= 50 && allTimeCategories.items.length > 1 ? 'warning' : 'neutral',
      actionLabel: 'View entries',
      actionType: 'filter-category',
      actionPayload: top.category,
    });
  } else {
    alerts.push({
      id: 'no-expenses',
      label: 'Spending share',
      message: 'No expenses recorded yet — add a spend to see where your money goes.',
      detail: 'Category shares update automatically as soon as you log an entry.',
      tone: 'neutral',
      actionLabel: 'Add entry',
      actionType: 'open-entry',
    });
  }

  // 3. Negative balance / Monthly budget / Inactivity / Weekly pace (contextual, date-aware)
  if (totals.balance < 0) {
    alerts.push({
      id: 'negative-balance',
      label: 'Balance warning',
      message: `You have spent ${formatINR(Math.abs(totals.balance))} more than you recorded receiving.`,
      detail: 'Check if you missed logging a pocket money entry, or pause extra spending.',
      tone: 'danger',
    });
  } else if (budgetStatus.state === 'over') {
    alerts.push({
      id: 'budget-over',
      label: 'Monthly budget',
      message: `You are ${formatINR(budgetStatus.overBy)} over your ${formatINR(budgetStatus.limit)} monthly budget.`,
      detail: `${formatINR(budgetStatus.spent)} spent so far with ${pluralize(budgetStatus.daysLeftInMonth, 'day')} left in the month.`,
      tone: 'danger',
      actionLabel: 'Review budget',
      actionType: 'open-plan',
    });
  } else if (budgetStatus.state === 'near') {
    alerts.push({
      id: 'budget-near',
      label: 'Monthly budget',
      message: `You have used ${Math.round(budgetStatus.percent)}% of your ${formatINR(budgetStatus.limit)} monthly budget.`,
      detail: `${formatINR(budgetStatus.remaining)} left — about ${formatINR(budgetStatus.dailyAllowance)} a day for ${pluralize(budgetStatus.daysLeftInMonth, 'day')}.`,
      tone: 'warning',
      actionLabel: 'Review budget',
      actionType: 'open-plan',
    });
  } else if (daysSinceLastEntry !== null && daysSinceLastEntry >= 4) {
    alerts.push({
      id: 'inactive',
      label: 'Activity check',
      message: `No entries logged in the last ${pluralize(daysSinceLastEntry, 'day')}.`,
      detail: 'Record any recent pocket money or snacks to keep your balance accurate.',
      tone: 'warning',
      actionLabel: 'Add entry',
      actionType: 'open-entry',
    });
  } else if (budgetStatus.state === 'ok') {
    alerts.push({
      id: 'budget-ok',
      label: 'Monthly budget',
      message: `${formatINR(budgetStatus.remaining)} left in your ${formatINR(budgetStatus.limit)} monthly budget.`,
      detail: `About ${formatINR(budgetStatus.dailyAllowance)} a day for the remaining ${pluralize(budgetStatus.daysLeftInMonth, 'day')}.`,
      tone: 'positive',
      actionLabel: 'Adjust budget',
      actionType: 'open-plan',
    });
  } else if (totals.weekOut > 0) {
    const avg = Math.round(totals.weekOut / 7);
    alerts.push({
      id: 'weekly-pace',
      label: 'This week',
      message: `You spent ${formatINR(totals.weekOut)} in the last 7 days.`,
      detail: `About ${formatINR(avg)} a day across ${pluralize(totals.weekOutCount, 'expense')}.`,
      tone: 'neutral',
    });
  }

  return alerts;
}

export function computeMilestones(
  transactions: Transaction[],
  goalProgress: GoalProgress,
  streak: StreakInfo,
  budgetStatus: BudgetStatus,
): Milestone[] {
  const hasGoal = goalProgress.status !== 'none' && goalProgress.goal !== null;
  const pct = Math.round(goalProgress.percent);

  return [
    {
      id: 'first-entry',
      title: 'First entry logged',
      description: 'Record your first pocket money receipt or expense.',
      unlocked: transactions.length >= 1,
      progressText: transactions.length >= 1 ? 'Completed' : '0 of 1 entry',
    },
    {
      id: 'five-entries',
      title: 'Steady tracker',
      description: 'Build the habit by logging at least 5 transactions.',
      unlocked: transactions.length >= 5,
      progressText:
        transactions.length >= 5 ? 'Completed' : `${transactions.length} of 5 entries`,
    },
    {
      id: 'quarter-goal',
      title: 'Quarter of the way',
      description: 'Reach 25% of your active savings goal.',
      unlocked: hasGoal && goalProgress.percent >= 25,
      progressText: !hasGoal ? 'Set a goal first' : goalProgress.percent >= 25 ? 'Completed' : `${pct}% of 25%`,
    },
    {
      id: 'half-goal',
      title: 'Halfway there',
      description: 'Reach 50% of your active savings goal.',
      unlocked: hasGoal && goalProgress.percent >= 50,
      progressText: !hasGoal ? 'Set a goal first' : goalProgress.percent >= 50 ? 'Completed' : `${pct}% of 50%`,
    },
    {
      id: 'streak-3',
      title: 'Three-day no-spend streak',
      description: 'Go 3 full days in a row without recording an expense.',
      unlocked: streak.best >= 3,
      progressText: streak.best >= 3 ? `Best: ${pluralize(streak.best, 'day')}` : `${streak.best} of 3 days`,
    },
    {
      id: 'goal-complete',
      title: 'Goal reached',
      description:
        budgetStatus.state !== 'unset'
          ? 'Save 100% of your target amount for your goal.'
          : 'Save 100% of your target amount.',
      unlocked: goalProgress.status === 'reached',
      progressText: !hasGoal
        ? 'Set a goal first'
        : goalProgress.status === 'reached'
          ? 'Completed'
          : `${formatINR(goalProgress.remaining)} to go`,
    },
  ];
}

export function filterTransactions(
  sortedTransactions: Transaction[],
  filters: HistoryFilters,
  todayISO: string,
): { items: Transaction[]; dateRangeInvalid: boolean } {
  const query = filters.query.trim().toLowerCase();
  const dateRangeInvalid =
    filters.preset === 'custom' &&
    Boolean(filters.fromDate) &&
    Boolean(filters.toDate) &&
    filters.fromDate > filters.toDate;

  if (dateRangeInvalid) {
    return { items: [], dateRangeInvalid: true };
  }

  const items = sortedTransactions.filter((t) => {
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (filters.category !== 'all' && t.category !== filters.category) return false;

    if (filters.preset === 'week' && !isWithinThisWeek(t.date, todayISO)) return false;
    if (filters.preset === 'month' && !isWithinCurrentMonth(t.date, todayISO)) return false;
    if (filters.preset === 'custom') {
      if (filters.fromDate && t.date < filters.fromDate) return false;
      if (filters.toDate && t.date > filters.toDate) return false;
    }

    if (query) {
      const amountStr = String(t.amount);
      const formattedDate = formatDisplayDate(t.date).toLowerCase();
      const haystack = `${t.category} ${t.note} ${t.date} ${formattedDate} ${amountStr}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  return { items, dateRangeInvalid: false };
}

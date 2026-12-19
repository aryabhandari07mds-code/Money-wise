export type TransactionType = 'in' | 'out';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD (local calendar date)
  type: TransactionType;
  category: string;
  amount: number; // Positive rupee amount, up to 2 decimal places
  note: string;
  createdAt: number; // Epoch ms for deterministic tie-breaking
}

export interface TransactionInput {
  date: string;
  type: TransactionType;
  category: string;
  amount: number;
  note: string;
}

export interface SavingsGoal {
  name: string;
  targetAmount: number;
  targetDate: string; // YYYY-MM-DD
}

export interface MonthlyBudget {
  limit: number; // 0 means disabled / not set
}

export type AppView = 'overview' | 'history' | 'plan';

export type ChartRange = 'all' | 'week' | 'month';

export type DatePreset = 'all' | 'week' | 'month' | 'custom';

export interface HistoryFilters {
  query: string;
  type: 'all' | TransactionType;
  category: string; // 'all' or category name
  preset: DatePreset;
  fromDate: string;
  toDate: string;
}

export interface TotalsSummary {
  totalIn: number;
  totalOut: number;
  balance: number;
  inCount: number;
  outCount: number;
  weekIn: number;
  weekOut: number;
  weekOutCount: number;
  monthOut: number;
  monthIn: number;
}

export interface CategorySummary {
  category: string;
  amount: number;
  count: number;
  share: number; // 0..100 raw percentage
  roundedShare: number;
  color: string;
}

export interface DailyPoint {
  date: string;
  weekday: string; // e.g. Mon
  dayNumber: string; // e.g. 14
  label: string; // e.g. 14 Dec
  spent: number;
  received: number;
  isToday: boolean;
}

export type GoalStatus = 'none' | 'reached' | 'on-track' | 'due-today' | 'overdue';

export interface GoalProgress {
  status: GoalStatus;
  goal: SavingsGoal | null;
  saved: number; // Clamped at >= 0
  deficit: number; // Positive when balance < 0
  remaining: number; // Amount needed to reach targetAmount from current balance
  surplus: number; // Amount above targetAmount when reached
  percent: number; // 0..100 clamped
  daysRemaining: number | null; // Positive future, 0 today, negative past
  dailyNeeded: number | null;
  weeklyNeeded: number | null;
}

export type BudgetState = 'unset' | 'ok' | 'near' | 'over';

export interface BudgetStatus {
  state: BudgetState;
  limit: number;
  spent: number;
  remaining: number;
  overBy: number;
  percent: number; // Unclamped percentage of limit
  daysLeftInMonth: number;
  dailyAllowance: number;
}

export interface StreakInfo {
  current: number; // Consecutive full days ending yesterday with 0 expenses
  best: number;
  spentToday: boolean;
  hasAnyEntries: boolean;
}

export type AlertTone = 'neutral' | 'positive' | 'warning' | 'danger';

export interface SmartAlert {
  id: string;
  label: string;
  message: string;
  detail: string;
  tone: AlertTone;
  actionLabel?: string;
  actionType?: 'open-goal' | 'open-entry' | 'open-plan' | 'filter-category';
  actionPayload?: string;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

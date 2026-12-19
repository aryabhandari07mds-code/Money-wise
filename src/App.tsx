import { LayoutDashboard, ListOrdered, Plus, Target, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EntryModal } from './components/EntryModal';
import { GoalModal } from './components/GoalModal';
import { HistoryView } from './components/HistoryView';
import { OverviewView } from './components/OverviewView';
import { SavingsPlanView } from './components/SavingsPlanView';
import { StartBlankModal } from './components/StartBlankModal';
import { createSampleData } from './data/sampleData';
import type {
  AppView,
  ChartRange,
  HistoryFilters,
  MonthlyBudget,
  SavingsGoal,
  Transaction,
  TransactionInput,
  TransactionType,
} from './types/finance';
import {
  computeCategoryBreakdown,
  computeDaysSinceLastEntry,
  computeGoalProgress,
  computeMilestones,
  computeMonthlyBudgetStatus,
  computeNoSpendStreak,
  computeSmartAlerts,
  computeTotals,
  computeWeeklySeries,
  filterTransactions,
  sortTransactionsNewestFirst,
} from './utils/calculations';
import { getTodayISO } from './utils/date';
import { formatINR } from './utils/format';
import {
  exportStateBackupJSON,
  generateId,
  hasPersistedLocalState,
  loadFromIndexedDBBackup,
  loadInitialState,
  parseBackupJSON,
  sanitizeUserName,
  saveState,
  type StoredState,
} from './utils/storage';

const DEFAULT_FILTERS: HistoryFilters = {
  query: '',
  type: 'all',
  category: 'all',
  preset: 'all',
  fromDate: '',
  toDate: '',
};

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'history', label: 'History' },
  { id: 'plan', label: 'Savings plan' },
];

export default function App() {
  const [todayISO, setTodayISO] = useState<string>(() => getTodayISO());
  const initialRef = useRef<{ state: StoredState; fromStorage: boolean } | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialState();
  }

  const [userName, setUserName] = useState<string>(initialRef.current.state.userName);
  const [transactions, setTransactions] = useState<Transaction[]>(
    initialRef.current.state.transactions,
  );
  const [goal, setGoal] = useState<SavingsGoal | null>(initialRef.current.state.goal);
  const [budget, setBudget] = useState<MonthlyBudget>(initialRef.current.state.budget);
  const [showSampleBanner, setShowSampleBanner] = useState<boolean>(
    initialRef.current.state.showSampleBanner,
  );

  const [view, setView] = useState<AppView>('overview');
  const [chartRange, setChartRange] = useState<ChartRange>('all');
  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_FILTERS);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryDefaultType, setEntryDefaultType] = useState<TransactionType>('out');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [startBlankOpen, setStartBlankOpen] = useState(false);
  const [confirmLoadSampleOpen, setConfirmLoadSampleOpen] = useState(false);

  const [deletedUndo, setDeletedUndo] = useState<Transaction | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const currentSnapshot = useMemo<StoredState>(
    () => ({ userName, transactions, goal, budget, showSampleBanner }),
    [userName, transactions, goal, budget, showSampleBanner],
  );
  const latestStateRef = useRef<StoredState>(currentSnapshot);
  latestStateRef.current = currentSnapshot;

  // Persist immediately whenever state changes
  useEffect(() => {
    saveState(currentSnapshot);
  }, [currentSnapshot]);

  // Recover from IndexedDB if localStorage was unavailable/wiped on first load
  useEffect(() => {
    if (initialRef.current?.fromStorage) return;
    let cancelled = false;
    void loadFromIndexedDBBackup().then((backup) => {
      if (cancelled || !backup) return;
      // Only restore backup if user hasn't modified state since boot and localStorage wasn't populated before
      if (!hasPersistedLocalState() || initialRef.current?.fromStorage === false) {
        if (backup.userName !== 'Kabir' || backup.transactions.length !== 12 || !backup.showSampleBanner) {
          setUserName(backup.userName);
          setTransactions(backup.transactions);
          setGoal(backup.goal);
          setBudget(backup.budget);
          setShowSampleBanner(backup.showSampleBanner);
          saveState(backup);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Flush state synchronously on pagehide / beforeunload and sync across tabs
  useEffect(() => {
    const flushState = () => {
      saveState(latestStateRef.current);
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'moneywise_v2_state' && e.newValue) {
        const { state } = loadInitialState();
        setUserName(state.userName);
        setTransactions(state.transactions);
        setGoal(state.goal);
        setBudget(state.budget);
        setShowSampleBanner(state.showSampleBanner);
      }
    };
    window.addEventListener('pagehide', flushState);
    window.addEventListener('beforeunload', flushState);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('pagehide', flushState);
      window.removeEventListener('beforeunload', flushState);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Refresh local date if the browser tab remains open past midnight
  useEffect(() => {
    const syncDate = () => {
      const current = getTodayISO();
      setTodayISO((prev) => (prev === current ? prev : current));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncDate();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncDate);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncDate);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const commitState = useCallback((next: StoredState) => {
    latestStateRef.current = next;
    setUserName(next.userName);
    setTransactions(next.transactions);
    setGoal(next.goal);
    setBudget(next.budget);
    setShowSampleBanner(next.showSampleBanner);
    saveState(next);
  }, []);

  const sortedTransactions = useMemo(
    () => sortTransactionsNewestFirst(transactions),
    [transactions],
  );

  const recentTransactions = useMemo(
    () => sortedTransactions.slice(0, 5),
    [sortedTransactions],
  );

  const totals = useMemo(() => computeTotals(transactions, todayISO), [transactions, todayISO]);

  const allTimeCategories = useMemo(
    () => computeCategoryBreakdown(transactions, 'all', todayISO),
    [transactions, todayISO],
  );

  const activeCategories = useMemo(
    () =>
      chartRange === 'all'
        ? allTimeCategories
        : computeCategoryBreakdown(transactions, chartRange, todayISO),
    [transactions, chartRange, todayISO, allTimeCategories],
  );

  const weeklyPoints = useMemo(
    () => computeWeeklySeries(transactions, todayISO),
    [transactions, todayISO],
  );

  const goalProgress = useMemo(
    () => computeGoalProgress(goal, totals.balance, todayISO),
    [goal, totals.balance, todayISO],
  );

  const budgetStatus = useMemo(
    () => computeMonthlyBudgetStatus(budget, totals.monthOut, todayISO),
    [budget, totals.monthOut, todayISO],
  );

  const streak = useMemo(
    () => computeNoSpendStreak(transactions, todayISO),
    [transactions, todayISO],
  );

  const daysSinceLastEntry = useMemo(
    () => computeDaysSinceLastEntry(transactions, todayISO),
    [transactions, todayISO],
  );

  const alerts = useMemo(
    () =>
      computeSmartAlerts(
        totals,
        allTimeCategories,
        goalProgress,
        budgetStatus,
        daysSinceLastEntry,
      ),
    [totals, allTimeCategories, goalProgress, budgetStatus, daysSinceLastEntry],
  );

  const milestones = useMemo(
    () => computeMilestones(transactions, goalProgress, streak, budgetStatus),
    [transactions, goalProgress, streak, budgetStatus],
  );

  const filteredResult = useMemo(
    () => filterTransactions(sortedTransactions, filters, todayISO),
    [sortedTransactions, filters, todayISO],
  );

  const navigateTo = useCallback((nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleNavigateHistory = useCallback(
    (categoryFilter?: string) => {
      if (categoryFilter) {
        setFilters({
          ...DEFAULT_FILTERS,
          category: categoryFilter,
          type: 'out',
        });
      }
      navigateTo('history');
    },
    [navigateTo],
  );

  const handleOpenAddEntry = useCallback((defaultType: TransactionType = 'out') => {
    setEditingTx(null);
    setEntryDefaultType(defaultType);
    setEntryModalOpen(true);
  }, []);

  const handleEditEntry = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setEntryDefaultType(tx.type);
    setEntryModalOpen(true);
  }, []);

  const handleSaveEntry = useCallback(
    (input: TransactionInput, editingId: string | null) => {
      const cur = latestStateRef.current;
      const nextTransactions = editingId
        ? cur.transactions.map((item) => (item.id === editingId ? { ...item, ...input } : item))
        : [{ id: generateId(), ...input, createdAt: Date.now() }, ...cur.transactions];
      commitState({ ...cur, transactions: nextTransactions });
      setEntryModalOpen(false);
      setEditingTx(null);
    },
    [commitState],
  );

  const handleQuickLog = useCallback(
    (input: TransactionInput) => {
      const cur = latestStateRef.current;
      const nextTx: Transaction = { id: generateId(), ...input, createdAt: Date.now() };
      commitState({ ...cur, transactions: [nextTx, ...cur.transactions] });
    },
    [commitState],
  );

  const handleDeleteEntry = useCallback(
    (id: string) => {
      const cur = latestStateRef.current;
      const target = cur.transactions.find((item) => item.id === id) ?? null;
      if (target) {
        setDeletedUndo(target);
        if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = window.setTimeout(() => {
          setDeletedUndo(null);
        }, 6000);
      }
      commitState({
        ...cur,
        transactions: cur.transactions.filter((item) => item.id !== id),
      });
    },
    [commitState],
  );

  const handleUndoDelete = useCallback(() => {
    if (!deletedUndo) return;
    const restored = deletedUndo;
    setDeletedUndo(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const cur = latestStateRef.current;
    if (cur.transactions.some((item) => item.id === restored.id)) return;
    commitState({ ...cur, transactions: [restored, ...cur.transactions] });
  }, [deletedUndo, commitState]);

  const handleSaveGoal = useCallback(
    (nextGoal: SavingsGoal) => {
      const cur = latestStateRef.current;
      commitState({ ...cur, goal: nextGoal });
      setGoalModalOpen(false);
    },
    [commitState],
  );

  const handleRemoveGoal = useCallback(() => {
    const cur = latestStateRef.current;
    commitState({ ...cur, goal: null });
    setGoalModalOpen(false);
  }, [commitState]);

  const handleSaveBudget = useCallback(
    (limit: number) => {
      const cur = latestStateRef.current;
      commitState({ ...cur, budget: { limit } });
    },
    [commitState],
  );

  const handleUpdateUserName = useCallback(
    (nextName: string) => {
      const cur = latestStateRef.current;
      commitState({ ...cur, userName: sanitizeUserName(nextName) });
    },
    [commitState],
  );

  const handleConfirmStartBlank = useCallback(
    (enteredName: string) => {
      commitState({
        userName: sanitizeUserName(enteredName),
        transactions: [],
        goal: null,
        budget: { limit: 0 },
        showSampleBanner: false,
      });
      setFilters(DEFAULT_FILTERS);
      setDeletedUndo(null);
      setStartBlankOpen(false);
    },
    [commitState],
  );

  const executeLoadSample = useCallback(() => {
    const sample = createSampleData(todayISO);
    commitState({
      userName: 'Kabir',
      transactions: sample.transactions,
      goal: sample.goal,
      budget: sample.budget,
      showSampleBanner: true,
    });
    setFilters(DEFAULT_FILTERS);
    setDeletedUndo(null);
    setConfirmLoadSampleOpen(false);
  }, [todayISO, commitState]);

  const handleRequestLoadSample = useCallback(() => {
    if (transactions.length === 0 && !goal && budget.limit === 0) {
      executeLoadSample();
      return;
    }
    setConfirmLoadSampleOpen(true);
  }, [transactions.length, goal, budget.limit, executeLoadSample]);

  const handleImportBackup = useCallback(
    (rawText: string): boolean => {
      const restored = parseBackupJSON(rawText);
      if (!restored) return false;
      commitState(restored);
      setFilters(DEFAULT_FILTERS);
      setDeletedUndo(null);
      return true;
    },
    [commitState],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      {/* Top navigation: single-line 3-zone contract */}
      <header className="relative z-30 border-b border-line bg-surface/95 backdrop-blur-sm md:sticky md:top-0">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16 lg:px-8">
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            MoneyWise
          </button>

          <nav aria-label="Primary navigation" className="hidden h-full items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigateTo(item.id)}
                  className={`relative inline-flex h-full items-center text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active ? 'text-brand' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-brand"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => handleOpenAddEntry()}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-brand-ink transition-colors duration-150 hover:bg-brand-hover sm:px-4 sm:text-sm whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add entry</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 md:pt-8 md:pb-12 lg:px-8">
        {view === 'overview' ? (
          <OverviewView
            userName={userName}
            onUpdateUserName={handleUpdateUserName}
            totals={totals}
            goalProgress={goalProgress}
            budgetStatus={budgetStatus}
            streak={streak}
            alerts={alerts}
            categoryData={activeCategories}
            chartRange={chartRange}
            onChartRangeChange={setChartRange}
            weeklyPoints={weeklyPoints}
            recentTransactions={recentTransactions}
            totalTransactionCount={sortedTransactions.length}
            todayISO={todayISO}
            showSampleBanner={showSampleBanner}
            onDismissSampleBanner={() =>
              commitState({ ...latestStateRef.current, showSampleBanner: false })
            }
            onRequestClearAll={() => setStartBlankOpen(true)}
            onRequestLoadSample={handleRequestLoadSample}
            onQuickLog={handleQuickLog}
            onOpenAddEntry={handleOpenAddEntry}
            onEditEntry={handleEditEntry}
            onDeleteEntry={handleDeleteEntry}
            onOpenGoalModal={() => setGoalModalOpen(true)}
            onNavigateHistory={handleNavigateHistory}
            onNavigatePlan={() => navigateTo('plan')}
          />
        ) : null}

        {view === 'history' ? (
          <HistoryView
            allCount={sortedTransactions.length}
            filteredTransactions={filteredResult.items}
            dateRangeInvalid={filteredResult.dateRangeInvalid}
            filters={filters}
            todayISO={todayISO}
            onFiltersChange={setFilters}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            onOpenAddEntry={() => handleOpenAddEntry()}
            onEditEntry={handleEditEntry}
            onDeleteEntry={handleDeleteEntry}
            onRequestLoadSample={handleRequestLoadSample}
            onRequestClearAll={() => setStartBlankOpen(true)}
            onExportBackup={() => exportStateBackupJSON(latestStateRef.current)}
            onImportBackup={handleImportBackup}
          />
        ) : null}

        {view === 'plan' ? (
          <SavingsPlanView
            userName={userName}
            goalProgress={goalProgress}
            budget={budget}
            budgetStatus={budgetStatus}
            streak={streak}
            milestones={milestones}
            transactions={transactions}
            balance={totals.balance}
            todayISO={todayISO}
            onOpenGoalModal={() => setGoalModalOpen(true)}
            onSaveBudget={handleSaveBudget}
          />
        ) : null}
      </main>

      <footer className="hidden border-t border-line-subtle py-5 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-xs text-ink-muted lg:px-8">
          <span>MoneyWise · Pocket money and savings tracker</span>
          <span>Saved automatically in this browser · No account required</span>
        </div>
      </footer>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm safe-bottom md:hidden"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          <button
            type="button"
            aria-current={view === 'overview' ? 'page' : undefined}
            onClick={() => navigateTo('overview')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              view === 'overview' ? 'text-brand' : 'text-ink-muted'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            aria-current={view === 'history' ? 'page' : undefined}
            onClick={() => navigateTo('history')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              view === 'history' ? 'text-brand' : 'text-ink-muted'
            }`}
          >
            <ListOrdered className="h-5 w-5" aria-hidden="true" />
            <span>History</span>
          </button>

          <button
            type="button"
            aria-current={view === 'plan' ? 'page' : undefined}
            onClick={() => navigateTo('plan')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              view === 'plan' ? 'text-brand' : 'text-ink-muted'
            }`}
          >
            <Target className="h-5 w-5" aria-hidden="true" />
            <span>Savings</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddEntry()}
            className="flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-ink transition-colors hover:text-brand whitespace-nowrap"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-brand text-brand-ink">
              <Plus className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Add</span>
          </button>
        </div>
      </nav>

      {/* Undo toast on delete */}
      {deletedUndo ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-[72px] left-4 z-40 flex items-center justify-between gap-3 rounded-xl border border-line-accent bg-surface-elevated px-4 py-3 text-sm text-ink shadow-xl sm:right-6 sm:bottom-6 sm:left-auto sm:min-w-[300px] animate-sheet-enter"
        >
          <span className="font-data truncate text-xs sm:text-sm">
            Deleted {deletedUndo.category} ({formatINR(deletedUndo.amount)})
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleUndoDelete}
              className="min-h-[34px] rounded-md px-2.5 text-xs font-semibold text-brand hover:bg-brand-soft whitespace-nowrap shrink-0"
            >
              Undo
            </button>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setDeletedUndo(null)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <EntryModal
        open={entryModalOpen}
        editingTransaction={editingTx}
        defaultType={entryDefaultType}
        todayISO={todayISO}
        onClose={() => {
          setEntryModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveEntry}
      />

      <GoalModal
        open={goalModalOpen}
        goal={goal}
        balance={totals.balance}
        todayISO={todayISO}
        onClose={() => setGoalModalOpen(false)}
        onSave={handleSaveGoal}
        onRemove={handleRemoveGoal}
      />

      <StartBlankModal
        open={startBlankOpen}
        initialName={userName}
        hasExistingData={transactions.length > 0 || goal !== null || budget.limit > 0}
        onConfirm={handleConfirmStartBlank}
        onCancel={() => setStartBlankOpen(false)}
      />

      <ConfirmDialog
        open={confirmLoadSampleOpen}
        title="Replace with sample data?"
        description="This replaces your current entries and goal with Kabir's fictional sample data (₹2,000 received, ₹1,100 spent, and a ₹2,000 Headphones goal)."
        confirmLabel="Load sample data"
        onConfirm={executeLoadSample}
        onCancel={() => setConfirmLoadSampleOpen(false)}
      />
    </div>
  );
}

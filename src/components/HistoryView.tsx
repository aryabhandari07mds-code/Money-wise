import { Download, RotateCcw, Search, Trash2, Upload, X } from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/categories';
import type { DatePreset, HistoryFilters, Transaction } from '../types/finance';
import { exportTransactionsCSV, formatINR, pluralize, roundRupees } from '../utils/format';
import { TransactionList } from './TransactionList';

interface HistoryViewProps {
  allCount: number;
  filteredTransactions: Transaction[];
  dateRangeInvalid: boolean;
  filters: HistoryFilters;
  todayISO: string;
  onFiltersChange: (next: HistoryFilters) => void;
  onResetFilters: () => void;
  onOpenAddEntry: () => void;
  onEditEntry: (tx: Transaction) => void;
  onDeleteEntry: (id: string) => void;
  onRequestLoadSample: () => void;
  onRequestClearAll: () => void;
  onExportBackup: () => void;
  onImportBackup: (rawText: string) => boolean;
}

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'custom', label: 'Custom' },
];

const TYPE_OPTIONS: { value: HistoryFilters['type']; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'out', label: 'Money out' },
  { value: 'in', label: 'Money in' },
];

export function HistoryView({
  allCount,
  filteredTransactions,
  dateRangeInvalid,
  filters,
  todayISO,
  onFiltersChange,
  onResetFilters,
  onOpenAddEntry,
  onEditEntry,
  onDeleteEntry,
  onRequestLoadSample,
  onRequestClearAll,
  onExportBackup,
  onImportBackup,
}: HistoryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    tone: 'positive' | 'danger';
    message: string;
  } | null>(null);

  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.type !== 'all' ||
    filters.category !== 'all' ||
    filters.preset !== 'all';

  let filteredIn = 0;
  let filteredOut = 0;
  for (const t of filteredTransactions) {
    if (t.type === 'in') filteredIn += t.amount;
    else filteredOut += t.amount;
  }
  filteredIn = roundRupees(filteredIn);
  filteredOut = roundRupees(filteredOut);

  const update = (patch: Partial<HistoryFilters>) => {
    onFiltersChange({ ...filters, ...patch });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const ok = onImportBackup(text);
      if (ok) {
        setBackupFeedback({ tone: 'positive', message: 'Backup restored and saved to browser.' });
      } else {
        setBackupFeedback({ tone: 'danger', message: 'Could not read that backup file.' });
      }
    } catch {
      setBackupFeedback({ tone: 'danger', message: 'Could not open that file.' });
    }
    window.setTimeout(() => setBackupFeedback(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">History</h1>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {pluralize(allCount, 'saved entry', 'saved entries')} · newest first · retained across
            browser restarts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filteredTransactions.length > 0 ? (
            <button
              type="button"
              onClick={() => exportTransactionsCSV(filteredTransactions)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:border-line-accent hover:bg-surface-muted whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:border-line-accent hover:bg-surface-muted whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Backup JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:border-line-accent hover:bg-surface-muted whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restore JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="sr-only"
            aria-label="Restore MoneyWise backup JSON file"
          />

          <button
            type="button"
            onClick={onRequestLoadSample}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:border-line-accent hover:bg-surface-muted whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load sample</span>
          </button>

          <button
            type="button"
            onClick={onRequestClearAll}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-danger transition-colors duration-150 hover:bg-danger-soft whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Start blank</span>
          </button>
        </div>
      </div>

      {backupFeedback ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            backupFeedback.tone === 'positive'
              ? 'border-positive/30 bg-positive-soft text-positive'
              : 'border-danger/30 bg-danger-soft text-danger'
          }`}
        >
          {backupFeedback.message}
        </div>
      ) : null}

      <section
        aria-label="Filter and browse saved history"
        className="hud-panel rounded-xl p-5 sm:p-6"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <label htmlFor="history-search" className="sr-only">
                Search entries
              </label>
              <input
                id="history-search"
                type="search"
                value={filters.query}
                onChange={(e) => update({ query: e.target.value })}
                placeholder="Search note, category, or amount..."
                className="h-11 w-full rounded-lg border border-line bg-canvas pl-9 pr-9 text-sm text-ink placeholder:text-ink-muted transition-colors focus:border-brand focus:bg-surface-muted"
              />
              {filters.query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => update({ query: '' })}
                  className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-surface-elevated hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="md:col-span-4">
              <label htmlFor="history-category" className="sr-only">
                Filter by category
              </label>
              <select
                id="history-category"
                value={filters.category}
                onChange={(e) => update({ category: e.target.value })}
                className="h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink transition-colors focus:border-brand focus:bg-surface-muted"
              >
                <option value="all">All categories</option>
                <optgroup label="Expenses (Money out)">
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Income (Money in)">
                  {INCOME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="md:col-span-3">
              <div
                role="group"
                aria-label="Filter by money in or out"
                className="grid h-11 grid-cols-3 items-center gap-0.5 rounded-lg border border-line bg-canvas p-1"
              >
                {TYPE_OPTIONS.map((opt) => {
                  const active = filters.type === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => update({ type: opt.value })}
                      className={`h-full rounded-md px-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-brand-soft text-brand border border-line-accent'
                          : 'border border-transparent text-ink-muted hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter by date range"
              className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-line bg-canvas p-1"
            >
              {DATE_PRESETS.map((preset) => {
                const active = filters.preset === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update({ preset: preset.value })}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-brand-soft text-brand border border-line-accent'
                        : 'border border-transparent text-ink-muted hover:text-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="min-h-[34px] text-xs font-semibold text-brand underline-offset-2 hover:underline whitespace-nowrap shrink-0"
              >
                Reset filters
              </button>
            ) : null}
          </div>

          {filters.preset === 'custom' ? (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 sm:max-w-md">
              <div>
                <label
                  htmlFor="filter-from-date"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  From date
                </label>
                <input
                  id="filter-from-date"
                  type="date"
                  max={todayISO}
                  value={filters.fromDate}
                  onChange={(e) => update({ fromDate: e.target.value })}
                  className="font-data mt-1 h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface-muted"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-to-date"
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  To date
                </label>
                <input
                  id="filter-to-date"
                  type="date"
                  max={todayISO}
                  value={filters.toDate}
                  onChange={(e) => update({ toDate: e.target.value })}
                  className="font-data mt-1 h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface-muted"
                />
              </div>
              {dateRangeInvalid ? (
                <p role="alert" className="text-xs font-semibold text-danger sm:col-span-2">
                  Start date must be on or before end date.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {allCount > 0 && !dateRangeInvalid ? (
          <div className="font-data mt-5 mb-4 flex flex-wrap items-center justify-between gap-2 border-y border-line-subtle py-2.5 text-xs text-ink-muted">
            <span>
              Showing <span className="font-semibold text-ink">{filteredTransactions.length}</span>{' '}
              of {pluralize(allCount, 'entry', 'entries')}
            </span>
            {filteredTransactions.length > 0 ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {filteredIn > 0 ? (
                  <span className="text-positive">In +{formatINR(filteredIn)}</span>
                ) : null}
                {filteredOut > 0 ? (
                  <span className="text-ink">Out −{formatINR(filteredOut)}</span>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="mt-4" />
        )}

        <TransactionList
          transactions={filteredTransactions}
          todayISO={todayISO}
          onEdit={onEditEntry}
          onDelete={onDeleteEntry}
          emptyTitle={
            allCount === 0
              ? 'Your history is empty'
              : dateRangeInvalid
                ? 'Invalid date range'
                : 'No matching entries'
          }
          emptyDescription={
            allCount === 0
              ? 'Add pocket money received or an expense. Every saved entry stays available after closing and reopening.'
              : dateRangeInvalid
                ? 'Adjust the From and To dates so the start date comes first.'
                : 'Try clearing a filter, widening your date range, or searching for another word.'
          }
          emptyActionLabel={allCount === 0 ? 'Add entry' : 'Reset filters'}
          onEmptyAction={allCount === 0 ? onOpenAddEntry : onResetFilters}
          secondaryActionLabel={allCount === 0 ? 'Load sample data' : undefined}
          onSecondaryAction={allCount === 0 ? onRequestLoadSample : undefined}
        />
      </section>
    </div>
  );
}

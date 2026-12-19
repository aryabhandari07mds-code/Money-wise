import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Transaction } from '../types/finance';
import { formatRelativeDate } from '../utils/date';
import { formatSignedINR } from '../utils/format';

interface TransactionListProps {
  transactions: Transaction[];
  todayISO: string;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: string) => void;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export function TransactionList({
  transactions,
  todayISO,
  onEdit,
  onDelete,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  secondaryActionLabel,
  onSecondaryAction,
}: TransactionListProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
        <p className="text-sm font-semibold text-ink">{emptyTitle}</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-muted">
          {emptyDescription}
        </p>
        {(emptyActionLabel && onEmptyAction) || (secondaryActionLabel && onSecondaryAction) ? (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {emptyActionLabel && onEmptyAction ? (
              <button
                type="button"
                onClick={onEmptyAction}
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-brand-ink transition-colors duration-150 hover:bg-brand-hover whitespace-nowrap shrink-0"
              >
                {emptyActionLabel}
              </button>
            ) : null}
            {secondaryActionLabel && onSecondaryAction ? (
              <button
                type="button"
                onClick={onSecondaryAction}
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-line bg-surface-muted px-4 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:border-line-accent hover:bg-surface-elevated whitespace-nowrap shrink-0"
              >
                {secondaryActionLabel}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      {/* Desktop column header */}
      <div className="hidden grid-cols-[120px_minmax(0,1fr)_104px_124px_112px] items-center gap-4 border-b border-line pb-2.5 text-xs font-semibold text-ink-muted md:grid">
        <span>Date</span>
        <span>Category and note</span>
        <span>Type</span>
        <span className="text-right">Amount</span>
        <span className="text-right">Actions</span>
      </div>

      <ul className="divide-y divide-line-subtle" aria-label="Saved transactions">
        {transactions.map((tx) => {
          const isConfirming = confirmingId === tx.id;
          const dateText = formatRelativeDate(tx.date, todayISO);
          const typeText = tx.type === 'in' ? 'Money in' : 'Money out';
          const amountText = formatSignedINR(tx.amount, tx.type);
          const amountClass = tx.type === 'in' ? 'text-positive' : 'text-ink';

          return (
            <li key={tx.id} className="transition-colors duration-150 md:hover:bg-surface-muted/50">
              {/* Desktop row */}
              <div className="hidden min-h-[54px] grid-cols-[120px_minmax(0,1fr)_104px_124px_112px] items-center gap-4 py-2.5 md:grid">
                <span className="font-data text-xs text-ink-secondary whitespace-nowrap">
                  {dateText}
                </span>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{tx.category}</p>
                  {tx.note ? (
                    <p className="truncate text-xs text-ink-muted">{tx.note}</p>
                  ) : null}
                </div>

                <span
                  className={`text-xs whitespace-nowrap ${
                    tx.type === 'in' ? 'text-positive' : 'text-ink-muted'
                  }`}
                >
                  {typeText}
                </span>

                <span
                  className={`font-data text-right text-sm font-semibold whitespace-nowrap ${amountClass}`}
                >
                  {amountText}
                </span>

                <div className="flex items-center justify-end gap-1">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        className="min-h-[34px] rounded-md px-2 text-xs font-semibold text-ink-secondary hover:bg-surface-elevated hover:text-ink whitespace-nowrap shrink-0"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingId(null);
                          onDelete(tx.id);
                        }}
                        className="min-h-[34px] rounded-md bg-danger px-2.5 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0"
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={`Edit ${tx.category} entry of ${amountText}`}
                        onClick={() => {
                          setConfirmingId(null);
                          onEdit(tx);
                        }}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-surface-elevated hover:text-brand"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${tx.category} entry of ${amountText}`}
                        onClick={() => setConfirmingId(tx.id)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Mobile row */}
              <div className="py-3.5 md:hidden">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {tx.note ? tx.note : tx.category}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-muted">
                      <span>{tx.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-data">{dateText}</span>
                      <span aria-hidden="true">·</span>
                      <span className={tx.type === 'in' ? 'text-positive' : 'text-ink-muted'}>
                        {typeText}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`font-data shrink-0 text-sm font-semibold whitespace-nowrap ${amountClass}`}
                  >
                    {amountText}
                  </span>
                </div>

                {isConfirming ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2">
                    <span className="text-xs font-semibold text-danger">Delete this entry?</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        className="min-h-[38px] rounded-md px-3 text-xs font-semibold text-ink hover:bg-surface whitespace-nowrap shrink-0"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingId(null);
                          onDelete(tx.id);
                        }}
                        className="min-h-[38px] rounded-md bg-danger px-3 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center justify-end gap-1 -mr-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingId(null);
                        onEdit(tx);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-ink-secondary hover:bg-surface-muted hover:text-brand whitespace-nowrap shrink-0"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(tx.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-ink-secondary hover:bg-danger-soft hover:text-danger whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

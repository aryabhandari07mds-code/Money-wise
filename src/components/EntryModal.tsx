import { X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { getCategoriesForType, getDefaultCategory } from '../constants/categories';
import type { Transaction, TransactionInput, TransactionType } from '../types/finance';
import { validateTransactionDate } from '../utils/date';
import { validateAmount } from '../utils/format';

interface EntryModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  defaultType: TransactionType;
  todayISO: string;
  onClose: () => void;
  onSave: (input: TransactionInput, editingId: string | null) => void;
}

interface FormErrors {
  amount?: string;
  date?: string;
  category?: string;
  note?: string;
}

const MAX_NOTE_LENGTH = 120;

export function EntryModal({
  open,
  editingTransaction,
  defaultType,
  todayISO,
  onClose,
  onSave,
}: EntryModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(getDefaultCategory(defaultType));
  const [date, setDate] = useState(todayISO);
  const [dateBadInput, setDateBadInput] = useState(false);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const amountRef = useRef<HTMLInputElement | null>(null);
  const dateRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setNote(editingTransaction.note);
    } else {
      setType(defaultType);
      setAmount('');
      setCategory(getDefaultCategory(defaultType));
      setDate(todayISO);
      setNote('');
    }
    setDateBadInput(false);
    setErrors({});
    setSubmitted(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      amountRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, editingTransaction, defaultType, todayISO, onClose]);

  if (!open) return null;

  const baseCategories = getCategoriesForType(type);
  const categories = baseCategories.includes(category)
    ? [...baseCategories]
    : [category, ...baseCategories];

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextList = getCategoriesForType(nextType);
    if (!nextList.includes(category)) {
      setCategory(getDefaultCategory(nextType));
    }
    if (submitted) {
      setErrors((prev) => ({ ...prev, category: undefined }));
    }
  };

  const runValidation = (
    nextAmount: string,
    nextDate: string,
    nextDateBad: boolean,
    nextCategory: string,
    nextNote: string,
  ): { errors: FormErrors; parsedAmount: number | null } => {
    const nextErrors: FormErrors = {};

    const amountCheck = validateAmount(nextAmount, { label: 'Amount' });
    if (amountCheck.error) nextErrors.amount = amountCheck.error;

    if (nextDateBad || dateRef.current?.validity.badInput) {
      nextErrors.date = 'Enter a valid calendar date.';
    } else {
      const dateErr = validateTransactionDate(nextDate, todayISO);
      if (dateErr) nextErrors.date = dateErr;
    }

    if (!nextCategory.trim()) {
      nextErrors.category = 'Choose a category.';
    }

    if (nextNote.length > MAX_NOTE_LENGTH) {
      nextErrors.note = `Keep notes under ${MAX_NOTE_LENGTH} characters.`;
    }

    return { errors: nextErrors, parsedAmount: amountCheck.value };
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const { errors: nextErrors, parsedAmount } = runValidation(
      amount,
      date,
      dateBadInput,
      category,
      note,
    );
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || parsedAmount === null) {
      return;
    }

    onSave(
      {
        type,
        amount: parsedAmount,
        category: category.trim(),
        date: date.trim(),
        note: note.trim(),
      },
      editingTransaction ? editingTransaction.id : null,
    );
  };

  const isEditing = editingTransaction !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4 animate-fade-enter"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="hud-panel hud-panel-reticle max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6 safe-bottom animate-sheet-enter"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="entry-modal-title" className="text-lg font-bold text-ink">
            {isEditing ? 'Edit entry' : 'Add entry'}
          </h2>
          <button
            type="button"
            aria-label="Close form"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <fieldset>
            <legend className="text-xs font-semibold text-ink-secondary">Money in or out</legend>
            <div className="mt-1.5 grid h-12 grid-cols-2 gap-1 rounded-lg border border-line bg-canvas p-1">
              <button
                type="button"
                aria-pressed={type === 'out'}
                onClick={() => handleTypeChange('out')}
                className={`h-full rounded-md text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  type === 'out'
                    ? 'bg-brand-soft text-brand border border-line-accent'
                    : 'border border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                Money out (spent)
              </button>
              <button
                type="button"
                aria-pressed={type === 'in'}
                onClick={() => handleTypeChange('in')}
                className={`h-full rounded-md text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  type === 'in'
                    ? 'bg-positive-soft text-positive border border-positive/30'
                    : 'border border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                Money in (received)
              </button>
            </div>
          </fieldset>

          <div>
            <label htmlFor="entry-amount" className="block text-xs font-semibold text-ink-secondary">
              Amount (₹)
            </label>
            <div className="relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-base font-semibold text-ink-muted"
              >
                ₹
              </span>
              <input
                ref={amountRef}
                id="entry-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(e) => {
                  const val = e.target.value;
                  setAmount(val);
                  if (submitted) {
                    setErrors(runValidation(val, date, dateBadInput, category, note).errors);
                  }
                }}
                placeholder="0"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? 'entry-amount-error' : undefined}
                className={`font-data h-12 w-full rounded-lg border bg-canvas pl-8 pr-3.5 text-base font-semibold text-ink placeholder:text-ink-muted focus:bg-surface-muted ${
                  errors.amount ? 'border-danger focus:border-danger' : 'border-line focus:border-brand'
                }`}
              />
            </div>
            {errors.amount ? (
              <p id="entry-amount-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                {errors.amount}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="entry-date" className="block text-xs font-semibold text-ink-secondary">
                Date
              </label>
              <input
                ref={dateRef}
                id="entry-date"
                type="date"
                min="2000-01-01"
                max={todayISO}
                value={date}
                onChange={(e) => {
                  const val = e.target.value;
                  const bad = e.target.validity.badInput;
                  setDate(val);
                  setDateBadInput(bad);
                  if (submitted) {
                    setErrors(runValidation(amount, val, bad, category, note).errors);
                  }
                }}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? 'entry-date-error' : undefined}
                className={`font-data mt-1.5 h-11 w-full rounded-lg border bg-canvas px-3 text-sm text-ink focus:bg-surface-muted ${
                  errors.date ? 'border-danger focus:border-danger' : 'border-line focus:border-brand'
                }`}
              />
              {errors.date ? (
                <p id="entry-date-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                  {errors.date}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="entry-category"
                className="block text-xs font-semibold text-ink-secondary"
              >
                Category
              </label>
              <select
                id="entry-category"
                value={category}
                onChange={(e) => {
                  const val = e.target.value;
                  setCategory(val);
                  if (submitted) {
                    setErrors(runValidation(amount, date, dateBadInput, val, note).errors);
                  }
                }}
                aria-invalid={Boolean(errors.category)}
                aria-describedby={errors.category ? 'entry-category-error' : undefined}
                className={`mt-1.5 h-11 w-full rounded-lg border bg-canvas px-3 text-sm text-ink focus:bg-surface-muted ${
                  errors.category
                    ? 'border-danger focus:border-danger'
                    : 'border-line focus:border-brand'
                }`}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {errors.category ? (
                <p id="entry-category-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                  {errors.category}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="entry-note" className="block text-xs font-semibold text-ink-secondary">
                Note <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              {note.length >= 80 ? (
                <span className="font-data text-xs text-ink-muted">
                  {note.length}/{MAX_NOTE_LENGTH}
                </span>
              ) : null}
            </div>
            <input
              id="entry-note"
              type="text"
              maxLength={MAX_NOTE_LENGTH}
              value={note}
              onChange={(e) => {
                const val = e.target.value;
                setNote(val);
                if (submitted) {
                  setErrors(runValidation(amount, date, dateBadInput, category, val).errors);
                }
              }}
              placeholder={
                type === 'in' ? 'e.g. Monthly pocket money' : 'e.g. Canteen sandwich and juice'
              }
              aria-invalid={Boolean(errors.note)}
              aria-describedby={errors.note ? 'entry-note-error' : undefined}
              className="mt-1.5 h-11 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:bg-surface-muted"
            />
            {errors.note ? (
              <p id="entry-note-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                {errors.note}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-line bg-surface-muted px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-line-accent hover:bg-surface-elevated whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-brand-ink transition-colors duration-150 hover:bg-brand-hover whitespace-nowrap shrink-0"
            >
              {isEditing ? 'Save changes' : 'Save entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

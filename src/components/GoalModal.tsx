import { X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { SavingsGoal } from '../types/finance';
import { addDaysISO, diffDaysISO, isValidCalendarDate, validateGoalDate } from '../utils/date';
import { formatINR, pluralize, roundRupees, validateAmount } from '../utils/format';

interface GoalModalProps {
  open: boolean;
  goal: SavingsGoal | null;
  balance: number;
  todayISO: string;
  onClose: () => void;
  onSave: (goal: SavingsGoal) => void;
  onRemove: () => void;
}

interface GoalErrors {
  name?: string;
  targetAmount?: string;
  targetDate?: string;
}

const QUICK_OFFSETS = [14, 20, 30, 60];

export function GoalModal({
  open,
  goal,
  balance,
  todayISO,
  onClose,
  onSave,
  onRemove,
}: GoalModalProps) {
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState(addDaysISO(todayISO, 30));
  const [dateBadInput, setDateBadInput] = useState(false);
  const [errors, setErrors] = useState<GoalErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const nameRef = useRef<HTMLInputElement | null>(null);
  const dateRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;

    if (goal) {
      setName(goal.name);
      setTargetAmount(String(goal.targetAmount));
      setTargetDate(goal.targetDate);
    } else {
      setName('');
      setTargetAmount('');
      setTargetDate(addDaysISO(todayISO, 30));
    }
    setDateBadInput(false);
    setErrors({});
    setSubmitted(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      nameRef.current?.focus();
    }, 40);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, goal, todayISO, onClose]);

  if (!open) return null;

  const validate = (
    nextName: string,
    nextAmount: string,
    nextDate: string,
    nextBadDate: boolean,
  ): { errors: GoalErrors; parsedAmount: number | null } => {
    const nextErrors: GoalErrors = {};

    const trimmedName = nextName.trim();
    if (!trimmedName) {
      nextErrors.name = 'Enter what you are saving for.';
    } else if (trimmedName.length > 60) {
      nextErrors.name = 'Keep the goal name under 60 characters.';
    }

    const amountCheck = validateAmount(nextAmount, { label: 'Target amount' });
    if (amountCheck.error) nextErrors.targetAmount = amountCheck.error;

    if (nextBadDate || dateRef.current?.validity.badInput) {
      nextErrors.targetDate = 'Enter a valid calendar date.';
    } else {
      const dateErr = validateGoalDate(nextDate, todayISO);
      if (dateErr) nextErrors.targetDate = dateErr;
    }

    return { errors: nextErrors, parsedAmount: amountCheck.value };
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const { errors: nextErrors, parsedAmount } = validate(
      name,
      targetAmount,
      targetDate,
      dateBadInput,
    );
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0 || parsedAmount === null) return;

    onSave({
      name: name.trim(),
      targetAmount: parsedAmount,
      targetDate: targetDate.trim(),
    });
  };

  const amountPreview = validateAmount(targetAmount, { label: 'Target amount' }).value;
  let previewText: string | null = null;
  if (amountPreview !== null && isValidCalendarDate(targetDate) && !dateBadInput) {
    const days = diffDaysISO(todayISO, targetDate);
    const remaining = roundRupees(Math.max(0, amountPreview - balance));
    if (remaining <= 0) {
      previewText = `Your current balance (${formatINR(balance)}) already reaches this goal.`;
    } else if (days > 0) {
      const daily = Math.ceil(remaining / days);
      previewText = `At your current balance of ${formatINR(balance)}, save ${formatINR(daily)} a day for ${pluralize(days, 'day')}.`;
    } else if (days === 0) {
      previewText = `You still need ${formatINR(remaining)} to reach this goal today.`;
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4 animate-fade-enter"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="hud-panel hud-panel-reticle max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6 safe-bottom animate-sheet-enter"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="goal-modal-title" className="text-lg font-bold text-ink">
            {goal ? 'Edit savings goal' : 'Set a savings goal'}
          </h2>
          <button
            type="button"
            aria-label="Close goal form"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="goal-name" className="block text-xs font-semibold text-ink-secondary">
              What are you saving for?
            </label>
            <input
              ref={nameRef}
              id="goal-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                if (submitted) {
                  setErrors(validate(val, targetAmount, targetDate, dateBadInput).errors);
                }
              }}
              placeholder="e.g. Headphones, Bicycle, School trip"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'goal-name-error' : undefined}
              className={`mt-1.5 h-11 w-full rounded-lg border bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted focus:bg-surface-muted ${
                errors.name ? 'border-danger focus:border-danger' : 'border-line focus:border-brand'
              }`}
            />
            {errors.name ? (
              <p id="goal-name-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                {errors.name}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="goal-amount" className="block text-xs font-semibold text-ink-secondary">
                Target amount (₹)
              </label>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-semibold text-ink-muted"
                >
                  ₹
                </span>
                <input
                  id="goal-amount"
                  type="text"
                  inputMode="decimal"
                  value={targetAmount}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTargetAmount(val);
                    if (submitted) {
                      setErrors(validate(name, val, targetDate, dateBadInput).errors);
                    }
                  }}
                  placeholder="2000"
                  aria-invalid={Boolean(errors.targetAmount)}
                  aria-describedby={errors.targetAmount ? 'goal-amount-error' : undefined}
                  className={`font-data h-11 w-full rounded-lg border bg-canvas pl-7 pr-3 text-sm font-semibold text-ink placeholder:text-ink-muted focus:bg-surface-muted ${
                    errors.targetAmount
                      ? 'border-danger focus:border-danger'
                      : 'border-line focus:border-brand'
                  }`}
                />
              </div>
              {errors.targetAmount ? (
                <p id="goal-amount-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                  {errors.targetAmount}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="goal-date" className="block text-xs font-semibold text-ink-secondary">
                Target date
              </label>
              <input
                ref={dateRef}
                id="goal-date"
                type="date"
                min={todayISO}
                max="2100-12-31"
                value={targetDate}
                onChange={(e) => {
                  const val = e.target.value;
                  const bad = e.target.validity.badInput;
                  setTargetDate(val);
                  setDateBadInput(bad);
                  if (submitted) {
                    setErrors(validate(name, targetAmount, val, bad).errors);
                  }
                }}
                aria-invalid={Boolean(errors.targetDate)}
                aria-describedby={errors.targetDate ? 'goal-date-error' : undefined}
                className={`font-data mt-1.5 h-11 w-full rounded-lg border bg-canvas px-3 text-sm text-ink focus:bg-surface-muted ${
                  errors.targetDate
                    ? 'border-danger focus:border-danger'
                    : 'border-line focus:border-brand'
                }`}
              />
              {errors.targetDate ? (
                <p id="goal-date-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                  {errors.targetDate}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-ink-muted">Quick pick:</span>
            {QUICK_OFFSETS.map((days) => {
              const candidate = addDaysISO(todayISO, days);
              const active = targetDate === candidate && !dateBadInput;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setTargetDate(candidate);
                    setDateBadInput(false);
                    if (submitted) {
                      setErrors(validate(name, targetAmount, candidate, false).errors);
                    }
                  }}
                  className={`font-data min-h-[34px] rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-line-accent bg-brand-soft text-brand'
                      : 'border-line bg-canvas text-ink-secondary hover:border-line-accent hover:text-ink'
                  }`}
                >
                  In {days} days
                </button>
              );
            })}
          </div>

          {previewText ? (
            <p className="font-data rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
              {previewText}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {goal ? (
                <button
                  type="button"
                  onClick={onRemove}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg px-3 text-xs font-semibold text-danger hover:bg-danger-soft sm:w-auto whitespace-nowrap shrink-0"
                >
                  Remove goal
                </button>
              ) : null}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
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
                Save goal
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

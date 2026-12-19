import { X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';

interface StartBlankModalProps {
  open: boolean;
  initialName: string;
  hasExistingData: boolean;
  onConfirm: (name: string) => void;
  onCancel: () => void;
}

export function StartBlankModal({
  open,
  initialName,
  hasExistingData,
  onConfirm,
  onCancel,
}: StartBlankModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialName === 'Kabir' ? '' : initialName);
    setError(null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, initialName, onCancel]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = name.replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      setError('Enter your name to personalize your blank tracker.');
      inputRef.current?.focus();
      return;
    }
    if (cleaned.length > 40) {
      setError('Keep your name under 40 characters.');
      return;
    }
    onConfirm(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4 animate-fade-enter"
      role="presentation"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="start-blank-title"
        onClick={(e) => e.stopPropagation()}
        className="hud-panel hud-panel-reticle w-full rounded-t-2xl p-5 shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6 safe-bottom animate-sheet-enter"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="start-blank-title" className="text-lg font-bold text-ink">
            Start a blank tracker
          </h2>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onCancel}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {hasExistingData
            ? 'This clears all current entries, goals, and budget limits so you can start fresh with your own data.'
            : 'Personalize your tracker with your name. Everything stays saved in this browser.'}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="blank-user-name" className="block text-xs font-semibold text-ink-secondary">
              Your name
            </label>
            <input
              ref={inputRef}
              id="blank-user-name"
              type="text"
              maxLength={40}
              autoComplete="given-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter your name (e.g. Aarav)"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'blank-user-name-error' : undefined}
              className={`mt-1.5 h-11 w-full rounded-lg border bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface-muted ${
                error ? 'border-danger focus:border-danger' : 'border-line focus:border-brand'
              }`}
            />
            {error ? (
              <p id="blank-user-name-error" role="alert" className="mt-1.5 text-xs font-semibold text-danger">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-line bg-surface-muted px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-line-accent hover:bg-surface-elevated whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-brand-ink transition-colors duration-150 hover:bg-brand-hover whitespace-nowrap shrink-0"
            >
              Start blank tracker
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

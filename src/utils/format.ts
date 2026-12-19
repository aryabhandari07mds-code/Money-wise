import type { Transaction } from '../types/finance';

export const MAX_AMOUNT_INR = 10_000_000;

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function roundRupees(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatINR(value: number): string {
  const safe = roundRupees(value);
  const abs = Math.abs(safe);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.001;
  const formatted = isWhole ? inrWholeFormatter.format(Math.round(abs)) : inrDecimalFormatter.format(abs);
  return safe < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function formatSignedINR(value: number, type: 'in' | 'out'): string {
  const abs = Math.abs(roundRupees(value));
  const prefix = type === 'in' ? '+' : '−';
  return `${prefix}${formatINR(abs)}`;
}

export function formatPercent(raw: number): string {
  if (raw <= 0) return '0%';
  if (raw > 0 && raw < 1) return '<1%';
  return `${Math.round(raw)}%`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  const word = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${count} ${word}`;
}

export function validateAmount(
  raw: string,
  options: { allowZero?: boolean; label?: string } = {},
): { value: number | null; error: string | null } {
  const { allowZero = false, label = 'Amount' } = options;
  const cleaned = raw.trim().replaceAll(',', '');

  if (!cleaned) {
    return { value: null, error: `Enter a ${label.toLowerCase()} in rupees.` };
  }

  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    return { value: null, error: 'Enter a valid number (for example, 120 or 45.50).' };
  }

  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    return { value: null, error: 'Enter a valid number.' };
  }

  if (parsed < 0) {
    return { value: null, error: `${label} cannot be negative.` };
  }

  if (!allowZero && parsed === 0) {
    return { value: null, error: `${label} must be greater than ₹0.` };
  }

  const dotIndex = cleaned.indexOf('.');
  if (dotIndex !== -1 && cleaned.length - dotIndex - 1 > 2) {
    return { value: null, error: 'Enter at most 2 decimal places.' };
  }

  if (parsed > MAX_AMOUNT_INR) {
    return { value: null, error: `${label} cannot exceed ${formatINR(MAX_AMOUNT_INR)}.` };
  }

  return { value: roundRupees(parsed), error: null };
}

function escapeCSVCell(raw: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(raw);
  const safe = needsFormulaGuard ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function exportTransactionsCSV(transactions: Transaction[]): void {
  const header = ['Date', 'Type', 'Category', 'Amount (INR)', 'Note'];
  const rows = transactions.map((t) => [
    t.date,
    t.type === 'in' ? 'Money in' : 'Money out',
    t.category,
    roundRupees(t.amount).toFixed(2),
    t.note,
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => escapeCSVCell(String(cell))).join(','))
    .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `moneywise-entries-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

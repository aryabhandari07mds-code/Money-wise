const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function parseISOParts(value: string): { year: number; month: number; day: number } | null {
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function isValidCalendarDate(value: string): boolean {
  return parseISOParts(value) !== null;
}

export function addDaysISO(baseISO: string, offsetDays: number): string {
  const parts = parseISOParts(baseISO);
  if (!parts) return baseISO;
  const utc = Date.UTC(parts.year, parts.month - 1, parts.day) + offsetDays * MS_PER_DAY;
  const d = new Date(utc);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/**
 * Signed whole-day difference: positive when toISO is after fromISO.
 * Uses UTC midnight so DST transitions never introduce off-by-one errors.
 */
export function diffDaysISO(fromISO: string, toISO: string): number {
  const a = parseISOParts(fromISO);
  const b = parseISOParts(toISO);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / MS_PER_DAY);
}

/**
 * "This week" = the last 7 days, including today and the 6 days before it.
 */
export function isWithinThisWeek(dateISO: string, todayISO: string): boolean {
  const daysAgo = diffDaysISO(dateISO, todayISO);
  return daysAgo >= 0 && daysAgo <= 6;
}

export function isWithinCurrentMonth(dateISO: string, todayISO: string): boolean {
  const d = parseISOParts(dateISO);
  const t = parseISOParts(todayISO);
  if (!d || !t) return false;
  return d.year === t.year && d.month === t.month;
}

export function getMonthStartISO(todayISO: string): string {
  const t = parseISOParts(todayISO);
  if (!t) return todayISO;
  return `${t.year}-${pad2(t.month)}-01`;
}

export function getDaysLeftInMonth(todayISO: string): number {
  const t = parseISOParts(todayISO);
  if (!t) return 1;
  const lastDay = new Date(Date.UTC(t.year, t.month, 0)).getUTCDate();
  return Math.max(1, lastDay - t.day + 1);
}

export function getMonthLabel(todayISO: string): string {
  const t = parseISOParts(todayISO);
  if (!t) return '';
  return `${SHORT_MONTHS[t.month - 1]} ${t.year}`;
}

export function formatDisplayDate(dateISO: string): string {
  const p = parseISOParts(dateISO);
  if (!p) return dateISO;
  return `${p.day} ${SHORT_MONTHS[p.month - 1]} ${p.year}`;
}

export function formatShortDate(dateISO: string): string {
  const p = parseISOParts(dateISO);
  if (!p) return dateISO;
  return `${p.day} ${SHORT_MONTHS[p.month - 1]}`;
}

export function getWeekdayShort(dateISO: string): string {
  const p = parseISOParts(dateISO);
  if (!p) return '';
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  return SHORT_WEEKDAYS[d.getUTCDay()];
}

export function formatRelativeDate(dateISO: string, todayISO: string): string {
  const diff = diffDaysISO(dateISO, todayISO);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return formatDisplayDate(dateISO);
}

export function validateTransactionDate(raw: string, todayISO: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'Choose a date for this entry.';
  }
  const parts = parseISOParts(trimmed);
  if (!parts) {
    return 'Enter a valid calendar date (for example, 14 Dec 2026).';
  }
  if (parts.year < 2000) {
    return 'Date must be in the year 2000 or later.';
  }
  if (diffDaysISO(todayISO, trimmed) > 0) {
    return `Date cannot be in the future (after ${formatDisplayDate(todayISO)}).`;
  }
  return null;
}

export function validateGoalDate(raw: string, todayISO: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'Choose a target date.';
  }
  const parts = parseISOParts(trimmed);
  if (!parts) {
    return 'Enter a valid calendar date.';
  }
  if (parts.year > 2100) {
    return 'Choose a target date in 2100 or earlier.';
  }
  if (diffDaysISO(todayISO, trimmed) < 0) {
    return 'Target date cannot be in the past.';
  }
  return null;
}

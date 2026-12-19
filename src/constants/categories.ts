import type { TransactionType } from '../types/finance';

export const EXPENSE_CATEGORIES = [
  'Food and snacks',
  'Travel',
  'Books',
  'Entertainment',
  'Stationery',
  'Clothes',
  'Gifts & sharing',
  'Other expense',
] as const;

export const INCOME_CATEGORIES = [
  'Pocket money',
  'Gift',
  'Chores & odd jobs',
  'Prize & scholarship',
  'Other income',
] as const;

export const ALL_CATEGORIES: readonly string[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
];

const EXPENSE_COLOR_MAP: Record<string, string> = {
  'Food and snacks': '#22d3ee',
  Books: '#38bdf8',
  Travel: '#fbbf24',
  Entertainment: '#fb7185',
  Stationery: '#94a3b8',
  Clothes: '#34d399',
  'Gifts & sharing': '#f59e0b',
  'Other expense': '#64748b',
};

const FALLBACK_COLORS = ['#22d3ee', '#38bdf8', '#fbbf24', '#fb7185', '#34d399', '#94a3b8'];

const PLURAL_CATEGORIES = new Set<string>(['Food and snacks', 'Books', 'Clothes']);

export function getCategoriesForType(type: TransactionType): readonly string[] {
  return type === 'in' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function getDefaultCategory(type: TransactionType): string {
  return type === 'in' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0];
}

export function getCategoryColor(category: string, index = 0): string {
  return EXPENSE_COLOR_MAP[category] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

export function getCategoryVerb(category: string): 'is' | 'are' {
  return PLURAL_CATEGORIES.has(category) ? 'are' : 'is';
}

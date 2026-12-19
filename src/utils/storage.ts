import { createSampleData } from '../data/sampleData';
import type { MonthlyBudget, SavingsGoal, Transaction } from '../types/finance';
import { getTodayISO, isValidCalendarDate } from './date';
import { roundRupees } from './format';

const V2_KEY = 'moneywise_v2_state';
const V1_KEYS = {
  initialized: 'moneywise_v1_initialized',
  transactions: 'moneywise_v1_transactions',
  goal: 'moneywise_v1_goal',
  budget: 'moneywise_v1_budget',
  sampleBanner: 'moneywise_v1_sample_banner',
} as const;

const IDB_NAME = 'moneywise_storage_db';
const IDB_STORE = 'state';
const IDB_RECORD_KEY = 'primary';

export interface StoredState {
  userName: string;
  transactions: Transaction[];
  goal: SavingsGoal | null;
  budget: MonthlyBudget;
  showSampleBanner: boolean;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function sanitizeUserName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 40);
}

export function sanitizeTransactions(raw: unknown): Transaction[] {
  if (!Array.isArray(raw)) return [];
  const valid: Transaction[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
    const date = typeof obj.date === 'string' && isValidCalendarDate(obj.date) ? obj.date : null;
    const type = obj.type === 'in' || obj.type === 'out' ? obj.type : null;
    const category =
      typeof obj.category === 'string' && obj.category.trim() ? obj.category.trim() : null;
    const amount =
      typeof obj.amount === 'number' && Number.isFinite(obj.amount) && obj.amount > 0
        ? roundRupees(obj.amount)
        : null;
    const note = typeof obj.note === 'string' ? obj.note.slice(0, 140) : '';
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now();

    if (id && date && type && category && amount !== null) {
      valid.push({ id, date, type, category, amount, note, createdAt });
    }
  }
  return valid;
}

export function sanitizeGoal(raw: unknown): SavingsGoal | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 80) : null;
  const targetAmount =
    typeof obj.targetAmount === 'number' &&
    Number.isFinite(obj.targetAmount) &&
    obj.targetAmount > 0
      ? roundRupees(obj.targetAmount)
      : null;
  const targetDate =
    typeof obj.targetDate === 'string' && isValidCalendarDate(obj.targetDate)
      ? obj.targetDate
      : null;

  if (!name || targetAmount === null || !targetDate) return null;
  return { name, targetAmount, targetDate };
}

export function sanitizeBudget(raw: unknown): MonthlyBudget {
  if (!raw || typeof raw !== 'object') return { limit: 0 };
  const obj = raw as Record<string, unknown>;
  if (typeof obj.limit === 'number' && Number.isFinite(obj.limit) && obj.limit > 0) {
    return { limit: roundRupees(obj.limit) };
  }
  return { limit: 0 };
}

export function parseStoredPayload(raw: unknown): StoredState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const transactions = sanitizeTransactions(obj.transactions);
  const goal = sanitizeGoal(obj.goal);
  const budget = sanitizeBudget(obj.budget);
  const userName = sanitizeUserName(obj.userName);
  const showSampleBanner = Boolean(obj.showSampleBanner) && transactions.length > 0;
  return { userName, transactions, goal, budget, showSampleBanner };
}

function mirrorToIndexedDB(state: StoredState): void {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(state, IDB_RECORD_KEY);
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
      } catch {
        db.close();
      }
    };
  } catch {
    // Ignore IndexedDB unavailability.
  }
}

export async function loadFromIndexedDBBackup(): Promise<StoredState | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return null;
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
          getReq.onsuccess = () => {
            const parsed = parseStoredPayload(getReq.result);
            db.close();
            resolve(parsed);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function hasPersistedLocalState(): boolean {
  if (safeGet(V2_KEY) !== null) return true;
  if (safeGet(V1_KEYS.initialized) === 'true') return true;
  return false;
}

export function loadInitialState(): { state: StoredState; fromStorage: boolean } {
  // 1. Primary atomic v2 state
  const rawV2 = safeGet(V2_KEY);
  if (rawV2) {
    try {
      const parsed = parseStoredPayload(JSON.parse(rawV2));
      if (parsed) {
        return { state: parsed, fromStorage: true };
      }
    } catch {
      // Fall through to v1 check
    }
  }

  // 2. Migrate v1 keys if present
  if (safeGet(V1_KEYS.initialized) === 'true') {
    let transactions: Transaction[] = [];
    let goal: SavingsGoal | null = null;
    let budget: MonthlyBudget = { limit: 0 };

    try {
      const rawTx = safeGet(V1_KEYS.transactions);
      if (rawTx) transactions = sanitizeTransactions(JSON.parse(rawTx));
    } catch {
      transactions = [];
    }
    try {
      const rawGoal = safeGet(V1_KEYS.goal);
      if (rawGoal) goal = sanitizeGoal(JSON.parse(rawGoal));
    } catch {
      goal = null;
    }
    try {
      const rawBudget = safeGet(V1_KEYS.budget);
      if (rawBudget) budget = sanitizeBudget(JSON.parse(rawBudget));
    } catch {
      budget = { limit: 0 };
    }

    const showSampleBanner = safeGet(V1_KEYS.sampleBanner) === 'true' && transactions.length > 0;
    const migrated: StoredState = {
      userName: showSampleBanner ? 'Kabir' : '',
      transactions,
      goal,
      budget,
      showSampleBanner,
    };
    saveState(migrated);
    return { state: migrated, fromStorage: true };
  }

  // 3. First-time visitor: seed fictional sample data for Kabir
  const sample = createSampleData(getTodayISO());
  const initial: StoredState = {
    userName: 'Kabir',
    ...sample,
    showSampleBanner: true,
  };
  saveState(initial);
  return { state: initial, fromStorage: false };
}

export function saveState(state: StoredState): void {
  const payload: StoredState = {
    userName: sanitizeUserName(state.userName),
    transactions: state.transactions,
    goal: state.goal,
    budget: state.budget,
    showSampleBanner: state.showSampleBanner,
  };

  safeSet(V2_KEY, JSON.stringify(payload));
  // Keep v1 keys synchronized as an extra safeguard
  safeSet(V1_KEYS.initialized, 'true');
  safeSet(V1_KEYS.transactions, JSON.stringify(payload.transactions));
  safeSet(V1_KEYS.goal, JSON.stringify(payload.goal));
  safeSet(V1_KEYS.budget, JSON.stringify(payload.budget));
  safeSet(V1_KEYS.sampleBanner, payload.showSampleBanner ? 'true' : 'false');

  mirrorToIndexedDB(payload);
}

export function exportStateBackupJSON(state: StoredState): void {
  const payload = {
    app: 'MoneyWise',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      userName: sanitizeUserName(state.userName),
      transactions: state.transactions,
      goal: state.goal,
      budget: state.budget,
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `moneywise-backup-${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseBackupJSON(rawText: string): StoredState | null {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const candidate = parsed && typeof parsed.data === 'object' && parsed.data !== null ? parsed.data : parsed;
    const result = parseStoredPayload(candidate);
    if (!result) return null;
    return { ...result, showSampleBanner: false };
  } catch {
    return null;
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

import type { MonthlyBudget, SavingsGoal, Transaction } from '../types/finance';
import { addDaysISO, getTodayISO } from '../utils/date';

/**
 * Generates Kabir's fictional sample dataset anchored relative to today's date:
 * - Total received: ₹2,000 (3 entries)
 * - Total spent: ₹1,100 (9 entries) -> Current balance: ₹900
 * - Food and snacks: ₹495 (45% of spending)
 * - Goal: Headphones, ₹2,000 in 20 days -> ₹1,100 left -> Save ₹55 a day
 * - No-spend streak: 2 completed days (today has ₹0 spent so far), best 3 days
 */
export function createSampleData(todayISO: string = getTodayISO()): {
  transactions: Transaction[];
  goal: SavingsGoal;
  budget: MonthlyBudget;
} {
  const baseTime = Date.now() - 20 * 86_400_000;
  let seq = 1;
  const make = (
    daysAgo: number,
    type: 'in' | 'out',
    category: string,
    amount: number,
    note: string,
  ): Transaction => {
    const id = `sample-${seq}`;
    const createdAt = baseTime + seq * 60_000;
    seq += 1;
    return {
      id,
      date: addDaysISO(todayISO, -daysAgo),
      type,
      category,
      amount,
      note,
      createdAt,
    };
  };

  const transactions: Transaction[] = [
    make(18, 'in', 'Pocket money', 1000, 'Monthly pocket money'),
    make(16, 'out', 'Books', 220, 'Maths practice workbook'),
    make(15, 'out', 'Food and snacks', 100, 'Fruit chaat after tuition'),
    make(11, 'out', 'Travel', 110, 'Metro card top-up'),
    make(10, 'in', 'Chores & odd jobs', 400, 'Organized books and study shelf'),
    make(9, 'out', 'Food and snacks', 115, 'Bakery puff and lemon soda'),
    make(8, 'out', 'Entertainment', 120, 'Weekend cricket turf share'),
    make(6, 'out', 'Stationery', 75, 'Gel pens and graph pad'),
    make(5, 'out', 'Food and snacks', 120, 'Canteen lunch and juice'),
    make(4, 'in', 'Pocket money', 600, 'Weekly allowance from Dad'),
    make(4, 'out', 'Travel', 80, 'Bus pass and auto fare'),
    make(3, 'out', 'Food and snacks', 160, 'Evening snacks with friends'),
  ];

  const goal: SavingsGoal = {
    name: 'Headphones',
    targetAmount: 2000,
    targetDate: addDaysISO(todayISO, 20),
  };

  const budget: MonthlyBudget = {
    limit: 1500,
  };

  return { transactions, goal, budget };
}

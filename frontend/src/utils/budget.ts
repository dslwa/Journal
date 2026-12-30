import type { Budget, BudgetEntry, BudgetMonth, BudgetSection, MonthAmount, SavingsPot } from '@/types/budget';

export const SECTIONS: { id: BudgetSection; label: string }[] = [
  { id: 'INCOME', label: 'Income' },
  { id: 'BUSINESS', label: 'Business expenses' },
  { id: 'PERSONAL', label: 'Personal expenses' },
  { id: 'SAVING', label: 'Savings and investments' },
];

const cents = (amount: number) => Math.round(amount * 100) / 100;
const sum = (amounts: number[]) => cents(amounts.reduce((total, amount) => total + amount, 0));

export function formatPln(amount: number): string {
  // "always": Polish otherwise leaves out the space in 1 234
  return cents(amount).toLocaleString('pl-PL', { style: 'currency', currency: 'PLN', useGrouping: 'always' }).replace('-', '\u2212');
}

/** Reads "1 234,56" and "1234.56". Null when it is not an amount with at most 2 decimals. */
export function parseAmount(text: string): number | null {
  const plain = text.replace(/\s|zł/g, '').replace('\u2212', '-').replace(',', '.');
  return /^-?\d{1,12}(\.\d{0,2})?$/.test(plain) ? Number(plain) : null;
}

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function monthsOfYear(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

export function monthLabel(month: string, style: 'long' | 'short' = 'long'): string {
  return new Date(`${month}-01T00:00`).toLocaleDateString('en-US', { month: style, year: 'numeric' });
}

export interface Summary {
  income: number;
  business: number;
  personal: number;
  saved: number;
  /** Neither spent nor set aside */
  left: number;
  /** Share of income set aside, in percent; null without income */
  savingsRate: number | null;
}

export function summarize(entries: BudgetEntry[]): Summary {
  const total = (section: BudgetSection) => sum(entries.filter(e => e.section === section).map(e => e.amount));
  const income = total('INCOME'), business = total('BUSINESS'), personal = total('PERSONAL'), saved = total('SAVING');
  return {
    income, business, personal, saved,
    left: cents(income - business - personal - saved),
    savingsRate: income > 0 ? (saved / income) * 100 : null,
  };
}

/** The goal set for this month or the last one before it. */
export function goalFor(goals: MonthAmount[], month: string): number {
  return goals.reduce<MonthAmount | null>(
    (last, goal) => (goal.month <= month && (!last || goal.month > last.month) ? goal : last), null,
  )?.amount ?? 0;
}

export interface YearRow extends Summary { month: string; goal: number; filled: boolean }

export function yearRows(budget: Budget, year: number): YearRow[] {
  const byMonth = new Map(budget.months.map(m => [m.month, m.entries]));
  return monthsOfYear(year).map(month => {
    const entries = byMonth.get(month) ?? [];
    return { month, goal: goalFor(budget.goals, month), filled: entries.length > 0, ...summarize(entries) };
  });
}

/** Months without entries do not count towards the goal. */
export function yearTotal(rows: YearRow[]): Summary & { goal: number; months: number } {
  const filled = rows.filter(r => r.filled);
  const add = (key: 'income' | 'business' | 'personal' | 'saved' | 'left' | 'goal') => sum(filled.map(r => r[key]));
  const income = add('income'), saved = add('saved');
  return {
    income, saved, business: add('business'), personal: add('personal'), left: add('left'), goal: add('goal'),
    savingsRate: income > 0 ? (saved / income) * 100 : null, months: filled.length,
  };
}

export const nameKey = (name: string) => name.trim().toLowerCase();

/** Spending by name, largest first. */
export function spendingByName(months: BudgetMonth[]): { name: string; section: BudgetSection; total: number }[] {
  const rows = new Map<string, { name: string; section: BudgetSection; total: number }>();
  for (const { entries } of months) {
    for (const { section, name, amount } of entries) {
      if (section !== 'BUSINESS' && section !== 'PERSONAL') continue;
      const key = `${section}:${nameKey(name)}`;
      const row = rows.get(key);
      if (row) { row.total = cents(row.total + amount); row.name = name; }
      else rows.set(key, { name, section, total: amount });
    }
  }
  return [...rows.values()].filter(r => r.total !== 0).sort((a, b) => b.total - a.total);
}

// --- Savings ---

/** Average deposit is taken over at most this many of the latest months. */
const PACE_MONTHS = 6;

export interface PotSummary {
  /** Null when only entries exist and no details were saved */
  id: string | null;
  name: string;
  opening: number;
  target: number | null;
  values: MonthAmount[];
  /** Opening amount and all deposits */
  putIn: number;
  /** Last known value plus deposits made since */
  value: number;
  valuedIn: string | null;
  /** Result up to the month of the last known value; null when there is none */
  gain: number | null;
  /** Months until the target at the recent pace; null when reached, not set, or nothing is being added */
  monthsLeft: number | null;
}

interface PotHistory extends SavingsPot { deposits: MonthAmount[] }

function potHistories(budget: Budget): PotHistory[] {
  const pots = new Map<string, PotHistory>(budget.pots.map(p => [nameKey(p.name), { ...p, deposits: [] }]));
  for (const { month, entries } of budget.months) {
    for (const entry of entries) {
      if (entry.section !== 'SAVING') continue;
      const key = nameKey(entry.name);
      let pot = pots.get(key);
      if (!pot) pots.set(key, pot = { id: '', name: entry.name, opening: 0, target: null, values: [], deposits: [] });
      pot.deposits.push({ month, amount: entry.amount });
    }
  }
  return [...pots.values()];
}

const deposited = (pot: PotHistory, until: string, after = '') =>
  sum(pot.deposits.filter(d => d.month <= until && d.month > after).map(d => d.amount));

function stateAt(pot: PotHistory, month: string): { putIn: number; value: number; known: MonthAmount | undefined } {
  const known = pot.values.filter(v => v.month <= month).at(-1);
  const putIn = cents(pot.opening + deposited(pot, month));
  return { putIn, known, value: known ? cents(known.amount + deposited(pot, month, known.month)) : putIn };
}

/** Months from the first to the last with any data. */
function trackedMonths(budget: Budget): string[] {
  const all = [...budget.months.filter(m => m.entries.length).map(m => m.month), ...budget.pots.flatMap(p => p.values.map(v => v.month))].sort();
  const months: string[] = [];
  for (let m = all[0]; m && m <= all[all.length - 1]; m = addMonths(m, 1)) months.push(m);
  return months;
}

export function potSummaries(budget: Budget): PotSummary[] {
  const months = trackedMonths(budget);
  const last = months.at(-1) ?? '9999-12';
  const recent = months.slice(-PACE_MONTHS);

  return potHistories(budget).map((pot): PotSummary => {
    const { putIn, value, known } = stateAt(pot, last);
    const pace = recent.length ? deposited(pot, last, addMonths(recent[0], -1)) / recent.length : 0;
    const missing = (pot.target ?? 0) - value;
    return {
      id: pot.id || null, name: pot.name, opening: pot.opening, target: pot.target, values: pot.values, putIn, value,
      valuedIn: known?.month ?? null,
      gain: known ? cents(known.amount - pot.opening - deposited(pot, known.month)) : null,
      monthsLeft: missing > 0 && pace > 0 ? Math.ceil(missing / pace) : null,
    };
  }).sort((a, b) => b.value - a.value);
}

/** All pots together, month by month. */
export function savingsHistory(budget: Budget): { month: string; putIn: number; value: number }[] {
  const pots = potHistories(budget);
  return trackedMonths(budget).map(month => {
    const states = pots.map(pot => stateAt(pot, month));
    return { month, putIn: sum(states.map(s => s.putIn)), value: sum(states.map(s => s.value)) };
  });
}

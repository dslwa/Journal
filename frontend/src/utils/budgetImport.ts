import type { BudgetEntry, BudgetMonth, BudgetSection, MonthAmount } from '@/types/budget';

export interface Sheet { sheet: string; data: unknown[][] }

/** One name found in the file, with the section it will be imported to. */
export interface ImportName {
  key: string;
  name: string;
  total: number;
  section: BudgetSection;
}

export interface BudgetFile { months: BudgetMonth[]; goals: MonthAmount[]; names: ImportName[]; year: number | null }

const MONTHS = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paz', 'lis', 'gru'];

const TITLES: [string, BudgetSection][] = [
  ['wplywy', 'INCOME'], ['wydatki biznesowe', 'BUSINESS'], ['wydatki osobiste', 'PERSONAL'], ['oszczednosci', 'SAVING'],
];

const INVESTMENTS = /\b(xtb|bybit|binance|ike|ikze|etf|obligacje|lokata|oszczednosci|inwestycje|akcje|krypto)\b/;

/** Lower case without Polish letters, punctuation and "i", so "Rodzina/Znajomi" equals "Rodzina i znajomi". */
function plain(value: unknown): string {
  return String(value ?? '')
    .toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/).filter(word => word && word !== 'i').join(' ');
}

const toAmount = (cell: unknown) => (typeof cell === 'number' && Number.isFinite(cell) ? Math.round(cell * 100) / 100 : 0);

function readMonth(data: unknown[][]): BudgetEntry[] {
  const top = data.findIndex(row => row.some(cell => plain(cell) === 'wplywy'));
  if (top < 0) return [];
  const entries: BudgetEntry[] = [];
  data[top].forEach((cell, column) => {
    const section = TITLES.find(([title]) => plain(cell).startsWith(title))?.[1];
    if (!section) return;
    for (const row of data.slice(top + 1)) {
      const name = String(row[column] ?? '').trim();
      if (plain(name) === 'lacznie') break;
      if (name && plain(name) !== 'nazwa') entries.push({ section, name: name.slice(0, 80), amount: toAmount(row[column + 1]) });
    }
  });
  return entries;
}

/** Goals from the summary sheet; months that repeat the previous goal are left out. */
function readGoals(sheets: Sheet[], year: number): MonthAmount[] {
  const data = sheets.find(s => plain(s.sheet) === 'total')?.data ?? [];
  const top = data.findIndex(row => row.some(cell => plain(cell).startsWith('cel')));
  if (top < 0) return [];
  const column = data[top].findIndex(cell => plain(cell).startsWith('cel'));
  const goals: MonthAmount[] = [];
  for (const row of data.slice(top + 1)) {
    const month = MONTHS.indexOf(plain(row[0]).slice(0, 3));
    const amount = toAmount(row[column]);
    if (month >= 0 && amount >= 0 && amount !== (goals.at(-1)?.amount ?? 0)) goals.push({ month: monthOf(year, month), amount });
  }
  return goals;
}

const monthOf = (year: number, index: number) => `${year}-${String(index + 1).padStart(2, '0')}`;

/** Income keeps its own names: "Rodzina" can both give and cost money. */
const keyOf = (entry: BudgetEntry) => `${entry.section === 'INCOME' ? 'in' : 'out'}:${plain(entry.name)}`;

/**
 * Reads a yearly budget workbook with one sheet per month ("Sty", "Lut", ...).
 * Spending names get one section for the whole year: the one they are in most often, or
 * savings for known brokers. That also repairs a month with its columns swapped.
 */
export function readBudget(sheets: Sheet[], year: number): BudgetFile {
  const months = sheets
    .map(({ sheet, data }) => ({ index: MONTHS.indexOf(plain(sheet).slice(0, 3)), data }))
    .filter(({ index }) => index >= 0)
    .map(({ index, data }) => ({ month: monthOf(year, index), entries: readMonth(data) }))
    .filter(({ entries }) => entries.length > 0)
    .sort((a, b) => a.month.localeCompare(b.month));
  if (!months.length) throw new Error('No monthly budget found. Expected sheets named Sty, Lut, Mar and so on, with a WPŁYWY table.');

  const found = new Map<string, { name: string; total: number; sections: BudgetSection[] }>();
  for (const entry of months.flatMap(m => m.entries)) {
    const row = found.get(keyOf(entry)) ?? { name: '', total: 0, sections: [] };
    row.name = entry.name; // the latest spelling wins
    row.total = Math.round((row.total + entry.amount) * 100) / 100;
    row.sections.push(entry.section);
    found.set(keyOf(entry), row);
  }

  const names = Array.from(found, ([key, { name, total, sections }]): ImportName => {
    const count = (section: BudgetSection) => sections.filter(s => s === section).length;
    const order: BudgetSection[] = ['PERSONAL', 'SAVING', 'BUSINESS']; // the first wins a tie
    const usual = order.reduce((best, section) => (count(section) > count(best) ? section : best));
    const section = key.startsWith('in:') ? 'INCOME' : INVESTMENTS.test(plain(name)) ? 'SAVING' : usual;
    return { key, name, total, section };
  });
  const title = sheets.flatMap(s => s.data.slice(0, 3).flat()).map(cell => /\b(20\d\d)\b/.exec(String(cell ?? ''))?.[1]).find(Boolean);
  return { months, goals: readGoals(sheets, year), names, year: title ? Number(title) : null };
}

/** Entries with the chosen sections, one per name and month. */
export function applyNames(months: BudgetMonth[], names: ImportName[]): BudgetMonth[] {
  const byKey = new Map(names.map(n => [n.key, n]));
  return months.map(({ month, entries }) => {
    const merged = new Map<string, BudgetEntry>();
    for (const entry of entries) {
      const { key, name, section } = byKey.get(keyOf(entry))!;
      const same = merged.get(key);
      if (same) same.amount = Math.round((same.amount + entry.amount) * 100) / 100;
      else merged.set(key, { section, name, amount: entry.amount });
    }
    return { month, entries: [...merged.values()] };
  });
}

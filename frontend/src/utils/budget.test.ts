import readExcelFile from 'read-excel-file/node';
import writeExcelFile from 'write-excel-file/node';
import { describe, expect, it } from 'vitest';
import type { Budget, BudgetEntry, BudgetSection } from '@/types/budget';
import { addMonths, formatPln, goalFor, parseAmount, potSummaries, savingsHistory, summarize, yearRows, yearTotal } from './budget';
import { budgetSheets } from './budgetExport';
import { applyNames, readBudget, type Sheet } from './budgetImport';

const entry = (section: BudgetSection, name: string, amount: number): BudgetEntry => ({ section, name, amount });

const BUDGET: Budget = {
  months: [
    { month: '2026-01', entries: [entry('INCOME', 'Praca', 5000.1), entry('PERSONAL', 'Jedzenie', 700.2), entry('SAVING', 'XTB', 1000)] },
    { month: '2026-02', entries: [entry('INCOME', 'Praca', 5000), entry('BUSINESS', 'Prop firm', 400), entry('SAVING', 'xtb', 500), entry('SAVING', 'Poduszka', 300)] },
    { month: '2026-03', entries: [entry('INCOME', 'Praca', 5000), entry('SAVING', 'XTB', 200)] },
  ],
  goals: [{ month: '2026-01', amount: 1000 }, { month: '2026-03', amount: 1500 }],
  pots: [{ id: 'p', name: 'XTB', opening: 100, target: 5000, values: [{ month: '2026-02', amount: 1800 }] }],
};

describe('amounts and months', () => {
  it('reads Polish and plain amounts', () => {
    expect(['1 234,56', '1234.5', '-20', '1\u00a0000 zł'].map(parseAmount)).toEqual([1234.56, 1234.5, -20, 1000]);
    expect(['', 'abc', '1,234', '1.2.3'].map(parseAmount)).toEqual([null, null, null, null]);
    expect(parseAmount(formatPln(-1234.5))).toBe(-1234.5);
  });
  it('crosses years', () => expect([addMonths('2026-01', -1), addMonths('2026-12', 1), addMonths('2026-05', -12)]).toEqual(['2025-12', '2027-01', '2025-05']));
});

describe('summaries', () => {
  it('adds up without rounding errors', () => {
    expect(summarize(BUDGET.months[0].entries)).toMatchObject({ income: 5000.1, personal: 700.2, saved: 1000, left: 3299.9 });
  });
  it('keeps a goal until the next one and skips empty months in the year', () => {
    expect(['2025-12', '2026-02', '2027-01'].map(m => goalFor(BUDGET.goals, m))).toEqual([0, 1000, 1500]);
    expect(yearTotal(yearRows(BUDGET, 2026))).toMatchObject({ months: 3, goal: 3500, saved: 2000 });
  });
});

describe('savings', () => {
  it('adds later deposits to the last value and matches names in any case', () => {
    const [xtb, cushion] = potSummaries(BUDGET);
    expect(xtb).toMatchObject({ name: 'XTB', putIn: 1800, value: 2000, gain: 200, valuedIn: '2026-02', monthsLeft: 6 }); // 3000 / (1700 / 3)
    expect(cushion).toMatchObject({ name: 'Poduszka', putIn: 300, value: 300, gain: null, monthsLeft: null });
  });
  it('builds the history', () => {
    expect(savingsHistory(BUDGET)).toEqual([
      { month: '2026-01', putIn: 1100, value: 1100 }, { month: '2026-02', putIn: 1900, value: 2100 }, { month: '2026-03', putIn: 2100, value: 2300 },
    ]);
  });
});

/** Layout of the original sheet: spending tables without savings, "Zdrowie" left at zero. */
const month = (income: [string, number][], business: [string, number][], personal: [string, number][]) => [
  [null, null, 'ARKUSZ FINANSÓW '], [], [],
  [null, 'WPŁYWY', null, null, 'WYDATKI BIZNESOWE', null, null, 'WYDATKI OSOBISTE', null, null, 'PODSUMOWANIE'],
  [null, 'Nazwa', 'Kwota', null, 'Nazwa', 'Kwota', null, 'Nazwa', 'Kwota', null, 'Cel Finansowy ', 2000],
  ...[0, 1, 2].map(i => [null, ...(income[i] ?? [null, null]), null, ...(business[i] ?? [null, null]), null, ...(personal[i] ?? [null, null]), null, i === 1 ? 'Wpływy' : null, null]),
  [null, 'Łącznie', 1, null, 'Łącznie', 1, null, 'Łącznie', 1],
];
const ORIGINAL: Sheet[] = [
  { sheet: 'Total', data: [[], ['Miesiąc', 'Cel Finansowy', 'Wpływy'], ['Styczeń', 2000, 1], ['Luty', 2000, 1], ['Marzec', 2500, 1], ['Wyniki (Rok)', 6500, 3]] },
  { sheet: 'Sty', data: month([['Praca', 10]], [['XTB', 5]], [['Jedzenie', 1], ['Rodzina Znajomi', 2], ['Zdrowie', 0]]) },
  { sheet: 'Lut', data: month([['Praca', 10], ['Rodzina/Znajomi', 3]], [['Kurs', 7]], [['Jedzenie', 1]]) },
  // Columns swapped by mistake
  { sheet: 'Paź', data: month([['Praca', 10]], [['Jedzenie', 4], ['Rodzina i znajomi', 6]], [['XTB', 8]]) },
];

describe('import', () => {
  it('reads months and goals, and repairs swapped columns', () => {
    const file = readBudget(ORIGINAL, 2026);
    expect(file.goals).toEqual([{ month: '2026-01', amount: 2000 }, { month: '2026-03', amount: 2500 }]);
    const months = applyNames(file.months, file.names);
    expect(months.map(m => m.month)).toEqual(['2026-01', '2026-02', '2026-10']);
    expect(months[0].entries).toContainEqual(entry('PERSONAL', 'Zdrowie', 0));
    expect(months[1].entries).toEqual([entry('INCOME', 'Praca', 10), entry('INCOME', 'Rodzina/Znajomi', 3), entry('BUSINESS', 'Kurs', 7), entry('PERSONAL', 'Jedzenie', 1)]);
    expect(months[2].entries).toEqual([entry('INCOME', 'Praca', 10), entry('PERSONAL', 'Jedzenie', 4), entry('PERSONAL', 'Rodzina i znajomi', 6), entry('SAVING', 'XTB', 8)]);
  });
  it('rejects other workbooks', () => expect(() => readBudget([{ sheet: 'Sheet1', data: [['a']] }], 2026)).toThrow('No monthly budget'));
});

describe('export', () => {
  it('can be imported again without changes', async () => {
    const file = await writeExcelFile(budgetSheets(BUDGET, 2026)).toBuffer();
    const sheets = await readExcelFile(file) as Sheet[];
    expect(sheets.map(s => s.sheet)).toEqual(['Total', 'Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru', 'Oszczędności']);
    const read = readBudget(sheets, 2026);
    expect(read.year).toBe(2026);
    expect(read.goals).toEqual(BUDGET.goals);
    expect(applyNames(read.months, read.names).map(m => summarize(m.entries))).toEqual(BUDGET.months.map(m => summarize(m.entries)));
  });
});

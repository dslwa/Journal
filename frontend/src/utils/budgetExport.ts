import type { Budget, BudgetSection } from '@/types/budget';
import { monthsOfYear, potSummaries, savingsHistory, summarize, yearRows, yearTotal } from './budget';

/** Cell of write-excel-file */
type Cell = Record<string, unknown> | null;

export interface ExportSheet { sheet: string; data: Cell[][]; columns: { width: number }[]; showGridLines: boolean }

const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const TABS = ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'];

/** First column of each table on a month's sheet; the amount is one column to the right. */
const TABLES: { section: BudgetSection; title: string; column: number }[] = [
  { section: 'INCOME', title: 'WPŁYWY', column: 1 },
  { section: 'BUSINESS', title: 'WYDATKI BIZNESOWE', column: 4 },
  { section: 'PERSONAL', title: 'WYDATKI OSOBISTE', column: 7 },
  { section: 'SAVING', title: 'OSZCZĘDNOŚCI I INWESTYCJE', column: 10 },
];
const SUMMARY = 13;
const FIRST_ROW = 6;
const MIN_ROWS = 24;

const PLN = '#,##0.00\\ [$zł-415]';
const BLACK = { backgroundColor: '#000000', textColor: '#FFFFFF', fontWeight: 'bold' };
const GREY = { backgroundColor: '#EFEFEF' };
const BOX = { fontWeight: 'bold', borderStyle: 'thin', borderColor: '#000000' };

const letter = (column: number) => String.fromCharCode(65 + column);
const text = (value: string, style: object = {}): Cell => ({ value, type: String, ...style });
const money = (value: number, style: object = {}): Cell => ({ value, type: Number, format: PLN, align: 'right', ...style });
/** Readers that do not calculate, such as phone previews, show `value`. */
const formula = (code: string, value: number, style: object = {}, format = PLN): Cell =>
  ({ formula: code, value, type: Number, format, align: 'right', ...style });

function grid(rows: number, columns: number): Cell[][] {
  return Array.from({ length: rows }, () => Array<Cell>(columns).fill(null));
}

function table(data: Cell[][], top: number, header: string[], rows: Cell[][]): void {
  data[top] = header.map((label, i) => text(label, { ...BLACK, align: i ? 'right' : 'left' }));
  rows.forEach((row, i) => { data[top + 1 + i] = row; });
}

/** Workbook in the layout of the original budget sheet, plus savings. Totals are live formulas. */
export function budgetSheets(budget: Budget, year: number): ExportSheet[] {
  const months = monthsOfYear(year);
  const rows = yearRows(budget, year);
  const entries = months.map(month => budget.months.find(m => m.month === month)?.entries ?? []);
  const longest = Math.max(MIN_ROWS, ...entries.flatMap(list => TABLES.map(t => list.filter(e => e.section === t.section).length)));
  const lastRow = FIRST_ROW + longest - 1;
  const totalRow = lastRow + 2;
  const cell = { goal: 5, income: 7, percent: 9, business: 11, personal: 13, saved: 15, left: 17 };
  const value = letter(SUMMARY + 1);
  const percentOf = (saved: number, goal: number) => (goal > 0 ? saved / goal : 0);

  // Total
  const total = grid(19, 8);
  total[1][0] = text(`PODSUMOWANIE FINANSÓW ${year}`, { fontSize: 14, fontWeight: 'bold', align: 'center', columnSpan: 8 });
  table(total, 3, ['Miesiąc', 'Cel odkładania', 'Wpływy', 'Wydatki Biznesowe', 'Wydatki Osobiste', 'Odłożone', '% Realizacji Celu', 'Zostaje'],
    rows.map((row, i) => {
      const from = (r: number) => `'${TABS[i]}'!${value}${r}`;
      return [
        text(MONTHS[i], GREY), money(row.goal), formula(from(cell.income), row.income, GREY),
        formula(from(cell.business), row.business, GREY), formula(from(cell.personal), row.personal, GREY),
        formula(from(cell.saved), row.saved, GREY), formula(from(cell.percent), percentOf(row.saved, row.goal), GREY, '0%'),
        formula(from(cell.left), row.left, GREY),
      ];
    }));
  const year_ = yearTotal(rows);
  const goals = rows.reduce((s, r) => s + r.goal, 0);
  const sumOf = (column: string, v: number) => formula(`SUM(${column}5:${column}16)`, v, BLACK);
  total[16] = [
    text('Wyniki (Rok)', BLACK), sumOf('B', goals), sumOf('C', year_.income), sumOf('D', year_.business), sumOf('E', year_.personal),
    sumOf('F', year_.saved), formula('IF(B17>0,F17/B17,0)', percentOf(year_.saved, goals), BLACK, '0%'), sumOf('H', year_.left),
  ];

  // One sheet per month
  const monthSheets = months.map((_, i): ExportSheet => {
    const data = grid(totalRow, SUMMARY + 2);
    const at = (row: number, column: number, c: Cell) => { data[row - 1][column] = c; };
    const summary = summarize(entries[i]);
    at(2, 1, text(`ARKUSZ FINANSÓW – ${MONTHS[i].toUpperCase()} ${year}`, { fontSize: 14, fontWeight: 'bold', align: 'center', columnSpan: SUMMARY + 1 }));
    for (const { section, title, column } of TABLES) {
      const list = entries[i].filter(e => e.section === section);
      const total = list.reduce((s, e) => s + e.amount, 0);
      at(4, column, text(title, { ...BLACK, align: 'center', columnSpan: 2 }));
      at(5, column, text('Nazwa', GREY));
      at(5, column + 1, text('Kwota', { ...GREY, align: 'right' }));
      for (let r = 0; r <= longest; r++) {
        const entry = list[r];
        at(FIRST_ROW + r, column, entry ? text(entry.name, GREY) : { ...GREY });
        at(FIRST_ROW + r, column + 1, entry ? money(entry.amount, GREY) : { ...GREY, format: PLN, type: Number });
      }
      const amounts = letter(column + 1);
      at(totalRow, column, text('Łącznie', BLACK));
      at(totalRow, column + 1, formula(`SUM(${amounts}${FIRST_ROW}:${amounts}${lastRow + 1})`, Math.round(total * 100) / 100, BLACK));
    }
    const { goal, income, percent, business, personal, saved, left } = cell;
    const sumCell = (index: number) => `${letter(TABLES[index].column + 1)}${totalRow}`;
    at(4, SUMMARY, text('PODSUMOWANIE', { ...BLACK, align: 'center', columnSpan: 2 }));
    const line = (row: number, label: string, code: string, v: number, format?: string) => {
      at(row, SUMMARY, text(label, BOX));
      at(row, SUMMARY + 1, formula(code, v, { ...BOX, backgroundColor: '#F3F3F3' }, format));
    };
    line(goal, 'Cel odkładania', `Total!B${5 + i}`, rows[i].goal);
    line(income, 'Wpływy', sumCell(0), summary.income);
    line(percent, 'Procent Realizacji Celu', `IF(${value}${goal}>0,${value}${saved}/${value}${goal},0)`, percentOf(summary.saved, rows[i].goal), '0%');
    line(business, 'Wydatki Biznesowe', sumCell(1), summary.business);
    line(personal, 'Wydatki Osobiste', sumCell(2), summary.personal);
    line(saved, 'Odłożone', sumCell(3), summary.saved);
    line(left, 'Zostaje', `${value}${income}-${value}${business}-${value}${personal}-${value}${saved}`, summary.left);
    return {
      sheet: TABS[i], data, showGridLines: false,
      columns: [3, 25, 15, 3, 25, 15, 3, 25, 15, 3, 28, 15, 4, 25, 15].map(width => ({ width })),
    };
  });

  // Savings: everything tracked so far, not only this year
  const pots = potSummaries(budget);
  const history = savingsHistory(budget);
  const historyTop = pots.length + 7;
  const savings = grid(historyTop + history.length + 1, 7);
  savings[1][0] = text('OSZCZĘDNOŚCI I INWESTYCJE', { fontSize: 14, fontWeight: 'bold', align: 'center', columnSpan: 7 });
  table(savings, 3, ['Nazwa', 'Wpłacone', 'Wartość', 'Zysk', 'Wycena z', 'Cel', '% Celu'], pots.map((pot, i) => [
    text(pot.name, GREY), money(pot.putIn, GREY), money(pot.value, GREY), pot.gain == null ? { ...GREY } : money(pot.gain, GREY),
    text(pot.valuedIn ?? '', { ...GREY, align: 'right' }), pot.target ? money(pot.target, GREY) : { ...GREY },
    pot.target ? formula(`C${5 + i}/F${5 + i}`, pot.value / pot.target, GREY, '0%') : { ...GREY },
  ]));
  if (pots.length) {
    const end = 4 + pots.length;
    const totalOf = (column: string, v: number) => formula(`SUM(${column}5:${column}${end})`, v, BLACK);
    const last = history.at(-1);
    savings[end] = [
      text('Łącznie', BLACK), totalOf('B', last?.putIn ?? pots.reduce((s, p) => s + p.putIn, 0)),
      totalOf('C', last?.value ?? pots.reduce((s, p) => s + p.value, 0)), totalOf('D', pots.reduce((s, p) => s + (p.gain ?? 0), 0)),
      { ...BLACK }, { ...BLACK }, { ...BLACK },
    ];
  }
  table(savings, historyTop, ['Miesiąc', 'Wpłacone', 'Wartość'],
    history.map(h => [text(h.month, GREY), money(h.putIn, GREY), money(h.value, GREY)]));

  return [
    { sheet: 'Total', data: total, columns: [17, 17, 17, 20, 20, 17, 20, 17].map(width => ({ width })), showGridLines: false },
    ...monthSheets,
    { sheet: 'Oszczędności', data: savings, columns: [25, 17, 17, 17, 12, 17, 10].map(width => ({ width })), showGridLines: false },
  ];
}

export const exportName = (year: number) => `Arkusz_Finansowy_${year}.xlsx`;

import type { Trade } from '@/types';
import { nowLocal } from './formatters';

export type ImportedTrade = Pick<
  Trade,
  'ticker' | 'direction' | 'entryPrice' | 'exitPrice' | 'positionSize' | 'pointValue' | 'openedAt' | 'closedAt'
  | 'stopLoss' | 'takeProfit' | 'commission' | 'swap' | 'tags' | 'notes'
> & { externalId: string };

export interface ImportPreview {
  trades: ImportedTrade[];
  /** Initial deposit in the file */
  deposit: number | null;
  /** Rows that are neither trades nor balance operations, e.g. pending orders */
  ignored: number;
  /** Trades whose stop was moved past the entry, with the original one unknown */
  withoutStop: number;
  hasCommission: boolean;
}

type Row = Record<string, string>;

const REQUIRED = ['id', 'symbol', 'type', 'lots', 'lotSize', 'openTime', 'openPrice', 'closePrice', 'closeTime', 'profit'];

/** From this lot size up, a lot is a bundle of currency units rather than one contract. */
const MIN_CURRENCY_LOT = 1000;

const num = (value: string | undefined) => Number(value) || 0;

/**
 * Reads the "Trade History" export of Forex Tester Online (XLSX and CSV have the same columns).
 * `cells` is the sheet as text. Times in the file are UTC.
 * `commissionPerLot` covers opening and closing, for trades without a commission in the file.
 */
export function readForexTester(cells: string[][], utcToLocal: boolean, commissionPerLot = 0): ImportPreview {
  const start = cells.findIndex(row => REQUIRED.every(column => row.includes(column)));
  if (start < 0) throw new Error('This does not look like a trade history exported from Forex Tester Online.');

  const header = cells[start];
  const rows = cells.slice(start + 1)
    .map(row => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ''])) as Row);

  const filled = rows.filter(r => (r.type === 'BUY' || r.type === 'SELL') && (r.orderStatus || 'Filled') === 'Filled');
  const deposits = rows.filter(r => r.type === 'DEPOSIT');
  const ticks = tickSizes(filled);
  let withoutStop = 0;

  const trades = filled.map((r): ImportedTrade => {
    const side = r.type === 'BUY' ? 1 : -1;
    const entry = num(r.openPrice);
    const closed = Boolean(r.closeTime) && num(r.closePrice) > 0;
    const exit = closed ? num(r.closePrice) : null;

    // Forex goes in as units, futures as contracts
    const inUnits = num(r.lotSize) >= MIN_CURRENCY_LOT;
    const size = num(r.lots) * (inUnits ? num(r.lotSize) : 1);
    const pointValue = resultPointValue(r, exit, side, size) ?? (inUnits ? 1 : num(r.lotSize) || 1);

    const notes = htmlToText(r.comment);
    const stopLoss = originalStop(r, entry, side, ticks.get(r.symbol), notes);
    if (stopLoss == null && num(r.sl) > 0) withoutStop++;

    return {
      externalId: `fto:${r.id}:${r.openTime}`,
      ticker: r.symbol,
      direction: side === 1 ? 'LONG' : 'SHORT',
      entryPrice: entry,
      exitPrice: exit,
      positionSize: size,
      pointValue,
      openedAt: readTime(r.openTime, utcToLocal),
      closedAt: closed ? readTime(r.closeTime, utcToLocal) : null,
      stopLoss,
      takeProfit: num(r.tp) || null,
      commission: closed ? fileCommission(r) || commissionPerLot * num(r.lots) : fileCommission(r),
      swap: num(r.swap),
      tags: r.tags || null,
      notes: notes || null,
    };
  });

  return {
    trades,
    deposit: deposits.length ? deposits.reduce((sum, r) => sum + num(r.profit), 0) : null,
    ignored: rows.length - filled.length - deposits.length,
    withoutStop,
    hasCommission: filled.some(r => fileCommission(r) > 0),
  };
}

/** Point value implied by the profit in the file, which already includes currency conversion. */
function resultPointValue(r: Row, exit: number | null, side: number, size: number): number | null {
  if (exit == null) return null;
  const perPoint = (exit - num(r.openPrice)) * side * size;
  const value = num(r.profit) / perPoint;
  const fromLot = (num(r.lots) * num(r.lotSize)) / size;
  if (!Number.isFinite(value) || value <= 0) return null;
  // Profit is rounded to cents, so prefer the exact lot size when both agree
  return Math.abs(fromLot * perPoint - num(r.profit)) < 0.02 ? fromLot : value;
}

/** The column is spelled this way in the file. */
const fileCommission = (r: Row) => Math.abs(num(r.commision));

function tickSizes(rows: Row[]): Map<string, number> {
  const sizes = new Map<string, number>();
  for (const r of rows) {
    const size = Math.abs((num(r.closePrice) - num(r.openPrice)) / num(r.points));
    if (r.displayUnitLabel === 'ticks' && Number.isFinite(size) && size > 0) sizes.set(r.symbol, size);
  }
  return sizes;
}

/**
 * The file only has the final stop, which may have been trailed. A note such as INITIAL_SL=46 (in ticks)
 * gives the original. Without it, a stop at or past the entry says nothing about the risk taken.
 */
function originalStop(r: Row, entry: number, side: number, tick: number | undefined, notes: string): number | null {
  const noted = /INITIAL_SL\s*[=:]\s*(\d+(?:[.,]\d+)?)/i.exec(notes);
  const distance = noted ? Number(noted[1].replace(',', '.')) : 0;
  if (distance > 0 && tick) return Number((entry - side * distance * tick).toFixed(5));
  const stop = num(r.sl);
  return stop > 0 && (entry - stop) * side > 0 ? stop : null;
}

function readTime(value: string, utcToLocal: boolean): string {
  const iso = value.trim().replace(' ', 'T').slice(0, 19);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso)) throw new Error(`Unexpected date in the file: ${value}`);
  return utcToLocal ? nowLocal(new Date(`${iso}Z`)) + iso.slice(16) : iso;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

function htmlToText(html: string | undefined): string {
  return (html ?? '')
    .replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name])
    .split('\n').map(line => line.trim()).filter(Boolean).join('\n');
}

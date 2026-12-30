import type { Trade } from '@/types';
import { calculatePL, isClosedTrade } from './tradeCalculations';

export interface PLPoint {
  label: string;
  pl: number;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Day a trade's result counts towards, as YYYY-MM-DD. */
export function resultDay(trade: Trade): string {
  return (trade.closedAt ?? trade.openedAt).slice(0, 10);
}

/** Sums closed P&L per label. A trade may count towards several labels (tags) or none. */
function sumPL(trades: Trade[], labelsOf: (trade: Trade) => string[]): Map<string, number> {
  const sums = new Map<string, number>();
  for (const trade of trades) {
    if (!isClosedTrade(trade)) continue;
    for (const label of new Set(labelsOf(trade))) {
      sums.set(label, (sums.get(label) ?? 0) + calculatePL(trade));
    }
  }
  return sums;
}

const toPoints = (sums: Map<string, number>): PLPoint[] =>
  Array.from(sums, ([label, pl]) => ({ label, pl }));

export function plByDay(trades: Trade[]): PLPoint[] {
  return toPoints(sumPL(trades, t => [resultDay(t)])).sort((a, b) => a.label.localeCompare(b.label));
}

export function cumulativePL(days: PLPoint[]): PLPoint[] {
  let total = 0;
  return days.map(day => ({ label: day.label, pl: (total += day.pl) }));
}

export function plByTicker(trades: Trade[]): PLPoint[] {
  return toPoints(sumPL(trades, t => [t.ticker])).sort((a, b) => b.pl - a.pl);
}

export function plByTag(trades: Trade[]): PLPoint[] {
  const tags = (t: Trade) => (t.tags ?? '').split(',').map(tag => tag.trim()).filter(Boolean);
  return toPoints(sumPL(trades, tags)).sort((a, b) => b.pl - a.pl);
}

/** By opening hour, with every hour between the first and last one present. */
export function plByHour(trades: Trade[]): PLPoint[] {
  const sums = sumPL(trades, t => [t.openedAt.slice(11, 13)]);
  const hours = Array.from(sums.keys(), Number);
  if (hours.length === 0) return [];
  const first = Math.min(...hours);
  return Array.from({ length: Math.max(...hours) - first + 1 }, (_, i) => {
    const hour = String(first + i).padStart(2, '0');
    return { label: `${hour}:00`, pl: sums.get(hour) ?? 0 };
  });
}

/** By opening weekday. */
export function plByWeekday(trades: Trade[]): PLPoint[] {
  const sums = sumPL(trades, t => [WEEKDAYS[(new Date(t.openedAt).getDay() + 6) % 7]]);
  return WEEKDAYS.map(label => ({ label, pl: sums.get(label) ?? 0 }));
}

/** Strongest results from both ends, so big losers are never cut off. */
export function topAndBottom(points: PLPoint[], limit: number): PLPoint[] {
  if (points.length <= limit) return points;
  const head = Math.ceil(limit / 2);
  return [...points.slice(0, head), ...points.slice(head - limit)];
}

/** Mean result in units of initial risk, over closed trades that have a stop loss. */
export function averageR(trades: Trade[]): number | null {
  const results = trades.flatMap(t => {
    if (!isClosedTrade(t) || t.stopLoss == null) return [];
    const risk = Math.abs(t.entryPrice! - t.stopLoss) * t.positionSize! * (t.pointValue ?? 1);
    return risk > 0 ? [calculatePL(t) / risk] : [];
  });
  return results.length ? results.reduce((sum, r) => sum + r, 0) / results.length : null;
}

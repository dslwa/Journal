import type { Trade } from '@/types';
import { calculateMetrics } from './analyticsCalculations';
import { averageR } from './dashboardStats';
import { parseChecklist, splitLabels } from './labels';
import { calculatePL, isClosedTrade, realizedR } from './tradeCalculations';

export interface BreakdownRow {
  label: string;
  total: number;
  winRate: number;
  averageR: number | null;
  /** Null when the group has no losing trades */
  profitFactor: number | null;
  averagePL: number;
  pl: number;
}

interface Dimension {
  id: string;
  label: string;
  /** Groups a trade belongs to; none leaves it out. */
  groups: (trade: Trade) => string[];
  /** Fixed order of groups. Others are sorted by P&L. */
  order?: 'label' | readonly string[];
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HELD = ['Under 5m', '5–15m', '15–60m', '1–4h', '4–24h', 'Over a day'];
const HELD_LIMITS = [5, 15, 60, 240, 1440];
const CHECKLIST = ['Followed fully', 'Partly', 'Not at all'];

function heldGroup(trade: Trade): string[] {
  if (!trade.closedAt) return [];
  const minutes = (Date.parse(trade.closedAt) - Date.parse(trade.openedAt)) / 60000;
  const i = HELD_LIMITS.findIndex(limit => minutes < limit);
  return [HELD[i < 0 ? HELD.length - 1 : i]];
}

function checklistGroup(trade: Trade): string[] {
  const items = parseChecklist(trade.preTradeChecklist);
  if (!items.length) return [];
  const checked = items.filter(item => item.checked).length;
  return [CHECKLIST[checked === items.length ? 0 : checked > 0 ? 1 : 2]];
}

const optional = (value: string | number | null | undefined) => (value ? [String(value)] : []);

export const DIMENSIONS: Dimension[] = [
  { id: 'playbook', label: 'Playbook', groups: t => [t.playbookTitle ?? 'No playbook'] },
  { id: 'tag', label: 'Tag', groups: t => splitLabels(t.tags) },
  { id: 'mistake', label: 'Mistake', groups: t => splitLabels(t.mistakes) },
  { id: 'symbol', label: 'Symbol', groups: t => [t.ticker] },
  { id: 'direction', label: 'Direction', groups: t => [t.direction === 'LONG' ? 'Long' : 'Short'], order: ['Long', 'Short'] },
  { id: 'hour', label: 'Hour', groups: t => [`${t.openedAt.slice(11, 13)}:00`], order: 'label' },
  { id: 'weekday', label: 'Weekday', groups: t => [WEEKDAYS[(new Date(t.openedAt).getDay() + 6) % 7]], order: WEEKDAYS },
  { id: 'month', label: 'Month', groups: t => [(t.closedAt ?? t.openedAt).slice(0, 7)], order: 'label' },
  { id: 'held', label: 'Time held', groups: heldGroup, order: HELD },
  { id: 'emotion', label: 'Emotion', groups: t => optional(t.emotionBefore) },
  { id: 'rating', label: 'Execution', groups: t => optional(t.rating), order: 'label' },
  { id: 'checklist', label: 'Checklist', groups: checklistGroup, order: CHECKLIST },
];

export function breakdown(trades: Trade[], dimension: Dimension): BreakdownRow[] {
  const groups = new Map<string, Trade[]>();
  for (const trade of trades) {
    if (!isClosedTrade(trade)) continue;
    for (const label of dimension.groups(trade)) {
      const group = groups.get(label);
      if (group) group.push(trade);
      else groups.set(label, [trade]);
    }
  }

  const rows = Array.from(groups, ([label, group]): BreakdownRow => {
    const m = calculateMetrics(group);
    return {
      label,
      total: m.totalTrades,
      winRate: m.winRate,
      averageR: averageR(group),
      profitFactor: m.losingTrades > 0 ? m.profitFactor : null,
      averagePL: m.expectancy,
      pl: m.totalPL,
    };
  });

  const { order } = dimension;
  if (order === 'label') return rows.sort((a, b) => a.label.localeCompare(b.label));
  if (order) return rows.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  return rows.sort((a, b) => b.pl - a.pl);
}

const MIN_R = -3;
const MAX_R = 6;

/** Number of trades per result rounded to whole R, so a full stop with slippage still counts as -1R. */
export function rDistribution(trades: Trade[]): { r: number; label: string; count: number }[] {
  const counts = new Map<number, number>();
  for (const trade of trades) {
    const r = realizedR(trade);
    if (r == null) continue;
    const bucket = Math.min(MAX_R, Math.max(MIN_R, Math.round(r))) + 0; // + 0 turns -0 into 0
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }
  if (counts.size === 0) return [];
  const low = Math.min(...counts.keys());
  const high = Math.max(...counts.keys());
  return Array.from({ length: high - low + 1 }, (_, i) => {
    const r = low + i;
    return { r, label: `${r}R${r === MAX_R ? '+' : r === MIN_R ? ' or less' : ''}`, count: counts.get(r) ?? 0 };
  });
}

/** Result of the trades marked with at least one mistake, and of the rest. */
export function mistakeCost(trades: Trade[]): { count: number; pl: number; cleanPL: number } {
  let count = 0, pl = 0, cleanPL = 0;
  for (const trade of trades) {
    if (!isClosedTrade(trade)) continue;
    if (splitLabels(trade.mistakes).length) { count++; pl += calculatePL(trade); }
    else cleanPL += calculatePL(trade);
  }
  return { count, pl, cleanPL };
}

import type { Trade } from '@/types';
import { closedInOrder } from './analyticsCalculations';
import { calculatePL, isClosedTrade, realizedR } from './tradeCalculations';

/** Below this, a group of trades says little about the next one. */
export const MIN_SAMPLE = 20;

const closeTime = (t: Trade) => t.closedAt ?? t.openedAt;

// --- Confidence in the average trade ---

const MIN_R_COVERAGE = 0.9;

export interface Confidence {
  unit: 'R' | 'USD';
  count: number;
  mean: number;
  /** 95% confidence interval of the mean */
  low: number;
  high: number;
  /** Trades needed for the interval to clear zero if the average holds; null when it already does or the average is not positive. */
  needed: number | null;
}

/**
 * Uses R when nearly all trades have one. Trades without a stop are rarely a random
 * subset (often winners with a trailed stop), so leaving many out would skew the average.
 */
export function confidence(trades: Trade[]): Confidence | null {
  const closed = trades.filter(isClosedTrade);
  const rs = closed.map(realizedR).filter(r => r != null);
  const useR = rs.length >= closed.length * MIN_R_COVERAGE;
  const values = useR ? rs : closed.map(calculatePL);
  const count = values.length;
  if (count < 2) return null;

  const mean = values.reduce((s, v) => s + v, 0) / count;
  const deviation = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (count - 1));
  const t = 1.96 + 2.4 / (count - 1); // close to Student's t from about 10 trades up
  const margin = (t * deviation) / Math.sqrt(count);
  const low = mean - margin;
  return {
    unit: useR ? 'R' : 'USD', count, mean, low, high: mean + margin,
    needed: mean > 0 && low <= 0 ? Math.ceil(((1.96 * deviation) / mean) ** 2) : null,
  };
}

// --- Drawdowns ---

export interface DrawdownPoint { trade: number; date: string; percent: number }

export interface DrawdownPeriod {
  /** Day of the peak */
  from: string;
  /** Day of the new peak; null while still below it */
  to: string | null;
  depth: number;
  percent: number;
  /** Trades from the peak to recovery */
  trades: number;
  days: number;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Balance below its last peak after each trade, and every stretch below a peak, deepest first. */
export function drawdowns(trades: Trade[], initialBalance: number): { points: DrawdownPoint[]; periods: DrawdownPeriod[] } {
  const closed = closedInOrder(trades);
  const points: DrawdownPoint[] = [];
  const periods: DrawdownPeriod[] = [];
  let balance = initialBalance, peak = initialBalance;
  let peakDay = closed[0]?.openedAt.slice(0, 10) ?? '';
  let current: DrawdownPeriod | null = null;

  closed.forEach((trade, i) => {
    balance += calculatePL(trade);
    const day = closeTime(trade).slice(0, 10);
    if (current) {
      current.trades++;
      current.days = daysBetween(current.from, day);
    }
    if (balance >= peak) {
      if (current) { current.to = day; current = null; }
      peak = balance;
      peakDay = day;
    } else {
      if (!current) {
        current = { from: peakDay, to: null, depth: 0, percent: 0, trades: 1, days: daysBetween(peakDay, day) };
        periods.push(current);
      }
      if (peak - balance > current.depth) {
        current.depth = peak - balance;
        current.percent = percentOf(peak - balance, peak);
      }
    }
    points.push({ trade: i + 1, date: day, percent: -percentOf(peak - balance, peak) });
  });
  return { points, periods: periods.sort((a, b) => b.depth - a.depth) };
}

/** Losing everything is 100%, also when the balance goes below zero. */
const percentOf = (drop: number, peak: number) => (peak > 0 ? Math.min(100, (drop / peak) * 100) : 0);

// --- Simulation ---

const RUNS = 2000;
const MAX_CHECKPOINTS = 80;

export interface Outcome { drawdown: number; drawdownPercent: number; losingStreak: number; total: number }

export interface Simulation {
  runs: number;
  /** Outcome that half of the runs stayed within */
  typical: Outcome;
  /** Outcome that 1 in 20 runs was worse than, each value on its own */
  bad: Outcome;
  actual: Outcome;
  losingRuns: number;
  /** Largest drawdown of each run in percent, ascending */
  drawdownPercents: Float64Array;
  /** Balance along the way: middle 90% of runs, median and the real result */
  path: { trade: number; range: [number, number]; median: number; actual: number }[];
}

/** Small seeded generator, so the numbers do not change on every visit. */
function randomFrom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `next` gives the P&L of each trade, `onBalance` sees the balance after it. */
function play(count: number, start: number, next: (i: number) => number, onBalance: (i: number, balance: number) => void): Outcome {
  let balance = start, peak = start, drawdown = 0, drawdownPercent = 0, streak = 0, losingStreak = 0;
  for (let i = 0; i < count; i++) {
    const pl = next(i);
    balance += pl;
    if (balance > peak) peak = balance;
    else {
      drawdown = Math.max(drawdown, peak - balance);
      drawdownPercent = Math.max(drawdownPercent, percentOf(peak - balance, peak));
    }
    // A breakeven trade neither extends nor ends a streak
    if (pl < 0) losingStreak = Math.max(losingStreak, ++streak);
    else if (pl > 0) streak = 0;
    onBalance(i, balance);
  }
  return { drawdown, drawdownPercent, losingStreak, total: balance - start };
}

const quantile = (sorted: Float64Array, q: number) => sorted[Math.round((sorted.length - 1) * q)];

/** Draws as many trades as there are from the real results, with repetition, over and over. */
export function simulate(trades: Trade[], initialBalance: number): Simulation | null {
  const results = closedInOrder(trades).map(calculatePL);
  const count = results.length;
  if (count < MIN_SAMPLE) return null;

  const random = randomFrom(1);
  const step = Math.ceil(count / MAX_CHECKPOINTS);
  const checkpoints = Array.from({ length: Math.ceil(count / step) }, (_, i) => Math.min(count, (i + 1) * step));
  const balances = checkpoints.map(() => new Float64Array(RUNS));
  const outcomes = {
    drawdown: new Float64Array(RUNS), drawdownPercent: new Float64Array(RUNS),
    losingStreak: new Float64Array(RUNS), total: new Float64Array(RUNS),
  };
  const isCheckpoint = (i: number) => (i + 1) % step === 0 || i === count - 1;

  for (let run = 0; run < RUNS; run++) {
    let checkpoint = 0;
    const outcome = play(count, initialBalance, () => results[Math.floor(random() * count)], (i, balance) => {
      if (isCheckpoint(i)) balances[checkpoint++][run] = balance;
    });
    outcomes.drawdown[run] = outcome.drawdown;
    outcomes.drawdownPercent[run] = outcome.drawdownPercent;
    outcomes.losingStreak[run] = outcome.losingStreak;
    outcomes.total[run] = outcome.total;
  }

  const actualBalances: number[] = [];
  const actual = play(count, initialBalance, i => results[i], (i, balance) => { if (isCheckpoint(i)) actualBalances.push(balance); });

  Object.values(outcomes).forEach(values => values.sort());
  balances.forEach(values => values.sort());
  const at = (q: number): Outcome => ({
    drawdown: quantile(outcomes.drawdown, q),
    drawdownPercent: quantile(outcomes.drawdownPercent, q),
    losingStreak: quantile(outcomes.losingStreak, q),
    total: quantile(outcomes.total, 1 - q),
  });

  return {
    runs: RUNS, typical: at(0.5), bad: at(0.95), actual,
    losingRuns: outcomes.total.filter(total => total < 0).length / RUNS,
    drawdownPercents: outcomes.drawdownPercent,
    path: [
      { trade: 0, range: [initialBalance, initialBalance], median: initialBalance, actual: initialBalance },
      ...checkpoints.map((trade, i) => ({
        trade,
        range: [quantile(balances[i], 0.05), quantile(balances[i], 0.95)] as [number, number],
        median: quantile(balances[i], 0.5),
        actual: actualBalances[i],
      })),
    ],
  };
}

/** Share of runs whose largest drawdown reached `percent`. */
export function chanceOfDrawdown(simulation: Simulation, percent: number): number {
  return simulation.drawdownPercents.filter(d => d >= percent).length / simulation.runs;
}

// --- Behaviour ---

export const AFTER = ['After a win', 'After 1 loss', 'After 2 losses', 'After 3 or more losses'] as const;
export const NTH = ['1st trade', '2nd trade', '3rd trade', '4th and later'] as const;

/** What had just happened when each trade was opened. Only trades already closed by then count. */
export function previousResult(trades: Trade[]): Map<string, string> {
  const closed = closedInOrder(trades);
  const byOpen = [...closed].sort((a, b) => a.openedAt.localeCompare(b.openedAt));
  const labels = new Map<string, string>();
  let next = 0;
  let losses: number | null = null; // null until the first win or loss
  for (const trade of byOpen) {
    while (next < closed.length && closed[next].id !== trade.id && closeTime(closed[next]) <= trade.openedAt) {
      const pl = calculatePL(closed[next++]);
      if (pl > 0) losses = 0;
      else if (pl < 0) losses = (losses ?? 0) + 1;
    }
    if (losses != null) labels.set(trade.id, AFTER[Math.min(losses, AFTER.length - 1)]);
  }
  return labels;
}

/** Position of each trade among those opened on the same day. */
export function tradeOfDay(trades: Trade[]): Map<string, string> {
  const perDay = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const trade of [...trades].sort((a, b) => a.openedAt.localeCompare(b.openedAt))) {
    const day = trade.openedAt.slice(0, 10);
    const earlier = perDay.get(day) ?? 0;
    perDay.set(day, earlier + 1);
    labels.set(trade.id, NTH[Math.min(earlier, NTH.length - 1)]);
  }
  return labels;
}

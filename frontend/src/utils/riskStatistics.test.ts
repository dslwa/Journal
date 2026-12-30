import { describe, expect, it } from 'vitest';
import type { Trade } from '@/types';
import { chanceOfDrawdown, confidence, drawdowns, previousResult, simulate, tradeOfDay } from './riskStatistics';

const pad = (n: number) => String(n).padStart(2, '0');
/** One trade a day with the given P&L; the stop is 10 away. */
const day = (pl: number, i: number, overrides: Partial<Trade> = {}): Trade => ({
  id: String(i), ticker: 'MNQ', direction: 'LONG', entryPrice: 1000, exitPrice: 1000 + pl,
  positionSize: 1, pointValue: 1, stopLoss: 990, openedAt: `2026-01-${pad(i + 1)}T09:00:00`,
  closedAt: `2026-01-${pad(i + 1)}T10:00:00`, attachments: [], ...overrides,
});
const series = (...pls: number[]) => pls.map((pl, i) => day(pl, i));
const repeat = (n: number, ...pls: number[]) => Array.from({ length: n }, (_, i) => day(pls[i % pls.length], i % 28, { id: String(i) }));

describe('confidence', () => {
  it('gives the interval of the average R', () => {
    const c = confidence(repeat(100, 20, -10))!; // 2R and -1R in turn
    expect(c).toMatchObject({ unit: 'R', count: 100, mean: 0.5, needed: null });
    expect(c.low).toBeCloseTo(0.5 - 1.984 * 1.5076 / 10, 2);
  });
  it('estimates how many trades are missing', () => {
    const c = confidence(repeat(20, 20, -10))!;
    expect(c.low).toBeLessThan(0);
    expect(c.needed).toBeGreaterThan(30);
  });
  it('falls back to money when many trades have no R', () => {
    expect(confidence([...series(5, -5), day(10, 2, { stopLoss: null })])).toMatchObject({ unit: 'USD', count: 3 });
  });
});

describe('drawdowns', () => {
  it('finds periods, deepest first, and the one still open', () => {
    const { points, periods } = drawdowns(series(100, -50, 60, -30, -200, 10), 1000);
    expect(periods).toEqual([
      { from: '2026-01-03', to: null, depth: 230, percent: (230 / 1110) * 100, trades: 3, days: 3 },
      { from: '2026-01-01', to: '2026-01-03', depth: 50, percent: (50 / 1100) * 100, trades: 2, days: 2 },
    ]);
    expect(points.map(p => Math.round(p.percent) + 0)).toEqual([0, -5, 0, -3, -21, -20]);
  });
});

describe('simulate', () => {
  it('needs enough trades', () => expect(simulate(repeat(19, 10), 1000)).toBeNull());
  it('is exact when every trade is the same', () => {
    const s = simulate(repeat(20, -10), 1000)!;
    expect(s.typical).toEqual({ drawdown: 200, drawdownPercent: 20, losingStreak: 20, total: -200 });
    expect(s.losingRuns).toBe(1);
    expect(chanceOfDrawdown(s, 20)).toBe(1);
    expect(chanceOfDrawdown(s, 21)).toBe(0);
  });
  it('is repeatable and ends on the real result', () => {
    const trades = repeat(205, 25, -10, -10);
    const s = simulate(trades, 1000)!;
    expect(simulate(trades, 1000)).toEqual(s);
    expect(s.path.at(-1)).toMatchObject({ trade: 205, actual: 1000 + s.actual.total });
    expect(s.bad.drawdown).toBeGreaterThan(s.typical.drawdown);
    expect(s.bad.total).toBeLessThan(s.typical.total);
  });
});

describe('behaviour', () => {
  it('labels trades by the results before them', () => {
    const labels = previousResult(series(-1, -1, 0, -1, 5, 5));
    expect([...labels.values()]).toEqual(['After 1 loss', 'After 2 losses', 'After 2 losses', 'After 3 or more losses', 'After a win']);
  });
  it('ignores trades that were still open', () => {
    const open = day(-5, 0, { closedAt: '2026-01-03T10:00:00' });
    expect(previousResult([open, day(5, 1)]).size).toBe(0);
  });
  it('numbers trades within a day', () => {
    const same = [day(1, 0, { id: 'b', openedAt: '2026-01-01T11:00:00' }), day(1, 0, { id: 'a' }), day(1, 1, { id: 'c' })];
    expect(Object.fromEntries(tradeOfDay(same))).toEqual({ a: '1st trade', b: '2nd trade', c: '1st trade' });
  });
});

import { describe, expect, it } from 'vitest';
import type { Trade } from '@/types';
import { calculateMetrics, getEquityCurve } from './analyticsCalculations';
import { formatCurrency, formatDuration, formatPrice, nowLocal, toLocalInputValue } from './formatters';
import { calculateGrossPL, calculatePL, calculatePositionSize, plannedR, realizedR, suggestPointValue } from './tradeCalculations';

const trade = (overrides: Partial<Trade> = {}): Trade => ({
  id: '1', ticker: 'AAPL', direction: 'LONG', entryPrice: 100, exitPrice: 110,
  positionSize: 10, pointValue: 1, openedAt: '2026-01-05T10:00:00',
  closedAt: '2026-01-05T12:00:00', attachments: [], ...overrides,
});

describe('calculatePL', () => {
  it('handles both directions', () => {
    expect(calculatePL(trade())).toBe(100);
    expect(calculatePL(trade({ direction: 'SHORT' }))).toBe(-100);
  });
  it('applies the point value', () => {
    expect(calculatePL(trade({ entryPrice: 20000, exitPrice: 20010, positionSize: 1, pointValue: 20 }))).toBe(200);
  });
  it('is zero for an open trade', () => {
    expect(calculatePL(trade({ exitPrice: null }))).toBe(0);
  });
});

describe('costs and R', () => {
  const costly = trade({ commission: 7, swap: -3, stopLoss: 95 });
  it('subtracts commission and adds signed swap', () => {
    expect(calculateGrossPL(costly)).toBe(100);
    expect(calculatePL(costly)).toBe(90);
    expect(calculatePL({ ...costly, exitPrice: null })).toBe(0);
  });
  it('measures the net result against initial risk', () => {
    expect(realizedR(costly)).toBeCloseTo(1.8);
    expect(realizedR(trade())).toBeNull();
    expect(realizedR({ ...costly, exitPrice: null })).toBeNull();
  });
  it('plans R for both directions and rejects a target on the wrong side', () => {
    expect(plannedR({ entryPrice: 100, stopLoss: 95, takeProfit: 110 })).toBe(2);
    expect(plannedR({ entryPrice: 100, stopLoss: 105, takeProfit: 90 })).toBe(2);
    expect(plannedR({ entryPrice: 100, stopLoss: 95, takeProfit: 90 })).toBeNull();
    expect(plannedR({ entryPrice: 100, stopLoss: 100, takeProfit: 110 })).toBeNull();
  });
});

describe('suggestPointValue', () => {
  it('knows futures, stocks and USD pairs', () => {
    expect(suggestPointValue('nq', null)).toBe(20);
    expect(suggestPointValue('AAPL', 180)).toBe(1);
    expect(suggestPointValue('EUR/USD', 1.1)).toBe(1);
    expect(suggestPointValue('USDJPY', 150)).toBeCloseTo(1 / 150, 8);
  });
  it('does not guess when a conversion rate is missing', () => {
    expect(suggestPointValue('EURJPY', 160)).toBeNull();
    expect(suggestPointValue('USDJPY', null)).toBeNull();
  });
});

describe('calculatePositionSize', () => {
  const input = { balance: 10000, riskPercent: 1, entryPrice: 20000, stopLoss: 19990, pointValue: 20 };
  it('risks the given share of the balance', () => {
    expect(calculatePositionSize(input)).toBe(0.5);
  });
  it('returns null when it cannot be calculated', () => {
    expect(calculatePositionSize({ ...input, stopLoss: null })).toBeNull();
    expect(calculatePositionSize({ ...input, stopLoss: 20000 })).toBeNull();
    expect(calculatePositionSize({ ...input, balance: -5 })).toBeNull();
  });
});

describe('analytics', () => {
  it('ignores open trades in the win rate', () => {
    const metrics = calculateMetrics([trade(), trade({ exitPrice: null, closedAt: null })]);
    expect(metrics.totalTrades).toBe(1);
    expect(metrics.winRate).toBe(100);
  });
  it('orders trades without a close date by their open date', () => {
    const curve = getEquityCurve([
      trade({ openedAt: '2026-01-09T10:00:00', closedAt: null, exitPrice: 90 }),
      trade(),
    ], 1000);
    expect(curve.map(p => p.balance)).toEqual([1000, 1100, 1000]);
  });
});

describe('formatters', () => {
  it('keeps local time unshifted', () => {
    expect(nowLocal(new Date(2026, 3, 12, 9, 5))).toBe('2026-04-12T09:05');
    expect(toLocalInputValue('2026-04-12T09:05:00')).toBe('2026-04-12T09:05');
  });
  it('formats durations', () => {
    expect(formatDuration('2026-01-05T10:00:00', '2026-01-05T10:07:00')).toBe('7m');
    expect(formatDuration('2026-01-05T10:00:00', '2026-01-05T12:30:00')).toBe('2h 30m');
    expect(formatDuration('2026-01-05T10:00:00', '2026-01-07T13:00:00')).toBe('2d 3h');
    expect(formatDuration('2026-01-05T10:00:00', null)).toBe('–');
  });
  it('formats money and prices', () => {
    expect(formatCurrency(-1234.5)).toBe('-$1,234.50');
    expect(formatCurrency(5, true)).toBe('+$5.00');
    expect(formatPrice(1.08345)).toBe('1.08345');
    expect(formatPrice(20150.25)).toBe('20,150.25');
  });
});

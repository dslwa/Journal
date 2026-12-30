import { describe, expect, it } from 'vitest';
import type { Trade } from '@/types';
import { averageR, cumulativePL, plByDay, plByHour, plByTag, plByWeekday, topAndBottom } from './dashboardStats';

const trade = (overrides: Partial<Trade> = {}): Trade => ({
  id: '1', ticker: 'AAPL', direction: 'LONG', entryPrice: 100, exitPrice: 110,
  positionSize: 1, pointValue: 1, openedAt: '2026-01-05T09:30:00',
  closedAt: '2026-01-06T12:00:00', attachments: [], ...overrides,
});
const loss = trade({ exitPrice: 95, openedAt: '2026-01-04T11:00:00', closedAt: '2026-01-04T12:00:00' });
const open = trade({ exitPrice: null, closedAt: null });

describe('dashboard stats', () => {
  it('sums by closing day in date order and accumulates', () => {
    const days = plByDay([trade(), trade(), loss, open]);
    expect(days).toEqual([{ label: '2026-01-04', pl: -5 }, { label: '2026-01-06', pl: 20 }]);
    expect(cumulativePL(days).map(d => d.pl)).toEqual([-5, 15]);
  });
  it('counts a trade once per tag', () => {
    expect(plByTag([trade({ tags: 'a, b, a' }), loss])).toEqual([{ label: 'a', pl: 10 }, { label: 'b', pl: 10 }]);
  });
  it('fills gaps between hours', () => {
    expect(plByHour([trade(), loss])).toEqual([
      { label: '09:00', pl: 10 }, { label: '10:00', pl: 0 }, { label: '11:00', pl: -5 },
    ]);
    expect(plByHour([open])).toEqual([]);
  });
  it('starts the week on Monday', () => {
    const week = plByWeekday([trade(), loss]);
    expect(week[0]).toEqual({ label: 'Mon', pl: 10 });
    expect(week[6]).toEqual({ label: 'Sun', pl: -5 });
  });
  it('keeps both ends when limiting', () => {
    const points = [5, 4, 3, -1, -9].map(pl => ({ label: String(pl), pl }));
    expect(topAndBottom(points, 3).map(p => p.pl)).toEqual([5, 4, -9]);
  });
  it('averages R over trades with a stop', () => {
    expect(averageR([trade({ stopLoss: 95 }), trade({ exitPrice: 95, stopLoss: 95 }), trade()])).toBe(0.5);
    expect(averageR([trade()])).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import type { Trade } from '@/types';
import { breakdown, DIMENSIONS, mistakeCost, rDistribution } from './breakdown';

const trade = (overrides: Partial<Trade> = {}): Trade => ({
  id: '1', ticker: 'MNQ', direction: 'LONG', entryPrice: 100, exitPrice: 110,
  positionSize: 1, pointValue: 1, stopLoss: 95, openedAt: '2026-01-05T09:30:00',
  closedAt: '2026-01-05T09:40:00', attachments: [], ...overrides,
});
const loss = (overrides: Partial<Trade> = {}) => trade({ exitPrice: 94.9, ...overrides });
const by = (id: string, trades: Trade[]) => breakdown(trades, DIMENSIONS.find(d => d.id === id)!);

describe('breakdown', () => {
  it('computes metrics per group and sorts by P&L', () => {
    const rows = by('tag', [trade({ tags: 'a, b' }), loss({ tags: 'b' }), trade()]);
    expect(rows.map(r => r.label)).toEqual(['a', 'b']);
    expect(rows[0]).toMatchObject({ total: 1, winRate: 100, averageR: 2, profitFactor: null, pl: 10 });
    expect(rows[1].total).toBe(2);
    expect(rows[1].winRate).toBe(50);
    expect(rows[1].pl).toBeCloseTo(4.9);
  });
  it('keeps the natural order of time groups', () => {
    const monday = trade(), sunday = trade({ openedAt: '2026-01-04T09:30:00', closedAt: '2026-01-05T10:00:00' });
    expect(by('weekday', [sunday, monday]).map(r => r.label)).toEqual(['Monday', 'Sunday']);
    expect(by('held', [sunday, monday]).map(r => r.label)).toEqual(['5–15m', 'Over a day']);
  });
  it('groups by checklist and leaves out trades without one', () => {
    const list = (...checked: boolean[]) => JSON.stringify(checked.map(c => ({ label: 'x', checked: c })));
    const rows = by('checklist', [
      trade({ preTradeChecklist: list(false, false) }), trade({ preTradeChecklist: list(true, false) }),
      trade({ preTradeChecklist: list(true, true) }), trade(),
    ]);
    expect(rows.map(r => r.label)).toEqual(['Followed fully', 'Partly', 'Not at all']);
  });
  it('rounds results to whole R and fills gaps', () => {
    expect(rDistribution([loss(), trade()]).map(b => [b.label, b.count])).toEqual([['-1R', 1], ['0R', 0], ['1R', 0], ['2R', 1]]);
    expect(rDistribution([trade({ stopLoss: null })])).toEqual([]);
  });
  it('separates trades with mistakes, counting each once', () => {
    const cost = mistakeCost([loss({ mistakes: 'Too big, No setup' }), trade()]);
    expect(cost.count).toBe(1);
    expect(cost.pl).toBeCloseTo(-5.1);
    expect(cost.cleanPL).toBe(10);
  });
});

import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import Layout from '@/components/layout/Layout';
import Button from '@/components/ui/Button';
import DataTable, { type Column } from '@/components/ui/DataTable';
import ResizablePanel from '@/components/ui/ResizablePanel';
import Stat from '@/components/ui/Stat';
import BalanceModal from '@/components/ui/BalanceModal';
import TradeModal from '@/components/ui/TradeModal';
import type { MeResponse, Trade, UUID } from '@/types';
import { apiMe, apiListTrades, apiDeleteTrade, apiUpdateBalance } from '@/api/client';
import { useToast } from '@/contexts/ToastContext';
import { calculateMetrics, getEquityCurve } from '@/utils/analyticsCalculations';
import { calculatePL, isClosedTrade, isShortTrade } from '@/utils/tradeCalculations';
import { formatCurrency, formatPrice, plColor } from '@/utils/formatters';

const EquityChart = lazy(() => import('@/components/ui/EquityChart'));

const COLUMNS: Column<Trade>[] = [
  { id: 'date', label: 'Date', sortValue: t => t.openedAt, render: t => <span className="font-mono text-slate-400">{t.openedAt.slice(0, 16).replace('T', ' ')}</span> },
  {
    id: 'ticker', label: 'Ticker', sortValue: t => t.ticker,
    render: t => {
      const files = t.attachments?.length ?? 0;
      return (
        <>
          <button className="font-medium text-slate-100">{t.ticker}</button>
          {files > 0 && <span className="ml-2 text-xs text-slate-500">{files} {files === 1 ? 'file' : 'files'}</span>}
        </>
      );
    },
  },
  { id: 'direction', label: 'Direction', sortValue: t => t.direction, render: t => (isShortTrade(t) ? 'Short' : 'Long') },
  { id: 'playbook', label: 'Playbook', sortValue: t => t.playbookTitle ?? '', render: t => t.playbookTitle ?? '–' },
  { id: 'size', label: 'Size', numeric: true, sortValue: t => t.positionSize ?? 0, render: t => t.positionSize?.toLocaleString('en-US') ?? '–' },
  { id: 'entry', label: 'Entry', numeric: true, render: t => formatPrice(t.entryPrice) },
  { id: 'exit', label: 'Exit', numeric: true, render: t => formatPrice(t.exitPrice) },
  {
    id: 'pl', label: 'P&L', numeric: true, sortValue: calculatePL,
    render: t => isClosedTrade(t)
      ? <span className={plColor(calculatePL(t))}>{formatCurrency(calculatePL(t), true)}</span>
      : 'Open',
  },
];

const filterCls = `bg-surface border border-border-primary text-slate-100 px-3 py-2 rounded-md text-sm
  outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30`;

export default function Dashboard() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [opened, setOpened] = useState<Trade | undefined>();
  const [newOpen, setNewOpen] = useState(false);
  const [balanceModalOpen, setBalanceModalOpen] = useState(false);
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'long' | 'short'>('all');
  const [resultFilter, setResultFilter] = useState<'all' | 'win' | 'loss' | 'be'>('all');

  const reload = async () => {
    setLoading(true);
    try {
      const [m, t] = await Promise.all([apiMe(), apiListTrades()]);
      setMe(m.data);
      setTrades(t.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, []);

  const initialBalance = me?.initialBalance ?? 10000;
  const metrics = useMemo(() => calculateMetrics(trades), [trades]);
  const equityCurve = useMemo(() => getEquityCurve(trades, initialBalance), [trades, initialBalance]);
  const currentBalance = initialBalance + metrics.totalPL;
  const openCount = trades.length - metrics.totalTrades;

  const filteredTrades = useMemo(() => {
    return trades.filter(t => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!t.ticker.toLowerCase().includes(q) && !t.notes?.toLowerCase().includes(q)) return false;
      }
      if (directionFilter !== 'all') {
        const short = isShortTrade(t);
        if (directionFilter === 'long' && short) return false;
        if (directionFilter === 'short' && !short) return false;
      }
      if (resultFilter !== 'all') {
        if (!isClosedTrade(t)) return false;
        const pl = calculatePL(t);
        if (resultFilter === 'win' && pl <= 0) return false;
        if (resultFilter === 'loss' && pl >= 0) return false;
        if (resultFilter === 'be' && pl !== 0) return false;
      }
      return true;
    });
  }, [trades, searchQuery, directionFilter, resultFilter]);

  // TradeModal asks for confirmation and reports the save result itself
  const onDeleted = async (id: UUID) => {
    try { await apiDeleteTrade(id); setOpened(undefined); await reload(); showToast('Trade deleted'); }
    catch { showToast('Failed to delete trade', 'error'); }
  };

  const updateBalance = async (newBalance: number) => {
    const res = await apiUpdateBalance(newBalance);
    setMe(res.data);
    showToast('Balance updated');
  };

  const clearFilters = () => { setSearchQuery(''); setDirectionFilter('all'); setResultFilter('all'); };
  const hasActiveFilters = searchQuery || directionFilter !== 'all' || resultFilter !== 'all';

  return (
    <Layout>
      <header className="flex items-center justify-between gap-4 mb-6">
        <h1 className="text-xl font-semibold text-slate-100">Trades</h1>
        <Button onClick={() => setNewOpen(true)} disabled={loading}>Add trade</Button>
      </header>

      {loading ? (
        <div className="space-y-6">
          <div className="h-16 bg-panel rounded-md animate-pulse" />
          <div className="h-[220px] bg-panel rounded-md animate-pulse" />
        </div>
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-10 gap-y-5 pb-6 mb-6 border-b border-border-primary">
            <Stat large label="Balance" value={formatCurrency(currentBalance)}>
              <button
                className="text-slate-400 underline underline-offset-2 decoration-border-light hover:text-slate-200"
                onClick={() => setBalanceModalOpen(true)}
              >
                Started at {formatCurrency(initialBalance)}
              </button>
            </Stat>
            <Stat large label="Net P&L" value={formatCurrency(metrics.totalPL, true)} tone={plColor(metrics.totalPL)}>
              {metrics.totalTrades} closed{openCount > 0 && `, ${openCount} open`}
            </Stat>
            {metrics.totalTrades > 0 && (
              <>
                <Stat large label="Win rate" value={`${metrics.winRate.toFixed(0)}%`}>
                  {metrics.winningTrades} won, {metrics.losingTrades} lost
                </Stat>
                <Stat large label="Average trade" value={formatCurrency(metrics.expectancy, true)}>
                  {formatCurrency(metrics.averageWin)} win, {formatCurrency(Math.abs(metrics.averageLoss))} loss
                </Stat>
                {metrics.losingTrades > 0 && (
                  <Stat large label="Profit factor" value={metrics.profitFactor.toFixed(2)}>Gross profit / gross loss</Stat>
                )}
              </>
            )}
          </dl>

          {metrics.totalTrades > 1 && (
            <ResizablePanel storageKey="panel:equity" label="Equity curve" defaultHeight={220}>
              <Suspense fallback={null}>
                <EquityChart data={equityCurve} />
              </Suspense>
            </ResizablePanel>
          )}

          {trades.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-slate-300 mb-4">No trades yet.</p>
              <Button onClick={() => setNewOpen(true)}>Add your first trade</Button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 mb-3">
                <input
                  className={`${filterCls} flex-1 min-w-[200px] placeholder:text-slate-500`}
                  placeholder="Search ticker or notes"
                  aria-label="Search trades"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
                <select className={filterCls} aria-label="Direction" value={directionFilter}
                  onChange={e => setDirectionFilter(e.target.value as typeof directionFilter)}>
                  <option value="all">Long and short</option>
                  <option value="long">Long</option>
                  <option value="short">Short</option>
                </select>
                <select className={filterCls} aria-label="Result" value={resultFilter}
                  onChange={e => setResultFilter(e.target.value as typeof resultFilter)}>
                  <option value="all">All results</option>
                  <option value="win">Wins</option>
                  <option value="loss">Losses</option>
                  <option value="be">Break-even</option>
                </select>
                {hasActiveFilters && (
                  <>
                    <span className="text-sm text-slate-400 font-mono">{filteredTrades.length} of {trades.length}</span>
                    <Button variant="ghost" onClick={clearFilters}>Clear</Button>
                  </>
                )}
              </div>

              <DataTable
                columns={COLUMNS}
                rows={filteredTrades}
                rowKey={t => t.id}
                defaultSort="date"
                onRowClick={setOpened}
                emptyText="No trades match these filters."
              />
            </>
          )}
        </>
      )}

      {opened && (
        <TradeModal
          trade={opened}
          onClose={() => setOpened(undefined)}
          onSaved={reload}
          onDeleted={onDeleted}
          currentBalance={currentBalance}
        />
      )}
      {newOpen && (
        <TradeModal
          onClose={() => setNewOpen(false)}
          onSaved={reload}
          currentBalance={currentBalance}
        />
      )}
      {balanceModalOpen && (
        <BalanceModal
          currentBalance={initialBalance}
          onClose={() => setBalanceModalOpen(false)}
          onSave={updateBalance}
        />
      )}
    </Layout>
  );
}

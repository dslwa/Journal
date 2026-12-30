import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Layout from '@/components/layout/Layout';
import AccountSelect from '@/components/ui/AccountSelect';
import Button from '@/components/ui/Button';
import DataTable, { type Column } from '@/components/ui/DataTable';
import EquityChart from '@/components/ui/EquityChart';
import ResizablePanel from '@/components/ui/ResizablePanel';
import Stat from '@/components/ui/Stat';
import { useAccountTrades } from '@/hooks/useAccountTrades';
import type { Trade } from '@/types';
import {
  calculateMaxDrawdown, calculateMetrics, getEquityCurve,
  getTradesByDay, getTradesByStrategy, getTradesByTag,
  type StrategyStats, type TagStats,
} from '@/utils/analyticsCalculations';
import { formatCurrency, formatPercent, plColor } from '@/utils/formatters';

const AXIS = { fontSize: 11, fill: '#9b9b9b' };

const STRATEGY_COLUMNS: Column<StrategyStats>[] = [
  { id: 'strategy', label: 'Playbook', sortValue: s => s.strategy, render: s => s.strategy },
  { id: 'total', label: 'Trades', numeric: true, sortValue: s => s.total, render: s => s.total },
  { id: 'winRate', label: 'Win rate', numeric: true, sortValue: s => s.winRate, render: s => formatPercent(s.winRate) },
  { id: 'avg', label: 'Average', numeric: true, sortValue: s => s.avgPL, render: s => <span className={plColor(s.avgPL)}>{formatCurrency(s.avgPL, true)}</span> },
  { id: 'pl', label: 'P&L', numeric: true, sortValue: s => s.totalPL, render: s => <span className={plColor(s.totalPL)}>{formatCurrency(s.totalPL, true)}</span> },
];

const TAG_COLUMNS: Column<TagStats>[] = [
  { id: 'tag', label: 'Tag', sortValue: t => t.tag, render: t => t.tag },
  { id: 'total', label: 'Trades', numeric: true, sortValue: t => t.total, render: t => t.total },
  { id: 'wins', label: 'Won', numeric: true, sortValue: t => t.wins, render: t => t.wins },
  { id: 'losses', label: 'Lost', numeric: true, sortValue: t => t.losses, render: t => t.losses },
  { id: 'winRate', label: 'Win rate', numeric: true, sortValue: t => t.winRate, render: t => formatPercent(t.winRate) },
];

export default function AnalyticsPage() {
  const { status, trades, initialBalance, accounts, accountId, selectAccount, reload } = useAccountTrades();

  return (
    <Layout>
      <header className="mb-6 flex items-center gap-4">
        <h1 className="text-xl font-semibold text-slate-100">Analytics</h1>
        <AccountSelect accounts={accounts} value={accountId} onChange={selectAccount} />
      </header>
      {status === 'loading' && <div className="h-[300px] bg-panel rounded-md animate-pulse" />}
      {status === 'error' && <p className="text-slate-300">Could not load trades. <Button variant="ghost" onClick={reload}>Try again</Button></p>}
      {status === 'ready' && <Report trades={trades} initialBalance={initialBalance} />}
    </Layout>
  );
}

function Report({ trades, initialBalance }: { trades: Trade[]; initialBalance: number }) {
  const metrics = calculateMetrics(trades);
  if (metrics.totalTrades === 0) {
    return <p className="py-16 text-center text-slate-400">Statistics appear once you have a closed trade.</p>;
  }

  const equityCurve = getEquityCurve(trades, initialBalance);
  const { maxDD, maxDDPct } = calculateMaxDrawdown(equityCurve);
  const weekdays = getTradesByDay(trades).filter(d => d.total > 0);
  const strategies = getTradesByStrategy(trades);
  const tags = getTradesByTag(trades);

  return (
    <>
      <dl className="flex flex-wrap gap-x-14 gap-y-5 mb-6">
        <Stat large label="Net P&L" value={formatCurrency(metrics.totalPL, true)} tone={plColor(metrics.totalPL)} />
        <Stat large label="Profit factor" value={metrics.losingTrades > 0 ? metrics.profitFactor.toFixed(2) : '–'} />
        <Stat large label="Max drawdown" value={formatCurrency(-maxDD)} tone={plColor(-maxDD)}>
          {formatPercent(maxDDPct)} from peak
        </Stat>
      </dl>
      <dl className="flex flex-wrap gap-x-10 gap-y-4 py-4 mb-6 border-y border-border-primary">
        <Stat label="Closed trades" value={String(metrics.totalTrades)} />
        <Stat label="Win rate" value={formatPercent(metrics.winRate)} />
        <Stat label="Average win" value={formatCurrency(metrics.averageWin, true)} />
        <Stat label="Average loss" value={formatCurrency(metrics.averageLoss)} />
        <Stat label="Average trade" value={formatCurrency(metrics.expectancy, true)} />
        <Stat label="Sharpe, per trade" value={metrics.sharpeRatio.toFixed(2)} />
      </dl>

      <ResizablePanel storageKey="panel:analytics-equity" label="Equity curve" defaultHeight={280}>
        <EquityChart data={equityCurve} />
      </ResizablePanel>

      <div className="grid grid-cols-1 xl:grid-cols-[3fr_2fr] gap-x-12 gap-y-10">
        <section className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-100 mb-2">By playbook</h2>
          <DataTable columns={STRATEGY_COLUMNS} rows={strategies} rowKey={s => s.strategy} defaultSort="pl" />
        </section>
        <section className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-100 mb-2">Won and lost by weekday</h2>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdays} barGap={2} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
                <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={{ stroke: 'var(--color-border-light)' }} tickFormatter={(d: string) => d.slice(0, 3)} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'var(--color-surface-secondary)' }}
                  contentStyle={{ background: 'var(--color-panel)', border: '1px solid var(--color-border-primary)', borderRadius: 4, fontSize: 12 }}
                />
                <Bar dataKey="wins" name="Won" fill="var(--color-success)" maxBarSize={20} isAnimationActive={false} />
                <Bar dataKey="losses" name="Lost" fill="var(--color-danger)" maxBarSize={20} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        {tags.length > 0 && (
          <section className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-100 mb-2">By tag</h2>
            <DataTable columns={TAG_COLUMNS} rows={tags} rowKey={t => t.tag} defaultSort="total" />
          </section>
        )}
      </div>
    </>
  );
}

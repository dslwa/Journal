import Breakdown from '@/components/analytics/Breakdown';
import MistakeCost from '@/components/analytics/MistakeCost';
import RDistribution from '@/components/analytics/RDistribution';
import Layout from '@/components/layout/Layout';
import AccountSelect from '@/components/ui/AccountSelect';
import Button from '@/components/ui/Button';
import EquityChart from '@/components/ui/EquityChart';
import ResizablePanel from '@/components/ui/ResizablePanel';
import Stat from '@/components/ui/Stat';
import { useAccountTrades } from '@/hooks/useAccountTrades';
import type { Trade } from '@/types';
import { calculateMaxDrawdown, calculateMetrics, getEquityCurve } from '@/utils/analyticsCalculations';
import { formatCurrency, formatPercent, plColor } from '@/utils/formatters';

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

      <Breakdown trades={trades} />

      <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-10 xl:grid-cols-2">
        <RDistribution trades={trades} />
        <MistakeCost trades={trades} />
      </div>
    </>
  );
}

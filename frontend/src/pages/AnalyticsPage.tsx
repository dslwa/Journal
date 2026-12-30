import { useSearchParams } from 'react-router-dom';
import Breakdown from '@/components/analytics/Breakdown';
import Drawdowns from '@/components/analytics/Drawdowns';
import EdgeConfidence from '@/components/analytics/EdgeConfidence';
import MistakeCost from '@/components/analytics/MistakeCost';
import RDistribution from '@/components/analytics/RDistribution';
import Sequence from '@/components/analytics/Sequence';
import Simulation from '@/components/analytics/Simulation';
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
import { isClosedTrade } from '@/utils/tradeCalculations';

const TABS = [['overview', 'Overview'], ['risk', 'Risk'], ['behaviour', 'Behaviour']] as const;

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
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([id]) => id === params.get('tab'))?.[0] ?? 'overview';

  if (!trades.some(isClosedTrade)) {
    return <p className="py-16 text-center text-slate-400">Statistics appear once you have a closed trade.</p>;
  }

  return (
    <>
      <nav aria-label="Reports" className="mb-6 flex gap-6 border-b border-border-primary">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            aria-current={id === tab ? 'page' : undefined}
            className={`-mb-px border-b-2 pb-2 text-sm ${id === tab ? 'border-slate-200 text-slate-100' : 'border-transparent text-slate-400 hover:text-slate-100'}`}
            onClick={() => setParams({ tab: id }, { replace: true })}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === 'overview' && <Overview trades={trades} initialBalance={initialBalance} />}
      {tab === 'risk' && (
        <div className="space-y-12">
          <EdgeConfidence trades={trades} />
          <Simulation trades={trades} initialBalance={initialBalance} />
          <Drawdowns trades={trades} initialBalance={initialBalance} />
        </div>
      )}
      {tab === 'behaviour' && (
        <div className="space-y-12">
          <Sequence trades={trades} />
          <div className="max-w-3xl"><MistakeCost trades={trades} /></div>
        </div>
      )}
    </>
  );
}

function Overview({ trades, initialBalance }: { trades: Trade[]; initialBalance: number }) {
  const metrics = calculateMetrics(trades);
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

      <div className="mt-10 max-w-3xl"><RDistribution trades={trades} /></div>
    </>
  );
}

import type { ReactNode } from 'react';
import PLBadge from '@/components/ui/PLBadge';
import type { Trade } from '@/types';
import { calculateMaxDrawdown, calculateMetrics, getEquityCurve } from '@/utils/analyticsCalculations';
import { averageR } from '@/utils/dashboardStats';
import { formatCurrency, formatPercent } from '@/utils/formatters';
import { isClosedTrade, tradeCosts } from '@/utils/tradeCalculations';

interface Props {
  trades: Trade[];
  balance: number;
  initialBalance: number;
  onEditBalance: () => void;
}

export default function MetricList({ trades, balance, initialBalance, onEditBalance }: Props) {
  const m = calculateMetrics(trades);
  const { maxDD, maxDDPct } = calculateMaxDrawdown(getEquityCurve(trades, initialBalance));
  const r = averageR(trades);
  const costs = trades.filter(isClosedTrade).reduce((sum, t) => sum + tradeCosts(t), 0);
  const losePercent = m.totalTrades ? (m.losingTrades / m.totalTrades) * 100 : 0;

  return (
    <dl className="divide-y divide-border-primary">
      <Metric label="Net P&L" value={<PLBadge amount={m.totalPL} />}
        note="Return" noteValue={initialBalance > 0 ? formatPercent((m.totalPL / initialBalance) * 100) : '–'} />
      <Metric label="Gross P&L" value={<PLBadge amount={m.totalPL - costs} />}
        note="Commission, swap" noteValue={formatCurrency(costs)} />
      <Metric label="Balance" value={formatCurrency(balance)}
        note={<button className="underline underline-offset-2 decoration-border-light hover:text-slate-200" onClick={onEditBalance}>Starting balance</button>}
        noteValue={formatCurrency(initialBalance)} />
      <Metric label="Open trades" value={trades.length - m.totalTrades} />
      <Metric label="Profit factor" value={m.losingTrades > 0 ? m.profitFactor.toFixed(2) : '–'} />
      <Metric label="Average R" value={r == null ? '–' : r.toFixed(2)} />
      <Metric label="Average trade" value={<PLBadge amount={m.expectancy} />} />
      <Metric label="Wins" value={m.winningTrades} note="Win rate" noteValue={formatPercent(m.winRate)} />
      <Metric label="Losses" value={m.losingTrades} note="Loss rate" noteValue={formatPercent(losePercent)} />
      <Metric label="Average win" value={<PLBadge amount={m.averageWin} />} />
      <Metric label="Average loss" value={<PLBadge amount={m.averageLoss} />} />
      <Metric label="Max drawdown" value={<PLBadge amount={-maxDD} />} note="From peak" noteValue={formatPercent(maxDDPct)} />
    </dl>
  );
}

function Metric({ label, value, note, noteValue }: {
  label: string; value: ReactNode; note?: ReactNode; noteValue?: string;
}) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <dt className="text-[13px] font-medium text-slate-100">{label}</dt>
        <dd className="font-mono text-[13px] text-slate-100">{value}</dd>
      </div>
      {note && (
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
          <dt>{note}</dt>
          <dd className="font-mono">{noteValue}</dd>
        </div>
      )}
    </div>
  );
}

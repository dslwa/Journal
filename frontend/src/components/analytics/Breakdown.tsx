import { useMemo, useState } from 'react';
import { PLBars } from '@/components/dashboard/PLCharts';
import DataTable, { type Column } from '@/components/ui/DataTable';
import PLBadge from '@/components/ui/PLBadge';
import type { Trade } from '@/types';
import { breakdown, DIMENSIONS, type BreakdownRow } from '@/utils/breakdown';
import { topAndBottom } from '@/utils/dashboardStats';
import { formatPercent, plColor, formatCurrency } from '@/utils/formatters';

const MAX_BARS = 24;

const EMPTY: Record<string, string> = {
  tag: 'No tagged trades yet.',
  mistake: 'No mistakes marked yet. Mark them in the review on a trade’s page.',
  emotion: 'No emotions noted yet. Add them in the review on a trade’s page.',
  rating: 'No rated trades yet. Rate them in the review on a trade’s page.',
  checklist: 'No trades with a checklist yet. It comes from the playbook you assign.',
};

export default function Breakdown({ trades }: { trades: Trade[] }) {
  const [id, setId] = useState('playbook');
  const dimension = DIMENSIONS.find(d => d.id === id)!;
  const rows = useMemo(() => breakdown(trades, dimension), [trades, dimension]);

  const columns: Column<BreakdownRow>[] = [
    { id: 'label', label: dimension.label, render: r => <span className="text-slate-100">{r.label}</span> },
    { id: 'total', label: 'Trades', numeric: true, sortValue: r => r.total, render: r => r.total },
    { id: 'winRate', label: 'Win rate', numeric: true, sortValue: r => r.winRate, render: r => formatPercent(r.winRate) },
    { id: 'r', label: 'Average R', numeric: true, sortValue: r => r.averageR ?? -Infinity, render: r => r.averageR?.toFixed(2) ?? '–' },
    { id: 'pf', label: 'Profit factor', numeric: true, sortValue: r => r.profitFactor ?? Infinity, render: r => r.profitFactor?.toFixed(2) ?? '–' },
    { id: 'avg', label: 'Average', numeric: true, sortValue: r => r.averagePL, render: r => <span className={plColor(r.averagePL)}>{formatCurrency(r.averagePL)}</span> },
    { id: 'pl', label: 'P&L', numeric: true, sortValue: r => r.pl, render: r => <PLBadge amount={r.pl} /> },
  ];

  return (
    <section aria-label="Breakdown">
      <div className="mb-4 flex flex-wrap items-center gap-1" role="group" aria-label="Break down by">
        <h2 className="mr-3 text-sm font-semibold text-slate-100">Break down by</h2>
        {DIMENSIONS.map(d => (
          <button
            key={d.id}
            aria-pressed={d.id === id}
            className={`rounded-md px-2.5 py-1 text-[13px] ${d.id === id ? 'bg-slate-200 text-surface' : 'text-slate-400 hover:text-slate-100'}`}
            onClick={() => setId(d.id)}
          >
            {d.label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-slate-400">{EMPTY[id] ?? 'No closed trades.'}</p>
      ) : (
        <div className="grid grid-cols-1 gap-x-10 gap-y-6 xl:grid-cols-[2fr_3fr]">
          <div className="h-64"><PLBars data={topAndBottom(rows, MAX_BARS)} slanted={rows.length > 6} /></div>
          <div className="min-w-0 max-h-96 overflow-y-auto">
            <DataTable key={id} columns={columns} rows={rows} rowKey={r => r.label} defaultSort="" />
          </div>
        </div>
      )}
    </section>
  );
}

import DataTable, { type Column } from '@/components/ui/DataTable';
import PLBadge from '@/components/ui/PLBadge';
import type { BreakdownRow } from '@/utils/breakdown';
import { formatCurrency, formatPercent, plColor } from '@/utils/formatters';
import { MIN_SAMPLE } from '@/utils/riskStatistics';

export default function BreakdownTable({ label, rows }: { label: string; rows: BreakdownRow[] }) {
  const columns: Column<BreakdownRow>[] = [
    { id: 'label', label, render: r => <span className={r.total < MIN_SAMPLE ? 'text-slate-500' : 'text-slate-100'}>{r.label}</span> },
    { id: 'total', label: 'Trades', numeric: true, sortValue: r => r.total, render: r => <span className={r.total < MIN_SAMPLE ? 'text-slate-500' : undefined}>{r.total}</span> },
    { id: 'winRate', label: 'Win rate', numeric: true, sortValue: r => r.winRate, render: r => formatPercent(r.winRate) },
    { id: 'r', label: 'Average R', numeric: true, sortValue: r => r.averageR ?? -Infinity, render: r => r.averageR?.toFixed(2) ?? '–' },
    { id: 'pf', label: 'Profit factor', numeric: true, sortValue: r => r.profitFactor ?? Infinity, render: r => r.profitFactor?.toFixed(2) ?? '–' },
    { id: 'avg', label: 'Average', numeric: true, sortValue: r => r.averagePL, render: r => <span className={plColor(r.averagePL)}>{formatCurrency(r.averagePL)}</span> },
    { id: 'pl', label: 'P&L', numeric: true, sortValue: r => r.pl, render: r => <PLBadge amount={r.pl} /> },
  ];

  return (
    <>
      <DataTable columns={columns} rows={rows} rowKey={r => r.label} defaultSort="" />
      {rows.some(r => r.total < MIN_SAMPLE) && (
        <p className="mt-2 text-xs text-slate-500">Dimmed: fewer than {MIN_SAMPLE} trades, too few to rely on.</p>
      )}
    </>
  );
}

import { useMemo } from 'react';
import type { Trade } from '@/types';
import { breakdown } from '@/utils/breakdown';
import { AFTER, NTH, previousResult, tradeOfDay } from '@/utils/riskStatistics';
import BreakdownTable from './BreakdownTable';

function rowsFor(trades: Trade[], labels: Map<string, string>, order: readonly string[]) {
  return breakdown(trades, {
    id: '', label: '', order,
    groups: t => { const label = labels.get(t.id); return label ? [label] : []; },
  });
}

/** Whether earlier results change how the next trades go. */
export default function Sequence({ trades }: { trades: Trade[] }) {
  const after = useMemo(() => rowsFor(trades, previousResult(trades), AFTER), [trades]);
  const nth = useMemo(() => rowsFor(trades, tradeOfDay(trades), NTH), [trades]);

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-10 2xl:grid-cols-2">
      <section aria-label="After losses" className="min-w-0">
        <h2 className="mb-1 text-sm font-semibold text-slate-100">After a win or a losing streak</h2>
        <p className="mb-3 text-[13px] text-slate-400">Grouped by the trades already closed when you entered. Clearly worse results after losses can mean tilt.</p>
        <BreakdownTable label="Entered" rows={after} />
      </section>
      <section aria-label="Trade of the day" className="min-w-0">
        <h2 className="mb-1 text-sm font-semibold text-slate-100">Trade of the day</h2>
        <p className="mb-3 text-[13px] text-slate-400">Clearly worse later trades can mean overtrading.</p>
        <BreakdownTable label="Order" rows={nth} />
      </section>
    </div>
  );
}

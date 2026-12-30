import { CumulativeChart } from '@/components/dashboard/PLCharts';
import PLBadge from '@/components/ui/PLBadge';
import type { Trade, UUID } from '@/types';
import { cumulativePL, resultDay } from '@/utils/dashboardStats';
import { formatCurrency } from '@/utils/formatters';
import { calculatePL, isClosedTrade } from '@/utils/tradeCalculations';

const closeTime = (t: Trade) => t.closedAt ?? t.openedAt;

/** Trades closed on one day with the running total. */
export default function DayResults({ day, trades, currentId, onOpen }: {
  day: string; trades: Trade[]; currentId?: UUID; onOpen: (id: UUID) => void;
}) {
  const rows = trades
    .filter(t => isClosedTrade(t) && resultDay(t) === day)
    .sort((a, b) => closeTime(a).localeCompare(closeTime(b)));
  const running = cumulativePL(rows.map(t => ({ label: closeTime(t).slice(11, 16), pl: calculatePL(t) })));

  return (
    <section aria-label="Results that day">
      <h2 className="mb-3 text-sm font-semibold text-slate-100">Results on <span className="font-mono">{day}</span></h2>
      {rows.length === 0 && <p className="text-[13px] text-slate-500">No closed trades.</p>}
      {rows.length > 1 && <div className="mb-4 h-40"><CumulativeChart data={running} /></div>}
      {rows.length > 0 && (
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-border-light text-slate-400">
              <th className="py-1.5 text-left font-medium">Closed</th>
              <th className="py-1.5 text-left font-medium">Ticker</th>
              <th className="py-1.5 text-right font-medium">P&L</th>
              <th className="py-1.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-primary">
            {rows.map((t, i) => (
              <tr key={t.id}>
                <td className="py-1.5 font-mono text-slate-400">{running[i].label}</td>
                <td className="py-1.5">
                  {t.id === currentId
                    ? <span className="font-semibold text-slate-100">{t.ticker}</span>
                    : <button className="text-slate-300 underline decoration-border-light underline-offset-2 hover:text-slate-100" onClick={() => onOpen(t.id)}>{t.ticker}</button>}
                </td>
                <td className="py-1.5 text-right"><PLBadge amount={calculatePL(t)} /></td>
                <td className="py-1.5 text-right font-mono text-slate-300">{formatCurrency(running[i].pl)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

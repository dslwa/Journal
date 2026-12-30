import { useMemo } from 'react';
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Trade } from '@/types';
import { formatCurrency, formatPercent } from '@/utils/formatters';
import { drawdowns } from '@/utils/riskStatistics';

const SHOWN = 5;
const AXIS = { fontSize: 11, fill: '#9b9b9b', fontFamily: 'var(--font-mono)' };

export default function Drawdowns({ trades, initialBalance }: { trades: Trade[]; initialBalance: number }) {
  const { points, periods } = useMemo(() => drawdowns(trades, initialBalance), [trades, initialBalance]);
  const longest = Math.max(...periods.map(p => p.days));

  return (
    <section aria-label="Drawdowns">
      <h2 className="mb-1 text-sm font-semibold text-slate-100">Drawdowns</h2>
      {periods.length === 0 ? (
        <p className="text-[13px] text-slate-400">The balance has never been below its peak.</p>
      ) : (
        <>
          <p className="text-[13px] text-slate-400">
            Balance below its last peak. The longest stretch took {longest} {longest === 1 ? 'day' : 'days'}.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-x-12 gap-y-6 xl:grid-cols-2">
            <div className="h-56 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={points} margin={{ top: 8, right: 40, bottom: 0, left: 0 }}>
                  <XAxis dataKey="trade" tick={AXIS} tickLine={false} axisLine={false} minTickGap={60} tickFormatter={(trade: number) => points[trade - 1]?.date ?? ''} />
                  <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} domain={['auto', 0]} tickFormatter={(v: number) => `${v}%`} />
                  <ReferenceLine y={0} stroke="var(--color-border-light)" />
                  <Tooltip
                    isAnimationActive={false}
                    contentStyle={{ background: 'var(--color-panel)', border: '1px solid var(--color-border-primary)', borderRadius: 4, fontFamily: 'var(--font-mono)', fontSize: 12 }}
                    itemStyle={{ color: '#ededed' }}
                    labelFormatter={trade => points[Number(trade) - 1]?.date ?? ''}
                    formatter={value => [formatPercent(Number(value)), 'From peak']}
                  />
                  <Area dataKey="percent" type="linear" baseValue={0} stroke="var(--color-danger)" strokeWidth={1.5} fill="var(--color-danger)" fillOpacity={0.16} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-border-light whitespace-nowrap text-slate-400">
                    <th className="py-2 text-left font-medium">Peak</th>
                    <th className="py-2 pl-3 text-left font-medium">Recovered</th>
                    <th className="py-2 pl-3 text-right font-medium">Days</th>
                    <th className="py-2 pl-3 text-right font-medium">Trades</th>
                    <th className="py-2 pl-3 text-right font-medium">Depth</th>
                    <th className="py-2 pl-3 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary whitespace-nowrap font-mono text-slate-300">
                  {periods.slice(0, SHOWN).map(p => (
                    <tr key={`${p.from}-${p.to}-${p.depth}`}>
                      <td className="py-2">{p.from}</td>
                      <td className="py-2 pl-3">{p.to ?? <span className="font-sans text-slate-100">Not yet</span>}</td>
                      <td className="py-2 pl-3 text-right">{p.days}</td>
                      <td className="py-2 pl-3 text-right">{p.trades}</td>
                      <td className="py-2 pl-3 text-right text-danger">{formatCurrency(-p.depth)}</td>
                      <td className="py-2 pl-3 text-right">{formatPercent(p.percent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {periods.length > SHOWN && <p className="mt-2 text-xs text-slate-500">{SHOWN} deepest of {periods.length}.</p>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

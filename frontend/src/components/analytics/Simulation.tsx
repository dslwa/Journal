import { useMemo, useState } from 'react';
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Trade } from '@/types';
import { formatCurrency, formatPercent } from '@/utils/formatters';
import { chanceOfDrawdown, MIN_SAMPLE, simulate, type Outcome } from '@/utils/riskStatistics';

const AXIS = { fontSize: 11, fill: '#9b9b9b', fontFamily: 'var(--font-mono)' };
const money = (v: number) => formatCurrency(Math.round(v)).replace('.00', '');

const ROWS: { label: string; value: (o: Outcome) => string }[] = [
  { label: 'Largest drawdown', value: o => money(o.drawdown) },
  { label: 'Largest drawdown, % of peak', value: o => formatPercent(o.drawdownPercent) },
  { label: 'Losing streak', value: o => String(o.losingStreak) },
  { label: 'Net P&L', value: o => money(o.total) },
];

export default function Simulation({ trades, initialBalance }: { trades: Trade[]; initialBalance: number }) {
  const simulation = useMemo(() => simulate(trades, initialBalance), [trades, initialBalance]);
  const [limit, setLimit] = useState('10');

  return (
    <section aria-label="Simulation">
      <h2 className="mb-1 text-sm font-semibold text-slate-100">What could happen with the same trades</h2>
      {!simulation ? (
        <p className="text-[13px] text-slate-400">Needs at least {MIN_SAMPLE} closed trades.</p>
      ) : (
        <>
          <p className="max-w-3xl text-[13px] text-slate-400">
            {simulation.runs.toLocaleString('en-US')} runs of {simulation.path.at(-1)!.trade} trades, each drawn at random from your results.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-x-12 gap-y-6 xl:grid-cols-2">
            <div className="min-w-0">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={simulation.path} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                    <XAxis dataKey="trade" type="number" domain={[0, 'dataMax']} tick={AXIS} tickLine={false} axisLine={false} />
                    <YAxis tick={AXIS} tickLine={false} axisLine={false} width={76} domain={['auto', 'auto']} tickFormatter={money} />
                    <Tooltip
                      isAnimationActive={false}
                      contentStyle={{ background: 'var(--color-panel)', border: '1px solid var(--color-border-primary)', borderRadius: 4, fontFamily: 'var(--font-mono)', fontSize: 12 }}
                      itemStyle={{ color: '#ededed' }}
                      labelFormatter={trade => `After ${trade} trades`}
                      formatter={value => (Array.isArray(value) ? value.map(v => money(Number(v))).join(' to ') : money(Number(value)))}
                    />
                    <Area dataKey="range" name="90% of runs" fill="#ffffff" fillOpacity={0.1} stroke="none" isAnimationActive={false} activeDot={false} />
                    <Line dataKey="median" name="Median" stroke="#858585" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                    <Line dataKey="actual" name="Yours" stroke="#ededed" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-xs text-slate-500">Solid: your balance. Dashed: median. Shaded: 90% of runs.</p>
            </div>
            <div className="min-w-0">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-border-light text-slate-400">
                    <th className="py-2 text-left font-medium" />
                    <th className="py-2 pl-3 text-right font-medium">Yours</th>
                    <th className="py-2 pl-3 text-right font-medium">Typical</th>
                    <th className="py-2 pl-3 text-right font-medium">1 in 20 is worse</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary">
                  {ROWS.map(row => (
                    <tr key={row.label}>
                      <th className="py-2 text-left font-normal text-slate-300">{row.label}</th>
                      {[simulation.actual, simulation.typical, simulation.bad].map((outcome, i) => (
                        <td key={i} className="py-2 pl-3 text-right font-mono text-slate-100">{row.value(outcome)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-5 text-[13px] text-slate-300">
                Chance of a drawdown of at least{' '}
                <input
                  type="number" min="0" max="100" step="any" aria-label="Drawdown limit in percent" value={limit} onChange={e => setLimit(e.target.value)}
                  className="h-8 w-16 rounded-md border border-border-primary bg-panel px-2 text-right font-mono text-slate-100 outline-none focus-visible:border-slate-400"
                />{' '}
                % from the peak: <strong className="font-mono font-medium text-slate-100" data-testid="drawdown-chance">
                  {Number(limit) > 0 ? formatPercent(chanceOfDrawdown(simulation, Number(limit)) * 100) : '–'}
                </strong>
              </p>
              <p className="mt-2 text-[13px] text-slate-300">
                Runs that ended with a loss: <strong className="font-mono font-medium text-slate-100">{formatPercent(simulation.losingRuns * 100)}</strong>
              </p>
              <p className="mt-4 text-xs text-slate-500">
                Assumes future trades resemble these and do not depend on each other. If your losses come in clusters, real drawdowns can be deeper.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

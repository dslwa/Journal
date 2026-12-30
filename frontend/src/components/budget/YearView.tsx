import { Bar, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Budget } from '@/types/budget';
import { formatPln, monthLabel, spendingByName, yearRows, yearTotal } from '@/utils/budget';
import { formatPercent, plColor } from '@/utils/formatters';

const AXIS = { fontSize: 11, fill: '#9b9b9b' };
const cell = 'py-2 pl-4 text-right font-mono';
const share = (saved: number, goal: number) => (goal > 0 ? `${Math.floor((saved / goal) * 100)}%` : '–');

export default function YearView({ budget, year, onOpen }: { budget: Budget; year: number; onOpen: (month: string) => void }) {
  const rows = yearRows(budget, year);
  const total = yearTotal(rows);
  const spending = spendingByName(budget.months.filter(m => m.month.startsWith(String(year))));
  const chart = rows.map(r => ({ month: monthLabel(r.month, 'short').slice(0, 3), saved: r.saved, goal: r.goal || null }));

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-[13px]">
          <thead>
            <tr className="bg-black text-slate-100">
              <th className="py-2 pl-3 text-left font-semibold">Month</th>
              {['Goal', 'Income', 'Business', 'Personal', 'Set aside', '% of goal', 'Left over'].map(label => (
                <th key={label} className="py-2 pl-4 text-right font-semibold last:pr-3">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-primary">
            {rows.map(r => (
              <tr key={r.month} className={r.filled ? 'text-slate-300' : 'text-slate-600'}>
                <td className="py-2 pl-3"><button className="hover:underline" onClick={() => onOpen(r.month)}>{monthLabel(r.month).split(' ')[0]}</button></td>
                {r.filled ? (
                  <>
                    <td className={cell}>{r.goal ? formatPln(r.goal) : '–'}</td>
                    <td className={cell}>{formatPln(r.income)}</td>
                    <td className={cell}>{formatPln(r.business)}</td>
                    <td className={cell}>{formatPln(r.personal)}</td>
                    <td className={`${cell} text-slate-100`}>{formatPln(r.saved)}</td>
                    <td className={cell}>{share(r.saved, r.goal)}</td>
                    <td className={`${cell} pr-3 ${plColor(r.left)}`}>{formatPln(r.left)}</td>
                  </>
                ) : <td colSpan={7} className="py-2 pr-3 text-right">Nothing entered</td>}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-black font-semibold text-slate-100">
              <td className="py-2 pl-3">Year so far</td>
              <td className={cell}>{total.goal ? formatPln(total.goal) : '–'}</td>
              <td className={cell}>{formatPln(total.income)}</td>
              <td className={cell}>{formatPln(total.business)}</td>
              <td className={cell}>{formatPln(total.personal)}</td>
              <td className={cell}>{formatPln(total.saved)}</td>
              <td className={cell}>{share(total.saved, total.goal)}</td>
              <td className={`${cell} pr-3`}>{formatPln(total.left)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {total.months > 0 && (
        <div className="mt-10 grid gap-x-12 gap-y-10 xl:grid-cols-2">
          <section className="min-w-0">
            <h2 className="mb-1 text-sm font-semibold text-slate-100">Set aside each month</h2>
            <p className="mb-3 text-[13px] text-slate-400">
              {total.savingsRate == null ? '' : `${formatPercent(total.savingsRate)} of this year’s income. `}The dashed line is your goal.
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chart} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
                  <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={{ stroke: 'var(--color-border-light)' }} interval={0} />
                  <YAxis tick={AXIS} tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => v.toLocaleString('pl-PL')} />
                  <Tooltip
                    isAnimationActive={false} cursor={{ fill: '#ffffff0d' }}
                    contentStyle={{ background: 'var(--color-panel)', border: '1px solid var(--color-border-primary)', borderRadius: 4, fontSize: 12 }}
                    itemStyle={{ color: '#ededed', fontFamily: 'var(--font-mono)' }}
                    formatter={value => formatPln(Number(value))}
                  />
                  <Bar dataKey="saved" name="Set aside" fill="#c4c4c4" maxBarSize={32} isAnimationActive={false} />
                  <Line dataKey="goal" name="Goal" type="linear" stroke="#858585" strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="min-w-0">
            <h2 className="mb-3 text-sm font-semibold text-slate-100">Where the money went</h2>
            {spending.length === 0 ? <p className="text-[13px] text-slate-400">No expenses this year.</p> : (
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-border-light text-slate-400">
                    <th className="py-2 text-left font-medium">Expense</th>
                    <th className="py-2 pl-4 text-right font-medium">Average per month</th>
                    <th className="py-2 pl-4 text-right font-medium">Year</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary text-slate-300">
                  {spending.map(s => (
                    <tr key={s.section + s.name}>
                      <td className="py-1.5">{s.name}{s.section === 'BUSINESS' && <span className="ml-2 text-xs text-slate-500">business</span>}</td>
                      <td className="py-1.5 pl-4 text-right font-mono">{formatPln(s.total / total.months)}</td>
                      <td className="py-1.5 pl-4 text-right font-mono text-slate-100">{formatPln(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </>
  );
}

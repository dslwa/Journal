import { useMemo, useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Button from '@/components/ui/Button';
import Stat from '@/components/ui/Stat';
import type { Budget } from '@/types/budget';
import { formatPln, monthLabel, potSummaries, savingsHistory, yearRows, yearTotal, type PotSummary } from '@/utils/budget';
import { plColor } from '@/utils/formatters';
import PotForm from './PotForm';
import ProgressBar from './ProgressBar';

const AXIS = { fontSize: 11, fill: '#9b9b9b' };
const NEW: PotSummary = { id: null, name: '', opening: 0, target: null, values: [], putIn: 0, value: 0, valuedIn: null, gain: null, monthsLeft: null };

function timeLeft(months: number): string {
  if (months < 24) return `${months} ${months === 1 ? 'month' : 'months'}`;
  return `${(months / 12).toFixed(1)} years`;
}

export default function Savings({ budget, year, onSaved }: { budget: Budget; year: number; onSaved: () => Promise<void> }) {
  const pots = useMemo(() => potSummaries(budget), [budget]);
  const history = useMemo(() => savingsHistory(budget), [budget]);
  const goal = yearTotal(yearRows(budget, year));
  /** Name of the pot being edited, "" for a new one */
  const [editing, setEditing] = useState<string | null>(null);

  const putIn = pots.reduce((s, p) => s + p.putIn, 0);
  const value = pots.reduce((s, p) => s + p.value, 0);
  const valued = pots.filter(p => p.gain != null);
  const gain = valued.reduce((s, p) => s + p.gain!, 0);
  const done = async () => { await onSaved(); setEditing(null); };

  return (
    <>
      <dl className="mb-6 flex flex-wrap gap-x-14 gap-y-5">
        <Stat large label="Savings and investments" value={formatPln(value)} />
        <Stat large label="Put in" value={formatPln(putIn)} />
        <Stat large label="Gain" value={valued.length ? formatPln(gain) : '–'} tone={plColor(gain)}>
          {valued.length < pots.length && `${valued.length} of ${pots.length} places have a value entered`}
        </Stat>
      </dl>
      {goal.goal > 0 && <div className="mb-8 max-w-xl"><ProgressBar label={`Set aside in ${year}`} value={goal.saved} target={goal.goal} /></div>}

      {history.length > 1 && (
        <section className="mb-10">
          <h2 className="mb-1 text-sm font-semibold text-slate-100">Growth</h2>
          <p className="mb-3 text-[13px] text-slate-400">Solid: value. Dashed: money you put in.</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
                <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} minTickGap={40} tickFormatter={(m: string) => monthLabel(m, 'short')} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={64} domain={['auto', 'auto']} tickFormatter={(v: number) => v.toLocaleString('pl-PL')} />
                <Tooltip
                  isAnimationActive={false}
                  contentStyle={{ background: 'var(--color-panel)', border: '1px solid var(--color-border-primary)', borderRadius: 4, fontSize: 12 }}
                  itemStyle={{ color: '#ededed', fontFamily: 'var(--font-mono)' }}
                  labelFormatter={m => monthLabel(String(m))} formatter={v => formatPln(Number(v))}
                />
                <Line dataKey="putIn" name="Put in" type="linear" stroke="#858585" strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                <Line dataKey="value" name="Value" type="linear" stroke="#ededed" strokeWidth={1.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section aria-label="Places" className="max-w-4xl">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Where you keep it</h2>
          {editing !== '' && <Button variant="ghost" onClick={() => setEditing('')}>Add</Button>}
        </div>
        {editing === '' && <div className="border-t border-border-primary py-4"><PotForm pot={NEW} onDone={done} onCancel={() => setEditing(null)} /></div>}
        {pots.length === 0 && editing == null && (
          <p className="text-[13px] text-slate-400">Money you enter under “Savings and investments” in a month shows up here.</p>
        )}
        <ul className="divide-y divide-border-primary border-y border-border-primary">
          {pots.map(pot => (
            <li key={pot.name} className="py-4">
              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[13px]">
                <h3 className="text-sm font-medium text-slate-100">{pot.name}</h3>
                <span className="text-slate-400">Put in <span className="font-mono text-slate-200">{formatPln(pot.putIn)}</span></span>
                {pot.gain == null
                  ? <span className="text-slate-500">No value entered</span>
                  : <span className="text-slate-400">Gain <span className={`font-mono ${plColor(pot.gain)}`}>{formatPln(pot.gain)}</span> up to {monthLabel(pot.valuedIn!, 'short')}</span>}
                <span className="ml-auto font-mono text-base text-slate-100">{formatPln(pot.value)}</span>
                <button className="text-slate-400 hover:text-slate-100" aria-label={`Edit ${pot.name}`} onClick={() => setEditing(editing === pot.name ? null : pot.name)}>
                  {editing === pot.name ? 'Close' : 'Edit'}
                </button>
              </div>
              {pot.target && (
                <div className="mt-3 max-w-xl">
                  <ProgressBar label={pot.value >= pot.target ? 'Target reached' : pot.monthsLeft ? `About ${timeLeft(pot.monthsLeft)} left at your recent pace` : 'Target'} value={pot.value} target={pot.target} />
                </div>
              )}
              {editing === pot.name && <div className="mt-4"><PotForm pot={pot} onDone={done} onCancel={() => setEditing(null)} /></div>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Deposits after the last entered value are added to it.</p>
      </section>
    </>
  );
}

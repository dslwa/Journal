import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis } from 'recharts';
import type { Trade } from '@/types';
import { rDistribution } from '@/utils/breakdown';

const color = (r: number) => (r > 0 ? 'var(--color-success)' : r < 0 ? 'var(--color-danger)' : '#6b6b6b');

export default function RDistribution({ trades }: { trades: Trade[] }) {
  const data = rDistribution(trades);
  const total = data.reduce((sum, bucket) => sum + bucket.count, 0);

  return (
    <section className="min-w-0">
      <h2 className="mb-1 text-sm font-semibold text-slate-100">Results in R</h2>
      {total === 0 ? (
        <p className="text-[13px] text-slate-400">Needs trades with a stop loss.</p>
      ) : (
        <>
          <p className="mb-3 text-[13px] text-slate-400">Trades per result, rounded to whole R. {total} trades with a known stop.</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 18, right: 0, bottom: 0, left: 0 }}>
                <XAxis dataKey="label" interval={0} tick={{ fontSize: 11, fill: '#9b9b9b' }} tickLine={false} axisLine={{ stroke: 'var(--color-border-light)' }} />
                <Bar dataKey="count" maxBarSize={48} isAnimationActive={false}>
                  {data.map(bucket => <Cell key={bucket.r} fill={color(bucket.r)} />)}
                  <LabelList dataKey="count" position="top" fill="#c4c4c4" fontSize={11} fontFamily="var(--font-mono)" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
}

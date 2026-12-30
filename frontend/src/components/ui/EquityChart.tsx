import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { EquityCurvePoint } from '@/utils/analyticsCalculations';
import { formatCurrency } from '@/utils/formatters';

const AXIS = { fontSize: 11, fill: '#9b9b9b', fontFamily: 'var(--font-mono)' };

export default function EquityChart({ data }: { data: EquityCurvePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 40, bottom: 0, left: 0 }}>
        {/* Keyed by trade number: several trades can close on the same date */}
        <XAxis dataKey="trade" tick={AXIS} tickLine={false} axisLine={false} minTickGap={60}
          tickFormatter={(trade: number) => data[trade]?.date ?? ''} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={76} domain={['auto', 'auto']}
          tickFormatter={(v: number) => `$${v.toLocaleString('en-US')}`} />
        <ReferenceLine y={data[0]?.balance} stroke="var(--color-border-light)" />
        <Tooltip
          contentStyle={{ background: 'var(--color-panel)', border: '1px solid var(--color-border-primary)', borderRadius: 4, fontFamily: 'var(--font-mono)', fontSize: 12 }}
          labelFormatter={label => data[Number(label)]?.date ?? ''}
          formatter={value => [formatCurrency(Number(value)), 'Balance']}
        />
        <Line dataKey="balance" type="linear" stroke="#dcdcdc" strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

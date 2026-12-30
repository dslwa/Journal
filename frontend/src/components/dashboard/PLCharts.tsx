import { useId } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { PLPoint } from '@/utils/dashboardStats';
import { formatCurrency } from '@/utils/formatters';

const UP = 'var(--color-success)';
const DOWN = 'var(--color-danger)';
const TICK = { fontSize: 10, fill: '#9b9b9b' };

const yAxis = {
  tick: TICK, tickLine: false, axisLine: false, width: 44, tickCount: 5,
  tickFormatter: (v: number) => v.toLocaleString('en-US', { notation: Math.abs(v) >= 10000 ? 'compact' : 'standard' }),
};

const tooltip = {
  isAnimationActive: false,
  cursor: { fill: '#ffffff0d', stroke: '#ffffff26' },
  contentStyle: {
    background: 'var(--color-surface-secondary)', border: '1px solid var(--color-border-light)',
    borderRadius: 4, fontSize: 12, padding: '4px 8px',
  },
  itemStyle: { color: '#ededed', fontFamily: 'var(--font-mono)' },
  labelStyle: { color: '#9b9b9b' },
  formatter: (value: unknown) => [formatCurrency(Number(value)), 'P&L'] as [string, string],
};

const grid = <CartesianGrid vertical={false} stroke="var(--color-border-primary)" />;
const zero = <ReferenceLine y={0} stroke="#6b6b6b" />;

export function PLBars({ data, slanted = false }: { data: PLPoint[]; slanted?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
        {grid}
        <XAxis
          dataKey="label" tickLine={false} axisLine={false}
          {...(slanted
            ? { tick: { ...TICK, textAnchor: 'end' }, angle: -40, height: 52, interval: 0, tickFormatter: shorten }
            : { tick: TICK, height: 18, minTickGap: 14 })}
        />
        <YAxis {...yAxis} />
        <Tooltip {...tooltip} />
        {zero}
        <Bar dataKey="pl" maxBarSize={22} isAnimationActive={false}>
          {data.map(point => <Cell key={point.label} fill={point.pl >= 0 ? UP : DOWN} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Running total, green above zero and red below. */
export function CumulativeChart({ data }: { data: PLPoint[] }) {
  const id = useId();
  const max = Math.max(...data.map(d => d.pl));
  const min = Math.min(...data.map(d => d.pl));
  const crossesZero = max > 0 && min < 0;
  const split = crossesZero ? max / (max - min) : 0;
  const solid = min < 0 ? DOWN : UP;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset={split} stopColor={UP} />
            <stop offset={split} stopColor={DOWN} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} height={18} minTickGap={40} />
        <YAxis {...yAxis} />
        <Tooltip {...tooltip} />
        {zero}
        <Area
          dataKey="pl" type="linear" baseValue={0} isAnimationActive={false}
          stroke={crossesZero ? `url(#${id})` : solid} strokeWidth={1.5}
          fill={crossesZero ? `url(#${id})` : solid} fillOpacity={0.16}
          dot={data.length === 1}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function shorten(label: string): string {
  return label.length > 10 ? `${label.slice(0, 9)}…` : label;
}

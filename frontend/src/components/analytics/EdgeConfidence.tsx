import type { Trade } from '@/types';
import { formatCurrency } from '@/utils/formatters';
import { confidence, MIN_SAMPLE, type Confidence } from '@/utils/riskStatistics';

function verdict({ count, low, high, needed }: Confidence): string {
  if (count < MIN_SAMPLE) return `Only ${count} trades. Too few to tell.`;
  if (low > 0) return 'The whole range is above zero, so luck alone is an unlikely explanation.';
  if (high < 0) return 'The whole range is below zero. These trades lose money on average.';
  const more = needed ? ` If the average holds, it takes about ${needed.toLocaleString('en-US')} trades to be sure.` : '';
  return `The range includes zero, so this could still be luck.${more}`;
}

export default function EdgeConfidence({ trades }: { trades: Trade[] }) {
  const c = confidence(trades);
  if (!c) return null;

  const format = (v: number) => (c.unit === 'R' ? `${v > 0 ? '+' : ''}${v.toFixed(2)}R` : formatCurrency(v, true));
  const min = Math.min(0, c.low), max = Math.max(0, c.high);
  const position = (v: number) => `${max > min ? ((v - min) / (max - min)) * 100 : 50}%`;

  return (
    <section aria-label="Average trade">
      <h2 className="mb-1 text-sm font-semibold text-slate-100">Is the average trade really profitable?</h2>
      <p className="max-w-2xl text-[13px] text-slate-400">{verdict(c)}</p>
      <div className="mt-5 max-w-2xl">
        <div className="relative h-6">
          <div className="absolute inset-x-0 top-1/2 h-px bg-border-primary" />
          <div className="absolute top-1/2 h-1 -translate-y-1/2 bg-slate-400" style={{ left: position(c.low), right: `calc(100% - ${position(c.high)})` }} />
          <div className="absolute inset-y-0 w-px bg-slate-100" style={{ left: position(0) }} title="Zero" />
          <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-100" style={{ left: position(c.mean) }} />
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-2 text-[13px]">
          <div className="flex gap-2"><dt className="text-slate-400">Average</dt><dd className="font-mono text-slate-100">{format(c.mean)}</dd></div>
          <div className="flex gap-2"><dt className="text-slate-400">Likely range (95%)</dt><dd className="font-mono text-slate-100">{format(c.low)} to {format(c.high)}</dd></div>
          <div className="flex gap-2"><dt className="text-slate-400">Trades</dt><dd className="font-mono text-slate-100">{c.count}</dd></div>
        </dl>
      </div>
      <p className="mt-3 max-w-2xl text-xs text-slate-500">
        The vertical line is zero. If you picked these settings because they tested best, the real average is probably lower.
      </p>
    </section>
  );
}

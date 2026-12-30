import PLBadge from '@/components/ui/PLBadge';
import type { Trade } from '@/types';
import { breakdown, DIMENSIONS, mistakeCost } from '@/utils/breakdown';

const BY_MISTAKE = DIMENSIONS.find(d => d.id === 'mistake')!;

export default function MistakeCost({ trades }: { trades: Trade[] }) {
  const { count, pl, cleanPL } = mistakeCost(trades);
  const rows = breakdown(trades, BY_MISTAKE).reverse(); // most expensive first

  return (
    <section className="min-w-0">
      <h2 className="mb-1 text-sm font-semibold text-slate-100">Cost of mistakes</h2>
      {count === 0 ? (
        <p className="text-[13px] text-slate-400">Mark mistakes in the review on a trade’s page to see what they cost you.</p>
      ) : (
        <>
          <p className="mb-3 text-[13px] text-slate-400">
            {count} {count === 1 ? 'trade' : 'trades'} with a mistake made <PLBadge amount={pl} />. All others made <PLBadge amount={cleanPL} />.
          </p>
          <ul className="divide-y divide-border-primary border-t border-border-light text-[13px]">
            {rows.map(row => (
              <li key={row.label} className="flex items-center gap-4 py-1.5">
                <span className="truncate text-slate-100">{row.label}</span>
                <span className="ml-auto shrink-0 font-mono text-slate-400">{row.total}×</span>
                <span className="w-28 shrink-0 text-right"><PLBadge amount={row.pl} /></span>
              </li>
            ))}
          </ul>
          {rows.length > 1 && <p className="mt-2 text-xs text-slate-500">A trade with several mistakes counts under each.</p>}
        </>
      )}
    </section>
  );
}

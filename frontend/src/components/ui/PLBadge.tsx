import { formatCurrency } from '@/utils/formatters';

export default function PLBadge({ amount }: { amount: number }) {
  const tone = amount > 0
    ? 'border-success/40 bg-success/10 text-success'
    : amount < 0
      ? 'border-danger/40 bg-danger/10 text-danger'
      : 'border-border-light text-slate-300';
  return (
    <span className={`inline-block rounded-md border px-1.5 font-mono text-xs leading-5 whitespace-nowrap ${tone}`}>
      {formatCurrency(amount)}
    </span>
  );
}

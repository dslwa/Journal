import { formatPln } from '@/utils/budget';

export default function ProgressBar({ label, value, target }: { label: string; value: number; target: number }) {
  const percent = target > 0 ? (value / target) * 100 : 0;
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-[13px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono text-slate-100">{Math.floor(percent)}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, Math.min(100, Math.floor(percent)))} className="h-1.5 bg-surface-secondary">
        <div className="h-full bg-slate-200" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
      </div>
      <p className="mt-1.5 font-mono text-xs text-slate-400">{formatPln(value)} of {formatPln(target)}</p>
    </div>
  );
}

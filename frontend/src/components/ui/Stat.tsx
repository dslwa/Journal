import type { ReactNode } from 'react';

/** Use inside a <dl>. */
export default function Stat({ label, value, tone = 'text-slate-100', large = false, children }: {
  label: string; value: string; tone?: string; large?: boolean; children?: ReactNode;
}) {
  return (
    <div>
      <dt className="text-[13px] text-slate-400">{label}</dt>
      <dd className={`font-mono font-medium mt-1 ${large ? 'text-2xl' : 'text-base'} ${tone}`}>{value}</dd>
      {children && <dd className="text-xs text-slate-500 mt-1">{children}</dd>}
    </div>
  );
}

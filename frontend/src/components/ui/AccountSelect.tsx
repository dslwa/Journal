import type { Account, UUID } from '@/types';

interface Props {
  accounts: Account[];
  value: UUID | null;
  onChange: (id: UUID | null) => void;
}

/** Hidden until there is something to choose from. */
export default function AccountSelect({ accounts, value, onChange }: Props) {
  if (accounts.length === 0) return null;
  return (
    <select
      aria-label="Account"
      className="h-8 max-w-60 rounded-md border border-border-primary bg-panel px-2.5 text-[13px] text-slate-100 outline-none focus-visible:border-slate-400"
      value={value ?? ''}
      onChange={e => onChange(e.target.value || null)}
    >
      <option value="">Main account</option>
      {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  );
}

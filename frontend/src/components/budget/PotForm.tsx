import { useState, type FormEvent } from 'react';
import { apiDeletePot, apiSavePot } from '@/api/client';
import Button from '@/components/ui/Button';
import { useConfirm } from '@/contexts/ConfirmContext';
import { useToast } from '@/contexts/ToastContext';
import { formatPln, monthLabel, parseAmount, type PotSummary } from '@/utils/budget';
import { nowLocal } from '@/utils/formatters';

const inputCls = `h-9 w-full rounded-md border border-border-primary bg-panel px-3 text-sm text-slate-100
  outline-none focus-visible:border-slate-400 aria-invalid:border-warning`;
const toText = (amount: number | null) => (amount ? String(amount).replace('.', ',') : '');
/** Undefined when the text is not an amount. */
const optional = (text: string) => (text.trim() ? parseAmount(text) ?? undefined : null);

export default function PotForm({ pot, onDone, onCancel }: { pot: PotSummary; onDone: () => Promise<void>; onCancel: () => void }) {
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const isNew = !pot.name;
  const [name, setName] = useState(pot.name);
  const [opening, setOpening] = useState(toText(pot.opening));
  const [target, setTarget] = useState(toText(pot.target));
  const [values, setValues] = useState(pot.values);
  const [month, setMonth] = useState(nowLocal().slice(0, 7));
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const openingAmount = optional(opening), targetAmount = optional(target), newValue = optional(amount);
  const targetValid = targetAmount !== undefined && (targetAmount == null || targetAmount > 0);
  const valueValid = newValue !== undefined && (newValue == null || (newValue >= 0 && /^\d{4}-\d{2}$/.test(month)));
  const valid = Boolean(name.trim()) && openingAmount !== undefined && targetValid && valueValid;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      await apiSavePot({
        name: name.trim(), opening: openingAmount ?? 0, target: targetAmount ?? null,
        values: newValue == null ? values : [...values.filter(v => v.month !== month), { month, amount: newValue }],
      });
      showToast('Saved');
      await onDone();
    } catch { showToast('Failed to save', 'error'); setSaving(false); }
  };

  const remove = async () => {
    if (!pot.id || !await confirm({
      title: `Clear details of ${pot.name}?`, message: 'This removes its starting amount, target and entered values. Deposits in your months stay.',
      confirmText: 'Clear', confirmVariant: 'danger',
    })) return;
    try { await apiDeletePot(pot.id); showToast('Details cleared'); await onDone(); }
    catch { showToast('Failed to clear details', 'error'); }
  };

  const label = (text: string) => <span className="mb-1.5 block text-[13px] text-slate-400">{text}</span>;

  return (
    <form className="rounded-md bg-panel/60 p-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        {isNew && <label className="sm:col-span-2">{label('Name, the same as in your months')}<input className={inputCls} maxLength={80} autoFocus value={name} onChange={e => setName(e.target.value)} /></label>}
        <label>{label('Already there before the first month, zł')}<input className={inputCls} inputMode="decimal" placeholder="0" aria-invalid={openingAmount === undefined} value={opening} onChange={e => setOpening(e.target.value)} /></label>
        <label>{label('Target, zł')}<input className={inputCls} inputMode="decimal" placeholder="None" aria-invalid={!targetValid} value={target} onChange={e => setTarget(e.target.value)} /></label>
        <label>{label('Worth now or at the end of a month, zł')}<input className={inputCls} inputMode="decimal" aria-invalid={!valueValid} value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label>{label('Month of that value')}<input className={`${inputCls} [color-scheme:dark]`} type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>
      </div>
      {values.length > 0 && (
        <ul aria-label="Entered values" className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-slate-400">
          {values.map(v => (
            <li key={v.month}>
              {monthLabel(v.month, 'short')} <span className="font-mono text-slate-200">{formatPln(v.amount)}</span>
              <button type="button" className="ml-1 px-1 hover:text-slate-100" aria-label={`Remove value of ${monthLabel(v.month)}`} onClick={() => setValues(values.filter(x => x !== v))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex gap-1">
        <Button type="submit" disabled={!valid || saving}>{saving ? 'Saving...' : 'Save'}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        {pot.id && <Button variant="ghost" className="ml-auto" onClick={remove}>Clear details</Button>}
      </div>
    </form>
  );
}

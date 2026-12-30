import { useState } from 'react';
import { apiSaveBudgetMonth } from '@/api/client';
import Button from '@/components/ui/Button';
import { useToast } from '@/contexts/ToastContext';
import type { Budget, BudgetEntry, BudgetSection } from '@/types/budget';
import { formatPln, goalFor, nameKey, parseAmount, SECTIONS, summarize } from '@/utils/budget';
import { formatPercent, plColor } from '@/utils/formatters';
import ProgressBar from './ProgressBar';

interface Line { id: number; name: string; amount: string }
type Lines = Record<BudgetSection, Line[]>;

let nextId = 0;
const line = (name = '', amount = ''): Line => ({ id: nextId++, name, amount });
const isBlank = (l: Line) => !l.name.trim() && !l.amount.trim();
const toText = (amount: number) => (Number.isInteger(amount) ? String(amount) : amount.toFixed(2)).replace('.', ',');

/** Every table ends with one empty line to type in. */
const withBlank = (lines: Line[]) => (lines.length && isBlank(lines[lines.length - 1]) ? lines : [...lines, line()]);

function linesOf(entries: BudgetEntry[], amounts = true): Lines {
  const of = (section: BudgetSection) =>
    withBlank(entries.filter(e => e.section === section).map(e => line(e.name, amounts ? toText(e.amount) : '')));
  return { INCOME: of('INCOME'), BUSINESS: of('BUSINESS'), PERSONAL: of('PERSONAL'), SAVING: of('SAVING') };
}

/** A name without an amount counts as zero; an amount needs a name. */
const isValid = (l: Line) => isBlank(l) || (Boolean(l.name.trim()) && (!l.amount.trim() || parseAmount(l.amount) != null));

export default function MonthEditor({ month, budget, dirty, onDirty, onSaved }: {
  month: string; budget: Budget; dirty: boolean; onDirty: (dirty: boolean) => void; onSaved: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const saved = budget.months.find(m => m.month === month)?.entries ?? [];
  const savedGoal = goalFor(budget.goals, month);
  const previous = budget.months.filter(m => m.month < month && m.entries.length).at(-1);
  const [lines, setLines] = useState<Lines>(() => linesOf(saved));
  const [goal, setGoal] = useState(() => (savedGoal ? toText(savedGoal) : ''));
  const [saving, setSaving] = useState(false);

  const all = SECTIONS.flatMap(({ id }) => lines[id].map(l => ({ ...l, section: id })));
  const entries = all.filter(l => l.name.trim()).map((l): BudgetEntry => ({ section: l.section, name: l.name.trim(), amount: parseAmount(l.amount) ?? 0 }));
  const summary = summarize(entries);
  const goalAmount = goal.trim() ? parseAmount(goal) : 0;
  const goalValid = goalAmount != null && goalAmount >= 0;
  const valid = goalValid && all.every(isValid);

  const change = (section: BudgetSection, id: number, patch: Partial<Line>) => {
    setLines(current => ({ ...current, [section]: withBlank(current[section].map(l => (l.id === id ? { ...l, ...patch } : l))) }));
    onDirty(true);
  };
  const remove = (section: BudgetSection, id: number) => {
    setLines(current => ({ ...current, [section]: withBlank(current[section].filter(l => l.id !== id)) }));
    onDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiSaveBudgetMonth(month, { entries, goal: goalAmount === savedGoal ? null : goalAmount });
      onDirty(false);
      await onSaved();
      showToast('Month saved');
    } catch { showToast('Failed to save the month', 'error'); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={e => { e.preventDefault(); if (valid && dirty && !saving) save(); }}>
      {entries.length === 0 && previous && (
        <p className="mb-5 text-[13px] text-slate-400">
          Nothing here yet.{' '}
          <button type="button" className="text-slate-200 underline underline-offset-2 hover:text-white" onClick={() => { setLines(linesOf(previous.entries, false)); onDirty(true); }}>
            Use the names from the previous month
          </button>
        </p>
      )}
      <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-[repeat(4,minmax(0,1fr))_250px]">
        {SECTIONS.map(({ id, label }) => (
          <Table key={id} section={id} label={label} lines={lines[id]} budget={budget}
            total={{ INCOME: summary.income, BUSINESS: summary.business, PERSONAL: summary.personal, SAVING: summary.saved }[id]}
            onChange={(lineId, patch) => change(id, lineId, patch)} onRemove={lineId => remove(id, lineId)} />
        ))}

        <section aria-label="Summary" className="rounded-md border border-border-primary bg-panel p-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] text-slate-400">Goal to set aside each month, zł</span>
            <input
              inputMode="decimal" value={goal} aria-invalid={!goalValid} onChange={e => { setGoal(e.target.value); onDirty(true); }}
              className="h-9 w-full rounded-md border border-border-primary bg-surface px-3 text-right font-mono text-sm text-slate-100 outline-none focus-visible:border-slate-400 aria-invalid:border-warning"
            />
          </label>
          <p className="mt-1.5 text-xs text-slate-500">Applies from this month until you change it.</p>
          {goalAmount ? (
            <div className="mt-4">
              <ProgressBar label="Goal reached" value={summary.saved} target={goalAmount} />
            </div>
          ) : null}
          <dl className="mt-4 space-y-2 border-t border-border-primary pt-4 text-[13px]">
            <Row label="Income" value={formatPln(summary.income)} />
            <Row label="Business expenses" value={formatPln(summary.business)} />
            <Row label="Personal expenses" value={formatPln(summary.personal)} />
            <Row label="Set aside" value={formatPln(summary.saved)} />
            <Row label="Share of income set aside" value={summary.savingsRate == null ? '–' : formatPercent(summary.savingsRate)} />
          </dl>
          <dl className="mt-3 border-t border-border-light pt-3 text-sm font-medium">
            <Row label="Left over" value={formatPln(summary.left)} tone={plColor(summary.left)} />
          </dl>
          <Button type="submit" className="mt-5 w-full" disabled={!dirty || !valid || saving}>{saving ? 'Saving...' : 'Save month'}</Button>
          {!valid && <p role="alert" className="mt-2 text-xs text-warning">Fix the marked fields. Every amount needs a name and looks like 1234,56.</p>}
        </section>
      </div>
    </form>
  );
}

function Row({ label, value, tone = 'text-slate-100' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-400">{label}</dt>
      <dd className={`font-mono whitespace-nowrap ${tone}`}>{value}</dd>
    </div>
  );
}

const field = 'h-8 min-w-0 bg-transparent text-[13px] text-slate-100 outline-none placeholder:text-slate-600 focus-visible:bg-surface-secondary';

function Table({ section, label, lines, total, budget, onChange, onRemove }: {
  section: BudgetSection; label: string; lines: Line[]; total: number; budget: Budget;
  onChange: (id: number, patch: Partial<Line>) => void; onRemove: (id: number) => void;
}) {
  const listId = `budget-names-${section}`;
  const used = new Set(lines.map(l => nameKey(l.name)));
  const known = new Map(budget.months.flatMap(m => m.entries).filter(e => e.section === section).map(e => [nameKey(e.name), e.name]));
  if (section === 'SAVING') budget.pots.forEach(p => known.set(nameKey(p.name), p.name));

  return (
    <section aria-label={label} className="min-w-0 overflow-hidden rounded-md border border-border-primary">
      <h2 className="bg-black px-3 py-2 text-[13px] font-semibold text-slate-100">{label}</h2>
      <datalist id={listId}>{[...known].filter(([key]) => !used.has(key)).map(([key, name]) => <option key={key} value={name} />)}</datalist>
      <ul className="divide-y divide-border-primary bg-panel">
        {lines.map(l => (
          <li key={l.id} className="group flex items-center">
            <input className={`${field} flex-1 pl-3 [&::-webkit-calendar-picker-indicator]:hidden!`} title={l.name} list={listId} maxLength={80} placeholder="Name" aria-label={`${label}: name`}
              aria-invalid={!l.name.trim() && !isBlank(l)} value={l.name} onChange={e => onChange(l.id, { name: e.target.value })} />
            <input className={`${field} w-20 text-right font-mono ${isValid(l) ? '' : 'text-warning!'}`} inputMode="decimal" placeholder="0" aria-label={`${label}: amount`}
              aria-invalid={!isValid(l)} value={l.amount} onChange={e => onChange(l.id, { amount: e.target.value })} />
            <button type="button" aria-label={`Remove ${l.name || 'line'}`} disabled={isBlank(l)}
              className="h-8 w-6 shrink-0 text-slate-500 opacity-0 hover:text-slate-100 focus-visible:opacity-100 group-hover:opacity-100 disabled:invisible" onClick={() => onRemove(l.id)}>×</button>
          </li>
        ))}
      </ul>
      <div className="flex justify-between gap-3 border-t border-border-light bg-black py-2 pl-3 pr-6 text-[13px] font-semibold text-slate-100">
        <span>Total</span><span className="font-mono">{formatPln(total)}</span>
      </div>
    </section>
  );
}

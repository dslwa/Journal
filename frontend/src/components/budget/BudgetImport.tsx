import { useMemo, useState, type ChangeEvent } from 'react';
import { apiImportBudget } from '@/api/client';
import Button from '@/components/ui/Button';
import { useConfirm } from '@/contexts/ConfirmContext';
import { useToast } from '@/contexts/ToastContext';
import type { Budget, BudgetSection } from '@/types/budget';
import { formatPln, SECTIONS, summarize } from '@/utils/budget';
import { applyNames, readBudget, type Sheet } from '@/utils/budgetImport';
import { nowLocal } from '@/utils/formatters';

const inputCls = 'h-9 rounded-md border border-border-primary bg-panel px-3 text-sm text-slate-100 outline-none focus-visible:border-slate-400';
const SPENDING = SECTIONS.filter(s => s.id !== 'INCOME');

export default function BudgetImport({ budget, onDone }: { budget: Budget; onDone: (year: number) => Promise<void> }) {
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [year, setYear] = useState('');
  const [chosen, setChosen] = useState<Record<string, BudgetSection>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const yearNumber = /^20\d\d$/.test(year) ? Number(year) : null;
  const file = useMemo(() => (sheets ? readBudget(sheets, yearNumber ?? 2000) : null), [sheets, yearNumber]);
  const names = useMemo(() => file?.names.map(n => ({ ...n, section: chosen[n.key] ?? n.section })) ?? [], [file, chosen]);
  const months = useMemo(() => (file ? applyNames(file.months, names) : []), [file, names]);
  const summary = summarize(months.flatMap(m => m.entries));

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setSheets(null); setError(''); setChosen({});
    try {
      const { default: readExcelFile } = await import('read-excel-file/browser');
      const read = await readExcelFile(picked).catch(() => { throw new Error('This is not an XLSX file.'); }) as Sheet[];
      const found = readBudget(read, 2000); // validate before showing anything
      setSheets(read);
      setYear(String(found.year ?? nowLocal().slice(0, 4)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not read this file.');
    }
  };

  const submit = async () => {
    if (!file || !yearNumber) return;
    const replaced = months.filter(m => budget.months.some(b => b.month === m.month && b.entries.length)).length;
    if (replaced && !await confirm({
      title: 'Replace existing months?', message: `${replaced} of these months already have entries in ${year}. The file replaces them.`,
      confirmText: 'Replace', confirmVariant: 'danger',
    })) return;
    setBusy(true);
    try {
      await apiImportBudget({ year: yearNumber, months, goals: file.goals });
      showToast(`Imported ${months.length} months`);
      await onDone(yearNumber);
    } catch { showToast('Import failed, nothing was saved', 'error'); setBusy(false); }
  };

  return (
    <div className="max-w-4xl">
      <p className="mb-4 text-sm text-slate-400">A yearly budget workbook (XLSX) with one sheet per month, including files exported from here.</p>
      <input type="file" accept=".xlsx" aria-label="Budget file" onChange={pick}
        className="block w-full text-sm text-slate-400 file:mr-3 file:rounded-md file:border file:border-solid file:border-border-light file:bg-surface-secondary file:px-3.5 file:py-2 file:text-sm file:font-medium file:text-slate-100" />
      {error && <p role="alert" className="mt-3 text-sm text-slate-100">{error}</p>}

      {file && (
        <section className="mt-6 border-t border-border-primary pt-6">
          <label className="flex items-center gap-3 text-sm text-slate-300">
            Year <input className={`${inputCls} w-24 font-mono`} inputMode="numeric" maxLength={4} value={year} aria-invalid={!yearNumber} onChange={e => setYear(e.target.value)} />
            <span className="text-[13px] text-slate-400">{months.length} months found</span>
          </label>

          <h2 className="mt-8 mb-1 text-sm font-semibold text-slate-100">What is what</h2>
          <p className="mb-3 text-[13px] text-slate-400">Money sent to a broker is not spent, so it goes to savings and investments. Change anything that is wrong; it applies to all months.</p>
          <ul className="divide-y divide-border-primary border-y border-border-primary">
            {names.filter(n => n.section !== 'INCOME').map(n => (
              <li key={n.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5 text-[13px]">
                <span className="min-w-40 flex-1 text-slate-100">{n.name}</span>
                <span className="w-32 text-right font-mono text-slate-300">{formatPln(n.total)}</span>
                <select className={`${inputCls} h-8 w-56`} aria-label={`Section of ${n.name}`} value={n.section} onChange={e => setChosen({ ...chosen, [n.key]: e.target.value as BudgetSection })}>
                  {SPENDING.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </li>
            ))}
          </ul>

          <dl aria-label="Import totals" className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-[13px]">
            {([['Income', summary.income], ['Business', summary.business], ['Personal', summary.personal], ['Set aside', summary.saved], ['Left over', summary.left]] as const).map(([label, amount]) => (
              <div key={label} className="flex gap-2"><dt className="text-slate-400">{label}</dt><dd className="font-mono text-slate-100">{formatPln(amount)}</dd></div>
            ))}
          </dl>
          <Button className="mt-6" disabled={!yearNumber || busy} onClick={submit}>{busy ? 'Importing...' : `Import ${months.length} months`}</Button>
        </section>
      )}
    </div>
  );
}

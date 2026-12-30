import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiGetBudget } from '@/api/client';
import BudgetImport from '@/components/budget/BudgetImport';
import MonthEditor from '@/components/budget/MonthEditor';
import Savings from '@/components/budget/Savings';
import YearView from '@/components/budget/YearView';
import Layout from '@/components/layout/Layout';
import Button from '@/components/ui/Button';
import { useConfirm } from '@/contexts/ConfirmContext';
import { useToast } from '@/contexts/ToastContext';
import type { Budget } from '@/types/budget';
import { addMonths, monthLabel } from '@/utils/budget';
import { nowLocal } from '@/utils/formatters';

const TABS = [['month', 'Month'], ['year', 'Year'], ['savings', 'Savings']] as const;

export default function BudgetPage() {
  const [params, setParams] = useSearchParams();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [budget, setBudget] = useState<Budget | null>(null);
  const [failed, setFailed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const tab = TABS.find(([id]) => id === params.get('tab'))?.[0] ?? 'month';
  const requested = params.get('month') ?? '';
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(requested) ? requested : nowLocal().slice(0, 7);
  const year = Number(month.slice(0, 4));

  const reload = useCallback(() =>
    apiGetBudget()
      .then(res => { setBudget(res.data); setFailed(false); })
      .catch(() => setFailed(true)), []);

  useEffect(() => { reload(); }, [reload]);

  /** Runs `go` unless the user wants to keep unsaved changes. */
  const leave = async (go: () => void) => {
    if (dirty && !await confirm({ title: 'Discard changes?', message: `Your changes to ${monthLabel(month)} are not saved.`, confirmText: 'Discard', confirmVariant: 'danger' })) return;
    setDirty(false);
    go();
  };
  const show = (next: { tab?: string; month?: string }) =>
    leave(() => { setImporting(false); setParams({ tab: next.tab ?? tab, month: next.month ?? month }, { replace: true }); });

  const exportYear = async () => {
    if (!budget) return;
    setExporting(true);
    try {
      const [{ default: writeExcelFile }, { budgetSheets, exportName }] = await Promise.all([
        import('write-excel-file/browser'), import('@/utils/budgetExport'),
      ]);
      await writeExcelFile(budgetSheets(budget, year), { fontFamily: 'Montserrat', fontSize: 9 }).toFile(exportName(year));
    } catch { showToast('Export failed', 'error'); }
    finally { setExporting(false); }
  };

  const step = tab === 'year' ? 12 : 1;
  const stepName = tab === 'year' ? 'year' : 'month';
  const arrow = 'grid size-8 place-items-center rounded-md border border-border-primary text-slate-300 hover:bg-surface-secondary';

  return (
    <Layout>
      <header className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="text-xl font-semibold text-slate-100">Budget</h1>
        {tab !== 'savings' && !importing && (
          <div className="flex items-center gap-2">
            <button className={arrow} aria-label={`Previous ${stepName}`} onClick={() => show({ month: addMonths(month, -step) })}>‹</button>
            <span className="min-w-36 text-center text-sm font-medium text-slate-100">{tab === 'year' ? year : monthLabel(month)}</span>
            <button className={arrow} aria-label={`Next ${stepName}`} onClick={() => show({ month: addMonths(month, step) })}>›</button>
          </div>
        )}
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" onClick={() => leave(() => setImporting(open => !open))}>{importing ? 'Close import' : 'Import'}</Button>
          <Button variant="ghost" disabled={!budget || exporting || dirty} title={dirty ? 'Save your changes first' : undefined} onClick={exportYear}>
            {exporting ? 'Exporting...' : `Export ${year}`}
          </Button>
        </div>
      </header>

      {!budget ? (
        failed
          ? <p className="text-slate-300">Could not load the budget. <Button variant="ghost" onClick={reload}>Try again</Button></p>
          : <div className="h-[300px] animate-pulse rounded-md bg-panel" />
      ) : importing ? (
        <BudgetImport budget={budget} onDone={async imported => {
          await reload();
          setImporting(false);
          setParams({ tab: 'year', month: `${imported}-01` }, { replace: true });
        }} />
      ) : (
        <>
          <nav aria-label="Budget views" className="mb-6 flex gap-6 border-b border-border-primary">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                aria-current={id === tab ? 'page' : undefined}
                className={`-mb-px border-b-2 pb-2 text-sm ${id === tab ? 'border-slate-200 text-slate-100' : 'border-transparent text-slate-400 hover:text-slate-100'}`}
                onClick={() => { if (id !== tab) show({ tab: id }); }}
              >
                {label}
              </button>
            ))}
          </nav>
          {tab === 'month' && <MonthEditor key={month} month={month} budget={budget} dirty={dirty} onDirty={setDirty} onSaved={reload} />}
          {tab === 'year' && <YearView budget={budget} year={year} onOpen={m => show({ tab: 'month', month: m })} />}
          {tab === 'savings' && <Savings budget={budget} year={year} onSaved={reload} />}
        </>
      )}
    </Layout>
  );
}

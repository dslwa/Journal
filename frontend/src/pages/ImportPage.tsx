import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiDeleteAccount, apiImportTrades, apiListAccounts } from '@/api/client';
import Layout from '@/components/layout/Layout';
import Button from '@/components/ui/Button';
import DataTable, { type Column } from '@/components/ui/DataTable';
import PLBadge from '@/components/ui/PLBadge';
import { useConfirm } from '@/contexts/ConfirmContext';
import { useToast } from '@/contexts/ToastContext';
import { storeAccount } from '@/hooks/useAccountTrades';
import type { Account } from '@/types';
import { parseCsv } from '@/utils/csv';
import { readForexTester, type ImportedTrade, type ImportPreview } from '@/utils/forexTesterImport';
import { formatCurrency, formatPrice } from '@/utils/formatters';
import { calculatePL, isClosedTrade, realizedR } from '@/utils/tradeCalculations';

const PREVIEW_ROWS = 10;

const inputCls = `h-9 w-full bg-panel border border-border-primary text-slate-100 px-3 rounded-md text-sm
  outline-none focus-visible:border-slate-400`;

const COLUMNS: Column<ImportedTrade>[] = [
  { id: 'date', label: 'Opened', sortValue: t => t.openedAt, render: t => <span className="font-mono text-slate-400">{t.openedAt.slice(0, 16).replace('T', ' ')}</span> },
  { id: 'ticker', label: 'Ticker', render: t => t.ticker },
  { id: 'direction', label: 'Direction', render: t => (t.direction === 'LONG' ? 'Long' : 'Short') },
  { id: 'size', label: 'Size', numeric: true, render: t => t.positionSize?.toLocaleString('en-US') },
  { id: 'entry', label: 'Entry', numeric: true, render: t => formatPrice(t.entryPrice) },
  { id: 'exit', label: 'Exit', numeric: true, render: t => formatPrice(t.exitPrice) },
  { id: 'stop', label: 'Stop', numeric: true, render: t => formatPrice(t.stopLoss ?? null) },
  { id: 'r', label: 'R', numeric: true, render: t => realizedR(t)?.toFixed(2) ?? '–' },
  { id: 'pl', label: 'P&L', numeric: true, render: t => (isClosedTrade(t) ? <PLBadge amount={calculatePL(t)} /> : 'Open') },
];

async function readCells(file: File): Promise<string[][]> {
  if (!/\.xlsx$/i.test(file.name)) return parseCsv((await file.text()).replace(/^\uFEFF/, ''));
  const { readSheet } = await import('read-excel-file/browser');
  const rows = await readSheet(file);
  return rows.map(row => row.map(cell => (cell == null ? '' : String(cell))));
}

/** "Terminal_My project_26-12-2026_19-11.xlsx" → "My project" */
function projectName(filename: string): string {
  return filename
    .replace(/\.\w+$/, '')
    .replace(/^Terminal_/, '')
    .replace(/_\d{2}-\d{2}-\d{4}_\d{2}-\d{2}.*$/, '')
    .slice(0, 80);
}

export default function ImportPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cells, setCells] = useState<string[][] | null>(null);
  const [fileError, setFileError] = useState('');
  const [utc, setUtc] = useState(true);
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [commission, setCommission] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiListAccounts().then(res => setAccounts(res.data)).catch(() => showToast('Failed to load accounts', 'error'));
  }, [showToast]);

  const preview = useMemo((): ImportPreview | null => (cells ? readForexTester(cells, utc, Math.max(0, Number(commission) || 0)) : null), [cells, utc, commission]);
  const existing = accounts.find(a => a.name === name.trim());
  const total = preview?.trades.reduce((sum, t) => sum + calculatePL(t), 0) ?? 0;
  const canImport = Boolean(preview?.trades.length && name.trim() && (existing || Number(balance) > 0));

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCells(null);
    setFileError('');
    try {
      const read = await readCells(file);
      const { deposit, trades } = readForexTester(read, utc); // validate before showing anything
      if (!trades.length) throw new Error('There are no filled trades in this file.');
      setCells(read);
      setName(projectName(file.name));
      setBalance(String(deposit || 10000));
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Could not read this file.');
    }
  };

  const submit = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const { data } = await apiImportTrades({
        accountName: name.trim(),
        initialBalance: existing?.initialBalance ?? Number(balance),
        trades: preview.trades,
      });
      showToast(`Imported ${data.imported} trades${data.skipped ? `, skipped ${data.skipped} already there` : ''}`);
      storeAccount(data.account.id);
      navigate('/dashboard');
    } catch { showToast('Import failed, nothing was saved', 'error'); }
    finally { setBusy(false); }
  };

  const remove = async (account: Account) => {
    const ok = await confirm({
      title: `Delete ${account.name}?`, message: 'This permanently deletes the account with all its trades and screenshots.',
      confirmText: 'Delete', confirmVariant: 'danger',
    });
    if (!ok) return;
    try {
      await apiDeleteAccount(account.id);
      setAccounts(current => current.filter(a => a.id !== account.id));
      showToast('Account deleted');
    } catch { showToast('Failed to delete account', 'error'); }
  };

  return (
    <Layout>
      <div className="max-w-4xl">
        <h1 className="mb-1 text-xl font-semibold text-slate-100">Import trades</h1>
        <p className="mb-6 text-sm text-slate-400">Trade history exported from Forex Tester Online, as XLSX or CSV.</p>

        <input type="file" accept=".xlsx,.csv" aria-label="Trade history file" onChange={pick}
          className="block w-full text-sm text-slate-400 file:mr-3 file:rounded-md file:border file:border-solid file:border-border-light file:bg-surface-secondary file:px-3.5 file:py-2 file:text-sm file:font-medium file:text-slate-100" />
        {fileError && <p role="alert" className="mt-3 text-sm text-slate-100">{fileError}</p>}

        {preview && (
          <section className="mt-6 border-t border-border-primary pt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-[13px] text-slate-400">Account</span>
                <input className={inputCls} maxLength={80} list="account-names" value={name} onChange={e => setName(e.target.value)} />
                <datalist id="account-names">{accounts.map(a => <option key={a.id} value={a.name} />)}</datalist>
              </label>
              <label>
                <span className="mb-1.5 block text-[13px] text-slate-400">Starting balance</span>
                <input className={`${inputCls} disabled:opacity-50`} type="number" min="0" step="any" disabled={Boolean(existing)}
                  value={existing ? existing.initialBalance : balance} onChange={e => setBalance(e.target.value)} />
              </label>
              {!preview.hasCommission && (
                <label>
                  <span className="mb-1.5 block text-[13px] text-slate-400">Commission per contract or lot, open and close together</span>
                  <input className={inputCls} type="number" min="0" step="any" placeholder="0" value={commission} onChange={e => setCommission(e.target.value)} />
                </label>
              )}
            </div>
            {!preview.hasCommission && <p className="mt-2 text-[13px] text-slate-400">This file has no commissions. Enter your real cost to see net results.</p>}
            {existing && <p className="mt-2 text-[13px] text-slate-400">This account exists. Only trades it does not have yet will be added.</p>}
            <label className="mt-4 flex w-fit cursor-pointer items-center gap-2.5 text-sm text-slate-200">
              <input type="checkbox" className="size-4 accent-slate-300" checked={utc} onChange={e => setUtc(e.target.checked)} />
              Convert times from UTC to my time zone
            </label>

            <div className="mt-6 mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
              <span><span className="font-mono text-slate-100">{preview.trades.length}</span> trades</span>
              <span>Net total <PLBadge amount={total} /></span>
              {preview.ignored > 0 && <span>{preview.ignored} other rows ignored</span>}
            </div>
            {preview.withoutStop > 0 && (
              <p className="mb-2 text-[13px] text-slate-400">
                {preview.withoutStop} trades have a stop at or past the entry, so they are imported without a stop and without R.
              </p>
            )}
            <DataTable columns={COLUMNS} rows={preview.trades.slice(0, PREVIEW_ROWS)} rowKey={t => t.externalId} defaultSort="" />
            {preview.trades.length > PREVIEW_ROWS && <p className="mt-2 text-xs text-slate-500">First {PREVIEW_ROWS} trades shown.</p>}

            <Button className="mt-6" disabled={!canImport || busy} onClick={submit}>
              {busy ? 'Importing...' : `Import ${preview.trades.length} trades`}
            </Button>
          </section>
        )}

        {accounts.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-2 text-sm font-semibold text-slate-100">Imported accounts</h2>
            <ul className="divide-y divide-border-primary border-y border-border-primary">
              {accounts.map(a => (
                <li key={a.id} className="flex items-center gap-4 py-2 text-sm">
                  <button className="truncate text-slate-100 hover:underline" onClick={() => { storeAccount(a.id); navigate('/dashboard'); }}>{a.name}</button>
                  <span className="ml-auto shrink-0 font-mono text-[13px] text-slate-400">{formatCurrency(a.initialBalance)}</span>
                  <button className="text-[13px] text-slate-400 hover:text-slate-100" aria-label={`Delete ${a.name}`} onClick={() => remove(a)}>Delete</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Layout>
  );
}

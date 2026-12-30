import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiDeleteTrade, apiListTrades, apiMe, apiUpdateBalance } from '@/api/client';
import MetricList from '@/components/dashboard/MetricList';
import MonthCalendar from '@/components/dashboard/MonthCalendar';
import { CumulativeChart, PLBars } from '@/components/dashboard/PLCharts';
import Layout from '@/components/layout/Layout';
import BalanceModal from '@/components/ui/BalanceModal';
import Button from '@/components/ui/Button';
import DataTable, { type Column } from '@/components/ui/DataTable';
import PLBadge from '@/components/ui/PLBadge';
import ResizablePanel from '@/components/ui/ResizablePanel';
import TradeModal from '@/components/ui/TradeModal';
import { useToast } from '@/contexts/ToastContext';
import type { MeResponse, Trade, UUID } from '@/types';
import { calculateMetrics } from '@/utils/analyticsCalculations';
import {
  cumulativePL, plByDay, plByHour, plByTag, plByTicker, plByWeekday, resultDay, topAndBottom,
} from '@/utils/dashboardStats';
import { formatPrice } from '@/utils/formatters';
import { calculatePL, isClosedTrade, isShortTrade } from '@/utils/tradeCalculations';

const COLUMNS: Column<Trade>[] = [
  { id: 'date', label: 'Date', sortValue: t => t.openedAt, render: t => <span className="font-mono text-slate-400">{t.openedAt.slice(0, 16).replace('T', ' ')}</span> },
  {
    id: 'ticker', label: 'Ticker', sortValue: t => t.ticker,
    render: t => {
      const files = t.attachments?.length ?? 0;
      return (
        <>
          <button className="font-medium text-slate-100">{t.ticker}</button>
          {files > 0 && <span className="ml-2 text-xs text-slate-500">{files} {files === 1 ? 'file' : 'files'}</span>}
        </>
      );
    },
  },
  { id: 'pl', label: 'P&L', numeric: true, sortValue: calculatePL, render: t => (isClosedTrade(t) ? <PLBadge amount={calculatePL(t)} /> : 'Open') },
  { id: 'direction', label: 'Direction', sortValue: t => t.direction, render: t => (isShortTrade(t) ? 'Short' : 'Long') },
  { id: 'playbook', label: 'Playbook', sortValue: t => t.playbookTitle ?? '', render: t => <span className="block max-w-32 truncate" title={t.playbookTitle ?? undefined}>{t.playbookTitle ?? '–'}</span> },
  { id: 'size', label: 'Size', numeric: true, sortValue: t => t.positionSize ?? 0, render: t => t.positionSize?.toLocaleString('en-US') ?? '–' },
  { id: 'entry', label: 'Entry', numeric: true, render: t => formatPrice(t.entryPrice) },
  { id: 'exit', label: 'Exit', numeric: true, render: t => formatPrice(t.exitPrice) },
];

const inputCls = `h-8 bg-panel border border-border-primary text-slate-100 px-2.5 rounded-md text-[13px]
  outline-none focus-visible:border-slate-400`;

const MAX_BARS = 10;

export default function Dashboard() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [opened, setOpened] = useState<Trade | undefined>();
  const [newOpen, setNewOpen] = useState(false);
  const [balanceModalOpen, setBalanceModalOpen] = useState(false);
  const { showToast } = useToast();

  // Apply to the whole dashboard
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [direction, setDirection] = useState<'all' | Trade['direction']>('all');
  // Apply to the table only
  const [search, setSearch] = useState('');
  const [day, setDay] = useState<string | null>(null);

  const reload = async () => {
    try {
      const [m, t] = await Promise.all([apiMe(), apiListTrades()]);
      setMe(m.data);
      setTrades(t.data);
      setStatus('ready');
    } catch {
      setStatus(s => (s === 'ready' ? s : 'error'));
      showToast('Failed to load trades', 'error');
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  useEffect(() => { reload(); }, []);

  const initialBalance = me?.initialBalance ?? 10000;
  const balance = useMemo(() => initialBalance + calculateMetrics(trades).totalPL, [trades, initialBalance]);

  const scoped = useMemo(() => trades.filter(t => {
    const date = resultDay(t);
    return (!from || date >= from) && (!to || date <= to) && (direction === 'all' || t.direction === direction);
  }), [trades, from, to, direction]);

  const charts = useMemo(() => {
    const days = plByDay(scoped);
    return {
      days,
      cumulative: cumulativePL(days),
      tags: topAndBottom(plByTag(scoped), MAX_BARS),
      tickers: topAndBottom(plByTicker(scoped), MAX_BARS),
      hours: plByHour(scoped),
      weekdays: plByWeekday(scoped),
    };
  }, [scoped]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return scoped.filter(t =>
      (!day || resultDay(t) === day) &&
      (!query || [t.ticker, t.notes, t.tags].some(text => text?.toLowerCase().includes(query))));
  }, [scoped, search, day]);

  // TradeModal asks for confirmation and reports the save result itself
  const onDeleted = async (id: UUID) => {
    try { await apiDeleteTrade(id); setOpened(undefined); await reload(); showToast('Trade deleted'); }
    catch { showToast('Failed to delete trade', 'error'); }
  };

  const updateBalance = async (newBalance: number) => {
    const res = await apiUpdateBalance(newBalance);
    setMe(res.data);
    showToast('Balance updated');
  };

  const changeScope = (apply: () => void) => { apply(); setDay(null); };
  const scopeActive = Boolean(from || to || direction !== 'all');
  const hasResults = charts.days.length > 0;

  return (
    <Layout flush>
      <div className="flex flex-col xl:h-screen">
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b border-border-primary bg-panel px-4 py-2">
          <h1 className="mr-auto text-base font-semibold text-slate-100">Trades</h1>
          {scopeActive && (
            <Button variant="ghost" className="py-1"
              onClick={() => changeScope(() => { setFrom(''); setTo(''); setDirection('all'); })}>
              Clear filters
            </Button>
          )}
          <select className={inputCls} aria-label="Direction" value={direction}
            onChange={e => changeScope(() => setDirection(e.target.value as typeof direction))}>
            <option value="all">Long and short</option>
            <option value="LONG">Long</option>
            <option value="SHORT">Short</option>
          </select>
          <div className="flex items-center gap-1.5 text-slate-400">
            <input type="date" className={inputCls} aria-label="From date" value={from} max={to || undefined}
              onChange={e => changeScope(() => setFrom(e.target.value))} />
            –
            <input type="date" className={inputCls} aria-label="To date" value={to} min={from || undefined}
              onChange={e => changeScope(() => setTo(e.target.value))} />
          </div>
          <Button className="py-1.5" onClick={() => setNewOpen(true)} disabled={status !== 'ready'}>Add trade</Button>
        </header>

        {status !== 'ready' ? (
          <div className="flex flex-1 items-center justify-center gap-3 py-24 text-slate-400">
            {status === 'loading'
              ? <><div className="spinner" /> Loading trades</>
              : <>Could not load trades. <Button onClick={() => { setStatus('loading'); reload(); }}>Try again</Button></>}
          </div>
        ) : trades.length === 0 ? (
          <div className="flex-1 py-24 text-center">
            <p className="mb-4 text-slate-300">No trades yet.</p>
            <Button onClick={() => setNewOpen(true)}>Add your first trade</Button>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 xl:grid-cols-[212px_248px_minmax(0,1fr)]">
            <aside aria-label="Metrics" className="border-border-primary bg-panel xl:overflow-y-auto xl:border-r">
              <MetricList trades={scoped} balance={balance} initialBalance={initialBalance}
                onEditBalance={() => setBalanceModalOpen(true)} />
            </aside>

            <div className="grid grid-cols-1 gap-4 border-border-primary p-3 max-xl:border-t sm:grid-cols-2 xl:grid-cols-1 xl:grid-rows-[1.2fr_1.2fr_1fr_1fr] xl:overflow-y-auto xl:border-r">
              <Chart title="P&L by tag" empty={charts.tags.length === 0}><PLBars data={charts.tags} slanted /></Chart>
              <Chart title="P&L by symbol" empty={!hasResults}><PLBars data={charts.tickers} slanted /></Chart>
              <Chart title="P&L by opening hour" empty={!hasResults}><PLBars data={charts.hours} /></Chart>
              <Chart title="P&L by weekday" empty={!hasResults}><PLBars data={charts.weekdays} /></Chart>
            </div>

            <div className="flex min-h-0 min-w-0 flex-col border-border-primary max-xl:border-t">
              <ResizablePanel storageKey="panel:overview" label="Overview" defaultHeight={430} className="shrink-0">
                <div className="grid h-full grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px]">
                  <div className="grid min-h-0 grid-rows-2 gap-3 p-3">
                    <Chart title="Cumulative P&L" empty={!hasResults}><CumulativeChart data={charts.cumulative} /></Chart>
                    <Chart title="Daily P&L" empty={!hasResults}><PLBars data={charts.days} /></Chart>
                  </div>
                  <div className="hidden border-l border-border-primary md:block">
                    <MonthCalendar days={charts.days} selected={day} onSelect={setDay} />
                  </div>
                </div>
              </ResizablePanel>

              <div className="flex shrink-0 items-center gap-2 px-4 pb-2">
                <input className={`${inputCls} w-full max-w-64 placeholder:text-slate-500`} placeholder="Search ticker, tag or notes"
                  aria-label="Search trades" value={search} onChange={e => setSearch(e.target.value)} />
                {day && (
                  <button className={`${inputCls} shrink-0 font-mono hover:border-border-light`} onClick={() => setDay(null)} aria-label={`Stop filtering by ${day}`}>
                    {day} ×
                  </button>
                )}
                <span className="ml-auto shrink-0 font-mono text-xs text-slate-400">{rows.length} trades</span>
              </div>
              <div className="min-h-0 flex-1">
                <DataTable fill columns={COLUMNS} rows={rows} rowKey={t => t.id} defaultSort="date"
                  onRowClick={setOpened} emptyText="No trades match these filters." />
              </div>
            </div>
          </div>
        )}
      </div>

      {opened && (
        <TradeModal
          trade={opened}
          onClose={() => setOpened(undefined)}
          onSaved={reload}
          onDeleted={onDeleted}
          currentBalance={balance}
        />
      )}
      {newOpen && (
        <TradeModal onClose={() => setNewOpen(false)} onSaved={reload} currentBalance={balance} />
      )}
      {balanceModalOpen && (
        <BalanceModal
          currentBalance={initialBalance}
          onClose={() => setBalanceModalOpen(false)}
          onSave={updateBalance}
        />
      )}
    </Layout>
  );
}

function Chart({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  return (
    <section className="flex min-h-36 min-w-0 flex-col">
      <h2 className="mb-1 text-center text-xs font-semibold text-slate-200">{title}</h2>
      <div className="min-h-0 flex-1">
        {empty ? <p className="pt-8 text-center text-xs text-slate-500">No data</p> : children}
      </div>
    </section>
  );
}

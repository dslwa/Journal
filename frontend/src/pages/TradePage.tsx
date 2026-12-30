import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiDeleteTrade, apiListAccounts, apiListTrades, apiMe, apiUpdateTrade } from '@/api/client';
import { CumulativeChart } from '@/components/dashboard/PLCharts';
import Layout from '@/components/layout/Layout';
import ReviewForm from '@/components/trade/ReviewForm';
import Screenshots from '@/components/trade/Screenshots';
import Button from '@/components/ui/Button';
import PLBadge from '@/components/ui/PLBadge';
import TradeModal from '@/components/ui/TradeModal';
import { useConfirm } from '@/contexts/ConfirmContext';
import { useToast } from '@/contexts/ToastContext';
import type { Account, Trade, UUID } from '@/types';
import { calculateMetrics } from '@/utils/analyticsCalculations';
import { cumulativePL, resultDay } from '@/utils/dashboardStats';
import { formatCurrency, formatDuration, formatPrice, formatR } from '@/utils/formatters';
import { reviewOf, type Review } from '@/utils/review';
import {
  calculateGrossPL, calculatePL, initialRisk, isClosedTrade, isShortTrade, plannedR, realizedR,
} from '@/utils/tradeCalculations';

const closeTime = (t: Trade) => t.closedAt ?? t.openedAt;
const dateTime = (value: string | null) => (value ? value.slice(0, 16).replace('T', ' ') : '–');

export default function TradePage() {
  const { id } = useParams();
  const [trades, setTrades] = useState<Trade[] | null>(null);
  const [initialBalance, setInitialBalance] = useState(10000);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(() =>
    Promise.all([apiListTrades(), apiMe(), apiListAccounts()])
      .then(([t, m, a]) => {
        setAccounts(a.data);
        setTrades(t.data);
        setInitialBalance(m.data.initialBalance ?? 10000);
        setFailed(false);
      })
      .catch(() => setFailed(true)), []);

  useEffect(() => { reload(); }, [reload]);

  const trade = trades?.find(t => t.id === id);

  if (!trades || !trade) {
    return (
      <Layout>
        {trades ? <p className="mb-4 text-slate-300">This trade does not exist or was deleted.</p>
          : failed ? <p className="mb-4 text-slate-300">Could not load the trade. <Button variant="ghost" onClick={reload}>Try again</Button></p>
            : <div className="flex items-center gap-3 text-slate-400"><div className="spinner" /> Loading trade</div>}
        {(trades || failed) && <Link className="text-slate-300 underline underline-offset-2" to="/dashboard">Back to trades</Link>}
      </Layout>
    );
  }

  const account = accounts.find(a => a.id === trade.accountId);
  const siblings = trades.filter(t => (t.accountId ?? null) === (trade.accountId ?? null));

  return (
    <Details
      key={trade.id}
      trade={trade}
      trades={siblings}
      balance={(account?.initialBalance ?? initialBalance) + calculateMetrics(siblings).totalPL}
      onChanged={reload}
    />
  );
}

function Details({ trade, trades, balance, onChanged }: {
  trade: Trade; trades: Trade[]; balance: number; onChanged: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Review>(() => reviewOf(trade));
  const dirty = JSON.stringify(draft) !== JSON.stringify(reviewOf(trade));

  // Newest first, as in the table
  const ordered = [...trades].sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  const position = ordered.findIndex(t => t.id === trade.id);
  const newer = ordered[position - 1];
  const older = ordered[position + 1];

  const leaveTo = async (path: string) => {
    if (dirty && !await confirm({ title: 'Discard changes?', message: 'Your review of this trade is not saved.', confirmText: 'Discard', confirmVariant: 'danger' })) return;
    navigate(path);
  };

  const saveReview = async () => {
    setSaving(true);
    try {
      await apiUpdateTrade(trade.id, { ...trade, ...draft });
      await onChanged();
      showToast('Review saved');
    } catch { showToast('Failed to save review', 'error'); }
    finally { setSaving(false); }
  };

  const remove = async (id: UUID) => {
    try { await apiDeleteTrade(id); showToast('Trade deleted'); navigate('/dashboard'); }
    catch { showToast('Failed to delete trade', 'error'); }
  };

  const closed = isClosedTrade(trade);
  const risk = initialRisk(trade);
  const day = resultDay(trade);
  const dayTrades = trades
    .filter(t => isClosedTrade(t) && resultDay(t) === day)
    .sort((a, b) => closeTime(a).localeCompare(closeTime(b)));
  const running = cumulativePL(dayTrades.map(t => ({ label: closeTime(t).slice(11, 16), pl: calculatePL(t) })));

  return (
    <Layout flush>
      <div className="flex flex-col xl:h-screen">
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border-primary bg-panel px-4 py-2">
          <button className="text-[13px] text-slate-400 hover:text-slate-100" onClick={() => leaveTo('/dashboard')}>← Trades</button>
          <h1 className="text-base font-semibold text-slate-100">{trade.ticker} {isShortTrade(trade) ? 'short' : 'long'}</h1>
          {closed ? <PLBadge amount={calculatePL(trade)} /> : <span className="text-[13px] text-slate-400">Open</span>}
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" disabled={!older} onClick={() => leaveTo(`/trades/${older.id}`)}>Older</Button>
            <Button variant="ghost" disabled={!newer} onClick={() => leaveTo(`/trades/${newer.id}`)}>Newer</Button>
            <Button className="py-1.5" disabled={dirty} title={dirty ? 'Save your review first' : undefined} onClick={() => setEditing(true)}>Edit trade</Button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 xl:grid-cols-[270px_minmax(0,1fr)_330px]">
          <dl aria-label="Trade data" className="divide-y divide-border-primary border-border-primary bg-panel xl:overflow-y-auto xl:border-r">
            <Group>
              <Row label="Net P&L">{closed ? <PLBadge amount={calculatePL(trade)} /> : '–'}</Row>
              <Row label="Gross P&L">{closed ? formatCurrency(calculateGrossPL(trade)) : '–'}</Row>
              <Row label="Commission">{formatCurrency(-(trade.commission ?? 0))}</Row>
              <Row label="Swap">{formatCurrency(trade.swap ?? 0)}</Row>
            </Group>
            <Group>
              <Row label="Realized R">{formatR(realizedR(trade))}</Row>
              <Row label="Planned R">{formatR(plannedR(trade))}</Row>
              <Row label="Risk at stop">{risk == null ? '–' : formatCurrency(risk)}</Row>
            </Group>
            <Group>
              <Row label="Entry">{formatPrice(trade.entryPrice)}</Row>
              <Row label="Exit">{formatPrice(trade.exitPrice)}</Row>
              <Row label="Stop loss">{formatPrice(trade.stopLoss ?? null)}</Row>
              <Row label="Take profit">{formatPrice(trade.takeProfit ?? null)}</Row>
              <Row label="Size">{trade.positionSize?.toLocaleString('en-US') ?? '–'}</Row>
            </Group>
            <Group>
              <Row label="Opened">{dateTime(trade.openedAt)}</Row>
              <Row label="Closed">{dateTime(trade.closedAt)}</Row>
              <Row label="Held">{formatDuration(trade.openedAt, trade.closedAt)}</Row>
            </Group>
            <Group>
              <Row label="Playbook" text>{trade.playbookTitle ?? '–'}</Row>
              <Row label="Tags" text>{trade.tags?.split(',').map(t => t.trim()).filter(Boolean).join(', ') || '–'}</Row>
            </Group>
          </dl>

          <div className="space-y-8 border-border-primary p-5 max-xl:border-t xl:overflow-y-auto">
            <section className="max-w-3xl">
              <div className="mb-4 flex h-8 items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100">Review</h2>
                {dirty && <Button className="py-1.5" disabled={saving} onClick={saveReview}>{saving ? 'Saving...' : 'Save review'}</Button>}
              </div>
              <ReviewForm value={draft} onChange={setDraft} />
            </section>
            <div className="max-w-3xl"><Screenshots tradeId={trade.id} /></div>
          </div>

          <aside aria-label="Results that day" className="border-border-primary p-4 max-xl:border-t xl:overflow-y-auto xl:border-l">
            <h2 className="mb-3 text-sm font-semibold text-slate-100">Results on <span className="font-mono">{day}</span></h2>
            {dayTrades.length === 0 && <p className="text-[13px] text-slate-500">No closed trades.</p>}
            {dayTrades.length > 1 && <div className="mb-4 h-40"><CumulativeChart data={running} /></div>}
            {dayTrades.length > 0 && (
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-border-light text-slate-400">
                    <th className="py-1.5 text-left font-medium">Closed</th>
                    <th className="py-1.5 text-left font-medium">Ticker</th>
                    <th className="py-1.5 text-right font-medium">P&L</th>
                    <th className="py-1.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary">
                  {dayTrades.map((t, i) => (
                    <tr key={t.id}>
                      <td className="py-1.5 font-mono text-slate-400">{running[i].label}</td>
                      <td className="py-1.5">
                        {t.id === trade.id
                          ? <span className="font-semibold text-slate-100">{t.ticker}</span>
                          : <button className="text-slate-300 underline decoration-border-light underline-offset-2 hover:text-slate-100" onClick={() => leaveTo(`/trades/${t.id}`)}>{t.ticker}</button>}
                      </td>
                      <td className="py-1.5 text-right"><PLBadge amount={calculatePL(t)} /></td>
                      <td className="py-1.5 text-right font-mono text-slate-300">{formatCurrency(running[i].pl)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </aside>
        </div>
      </div>

      {editing && (
        <TradeModal
          trade={trade}
          onClose={() => setEditing(false)}
          onSaved={saved => { setDraft(reviewOf(saved)); return onChanged(); }}
          onDeleted={remove}
          currentBalance={balance}
        />
      )}
    </Layout>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <div className="space-y-2 px-4 py-3">{children}</div>;
}

function Row({ label, text = false, children }: { label: string; text?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 text-[13px]">
      <dt className="shrink-0 text-slate-400">{label}</dt>
      <dd className={`text-right text-slate-100 ${text ? '' : 'font-mono'}`}>{children}</dd>
    </div>
  );
}

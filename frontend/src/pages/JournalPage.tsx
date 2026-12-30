import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiDeleteJournalEntry, apiListJournalEntries, apiSaveJournalEntry } from '@/api/client';
import MonthCalendar from '@/components/dashboard/MonthCalendar';
import Layout from '@/components/layout/Layout';
import DayResults from '@/components/trade/DayResults';
import AccountSelect from '@/components/ui/AccountSelect';
import Button from '@/components/ui/Button';
import Scale from '@/components/ui/Scale';
import { useConfirm } from '@/contexts/ConfirmContext';
import { useToast } from '@/contexts/ToastContext';
import { useAccountTrades } from '@/hooks/useAccountTrades';
import type { JournalEntry } from '@/types';
import { plByDay } from '@/utils/dashboardStats';
import { nowLocal } from '@/utils/formatters';

type Draft = Pick<JournalEntry, 'mood' | 'energy' | 'plan' | 'notes' | 'lessonsLearned' | 'mistakes'>;
type TextField = 'plan' | 'notes' | 'lessonsLearned' | 'mistakes';

const TEXT_FIELDS: { id: TextField; label: string; rows: number }[] = [
  { id: 'plan', label: 'Plan before the session', rows: 4 },
  { id: 'notes', label: 'What happened', rows: 5 },
  { id: 'mistakes', label: 'Mistakes', rows: 3 },
  { id: 'lessonsLearned', label: 'Lesson for next time', rows: 3 },
];

const draftOf = (entry: JournalEntry | undefined): Draft => ({
  mood: entry?.mood ?? null,
  energy: entry?.energy ?? null,
  plan: entry?.plan || null,
  notes: entry?.notes || null,
  lessonsLearned: entry?.lessonsLearned || null,
  mistakes: entry?.mistakes || null,
});

const isDay = (value: string | null): value is string => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '');

export default function JournalPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('day');
  const day = isDay(requested) ? requested : nowLocal().slice(0, 10);

  const { trades, accounts, accountId, selectAccount } = useAccountTrades();
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(() =>
    apiListJournalEntries()
      .then(res => { setEntries(res.data); setFailed(false); })
      .catch(() => setFailed(true)), []);

  useEffect(() => { reload(); }, [reload]);

  const results = useMemo(() => plByDay(trades), [trades]);
  const marked = useMemo(() => new Set(entries?.map(e => e.entryDate)), [entries]);

  return (
    <Layout flush>
      {entries ? (
        <Day
          key={day}
          day={day}
          entry={entries.find(e => e.entryDate === day)}
          onSaved={reload}
          onSelectDay={d => setParams({ day: d })}
          renderCalendar={select => (
            <div className="h-80"><MonthCalendar days={results} selected={day} marked={marked} onSelect={d => d && select(d)} /></div>
          )}
          entries={entries}
          accountSelect={<AccountSelect accounts={accounts} value={accountId} onChange={selectAccount} />}
          results={open => <DayResults day={day} trades={trades} onOpen={open} />}
        />
      ) : (
        <div className="flex items-center gap-3 p-8 text-slate-400">
          {failed
            ? <>Could not load the journal. <Button onClick={reload}>Try again</Button></>
            : <><div className="spinner" /> Loading journal</>}
        </div>
      )}
    </Layout>
  );
}

function Day({ day, entry, entries, onSaved, onSelectDay, renderCalendar, accountSelect, results }: {
  day: string;
  entry: JournalEntry | undefined;
  entries: JournalEntry[];
  onSaved: () => Promise<void>;
  onSelectDay: (day: string) => void;
  renderCalendar: (select: (day: string) => void) => React.ReactNode;
  accountSelect: React.ReactNode;
  results: (open: (tradeId: string) => void) => React.ReactNode;
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [draft, setDraft] = useState<Draft>(() => draftOf(entry));
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(entry));
  const set = (patch: Partial<Draft>) => setDraft(d => ({ ...d, ...patch }));

  const leave = async (go: () => void) => {
    if (dirty && !await confirm({ title: 'Discard changes?', message: `Your entry for ${day} is not saved.`, confirmText: 'Discard', confirmVariant: 'danger' })) return;
    go();
  };
  const select = (d: string) => { if (d !== day) leave(() => onSelectDay(d)); };

  const save = async () => {
    setSaving(true);
    try { await apiSaveJournalEntry({ entryDate: day, ...draft }); await onSaved(); showToast('Entry saved'); }
    catch { showToast('Failed to save entry', 'error'); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!await confirm({ title: 'Delete entry?', message: `This permanently deletes the entry for ${day}.`, confirmText: 'Delete', confirmVariant: 'danger' })) return;
    try { await apiDeleteJournalEntry(day); setDraft(draftOf(undefined)); await onSaved(); showToast('Entry deleted'); }
    catch { showToast('Failed to delete entry', 'error'); }
  };

  return (
    <div className="flex flex-col xl:h-screen">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-3 border-b border-border-primary bg-panel px-4 py-2">
        <h1 className="text-base font-semibold text-slate-100">Journal</h1>
        {accountSelect}
        <div className="ml-auto flex gap-1">
          {entry && <Button variant="ghost" onClick={remove}>Delete entry</Button>}
          <Button className="py-1.5" disabled={!dirty || saving} onClick={save}>{saving ? 'Saving...' : 'Save entry'}</Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 xl:grid-cols-[310px_minmax(0,1fr)_330px]">
        <div className="border-border-primary xl:overflow-y-auto xl:border-r">
          {renderCalendar(select)}
          {entries.length > 0 && (
            <ul aria-label="Entries" className="divide-y divide-border-primary border-t border-border-primary">
              {[...entries].sort((a, b) => b.entryDate.localeCompare(a.entryDate)).map(e => (
                <li key={e.entryDate}>
                  <button className={`block w-full px-4 py-2.5 text-left hover:bg-surface-secondary ${e.entryDate === day ? 'bg-surface-secondary' : ''}`} onClick={() => select(e.entryDate)}>
                    <span className="font-mono text-xs text-slate-400">{e.entryDate}</span>
                    <span className="mt-0.5 line-clamp-2 text-[13px] text-slate-200">{e.lessonsLearned || e.notes || e.plan || e.mistakes || 'No text'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-border-primary p-5 max-xl:border-t xl:overflow-y-auto">
          <div className="max-w-3xl space-y-5">
            <h2 className="text-lg font-semibold text-slate-100">
              {new Date(`${day}T00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </h2>
            <div className="flex flex-wrap gap-x-10 gap-y-4">
              <Scale label="Mood, 1 to 5" value={draft.mood} onChange={mood => set({ mood })} />
              <Scale label="Energy, 1 to 5" value={draft.energy} onChange={energy => set({ energy })} />
            </div>
            {TEXT_FIELDS.map(field => (
              <label key={field.id} className="block">
                <span className="mb-1.5 block text-[13px] text-slate-400">{field.label}</span>
                <textarea
                  rows={field.rows}
                  className="w-full resize-y rounded-md border border-border-primary bg-panel px-3 py-2 text-sm text-slate-100 outline-none focus-visible:border-slate-400"
                  value={draft[field.id] ?? ''}
                  onChange={e => set({ [field.id]: e.target.value || null })}
                />
              </label>
            ))}
          </div>
        </div>

        <aside className="border-border-primary p-4 max-xl:border-t xl:overflow-y-auto xl:border-l">
          {results(id => leave(() => navigate(`/trades/${id}`)))}
        </aside>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiListAccounts, apiListTrades } from '@/api/client';
import PLBadge from '@/components/ui/PLBadge';
import { storeAccount } from '@/hooks/useAccountTrades';
import type { Account, Trade } from '@/types';
import { onOpenPalette } from '@/utils/palette';
import { calculatePL, isClosedTrade } from '@/utils/tradeCalculations';

const MAX_TRADES = 8;

const PAGES = [
  ['Trades', '/dashboard'], ['Chart', '/chart'], ['Analytics', '/analytics'], ['Calendar', '/calendar'],
  ['Journal', '/journal'], ['Playbook', '/playbook'], ['Long Term', '/long-term'], ['Budget', '/budget'], ['Import trades', '/import'],
] as const;

interface Item {
  key: string;
  label: string;
  detail?: string;
  trade?: Trade;
  run: () => void;
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => { if (localStorage.getItem('jwt')) setOpen(true); };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        // Leaving an open form through the palette would lose it
        if (!document.querySelector('[role=dialog]')) show();
      }
    };
    window.addEventListener('keydown', onKey);
    const unsubscribe = onOpenPalette(show);
    return () => { window.removeEventListener('keydown', onKey); unsubscribe(); };
  }, []);

  return open ? <Palette onClose={() => setOpen(false)} /> : null;
}

function Palette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // Pages stay reachable even if this fails
    Promise.all([apiListTrades(), apiListAccounts()])
      .then(([t, a]) => { setTrades(t.data); setAccounts(a.data); })
      .catch(() => {});
  }, []);

  const items = useMemo((): Item[] => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (...texts: (string | null | undefined)[]) => {
      const text = texts.join(' ').toLowerCase();
      return words.every(word => text.includes(word));
    };
    const commands: Item[] = [
      { key: 'new', label: 'Add trade', run: () => navigate('/dashboard?new') },
      ...PAGES.map(([label, path]) => ({ key: path, label, detail: 'Page', run: () => navigate(path) })),
      ...(accounts.length ? [{ id: null, name: 'Main account' }, ...accounts] : []).map(a => ({
        key: `account:${a.id}`, label: a.name, detail: 'Account', run: () => { storeAccount(a.id); navigate('/dashboard'); },
      })),
    ].filter(item => matches(item.label, 'detail' in item ? item.detail : ''));
    if (!words.length) return commands;

    const accountName = new Map(accounts.map(a => [a.id, a.name]));
    const found = trades
      .filter(t => matches(t.ticker, t.openedAt.slice(0, 10), t.tags, t.mistakes, t.playbookTitle, t.notes))
      .slice(0, MAX_TRADES)
      .map(t => ({
        key: t.id, label: `${t.ticker} ${t.direction.toLowerCase()}`, trade: t,
        detail: [t.openedAt.slice(0, 10), t.accountId && accountName.get(t.accountId)].filter(Boolean).join(', '),
        run: () => navigate(`/trades/${t.id}`),
      }));
    return [...commands, ...found];
  }, [query, trades, accounts, navigate]);

  const choose = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(items[active]); }
    else if (e.key === 'Tab') e.preventDefault();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      setActive(next);
      listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] bg-black/60 p-4 pt-[12vh]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="mx-auto max-w-xl overflow-hidden rounded-lg border border-border-light bg-panel" onClick={e => e.stopPropagation()}>
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={items[active] && `palette-${active}`}
          className="w-full border-b border-border-primary bg-transparent px-4 py-3 text-base text-slate-100 outline-none placeholder:text-slate-500"
          placeholder="Search pages, accounts and trades"
          value={query}
          onChange={e => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
        />
        <ul id="palette-list" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
          {items.map((item, i) => (
            <li
              key={item.key}
              id={`palette-${i}`}
              role="option"
              aria-selected={i === active}
              className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-100 ${i === active ? 'bg-surface-secondary' : ''}`}
              onMouseMove={() => setActive(i)}
              onClick={() => choose(item)}
            >
              <span className="shrink-0">{item.label}</span>
              <span className="ml-auto truncate text-xs text-slate-400">{item.detail}</span>
              {item.trade && isClosedTrade(item.trade) && <PLBadge amount={calculatePL(item.trade)} />}
            </li>
          ))}
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">Nothing found.</li>}
        </ul>
      </div>
    </div>
  );
}

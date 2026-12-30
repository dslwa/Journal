import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiListAccounts, apiListTrades, apiMe, apiUpdateAccountBalance, apiUpdateBalance } from '@/api/client';
import type { Account, Trade, UUID } from '@/types';

const STORAGE_KEY = 'account';
const CHANGE_EVENT = 'accountchange';

/** Remembers the account shown across pages; null is the main one. */
export function storeAccount(id: UUID | null) {
  if (id) localStorage.setItem(STORAGE_KEY, id);
  else localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Trades and starting balance of the selected account. */
export function useAccountTrades() {
  const [data, setData] = useState<{ trades: Trade[]; accounts: Account[]; mainBalance: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<UUID | null>(() => localStorage.getItem(STORAGE_KEY));

  const reload = useCallback(() =>
    Promise.all([apiListTrades(), apiListAccounts(), apiMe()])
      .then(([trades, accounts, me]) => {
        setData({ trades: trades.data, accounts: accounts.data, mainBalance: me.data.initialBalance ?? 10000 });
        setFailed(false);
      })
      .catch(() => setFailed(true)), []);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const sync = () => setSelected(localStorage.getItem(STORAGE_KEY));
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);

  // The stored account may have been deleted or belong to another user
  const account = data?.accounts.find(a => a.id === selected);
  const accountId = account?.id ?? null;

  const trades = useMemo(
    () => (data?.trades ?? []).filter(t => (t.accountId ?? null) === accountId),
    [data, accountId],
  );

  const updateBalance = async (value: number) => {
    if (accountId) await apiUpdateAccountBalance(accountId, value);
    else await apiUpdateBalance(value);
    await reload();
  };

  return {
    status: data ? 'ready' as const : failed ? 'error' as const : 'loading' as const,
    trades,
    initialBalance: account?.initialBalance ?? data?.mainBalance ?? 10000,
    accounts: data?.accounts ?? [],
    accountId,
    selectAccount: storeAccount,
    updateBalance,
    reload,
  };
}

import type { Trade } from '@/types';

type PricedTrade = Pick<Trade, 'direction' | 'entryPrice' | 'exitPrice' | 'positionSize' | 'pointValue'>;

/** USD value of a 1.0 price move for one contract. */
const FUTURES_POINT_VALUES: Record<string, number> = {
  ES: 50, MES: 5, NQ: 20, MNQ: 2, YM: 5, MYM: 0.5, RTY: 50, M2K: 5,
  CL: 1000, MCL: 100, GC: 100, MGC: 10,
};

const CURRENCIES = new Set(['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD']);

function normalizeTicker(ticker: string): string {
  return ticker.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isForexPair(symbol: string): boolean {
  return symbol.length === 6 && CURRENCIES.has(symbol.slice(0, 3)) && CURRENCIES.has(symbol.slice(3));
}

export function isClosedTrade(trade: PricedTrade): boolean {
  return trade.exitPrice != null && trade.entryPrice != null && trade.positionSize != null;
}

export function calculatePL(trade: PricedTrade): number {
  if (!isClosedTrade(trade)) return 0;
  const priceDiff = trade.exitPrice! - trade.entryPrice!;
  const signedDiff = trade.direction === 'SHORT' ? -priceDiff : priceDiff;
  return signedDiff * trade.positionSize! * (trade.pointValue ?? 1);
}

/**
 * Value in USD of a 1.0 price move for one unit of size.
 * Returns null when it cannot be derived: crosses such as EURJPY need a
 * separate conversion rate, and USDJPY needs a price.
 */
export function suggestPointValue(ticker: string, price: number | null): number | null {
  const symbol = normalizeTicker(ticker);
  if (FUTURES_POINT_VALUES[symbol] != null) return FUTURES_POINT_VALUES[symbol];
  if (!isForexPair(symbol) || symbol.endsWith('USD')) return 1;
  if (symbol.startsWith('USD') && price) return Number((1 / price).toPrecision(8));
  return null;
}

/** Position size that loses `riskPercent` of the balance if the stop is hit. */
export function calculatePositionSize(input: {
  balance: number;
  riskPercent?: number | null;
  entryPrice: number | null;
  stopLoss?: number | null;
  pointValue: number | null | undefined;
}): number | null {
  const { balance, riskPercent, entryPrice, stopLoss, pointValue } = input;
  if (!riskPercent || !entryPrice || !stopLoss || !pointValue || balance <= 0) return null;
  const riskPerUnit = Math.abs(entryPrice - stopLoss) * pointValue;
  if (riskPerUnit === 0) return null;
  const size = Number(((balance * (riskPercent / 100)) / riskPerUnit).toFixed(2));
  return size > 0 ? size : null;
}

export function isShortTrade(trade: Pick<Trade, 'direction'>): boolean {
  return trade.direction === 'SHORT';
}

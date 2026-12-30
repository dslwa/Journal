/** Suggestions only; any text is accepted. */
export const EMOTIONS = [
  'Calm', 'Confident', 'Focused', 'Neutral', 'Patient', 'Anxious', 'Excited',
  'Fearful', 'Frustrated', 'Greedy', 'Impatient',
] as const;

/** Starting point; mistakes used on other trades are offered too. */
export const COMMON_MISTAKES = [
  'No setup', 'Entered too early', 'Chased the move', 'Too big', 'Moved the stop',
  'Closed too early', 'Held too long', 'Revenge trade',
] as const;

export const IMPACT_COLORS: Record<string, string> = {
  High: '#ef4444',
  Medium: '#f59e0b',
  Low: '#94a3b8',
} as const;

export const POPULAR_TICKERS = [
  'NQ', 'EURUSD', 'AUDUSD', 'GBPUSD', 'USDCAD',
  'ES', 'YM', 'USDJPY', 'EURJPY', 'GBPJPY',
] as const;

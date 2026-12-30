import type { Trade } from '@/types';

/** The part of a trade edited on its details page. */
export type Review = Pick<
  Trade,
  'notes' | 'mistakes' | 'rating' | 'emotionBefore' | 'emotionAfter' | 'preTradeChecklist' | 'postTradeReview'
>;

export function reviewOf(trade: Trade): Review {
  return {
    notes: trade.notes || null,
    mistakes: trade.mistakes || null,
    rating: trade.rating ?? null,
    emotionBefore: trade.emotionBefore || null,
    emotionAfter: trade.emotionAfter || null,
    preTradeChecklist: trade.preTradeChecklist || null,
    postTradeReview: trade.postTradeReview || null,
  };
}

package com.journal.backend.mapper;

import com.journal.backend.dto.TradeRequest;
import com.journal.backend.dto.TradeResponse;
import com.journal.backend.enums.TradeDirection;
import com.journal.backend.model.Playbook;
import com.journal.backend.model.Trade;
import com.journal.backend.model.User;
import org.springframework.stereotype.Component;

@Component
public class TradeMapper {

    public Trade toEntity(User user, TradeRequest request, Playbook playbook) {
        return Trade.builder()
                .user(user)
                .ticker(request.getTicker().toUpperCase())
                .direction(request.getDirection())
                .entryPrice(request.getEntryPrice())
                .exitPrice(request.getExitPrice())
                .positionSize(request.getPositionSize())
                .pointValue(request.getPointValue() != null ? request.getPointValue() : 1.0)
                .openedAt(request.getOpenedAt())
                .closedAt(request.getClosedAt())
                .stopLoss(request.getStopLoss())
                .takeProfit(request.getTakeProfit())
                .commission(request.getCommission() != null ? request.getCommission() : 0.0)
                .swap(request.getSwap() != null ? request.getSwap() : 0.0)
                .playbook(playbook)
                .notes(request.getNotes())
                .tags(request.getTags())
                .mistakes(request.getMistakes())
                .rating(request.getRating())
                .riskPercent(request.getRiskPercent())
                .emotionBefore(request.getEmotionBefore())
                .emotionAfter(request.getEmotionAfter())
                .preTradeChecklist(request.getPreTradeChecklist())
                .postTradeReview(request.getPostTradeReview())
                .build();
    }

    public void updateEntity(Trade trade, TradeRequest request, Playbook playbook) {
        trade.setTicker(request.getTicker().toUpperCase());
        trade.setDirection(request.getDirection());
        trade.setEntryPrice(request.getEntryPrice());
        trade.setExitPrice(request.getExitPrice());
        trade.setPositionSize(request.getPositionSize());
        if (request.getPointValue() != null) {
            trade.setPointValue(request.getPointValue());
        }
        trade.setOpenedAt(request.getOpenedAt());
        trade.setClosedAt(request.getClosedAt());
        trade.setStopLoss(request.getStopLoss());
        trade.setTakeProfit(request.getTakeProfit());
        if (request.getCommission() != null) {
            trade.setCommission(request.getCommission());
        }
        if (request.getSwap() != null) {
            trade.setSwap(request.getSwap());
        }
        trade.setPlaybook(playbook);
        trade.setNotes(request.getNotes());
        trade.setTags(request.getTags());
        trade.setMistakes(request.getMistakes());
        trade.setRating(request.getRating());
        trade.setRiskPercent(request.getRiskPercent());
        trade.setEmotionBefore(request.getEmotionBefore());
        trade.setEmotionAfter(request.getEmotionAfter());
        trade.setPreTradeChecklist(request.getPreTradeChecklist());
        trade.setPostTradeReview(request.getPostTradeReview());
    }

    public TradeResponse toResponse(Trade trade) {
        return TradeResponse.builder()
                .id(trade.getId())
                .accountId(trade.getAccount() != null ? trade.getAccount().getId() : null)
                .ticker(trade.getTicker())
                .direction(trade.getDirection().name())
                .entryPrice(trade.getEntryPrice())
                .exitPrice(trade.getExitPrice())
                .positionSize(trade.getPositionSize())
                .pointValue(trade.getPointValue())
                .openedAt(trade.getOpenedAt())
                .closedAt(trade.getClosedAt())
                .stopLoss(trade.getStopLoss())
                .takeProfit(trade.getTakeProfit())
                .commission(trade.getCommission())
                .swap(trade.getSwap())
                .playbookId(getPlaybookId(trade))
                .playbookTitle(getPlaybookTitle(trade))
                .notes(trade.getNotes())
                .tags(trade.getTags())
                .mistakes(trade.getMistakes())
                .rating(trade.getRating())
                .riskPercent(trade.getRiskPercent())
                .emotionBefore(trade.getEmotionBefore())
                .emotionAfter(trade.getEmotionAfter())
                .preTradeChecklist(trade.getPreTradeChecklist())
                .postTradeReview(trade.getPostTradeReview())
                .pnl(calculatePnl(trade))
                .open(trade.getClosedAt() == null)
                .createdAt(trade.getCreatedAt())
                .build();
    }

    private Double calculatePnl(Trade trade) {
        if (trade.getExitPrice() == null) {
            return null;
        }
        double multiplier = trade.getDirection() == TradeDirection.LONG ? 1 : -1;
        double gross = (trade.getExitPrice() - trade.getEntryPrice()) * trade.getPositionSize()
                * trade.getPointValue() * multiplier;
        return gross - trade.getCommission() + trade.getSwap();
    }

    private java.util.UUID getPlaybookId(Trade trade) {
        return trade.getPlaybook() != null ? trade.getPlaybook().getId() : null;
    }

    private String getPlaybookTitle(Trade trade) {
        return trade.getPlaybook() != null ? trade.getPlaybook().getTitle() : null;
    }
}

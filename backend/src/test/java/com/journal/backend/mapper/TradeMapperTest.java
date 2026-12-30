package com.journal.backend.mapper;

import com.journal.backend.dto.TradeRequest;
import com.journal.backend.enums.TradeDirection;
import com.journal.backend.model.Trade;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class TradeMapperTest {

    private final TradeMapper mapper = new TradeMapper();

    @Test
    void pnlUsesPointValue() {
        assertThat(pnl(TradeDirection.LONG, 20000, 20010.0, 2, 20.0)).isEqualTo(400);
        assertThat(pnl(TradeDirection.SHORT, 20000, 20010.0, 2, 20.0)).isEqualTo(-400);
        assertThat(pnl(TradeDirection.LONG, 150, 151.0, 10000, 1 / 151.0)).isCloseTo(66.23, within(0.01));
    }

    @Test
    void missingPointValueDefaultsToOne() {
        assertThat(pnl(TradeDirection.LONG, 100, 105.0, 10, null)).isEqualTo(50);
    }

    @Test
    void pnlIsNetOfCosts() {
        TradeRequest request = request(TradeDirection.LONG, 100, 105.0, 10, 1.0);
        request.setCommission(7.0);
        request.setSwap(-3.0);
        assertThat(mapper.toResponse(mapper.toEntity(null, request, null)).getPnl()).isEqualTo(40);
    }

    @Test
    void openTradeHasNoPnl() {
        assertThat(pnl(TradeDirection.LONG, 100, null, 10, 1.0)).isNull();
    }

    @Test
    void updateWithoutPointValueKeepsStoredOne() {
        Trade trade = mapper.toEntity(null, request(TradeDirection.LONG, 20000, 20010.0, 1, 20.0), null);
        mapper.updateEntity(trade, request(TradeDirection.LONG, 20000, 20020.0, 1, null), null);
        assertThat(mapper.toResponse(trade).getPnl()).isEqualTo(400);
    }

    private Double pnl(TradeDirection direction, double entry, Double exit, double size, Double pointValue) {
        return mapper.toResponse(mapper.toEntity(null, request(direction, entry, exit, size, pointValue), null)).getPnl();
    }

    private TradeRequest request(TradeDirection direction, double entry, Double exit, double size, Double pointValue) {
        TradeRequest request = new TradeRequest();
        request.setTicker("nq");
        request.setDirection(direction);
        request.setEntryPrice(entry);
        request.setExitPrice(exit);
        request.setPositionSize(size);
        request.setPointValue(pointValue);
        return request;
    }
}

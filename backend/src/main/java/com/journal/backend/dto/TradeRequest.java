package com.journal.backend.dto;

import com.journal.backend.enums.TradeDirection;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
public class TradeRequest {

    /** Used when creating a trade; an existing trade never changes account. */
    private UUID accountId;

    @Size(max = 100)
    private String externalId;

    @NotBlank(message = "Ticker is required")
    @Size(max = 20, message = "Ticker is too long")
    private String ticker;

    @NotNull(message = "Direction is required")
    private TradeDirection direction;

    @NotNull(message = "Entry price is required")
    private Double entryPrice;

    private Double exitPrice;

    @NotNull(message = "Position size is required")
    private Double positionSize;

    @Positive(message = "Point value must be greater than zero")
    private Double pointValue;

    @NotNull(message = "Opened at is required")
    private LocalDateTime openedAt;

    private LocalDateTime closedAt;
    private Double stopLoss;
    private Double takeProfit;

    @PositiveOrZero(message = "Commission must not be negative")
    private Double commission;

    private Double swap;
    private UUID playbookId;
    private String notes;
    private String tags;

    @Size(max = 500)
    private String mistakes;
    private Integer rating;
    private Double riskPercent;
    private String emotionBefore;
    private String emotionAfter;
    private String preTradeChecklist;
    private String postTradeReview;
}

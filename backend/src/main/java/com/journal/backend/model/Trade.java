package com.journal.backend.model;

import com.journal.backend.enums.TradeDirection;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "trades")
@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Trade {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** Null for the user's main account. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    /** Id from the imported file, unique within the account. */
    @Column(name = "external_id", length = 100)
    private String externalId;

    @Column(nullable = false, length = 20)
    private String ticker;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private TradeDirection direction;

    @Column(name = "entry_price", nullable = false)
    private Double entryPrice;

    @Column(name = "exit_price")
    private Double exitPrice;

    @Column(name = "position_size", nullable = false)
    private Double positionSize;

    /** Account-currency value of a 1.0 price move for one unit of position size. */
    @Builder.Default
    @Column(name = "point_value", nullable = false)
    private Double pointValue = 1.0;

    @Column(name = "opened_at", nullable = false)
    private LocalDateTime openedAt;

    @Column(name = "closed_at")
    private LocalDateTime closedAt;

    @Column(name = "stop_loss")
    private Double stopLoss;

    @Column(name = "take_profit")
    private Double takeProfit;

    /** Cost of the trade, never negative. */
    @Builder.Default
    @Column(nullable = false)
    private Double commission = 0.0;

    /** Overnight financing: negative when paid, positive when received. */
    @Builder.Default
    @Column(nullable = false)
    private Double swap = 0.0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "playbook_id")
    private Playbook playbook;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(length = 500)
    private String tags;

    /** Comma-separated, like tags. */
    @Column(length = 500)
    private String mistakes;

    private Integer rating;

    @Column(name = "risk_percent")
    private Double riskPercent;

    @Column(name = "emotion_before", length = 50)
    private String emotionBefore;

    @Column(name = "emotion_after", length = 50)
    private String emotionAfter;

    @Column(name = "pre_trade_checklist", columnDefinition = "TEXT")
    private String preTradeChecklist;

    @Column(name = "post_trade_review", columnDefinition = "TEXT")
    private String postTradeReview;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}

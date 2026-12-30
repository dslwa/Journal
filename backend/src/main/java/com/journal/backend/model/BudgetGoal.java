package com.journal.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Amount to set aside each month, from this month until a later goal. */
@Entity
@Table(name = "budget_goals")
@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BudgetGoal {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** First day of the month. */
    @Column(nullable = false)
    private LocalDate month;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;
}

package com.journal.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

/** A place money is set aside in. Its deposits are the SAVING budget entries with the same name. */
@Entity
@Table(name = "savings_pots")
@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SavingsPot {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 80)
    private String name;

    /** Put in before the first budget month. */
    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal opening;

    @Column(precision = 14, scale = 2)
    private BigDecimal target;

    /** Worth at the end of a month, by the first day of that month. */
    @ElementCollection
    @CollectionTable(name = "savings_pot_values", joinColumns = @JoinColumn(name = "pot_id"))
    @MapKeyColumn(name = "month")
    @Column(name = "amount", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private Map<LocalDate, BigDecimal> values = new TreeMap<>();
}

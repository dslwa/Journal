package com.journal.backend.dto;

import com.journal.backend.model.BudgetSection;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

/** The user's whole budget: {@code month} is always "yyyy-MM". */
public record BudgetDto(List<Month> months, List<MonthAmount> goals, List<Pot> pots) {

    public record Entry(
            @NotNull BudgetSection section,
            @NotBlank @Size(max = 80) String name,
            @NotNull @Digits(integer = 12, fraction = 2) BigDecimal amount) {}

    public record Month(
            @NotNull YearMonth month,
            @NotNull @Size(max = 400) List<@Valid @NotNull Entry> entries) {}

    public record MonthAmount(
            @NotNull YearMonth month,
            @NotNull @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal amount) {}

    /** Replaces the month's entries. A null goal leaves the goal as it is. */
    public record MonthRequest(
            @NotNull @Size(max = 400) List<@Valid @NotNull Entry> entries,
            @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal goal) {}

    /** Replaces the listed months and all goals of the year. */
    public record YearRequest(
            @Min(2000) @Max(2100) int year,
            @NotEmpty @Size(max = 12) List<@Valid @NotNull Month> months,
            @NotNull @Size(max = 12) List<@Valid @NotNull MonthAmount> goals) {}

    public record Pot(UUID id, String name, BigDecimal opening, BigDecimal target, List<MonthAmount> values) {}

    /** Creates or replaces the pot with this name. */
    public record PotRequest(
            @NotBlank @Size(max = 80) String name,
            @NotNull @Digits(integer = 12, fraction = 2) BigDecimal opening,
            @Positive @Digits(integer = 12, fraction = 2) BigDecimal target,
            @NotNull @Size(max = 1200) List<@Valid @NotNull MonthAmount> values) {}
}

package com.journal.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record UpdateBalanceRequest(@NotNull @Positive Double initialBalance) {}

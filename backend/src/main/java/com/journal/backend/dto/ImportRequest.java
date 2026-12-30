package com.journal.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ImportRequest(
        @NotBlank @Size(max = 80) String accountName,
        @NotNull @Positive Double initialBalance,
        @NotEmpty @Size(max = 20000) List<@Valid TradeRequest> trades) {}

package com.journal.backend.dto;

import java.util.UUID;

public record AccountDto(UUID id, String name, Double initialBalance) {}

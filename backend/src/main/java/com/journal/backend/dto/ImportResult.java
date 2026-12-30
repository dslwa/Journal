package com.journal.backend.dto;

public record ImportResult(AccountDto account, int imported, int skipped) {}

package com.journal.backend.controller;

import com.journal.backend.dto.AccountDto;
import com.journal.backend.dto.ImportRequest;
import com.journal.backend.dto.ImportResult;
import com.journal.backend.dto.UpdateBalanceRequest;
import com.journal.backend.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;

    @GetMapping
    public List<AccountDto> list(Authentication auth) {
        return accountService.list(getEmail(auth));
    }

    @PostMapping("/import")
    public ImportResult importTrades(Authentication auth, @Valid @RequestBody ImportRequest request) {
        return accountService.importTrades(getEmail(auth), request);
    }

    @PutMapping("/{id}/balance")
    public AccountDto updateBalance(Authentication auth, @PathVariable UUID id,
                                    @Valid @RequestBody UpdateBalanceRequest request) {
        return accountService.updateBalance(getEmail(auth), id, request.initialBalance());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable UUID id) throws IOException {
        accountService.delete(getEmail(auth), id);
        return ResponseEntity.noContent().build();
    }

    private String getEmail(Authentication auth) {
        return (String) auth.getPrincipal();
    }
}

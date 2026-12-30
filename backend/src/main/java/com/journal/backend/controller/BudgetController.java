package com.journal.backend.controller;

import com.journal.backend.dto.BudgetDto;
import com.journal.backend.service.BudgetService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.util.UUID;

@RestController
@RequestMapping("/api/budget")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetService budgetService;

    @GetMapping
    public BudgetDto get(Authentication auth) {
        return budgetService.get(getEmail(auth));
    }

    @PutMapping("/months/{month}")
    public ResponseEntity<Void> saveMonth(Authentication auth, @PathVariable YearMonth month,
                                          @Valid @RequestBody BudgetDto.MonthRequest request) {
        budgetService.saveMonth(getEmail(auth), month, request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/import")
    public ResponseEntity<Void> importYear(Authentication auth, @Valid @RequestBody BudgetDto.YearRequest request) {
        budgetService.importYear(getEmail(auth), request);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/pots")
    public BudgetDto.Pot savePot(Authentication auth, @Valid @RequestBody BudgetDto.PotRequest request) {
        return budgetService.savePot(getEmail(auth), request);
    }

    @DeleteMapping("/pots/{id}")
    public ResponseEntity<Void> deletePot(Authentication auth, @PathVariable UUID id) {
        budgetService.deletePot(getEmail(auth), id);
        return ResponseEntity.noContent().build();
    }

    private String getEmail(Authentication auth) {
        return (String) auth.getPrincipal();
    }
}

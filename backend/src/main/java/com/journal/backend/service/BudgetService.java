package com.journal.backend.service;

import com.journal.backend.dto.BudgetDto;
import com.journal.backend.dto.BudgetDto.*;
import com.journal.backend.exception.ResourceNotFoundException;
import com.journal.backend.model.BudgetEntry;
import com.journal.backend.model.BudgetGoal;
import com.journal.backend.model.SavingsPot;
import com.journal.backend.model.User;
import com.journal.backend.repository.BudgetEntryRepository;
import com.journal.backend.repository.BudgetGoalRepository;
import com.journal.backend.repository.SavingsPotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BudgetService {

    private final BudgetEntryRepository entryRepository;
    private final BudgetGoalRepository goalRepository;
    private final SavingsPotRepository potRepository;
    private final UserService userService;

    @Transactional(readOnly = true)
    public BudgetDto get(String email) {
        UUID userId = userService.getByEmail(email).getId();
        Map<LocalDate, List<Entry>> byMonth = entryRepository.findAllByUserIdOrderByMonthAscPositionAsc(userId).stream()
                .collect(Collectors.groupingBy(BudgetEntry::getMonth, TreeMap::new,
                        Collectors.mapping(e -> new Entry(e.getSection(), e.getName(), e.getAmount()), Collectors.toList())));
        return new BudgetDto(
                byMonth.entrySet().stream().map(e -> new Month(YearMonth.from(e.getKey()), e.getValue())).toList(),
                goalRepository.findAllByUserIdOrderByMonth(userId).stream()
                        .map(g -> new MonthAmount(YearMonth.from(g.getMonth()), g.getAmount())).toList(),
                potRepository.findAllByUserIdOrderByName(userId).stream().map(this::toDto).toList());
    }

    @Transactional
    public void saveMonth(String email, YearMonth month, MonthRequest request) {
        User user = userService.getByEmail(email);
        replaceEntries(user, List.of(new Month(month, request.entries())));
        if (request.goal() != null) {
            goalRepository.deleteBetween(user.getId(), month.atDay(1), month.atDay(1));
            saveGoal(user, month, request.goal());
        }
    }

    @Transactional
    public void importYear(String email, YearRequest request) {
        Set<YearMonth> seen = new HashSet<>();
        for (Month month : request.months()) {
            requireYear(month.month(), request.year());
            if (!seen.add(month.month())) throw new IllegalArgumentException("Month listed twice: " + month.month());
        }
        request.goals().forEach(goal -> requireYear(goal.month(), request.year()));

        User user = userService.getByEmail(email);
        replaceEntries(user, request.months());
        goalRepository.deleteBetween(user.getId(), LocalDate.of(request.year(), 1, 1), LocalDate.of(request.year(), 12, 1));
        request.goals().forEach(goal -> saveGoal(user, goal.month(), goal.amount()));
    }

    @Transactional
    public Pot savePot(String email, PotRequest request) {
        User user = userService.getByEmail(email);
        String name = request.name().trim();
        SavingsPot pot = potRepository.findByUserIdAndNameIgnoreCase(user.getId(), name)
                .orElseGet(() -> SavingsPot.builder().user(user).name(name).build());
        pot.setOpening(request.opening());
        pot.setTarget(request.target());
        Map<LocalDate, BigDecimal> values = new TreeMap<>();
        request.values().forEach(v -> values.put(v.month().atDay(1), v.amount()));
        pot.getValues().keySet().retainAll(values.keySet());
        pot.getValues().putAll(values);
        return toDto(potRepository.save(pot));
    }

    /** Budget entries with the pot's name stay. */
    @Transactional
    public void deletePot(String email, UUID id) {
        potRepository.delete(potRepository.findByIdAndUserId(id, userService.getByEmail(email).getId())
                .orElseThrow(() -> new ResourceNotFoundException("Savings pot", id)));
    }

    private void replaceEntries(User user, List<Month> months) {
        entryRepository.deleteMonths(user.getId(), months.stream().map(m -> m.month().atDay(1)).toList());
        List<BudgetEntry> entries = new ArrayList<>();
        for (Month month : months) {
            int position = 0;
            for (Entry entry : month.entries()) {
                entries.add(BudgetEntry.builder()
                        .user(user).month(month.month().atDay(1)).section(entry.section())
                        .position(position++).name(entry.name().trim()).amount(entry.amount())
                        .build());
            }
        }
        entryRepository.saveAll(entries);
    }

    private void saveGoal(User user, YearMonth month, BigDecimal amount) {
        goalRepository.save(BudgetGoal.builder().user(user).month(month.atDay(1)).amount(amount).build());
    }

    private static void requireYear(YearMonth month, int year) {
        if (month.getYear() != year) throw new IllegalArgumentException(month + " is not in " + year);
    }

    private Pot toDto(SavingsPot pot) {
        return new Pot(pot.getId(), pot.getName(), pot.getOpening(), pot.getTarget(),
                new TreeMap<>(pot.getValues()).entrySet().stream()
                        .map(v -> new MonthAmount(YearMonth.from(v.getKey()), v.getValue())).toList());
    }
}

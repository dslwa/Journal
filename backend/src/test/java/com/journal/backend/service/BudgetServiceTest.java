package com.journal.backend.service;

import com.journal.backend.dto.BudgetDto.*;
import com.journal.backend.exception.ResourceNotFoundException;
import com.journal.backend.model.BudgetSection;
import com.journal.backend.model.User;
import com.journal.backend.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class BudgetServiceTest {

    private static final String ME = "budget-me@test.local";
    private static final String OTHER = "budget-other@test.local";
    private static final YearMonth JAN = YearMonth.of(2026, 1);
    private static final YearMonth FEB = YearMonth.of(2026, 2);

    @Autowired BudgetService budget;
    @Autowired UserRepository users;
    @Autowired EntityManager em;

    @BeforeEach
    void createUsers() {
        for (String email : List.of(ME, OTHER)) {
            User user = new User();
            user.setEmail(email);
            user.setUsername(email);
            user.setPassword("x");
            users.save(user);
        }
    }

    @Test
    void savingAMonthReplacesOnlyThatMonthOfThatUser() {
        budget.saveMonth(ME, JAN, new MonthRequest(List.of(entry("Job", 100), entry("Gift", 5)), amount(2000)));
        budget.saveMonth(ME, FEB, new MonthRequest(List.of(entry("Job", 200)), null));
        budget.saveMonth(OTHER, JAN, new MonthRequest(List.of(entry("Other", 1)), null));

        budget.saveMonth(ME, JAN, new MonthRequest(List.of(entry("Job", 150)), null));
        em.flush();
        em.clear();

        var mine = budget.get(ME);
        assertEquals(List.of(JAN, FEB), mine.months().stream().map(Month::month).toList());
        assertEquals(1, mine.months().getFirst().entries().size());
        assertEquals(0, amount(150).compareTo(mine.months().getFirst().entries().getFirst().amount()));
        assertEquals(1, mine.goals().size());
        assertEquals("Other", budget.get(OTHER).months().getFirst().entries().getFirst().name());
    }

    @Test
    void importReplacesListedMonthsAndGoalsOfTheYear() {
        budget.saveMonth(ME, JAN, new MonthRequest(List.of(entry("Old", 1)), amount(1)));
        budget.saveMonth(ME, FEB, new MonthRequest(List.of(entry("Kept", 2)), amount(2)));

        budget.importYear(ME, new YearRequest(2026, List.of(new Month(JAN, List.of(entry("New", 3)))),
                List.of(new MonthAmount(JAN, amount(3)))));
        em.flush();
        em.clear();

        var mine = budget.get(ME);
        assertEquals(List.of("New", "Kept"), mine.months().stream().map(m -> m.entries().getFirst().name()).toList());
        assertEquals(1, mine.goals().size());
        assertThrows(IllegalArgumentException.class, () -> budget.importYear(ME,
                new YearRequest(2025, List.of(new Month(JAN, List.of())), List.of())));
    }

    @Test
    void potsAreMatchedByNameAndBelongToTheirUser() {
        budget.savePot(ME, new PotRequest("XTB", amount(10), null, List.of(new MonthAmount(JAN, amount(11)), new MonthAmount(FEB, amount(12)))));
        em.flush();
        em.clear();
        var pot = budget.savePot(ME, new PotRequest(" xtb ", amount(20), amount(500), List.of(new MonthAmount(FEB, amount(13)))));
        em.flush();
        em.clear();

        var pots = budget.get(ME).pots();
        assertEquals(1, pots.size());
        assertEquals("XTB", pots.getFirst().name());
        assertEquals(1, pots.getFirst().values().size());
        assertEquals(0, amount(13).compareTo(pots.getFirst().values().getFirst().amount()));
        assertThrows(ResourceNotFoundException.class, () -> budget.deletePot(OTHER, pot.id()));
        budget.deletePot(ME, pot.id());
        assertTrue(budget.get(ME).pots().isEmpty());
    }

    private static Entry entry(String name, int amount) {
        return new Entry(BudgetSection.INCOME, name, amount(amount));
    }

    private static BigDecimal amount(int value) {
        return BigDecimal.valueOf(value);
    }
}

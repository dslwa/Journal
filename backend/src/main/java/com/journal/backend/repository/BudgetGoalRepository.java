package com.journal.backend.repository;

import com.journal.backend.model.BudgetGoal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface BudgetGoalRepository extends JpaRepository<BudgetGoal, UUID> {

    List<BudgetGoal> findAllByUserIdOrderByMonth(UUID userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from BudgetGoal g where g.user.id = :userId and g.month between :from and :to")
    void deleteBetween(UUID userId, LocalDate from, LocalDate to);
}

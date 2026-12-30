package com.journal.backend.repository;

import com.journal.backend.model.BudgetEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface BudgetEntryRepository extends JpaRepository<BudgetEntry, UUID> {

    List<BudgetEntry> findAllByUserIdOrderByMonthAscPositionAsc(UUID userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from BudgetEntry e where e.user.id = :userId and e.month in :months")
    void deleteMonths(UUID userId, Collection<LocalDate> months);
}

package com.journal.backend.repository;

import com.journal.backend.model.SavingsPot;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SavingsPotRepository extends JpaRepository<SavingsPot, UUID> {

    @EntityGraph(attributePaths = "values")
    List<SavingsPot> findAllByUserIdOrderByName(UUID userId);

    Optional<SavingsPot> findByUserIdAndNameIgnoreCase(UUID userId, String name);

    Optional<SavingsPot> findByIdAndUserId(UUID id, UUID userId);
}

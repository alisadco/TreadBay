package com.treadbay.backend.repository;

import com.treadbay.backend.model.Shop;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ShopRepository extends JpaRepository<Shop, Long> {
    /** Held until the transaction ends, so nobody gets in with a code that is being changed. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Shop> findByJoinCode(String joinCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Shop s where s.id = :id")
    Optional<Shop> findLocked(Long id);
}

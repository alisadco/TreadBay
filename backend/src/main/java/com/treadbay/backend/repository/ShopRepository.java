package com.treadbay.backend.repository;

import com.treadbay.backend.model.Shop;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface ShopRepository extends JpaRepository<Shop, Long> {
    /** Held until the transaction ends, so nobody gets in with a code that is being changed. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Shop> findByJoinCode(String joinCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Shop s where s.id = :id")
    Optional<Shop> findLocked(Long id);

    @Query("select s from Shop s order by lower(s.name), s.id")
    List<Shop> findAllByName();

    @Query("select s.turnedOff from Shop s where s.id = :id")
    boolean isTurnedOff(Long id);

    /** Only writes when the time on record is older than this, so busy shops aren't saved on every click. */
    @Modifying
    @Transactional
    @Query(value = "update shops set last_used = now() where id = :id and (last_used is null or last_used < :before)", nativeQuery = true)
    void markUsed(Long id, Instant before);
}

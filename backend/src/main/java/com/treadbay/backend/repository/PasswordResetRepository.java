package com.treadbay.backend.repository;

import com.treadbay.backend.model.PasswordReset;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface PasswordResetRepository extends JpaRepository<PasswordReset, String> {

    /** Held until the transaction ends, so a link can't be used twice at once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from PasswordReset r where r.tokenHash = :hash")
    Optional<PasswordReset> findLocked(String hash);

    @Modifying
    @Transactional
    @Query("delete from PasswordReset r where r.userId = :userId")
    void deleteFor(Long userId);

    @Modifying
    @Transactional
    @Query("delete from PasswordReset r where r.expiresAt < :now")
    void deleteExpired(Instant now);
}

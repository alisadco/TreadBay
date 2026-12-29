package com.treadbay.backend.repository;

import com.treadbay.backend.model.RegistrationCode;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface RegistrationCodeRepository extends JpaRepository<RegistrationCode, Long> {

    @Query("select c from RegistrationCode c left join fetch c.usedByShop order by c.id desc")
    List<RegistrationCode> findNewestFirst();

    /** Held until the transaction ends, so a code can't open two shops. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<RegistrationCode> findByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from RegistrationCode c where c.id = :id")
    Optional<RegistrationCode> findLocked(Long id);
}

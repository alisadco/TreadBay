package com.treadbay.backend.repository;

import com.treadbay.backend.model.AdminLogin;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface AdminLoginRepository extends JpaRepository<AdminLogin, String> {

    /** Keeps the secret that is already there, if there is one. */
    @Modifying
    @Query(value = "insert into admin_logins (email, secret) values (:email, :secret) on conflict do nothing", nativeQuery = true)
    void start(String email, String secret);

    /** Held until the transaction ends, so the same code can't be used twice at once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from AdminLogin a where a.email = :email")
    Optional<AdminLogin> findLocked(String email);
}

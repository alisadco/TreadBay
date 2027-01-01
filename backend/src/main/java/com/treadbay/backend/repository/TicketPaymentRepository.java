package com.treadbay.backend.repository;

import com.treadbay.backend.model.TicketPayment;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketPaymentRepository extends JpaRepository<TicketPayment, Long> {
    @EntityGraph(attributePaths = "ticket")
    List<TicketPayment> findByTicketShopIdAndVoidedAtIsNullAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
        Long shopId, Instant from, Instant to);
}

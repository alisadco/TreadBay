package com.treadbay.backend.dto;

import com.treadbay.backend.model.TicketPayment;
import com.treadbay.backend.model.User;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * A payment, or a refund of the payment refundOf, whose amount is negative. Voided ones don't count.
 * by is null for payments from before the app kept track of who took them.
 */
public record PaymentResponse(Long id, String method, BigDecimal amount, String date, Instant at, String by,
    Long refundOf, String reason, Voided voided) {

    public record Voided(Instant at, String by, String reason) {}

    public static PaymentResponse from(TicketPayment p) {
        return new PaymentResponse(p.getId(), p.getMethod(), p.getAmount(),
            LocalDate.ofInstant(p.getCreatedAt(), ZoneId.systemDefault()).toString(), p.getCreatedAt(), name(p.getTakenBy()),
            p.isRefund() ? p.getRefundOf().getId() : null, p.getReason(),
            p.isVoided() ? new Voided(p.getVoidedAt(), name(p.getVoidedBy()), p.getVoidReason()) : null);
    }

    private static String name(User user) {
        return user == null ? null : user.getFullName();
    }
}

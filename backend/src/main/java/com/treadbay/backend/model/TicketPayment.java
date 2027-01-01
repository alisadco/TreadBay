package com.treadbay.backend.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

/** Money taken for a ticket, or given back: a refund has a negative amount. Never deleted, only voided. */
@Entity
@Table(name = "ticket_payments")
public class TicketPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id")
    private Ticket ticket;

    private String method;

    private BigDecimal amount;

    @Column(name = "created_at", insertable = false, updatable = false)
    private Instant createdAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User takenBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "refund_of")
    private TicketPayment refundOf;

    private String reason;

    @Column(name = "voided_at")
    private Instant voidedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "voided_by")
    private User voidedBy;

    @Column(name = "void_reason")
    private String voidReason;

    protected TicketPayment() {}

    public TicketPayment(Ticket ticket, String method, BigDecimal amount, User takenBy) {
        this.ticket = ticket;
        this.method = method;
        this.amount = amount;
        this.takenBy = takenBy;
    }

    public TicketPayment refund(String refundMethod, BigDecimal refundAmount, String why, User by) {
        TicketPayment refund = new TicketPayment(ticket, refundMethod, refundAmount.negate(), by);
        refund.refundOf = this;
        refund.reason = why;
        return refund;
    }

    public void makeVoid(String why, User by) {
        voidedAt = Instant.now();
        voidedBy = by;
        voidReason = why;
    }

    public Long getId() { return id; }
    public Ticket getTicket() { return ticket; }
    public String getMethod() { return method; }
    public BigDecimal getAmount() { return amount; }
    public Instant getCreatedAt() { return createdAt; }
    public User getTakenBy() { return takenBy; }
    public TicketPayment getRefundOf() { return refundOf; }
    public boolean isRefund() { return refundOf != null; }
    public String getReason() { return reason; }
    public Instant getVoidedAt() { return voidedAt; }
    public boolean isVoided() { return voidedAt != null; }
    public User getVoidedBy() { return voidedBy; }
    public String getVoidReason() { return voidReason; }
}

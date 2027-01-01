package com.treadbay.backend.service;

import com.treadbay.backend.dto.PaymentRequest;
import com.treadbay.backend.dto.PaymentResponse;
import com.treadbay.backend.dto.RefundRequest;
import com.treadbay.backend.model.Ticket;
import com.treadbay.backend.model.TicketPayment;
import com.treadbay.backend.model.User;
import com.treadbay.backend.repository.TicketPaymentRepository;
import com.treadbay.backend.repository.TicketRepository;
import com.treadbay.backend.repository.UserRepository;
import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Keeps a full history: payments are voided or refunded, never deleted. No money moves here; it only keeps the records. */
@Service
@Transactional
public class PaymentService {

    private final TicketRepository tickets;
    private final TicketPaymentRepository payments;
    private final UserRepository users;
    private final BoardService board;
    private final ShopAccess access;

    public PaymentService(TicketRepository tickets, TicketPaymentRepository payments, UserRepository users,
            BoardService board, ShopAccess access) {
        this.tickets = tickets;
        this.payments = payments;
        this.users = users;
        this.board = board;
        this.access = access;
    }

    public List<PaymentResponse> list(Long shopId, Long ticketId, Principal principal) {
        access.requireMember(shopId, principal);
        return tickets.findByIdAndShopId(ticketId, shopId)
            .map(ticket -> ticket.getPayments().stream().map(PaymentResponse::from).toList())
            .orElse(List.of());
    }

    public void pay(Long shopId, Long ticketId, PaymentRequest request, Principal principal) {
        access.requireMember(shopId, principal);
        // locking the ticket stops two people from paying the same balance
        Ticket ticket = tickets.findLockedByIdAndShopId(ticketId, shopId).orElseThrow(Errors::badRequest);
        if (request.amount().compareTo(ticket.balance()) > 0) {
            throw Errors.badRequest("The payment is more than what is still owed.");
        }
        payments.save(new TicketPayment(ticket, request.method(), request.amount(), me(principal)));
    }

    /** Records money given back, in full or in part. */
    public void refund(Long shopId, Long ticketId, Long paymentId, RefundRequest request, Principal principal) {
        TicketPayment payment = findForManager(shopId, ticketId, paymentId, principal);
        if (payment.isRefund()) throw Errors.conflict("A refund can’t be refunded. If it was a mistake, void it.");
        BigDecimal left = refundsOf(payment).stream().map(TicketPayment::getAmount).reduce(payment.getAmount(), BigDecimal::add);
        if (request.amount().compareTo(left) > 0) {
            throw Errors.badRequest("The refund is more than what is left of this payment.");
        }
        requireStillPaid(shopId, payment.getTicket(), request.amount());
        payments.save(payment.refund(request.method(), request.amount(), request.reason().trim(), me(principal)));
    }

    /** Marks a payment or refund that was entered by mistake. It stays in the history but no longer counts. */
    public void makeVoid(Long shopId, Long ticketId, Long paymentId, String reason, Principal principal) {
        TicketPayment payment = findForManager(shopId, ticketId, paymentId, principal);
        if (!refundsOf(payment).isEmpty()) {
            throw Errors.conflict("This payment has a refund. Void the refund first, if that was a mistake too.");
        }
        requireStillPaid(shopId, payment.getTicket(), payment.getAmount());
        payment.makeVoid(reason.trim(), me(principal));
    }

    private TicketPayment findForManager(Long shopId, Long ticketId, Long paymentId, Principal principal) {
        access.requireManager(shopId, principal);
        Ticket ticket = tickets.findLockedByIdAndShopId(ticketId, shopId).orElseThrow(Errors::notFound);
        TicketPayment payment = ticket.getPayments().stream().filter(p -> p.getId().equals(paymentId))
            .findFirst().orElseThrow(Errors::notFound);
        if (payment.isVoided()) throw Errors.conflict("This was already voided.");
        return payment;
    }

    private List<TicketPayment> refundsOf(TicketPayment payment) {
        return payment.getTicket().getPayments().stream()
            .filter(p -> !p.isVoided() && p.isRefund() && p.getRefundOf().getId().equals(payment.getId())).toList();
    }

    // Invoice is only for fully paid tickets
    private void requireStillPaid(Long shopId, Ticket ticket, BigDecimal less) {
        if (board.isInvoiced(shopId, ticket.getId()) && less.compareTo(ticket.balance().negate()) > 0) {
            throw Errors.conflict("This ticket is in Invoice, so it has to stay fully paid. Move it to another column first.");
        }
    }

    private User me(Principal principal) {
        return users.findByEmail(principal.getName()).orElseThrow(Errors::unauthorized);
    }
}

package com.treadbay.backend.api;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class PaymentsIT extends ApiTest {

    private JsonNode payments(long ticket) throws Exception {
        return read(200, shop + "/tickets/" + ticket + "/payments");
    }

    private int paid(long ticket) throws Exception {
        return read(200, shop + "/tickets/" + ticket).get("paid").asInt();
    }

    private long id(long ticket, int index) throws Exception {
        return payments(ticket).get(index).get("id").asLong();
    }

    private String makeVoid(int status, long ticket, long payment) throws Exception {
        return message(send(status, shop + "/tickets/" + ticket + "/payments/" + payment + "/void", Map.of("reason", " Wrong ticket ")));
    }

    private String refund(int status, long ticket, long payment, int amount) throws Exception {
        return message(send(status, shop + "/tickets/" + ticket + "/payments/" + payment + "/refund",
            Map.of("method", "CARD", "amount", amount, "reason", " Returned a tire ")));
    }

    private static String message(JsonNode answer) {
        return answer == null ? null : answer.get("message").stringValue();
    }

    @Test
    void aVoidedPaymentStaysInTheHistoryButNoLongerCounts() throws Exception {
        long ticket = addTicket(100);
        pay(200, ticket, 100);
        long payment = id(ticket, 0);
        makeVoid(200, ticket, payment);
        assertEquals(0, paid(ticket));
        var row = payments(ticket).get(0);
        assertEquals(100, row.get("amount").asInt());
        assertEquals("Sam", row.get("by").stringValue());
        assertEquals("Sam", row.get("voided").get("by").stringValue());
        assertEquals("Wrong ticket", row.get("voided").get("reason").stringValue());
        assertTrue(row.get("voided").get("at").stringValue().startsWith("20"));

        assertEquals("This was already voided.", makeVoid(409, ticket, payment));
        assertEquals("This was already voided.", refund(409, ticket, payment, 1));
        pay(200, ticket, 100); // the balance is owed again
        send(409, shop + "/tickets/" + ticket + "/delete");
    }

    @Test
    void refundsUpToWhatIsLeftOfAPayment() throws Exception {
        long ticket = addTicket(100);
        pay(200, ticket, 60);
        pay(200, ticket, 40);
        long payment = id(ticket, 0);
        refund(200, ticket, payment, 50);
        assertEquals(50, paid(ticket));
        assertEquals("The refund is more than what is left of this payment.", refund(400, ticket, payment, 11));
        refund(200, ticket, payment, 10);
        assertEquals(40, paid(ticket));

        var row = payments(ticket).get(2);
        assertEquals(-50, row.get("amount").asInt());
        assertEquals(payment, row.get("refundOf").asLong());
        assertEquals("Returned a tire", row.get("reason").stringValue());
        assertEquals("Sam", row.get("by").stringValue());
        assertTrue(row.get("voided").isNull());

        assertTrue(refund(409, ticket, id(ticket, 2), 1).contains("can’t be refunded"));
        assertTrue(makeVoid(409, ticket, payment).contains("Void the refund first"));
        makeVoid(200, ticket, id(ticket, 2));
        makeVoid(200, ticket, id(ticket, 3));
        assertEquals(100, paid(ticket));
        makeVoid(200, ticket, payment);
        assertEquals(40, paid(ticket));
    }

    @Test
    void anInvoicedTicketStaysFullyPaid() throws Exception {
        long ticket = addTicket(100);
        pay(200, ticket, 100);
        long payment = id(ticket, 0);
        move(204, ticket, "invoice");
        String refusal = "This ticket is in Invoice, so it has to stay fully paid. Move it to another column first.";
        assertEquals(refusal, makeVoid(409, ticket, payment));
        assertEquals(refusal, refund(409, ticket, payment, 1));
        save(200, ticket, ticket(null, null, line("Rotate", 80)));
        refund(200, ticket, payment, 20); // what was paid too much
        assertEquals(refusal, refund(409, ticket, payment, 1));
        move(204, ticket, "estimate");
        refund(200, ticket, payment, 80);
        assertEquals(0, paid(ticket));
    }

    @Test
    void paymentsOfOtherTicketsAndShopsAreOutOfReach() throws Exception {
        long ticket = addTicket(100);
        long other = addTicket(100);
        pay(200, ticket, 100);
        long payment = id(ticket, 0);
        makeVoid(404, other, payment);
        makeVoid(404, 999999, payment);
        refund(404, other, payment, 1);
        as(register(), () -> makeVoid(404, ticket, payment));
        assertEquals(100, paid(ticket));
    }
}

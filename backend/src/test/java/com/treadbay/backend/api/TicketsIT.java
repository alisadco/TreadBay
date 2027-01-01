package com.treadbay.backend.api;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class TicketsIT extends ApiTest {

    private String path(long ticketId) {
        return shop + "/tickets/" + ticketId;
    }

    private JsonNode onlyTicket() throws Exception {
        return read(200, shop + "/tickets").get(0);
    }

    @Test
    void savesATicket() throws Exception {
        long ann = addCustomer("Ann", "3135550101");
        long car = addCar(ann, civic(""));
        long id = addTicket();
        assertEquals("", onlyTicket().get("car").stringValue());

        var body = new HashMap<>(ticket(ann, car,
            Map.of("name", " Tires ", "price", 100, "items", "[]", "extra", "{\"kind\":\"discount\"}"), line("Rotate", 20)));
        body.put("odoIn", 10);
        body.put("odoOut", 12);
        save(200, id, body);

        var saved = onlyTicket();
        assertEquals("Red 2019 Honda Civic", saved.get("car").stringValue());
        assertEquals("MI ABC123", saved.get("plate").stringValue());
        assertEquals("Ann", saved.get("customerName").stringValue());
        assertEquals(120, saved.get("price").asInt());
        assertEquals(saved, read(200, path(id)));
        read(404, path(999999));
        var services = read(200, path(id) + "/services");
        assertEquals("Tires", services.get(0).get("name").stringValue());
        assertEquals("{}", services.get(1).get("extra").stringValue());
        assertEquals(0, read(200, path(999999) + "/services").size());
    }

    @Test
    void theOdometerCanNotGoBackwards() throws Exception {
        var body = new HashMap<>(ticket(null, null));
        body.put("odoIn", 10);
        body.put("odoOut", 5);
        assertEquals("Odometer out can’t be lower than odometer in.",
            save(400, addTicket(), body).get("message").stringValue());
    }

    @Test
    void filtersTickets() throws Exception {
        long ann = addCustomer("Ann", "3135550101");
        long car = addCar(ann, Map.of("year", 2001, "make", "Kia", "model", "Rio"));
        save(200, addTicket(), ticket(ann, car));
        addTicket();
        assertEquals(2, read(200, shop + "/tickets").size());
        assertEquals(1, read(200, shop + "/tickets?customerId=" + ann).size());
        assertEquals(1, read(200, shop + "/tickets?vehicleId=" + car).size());
        assertTrue(read(200, shop + "/tickets?vehicleId=" + car).get(0).get("plate").isNull());
    }

    @Test
    void theCarMustBelongToTheCustomer() throws Exception {
        long ann = addCustomer("Ann", "3135550101");
        long bob = addCustomer("Bob", "3135550102");
        long car = addCar(ann, civic(""));
        long other = addCar(ann, Map.of("year", 2001, "make", "Kia", "model", "Rio"));
        long id = addTicket();
        save(400, id, ticket(bob, car));
        save(400, id, ticket(null, car));
        save(400, id, ticket(999999L, null));
        save(400, id, ticket(ann, 999999L));
        save(400, 999999, ticket(null, null));

        // a sold car stays on the tickets it was already on, but nowhere else
        save(200, id, ticket(ann, car));
        send(200, shop + "/customers/" + ann + "/cars/" + car + "/remove");
        save(200, id, ticket(ann, car));
        save(400, id, ticket(bob, car));
        save(200, id, ticket(ann, null));
        save(400, id, ticket(ann, car));
        save(200, id, ticket(ann, other));
        save(400, id, ticket(ann, car));
    }

    @Test
    void addsAndRemovesTagsOneAtATime() throws Exception {
        long id = addTicket();
        var rush = Map.of("name", " Rush ", "color", "#1d4ed8");
        send(200, path(id) + "/tags", rush);
        send(200, path(id) + "/tags", rush); // someone else just added the same one
        send(200, path(id) + "/tags", Map.of("name", "Fleet", "color", "#1d4ed8"));
        assertEquals(List.of("Rush", "Fleet"), tags());
        assertEquals(0, onlyTicket().get("version").asInt()); // doesn't get in the way of someone editing the ticket
        send(200, path(id) + "/tags/remove", rush);
        send(200, path(id) + "/tags/remove", rush);
        assertEquals(List.of("Fleet"), tags());
        for (int i = 1; i < 10; i++) send(200, path(id) + "/tags", Map.of("name", "Tag " + i, "color", "#1d4ed8"));
        send(409, path(id) + "/tags", rush);
        assertEquals(10, tags().size());
        send(400, path(id) + "/tags", Map.of("name", "Rush", "color", "red"));
        send(404, path(999999) + "/tags", rush);
    }

    private List<String> tags() throws Exception {
        return onlyTicket().get("tags").valueStream().map(t -> t.get("name").stringValue()).toList();
    }

    @Test
    void aSaveFromAnOlderScreenIsRefused() throws Exception {
        long id = addTicket();
        var mine = ticket(null, null, line("Alignment", 90));
        mine.put("version", 0);
        assertEquals(1, send(200, path(id), mine).get("version").asInt());
        var theirs = ticket(null, null, line("Tire", 100));
        theirs.put("version", 0);
        String refusal = send(412, path(id), theirs).get("message").stringValue();
        assertEquals("Someone else changed this ticket. Load the latest version, then make your change again.", refusal);
        assertEquals("Alignment", onlyTicket().get("service").stringValue());
        theirs.put("version", 1);
        assertEquals(2, send(200, path(id), theirs).get("version").asInt());

        theirs.remove("version"); // a page from before tickets had versions
        refusal = send(400, path(id), theirs).get("message").stringValue();
        assertEquals("This page is out of date. Reload it, then try again.", refusal);
    }

    @Test
    void onlyOneOfManySavesAtTheSameTimeCounts() throws Exception {
        long id = addTicket();
        try (var people = Executors.newFixedThreadPool(6)) {
            var body = ticket(null, null, line("Tire", 100));
            body.put("version", 0);
            var saves = people.invokeAll(Collections.nCopies(6, (Callable<Integer>) () -> {
                try {
                    send(200, path(id), body);
                    return 1;
                } catch (AssertionError refused) {
                    return 0;
                }
            }));
            int saved = 0;
            for (var save : saves) saved += save.get();
            assertEquals(1, saved);
        }
        assertEquals(1, onlyTicket().get("version").asInt());
    }

    @Test
    void takesPaymentsUpToTheBalance() throws Exception {
        long id = addTicket(100);
        pay(200, id, 60);
        pay(400, id, 41);
        pay(200, id, 40);
        pay(400, 999999, 1);
        assertEquals(100, onlyTicket().get("paid").asInt());
        var payments = read(200, path(id) + "/payments");
        assertEquals("CASH", payments.get(0).get("method").stringValue());
        assertEquals(0, read(200, path(999999) + "/payments").size());

        String refusal = send(409, path(id) + "/delete").get("message").stringValue();
        assertEquals("This ticket has payments. Remove them first, then delete it.", refusal);
        for (JsonNode payment : payments) send(200, path(id) + "/payments/" + payment.get("id") + "/delete");
        send(200, path(id) + "/delete");
        send(200, path(id) + "/delete"); // already gone
        assertEquals(0, read(200, shop + "/tickets").size());
    }

    @Test
    void onlyPaidTicketsCanBeInvoiced() throws Exception {
        long id = addTicket(100);
        long free = addTicket();
        move(409, id, "invoice");
        move(409, free, "invoice"); // nothing to pay is not the same as paid
        pay(200, id, 100);
        move(204, id, "invoice");

        // an invoiced ticket can't grow or lose its payments
        save(409, id, ticket(null, null, line("Rotate", 101)));
        save(200, id, ticket(null, null, line("Rotate", 90)));
        save(200, id, ticket(null, null, line("Rotate", 100))); // still covered by what was paid
        long payment = read(200, path(id) + "/payments").get(0).get("id").asLong();
        String refusal = send(409, path(id) + "/payments/" + payment + "/delete").get("message").stringValue();
        assertEquals("This ticket is in Invoice. Move it to another column first, then remove the payment.", refusal);
        refusal = send(409, path(id) + "/delete").get("message").stringValue();
        assertEquals("This ticket has payments. Move it out of Invoice and remove them, then delete it.", refusal);
    }
}

package com.treadbay.backend.api;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class NotesIT extends ApiTest {

    private String coworker() throws Exception {
        String code = read(200, "/api/auth/me").get("shops").get(0).get("joinCode").stringValue();
        String address = register();
        as(address, () -> send(204, "/api/shops/join", Map.of("code", code)));
        return address;
    }

    private String path(long ticket) {
        return shop + "/tickets/" + ticket + "/notes";
    }

    private long write(long ticket, String body) throws Exception {
        send(200, path(ticket), Map.of("body", body));
        var notes = read(200, path(ticket)).get("notes");
        return notes.get(notes.size() - 1).get("id").asLong();
    }

    private void expectCard(long ticket, int total, int unread, String body) throws Exception {
        JsonNode summaries = read(200, shop + "/notes");
        assertEquals(1, summaries.size());
        JsonNode s = summaries.get(0);
        assertEquals(ticket, s.get("ticketId").asLong());
        assertEquals(total, s.get("total").asInt());
        assertEquals(unread, s.get("unread").asInt());
        assertEquals(body, s.get("body").isNull() ? null : s.get("body").stringValue());
        assertEquals(body == null, s.get("author").isNull());
    }

    @Test
    void aNoteIsNewToEveryoneElseUntilTheyReadIt() throws Exception {
        long ticket = addTicket(20);
        addTicket(30); // no notes, so it isn't listed
        assertEquals(0, read(200, shop + "/notes").size());
        String mike = coworker();
        String sara = coworker();
        long[] ids = new long[2];
        as(mike, () -> {
            write(ticket, "  Stud is stripped ");
            ids[0] = write(ticket, "Car is on lift 2");
            expectCard(ticket, 2, 0, null); // your own are never new
        });
        expectCard(ticket, 2, 2, "Car is on lift 2");
        var before = read(200, path(ticket));
        assertEquals(0, before.get("lastRead").asLong());
        assertEquals("Stud is stripped", before.get("notes").get(0).get("body").stringValue());
        assertFalse(before.get("notes").get(0).get("mine").asBoolean());

        send(200, path(ticket) + "/read", Map.of("noteId", ids[0]));
        expectCard(ticket, 2, 0, null);
        assertEquals(ids[0], read(200, path(ticket)).get("lastRead").asLong());
        as(sara, () -> expectCard(ticket, 2, 2, "Car is on lift 2")); // still new to her

        // reading an older note changes nothing, and nobody can read ahead
        send(200, path(ticket) + "/read", Map.of("noteId", 1));
        send(200, path(ticket) + "/read", Map.of("noteId", 999999999));
        expectCard(ticket, 2, 0, null);
        as(mike, () -> ids[1] = write(ticket, "Done"));
        expectCard(ticket, 3, 1, "Done");
        as(mike, () -> send(200, path(ticket) + "/" + ids[1] + "/delete"));
        expectCard(ticket, 2, 0, null);
    }

    @Test
    void techsDeleteOnlyTheirOwnNotes() throws Exception {
        long ticket = addTicket(20);
        long mine = write(ticket, "From the owner");
        as(coworker(), () -> {
            long own = write(ticket, "From a tech");
            send(403, path(ticket) + "/" + mine + "/delete");
            send(200, path(ticket) + "/" + own + "/delete");
            write(ticket, "Another");
        });
        var notes = read(200, path(ticket)).get("notes");
        assertEquals(2, notes.size());
        send(200, path(ticket) + "/" + notes.get(1).get("id") + "/delete"); // an owner can delete a tech's
        assertEquals(1, read(200, path(ticket)).get("notes").size());
        // a note is only reached through its own ticket
        send(200, path(addTicket()) + "/" + mine + "/delete");
        assertEquals(1, read(200, path(ticket)).get("notes").size());
    }

    @Test
    void badNotesAndStrangersAreRefused() throws Exception {
        long ticket = addTicket(20);
        long note = write(ticket, "x".repeat(1000));
        for (String body : new String[] {"", "   ", "x".repeat(1001)}) send(400, path(ticket), Map.of("body", body));
        send(400, path(ticket) + "/read", Map.of());
        send(404, path(999999), Map.of("body", "hi"));
        as(register(), () -> {
            read(404, shop + "/notes");
            read(404, path(ticket));
            send(404, path(ticket), Map.of("body", "hi"));
            send(404, path(ticket) + "/read", Map.of("noteId", note));
            send(404, path(ticket) + "/" + note + "/delete");
            // nor through a shop of their own
            String theirs = "/api/shops/" + send(201, "/api/shops", Map.of("name", "Other", "phone", "313-555-0100")).get("id");
            read(404, theirs + "/tickets/" + ticket + "/notes");
            assertEquals(0, read(200, theirs + "/notes").size());
        });
        assertEquals(1, read(200, path(ticket)).get("notes").size());
    }

    @Test
    void aTicketWithNotesCanBeDeletedAndNotesOutliveTheirWriter() throws Exception {
        long ticket = addTicket(20);
        String mike = coworker();
        as(mike, () -> write(ticket, "Hello"));
        for (JsonNode m : read(200, shop + "/members")) {
            if (m.get("email").stringValue().equals(mike)) send(204, shop + "/members/" + m.get("id") + "/remove");
        }
        assertEquals("Sam", read(200, path(ticket)).get("notes").get(0).get("author").stringValue());
        send(200, path(ticket) + "/read", Map.of("noteId", 999999999));
        send(200, shop + "/tickets/" + ticket + "/delete");
        assertEquals(0, read(200, shop + "/notes").size());
    }
}

package com.treadbay.backend.api;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class RolesIT extends ApiTest {

    private String role() throws Exception {
        for (JsonNode s : read(200, "/api/auth/me").get("shops")) {
            if (shop.endsWith("/" + s.get("id"))) return s.get("role").stringValue();
        }
        return null;
    }

    private void join() throws Exception {
        send(204, "/api/shops/join", Map.of("code", code));
    }

    private String code;

    /** Someone new who joined with the code. */
    private String coworker() throws Exception {
        code = read(200, "/api/auth/me").get("shops").get(0).get("joinCode").stringValue();
        String address = register();
        as(address, this::join);
        return address;
    }

    private long idOf(String address) throws Exception {
        for (JsonNode m : read(200, shop + "/members")) {
            if (m.get("email").stringValue().equals(address)) return m.get("id").asLong();
        }
        throw new AssertionError(address + " is not in the shop");
    }

    private JsonNode setRole(int status, long id, String role) throws Exception {
        return send(status, shop + "/members/" + id + "/role", Map.of("role", role));
    }

    @Test
    void theCreatorIsTheOwnerAndOthersStartAsTechs() throws Exception {
        assertEquals("OWNER", role());
        String tech = coworker();
        as(tech, () -> assertEquals("TECH", role()));
        var members = read(200, shop + "/members");
        assertEquals(2, members.size());
        assertEquals("Sam", members.get(0).get("name").stringValue());
        // using the code again changes nothing
        join();
        assertEquals("OWNER", role());
    }

    @Test
    void onlyOwnersSeePeopleAndChooseRoles() throws Exception {
        String other = coworker();
        long otherId = idOf(other);
        long myId = idOf(email);
        for (String notOwner : new String[] {"TECH", "MANAGER"}) {
            setRole(204, otherId, notOwner);
            as(other, () -> {
                read(403, shop + "/members");
                setRole(403, otherId, "OWNER");
                setRole(403, myId, "TECH");
            });
        }
        setRole(204, otherId, "OWNER");
        as(other, () -> {
            assertEquals("OWNER", role());
            setRole(204, myId, "TECH"); // an owner can change another owner
        });
        read(403, shop + "/members");
    }

    @Test
    void techsCannotSeeProfitOrDeleteTickets() throws Exception {
        long ticket = addTicket(20);
        long paid = addTicket(20);
        String other = coworker();
        long otherId = idOf(other);
        String report = shop + "/reports/revenue?by=DAY&zone=UTC";
        as(other, () -> {
            assertEquals("Only an owner or manager can do that.", read(403, report).get("message").stringValue());
            send(403, shop + "/tickets/" + ticket + "/delete");
            assertEquals(2, read(200, shop + "/tickets").size());
            addTicket(30); // everyday work is allowed
            pay(200, paid, 20);
            long payment = read(200, shop + "/tickets/" + paid + "/payments").get(0).get("id").asLong();
            String path = shop + "/tickets/" + paid + "/payments/" + payment;
            send(403, path + "/void", Map.of("reason", "Oops"));
            send(403, path + "/refund", Map.of("method", "CASH", "amount", 5, "reason", "Oops"));
        });
        setRole(204, otherId, "MANAGER");
        as(other, () -> {
            read(200, report);
            send(200, shop + "/tickets/" + ticket + "/delete");
        });
    }

    @Test
    void aShopKeepsAnOwner() throws Exception {
        String other = coworker();
        long myId = idOf(email);
        assertTrue(setRole(409, myId, "MANAGER").get("message").stringValue().contains("needs an owner"));
        send(409, shop + "/leave");
        setRole(204, myId, "OWNER"); // no change
        setRole(204, idOf(other), "OWNER");
        send(204, shop + "/leave");
        as(other, () -> {
            assertEquals(1, read(200, shop + "/members").size());
            // the last person may leave, and whoever returns to the empty shop owns it
            send(204, shop + "/leave");
            join();
            assertEquals("OWNER", role());
        });
        join();
        assertEquals("TECH", role());
    }

    private String joinCode() throws Exception {
        for (JsonNode s : read(200, "/api/auth/me").get("shops")) {
            if (shop.endsWith("/" + s.get("id"))) return s.get("joinCode").stringValue();
        }
        return null;
    }

    @Test
    void aRemovedPersonLosesTheShopAndCannotComeBackWithTheOldCode() throws Exception {
        String other = coworker();
        long otherId = idOf(other);
        long myId = idOf(email);
        addTicket(20);
        as(other, () -> {
            send(201, "/api/shops", Map.of("name", "Second", "phone", "313-555-0100"));
            send(204, shop + "/default");
        });
        send(204, shop + "/members/" + otherId + "/remove");
        assertEquals(1, read(200, shop + "/members").size());
        assertEquals(1, read(200, shop + "/tickets").size());
        String newCode = joinCode();
        assertNotEquals(code, newCode);
        as(other, () -> {
            read(404, shop + "/tickets");
            // their own shop is still there, and opens instead
            var me = read(200, "/api/auth/me");
            assertEquals(1, me.get("shops").size());
            assertEquals(me.get("shops").get(0).get("id").asLong(), me.get("defaultShopId").asLong());
            send(404, "/api/shops/join", Map.of("code", code));
            send(204, "/api/shops/join", Map.of("code", newCode)); // invited again
            assertEquals("TECH", role());
        });
        send(404, shop + "/members/999999/remove");
        assertTrue(send(400, shop + "/members/" + myId + "/remove").get("message").stringValue().contains("Leave shop"));
    }

    @Test
    void someoneWithNoOtherShopCanBeRemoved() throws Exception {
        String other = coworker();
        send(204, shop + "/members/" + idOf(other) + "/remove");
        as(other, () -> {
            var me = read(200, "/api/auth/me");
            assertEquals(0, me.get("shops").size());
            assertTrue(me.get("defaultShopId").isNull());
        });
    }

    @Test
    void onlyOwnersRemovePeopleAndChangeTheCode() throws Exception {
        String other = coworker();
        long otherId = idOf(other);
        long myId = idOf(email);
        for (String notOwner : new String[] {"TECH", "MANAGER"}) {
            setRole(204, otherId, notOwner);
            as(other, () -> {
                send(403, shop + "/members/" + myId + "/remove");
                send(403, shop + "/join-code");
            });
        }
        as(register(), () -> {
            send(404, shop + "/members/" + myId + "/remove");
            send(404, shop + "/join-code");
        });
        assertEquals(code, joinCode());
        send(204, shop + "/join-code");
        assertNotEquals(code, joinCode());
        assertEquals(2, read(200, shop + "/members").size()); // everyone stays
        as(register(), () -> send(404, "/api/shops/join", Map.of("code", code)));
    }

    @Test
    void strangersAndBadRolesAreRefused() throws Exception {
        long myId = idOf(email);
        setRole(400, myId, "BOSS");
        send(400, shop + "/members/" + myId + "/role", Map.of());
        setRole(404, 999999, "TECH");
        as(register(), () -> {
            read(404, shop + "/members");
            setRole(404, myId, "TECH");
        });
    }
}

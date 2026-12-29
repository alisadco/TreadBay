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
        String other = coworker();
        long otherId = idOf(other);
        String report = shop + "/reports/revenue?by=DAY&zone=UTC";
        as(other, () -> {
            assertEquals("Only an owner or manager can do that.", read(403, report).get("message").stringValue());
            send(403, shop + "/tickets/" + ticket + "/delete");
            assertEquals(1, read(200, shop + "/tickets").size());
            addTicket(30); // everyday work is allowed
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

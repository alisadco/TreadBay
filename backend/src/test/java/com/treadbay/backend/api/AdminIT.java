package com.treadbay.backend.api;

import static org.junit.jupiter.api.Assertions.*;

import com.treadbay.backend.service.Attempts;
import com.treadbay.backend.service.AuthCodes;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

/** A site with an admin, so new shops need a registration code. */
@TestPropertySource(properties = {"ADMIN_EMAIL= Boss@Example.com ", "APP_URL=https://shop.example/"})
class AdminIT extends ApiTest {

    private static final String BOSS = "boss@example.com";
    private static final Map<String, Object> PERMANENT = Map.of("kind", "PERMANENT");

    @Autowired JdbcTemplate db;
    @Autowired Attempts attempts;

    @Override
    @BeforeEach
    void createUserAndShop() throws Exception {
        if (db.queryForObject("select count(*) from users where email = ?", Integer.class, BOSS) == 0) {
            email = null;
            send(201, "/api/auth/register", Map.of("email", BOSS, "password", "password123", "fullName", "Boss"));
        }
        db.update("delete from admin_logins");
        email = register();
        signInAdmin();
        shop = open(makeCode(PERMANENT));
    }

    private void signInAdmin() throws Exception {
        asAdmin(() -> {
            String key = read(200, "/api/admin/login").get("setupKey").stringValue();
            send(204, "/api/admin/login", Map.of("code", AuthCodes.at(key, 0)));
        });
    }

    private final MockHttpSession adminSession = new MockHttpSession();

    private void asAdmin(Action action) throws Exception {
        session = adminSession;
        adminSite = "yes";
        try {
            as(BOSS, action);
        } finally {
            session = null;
            adminSite = null;
        }
    }

    private static Map<String, Object> newCode(Map<String, Object> access, Instant useBy) {
        var body = new HashMap<String, Object>(Map.of("access", access, "madeFor", " Northside "));
        if (useBy != null) body.put("useBy", useBy.toString());
        return body;
    }

    private String made;

    private String makeCode(Map<String, Object> access) throws Exception {
        asAdmin(() -> made = send(200, "/api/admin/codes", newCode(access, null)).get("code").stringValue());
        return made;
    }

    private static Map<String, Object> trial(int days) {
        return Map.of("kind", "TRIAL", "trialDays", days);
    }

    private static Map<String, Object> until(Instant end) {
        return Map.of("kind", "UNTIL", "ends", end.toString());
    }

    private JsonNode create(int status, String code) throws Exception {
        return send(status, "/api/shops", Map.of("name", "Shop", "registrationCode", code));
    }

    private String open(String code) throws Exception {
        return "/api/shops/" + create(201, code).get("id");
    }

    private long id() {
        return Long.parseLong(shop.substring(shop.lastIndexOf('/') + 1));
    }

    private JsonNode mine() throws Exception {
        for (JsonNode s : read(200, "/api/auth/me").get("shops")) if (s.get("id").asLong() == id()) return s;
        throw new AssertionError("not in the shop");
    }

    private Instant ends() throws Exception {
        return Instant.parse(mine().get("accessEnds").stringValue());
    }

    private static void near(Instant expected, Instant actual) {
        assertTrue(Duration.between(expected, actual).abs().toSeconds() < 60, expected + " is not " + actual);
    }

    private void end() {
        db.update("update shops set access_kind = 'TRIAL', access_ends = now() - interval '1 minute' where id = ?", id());
    }

    private String message(JsonNode error) {
        return error.get("message").stringValue();
    }

    // ---- who gets in

    @Test
    void onlyTheAdminOnTheAdminPortWithACodeGetsIn() throws Exception {
        for (String path : new String[] {"/api/admin/login", "/api/admin/codes", "/api/admin/shops", "/api/admin/shops/1/notes"}) {
            read(404, path); // someone else
            adminSite = "yes";
            read(404, path);
            as(BOSS, () -> {
                read(path.endsWith("login") ? 200 : 403, path); // no phone code yet
                session = adminSession;
                adminSite = null;
                read(404, path); // the public address, even when signed in
                adminSite = "no";
                read(404, path);
            });
            session = adminSession;
            adminSite = "yes";
            read(404, path); // someone else in the same browser
            session = null;
            email = null;
            read(401, path); // nobody signed in
            adminSite = null;
            email = register();
        }
        as(BOSS, () -> {
            send(404, "/api/admin/codes", newCode(PERMANENT, null));
            adminSite = "yes";
            send(403, "/api/admin/codes", newCode(PERMANENT, null));
            send(403, "/api/admin/shops/" + id() + "/turn", Map.of("off", true));
        });
        adminSite = null;
    }

    @Test
    void theSetupKeyIsShownOnlyOnceAndCodesDontRepeat() throws Exception {
        db.update("delete from admin_logins");
        adminSite = "yes";
        as(BOSS, () -> {
            String key = read(200, "/api/admin/login").get("setupKey").stringValue();
            assertEquals(key, read(200, "/api/admin/login").get("setupKey").stringValue());
            session = new MockHttpSession();
            send(400, "/api/admin/login", Map.of("code", "12345"));
            String code = AuthCodes.at(key, 0);
            send(204, "/api/admin/login", Map.of("code", code));
            assertTrue(read(200, "/api/admin/login").get("ready").booleanValue());

            session = new MockHttpSession();
            var status = read(200, "/api/admin/login");
            assertFalse(status.get("ready").booleanValue());
            assertTrue(status.get("setupKey").isNull());
            for (int i = 0; i < 5; i++) send(400, "/api/admin/login", Map.of("code", code)); // used before
            assertTrue(message(send(429, "/api/admin/login", Map.of("code", AuthCodes.at(key, 1)))).contains("Too many tries"));
        });
        adminSite = null;
        session = null;
        attempts.right(Attempts.ADMIN_CODE, BOSS); // or the other tests would have to wait
    }

    // ---- codes

    @Test
    void aShopNeedsACodeThatWorksOnce() throws Exception {
        assertTrue(read(200, "/api/auth/me").get("needsCode").booleanValue());
        assertEquals("Registration code is required.", message(send(400, "/api/shops", Map.of("name", "Shop"))));
        assertTrue(message(create(400, "AAAA-AAAA-AAAA")).contains("isn’t valid"));
        String code = makeCode(trial(14));
        assertTrue(code.matches("[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}"));
        shop = open(" " + code.toLowerCase().replace("-", " "));
        assertEquals("TRIAL", mine().get("access").stringValue());
        near(Instant.now().plus(Duration.ofDays(14)), ends());
        assertTrue(message(create(400, code)).contains("already been used"));
        asAdmin(() -> {
            var latest = read(200, "/api/admin/codes").get(0);
            assertEquals("USED", latest.get("status").stringValue());
            assertEquals("Shop", latest.get("usedBy").stringValue());
            assertEquals("Northside", latest.get("madeFor").stringValue());
            send(409, "/api/admin/codes/" + latest.get("id") + "/cancel");
        });
        // people who join don't need one
        String joinCode = mine().get("joinCode").stringValue();
        as(register(), () -> send(204, "/api/shops/join", Map.of("code", joinCode)));
    }

    @Test
    void codesCanEndOnADateOrNever() throws Exception {
        Instant end = Instant.now().plus(Duration.ofDays(90));
        shop = open(makeCode(until(end)));
        near(end, ends());
        shop = open(makeCode(PERMANENT));
        assertTrue(mine().get("accessEnds").isNull());
        assertFalse(mine().get("turnedOff").booleanValue());
    }

    @Test
    void cancelledAndLateCodesAreRefused() throws Exception {
        String cancelled = makeCode(PERMANENT);
        asAdmin(() -> {
            send(204, "/api/admin/codes/" + read(200, "/api/admin/codes").get(0).get("id") + "/cancel");
            assertEquals("CANCELLED", read(200, "/api/admin/codes").get(0).get("status").stringValue());
            send(404, "/api/admin/codes/999999/cancel");
        });
        assertTrue(message(create(400, cancelled)).contains("no longer valid"));
        String late = makeCode(PERMANENT);
        db.update("update registration_codes set use_by = now() - interval '1 day' where code = ?", late.replace("-", ""));
        assertTrue(message(create(400, late)).contains("no longer valid"));
        String over = makeCode(until(Instant.now().plusSeconds(3600)));
        db.update("update registration_codes set access_ends = now() - interval '1 day' where code = ?", over.replace("-", ""));
        assertTrue(message(create(400, over)).contains("no longer valid"));
    }

    @Test
    void badCodeSettingsAreExplained() throws Exception {
        asAdmin(() -> {
            assertTrue(message(send(400, "/api/admin/codes", newCode(trial(0), null))).contains("1 to 365"));
            send(400, "/api/admin/codes", newCode(trial(366), null));
            send(400, "/api/admin/codes", newCode(Map.of("kind", "TRIAL"), null));
            assertTrue(message(send(400, "/api/admin/codes", newCode(until(Instant.now().minusSeconds(5)), null))).contains("in the future"));
            send(400, "/api/admin/codes", newCode(Map.of("kind", "UNTIL"), null));
            send(400, "/api/admin/codes", newCode(Map.of("kind", "FOREVER"), null));
            assertTrue(message(send(400, "/api/admin/codes", newCode(PERMANENT, Instant.now().minusSeconds(5)))).contains("Use-by"));
            send(400, "/api/admin/codes", Map.of("madeFor", "x"));
        });
    }

    @Test
    void guessingCodesHasALimit() throws Exception {
        for (int i = 0; i < 10; i++) create(400, "AAAA-AAAA-AAAA");
        assertTrue(message(create(429, makeCode(PERMANENT))).contains("Too many tries"));
        for (int i = 0; i < 10; i++) send(404, "/api/shops/join", Map.of("code", "AAAAAAAA"));
        send(429, "/api/shops/join", Map.of("code", mine().get("joinCode").stringValue()));
        String unused = makeCode(PERMANENT);
        as(register(), () -> create(201, unused));
    }

    // ---- what happens when access ends

    @Test
    void anExpiredShopKeepsWorking() throws Exception {
        end();
        assertTrue(mine().get("expired").booleanValue());
        assertFalse(mine().get("turnedOff").booleanValue());
        addTicket(20);
        assertEquals(1, read(200, shop + "/tickets").size());
    }

    private void turn(boolean off) throws Exception {
        asAdmin(() -> send(204, "/api/admin/shops/" + id() + "/turn", Map.of("off", off)));
    }

    @Test
    void aShopThatWasTurnedOffIsClosedUntilItIsTurnedOn() throws Exception {
        long ticket = addTicket(20);
        String code = mine().get("joinCode").stringValue();
        turn(true);
        assertTrue(mine().get("turnedOff").booleanValue());
        assertTrue(message(read(403, shop + "/tickets")).contains("has been turned off"));
        for (String path : new String[] {"/board", "/profile", "/notes", "/inventory", "/services", "/members",
                "/customers?q=ann", "/cars/1/fitment", "/tickets/" + ticket + "/payments"}) read(403, shop + path);
        for (String path : new String[] {"/tickets", "/tickets/" + ticket + "/delete", "/join-code", "/members/1/remove"}) {
            send(403, shop + path);
        }
        send(403, shop + "/customers", Map.of("firstName", "Ann", "phone", "3135550199"));
        as(register(), () -> {
            read(404, shop + "/tickets"); // strangers don't learn anything
            send(404, "/api/shops/abc/tickets");
            send(204, "/api/shops/join", Map.of("code", code)); // joining doesn't open it
            read(403, shop + "/tickets");
            send(204, shop + "/leave");
        });
        send(204, shop + "/default");
        turn(false);
        assertEquals(1, read(200, shop + "/tickets").size()); // nothing was lost
        turn(true);
        send(204, shop + "/registration-code", Map.of("code", makeCode(trial(5)))); // a new code opens it too
        read(200, shop + "/tickets");
    }

    @Test
    void theOwnerEntersAnotherCodeToGoOn() throws Exception {
        String joinCode = mine().get("joinCode").stringValue();
        String path = shop + "/registration-code";
        send(409, path, Map.of("code", makeCode(trial(5)))); // permanent already
        end();
        String code = makeCode(trial(5));
        as(register(), () -> {
            send(404, path, Map.of("code", code));
            send(204, "/api/shops/join", Map.of("code", joinCode));
            send(403, path, Map.of("code", code)); // techs can't
        });
        send(204, path, Map.of("code", code));
        near(Instant.now().plus(Duration.ofDays(5)), ends());
        addTicket(20);
        send(204, path, Map.of("code", makeCode(trial(7)))); // added to what is left
        near(Instant.now().plus(Duration.ofDays(12)), ends());
        String shorter = makeCode(until(Instant.now().plus(Duration.ofDays(3))));
        assertTrue(message(send(409, path, Map.of("code", shorter))).contains("lasts longer"));
        send(204, path, Map.of("code", makeCode(PERMANENT)));
        assertTrue(mine().get("accessEnds").isNull());
    }

    // ---- shops and notes about them

    private JsonNode found;

    private JsonNode seen() throws Exception {
        asAdmin(() -> {
            for (JsonNode s : read(200, "/api/admin/shops")) if (s.get("id").asLong() == id()) found = s;
        });
        return found;
    }

    @Test
    void theAdminSeesShopsAndChangesTheirAccess() throws Exception {
        assertTrue(seen().get("lastUsed").isNull());
        addTicket(20);
        var s = seen();
        assertEquals(email, s.get("people").get(0).get("email").stringValue());
        assertEquals(1, s.get("people").size());
        near(Instant.now(), Instant.parse(s.get("lastUsed").stringValue()));

        String admin = "/api/admin/shops/" + id();
        asAdmin(() -> {
            send(204, admin + "/turn", Map.of("off", true));
            send(204, admin + "/turn", Map.of("off", true)); // no change
            send(404, "/api/admin/shops/999999/turn", Map.of("off", true));
        });
        send(403, shop + "/tickets");
        assertTrue(seen().get("turnedOff").booleanValue());
        asAdmin(() -> send(204, admin + "/turn", Map.of("off", false)));
        addTicket();
        asAdmin(() -> send(204, admin + "/access", trial(30)));
        near(Instant.now().plus(Duration.ofDays(30)), ends());
        asAdmin(() -> {
            send(204, admin + "/turn", Map.of("off", true));
            send(204, admin + "/access", PERMANENT); // turns it back on
            send(400, admin + "/access", trial(0));
        });
        assertFalse(mine().get("turnedOff").booleanValue());
        asAdmin(() -> {
            var history = read(200, admin + "/notes");
            assertEquals(6, history.size());
            assertEquals("Access changed to permanent.", history.get(0).get("body").stringValue());
            assertTrue(history.get(0).get("automatic").booleanValue());
            send(400, admin + "/notes/" + history.get(0).get("id") + "/delete");
        });
    }

    @Test
    void theAdminKeepsNotesOnAShop() throws Exception {
        String notes = "/api/admin/shops/" + id() + "/notes";
        assertTrue(seen().get("latestNote").isNull()); // the automatic record isn't a note
        asAdmin(() -> {
            send(204, notes, Map.of("body", " Called, wants a yearly price "));
            send(204, notes, Map.of("body", "Paid by check"));
            send(400, notes, Map.of("body", " "));
            send(400, notes, Map.of("body", "a".repeat(2001)));
            send(404, "/api/admin/shops/999999/notes", Map.of("body", "Hi"));
        });
        assertEquals("Paid by check", seen().get("latestNote").stringValue());
        asAdmin(() -> {
            var list = read(200, notes);
            assertEquals("Called, wants a yearly price", list.get(1).get("body").stringValue());
            send(404, "/api/admin/shops/999999/notes/" + list.get(0).get("id") + "/delete");
            send(204, notes + "/" + list.get(0).get("id") + "/delete");
        });
        assertEquals("Called, wants a yearly price", seen().get("latestNote").stringValue());
    }

    @Test
    void theAdminMakesAResetLinkForSomeoneInTheShop() throws Exception {
        long person = seen().get("people").get(0).get("id").asLong();
        String path = "/api/admin/shops/" + id() + "/people/";
        send(404, path + person + "/reset-link");
        asAdmin(() -> {
            send(404, path + "999999/reset-link");
            made = send(200, path + person + "/reset-link").get("link").stringValue();
            assertEquals("Made a password reset link for Sam.",
                read(200, "/api/admin/shops/" + id() + "/notes").get(0).get("body").stringValue());
        });
        assertTrue(made.startsWith("https://shop.example/#reset="));
        email = null;
        send(204, "/api/auth/reset", Map.of("token", made.split("=")[1], "password", "new-password"));
    }
}

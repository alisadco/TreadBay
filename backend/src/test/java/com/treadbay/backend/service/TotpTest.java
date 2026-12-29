package com.treadbay.backend.service;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class TotpTest {

    // "12345678901234567890", the secret of the examples in RFC 6238
    private static final String SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

    @Test
    void givesTheCodesOfTheStandard() {
        assertEquals("287082", Totp.code(SECRET, Totp.step(Instant.ofEpochSecond(59))));
        assertEquals("081804", Totp.code(SECRET, Totp.step(Instant.ofEpochSecond(1111111109))));
        assertEquals("005924", Totp.code(SECRET, Totp.step(Instant.ofEpochSecond(1234567890))));
        assertEquals("353130", Totp.code(SECRET, Totp.step(Instant.ofEpochSecond(20000000000L))));
    }

    @Test
    void acceptsACodeOnceAndOnlyAroundItsTime() {
        Instant now = Instant.ofEpochSecond(1234567890);
        long step = Totp.step(now);
        String code = Totp.code(SECRET, step);
        assertEquals(step, Totp.match(SECRET, code, now, 0));
        assertEquals(step, Totp.match(SECRET, code, now.plusSeconds(30), 0));
        assertEquals(step, Totp.match(SECRET, code, now.minusSeconds(30), 0));
        assertEquals(0, Totp.match(SECRET, code, now.plusSeconds(60), 0));
        assertEquals(0, Totp.match(SECRET, code, now, step)); // used before
        assertEquals(0, Totp.match(SECRET, "", now, 0));
    }

    @Test
    void makesADifferentSecretEachTime() {
        assertTrue(Totp.newSecret().matches("[A-Z2-7]{32}"));
        assertNotEquals(Totp.newSecret(), Totp.newSecret());
    }
}

package com.treadbay.backend.service;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class AttemptsTest {

    private Instant now = Instant.parse("2026-12-29T12:00:00Z");
    private final Attempts attempts = new Attempts(new Clock() {
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    });

    private void guess(int times, String account, String address) {
        for (int i = 0; i < times; i++) attempts.guess(Attempts.LOGIN, account, address);
    }

    private String refused(String account, String address) {
        var e = assertThrows(ResponseStatusException.class, () -> attempts.guess(Attempts.LOGIN, account, address));
        assertEquals(429, e.getStatusCode().value());
        return e.getReason();
    }

    @Test
    void makesAnAccountWaitAfterTooManyTries() {
        guess(5, "a@b.com", null);
        assertEquals("Too many tries. Try again in 15 minutes.", refused(" A@B.com ", null));
        guess(1, "other@b.com", null); // nobody else has to wait
        now = now.plus(Duration.ofMinutes(14)).plusSeconds(30);
        assertEquals("Too many tries. Try again in 1 minute.", refused("a@b.com", null)); // trying doesn't add time
        now = now.plusSeconds(30);
        guess(5, "a@b.com", null);
        refused("a@b.com", null);
    }

    @Test
    void aRightTryStartsOver() {
        guess(4, "a@b.com", null);
        attempts.right(Attempts.LOGIN, "a@b.com", null);
        guess(5, "a@b.com", null);
        refused("a@b.com", null);
    }

    @Test
    void anAddressCannotTryManyAccounts() {
        for (int i = 0; i < Attempts.PER_ADDRESS - 1; i++) guess(1, i + "@b.com", "203.0.113.9");
        guess(1, "mine@b.com", "203.0.113.9");
        attempts.right(Attempts.LOGIN, "mine@b.com", "203.0.113.9"); // only takes its own try off
        guess(1, "next@b.com", "203.0.113.9");
        refused("last@b.com", "203.0.113.9");
        guess(1, "last@b.com", "203.0.113.10");
    }

    @Test
    void findsTheVisitorBehindTheProxies() {
        assertNull(Attempts.publicAddress(null));
        assertNull(Attempts.publicAddress("192.168.1.20"));
        assertNull(Attempts.publicAddress("192.168.1.20, 172.18.0.1"));
        assertNull(Attempts.publicAddress("fd00::1, 10.0.0.2"));
        assertNull(Attempts.publicAddress("example.com"));
        assertNull(Attempts.publicAddress(""));
        assertEquals("203.0.113.9", Attempts.publicAddress("203.0.113.9, 172.18.0.1"));
        assertEquals("203.0.113.9", Attempts.publicAddress("8.8.8.8, 203.0.113.9")); // the first is made up
        assertEquals("2001:db8:0:0:0:0:0:1", Attempts.publicAddress("2001:db8::1, 192.168.1.2"));
    }
}

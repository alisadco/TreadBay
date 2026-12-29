package com.treadbay.backend.service;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Stops people from guessing passwords and codes. Every try is counted before it is checked, so sending many at
 * once doesn't help, and a right one is taken off again. Kept in memory: restarting the app starts the count over.
 */
@Component
public class Attempts {

    /** How many wrong tries one account gets, and how long it waits after the last of them. */
    public record Limit(String name, int max, Duration pause) {}

    public static final Limit LOGIN = new Limit("login", 5, Duration.ofMinutes(15));
    public static final Limit ADMIN_CODE = new Limit("admin code", 5, Duration.ofMinutes(15));
    public static final Limit JOIN_CODE = new Limit("join code", 10, Duration.ofHours(1));
    public static final Limit REGISTRATION_CODE = new Limit("registration code", 10, Duration.ofHours(1));

    /** Every email counts, right or not, so nobody can fill up someone else's inbox. */
    public static final Limit RESET_EMAIL = new Limit("reset email", 3, Duration.ofHours(1));

    // a whole shop often shares one internet address, so it gets more tries than one account
    static final int PER_ADDRESS = 30;
    private static final int MOST_KEPT = 50_000;

    private static class Tries {
        int count;
        Instant until;
    }

    private final Clock clock;
    private final Map<String, Tries> tries = new LinkedHashMap<>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Tries> eldest) {
            return size() > MOST_KEPT;
        }
    };

    public Attempts() {
        this(Clock.systemUTC());
    }

    Attempts(Clock clock) {
        this.clock = clock;
    }

    /** Counts a try, or refuses it when there were too many. */
    public void guess(Limit limit, String account) {
        guess(limit, account, clientAddress());
    }

    /** The try was right, so it doesn't count. */
    public void right(Limit limit, String account) {
        right(limit, account, clientAddress());
    }

    synchronized void guess(Limit limit, String account, String address) {
        count(limit, key(limit, account), limit.max());
        if (address != null) count(limit, key(limit, "address " + address), PER_ADDRESS);
    }

    synchronized void right(Limit limit, String account, String address) {
        tries.remove(key(limit, account));
        // only this try: one good login must not wipe out the wrong ones from the same address
        Tries shared = address == null ? null : tries.get(key(limit, "address " + address));
        if (shared != null && shared.count > 0) shared.count--;
    }

    private static String key(Limit limit, String who) {
        String name = who.trim().toLowerCase();
        return limit.name() + ":" + name.substring(0, Math.min(name.length(), 255));
    }

    private void count(Limit limit, String key, int max) {
        Instant now = clock.instant();
        Tries t = tries.get(key);
        if (t == null || !now.isBefore(t.until)) {
            tries.remove(key);
            tries.put(key, t = new Tries());
        }
        if (t.count >= max) {
            long minutes = Duration.between(now, t.until).plusSeconds(59).toMinutes();
            throw Errors.tooMany("Too many tries. Try again in " + minutes + (minutes == 1 ? " minute." : " minutes."));
        }
        t.count++;
        t.until = now.plus(limit.pause());
    }

    private static String clientAddress() {
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes current)) return null;
        return publicAddress(current.getRequest().getHeader("X-Forwarded-For"));
    }

    /**
     * Each proxy adds the address it was called from at the end, so the last public one is the visitor; anything
     * before it may be made up. Nothing for people on the shop's own network, or when the proxies don't say.
     */
    static String publicAddress(String forwardedFor) {
        if (forwardedFor == null) return null;
        for (String part : List.of(forwardedFor.split(",")).reversed()) {
            String address = part.trim();
            // only numbers, because a name would be looked up
            if (!address.matches("[0-9.]{7,15}|[0-9A-Fa-f:.]*:[0-9A-Fa-f:.]*")) return null;
            try {
                InetAddress ip = InetAddress.getByName(address);
                boolean uniqueLocal = ip.getAddress().length == 16 && (ip.getAddress()[0] & 0xfe) == 0xfc;
                if (!ip.isSiteLocalAddress() && !ip.isLoopbackAddress() && !ip.isLinkLocalAddress() && !uniqueLocal) {
                    return ip.getHostAddress();
                }
            } catch (UnknownHostException e) {
                return null;
            }
        }
        return null;
    }
}

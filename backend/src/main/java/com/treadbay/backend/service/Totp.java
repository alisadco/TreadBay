package com.treadbay.backend.service;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** The six-digit codes authenticator apps show, which change every 30 seconds (RFC 6238). */
final class Totp {

    private static final String LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; // base32
    private static final SecureRandom RANDOM = new SecureRandom();

    private Totp() {}

    static String newSecret() {
        StringBuilder secret = new StringBuilder();
        for (int i = 0; i < 32; i++) secret.append(LETTERS.charAt(RANDOM.nextInt(32)));
        return secret.toString();
    }

    static long step(Instant time) {
        return time.getEpochSecond() / 30;
    }

    static String code(String secret, long step) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(decode(secret), "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(step).array());
            int start = hash[hash.length - 1] & 0xf;
            int number = ByteBuffer.wrap(hash, start, 4).getInt() & 0x7fffffff;
            return String.format("%06d", number % 1_000_000);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The step this code belongs to, or 0. Allows a clock that is 30 seconds off, but no step that was used before. */
    static long match(String secret, String code, Instant now, long lastStep) {
        for (long step = Math.max(step(now) - 1, lastStep + 1); step <= step(now) + 1; step++) {
            if (MessageDigest.isEqual(code(secret, step).getBytes(), code.getBytes())) return step;
        }
        return 0;
    }

    private static byte[] decode(String secret) {
        ByteBuffer bytes = ByteBuffer.allocate(secret.length() * 5 / 8);
        int bits = 0;
        int held = 0;
        for (char letter : secret.toCharArray()) {
            held = held << 5 | LETTERS.indexOf(letter);
            bits += 5;
            if (bits >= 8) {
                bits -= 8;
                bytes.put((byte) (held >> bits));
                held &= (1 << bits) - 1;
            }
        }
        return bytes.array();
    }
}

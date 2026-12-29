package com.treadbay.backend.service;

import java.time.Instant;

/** Plays the authenticator app in tests of other packages. */
public final class AuthCodes {

    private AuthCodes() {}

    /** The code from this many steps after now; the server accepts one step early or late. */
    public static String at(String secret, int steps) {
        return Totp.code(secret, Totp.step(Instant.now()) + steps);
    }
}

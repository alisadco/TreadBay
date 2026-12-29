package com.treadbay.backend.service;

import com.treadbay.backend.model.PasswordReset;
import com.treadbay.backend.model.User;
import com.treadbay.backend.repository.PasswordResetRepository;
import com.treadbay.backend.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.session.SessionInformation;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Links for people who forgot their password: by email, or made by the site admin. */
@Service
public class PasswordService {

    static final Duration EMAILED = Duration.ofHours(1);
    static final Duration FROM_ADMIN = Duration.ofHours(24);
    private static final Logger LOG = LoggerFactory.getLogger(PasswordService.class);

    private final SecureRandom random = new SecureRandom();
    private final PasswordResetRepository resets;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SessionRegistry sessions;
    private final Mailer mailer;
    private final Attempts attempts;
    private final String appUrl;

    public PasswordService(PasswordResetRepository resets, UserRepository users, PasswordEncoder encoder,
            SessionRegistry sessions, Mailer mailer, Attempts attempts, @Value("${APP_URL:}") String appUrl) {
        this.resets = resets;
        this.users = users;
        this.encoder = encoder;
        this.sessions = sessions;
        this.mailer = mailer;
        this.attempts = attempts;
        this.appUrl = appUrl.trim().replaceAll("/+$", "");
    }

    /** Never says whether the account exists, not even by how long it takes: the rest happens on its own. */
    public void emailLink(String typed) {
        if (!mailer.configured() || appUrl.isEmpty()) {
            throw Errors.unavailable("Reset emails aren’t set up yet. Contact TreadBay for a reset link.");
        }
        String email = typed.trim().toLowerCase();
        attempts.guess(Attempts.RESET_EMAIL, email);
        Thread.startVirtualThread(() -> {
            try {
                users.findByEmail(email).ifPresent(user -> mailer.send(email, "Choose a new TreadBay password", """
                    Someone asked to reset the password for your TreadBay account. To choose a new one, open:

                    %s

                    The link works once, for the next hour. If you didn't ask for this, ignore this email and your \
                    password stays the same.
                    """.formatted(newLink(user, EMAILED))));
            } catch (RuntimeException e) {
                LOG.error("Could not send a password reset email", e);
            }
        });
    }

    /**
     * The address comes from the settings, never from the request, which a stranger could fake to get the link
     * sent to their own site. The part after # stays in the browser, so it isn't written to any server's log.
     */
    String newLink(User user, Duration lasts) {
        if (appUrl.isEmpty()) throw Errors.unavailable("Set APP_URL on the server first, so links know where to go.");
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        resets.deleteExpired(Instant.now());
        resets.save(new PasswordReset(hash(token), user.getId(), Instant.now().plus(lasts)));
        return appUrl + "/#reset=" + token;
    }

    /** Also signs the person out everywhere, in case someone else was using the old password. */
    @Transactional
    public void choose(String token, String password) {
        PasswordReset reset = resets.findLocked(hash(token)).filter(r -> Instant.now().isBefore(r.getExpiresAt()))
            .orElseThrow(() -> Errors.badRequest("This link has expired or was already used. Ask for a new one."));
        User user = users.findById(reset.getUserId()).orElseThrow(Errors::notFound);
        user.setPasswordHash(encoder.encode(password));
        users.saveAndFlush(user);
        resets.deleteFor(user.getId());
        attempts.right(Attempts.LOGIN, user.getEmail());
        for (Object person : sessions.getAllPrincipals()) {
            if (person instanceof UserDetails details && details.getUsername().equals(user.getEmail())) {
                sessions.getAllSessions(person, false).forEach(SessionInformation::expireNow);
            }
        }
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}

package com.treadbay.backend.service;

import com.treadbay.backend.model.AdminLogin;
import com.treadbay.backend.repository.AdminLoginRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.security.Principal;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Decides who may use the admin page. It takes three things: coming in through the admin port, which is only
 * open on the server's own network, being signed in with the admin's email, and a code from their phone.
 */
@Service
public class AdminAccess {

    /** nginx sets this on the admin port and takes it off everywhere else, so visitors can't send it themselves. */
    public static final String HEADER = "X-Admin-Site";
    private static final String PASSED = "admin";

    private final AdminLoginRepository logins;
    private final Attempts attempts;
    private final String adminEmail;

    public AdminAccess(AdminLoginRepository logins, Attempts attempts, @Value("${ADMIN_EMAIL:}") String adminEmail) {
        this.logins = logins;
        this.attempts = attempts;
        this.adminEmail = adminEmail.trim().toLowerCase();
    }

    /** Without an admin nobody could hand out codes, so then none are needed. */
    public boolean configured() {
        return !adminEmail.isEmpty();
    }

    /** Anyone else is told the page doesn't exist. */
    public void requireAdmin(HttpServletRequest request) {
        Principal person = request.getUserPrincipal();
        if (!configured() || !"yes".equals(request.getHeader(HEADER))
                || person == null || !person.getName().equals(adminEmail)) {
            throw Errors.notFound();
        }
    }

    public void requireCode(HttpServletRequest request) {
        requireAdmin(request);
        if (!passed(request.getSession())) throw Errors.forbidden("Enter the code from your authenticator app first.");
    }

    public boolean passed(HttpSession session) {
        return adminEmail.equals(session.getAttribute(PASSED));
    }

    /** The key to type into an authenticator app. Only given out until the first code from that app. */
    @Transactional
    public String setupKey() {
        logins.start(adminEmail, Totp.newSecret());
        AdminLogin login = logins.findById(adminEmail).orElseThrow();
        return login.getLastStep() == 0 ? login.getSecret() : null;
    }

    @Transactional
    public void enterCode(String code, HttpSession session) {
        attempts.guess(Attempts.ADMIN_CODE, adminEmail);
        AdminLogin login = logins.findLocked(adminEmail).orElseThrow(Errors::notFound);
        long step = Totp.match(login.getSecret(), code, Instant.now(), login.getLastStep());
        if (step == 0) throw Errors.badRequest("That code isn’t right. Wait for the next one and try again.");
        login.setLastStep(step);
        attempts.right(Attempts.ADMIN_CODE, adminEmail);
        session.setAttribute(PASSED, adminEmail);
    }
}

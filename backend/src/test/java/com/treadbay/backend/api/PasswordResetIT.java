package com.treadbay.backend.api;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestBuilders.formLogin;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "APP_URL=https://shop.example")
class PasswordResetIT extends ApiTest {

    @Autowired JdbcTemplate db;

    private String address;

    @BeforeEach
    void nobodySignedIn() {
        address = email;
        email = null;
        when(mailer.configured()).thenReturn(true);
    }

    /** Asks for an email and returns the secret part of the link in it. */
    private String emailedToken() throws Exception {
        clearInvocations(mailer);
        send(204, "/api/auth/forgot", Map.of("email", address.toUpperCase()));
        var text = ArgumentCaptor.forClass(String.class);
        verify(mailer, timeout(5000)).send(eq(address), anyString(), text.capture());
        String link = text.getValue().lines().filter(l -> l.startsWith("https://")).findFirst().orElseThrow();
        assertTrue(link.matches("https://shop\\.example/#reset=[A-Za-z0-9_-]{43}"), link);
        return link.split("=")[1];
    }

    private MockHttpSession logIn(String password, int expected) throws Exception {
        var result = mvc.perform(formLogin("/api/auth/login").userParameter("email").user(address).password(password)).andReturn();
        assertEquals(expected, result.getResponse().getStatus());
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    private void choose(int status, String token, String password) throws Exception {
        send(status, "/api/auth/reset", Map.of("token", token, "password", password));
    }

    @Test
    void aLinkSetsANewPasswordOnce() throws Exception {
        String first = emailedToken();
        String token = emailedToken();
        choose(400, token, "short");
        choose(400, token, "\u00e9".repeat(40));
        choose(204, token, "new-password");
        logIn("password123", 401);
        logIn("new-password", 204);
        choose(400, token, "other-password");
        choose(400, first, "other-password"); // older links stop working too
        logIn("new-password", 204);
    }

    @Test
    void anOldOrMadeUpLinkIsRefused() throws Exception {
        String token = emailedToken();
        assertEquals(0, db.queryForObject("select count(*) from password_resets where token_hash = ?", Integer.class, token));
        db.update("update password_resets set expires_at = now() - interval '1 second'");
        choose(400, token, "new-password");
        choose(400, "made-up", "new-password");
        logIn("password123", 204);
    }

    @Test
    void aNewPasswordSignsEveryoneOutAndEndsTheWait() throws Exception {
        var session = logIn("password123", 204);
        assertEquals(200, mvc.perform(get("/api/auth/me").session(session)).andReturn().getResponse().getStatus());
        for (int i = 0; i < 5; i++) logIn("wrong", 401);
        logIn("password123", 429);
        choose(204, emailedToken(), "new-password");
        assertEquals(401, mvc.perform(get("/api/auth/me").session(session)).andReturn().getResponse().getStatus());
        logIn("new-password", 204);
    }

    @Test
    void neverSaysWhoHasAnAccountAndLimitsEmails() throws Exception {
        for (int i = 0; i < 3; i++) send(204, "/api/auth/forgot", Map.of("email", "nobody@example.com"));
        send(429, "/api/auth/forgot", Map.of("email", "nobody@example.com"));
        verify(mailer, after(300).never()).send(any(), any(), any());
        send(400, "/api/auth/forgot", Map.of("email", "nobody"));
    }

    @Test
    void saysWhenEmailIsNotSetUp() throws Exception {
        when(mailer.configured()).thenReturn(false);
        assertTrue(send(503, "/api/auth/forgot", Map.of("email", address)).get("message").stringValue().contains("Contact TreadBay"));
    }
}

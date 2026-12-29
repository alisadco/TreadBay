package com.treadbay.backend.auth;

import com.treadbay.backend.service.Attempts;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;

/** Counts logins before the password is looked at. SecurityConfig takes the right ones off again. */
class LoginLimit extends OncePerRequestFilter {

    // reads addresses the way the login itself does, so an odd spelling can't slip past
    private static final RequestMatcher LOGIN =
        PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/api/auth/login");

    private final Attempts attempts;

    LoginLimit(Attempts attempts) {
        this.attempts = attempts;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String email = LOGIN.matches(request) ? request.getParameter("email") : null;
        if (email != null) {
            try {
                attempts.guess(Attempts.LOGIN, email);
            } catch (ResponseStatusException e) {
                response.setStatus(e.getStatusCode().value());
                response.setContentType("application/json");
                response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                response.getWriter().write("{\"message\":\"" + e.getReason() + "\",\"fields\":{}}");
                return;
            }
        }
        chain.doFilter(request, response);
    }
}

package com.treadbay.backend.auth;

import com.treadbay.backend.dto.ForgotRequest;
import com.treadbay.backend.dto.MeResponse;
import com.treadbay.backend.dto.RegisterRequest;
import com.treadbay.backend.dto.ResetRequest;
import com.treadbay.backend.service.AuthService;
import com.treadbay.backend.service.PasswordService;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final PasswordService passwords;

    public AuthController(AuthService authService, PasswordService passwords) {
        this.authService = authService;
        this.passwords = passwords;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public void register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
    }

    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgot(@Valid @RequestBody ForgotRequest request) {
        passwords.emailLink(request.email());
    }

    @PostMapping("/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@Valid @RequestBody ResetRequest request) {
        passwords.choose(request.token(), request.password());
    }

    @GetMapping("/me")
    public MeResponse me(Principal principal) {
        return authService.me(principal);
    }
}

package com.treadbay.backend.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetRequest(
    @NotBlank @Size(max = 100) String token,
    @NotBlank @Size(min = 8, max = 72, message = "must have 8 to 72 characters") String password
) {
    @AssertTrue(message = RegisterRequest.TOO_LONG)
    public boolean isPasswordShortEnough() {
        return RegisterRequest.fits(password);
    }
}

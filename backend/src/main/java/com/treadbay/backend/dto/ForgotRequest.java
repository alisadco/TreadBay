package com.treadbay.backend.dto;

import com.treadbay.backend.validation.EmailAddress;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ForgotRequest(@NotBlank @EmailAddress @Size(max = 255) String email) {}

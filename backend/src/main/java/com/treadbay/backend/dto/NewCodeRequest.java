package com.treadbay.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record NewCodeRequest(
    @NotNull @Valid AccessRequest access,
    @NotNull @Size(max = 120) String madeFor,
    @Future(message = "Use-by date must be in the future") Instant useBy
) {}

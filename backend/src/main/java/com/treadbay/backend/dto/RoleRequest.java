package com.treadbay.backend.dto;

import com.treadbay.backend.model.Role;
import jakarta.validation.constraints.NotNull;

public record RoleRequest(@NotNull Role role) {}

package com.treadbay.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Puts one ticket in a column, above another ticket, or at the bottom when beforeId is missing or has left the column. */
public record MoveRequest(@NotBlank @Size(max = 36) String columnId, Long beforeId) {}

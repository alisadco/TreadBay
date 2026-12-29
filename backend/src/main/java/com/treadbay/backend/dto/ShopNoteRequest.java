package com.treadbay.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShopNoteRequest(@NotBlank @Size(max = 2000) String body) {}

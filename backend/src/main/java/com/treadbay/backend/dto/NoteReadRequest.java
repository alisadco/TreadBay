package com.treadbay.backend.dto;

import jakarta.validation.constraints.NotNull;

/** The newest note someone has seen. */
public record NoteReadRequest(@NotNull Long noteId) {}

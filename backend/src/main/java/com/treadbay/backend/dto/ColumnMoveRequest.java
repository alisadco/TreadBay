package com.treadbay.backend.dto;

/** Puts one column before another, or last when beforeId is missing or has been deleted. */
public record ColumnMoveRequest(String beforeId) {}

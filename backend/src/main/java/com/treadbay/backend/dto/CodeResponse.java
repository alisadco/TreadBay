package com.treadbay.backend.dto;

import com.treadbay.backend.model.AccessKind;
import com.treadbay.backend.model.RegistrationCode;
import java.time.Instant;

public record CodeResponse(Long id, String code, AccessKind kind, Integer trialDays, Instant ends, String madeFor,
    Instant useBy, RegistrationCode.Status status, Instant usedAt, String usedBy) {
    public static CodeResponse from(RegistrationCode c) {
        return new CodeResponse(c.getId(), c.getCode().replaceAll("(.{4})(?=.)", "$1-"), c.getKind(), c.getTrialDays(),
            c.getAccessEnds(), c.getMadeFor(), c.getUseBy(), c.getStatus(), c.getUsedAt(),
            c.getUsedByShop() == null ? null : c.getUsedByShop().getName());
    }
}

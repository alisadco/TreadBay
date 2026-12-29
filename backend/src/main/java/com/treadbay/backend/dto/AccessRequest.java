package com.treadbay.backend.dto;

import com.treadbay.backend.model.AccessKind;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import java.time.Instant;

/** Trial needs a number of days, and until needs the moment it ends. */
public record AccessRequest(@NotNull AccessKind kind, Integer trialDays, Instant ends) {

    @AssertTrue(message = "Trial days must be from 1 to 365")
    public boolean isTrialRight() {
        return kind != AccessKind.TRIAL || (trialDays != null && trialDays >= 1 && trialDays <= 365);
    }

    @AssertTrue(message = "Choose an end date in the future")
    public boolean isEndRight() {
        return kind != AccessKind.UNTIL
            || (ends != null && ends.isAfter(Instant.now()) && ends.isBefore(Instant.now().plus(Duration.ofDays(36500))));
    }

    /** When access that starts now is over; empty for permanent. */
    public Instant endsIfStartedNow() {
        return switch (kind) {
            case TRIAL -> Instant.now().plus(Duration.ofDays(trialDays));
            case UNTIL -> ends;
            case PERMANENT -> null;
        };
    }
}

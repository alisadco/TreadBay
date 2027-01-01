package com.treadbay.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/** version is the one this save started from. Tags are saved by themselves. */
public record TicketUpdateRequest(
    @NotNull(message = "This page is out of date. Reload it, then try again") Integer version,
    Long customerId,
    Long vehicleId,
    @NotNull @Size(max = 30, message = "can have at most {max} entries") List<@NotNull @Valid ServiceLineDto> services,
    @Min(0) @Max(9999999) Integer odoIn,
    @Min(0) @Max(9999999) Integer odoOut
) {
    @AssertTrue(message = "Odometer out can’t be lower than odometer in")
    public boolean isOdometerInOrder() {
        return odoIn == null || odoOut == null || odoOut >= odoIn;
    }

    public BigDecimal total() {
        return services.stream().map(ServiceLineDto::price).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public String serviceNames() {
        return String.join(", ", services.stream().map(ServiceLineDto::describe).toList());
    }
}

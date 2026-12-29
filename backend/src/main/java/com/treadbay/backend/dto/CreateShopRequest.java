package com.treadbay.backend.dto;

import com.treadbay.backend.validation.Phone;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateShopRequest(
    @NotBlank @Size(max = 120) String name,
    @Phone @Size(max = 30) String phone,
    @Size(max = 40) String registrationCode // only needed on a site that hands out codes
) {}

package com.treadbay.backend.dto;

import com.treadbay.backend.model.ShopNote;
import java.time.Instant;

public record ShopNoteResponse(Long id, String body, boolean automatic, Instant at) {
    public static ShopNoteResponse from(ShopNote n) {
        return new ShopNoteResponse(n.getId(), n.getBody(), n.isAutomatic(), n.getCreatedAt());
    }
}

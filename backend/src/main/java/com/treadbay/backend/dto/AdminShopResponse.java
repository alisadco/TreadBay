package com.treadbay.backend.dto;

import com.treadbay.backend.model.AccessKind;
import com.treadbay.backend.model.Role;
import java.time.Instant;
import java.util.List;

/** What the site admin sees of a shop: who it is and its access, never its customers or tickets. */
public record AdminShopResponse(Long id, String name, String phone, List<Person> people, Instant lastUsed,
    AccessKind access, Instant accessEnds, boolean expired, boolean turnedOff, String latestNote) {
    public record Person(Long id, String name, String email, Role role) {}
}

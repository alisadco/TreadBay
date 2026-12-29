package com.treadbay.backend.dto;

import com.treadbay.backend.model.AccessKind;
import com.treadbay.backend.model.Membership;
import com.treadbay.backend.model.Role;
import com.treadbay.backend.model.Shop;
import java.time.Instant;

/** A shop, the signed-in person's role in it, and how long its access lasts. */
public record ShopResponse(Long id, String name, String joinCode, Role role,
    AccessKind access, Instant accessEnds, boolean expired, boolean turnedOff) {
    public static ShopResponse from(Membership membership) {
        Shop shop = membership.getShop();
        return new ShopResponse(shop.getId(), shop.getName(), shop.getJoinCode(), membership.getRole(),
            shop.getAccessKind(), shop.getAccessEnds(), shop.isExpired(), shop.isTurnedOff());
    }
}

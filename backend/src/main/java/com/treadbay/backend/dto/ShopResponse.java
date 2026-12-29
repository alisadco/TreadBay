package com.treadbay.backend.dto;

import com.treadbay.backend.model.Membership;
import com.treadbay.backend.model.Role;
import com.treadbay.backend.model.Shop;

/** A shop, and the signed-in person's role in it. */
public record ShopResponse(Long id, String name, String joinCode, Role role) {
    public static ShopResponse from(Membership membership) {
        Shop shop = membership.getShop();
        return new ShopResponse(shop.getId(), shop.getName(), shop.getJoinCode(), membership.getRole());
    }
}

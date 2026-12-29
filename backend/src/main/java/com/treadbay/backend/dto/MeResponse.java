package com.treadbay.backend.dto;

import com.treadbay.backend.model.Membership;
import com.treadbay.backend.model.Shop;
import com.treadbay.backend.model.User;
import java.util.List;

/** needsCode is whether creating a shop takes a registration code. */
public record MeResponse(Long id, String email, String fullName, Long defaultShopId, List<ShopResponse> shops, boolean needsCode) {
    public static MeResponse from(User user, List<Membership> memberships, boolean needsCode) {
        Shop defaultShop = user.getDefaultShop();
        return new MeResponse(user.getId(), user.getEmail(), user.getFullName(),
            defaultShop == null ? null : defaultShop.getId(),
            memberships.stream().map(ShopResponse::from).toList(), needsCode);
    }
}

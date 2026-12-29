package com.treadbay.backend.service;

import com.treadbay.backend.model.Role;
import com.treadbay.backend.repository.MembershipRepository;
import com.treadbay.backend.repository.ShopRepository;
import java.security.Principal;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Component;

/** The one place that decides what a signed-in person may do in a shop. */
@Component
public class ShopAccess {

    private final MembershipRepository memberships;
    private final ShopRepository shops;

    public ShopAccess(MembershipRepository memberships, ShopRepository shops) {
        this.memberships = memberships;
        this.shops = shops;
    }

    /** Returns the person's role. People outside the shop are told it doesn't exist. */
    public Role requireMember(Long shopId, Principal principal) {
        return memberships.findRole(shopId, principal.getName()).orElseThrow(Errors::notFound);
    }

    public void requireManager(Long shopId, Principal principal) {
        if (requireMember(shopId, principal) == Role.TECH) {
            throw Errors.forbidden("Only an owner or manager can do that.");
        }
    }

    /** Refuses everything in a shop the site admin turned off. Checked for every request; see WebConfig. */
    public void requireOpen(Long shopId, Principal principal) {
        requireMember(shopId, principal);
        if (shops.isTurnedOff(shopId)) {
            throw Errors.forbidden("This shop has been turned off. Its data is safe. The owner can contact TreadBay to turn it back on.");
        }
    }

    /** For the site admin's list of shops. */
    public void markUsed(Long shopId) {
        shops.markUsed(shopId, Instant.now().minus(Duration.ofHours(1)));
    }

    public void requireOwner(Long shopId, Principal principal) {
        if (requireMember(shopId, principal) != Role.OWNER) {
            throw Errors.forbidden("Only an owner can do that.");
        }
    }
}

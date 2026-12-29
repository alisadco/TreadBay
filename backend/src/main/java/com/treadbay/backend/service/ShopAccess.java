package com.treadbay.backend.service;

import com.treadbay.backend.model.Role;
import com.treadbay.backend.repository.MembershipRepository;
import java.security.Principal;
import org.springframework.stereotype.Component;

/** The one place that decides what a signed-in person may do in a shop. */
@Component
public class ShopAccess {

    private final MembershipRepository memberships;

    public ShopAccess(MembershipRepository memberships) {
        this.memberships = memberships;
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

    public void requireOwner(Long shopId, Principal principal) {
        if (requireMember(shopId, principal) != Role.OWNER) {
            throw Errors.forbidden("Only an owner can do that.");
        }
    }
}

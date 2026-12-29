package com.treadbay.backend.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.treadbay.backend.model.Role;
import com.treadbay.backend.repository.MembershipRepository;
import com.treadbay.backend.repository.ShopRepository;
import java.security.Principal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.web.server.ResponseStatusException;

class ShopAccessTest {

    private final MembershipRepository memberships = mock(MembershipRepository.class);
    private final ShopAccess access = new ShopAccess(memberships, mock(ShopRepository.class));
    private final Principal principal = () -> "a@b.com";

    private void inShopAs(Role role) {
        when(memberships.findRole(1L, "a@b.com")).thenReturn(Optional.of(role));
    }

    private void refused(int status, Executable check) {
        assertEquals(status, assertThrows(ResponseStatusException.class, check).getStatusCode().value());
    }

    @Test
    void ownersMayDoEverything() {
        inShopAs(Role.OWNER);
        assertEquals(Role.OWNER, access.requireMember(1L, principal));
        assertDoesNotThrow(() -> access.requireManager(1L, principal));
        assertDoesNotThrow(() -> access.requireOwner(1L, principal));
    }

    @Test
    void managersMayNotDoWhatOwnersDo() {
        inShopAs(Role.MANAGER);
        assertDoesNotThrow(() -> access.requireManager(1L, principal));
        refused(403, () -> access.requireOwner(1L, principal));
    }

    @Test
    void techsAreOnlyMembers() {
        inShopAs(Role.TECH);
        assertDoesNotThrow(() -> access.requireMember(1L, principal));
        refused(403, () -> access.requireManager(1L, principal));
        refused(403, () -> access.requireOwner(1L, principal));
    }

    @Test
    void hidesOtherShops() {
        inShopAs(Role.OWNER);
        refused(404, () -> access.requireMember(2L, principal));
        refused(404, () -> access.requireManager(2L, principal));
        refused(404, () -> access.requireOwner(2L, principal));
    }
}

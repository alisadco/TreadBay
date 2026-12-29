
package com.treadbay.backend.controller;

import com.treadbay.backend.dto.CreateShopRequest;
import com.treadbay.backend.dto.JoinShopRequest;
import com.treadbay.backend.dto.MemberDto;
import com.treadbay.backend.dto.RedeemRequest;
import com.treadbay.backend.dto.RoleRequest;
import com.treadbay.backend.service.RegistrationService;
import com.treadbay.backend.service.ShopService;

import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/shops")
public class ShopController {

    private final ShopService shopService;
    private final RegistrationService registration;

    public ShopController(ShopService shopService, RegistrationService registration) {
        this.shopService = shopService;
        this.registration = registration;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Long> create(
        @Valid @RequestBody CreateShopRequest request,
        Principal principal
    ) {
        return Map.of("id", shopService.createShop(request, principal));
    }

    @PostMapping("/join")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void join(
        @Valid @RequestBody JoinShopRequest request,
        Principal principal
    ) {
        shopService.joinShop(request, principal);
    }

    @PostMapping("/{id}/default")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void select(
        @PathVariable Long id,
        Principal principal
    ) {
        shopService.selectDefaultShop(id, principal);
    }

    @PostMapping("/{id}/leave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(
        @PathVariable Long id,
        Principal principal
    ) {
        shopService.leaveShop(id, principal);
    }

    @GetMapping("/{id}/members")
    public List<MemberDto> members(@PathVariable Long id, Principal principal) {
        return shopService.members(id, principal);
    }

    @PostMapping("/{id}/members/{userId}/role")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setRole(
        @PathVariable Long id,
        @PathVariable Long userId,
        @Valid @RequestBody RoleRequest request,
        Principal principal
    ) {
        shopService.setRole(id, userId, request.role(), principal);
    }

    @PostMapping("/{id}/members/{userId}/remove")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable Long id, @PathVariable Long userId, Principal principal) {
        shopService.removeMember(id, userId, principal);
    }

    /** Gives a shop more time with another registration code. */
    @PostMapping("/{id}/registration-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void redeem(@PathVariable Long id, @Valid @RequestBody RedeemRequest request, Principal principal) {
        registration.redeem(id, request.code(), principal);
    }

    @PostMapping("/{id}/join-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeJoinCode(@PathVariable Long id, Principal principal) {
        shopService.changeJoinCode(id, principal);
    }
}

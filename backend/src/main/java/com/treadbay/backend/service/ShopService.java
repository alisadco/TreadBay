
package com.treadbay.backend.service;

import com.treadbay.backend.dto.CreateShopRequest;
import com.treadbay.backend.dto.JoinShopRequest;
import com.treadbay.backend.dto.MemberDto;
import com.treadbay.backend.model.Membership;
import com.treadbay.backend.model.Role;
import com.treadbay.backend.model.Shop;
import com.treadbay.backend.model.User;
import com.treadbay.backend.repository.MembershipRepository;
import com.treadbay.backend.repository.ShopRepository;
import com.treadbay.backend.repository.UserRepository;
import java.security.Principal;
import java.security.SecureRandom;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ShopService {

    private static final String CODE_CHARS =
        "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final SecureRandom random = new SecureRandom();

    private final ShopRepository shops;
    private final UserRepository users;
    private final MembershipRepository memberships;
    private final ShopAccess access;
    private final RegistrationService registration;
    private final Attempts attempts;

    public ShopService(ShopRepository shops, UserRepository users, MembershipRepository memberships, ShopAccess access,
            RegistrationService registration, Attempts attempts) {
        this.shops = shops;
        this.users = users;
        this.memberships = memberships;
        this.access = access;
        this.registration = registration;
        this.attempts = attempts;
    }

    @Transactional
    public Long createShop(
        CreateShopRequest request,
        Principal principal
    ) {
        Shop shop = new Shop();
        shop.setName(request.name().trim());
        shop.setPhone(request.phone());
        shop.setJoinCode(newCode());

        Shop savedShop = shops.save(shop);

        registration.open(savedShop, request.registrationCode(), principal);
        addMember(principal, savedShop, Role.OWNER);
        return savedShop.getId();
    }

    @Transactional
    public void joinShop(
        JoinShopRequest request,
        Principal principal
    ) {
        attempts.guess(Attempts.JOIN_CODE, principal.getName());
        Shop shop = shops.findByJoinCode(
            request.code().trim().toUpperCase()
        ).orElseThrow(Errors::notFound);
        attempts.right(Attempts.JOIN_CODE, principal.getName());

        // whoever comes back to a shop that everyone left is its owner again; anyone else starts as a tech
        addMember(principal, shop, memberships.findShopLocked(shop.getId()).isEmpty() ? Role.OWNER : Role.TECH);
    }

    @Transactional
    public void selectDefaultShop(Long id, Principal principal) {
        access.requireMember(id, principal);
        getUser(principal).setDefaultShop(shops.getReferenceById(id));
    }

    @Transactional
    public void leaveShop(Long id, Principal principal) {
        User user = getUser(principal);
        List<Membership> everyone = memberships.findShopLocked(id);
        Membership mine = find(everyone, user);
        if (everyone.size() > 1) requireAnotherOwner(everyone, mine);
        remove(mine, user, id);
    }

    /** Also changes the join code, or the person could use it to come straight back. */
    @Transactional
    public void removeMember(Long id, Long userId, Principal principal) {
        // locked in the same order as joining, and before checking who may do this
        Shop shop = shops.findLocked(id).orElseThrow(Errors::notFound);
        List<Membership> everyone = memberships.findShopLocked(id);
        access.requireOwner(id, principal);
        User user = users.findById(userId).orElseThrow(Errors::notFound);
        Membership member = find(everyone, user);
        if (user.getEmail().equals(principal.getName())) {
            throw Errors.badRequest("To remove yourself, use Leave shop.");
        }
        remove(member, user, id);
        shop.setJoinCode(newCode());
    }

    @Transactional
    public void changeJoinCode(Long id, Principal principal) {
        access.requireOwner(id, principal);
        shops.findLocked(id).orElseThrow(Errors::notFound).setJoinCode(newCode());
    }

    private void remove(Membership membership, User user, Long id) {
        memberships.delete(membership);
        if (user.getDefaultShop() != null && user.getDefaultShop().getId().equals(id)) {
            user.setDefaultShop(memberships.findUser(user.getId()).stream()
                .map(Membership::getShop).filter(shop -> !shop.getId().equals(id)).findFirst().orElse(null));
        }
    }

    @Transactional(readOnly = true)
    public List<MemberDto> members(Long id, Principal principal) {
        access.requireOwner(id, principal);
        return memberships.findShop(id).stream().map(MemberDto::from).toList();
    }

    @Transactional
    public void setRole(Long id, Long userId, Role role, Principal principal) {
        // locked before checking, in case another owner is changing this person's role right now
        List<Membership> everyone = memberships.findShopLocked(id);
        access.requireOwner(id, principal);
        Membership member = find(everyone, users.findById(userId).orElseThrow(Errors::notFound));
        if (role != Role.OWNER) requireAnotherOwner(everyone, member);
        member.setRole(role);
    }

    // a shop always keeps an owner, or nobody could choose roles any more
    private void requireAnotherOwner(List<Membership> everyone, Membership leaving) {
        if (leaving.getRole() == Role.OWNER
                && everyone.stream().noneMatch(m -> m != leaving && m.getRole() == Role.OWNER)) {
            throw Errors.conflict("A shop needs an owner. Make someone else an owner first.");
        }
    }

    private Membership find(List<Membership> everyone, User user) {
        return everyone.stream().filter(m -> m.isFor(user)).findFirst().orElseThrow(Errors::notFound);
    }

    // joining again keeps the role someone already has
    private void addMember(Principal principal, Shop shop, Role role) {
        User user = getUser(principal);
        if (memberships.findRole(shop.getId(), user.getEmail()).isEmpty()) {
            memberships.save(new Membership(user, shop, role));
        }
        user.setDefaultShop(shop);
    }

    private User getUser(Principal principal) {
        return users.findByEmail(principal.getName())
            .orElseThrow(Errors::unauthorized);
    }

    private String newCode() {
        StringBuilder code = new StringBuilder();

        for (int i = 0; i < 8; i++) {
            code.append(
                CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length()))
            );
        }

        return code.toString();
    }
}

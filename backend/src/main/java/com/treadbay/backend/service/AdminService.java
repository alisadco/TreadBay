package com.treadbay.backend.service;

import com.treadbay.backend.dto.AccessRequest;
import com.treadbay.backend.dto.AdminShopResponse;
import com.treadbay.backend.dto.CodeResponse;
import com.treadbay.backend.dto.NewCodeRequest;
import com.treadbay.backend.dto.ShopNoteResponse;
import com.treadbay.backend.model.Membership;
import com.treadbay.backend.model.RegistrationCode;
import com.treadbay.backend.model.Shop;
import com.treadbay.backend.model.ShopNote;
import com.treadbay.backend.model.User;
import com.treadbay.backend.repository.MembershipRepository;
import com.treadbay.backend.repository.RegistrationCodeRepository;
import com.treadbay.backend.repository.ShopNoteRepository;
import com.treadbay.backend.repository.ShopRepository;
import java.security.SecureRandom;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The site admin's side: codes, and every shop's access. WebConfig checks who is asking before any of this runs. */
@Service
@Transactional
public class AdminService {

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // nothing that looks like something else
    private static final int CODE_LENGTH = 12;

    private final SecureRandom random = new SecureRandom();
    private final RegistrationCodeRepository codes;
    private final ShopRepository shops;
    private final MembershipRepository memberships;
    private final ShopNoteRepository notes;
    private final PasswordService passwords;

    public AdminService(RegistrationCodeRepository codes, ShopRepository shops, MembershipRepository memberships,
            ShopNoteRepository notes, PasswordService passwords) {
        this.codes = codes;
        this.shops = shops;
        this.memberships = memberships;
        this.notes = notes;
        this.passwords = passwords;
    }

    public List<CodeResponse> codes() {
        return codes.findNewestFirst().stream().map(CodeResponse::from).toList();
    }

    public CodeResponse makeCode(NewCodeRequest request) {
        AccessRequest gives = request.access();
        String code = random.ints(CODE_LENGTH, 0, CODE_CHARS.length())
            .mapToObj(i -> String.valueOf(CODE_CHARS.charAt(i))).collect(Collectors.joining());
        return CodeResponse.from(codes.save(new RegistrationCode(code, gives.kind(), gives.trialDays(), gives.ends(),
            request.madeFor().trim(), request.useBy())));
    }

    public void cancelCode(Long id) {
        RegistrationCode code = codes.findLocked(id).orElseThrow(Errors::notFound);
        if (code.getStatus() == RegistrationCode.Status.USED) {
            throw Errors.conflict("That code was just used. To stop the shop, turn it off under Shops.");
        }
        code.cancel();
    }

    public List<AdminShopResponse> shops() {
        Map<Long, List<Membership>> people = memberships.findEveryone().stream()
            .collect(Collectors.groupingBy(m -> m.getShop().getId()));
        Map<Long, String> latest = notes.findLatest().stream()
            .collect(Collectors.toMap(ShopNote::getShopId, ShopNote::getBody));
        return shops.findAllByName().stream().map(shop -> {
            List<Membership> team = people.getOrDefault(shop.getId(), List.of());
            return new AdminShopResponse(shop.getId(), shop.getName(), shop.getPhone(),
                team.stream().map(m -> new AdminShopResponse.Person(m.getUser().getId(), m.getUser().getFullName(),
                    m.getUser().getEmail(), m.getRole())).toList(),
                shop.getLastUsed(), shop.getAccessKind(), shop.getAccessEnds(), shop.isExpired(),
                shop.isTurnedOff(), latest.get(shop.getId()));
        }).toList();
    }

    public void setAccess(Long shopId, AccessRequest request) {
        find(shopId).giveAccess(request.kind(), request.endsIfStartedNow());
        record(shopId, switch (request.kind()) {
            case TRIAL -> "Access changed to a trial of " + request.trialDays() + " days.";
            case UNTIL -> "Access changed to end on a date.";
            case PERMANENT -> "Access changed to permanent.";
        });
    }

    public void turn(Long shopId, boolean off) {
        Shop shop = find(shopId);
        if (shop.isTurnedOff() == off) return;
        shop.setTurnedOff(off);
        record(shopId, off ? "Turned off." : "Turned back on.");
    }

    /** For someone who can't get the reset email. The admin passes it on. */
    public String resetLink(Long shopId, Long userId) {
        User user = memberships.findShop(shopId).stream().map(Membership::getUser)
            .filter(u -> u.getId().equals(userId)).findFirst().orElseThrow(Errors::notFound);
        String link = passwords.newLink(user, PasswordService.FROM_ADMIN);
        record(shopId, "Made a password reset link for " + user.getFullName() + ".");
        return link;
    }

    public List<ShopNoteResponse> notes(Long shopId) {
        return notes.findByShopIdOrderByIdDesc(shopId).stream().map(ShopNoteResponse::from).toList();
    }

    public void addNote(Long shopId, String body) {
        find(shopId);
        notes.save(new ShopNote(shopId, body.trim(), false));
    }

    public void deleteNote(Long shopId, Long noteId) {
        ShopNote note = notes.findByIdAndShopId(noteId, shopId).orElseThrow(Errors::notFound);
        if (note.isAutomatic()) throw Errors.badRequest("The record of access changes can’t be deleted.");
        notes.delete(note);
    }

    private Shop find(Long shopId) {
        return shops.findLocked(shopId).orElseThrow(Errors::notFound);
    }

    private void record(Long shopId, String what) {
        notes.save(new ShopNote(shopId, what, true));
    }
}

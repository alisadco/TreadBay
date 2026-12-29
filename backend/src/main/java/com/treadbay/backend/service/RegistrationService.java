package com.treadbay.backend.service;

import com.treadbay.backend.model.AccessKind;
import com.treadbay.backend.model.RegistrationCode;
import com.treadbay.backend.model.Shop;
import com.treadbay.backend.model.ShopNote;
import com.treadbay.backend.repository.RegistrationCodeRepository;
import com.treadbay.backend.repository.ShopNoteRepository;
import com.treadbay.backend.repository.ShopRepository;
import java.security.Principal;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Using registration codes. AdminService makes them. */
@Service
@Transactional
public class RegistrationService {

    private final RegistrationCodeRepository codes;
    private final ShopRepository shops;
    private final ShopNoteRepository notes;
    private final ShopAccess access;
    private final AdminAccess admin;
    private final Attempts attempts;

    public RegistrationService(RegistrationCodeRepository codes, ShopRepository shops, ShopNoteRepository notes,
            ShopAccess access, AdminAccess admin, Attempts attempts) {
        this.codes = codes;
        this.shops = shops;
        this.notes = notes;
        this.access = access;
        this.admin = admin;
        this.attempts = attempts;
    }

    public boolean codesNeeded() {
        return admin.configured();
    }

    /** Gives a new shop its first access. */
    void open(Shop shop, String typed, Principal principal) {
        if (!codesNeeded()) return;
        if (typed == null || typed.isBlank()) throw Errors.badRequest("Registration code is required.");
        use(find(typed, principal), shop, Instant.now());
    }

    public void redeem(Long shopId, String typed, Principal principal) {
        access.requireOwner(shopId, principal);
        Shop shop = shops.findLocked(shopId).orElseThrow(Errors::notFound);
        if (!shop.isTurnedOff() && shop.getAccessKind() == AccessKind.PERMANENT) {
            throw Errors.conflict("This shop already has permanent access, so keep the code for another one.");
        }
        RegistrationCode code = find(typed, principal);
        // free days are added to the time that is left
        boolean timeLeft = shop.getAccessEnds() != null && !shop.isExpired();
        if (timeLeft && code.getKind() == AccessKind.UNTIL && code.getAccessEnds().isBefore(shop.getAccessEnds())) {
            throw Errors.conflict("This shop’s access already lasts longer than that code gives.");
        }
        use(code, shop, timeLeft ? shop.getAccessEnds() : Instant.now());
    }

    private RegistrationCode find(String typed, Principal principal) {
        attempts.guess(Attempts.REGISTRATION_CODE, principal.getName());
        String plain = typed.toUpperCase().replaceAll("[^A-Z0-9]", "");
        RegistrationCode code = codes.findByCode(plain).orElseThrow(
            () -> Errors.badRequest("That registration code isn’t valid. Check it and try again."));
        switch (code.getStatus()) {
            case USED -> throw Errors.badRequest("That registration code has already been used.");
            case EXPIRED, CANCELLED -> throw Errors.badRequest("That registration code is no longer valid. Ask for a new one.");
            case UNUSED -> attempts.right(Attempts.REGISTRATION_CODE, principal.getName());
        }
        return code;
    }

    private void use(RegistrationCode code, Shop shop, Instant from) {
        shop.giveAccess(code.getKind(), switch (code.getKind()) {
            case TRIAL -> from.plus(Duration.ofDays(code.getTrialDays()));
            case UNTIL -> code.getAccessEnds();
            case PERMANENT -> null;
        });
        code.use(shop);
        notes.save(new ShopNote(shop.getId(), "Used a registration code: " + switch (code.getKind()) {
            case TRIAL -> "trial, " + code.getTrialDays() + " days";
            case UNTIL -> "access until a date";
            case PERMANENT -> "permanent";
        } + ".", true));
    }
}

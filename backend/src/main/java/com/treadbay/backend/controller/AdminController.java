package com.treadbay.backend.controller;

import com.treadbay.backend.dto.AccessRequest;
import com.treadbay.backend.dto.AdminShopResponse;
import com.treadbay.backend.dto.CodeResponse;
import com.treadbay.backend.dto.NewCodeRequest;
import com.treadbay.backend.dto.ShopNoteRequest;
import com.treadbay.backend.dto.ShopNoteResponse;
import com.treadbay.backend.service.AdminAccess;
import com.treadbay.backend.service.AdminService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** Everything here is behind the admin checks in WebConfig, except that /login doesn't need the phone code yet. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    /** setupKey is only there until the authenticator app has been set up. */
    public record LoginStatus(boolean ready, String setupKey) {}

    public record CodeEntry(@NotNull @Pattern(regexp = "\\d{6}", message = "must be 6 digits") String code) {}

    public record Switch(@NotNull Boolean off) {}

    private final AdminAccess access;
    private final AdminService admin;

    public AdminController(AdminAccess access, AdminService admin) {
        this.access = access;
        this.admin = admin;
    }

    @GetMapping("/login")
    public LoginStatus loginStatus(HttpSession session) {
        boolean ready = access.passed(session);
        return new LoginStatus(ready, ready ? null : access.setupKey());
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void enterCode(@Valid @RequestBody CodeEntry entry, HttpSession session) {
        access.enterCode(entry.code(), session);
    }

    @GetMapping("/codes")
    public List<CodeResponse> codes() {
        return admin.codes();
    }

    @PostMapping("/codes")
    public CodeResponse makeCode(@Valid @RequestBody NewCodeRequest request) {
        return admin.makeCode(request);
    }

    @PostMapping("/codes/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelCode(@PathVariable Long id) {
        admin.cancelCode(id);
    }

    @GetMapping("/shops")
    public List<AdminShopResponse> shops() {
        return admin.shops();
    }

    @PostMapping("/shops/{shopId}/access")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setAccess(@PathVariable Long shopId, @Valid @RequestBody AccessRequest request) {
        admin.setAccess(shopId, request);
    }

    @PostMapping("/shops/{shopId}/turn")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void turn(@PathVariable Long shopId, @Valid @RequestBody Switch request) {
        admin.turn(shopId, request.off());
    }

    @PostMapping("/shops/{shopId}/people/{userId}/reset-link")
    public Map<String, String> resetLink(@PathVariable Long shopId, @PathVariable Long userId) {
        return Map.of("link", admin.resetLink(shopId, userId));
    }

    @GetMapping("/shops/{shopId}/notes")
    public List<ShopNoteResponse> notes(@PathVariable Long shopId) {
        return admin.notes(shopId);
    }

    @PostMapping("/shops/{shopId}/notes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addNote(@PathVariable Long shopId, @Valid @RequestBody ShopNoteRequest request) {
        admin.addNote(shopId, request.body());
    }

    @PostMapping("/shops/{shopId}/notes/{noteId}/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteNote(@PathVariable Long shopId, @PathVariable Long noteId) {
        admin.deleteNote(shopId, noteId);
    }
}

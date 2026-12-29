package com.treadbay.backend.controller;

import com.treadbay.backend.dto.NoteReadRequest;
import com.treadbay.backend.dto.NoteRequest;
import com.treadbay.backend.dto.NoteSummary;
import com.treadbay.backend.dto.NotesResponse;
import com.treadbay.backend.service.NoteService;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/shops/{shopId}")
public class NoteController {

    private final NoteService noteService;

    public NoteController(NoteService noteService) {
        this.noteService = noteService;
    }

    /** For the board: which tickets have notes, and which of those are new to this person. */
    @GetMapping("/notes")
    public List<NoteSummary> summaries(@PathVariable Long shopId, Principal principal) {
        return noteService.summaries(shopId, principal);
    }

    @GetMapping("/tickets/{ticketId}/notes")
    public NotesResponse list(@PathVariable Long shopId, @PathVariable Long ticketId, Principal principal) {
        return noteService.list(shopId, ticketId, principal);
    }

    @PostMapping("/tickets/{ticketId}/notes")
    public void add(@PathVariable Long shopId, @PathVariable Long ticketId,
            @Valid @RequestBody NoteRequest request, Principal principal) {
        noteService.add(shopId, ticketId, request.body(), principal);
    }

    @PostMapping("/tickets/{ticketId}/notes/read")
    public void markRead(@PathVariable Long shopId, @PathVariable Long ticketId,
            @Valid @RequestBody NoteReadRequest request, Principal principal) {
        noteService.markRead(shopId, ticketId, request.noteId(), principal);
    }

    @PostMapping("/tickets/{ticketId}/notes/{noteId}/delete")
    public void delete(@PathVariable Long shopId, @PathVariable Long ticketId, @PathVariable Long noteId,
            Principal principal) {
        noteService.delete(shopId, ticketId, noteId, principal);
    }
}

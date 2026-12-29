package com.treadbay.backend.service;

import com.treadbay.backend.dto.NoteSummary;
import com.treadbay.backend.dto.NotesResponse;
import com.treadbay.backend.model.TicketNote;
import com.treadbay.backend.model.User;
import com.treadbay.backend.repository.TicketNoteRepository;
import com.treadbay.backend.repository.TicketRepository;
import com.treadbay.backend.repository.UserRepository;
import java.security.Principal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class NoteService {

    private final TicketNoteRepository notes;
    private final TicketRepository tickets;
    private final UserRepository users;
    private final ShopAccess access;

    public NoteService(TicketNoteRepository notes, TicketRepository tickets, UserRepository users, ShopAccess access) {
        this.notes = notes;
        this.tickets = tickets;
        this.users = users;
        this.access = access;
    }

    public List<NoteSummary> summaries(Long shopId, Principal principal) {
        access.requireMember(shopId, principal);
        return notes.summarize(shopId, me(principal).getId()).stream().map(NoteSummary::from).toList();
    }

    public NotesResponse list(Long shopId, Long ticketId, Principal principal) {
        requireTicket(shopId, ticketId, principal);
        Long myId = me(principal).getId();
        return new NotesResponse(notes.findLastRead(ticketId, myId).orElse(0L),
            notes.findTicket(ticketId).stream().map(n -> NotesResponse.Note.from(n, myId)).toList());
    }

    public void add(Long shopId, Long ticketId, String body, Principal principal) {
        access.requireMember(shopId, principal);
        // one at a time, so a note never shows up behind one that somebody has already read
        tickets.findLockedByIdAndShopId(ticketId, shopId).orElseThrow(Errors::notFound);
        notes.save(new TicketNote(ticketId, me(principal), body.trim()));
    }

    public void markRead(Long shopId, Long ticketId, Long noteId, Principal principal) {
        requireTicket(shopId, ticketId, principal);
        notes.markRead(ticketId, me(principal).getId(), noteId);
    }

    /** People delete their own notes; owners and managers can delete anyone's. */
    public void delete(Long shopId, Long ticketId, Long noteId, Principal principal) {
        requireTicket(shopId, ticketId, principal);
        notes.findByIdAndTicketId(noteId, ticketId).ifPresent(note -> {
            if (!note.getAuthor().getEmail().equals(principal.getName())) access.requireManager(shopId, principal);
            notes.delete(note);
        });
    }

    private void requireTicket(Long shopId, Long ticketId, Principal principal) {
        access.requireMember(shopId, principal);
        tickets.findByIdAndShopId(ticketId, shopId).orElseThrow(Errors::notFound);
    }

    private User me(Principal principal) {
        return users.findByEmail(principal.getName()).orElseThrow(Errors::unauthorized);
    }
}

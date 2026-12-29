package com.treadbay.backend.dto;

import com.treadbay.backend.model.TicketNote;
import java.time.ZoneOffset;
import java.util.List;

/** A ticket's notes, oldest first, and the newest one the signed-in person had already seen (0 for none). */
public record NotesResponse(long lastRead, List<Note> notes) {

    public record Note(Long id, Long authorId, String author, boolean mine, String body, String date) {
        public static Note from(TicketNote n, Long myId) {
            return new Note(n.getId(), n.getAuthor().getId(), n.getAuthor().getFullName(),
                n.getAuthor().getId().equals(myId), n.getBody(), n.getCreatedAt().atOffset(ZoneOffset.UTC).toString());
        }
    }
}

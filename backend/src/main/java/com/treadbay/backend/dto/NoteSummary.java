package com.treadbay.backend.dto;

import com.treadbay.backend.repository.TicketNoteRepository.Summary;

/** What a card shows about its notes. Author and body are the newest unread note's, if there is one. */
public record NoteSummary(Long ticketId, int total, int unread, String author, String body) {
    public static NoteSummary from(Summary s) {
        return new NoteSummary(s.getTicketId(), s.getTotal(), s.getUnread(), s.getAuthor(), s.getBody());
    }
}

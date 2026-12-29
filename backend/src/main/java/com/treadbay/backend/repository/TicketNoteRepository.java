package com.treadbay.backend.repository;

import com.treadbay.backend.model.TicketNote;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface TicketNoteRepository extends JpaRepository<TicketNote, Long> {

    @Query("select n from TicketNote n join fetch n.author where n.ticketId = :ticketId order by n.id")
    List<TicketNote> findTicket(Long ticketId);

    Optional<TicketNote> findByIdAndTicketId(Long id, Long ticketId);

    interface Summary {
        Long getTicketId();
        int getTotal();
        int getUnread();
        String getAuthor();
        String getBody();
    }

    /** Every ticket in the shop that has notes, with the newest one this person hasn't seen. */
    @Query(nativeQuery = true, value = """
        SELECT x.ticket_id AS "ticketId", x.total AS "total", x.unread AS "unread",
               u.full_name AS "author", left(n.body, 200) AS "body"
        FROM (SELECT ticket_id, count(*) AS total, count(*) FILTER (WHERE is_new) AS unread,
                     max(id) FILTER (WHERE is_new) AS newest
              FROM (SELECT n.id, n.ticket_id, n.user_id <> :userId AND n.id > coalesce(r.last_note_id, 0) AS is_new
                    FROM ticket_notes n
                    JOIN tickets t ON t.id = n.ticket_id
                    LEFT JOIN ticket_note_reads r ON r.ticket_id = n.ticket_id AND r.user_id = :userId
                    WHERE t.shop_id = :shopId) every
              GROUP BY ticket_id) x
        LEFT JOIN ticket_notes n ON n.id = x.newest
        LEFT JOIN users u ON u.id = n.user_id
        ORDER BY x.ticket_id""")
    List<Summary> summarize(Long shopId, Long userId);

    @Query(nativeQuery = true, value =
        "SELECT last_note_id FROM ticket_note_reads WHERE ticket_id = :ticketId AND user_id = :userId")
    Optional<Long> findLastRead(Long ticketId, Long userId);

    /** Only ever moves forward, and never past a note that is really there. */
    @Modifying
    @Query(nativeQuery = true, value = """
        INSERT INTO ticket_note_reads (ticket_id, user_id, last_note_id)
        SELECT :ticketId, :userId, max(id) FROM ticket_notes WHERE ticket_id = :ticketId AND id <= :noteId
        HAVING max(id) IS NOT NULL
        ON CONFLICT (ticket_id, user_id) DO UPDATE
        SET last_note_id = greatest(ticket_note_reads.last_note_id, excluded.last_note_id)""")
    void markRead(Long ticketId, Long userId, Long noteId);
}

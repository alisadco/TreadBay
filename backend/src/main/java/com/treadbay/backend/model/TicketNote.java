package com.treadbay.backend.model;

import jakarta.persistence.*;
import java.time.Instant;

/** Something one person in the shop wrote to the others about a ticket. */
@Entity
@Table(name = "ticket_notes")
public class TicketNote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ticket_id")
    private Long ticketId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User author;

    private String body;

    @Column(name = "created_at", insertable = false, updatable = false)
    private Instant createdAt;

    protected TicketNote() {}

    public TicketNote(Long ticketId, User author, String body) {
        this.ticketId = ticketId;
        this.author = author;
        this.body = body;
    }

    public Long getId() { return id; }
    public User getAuthor() { return author; }
    public String getBody() { return body; }
    public Instant getCreatedAt() { return createdAt; }
}

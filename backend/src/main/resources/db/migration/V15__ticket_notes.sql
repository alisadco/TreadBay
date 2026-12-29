-- What people in the shop write to each other about a ticket. Customers never see it.
CREATE TABLE ticket_notes (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_id  BIGINT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    user_id    BIGINT NOT NULL REFERENCES users(id),
    body       VARCHAR(1000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ticket_notes_by_ticket ON ticket_notes (ticket_id, id);

-- The newest note each person has seen on a ticket. Later ones by someone else are new to them.
CREATE TABLE ticket_note_reads (
    ticket_id    BIGINT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    user_id      BIGINT NOT NULL REFERENCES users(id),
    last_note_id BIGINT NOT NULL,
    PRIMARY KEY (ticket_id, user_id)
);

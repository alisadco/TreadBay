-- Payments are never deleted or changed. One entered by mistake is voided, and money given back is a
-- refund: a row of its own, with a negative amount. Each records who did it, when and why.
ALTER TABLE ticket_payments
    ADD COLUMN user_id     BIGINT REFERENCES users(id), -- unknown for payments taken before this
    ADD COLUMN refund_of   BIGINT REFERENCES ticket_payments(id),
    ADD COLUMN reason      VARCHAR(200),
    ADD COLUMN voided_at   TIMESTAMPTZ,
    ADD COLUMN voided_by   BIGINT REFERENCES users(id),
    ADD COLUMN void_reason VARCHAR(200),
    DROP CONSTRAINT ticket_payments_amount_check,
    ADD CONSTRAINT payment_or_refund CHECK (
        CASE WHEN refund_of IS NULL THEN amount > 0
        ELSE amount < 0 AND reason IS NOT NULL AND user_id IS NOT NULL END),
    ADD CONSTRAINT void_is_complete CHECK (num_nulls(voided_at, voided_by, void_reason) IN (0, 3)),
    -- deleting a ticket must not take its payment history along
    DROP CONSTRAINT ticket_payments_ticket_id_fkey,
    ADD CONSTRAINT ticket_payments_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES tickets(id);

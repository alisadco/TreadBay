-- What each person may do in a shop. The database never kept who created a shop, so everyone who is
-- already in one starts as an owner and nobody loses anything; owners can then change each other's roles.
ALTER TABLE user_shops ADD COLUMN role VARCHAR(10) NOT NULL DEFAULT 'OWNER'
    CHECK (role IN ('OWNER', 'MANAGER', 'TECH'));
ALTER TABLE user_shops ALTER COLUMN role SET DEFAULT 'TECH';

-- How many times a service is done, such as 4 for four tires. Its items are for one of them,
-- and its price is for all of them.
ALTER TABLE ticket_services ADD COLUMN qty INTEGER NOT NULL DEFAULT 1 CHECK (qty BETWEEN 1 AND 99);

-- the same as in V13, but counts the parts once for each time the service is done
CREATE OR REPLACE FUNCTION sync_stock() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    t BIGINT := CASE WHEN TG_OP = 'DELETE' THEN OLD.ticket_id ELSE NEW.ticket_id END;
    costs JSONB; -- item id to the cost already recorded for this ticket
BEGIN
    SELECT jsonb_object_agg(item_id, cost) INTO costs FROM stock_used WHERE ticket_id = t;
    UPDATE inventory i SET quantity = i.quantity + u.qty FROM stock_used u WHERE u.ticket_id = t AND u.item_id = i.id;
    DELETE FROM stock_used WHERE ticket_id = t;
    INSERT INTO stock_used (ticket_id, item_id, qty, cost)
        SELECT t, p.item_id, sum(p.qty), coalesce((costs->>p.item_id::text)::numeric, i.cost)
        FROM (SELECT k.shop_id, (x->>'inventoryId')::bigint AS item_id, (x->>'qty')::numeric * s.qty AS qty
              FROM ticket_services s
              JOIN tickets k ON k.id = s.ticket_id
              CROSS JOIN jsonb_array_elements(s.items) x
              WHERE s.ticket_id = t AND x->>'kind' = 'part') p
        LEFT JOIN inventory i ON i.id = p.item_id AND i.shop_id = p.shop_id
        WHERE i.id IS NOT NULL OR costs->>p.item_id::text IS NOT NULL
        GROUP BY p.item_id, i.cost;
    UPDATE inventory i SET quantity = i.quantity - u.qty FROM stock_used u WHERE u.ticket_id = t AND u.item_id = i.id;
    RETURN NULL;
END $$;

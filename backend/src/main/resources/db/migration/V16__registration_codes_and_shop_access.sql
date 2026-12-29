-- How long a shop has access. After that it keeps working with a notice on the screen, until the site
-- admin turns it off. Shops that already exist never expire.
ALTER TABLE shops
    ADD COLUMN access_kind VARCHAR(10) NOT NULL DEFAULT 'PERMANENT' CHECK (access_kind IN ('TRIAL', 'UNTIL', 'PERMANENT')),
    ADD COLUMN access_ends TIMESTAMPTZ,
    ADD COLUMN turned_off BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN last_used TIMESTAMPTZ,
    ADD CONSTRAINT shops_access_ends CHECK ((access_kind = 'PERMANENT') = (access_ends IS NULL));

-- Codes the site admin hands out. Each one opens one shop, or gives an existing shop more time.
CREATE TABLE registration_codes (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code         VARCHAR(12) NOT NULL UNIQUE,
    kind         VARCHAR(10) NOT NULL CHECK (kind IN ('TRIAL', 'UNTIL', 'PERMANENT')),
    trial_days   INTEGER,
    access_ends  TIMESTAMPTZ,
    made_for     VARCHAR(120) NOT NULL,
    use_by       TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_at TIMESTAMPTZ,
    used_at      TIMESTAMPTZ,
    used_by_shop BIGINT REFERENCES shops(id),
    CHECK ((kind = 'TRIAL') = (trial_days IS NOT NULL)),
    CHECK ((kind = 'UNTIL') = (access_ends IS NOT NULL))
);

-- The site admin's own notes about a shop, which the shop never sees. The app also writes one
-- (automatic) whenever a shop's access changes, and those can't be deleted.
CREATE TABLE shop_notes (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id    BIGINT NOT NULL REFERENCES shops(id),
    body       VARCHAR(2000) NOT NULL,
    automatic  BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX shop_notes_by_shop ON shop_notes (shop_id, id);

-- The secret shared with the admin's authenticator app. last_step is the time of the last code
-- that was accepted, so a code never works twice; 0 means the app hasn't been set up yet.
CREATE TABLE admin_logins (
    email     VARCHAR(255) PRIMARY KEY,
    secret    VARCHAR(32) NOT NULL,
    last_step BIGINT NOT NULL DEFAULT 0
);

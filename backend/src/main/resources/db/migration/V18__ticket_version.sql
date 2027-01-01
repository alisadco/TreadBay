-- Goes up each time a ticket is saved. A save has to name the version it started from,
-- so one made from an older screen can't overwrite someone else's changes.
ALTER TABLE tickets ADD COLUMN version INTEGER NOT NULL DEFAULT 0;

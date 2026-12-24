-- Character canon lives with the world that uses it. Never returned by the public world API.
CREATE TABLE IF NOT EXISTS world.canon (id text PRIMARY KEY, body jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
-- The author's own words, stored exactly as written. Never rewritten by an AI.
ALTER TABLE world.canon ADD COLUMN IF NOT EXISTS original text;

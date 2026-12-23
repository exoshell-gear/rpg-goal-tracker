-- Guest sessions are authenticated by the RPG server's sealed save tokens.
-- Store transitions before narration so retries cannot apply a roll twice.
CREATE TABLE IF NOT EXISTS world.live_turns (
 session_id text NOT NULL,
 turn integer NOT NULL,
 transition jsonb NOT NULL,
 scene jsonb,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(session_id,turn)
);

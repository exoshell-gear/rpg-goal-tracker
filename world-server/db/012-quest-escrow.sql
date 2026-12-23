-- Quest rewards are removed from spendable realm gold at offer time.
CREATE TABLE IF NOT EXISTS world.quest_escrows (
 session_id text PRIMARY KEY,
 amount integer NOT NULL CHECK (amount BETWEEN 0 AND 8)
);

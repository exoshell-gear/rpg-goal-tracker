-- Additive quest storage. Existing world data and scheduled simulation are untouched.
CREATE TABLE IF NOT EXISTS world.quest_players (
 realm_id text NOT NULL REFERENCES world.realms(id),
 player_id text NOT NULL,
 player jsonb NOT NULL,
 quest jsonb,
 version bigint NOT NULL DEFAULT 0,
 PRIMARY KEY(realm_id,player_id)
);
CREATE TABLE IF NOT EXISTS world.quest_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 realm_id text NOT NULL,
 player_id text NOT NULL,
 tick bigint NOT NULL,
 action_id text NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 outcome jsonb NOT NULL,
 FOREIGN KEY(realm_id,player_id) REFERENCES world.quest_players(realm_id,player_id)
);
CREATE TABLE IF NOT EXISTS world.quest_commands (
 realm_id text NOT NULL,
 player_id text NOT NULL,
 request_id text NOT NULL,
 response jsonb NOT NULL,
 PRIMARY KEY(realm_id,player_id,request_id),
 FOREIGN KEY(realm_id,player_id) REFERENCES world.quest_players(realm_id,player_id)
);

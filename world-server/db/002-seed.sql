INSERT INTO world.realms(id,name,started_at,state)
VALUES('briarwatch','Briarwatch',clock_timestamp(),world.initial_state())
ON CONFLICT(id) DO NOTHING;
INSERT INTO world.events(realm_id,tick,occurred_at,kind,summary,state_after)
SELECT id,0,started_at,'founded','Briarwatch awakens. Scouts report a goblin camp in Moonbarrow Woods.',state FROM world.realms WHERE id='briarwatch'
ON CONFLICT(realm_id,tick) DO NOTHING;

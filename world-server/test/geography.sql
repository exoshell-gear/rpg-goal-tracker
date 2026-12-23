-- Pure-state test; applies no mutations to live realm rows.
DO $$ DECLARE s jsonb; r jsonb; i int; j int; total int; BEGIN
FOR j IN 1..6 LOOP s:=world.geography(world.adventure_state(world.upgrade_state(world.initial_state())));
FOR i IN 1..1440 LOOP
 r:=world.geography_tick(s,i,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int);s:=r->'state';
 SELECT coalesce(sum((u->>'count')::int),0) INTO total FROM jsonb_array_elements(s->'map'->'units') u WHERE u->>'faction'='goblin fighters';
 IF total<>(s->>'goblinFighters')::int OR (s->>'roadDamage')::int NOT BETWEEN 0 AND 8 OR (s->>'farmBlight')::int NOT BETWEEN 0 AND 8 OR (s->>'food')::int<0 OR (s->>'gold')::int<0 OR (s->>'forestMonsters')::int NOT BETWEEN 0 AND 24 THEN RAISE EXCEPTION 'geography invariant failed %',i;END IF;
END LOOP;END LOOP;END $$;

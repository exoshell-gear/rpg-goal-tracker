-- Run after migrations. Pure-state fixtures only; no realm rows are modified.
DO $$ DECLARE s jsonb; r jsonb; i int; j int; BEGIN
 FOR j IN 1..8 LOOP
  s:=world.adventure_state(world.upgrade_state(world.initial_state()));
  FOR i IN 1..1440 LOOP
   r:=world.adventure_tick(s,i,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int);s:=r->'state';
   IF (s->>'forestMonsters')::int NOT BETWEEN 0 AND 24 OR (s->>'roadRaiders')::int NOT BETWEEN 0 AND 16 OR (s->>'riftPressure')::int NOT BETWEEN 0 AND 12 OR (s->>'missingTravelers')::int NOT BETWEEN 0 AND 6 OR (s->>'gold')::int<0 OR (s->>'food')::int<0 OR (s->>'mana')::int<0 OR (s->>'population')::int<>((s->>'workers')::int+(s->>'warriors')::int+(s->>'craftsmen')::int+(s->>'merchants')::int+(s->>'leader')::int+(s->>'mage')::int+(s->>'other')::int+(s->>'injured')::int+(s->>'training')::int) THEN RAISE EXCEPTION 'invariant failed at %',i; END IF;
  END LOOP;
 END LOOP;
 s:=world.adventure_state(world.upgrade_state(world.initial_state()))||'{"relations":"truce","forestMonsters":9,"roadRaiders":6,"riftPressure":8}'::jsonb;
 r:=world.adventure_tick(s,23,3,3,3,3);
 IF (r->'state'->'lastProduction'->>'mana')::int<>0 OR r->'state'->>'lastTrade'<>'Road closed or no trade' THEN RAISE EXCEPTION 'blocked production or trade invariant'; END IF;
 IF jsonb_array_length(world.opportunities(s))<4 THEN RAISE EXCEPTION 'missing heroic opportunities'; END IF;
END $$;

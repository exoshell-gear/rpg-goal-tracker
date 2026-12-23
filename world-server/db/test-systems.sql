DO $$ DECLARE s jsonb; res jsonb; peace jsonb; war jsonb; n int; j int; k text; minpop int:=999; maxpop int:=0; outcomes text[]:=ARRAY[]::text[]; BEGIN
 s:=world.upgrade_state(world.initial_state());
 peace:=world.system_tick(s||'{"tension":80,"readiness":40}'::jsonb,1,6,6,3,3)->'state'; IF peace->>'relations'<>'peace' OR (peace->>'food')::int >= (s->>'food')::int THEN RAISE EXCEPTION 'Peace test failed'; END IF;
 war:=world.system_tick(s||'{"tension":80,"readiness":40}'::jsonb,1,1,1,3,3)->'state'; IF war->>'relations'<>'war' THEN RAISE EXCEPTION 'War test failed %',war; END IF;
 res:=world.system_tick(s||'{"injured":2,"warriors":6,"mana":8}'::jsonb,5,3,3,3,3)->'state'; IF (res->>'injured')::int<>0 OR (res->>'mana')::int<>6 THEN RAISE EXCEPTION 'Healing test failed'; END IF;
 FOR j IN 1..16 LOOP
  s:=world.upgrade_state(world.initial_state());
  FOR n IN 1..1440 LOOP
   res:=world.system_tick(s,n,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int); s:=res->'state';
   FOREACH k IN ARRAY ARRAY['food','wood','ore','equipment','gold','mana','defense','morale','population','goblins','goblinFood','goblinGear','goblinGold','dragonHunger'] LOOP
    IF (s->>k)::int<0 OR s->>k IS NULL THEN RAISE EXCEPTION 'Invalid %, run %, tick %',k,j,n; END IF;
   END LOOP;
   IF (s->>'population')::int<>(s->>'workers')::int+(s->>'warriors')::int+(s->>'craftsmen')::int+(s->>'merchants')::int+(s->>'leader')::int+(s->>'mage')::int+(s->>'other')::int+(s->>'injured')::int+(s->>'training')::int THEN RAISE EXCEPTION 'Population mismatch'; END IF;
   IF (s->>'goblins')::int<>(s->>'goblinFighters')::int+(s->>'goblinWorkers')::int+(s->>'goblinCraftsmen')::int+(s->>'goblinInjured')::int THEN RAISE EXCEPTION 'Goblin population mismatch'; END IF;
  END LOOP;
  minpop:=least(minpop,(s->>'population')::int); maxpop:=greatest(maxpop,(s->>'population')::int); outcomes:=array_append(outcomes,coalesce(s->>'outcome','unresolved'));
 END LOOP;
 RAISE NOTICE '16 x 60 days; min %, max %, outcomes %',minpop,maxpop,outcomes;
END $$;

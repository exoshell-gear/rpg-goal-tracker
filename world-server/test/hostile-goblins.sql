DO $$ DECLARE s jsonb;r jsonb;i int;j int;raids int:=0;total int; BEGIN
 s:=world.geography(world.adventure_state(world.upgrade_state(world.initial_state())))||'{"relations":"peace","goblinFood":0,"goblinFighters":10,"gold":80}'::jsonb;
 r:=world.geography_tick(s,1,1,6,3,3);
 IF r->'state'->>'relations' IN ('peace','truce') OR (r->'state'->>'goblinFood')::int<=0 OR (r->'state'->>'food')::int >= (s->>'food')::int THEN RAISE EXCEPTION 'Raid failed: %',r; END IF;
 FOR j IN 1..4 LOOP
 s:=world.geography(world.adventure_state(world.upgrade_state(world.initial_state())));
 FOR i IN 1..1440 LOOP
 r:=world.geography_tick(s,i,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int);s:=r->'state';
 IF r->>'summary' LIKE '%Goblin raiders strike%' THEN raids:=raids+1; END IF;
 SELECT coalesce(sum((u->>'count')::int),0) INTO total FROM jsonb_array_elements(s->'map'->'units') u WHERE u->>'faction'='goblin fighters';
 IF s->>'relations' IN ('peace','truce') OR r->>'kind'='treaty' OR total<>(s->>'goblinFighters')::int OR (s->>'food')::int<0 OR (s->>'goblinFood')::int<0 OR (s->>'gold')::int<0 OR (s->>'goblinGold')::int<0 THEN RAISE EXCEPTION 'Invariant failed %',i;END IF;
 END LOOP;END LOOP;
 IF raids=0 THEN RAISE EXCEPTION 'No raids'; END IF;
 END $$;
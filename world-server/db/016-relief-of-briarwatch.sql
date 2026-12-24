-- One-time story turn, not a reset: clock, history, characters and people are kept.
-- The Fall (hours 317-443) ended with an empty village, a starving dragon and a starving goblin camp.
DO $$ DECLARE r world.realms%ROWTYPE; s jsonb; gone int; story text:='A kingdom relief caravan fights its way through the East Road and reaches starving Briarwatch. In the hills, the hungry goblin camp breaks apart and half its wounded limp out of the valley. The soldiers leave the dragon a cartload of salted meat. Mara opens the barn doors, and the village begins to rebuild.';
BEGIN
 SELECT * INTO r FROM world.realms WHERE id='briarwatch' FOR UPDATE; s:=r.state;
 IF s ? 'chronicle' THEN RETURN; END IF;
 gone:=(s->>'goblinInjured')::int/2;
 s:=s||jsonb_build_object(
  'food',(s->>'food')::int+150,'wood',(s->>'wood')::int+24,'ore',(s->>'ore')::int+8,'gold',(s->>'gold')::int+40,
  'morale',greatest(40,(s->>'morale')::int),'defense',greatest(9,(s->>'defense')::int),
  'farmBlight',least(3,(s->>'farmBlight')::int),'roadDamage',least(3,(s->>'roadDamage')::int),'roadRaiders',least(5,(s->>'roadRaiders')::int),
  'goblinInjured',(s->>'goblinInjured')::int-gone,'goblins',(s->>'goblins')::int-gone,'goblinFood',(s->>'goblinFood')::int+20,
  'dragonHunger',2,'dragonFavor',greatest(-4,(s->>'dragonFavor')::int),'dragonTarget','none',
  'control','villagers','farmControl','villagers','mineControl','villagers','woodsControl','shared','goblinFront','camp',
  'relations','uneasy','phase','preparing','tension',35,'readiness',0,'outcome',null,'kingdomAidDue',null,
  'chronicle',jsonb_build_array(
   jsonb_build_object('tick',317,'title','The Hungry Night','text','The stores ran out. The dragon, unfed, came down on Briarwatch again and again.'),
   jsonb_build_object('tick',375,'title','The Fall of Briarwatch','text','Starving and exhausted, the village surrendered to the goblins.'),
   jsonb_build_object('tick',r.tick,'title','The Relief','text','A kingdom caravan broke through, and Briarwatch began to rebuild.')))
  -'goblinFrontCount';
 s:=world.geography(world.adventure_locations(s));
 UPDATE world.realms SET state=s WHERE id='briarwatch';
 UPDATE world.events SET kind='relief',summary=concat_ws(' ',summary,story),state_after=s WHERE realm_id='briarwatch' AND tick=r.tick;
END $$;

-- Veronium world v1. A tick is 15 wall-clock minutes = one in-world hour.
-- State and event history are updated together under a row lock.
CREATE SCHEMA IF NOT EXISTS world;
CREATE TABLE IF NOT EXISTS world.realms (
  id text PRIMARY KEY,
  name text NOT NULL,
  started_at timestamptz NOT NULL,
  tick bigint NOT NULL DEFAULT 0 CHECK(tick >= 0),
  state jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS world.events (
  realm_id text NOT NULL REFERENCES world.realms(id),
  tick bigint NOT NULL,
  occurred_at timestamptz NOT NULL,
  kind text NOT NULL,
  summary text NOT NULL,
  rolls jsonb NOT NULL DEFAULT '{}',
  state_after jsonb NOT NULL,
  PRIMARY KEY(realm_id,tick)
);
CREATE OR REPLACE FUNCTION world.initial_state() RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT '{
 "phase":"preparing","population":48,"food":288,"gold":80,"defense":12,"goblins":18,"readiness":0,"morale":65,"control":"villagers","outcome":null,
 "locations":[{"name":"Briarwatch","type":"village","status":"secure"},{"name":"Moonbarrow Woods","type":"forest","status":"goblin activity"},{"name":"Barleybrook Farm","type":"farm","status":"working"},{"name":"The Copper Hare","type":"tavern","status":"open"},{"name":"East Road","type":"road","status":"open"}],
 "npcs":[{"name":"Mara Flint","role":"Village reeve","status":"organizing defenses"},{"name":"Torren Ash","role":"Smith","status":"repairing equipment"},{"name":"Elsin Reed","role":"Farmer","status":"bringing in food"},{"name":"Fen Moss","role":"Scout","status":"watching the forest"},{"name":"Ilya Copper","role":"Innkeeper","status":"sheltering travelers"}]}'::jsonb
$$;
CREATE OR REPLACE FUNCTION world.advance(p_id text,p_now timestamptz DEFAULT clock_timestamp(),p_limit int DEFAULT 672)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
 r world.realms%ROWTYPE; s jsonb; events jsonb; due bigint; n bigint; processed int:=0; hour int; a int; b int; pop int; food int; gold int; defense int; goblins int; ready int; morale int; phase text; control text; outcome text; kind text; msg text; lines text[]; loc jsonb; npc jsonb; next_at timestamptz; actual_now timestamptz;
BEGIN
 SELECT * INTO STRICT r FROM world.realms WHERE id=p_id FOR UPDATE;
 actual_now:=least(p_now, clock_timestamp());
 due:=greatest(r.tick,floor(extract(epoch from actual_now-r.started_at)/900)::bigint);
 s:=r.state; n:=r.tick;
 WHILE n<due AND processed<greatest(1,least(p_limit,672)) LOOP
  n:=n+1; processed:=processed+1; hour:=((n+7)%24)::int;
  -- Independent D6 rolls. No AI is involved.
  a:=1+floor(random()*6)::int; b:=1+floor(random()*6)::int; lines:=ARRAY[]::text[];
  pop:=(s->>'population')::int; food:=(s->>'food')::int; gold:=(s->>'gold')::int; defense:=(s->>'defense')::int;
  goblins:=(s->>'goblins')::int; ready:=(s->>'readiness')::int; morale:=(s->>'morale')::int;
  phase:=s->>'phase'; control:=s->>'control'; outcome:=s->>'outcome'; kind:=phase;
  food:=greatest(0,food-greatest(1,ceil(pop/24.0)::int));
  IF food=0 THEN morale:=greatest(0,morale-2); lines:=array_append(lines,'The food stores are empty.'); END IF;
  IF phase='preparing' THEN
   IF a>=5 THEN defense:=least(25,defense+2); gold:=greatest(0,gold-1); lines:=array_append(lines,'Torren reinforces the village barricades.');
   ELSIF a>=3 THEN food:=least(600,food+8); lines:=array_append(lines,'Elsin delivers food from Barleybrook Farm.');
   ELSE morale:=greatest(0,morale-1); lines:=array_append(lines,'Fen reports movement near the forest.'); END IF;
   ready:=least(100,ready+b);
   IF b>=5 THEN goblins:=least(40,goblins+2); lines:=array_append(lines,'Goblin reinforcements reach the camp.');
   ELSIF b>=3 THEN lines:=array_append(lines,'Goblin scouts map the approach to the village.');
   ELSE lines:=array_append(lines,'The goblin camp gathers supplies.'); END IF;
   IF ready>=60 THEN phase:='siege'; kind:='siege_started'; lines:=array_append(lines,'The goblin host marches on Briarwatch. The siege has begun.'); END IF;
  ELSIF phase='siege' THEN
   -- Comparative dice + strength; fixed attrition, no guaranteed winner.
   IF a+floor(defense/5.0)>=b+floor(goblins/5.0) THEN
    goblins:=greatest(0,goblins-4); defense:=greatest(0,defense-1); morale:=least(100,morale+2);
    lines:=array_append(lines,'The defenders repel a goblin assault.');
   ELSE
    defense:=greatest(0,defense-3); goblins:=greatest(0,goblins-1); morale:=greatest(0,morale-5);
    IF b=6 AND pop>5 THEN pop:=pop-1; lines:=array_append(lines,'One villager flees the fighting.'); END IF;
    lines:=array_append(lines,'The goblins breach part of the defenses.');
   END IF;
   IF goblins<=5 THEN phase:='aftermath'; control:='villagers'; outcome:='defenders_victorious'; kind:='war_ended'; lines:=array_append(lines,'The remaining goblins retreat. Briarwatch holds.'); 
   ELSIF defense=0 OR morale=0 THEN phase:='aftermath'; control:='goblins'; outcome:='goblins_victorious'; kind:='war_ended'; lines:=array_append(lines,'The village surrenders. Goblins take control of Briarwatch.'); END IF;
  ELSE
   -- After the war, history stays permanent; the surviving settlement evolves.
   IF control='villagers' THEN
    IF a>=4 THEN defense:=least(25,defense+1); lines:=array_append(lines,'Villagers repair their defenses.');
    ELSE food:=least(600,food+5); lines:=array_append(lines,'The farm supplies the recovering village.'); END IF;
    IF b>=4 THEN morale:=least(100,morale+1); gold:=least(200,gold+1); lines:=array_append(lines,'Travelers return to the village.'); ELSE lines:=array_append(lines,'The forest remains uneasy but quiet.'); END IF;
   ELSE
    IF a>=4 THEN food:=least(600,food+5); lines:=array_append(lines,'Survivors bring food to the occupied village.'); ELSE lines:=array_append(lines,'Villagers keep a low profile under occupation.'); END IF;
    IF b>=5 THEN gold:=greatest(0,gold-1); lines:=array_append(lines,'Goblin patrols demand tribute.'); ELSE lines:=array_append(lines,'Goblin guards watch the road.'); END IF;
   END IF;
  END IF;
  loc:=jsonb_build_array(
   jsonb_build_object('name','Briarwatch','type','village','status',CASE WHEN phase='siege' THEN 'under siege' WHEN control='goblins' THEN 'occupied' ELSE 'secure' END),
   jsonb_build_object('name','Moonbarrow Woods','type','forest','status',CASE WHEN phase='aftermath' AND control='villagers' THEN 'retreating goblins' ELSE 'goblin activity' END),
   jsonb_build_object('name','Barleybrook Farm','type','farm','status',CASE WHEN phase='siege' THEN 'at risk' ELSE 'working' END),
   jsonb_build_object('name','The Copper Hare','type','tavern','status',CASE WHEN phase='siege' THEN 'shelter' WHEN control='goblins' THEN 'restricted' ELSE 'open' END),
   jsonb_build_object('name','East Road','type','road','status',CASE WHEN phase='siege' THEN 'blocked' WHEN control='goblins' THEN 'patrolled' ELSE 'open' END));
  npc:=jsonb_build_array(
   jsonb_build_object('name','Mara Flint','role','Village reeve','status',CASE WHEN phase='siege' THEN 'coordinating defense' WHEN control='goblins' THEN 'negotiating with occupiers' WHEN phase='aftermath' THEN 'overseeing recovery' ELSE 'organizing defenses' END),
   jsonb_build_object('name','Torren Ash','role','Smith','status',CASE WHEN phase='siege' THEN 'repairing arms' WHEN control='goblins' THEN 'keeping a low profile' ELSE 'repairing equipment' END),
   jsonb_build_object('name','Elsin Reed','role','Farmer','status',CASE WHEN phase='siege' THEN 'protecting stores' ELSE 'bringing in food' END),
   jsonb_build_object('name','Fen Moss','role','Scout','status',CASE WHEN phase='siege' THEN 'watching the siege' WHEN control='goblins' THEN 'evading patrols' ELSE 'watching the forest' END),
   jsonb_build_object('name','Ilya Copper','role','Innkeeper','status',CASE WHEN phase='siege' THEN 'sheltering villagers' WHEN control='goblins' THEN 'rationing supplies' ELSE 'running the tavern' END));
  s:=jsonb_build_object('phase',phase,'population',pop,'food',food,'gold',gold,'defense',defense,'goblins',goblins,'readiness',ready,'morale',morale,'control',control,'outcome',outcome,'locations',loc,'npcs',npc);
  msg:=array_to_string(lines,' ');
  INSERT INTO world.events(realm_id,tick,occurred_at,kind,summary,rolls,state_after)
   VALUES(p_id,n,r.started_at+n*interval '15 minutes',kind,msg,jsonb_build_object('village',a,'goblins',b),s);
 END LOOP;
 IF processed>0 THEN UPDATE world.realms SET tick=n,state=s WHERE id=p_id; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('tick',e.tick,'at',e.occurred_at,'kind',e.kind,'summary',e.summary,'rolls',e.rolls) ORDER BY e.tick DESC),'[]'::jsonb) INTO events
 FROM (SELECT * FROM world.events WHERE realm_id=p_id ORDER BY tick DESC LIMIT 40) e;
 next_at:=r.started_at+(n+1)*interval '15 minutes';
 RETURN jsonb_build_object('id',p_id,'name',r.name,'startedAt',r.started_at,'tick',n,'state',s,'events',events,'nextAt',next_at,'serverTime',actual_now,'caughtUp',n>=due,'processed',processed,'worldDay',1+floor((n+7)/24.0)::int,'worldHour',((n+7)%24)::int);
END $$;

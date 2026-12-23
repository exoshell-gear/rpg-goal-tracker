-- Additive character economy; no world clock, character save or existing stock is reset.
CREATE OR REPLACE FUNCTION world.character_state(s jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT '{"loreVersion":1,"mooncaps":8,"elfMushrooms":3,"elfGold":1000,"witchGold":12,"wizardGold":25,"smithGold":15,"shopGold":80,"herbs":5,"wizardReagents":2,"salvage":3,"minorPotions":4,"greaterPotions":1,"shopWeapons":2,"shopArmor":2,"shopFood":4,"apprenticeMissing":0,"elfAid":0}'::jsonb||s
$$;
CREATE OR REPLACE FUNCTION world.character_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.character_state(input); lines text[]:=ARRAY[]::text[]; safe boolean; qty int; gf int; target int; front int; hungry int;
BEGIN
 safe:=s->>'woodsControl'<>'goblins' AND (s->>'forestMonsters')::int<3 AND NOT(s->>'goblinFront'='woods' AND (s->>'goblinFighters')::int>0);
 -- Glowing mushrooms grow in a secluded patch of Moonbarrow Woods. No named individual locations are simulated.
 IF n%2=0 THEN s:=s||jsonb_build_object('mooncaps',least(16,(s->>'mooncaps')::int+1)); END IF;
 IF n%3=0 AND (s->>'elfMushrooms')::int>0 THEN s:=s||jsonb_build_object('elfMushrooms',(s->>'elfMushrooms')::int-1); END IF;
 IF safe AND s->>'control'='villagers' AND n%2=0 THEN
  s:=s||jsonb_build_object('herbs',least(16,(s->>'herbs')::int+2));
  IF (s->>'elfMushrooms')::int<6 AND (s->>'mooncaps')::int>=2 AND (s->>'elfGold')::int>=6 THEN
   s:=s||jsonb_build_object('mooncaps',(s->>'mooncaps')::int-2,'elfMushrooms',(s->>'elfMushrooms')::int+2,'elfGold',(s->>'elfGold')::int-6,'witchGold',(s->>'witchGold')::int+6);
   lines:=array_append(lines,'The witch gathers glowing mushrooms and sells them to the High Elves.');
  END IF;
 END IF;
 -- They occasionally bother to gather mushrooms themselves, even in dangerous woods.
 IF a=6 AND b=6 AND (s->>'elfMushrooms')::int<4 AND (s->>'mooncaps')::int>0 THEN
  qty:=least(2,(s->>'mooncaps')::int);s:=s||jsonb_build_object('mooncaps',(s->>'mooncaps')::int-qty,'elfMushrooms',(s->>'elfMushrooms')::int+qty);
  lines:=array_append(lines,'The High Elves finally feel like gathering their own mushrooms.');
 END IF;
 -- Elves sometimes defend the village; a player can also secure a bounded deployment.
 IF (s->>'elfAid')::int>0 THEN s:=s||jsonb_build_object('elfAid',(s->>'elfAid')::int-1); END IF;
 gf:=(s->>'goblinFighters')::int;
 IF gf>0 AND (s->>'elfMushrooms')::int>=2 AND (s->>'elfAid')::int=0 AND d=6 AND c=6 THEN
  qty:=least(gf,6);front:=greatest(0,coalesce((s->>'goblinFrontCount')::int,0)-qty);
  s:=s||jsonb_build_object('elfMushrooms',(s->>'elfMushrooms')::int-2,'elfAid',2,'goblinFighters',gf-qty,'goblinWorkers',(s->>'goblinWorkers')::int+qty,'goblinFrontCount',front);
  lines:=array_append(lines,'The High Elves turn up laughing and scatter a goblin raiding party.');
 END IF;
 -- An autonomous workshop economy: wholesale transfers consume ingredients and shop cash.
 IF s->>'control'='villagers' AND n%2=0 AND (s->>'herbs')::int>=2 AND (s->>'minorPotions')::int<12 AND (s->>'shopGold')::int>=2 THEN
  s:=s||jsonb_build_object('herbs',(s->>'herbs')::int-2,'minorPotions',(s->>'minorPotions')::int+1,'shopGold',(s->>'shopGold')::int-2,'witchGold',(s->>'witchGold')::int+2);
  lines:=array_append(lines,'The witch delivers a healing potion to the shop.');
 END IF;
 IF s->>'control'='villagers' AND (s->>'mage')::int>0 AND n%6=0 AND (s->>'wizardReagents')::int>=2 AND (s->>'mana')::int>=1 AND (s->>'greaterPotions')::int<3 AND (s->>'shopGold')::int>=8 THEN
  s:=s||jsonb_build_object('wizardReagents',(s->>'wizardReagents')::int-2,'mana',(s->>'mana')::int-1,'greaterPotions',(s->>'greaterPotions')::int+1,'shopGold',(s->>'shopGold')::int-8,'wizardGold',(s->>'wizardGold')::int+8);
  lines:=array_append(lines,'The wizard delivers a rare full-healing potion to the shop.');
 END IF;
 IF (s->>'mage')::int>0 AND (s->>'dragonHunger')::int<=4 AND n%6=0 AND a>=4 AND (s->>'wizardReagents')::int<12 THEN
  s:=s||jsonb_build_object('wizardReagents',(s->>'wizardReagents')::int+1);
  lines:=array_append(lines,'The wizard returns from the mountain with an unusual magical material. Nobody knows how he got it.');
 END IF;
 IF s->>'control'='villagers' AND n%4=0 AND (s->>'ore')::int>=4 AND (s->>'shopGold')::int>=5 THEN
  IF (s->>'shopWeapons')::int<6 THEN target:=1; ELSIF (s->>'shopArmor')::int<6 THEN target:=2; ELSE target:=0; END IF;
  IF target>0 THEN
   s:=s||jsonb_build_object('ore',(s->>'ore')::int-3,'shopGold',(s->>'shopGold')::int-5,'smithGold',(s->>'smithGold')::int+5,CASE WHEN target=1 THEN 'shopWeapons' ELSE 'shopArmor' END,(s->>CASE WHEN target=1 THEN 'shopWeapons' ELSE 'shopArmor' END)::int+1);
   lines:=array_append(lines,'Torren delivers newly forged equipment to the shop.');
  END IF;
 END IF;
 IF s->>'control'='villagers' AND n%4=0 AND (s->>'food')::int>(s->>'population')::int*3+2 AND (s->>'shopFood')::int<12 AND (s->>'shopGold')::int>=2 THEN
  s:=s||jsonb_build_object('food',(s->>'food')::int-2,'shopFood',(s->>'shopFood')::int+2,'shopGold',(s->>'shopGold')::int-2,'gold',(s->>'gold')::int+2);
 END IF;
 -- Battle salvage is produced by conflict; the apprentice sometimes ignores Torren's instructions.
 IF s->>'relations'='war' AND n%3=0 THEN s:=s||jsonb_build_object('salvage',least(12,(s->>'salvage')::int+1)); END IF;
 IF (s->>'apprenticeMissing')::int=0 AND (s->>'ore')::int<10 AND (s->>'salvage')::int>0 AND (s->>'goblinFighters')::int>=4 AND d=6 AND c>=5 AND s->>'control'='villagers' THEN
  s:=s||jsonb_build_object('apprenticeMissing',1);lines:=array_append(lines,'Torren’s apprentice has not returned from searching the old battlefield near Ironhill Mine.');
 ELSIF (s->>'apprenticeMissing')::int=1 AND (s->>'goblinFighters')::int=0 AND s->>'mineControl'='villagers' THEN
  s:=s||jsonb_build_object('apprenticeMissing',0);lines:=array_append(lines,'With the patrols gone, Torren’s apprentice returns home safely.');
 ELSIF (s->>'apprenticeMissing')::int=0 AND s->>'mineControl'='villagers' AND s->>'relations'<>'war' AND (s->>'salvage')::int>0 AND (s->>'ore')::int<10 AND n%4=0 THEN
  s:=s||jsonb_build_object('salvage',(s->>'salvage')::int-1,'ore',(s->>'ore')::int+1);
 END IF;
 -- Outside sales replenish the shop's own purse, distinct from the village treasury.
 IF n%6=0 AND s->>'control'='villagers' AND s->>'relations'<>'war' AND (s->>'roadRaiders')::int<4 AND (s->>'roadDamage')::int<4 AND (s->>'minorPotions')::int>=3 THEN
  s:=s||jsonb_build_object('minorPotions',(s->>'minorPotions')::int-1,'shopGold',(s->>'shopGold')::int+4);
 END IF;
 RETURN jsonb_build_object('state',s,'summary',coalesce(array_to_string(lines,' '),''));
END $$;

CREATE OR REPLACE FUNCTION world.geography_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.geography(input); r jsonb; h int:=((n+7)%24)::int; damage int; blight int; front text; lines text[]:=ARRAY[]::text[]; old_kind text; old_summary text; initial_threat int; first_event text; second_event text; market text:=''; units_to_sell int; price int; stock text;
BEGIN
 damage:=(s->>'roadDamage')::int;blight:=(s->>'farmBlight')::int;front:=s->>'goblinFront';
 -- Independent weather, migration and faction movement. Effects are real stock/access constraints.
 IF h=7 AND s->>'weather'='storm' AND c>=4 THEN damage:=least(8,damage+2);s:=s||jsonb_build_object('defense',greatest(0,(s->>'defense')::int-2));lines:=array_append(lines,'A storm damages the East Road and village fortifications.'); END IF;
 IF h=8 AND s->>'weather'='dry' AND d>=4 THEN blight:=least(8,blight+2);lines:=array_append(lines,'Dry conditions spread blight through the fields.'); END IF;
 IF h=12 AND damage>0 AND (s->>'roadRaiders')::int<4 AND s->>'relations'<>'war' AND s->>'control'='villagers' AND (s->>'craftsmen')::int>0 AND (s->>'wood')::int>=2 THEN damage:=greatest(0,damage-2);s:=s||jsonb_build_object('wood',(s->>'wood')::int-2);lines:=array_append(lines,'Workers spend timber repairing the road.'); END IF;
 IF h=13 AND blight>0 AND s->>'weather'<>'dry' AND s->>'farmControl'='villagers' AND (s->>'workers')::int>0 THEN blight:=greatest(0,blight-1);lines:=array_append(lines,'Farmers contain some crop blight.'); END IF;
 IF h%4=0 THEN
  front:=CASE WHEN s->>'relations'='war' THEN CASE b WHEN 1 THEN 'farm' WHEN 2 THEN 'mine' WHEN 3 THEN 'woods' WHEN 4 THEN 'road' ELSE 'village' END WHEN s->>'relations'='uneasy' THEN CASE b WHEN 1 THEN 'woods' WHEN 2 THEN 'farm' WHEN 3 THEN 'road' ELSE 'camp' END ELSE 'camp' END;
  IF front<>s->>'goblinFront' AND (s->>'goblinFighters')::int>0 THEN lines:=array_append(lines,format('Goblin fighters reposition toward %s.',front)); END IF;
 END IF;
 IF front<>s->>'goblinFront' THEN s:=s-'goblinFrontCount'; END IF;
 s:=s||jsonb_build_object('roadDamage',damage,'farmBlight',blight,'goblinFront',front);
 r:=world.adventure_tick(s,n,a,b,c,d);
 IF (r->'state'->>'goblinFighters') IS DISTINCT FROM (s->>'goblinFighters') THEN s:=(r->'state')-'goblinFrontCount'; ELSE s:=r->'state'; END IF;

 old_kind:=r->>'kind';old_summary:=r->>'summary';
 -- Closing an actual rift buys three world ticks of safety from new surges.
 IF coalesce((s->>'riftQuietUntil')::bigint,0)>n AND (input->>'riftPressure')::int=0 THEN
  s:=s||jsonb_build_object('riftPressure',0);old_summary:=replace(old_summary,'Magic stirs beneath Ashen Hollow.','');
 END IF;
 initial_threat:=(s->>'goblinFighters')::int+(s->>'forestMonsters')::int+(s->>'roadRaiders')::int+(s->>'riftPressure')::int+CASE WHEN (s->>'dragonHunger')::int>=5 THEN 1 ELSE 0 END;
 s:=s||jsonb_build_object('simTick',n);
 r:=world.volatility_tick(s,b,c,d);s:=r->'state';first_event:=r->>'summary';
 -- A quiet valley gets two independent incidents; low pressure may get a second.
 IF initial_threat=0 OR (initial_threat<9 AND d>=4 AND first_event<>'') THEN
  r:=world.volatility_tick(s,1+((b+2)%6),a,6);s:=r->'state';second_event:=r->>'summary';
 END IF;
 s:=s-'simTick';
 -- Outside merchants buy real surplus stocks when the road is open and the treasury needs income.
 IF (s->>'gold')::int<40 AND s->>'control'='villagers' AND s->>'relations'<>'war' AND (s->>'roadDamage')::int<4 AND (s->>'roadRaiders')::int<6 AND (s->>'merchants')::int>0 THEN
  IF (s->>'ore')::int>12 THEN stock:='ore';units_to_sell:=least(4,(s->>'ore')::int-12);price:=3;
  ELSIF (s->>'wood')::int>30 THEN stock:='wood';units_to_sell:=least(6,(s->>'wood')::int-30);price:=2;
  ELSIF (s->>'food')::int>(s->>'population')::int*3 THEN stock:='food';units_to_sell:=least(10,(s->>'food')::int-(s->>'population')::int*3);price:=1;
  END IF;
  IF coalesce(units_to_sell,0)>0 THEN
   s:=s||jsonb_build_object(stock,(s->>stock)::int-units_to_sell,'gold',(s->>'gold')::int+units_to_sell*price);
   market:=format('Passing kingdom merchants buy %s %s for %s gold.',units_to_sell,stock,units_to_sell*price);
   s:=s||jsonb_build_object('lastTrade',market);
  END IF;
 END IF;
 r:=world.character_tick(s,n,a,b,c,d);s:=r->'state';
 IF r->>'summary'<>'' THEN lines:=array_append(lines,r->>'summary'); END IF;
 RETURN jsonb_build_object('state',world.geography(world.adventure_locations(s)),'kind',CASE WHEN coalesce(first_event,'')<>'' OR coalesce(second_event,'')<>'' THEN 'threat' ELSE old_kind END,'summary',concat_ws(' ',old_summary,nullif(array_to_string(lines,' '),''),nullif(first_event,''),nullif(second_event,''),nullif(market,'')));
END $$;


UPDATE world.realms SET state=world.character_state(state) WHERE id='briarwatch';

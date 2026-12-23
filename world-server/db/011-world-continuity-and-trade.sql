-- Additional world-wide events, driven only by the existing independent clock/dice.
-- Low threat pressure guarantees an incident at the next tick, not on a player request.
CREATE OR REPLACE FUNCTION world.volatility_tick(input jsonb,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=input; gf int:=(s->>'goblinFighters')::int; m int:=(s->>'forestMonsters')::int;
 r int:=(s->>'roadRaiders')::int; p int:=(s->>'riftPressure')::int; h int:=(s->>'dragonHunger')::int;
 threat int; choice int; amount int; msg text:=''; food int; gold int;
BEGIN
 threat:=gf+m+r+p+CASE WHEN h>=5 THEN h-4 ELSE 0 END;
 -- Every quiet tick creates a new external problem; otherwise roll for incidents.
 IF threat>0 AND (threat>=22 AND d<6 OR threat>=10 AND threat<22 AND d<4 OR threat<10 AND d<2) THEN
  RETURN jsonb_build_object('state',s,'summary',msg);
 END IF;
 choice:=b;
 -- Redirect a saturated category, rather than creating unlimited enemies/resources.
 IF choice=1 AND gf>=24 THEN choice:=2; END IF;
 IF choice=2 AND m>=20 THEN choice:=3; END IF;
 IF choice=3 AND r>=14 THEN choice:=4; END IF;
 IF choice=4 AND (p>=10 OR coalesce((s->>'riftQuietUntil')::bigint,0)>coalesce((s->>'simTick')::bigint,0)) THEN choice:=5; END IF;
 IF choice=5 AND (h>=10 OR (s->>'food')::int<8) THEN choice:=6; END IF;
 IF choice=1 THEN
  amount:=least(30-gf,2+c/2);
  IF amount>0 THEN
   s:=s||jsonb_build_object('goblinFighters',gf+amount,'goblins',(s->>'goblins')::int+amount,'tension',least(100,(s->>'tension')::int+5));
   IF gf=0 THEN
    s:=s||jsonb_build_object('goblinFront','road','goblinFrontCount',amount);
    msg:=format('%s goblin raiders arrive from beyond the valley and gather on the East Road.',amount);
   ELSE
    s:=s||jsonb_build_object('goblinFrontCount',CASE WHEN s->>'goblinFront'='camp' THEN 0 ELSE coalesce((s->>'goblinFrontCount')::int,ceil(gf/2.0)::int) END);
    msg:=format('%s goblin raiders arrive from beyond the valley and join the camp.',amount);
   END IF;
  END IF;
 ELSIF choice=2 THEN
  amount:=least(24-m,2+c/2);s:=s||jsonb_build_object('forestMonsters',m+amount);
  IF amount>0 THEN msg:=format('A new pack of %s creatures migrates into Moonbarrow Woods.',amount); END IF;
 ELSIF choice=3 THEN
  amount:=least(16-r,2+c/2);s:=s||jsonb_build_object('roadRaiders',r+amount);
  IF amount>0 THEN msg:=format('%s outside raiders arrive on East Road and threaten trade.',amount); END IF;
  IF r+amount>=4 AND c>=4 AND (s->>'missingTravelers')::int<6 THEN
   s:=s||jsonb_build_object('missingTravelers',(s->>'missingTravelers')::int+1);
   msg:=concat_ws(' ',msg,'They seize a traveler.');
  END IF;
 ELSIF choice=4 THEN
  amount:=least(12-p,2+c/2);s:=s||jsonb_build_object('riftPressure',p+amount);
  IF amount>0 THEN msg:='A fresh magical surge opens cracks at Ashen Hollow.'; END IF;
 ELSIF choice=5 THEN
  s:=s||jsonb_build_object('dragonHunger',least(12,greatest(5,h+2+c/2)));
  msg:='The dragon returns from an unsuccessful hunt, hungry and restless.';
 ELSE
  -- Storm damage, followed by opportunistic raiders; a real threat exists to guard the crew against.
  amount:=least(16-r,2+c/2);
  s:=s||jsonb_build_object('roadDamage',least(8,(s->>'roadDamage')::int+1+c/2),'roadRaiders',r+amount,'defense',greatest(0,(s->>'defense')::int-1));
  msg:='A violent storm damages East Road and the barricades. Raiders exploit the disruption.';
 END IF;
 -- Resource losses are linked to actual hostile groups instead of arbitrary resets.
 IF c>=5 AND (s->>'roadRaiders')::int>=4 THEN
  gold:=least(3,(s->>'gold')::int);
  s:=s||jsonb_build_object('gold',(s->>'gold')::int-gold,'raiderLoot',(s->>'raiderLoot')::int+gold);
  IF gold>0 THEN msg:=concat_ws(' ',msg,format('Raiders seize %s gold from passing merchants.',gold)); END IF;
 END IF;
 IF c>=5 AND (s->>'goblinFighters')::int>=4 AND s->>'goblinFront'='farm' THEN
  food:=least(6,(s->>'food')::int,greatest(0,250-(s->>'goblinFood')::int));
  s:=s||jsonb_build_object('food',(s->>'food')::int-food,'goblinFood',(s->>'goblinFood')::int+food);
  IF food>0 THEN msg:=concat_ws(' ',msg,format('Goblin raiders steal %s food from the farm.',food)); END IF;
 END IF;
 RETURN jsonb_build_object('state',world.adventure_locations(s),'summary',msg);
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
 RETURN jsonb_build_object('state',world.geography(world.adventure_locations(s)),'kind',CASE WHEN coalesce(first_event,'')<>'' OR coalesce(second_event,'')<>'' THEN 'threat' ELSE old_kind END,'summary',concat_ws(' ',old_summary,nullif(array_to_string(lines,' '),''),nullif(first_event,''),nullif(second_event,''),nullif(market,'')));
END $$;


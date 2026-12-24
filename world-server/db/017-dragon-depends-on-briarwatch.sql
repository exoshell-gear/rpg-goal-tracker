-- The dragon does not hunt for herself: the village feeds her, and that bargain is canon.
-- Creatures now threaten that bargain, and problems outpace the village unless heroes step in.
CREATE OR REPLACE FUNCTION world.dragon_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.dragon_state(input); hunger int; favor int; food int; cargo int; guards int; stage text; due bigint; workers int; warriors int; gf int; monsters int; goblin_food int; injury int; morale int; defense int; captured int; delivered int; attacks int; blight int; captor text; lines text[]:=ARRAY[]::text[]; stolen int; hazard int; raid int;
BEGIN
 hunger:=least(12,(s->>'dragonHunger')::int+CASE WHEN n%2=0 THEN 1 ELSE 0 END);favor:=(s->>'dragonFavor')::int;food:=(s->>'food')::int;
 stage:=s->>'dragonConvoyStage';cargo:=(s->>'dragonConvoyFood')::int;guards:=(s->>'dragonConvoyGuards')::int;due:=(s->>'dragonConvoyDue')::bigint;
 workers:=(s->>'workers')::int;warriors:=(s->>'warriors')::int;gf:=(s->>'goblinFighters')::int;monsters:=(s->>'forestMonsters')::int;goblin_food:=(s->>'goblinFood')::int;injury:=(s->>'injured')::int;
 morale:=(s->>'morale')::int;defense:=(s->>'defense')::int;captured:=(s->>'dragonCouriersMissing')::int;delivered:=(s->>'dragonDeliveries')::int;attacks:=(s->>'dragonAttacks')::int;captor:=s->>'dragonConvoyCaptor';
 IF stage='outbound' AND n>=due THEN
   -- Goblins seek real food; creatures may also disrupt the woodland route. Escorts oppose the attack.
   hazard:=CASE WHEN gf>0 AND (s->>'goblinFront'='woods' OR (goblin_food<greatest(1,(s->>'goblins')::int)*2 AND b>=4)) THEN least(6,gf) ELSE 0 END;
   IF (hazard>0 AND b+hazard>a+guards+2) OR (monsters>0 AND c+least(4,monsters)>a+guards+4) THEN
     IF hazard>0 THEN stolen:=least(cargo,250-goblin_food);goblin_food:=goblin_food+stolen;captor:='goblins';stage:='captured';
     ELSE captor:='creatures';stage:='stranded'; END IF;
     cargo:=0;captured:=least(workers,2);guards:=0;due:=n+2;morale:=greatest(0,morale-2);
     lines:=array_append(lines,CASE WHEN captor='goblins' THEN 'Goblin raiders intercept the dragon’s food delivery and capture the couriers.' ELSE 'Creatures scatter the dragon’s delivery party in Moonbarrow Woods.' END);
   ELSE
     hunger:=0;favor:=least(10,favor+1);delivered:=delivered+1;cargo:=0;guards:=0;captured:=0;stage:='idle';captor:='';due:=0;
     lines:=array_append(lines,'The delivery party reaches Dragon’s Peak. The dragon eats her fill and the couriers return.');
   END IF;
 ELSIF stage IN ('captured','stranded') AND n>=due THEN
   IF (captor='goblins' AND (gf=0 OR a+greatest(0,warriors-world.expedition_guards(s,n))/3>b+least(5,gf))) OR (captor='creatures' AND (monsters=0 OR a+warriors/3>c+least(5,monsters))) THEN
     captured:=0;stage:='idle';captor:='';due:=0;lines:=array_append(lines,'A village search party brings the missing couriers home.');
   ELSE due:=n+2; END IF;
 END IF;
 blight:=coalesce((s->>'farmBlight')::int,0);
 -- Food leaves the stores on departure. Mara sends her share even in lean times: a fed dragon is cheaper than an attack.
 IF stage='idle' AND hunger>=4 AND workers>=2 AND s->>'control'='villagers' AND food>=24 AND s->>'woodsControl'<>'goblins' THEN
   cargo:=8;food:=food-cargo;guards:=least(2,greatest(0,warriors-world.expedition_guards(s,n)-2));stage:='outbound';due:=n+2;captor:='';
   lines:=array_append(lines,'The village’s dragon couriers leave for the mountain with food.');
 END IF;
 -- Starvation overrides goodwill: threats escalate, then real attacks damage the village.
 IF hunger>=8 AND (stage<>'outbound' OR hunger>=12) THEN
   IF hunger>=10 THEN favor:=greatest(-10,favor-1); END IF;
   IF n>=coalesce((s->>'dragonRestUntil')::bigint,0) AND (hunger=12 OR (hunger>=10 AND d>=5)) THEN
     raid:=least(food,CASE WHEN hunger=12 THEN 18 ELSE 10 END);food:=food-raid;defense:=greatest(0,defense-CASE WHEN coalesce((s->>'ward')::int,0)>0 THEN 1 WHEN hunger=12 THEN 4 ELSE 2 END);
     morale:=greatest(0,morale-5);attacks:=attacks+1;favor:=greatest(-10,favor-2);hunger:=greatest(0,hunger-4-raid/6);
     s:=s||jsonb_build_object('dragonTarget','village','dragonRestUntil',n+8,'farmBlight',least(8,blight+1));
     lines:=array_append(lines,CASE WHEN raid>0 THEN 'The starving dragon descends on Briarwatch, damages its defenses and takes food.' ELSE 'The starving dragon descends on Briarwatch, tears open an empty barn, and carries off the last of the livestock.' END);
   ELSIF n%4=0 THEN lines:=array_append(lines,'The hungry dragon circles above the village; the missed food delivery is becoming dangerous.'); END IF;
 ELSIF hunger<=4 THEN s:=s||jsonb_build_object('dragonTarget','none'); END IF;
 s:=s||jsonb_build_object('dragonHunger',hunger,'dragonFavor',favor,'food',food,'goblinFood',goblin_food,'forestMonsters',monsters,'defense',defense,'morale',morale,'dragonConvoyStage',stage,'dragonConvoyFood',cargo,'dragonConvoyGuards',guards,'dragonConvoyDue',due,'dragonCouriersMissing',captured,'dragonConvoyCaptor',captor,'dragonDeliveries',delivered,'dragonAttacks',attacks);
 RETURN jsonb_build_object('state',s,'summary',coalesce(array_to_string(lines,' '),''));
END $$;

CREATE OR REPLACE FUNCTION world.volatility_tick(input jsonb,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=input; gf int:=(s->>'goblinFighters')::int; m int:=(s->>'forestMonsters')::int;
 r int:=(s->>'roadRaiders')::int; p int:=(s->>'riftPressure')::int; h int:=(s->>'dragonHunger')::int;
 threat int; choice int; amount int; msg text:=''; food int; gold int;
BEGIN
 threat:=gf+m+r+p+CASE WHEN h>=5 THEN h-4 ELSE 0 END;
 -- Every quiet tick creates a new external problem; otherwise roll for incidents.
 IF threat>0 AND (threat>=34 OR threat>=12 AND d<6 OR threat<12 AND d<5) THEN
  RETURN jsonb_build_object('state',s,'summary',msg);
 END IF;
 choice:=b;
 -- Redirect a saturated category, rather than creating unlimited enemies/resources.
 IF choice=1 AND gf>=24 THEN choice:=2; END IF;
 IF choice=2 AND m>=12 THEN choice:=3; END IF;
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
  -- Hunger and meals are handled only by the persistent dragon delivery loop.
  msg:='';
 ELSE
  -- Storm damage, followed by opportunistic raiders; a real threat exists to guard the crew against.
  amount:=least(16-r,2+c/2);
  s:=s||jsonb_build_object('roadDamage',least(8,(s->>'roadDamage')::int+1+c/2),'roadRaiders',r+least(2,amount),'defense',greatest(0,(s->>'defense')::int-1));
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

-- Manual time travel for development: moves the clock forward, then plays every hour through the normal rules.
CREATE OR REPLACE FUNCTION world.skip(p_id text,p_hours int) RETURNS jsonb LANGUAGE plpgsql AS $$
BEGIN
 PERFORM world.advance(p_id);
 UPDATE world.realms SET state=state||jsonb_build_object('clockAnchorAt',coalesce(state->>'clockAnchorAt',started_at::text),'clockAnchorTick',coalesce((state->>'clockAnchorTick')::bigint,0)+greatest(1,least(168,p_hours))) WHERE id=p_id;
 RETURN world.advance(p_id);
END $$;

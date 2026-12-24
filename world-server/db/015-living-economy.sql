-- A world that can stand on its own: a village that can feed itself, people who react to trouble,
-- ground that is only held by whoever stands on it, and a way back from every disaster.
-- Rules only. No clock, history, character or stock is reset here.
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
   IF (hazard>0 AND b+hazard>a+guards+2) OR (monsters>0 AND c+least(5,monsters)>a+guards+3) THEN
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
 -- She is an animal with her own appetite: when nobody feeds her she hunts what is really in the woods.
 IF stage<>'outbound' AND hunger>=6 AND monsters>0 AND c=6 THEN
   monsters:=greatest(0,monsters-2);hunger:=greatest(0,hunger-5);
   lines:=array_append(lines,'The dragon hunts creatures in Moonbarrow Woods and flies home with a full belly.');
 END IF;
 -- Food leaves the stores on departure. Mara sends her share even in lean times: a fed dragon is cheaper than an attack.
 IF stage='idle' AND hunger>=4 AND workers>=2 AND s->>'control'='villagers' AND food>=24 AND s->>'woodsControl'<>'goblins' THEN
   cargo:=8;food:=food-cargo;guards:=least(2,greatest(0,warriors-world.expedition_guards(s,n)-2));stage:='outbound';due:=n+2;captor:='';
   lines:=array_append(lines,'The village’s dragon couriers leave for the mountain with food.');
 END IF;
 -- Starvation overrides goodwill: threats escalate, then real attacks damage the village.
 IF hunger>=8 AND (stage<>'outbound' OR hunger>=12) THEN
   IF hunger>=10 THEN favor:=greatest(-10,favor-1); END IF;
   IF n>=coalesce((s->>'dragonRestUntil')::bigint,0) AND (hunger=12 OR (hunger>=10 AND d>=5)) AND food<8 AND goblin_food>=8 THEN
     -- Empty barns are no use to her. She goes where food really is.
     raid:=least(goblin_food,18);goblin_food:=goblin_food-raid;hunger:=greatest(0,hunger-6);s:=s||jsonb_build_object('dragonRestUntil',n+8);
     lines:=array_append(lines,'Finding nothing worth taking in Briarwatch, the starving dragon tears into the goblin stores.');
   ELSIF n>=coalesce((s->>'dragonRestUntil')::bigint,0) AND (hunger=12 OR (hunger>=10 AND d>=5)) THEN
     raid:=least(food,CASE WHEN hunger=12 THEN 18 ELSE 10 END);food:=food-raid;defense:=greatest(0,defense-CASE WHEN coalesce((s->>'ward')::int,0)>0 THEN 1 WHEN hunger=12 THEN 4 ELSE 2 END);
     morale:=greatest(0,morale-5);attacks:=attacks+1;favor:=greatest(-10,favor-2);hunger:=greatest(0,hunger-4-raid/6);
     s:=s||jsonb_build_object('dragonTarget','village','dragonRestUntil',n+8,'farmBlight',least(8,blight+1));
     lines:=array_append(lines,CASE WHEN raid>0 THEN 'The starving dragon descends on Briarwatch, damages its defenses and takes food.' ELSE 'The starving dragon descends on Briarwatch, tears open an empty barn, and carries off the last of the livestock.' END);
   ELSIF n%4=0 THEN lines:=array_append(lines,'The hungry dragon circles above the village; the missed food delivery is becoming dangerous.'); END IF;
 ELSIF hunger<=4 THEN s:=s||jsonb_build_object('dragonTarget','none'); END IF;
 s:=s||jsonb_build_object('dragonHunger',hunger,'dragonFavor',favor,'food',food,'goblinFood',goblin_food,'forestMonsters',monsters,'defense',defense,'morale',morale,'dragonConvoyStage',stage,'dragonConvoyFood',cargo,'dragonConvoyGuards',guards,'dragonConvoyDue',due,'dragonCouriersMissing',captured,'dragonConvoyCaptor',captor,'dragonDeliveries',delivered,'dragonAttacks',attacks);
 RETURN jsonb_build_object('state',s,'summary',coalesce(array_to_string(lines,' '),''));
END $$;

CREATE OR REPLACE FUNCTION world.system_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.upgrade_state(input); lines text[]:=ARRAY[]::text[]; kind text:='routine'; hour int:=((n+7)%24)::int; day int:=1+floor((n+7)/24.0)::int;
 pop int; w int; f int; craft int; tr int; l int; m int; oth int; injured int; training int;
 food int; wood int; ore int; gear int; gold int; mana int; defense int; morale int;
 gf int; gw int; gc int; gi int; gfood int; gwood int; gore int; ggear int; ggold int; gpop int;
 tension int; ready int; relations text; control text; phase text; outcome text; weather text; standing int; aid int;
 hunger int; favor int; hoard int; target text; ward int; production jsonb; trade text; pf int; pw int; po int; pm int;
 available_guard int; assigned_workers int; raid_target text; raid_food int; raid_wood int; raid_ore int; raid_gold int; foodworkers int; woodworkers int; oreworkers int; amount int; hit int; va int; ga int; road_open boolean; farm_open boolean; woods_open boolean; mine_open boolean; farm_control text; mine_control text; woods_control text; held int; eaten int; labour int; front_here int;
BEGIN
 w:=(s->>'workers')::int; f:=(s->>'warriors')::int; craft:=(s->>'craftsmen')::int; tr:=(s->>'merchants')::int; l:=(s->>'leader')::int; m:=(s->>'mage')::int; oth:=(s->>'other')::int; injured:=(s->>'injured')::int; training:=(s->>'training')::int;
 pop:=w+f+craft+tr+l+m+oth+injured+training;
 food:=(s->>'food')::int; wood:=(s->>'wood')::int; ore:=(s->>'ore')::int; gear:=(s->>'equipment')::int; gold:=(s->>'gold')::int; mana:=(s->>'mana')::int; defense:=(s->>'defense')::int; morale:=(s->>'morale')::int;
 gf:=(s->>'goblinFighters')::int; gw:=(s->>'goblinWorkers')::int; gc:=(s->>'goblinCraftsmen')::int; gi:=(s->>'goblinInjured')::int; gpop:=gf+gw+gc+gi;
 gfood:=(s->>'goblinFood')::int; gwood:=(s->>'goblinWood')::int; gore:=(s->>'goblinOre')::int; ggear:=(s->>'goblinGear')::int; ggold:=(s->>'goblinGold')::int;
 tension:=(s->>'tension')::int; ready:=(s->>'readiness')::int; relations:=s->>'relations'; control:=s->>'control'; phase:=s->>'phase'; outcome:=s->>'outcome'; weather:=s->>'weather'; standing:=(s->>'kingdomStanding')::int; aid:=(s->>'kingdomAidDue')::int;
 hunger:=(s->>'dragonHunger')::int; favor:=(s->>'dragonFavor')::int; hoard:=(s->>'dragonHoard')::int; target:=s->>'dragonTarget'; ward:=greatest(0,(s->>'ward')::int-1); production:=s->'lastProduction'; trade:=s->>'lastTrade';
 farm_control:=coalesce(s->>'farmControl','villagers'); mine_control:=coalesce(s->>'mineControl','villagers'); woods_control:=coalesce(s->>'woodsControl','shared');
 -- Historical peace is over; no treaty or freely supplied resources going forward.
 IF relations IN ('peace','truce') THEN relations:='uneasy'; phase:='preparing'; tension:=greatest(40,tension); ready:=0; IF outcome='peaceful_treaty' THEN outcome:=NULL; END IF; END IF;
 road_open:=relations<>'war' AND control='villagers' AND coalesce((s->>'roadRaiders')::int,0)<6 AND coalesce((s->>'roadDamage')::int,0)<4; farm_open:=farm_control='villagers'; woods_open:=woods_control<>'goblins' AND coalesce((s->>'forestMonsters')::int,0)<8; mine_open:=mine_control='villagers';
 -- Assigned expedition guards and delivery couriers remain part of the population but are unavailable for local duties.
 available_guard:=greatest(0,f-world.expedition_guards(s,n)-coalesce((s->>'dragonConvoyGuards')::int,0));
 assigned_workers:=CASE WHEN coalesce(s->>'dragonConvoyStage','idle')<>'idle' THEN least(w,2) ELSE 0 END;
 -- Daily economy: assign aggregate workers dynamically in response to real shortages.
 IF hour=6 THEN
  kind:='economy'; weather:=CASE WHEN c=1 THEN 'storm' WHEN c=2 THEN 'dry' ELSE 'clear' END;
  foodworkers:=least(greatest(0,w-assigned_workers),CASE WHEN food<pop THEN w WHEN food<pop*3 THEN ceil(w*0.8)::int ELSE ceil(w*0.6)::int END);
  woodworkers:=least(greatest(0,w-assigned_workers-foodworkers),CASE WHEN wood<ore THEN ceil((w-foodworkers)*0.75)::int ELSE ceil((w-foodworkers)*0.6)::int END);
  oreworkers:=greatest(0,w-assigned_workers-foodworkers-woodworkers);
  -- In a shortage, craftsmen and other residents leave their usual work and help with the harvest.
  labour:=foodworkers+CASE WHEN food<pop THEN (craft+oth)/3 ELSE 0 END;
  pf:=greatest(labour,CASE WHEN farm_open THEN labour*CASE weather WHEN 'storm' THEN 3 WHEN 'dry' THEN 4 ELSE 6 END ELSE labour*2 END-coalesce((s->>'farmBlight')::int,0)*3);
  pw:=CASE WHEN woods_open THEN woodworkers*3 ELSE woodworkers END;
  po:=CASE WHEN mine_open THEN oreworkers*2 ELSE 0 END; pm:=CASE WHEN woods_open AND d>=4 THEN least(3,woodworkers) ELSE 0 END;
  food:=least(600,food+pf); wood:=least(200,wood+pw); ore:=least(200,ore+po); mana:=least(100,mana+pm); production:=jsonb_build_object('food',pf,'wood',pw,'ore',po,'mana',pm);
  lines:=array_append(lines,format('Workers brought in %s food, %s wood, %s ore and %s mana crystals. Weather: %s.',pf,pw,po,pm,weather));
  -- Rationing begins before the stores run out.
  eaten:=CASE WHEN food<pop*3/2 THEN ceil(pop*2/3.0)::int ELSE pop END;
  IF food<eaten THEN morale:=greatest(0,morale-8); IF oth>0 AND d=1 THEN oth:=oth-1; pop:=pop-1; lines:=array_append(lines,'A resident leaves because of hunger.'); END IF; ELSIF eaten<pop THEN morale:=greatest(20,morale-2); lines:=array_append(lines,'Mara orders rationing so the stores will last.'); ELSE morale:=least(100,morale+CASE WHEN morale<50 THEN 4 ELSE 1 END); END IF;
  food:=greatest(0,food-eaten);
  -- Scavenging and hunting provide limited supplies; stolen resources cover the rest.
  amount:=least(250-gfood,gw*CASE WHEN weather='dry' THEN 1 ELSE 2 END);
  gfood:=gfood+amount; gwood:=least(100,gwood+ceil(gw/3.0)::int); gore:=least(100,gore+floor(gw/4.0)::int);
  IF gw>0 THEN lines:=array_append(lines,format('Goblin scavengers find %s food and salvage timber and ore.',amount)); END IF;
  IF farm_control='goblins' THEN amount:=least(food,12,250-gfood);food:=food-amount;gfood:=gfood+amount; END IF;
  IF mine_control='goblins' THEN amount:=least(ore,4,100-gore);ore:=ore-amount;gore:=gore+amount; END IF;
  -- Small outside bands can replenish a depleted tribe; no endless automatic recovery to safety.
  IF gf<5 AND gpop<18 AND d>=4 THEN gf:=gf+2; gpop:=gpop+2; lines:=array_append(lines,'Two goblin raiders from beyond the valley join the camp.'); END IF;
  IF gfood<gpop THEN tension:=least(100,tension+8);
   -- A camp that cannot feed itself loses people to the road.
   amount:=least(3,gi+gw); IF gfood<gpop/2 AND gpop>14 AND amount>0 THEN hit:=least(gi,amount); gi:=gi-hit; gw:=gw-(amount-hit); gpop:=gpop-amount; lines:=array_append(lines,'Hungry goblins abandon the camp and leave the valley.'); END IF; END IF;
  gfood:=greatest(0,gfood-gpop);
  amount:=least(craft,wood,ore,greatest(0,f+injured+training+6-gear)); IF amount>0 THEN wood:=wood-amount; ore:=ore-amount; gear:=gear+amount; lines:=array_append(lines,format('Craftsmen made %s equipment using wood and ore.',amount)); END IF;
  amount:=least(greatest(0,craft/2),wood/2,greatest(0,25-defense)); IF control='villagers' AND amount>0 THEN wood:=wood-amount*2; defense:=defense+amount; lines:=array_append(lines,format('Builders used timber to add %s defense.',amount)); END IF;
  amount:=least(gc,gwood,gore,greatest(0,gf+gi+2-ggear)); gwood:=gwood-amount; gore:=gore-amount; ggear:=ggear+amount;
  -- Training takes a world day. Recruitment transfers workers rather than creating soldiers.
  IF training>0 THEN f:=f+training; lines:=array_append(lines,format('%s trained warrior(s) join the guard.',training)); training:=0; END IF;
  -- Mara can count campfires. The guard grows when the goblin army does, and shrinks back in calmer times.
  IF control='villagers' AND f+injured+training<(CASE WHEN gf>=12 THEN 10 ELSE 8 END) AND gear>=f+injured+1 AND food>=pop AND oth+greatest(0,w-14)>2 THEN
   IF oth>2 THEN oth:=oth-1; ELSE w:=w-1; END IF; training:=training+1; lines:=array_append(lines,CASE WHEN gf>=12 THEN 'With goblin campfires multiplying, another villager takes up a spear.' ELSE 'A villager begins training for the guard.' END);
  ELSIF control='villagers' AND f>8 AND gf<8 AND relations<>'war' THEN f:=f-1; oth:=oth+1; END IF;
  -- An occupying army has nothing left to conquer. Loot in hand, its fighters start drifting home.
  IF control='goblins' AND gf>3 THEN amount:=least(3,gf-3); gf:=gf-amount; gpop:=gpop-amount; lines:=array_append(lines,'Some of the occupying goblins leave the valley with their loot.'); END IF;
  -- A tribe with full stores grows, and its young take up arms. Left alone it becomes an army.
  IF gfood>=gpop AND gpop<44 AND control='villagers' THEN gw:=gw+1; gpop:=gpop+1; IF d>=3 THEN gw:=gw+1; gpop:=gpop+1; END IF; END IF;
  IF gw>8 AND gf<26 THEN gw:=gw-1; gf:=gf+1; IF ggear>gf OR b>=4 THEN gw:=gw-1; gf:=gf+1; END IF; ggear:=ggear+1; END IF;
  IF injured>0 THEN amount:=least(CASE WHEN food>=pop THEN 2 ELSE 1 END,injured); injured:=injured-amount; f:=f+amount; lines:=array_append(lines,'A wounded warrior recovers with rest.'); END IF;
  IF gi>0 THEN amount:=least(gi,CASE WHEN gfood>=gpop THEN 2 ELSE 1 END); gi:=gi-amount; gf:=gf+amount; END IF;
  -- Volunteers patch the walls by hand when there is no timber for a proper job.
  IF control='villagers' AND defense<10 AND craft>0 THEN defense:=defense+1; END IF;
  -- Kingdom commerce: use treasury for imports; sell only existing surplus. Not individual wallets.
  trade:='Road closed or no trade';
  IF road_open AND tr>0 THEN
   gold:=gold+CASE WHEN gold<60 THEN 12 ELSE 0 END;
   IF food>pop*5 THEN amount:=least(20,food-pop*5); food:=food-amount; gold:=gold+amount; trade:=format('Exported %s food for %s gold.',amount,amount);
   ELSIF food<pop*2 AND gold>0 THEN amount:=least(24,gold/2); food:=food+amount; gold:=gold-2*amount; trade:=format('Imported %s food for %s gold.',amount,2*amount);
   ELSIF ore<6 AND gold>=6 THEN amount:=least(6,gold/3); ore:=ore+amount; gold:=gold-amount*3; trade:=format('Imported %s ore.',amount);
   ELSIF wood<6 AND gold>=4 THEN amount:=least(8,gold/2); wood:=wood+amount; gold:=gold-amount*2; trade:=format('Imported %s timber.',amount);
   ELSE trade:='Merchants found no urgent trade'; END IF;
   IF day%3=0 THEN IF gold>=4 THEN gold:=gold-4; standing:=least(100,standing+3); lines:=array_append(lines,'The village pays four gold in kingdom taxes.'); ELSE standing:=greatest(0,standing-5); lines:=array_append(lines,'Kingdom taxes go unpaid.'); END IF; END IF;
   IF food>pop*4 AND morale>=70 AND d=6 AND pop<75 THEN w:=w+1; pop:=pop+1; lines:=array_append(lines,'A migrant worker settles in Briarwatch.'); END IF;
  END IF;
  lines:=array_append(lines,trade||'.');
 END IF;
 -- Magic (every six hours). Crystal expenditure has actual consequences.
 IF hour%6=0 AND m>0 AND NOT world.expedition_has(s,n,'wizard') AND mana>0 AND injured>0 THEN amount:=least(2,injured,mana); mana:=mana-amount; injured:=injured-amount; f:=f+amount; kind:='magic'; lines:=array_append(lines,format('The mage expends %s crystals to heal %s injured warriors.',amount,amount));
 ELSIF hour%6=0 AND m>0 AND NOT world.expedition_has(s,n,'wizard') AND mana>=2 AND relations='war' AND ward=0 THEN mana:=mana-2; ward:=6; kind:='magic'; lines:=array_append(lines,'The mage spends two crystals on a six-hour protective ward.'); END IF;
 -- Goblins raid for supplies even outside full-scale war; hunger and village riches drive aggression.
 IF hour%4=0 AND gpop>0 AND control='villagers' AND (hour%8=0 OR gfood<gpop) THEN
  IF gfood<gpop*2 THEN tension:=least(100,tension+4+b); ELSE tension:=greatest(25,tension-1); END IF;
  IF relations='uneasy' THEN ready:=least(100,ready+b); IF gf>=14 THEN tension:=least(100,tension+4); END IF; END IF;
  IF gf>=2 AND (gfood<gpop*2 OR gwood<12 OR gore<8 OR gold>=80) AND b>=3 THEN
   raid_target:=CASE WHEN gfood<gpop*2 AND farm_control='villagers' THEN 'farm' WHEN gore<8 AND mine_control='villagers' THEN 'mine' WHEN gwood<12 THEN 'woods' ELSE 'road' END;
   va:=a+greatest(1,available_guard/3)+CASE WHEN raid_target='road' THEN 2 ELSE 0 END;
   ga:=b+greatest(1,gf/2)+least(gf,ggear)/3;
   kind:='goblin_raid'; s:=s||jsonb_build_object('goblinFront',raid_target);
   IF ga>va THEN
    raid_food:=CASE WHEN raid_target='farm' THEN least(food,12+b,250-gfood) ELSE least(food,3,250-gfood) END;
    raid_wood:=CASE WHEN raid_target='woods' THEN least(wood,5,100-gwood) ELSE least(wood,2,100-gwood) END;
    raid_ore:=CASE WHEN raid_target='mine' THEN least(ore,5,100-gore) ELSE least(ore,1,100-gore) END;
    raid_gold:=CASE WHEN raid_target='road' THEN least(gold,6) ELSE least(gold,2) END;
    food:=food-raid_food;gfood:=gfood+raid_food;wood:=wood-raid_wood;gwood:=gwood+raid_wood;ore:=ore-raid_ore;gore:=gore+raid_ore;gold:=gold-raid_gold;ggold:=ggold+raid_gold;
    morale:=greatest(0,morale-2);tension:=least(100,tension+3);
    lines:=array_append(lines,format('Goblin raiders strike the %s and steal %s food, %s wood, %s ore and %s gold.',raid_target,raid_food,raid_wood,raid_ore,raid_gold));
   ELSE
    IF b=6 AND gf>0 THEN gf:=gf-1;gi:=gi+1; END IF;
    morale:=least(100,morale+1);lines:=array_append(lines,format('The guard repels a goblin raid on the %s.',raid_target));
   END IF;
  END IF;
  IF relations='uneasy' AND tension>=70 AND ready>=40 AND gf>=6 THEN relations:='war'; phase:='siege'; kind:='siege_started'; lines:=array_append(lines,'Goblin raiders gather an army and besiege Briarwatch.'); END IF;
 END IF;
 -- Battles every four hours at most. Gear, numbers, morale and fortifications matter.
 IF relations='war' AND hour%4=2 THEN
  kind:='battle'; va:=a+available_guard+least(available_guard,gear)/2+defense/4+morale/25+CASE WHEN ward>0 THEN 2 ELSE 0 END+CASE WHEN hunger<=3 AND favor>0 THEN 2 WHEN hunger>=8 AND favor<0 THEN -2 ELSE 0 END; ga:=b+CASE WHEN s->>'goblinFront'='village' THEN ceil(gf/2.0)::int ELSE greatest(1,gf/3) END+least(gf,ggear)/2;
  IF va>=ga THEN
   hit:=least(gf,CASE WHEN va-ga>=6 THEN 2 ELSE 1 END); gf:=gf-hit; gi:=gi+greatest(0,hit-1); ggear:=greatest(0,ggear-1); defense:=greatest(0,defense-1); morale:=least(100,morale+2);
   IF d>=5 THEN 
    IF farm_control='goblins' THEN farm_control:='villagers'; lines:=array_append(lines,'The guard retakes Barleybrook Farm.');
    ELSIF mine_control='goblins' THEN mine_control:='villagers'; lines:=array_append(lines,'The guard retakes Ironhill Mine.');
    ELSIF woods_control='goblins' THEN woods_control:='shared'; lines:=array_append(lines,'The forest route reopens.'); END IF; END IF;
   lines:=array_append(lines,format('Defenders win the clash (%s versus %s). The invading force loses %s active fighters.',va,ga,hit));
  ELSE
   hit:=least(available_guard,CASE WHEN ga-va>=6 THEN 2 ELSE 1 END); f:=f-hit; injured:=injured+greatest(0,hit-CASE WHEN d=6 THEN 1 ELSE 0 END); gear:=greatest(0,gear-1); defense:=greatest(0,defense-3); morale:=greatest(0,morale-7);
   IF d>=5 THEN
    -- Ground is held by the fighters standing on it, so the tribe can only hold one outpost at a time.
    IF gf>=3 AND farm_control='villagers' AND mine_control='villagers' AND woods_control<>'goblins' THEN
     s:=s-'goblinFrontCount';
     IF b<=2 THEN mine_control:='goblins'; s:=s||'{"goblinFront":"mine"}'::jsonb; lines:=array_append(lines,'Goblins seize Ironhill Mine.');
     ELSIF b<=4 THEN farm_control:='goblins'; s:=s||'{"goblinFront":"farm"}'::jsonb; lines:=array_append(lines,'Goblins seize Barleybrook Farm.');
     ELSE woods_control:='goblins'; s:=s||'{"goblinFront":"woods"}'::jsonb; lines:=array_append(lines,'Goblins block access to the woods.'); END IF; END IF; END IF;
   lines:=array_append(lines,format('Goblins win the clash (%s versus %s). The village loses %s active fighters.',ga,va,hit));
  END IF;
  IF gf<=4 THEN relations:='uneasy'; phase:='preparing'; outcome:='defenders_victorious'; tension:=45; ready:=0; kind:='war_ended'; lines:=array_append(lines,'The goblin army withdraws. Briarwatch holds.');
  ELSIF ga>va AND gf>=4 AND (available_guard=0 OR (defense=0 AND morale<40)) THEN s:=(s-'goblinFrontCount')||jsonb_build_object('goblinFront','village','occupiedSince',n); relations:='occupation'; phase:='aftermath'; control:='goblins'; outcome:='goblins_victorious'; kind:='war_ended'; lines:=array_append(lines,'Briarwatch surrenders. Goblins take control.'); END IF;
 END IF;
 -- Kingdom support: only if standing and treasury support a request. Relief arrives after 24 ticks.
 IF relations='war' AND aid IS NULL AND standing>=50 AND gold>=8 AND defense<12 THEN gold:=gold-8; aid:=(n+24)::int; lines:=array_append(lines,'Mara dispatches a paid request for kingdom aid.'); END IF;
 -- Mara also begs for food when the barns run low. The kingdom answers a hungry village more slowly, but it answers.
 IF aid IS NULL AND food<pop/2 AND n>=coalesce((s->>'reliefAskedAt')::bigint,-999)+72 THEN aid:=(n+18)::int; s:=s||jsonb_build_object('reliefAskedAt',n); lines:=array_append(lines,CASE WHEN control='goblins' THEN 'A rider slips out of occupied Briarwatch to beg the kingdom for help.' ELSE 'Mara sends a rider to beg the kingdom for food.' END); END IF;
 IF aid IS NOT NULL AND n>=aid THEN
   IF control='villagers' AND relations<>'war' AND coalesce((s->>'roadRaiders')::int,0)<6 AND coalesce((s->>'roadDamage')::int,0)<4 THEN gear:=gear+4; food:=least(600,food+72); aid:=null; lines:=array_append(lines,'Kingdom relief arrives on the open road.');
   ELSIF control='goblins' THEN aid:=null; f:=f+4; available_guard:=available_guard+4; food:=least(600,food+24); lines:=array_append(lines,'Four kingdom soldiers slip into occupied Briarwatch with food and join its hidden guard.');
   ELSIF d>=5 THEN gear:=gear+3; food:=least(600,food+40); aid:=null; lines:=array_append(lines,'A relief party slips past the blocked road with supplies.');
   ELSE aid:=(n+6)::int; lines:=array_append(lines,'The relief convoy waits outside the blocked road.'); END IF;
 END IF;
 -- Occupation extracts resources by force; villagers can retake control militarily.
 IF control='goblins' AND hour%6=0 THEN amount:=least(3,food,250-gfood); food:=food-amount; gfood:=gfood+amount; morale:=greatest(0,morale-1); lines:=array_append(lines,format('Occupying goblins collect %s food in tribute.',amount));
  -- The longer it lasts, the more residents quietly join the guard's uprising.
  IF available_guard>0 AND a+available_guard+least(30,((n-coalesce((s->>'occupiedSince')::bigint,n-48))/5)::int)>b+gf+3 THEN control:='villagers'; relations:='uneasy'; phase:='preparing'; tension:=50; ready:=0; farm_control:='villagers';mine_control:='villagers';woods_control:='shared';morale:=greatest(45,morale);hit:=least(gf,ceil(gf/2.0)::int);gf:=gf-hit;gi:=gi+least(3,hit);s:=(s-'goblinFrontCount')||'{"goblinFront":"camp"}'::jsonb;kind:='liberation';lines:=array_append(lines,'The village guard drives out the occupying goblins and retakes Briarwatch.'); END IF;
 END IF;
 -- Control is presence. With nobody left to hold it, a place is simply free again.
 front_here:=CASE WHEN gf=0 THEN 0 ELSE coalesce((s->>'goblinFrontCount')::int,ceil(gf/2.0)::int) END;
 IF control='goblins' AND (gf<2 OR (s->>'goblinFront'='village' AND front_here=0)) THEN
  control:='villagers'; morale:=greatest(45,morale); kind:='liberation'; lines:=array_append(lines,'The last occupying goblins are gone. Briarwatch is free.'); END IF;
 IF (farm_control='goblins' AND (gf=0 OR s->>'goblinFront'<>'farm' OR front_here=0)) THEN farm_control:='villagers'; lines:=array_append(lines,'Farmers walk back into an abandoned Barleybrook Farm.'); END IF;
 IF (mine_control='goblins' AND (gf=0 OR s->>'goblinFront'<>'mine' OR front_here=0)) THEN mine_control:='villagers'; lines:=array_append(lines,'Miners return to an abandoned Ironhill Mine.'); END IF;
 IF (woods_control='goblins' AND (gf=0 OR s->>'goblinFront'<>'woods' OR front_here=0)) THEN woods_control:='shared'; lines:=array_append(lines,'The goblin pickets in the woods are gone.'); END IF;
 IF control='villagers' AND relations='occupation' THEN relations:='uneasy'; phase:='preparing'; tension:=least(tension,50); ready:=0; END IF;
 pop:=w+f+craft+tr+l+m+oth+injured+training; gpop:=gf+gw+gc+gi;
 IF cardinality(lines)=0 THEN lines:=ARRAY['Work and watch duties continue. No major change this hour.']; END IF;
 s:=s||jsonb_build_object('version',2,'phase',phase,'control',control,'outcome',outcome,'population',pop,'food',food,'wood',wood,'ore',ore,'equipment',gear,'gold',gold,'mana',mana,'defense',defense,'morale',morale,
 'workers',w,'warriors',f,'craftsmen',craft,'merchants',tr,'leader',l,'mage',m,'other',oth,'injured',injured,'training',training,
 'goblins',gpop,'goblinFighters',gf,'goblinWorkers',gw,'goblinCraftsmen',gc,'goblinInjured',gi,'goblinFood',gfood,'goblinWood',gwood,'goblinOre',gore,'goblinGear',ggear,'goblinGold',ggold,
 'farmControl',farm_control,'mineControl',mine_control,'woodsControl',woods_control,'relations',relations,'tension',tension,'readiness',ready,'weather',weather,'kingdomStanding',standing,'kingdomAidDue',aid,'dragonHunger',hunger,'dragonFavor',favor,'dragonHoard',hoard,'dragonTarget',target,'ward',ward,'lastProduction',production,'lastTrade',trade);
 s:=s||jsonb_build_object('locations',jsonb_build_array(
 jsonb_build_object('name','Briarwatch','type','settlement','status',CASE WHEN control='goblins' THEN 'occupied' WHEN relations='war' THEN 'under siege' ELSE 'secure' END),
 jsonb_build_object('name','Barleybrook Farm','type','food','status',CASE WHEN farm_control='goblins' THEN 'goblin controlled' WHEN relations='war' THEN 'at risk' ELSE 'working' END),
 jsonb_build_object('name','Moonbarrow Woods','type','wood & crystals','status',CASE WHEN woods_control='goblins' THEN 'inaccessible' WHEN relations='war' THEN 'contested' ELSE 'accessible' END),
 jsonb_build_object('name','Ironhill Mine','type','ore','status',CASE WHEN mine_control='goblins' THEN 'goblin controlled' WHEN relations='war' THEN 'contested' ELSE 'working' END),
 jsonb_build_object('name','East Road','type','trade & aid','status',CASE WHEN control='goblins' THEN 'patrolled' WHEN relations='war' THEN 'blocked' ELSE 'open' END),
 jsonb_build_object('name','Dragon’s Peak','type','territory','status',CASE WHEN hunger>=5 THEN 'dragon hungry' ELSE 'dragon resting' END)));
 RETURN jsonb_build_object('state',s,'kind',kind,'summary',array_to_string(lines,' '));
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

CREATE OR REPLACE FUNCTION world.geography_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.geography(input); r jsonb; h int:=((n+7)%24)::int; damage int; blight int; front text; lines text[]:=ARRAY[]::text[]; old_kind text; old_summary text; initial_threat int; first_event text; second_event text; market text:=''; units_to_sell int; price int; stock text;
BEGIN
 s:=world.dragon_state(s);s:=s||jsonb_build_object('expeditionParties',world.active_expeditions(s,n));
 damage:=(s->>'roadDamage')::int;blight:=(s->>'farmBlight')::int;front:=s->>'goblinFront';
 -- Independent weather, migration and faction movement. Effects are real stock/access constraints.
 IF h=7 AND s->>'weather'='storm' AND c>=4 THEN damage:=least(8,damage+2);s:=s||jsonb_build_object('defense',greatest(0,(s->>'defense')::int-2));lines:=array_append(lines,'A storm damages the East Road and village fortifications.'); END IF;
 IF h=8 AND s->>'weather'='dry' AND d>=3 THEN blight:=least(8,blight+3);lines:=array_append(lines,'Dry conditions spread blight through the fields.'); END IF;
 IF h=12 AND damage>0 AND (s->>'roadRaiders')::int<10 AND s->>'relations'<>'war' AND s->>'control'='villagers' AND (s->>'craftsmen')::int>0 THEN
  IF (s->>'wood')::int>=2 THEN damage:=greatest(0,damage-3);s:=s||jsonb_build_object('wood',(s->>'wood')::int-2);lines:=array_append(lines,'Workers spend timber repairing the road.');
  ELSE damage:=damage-1;lines:=array_append(lines,'Workers clear the road by hand for lack of timber.'); END IF; END IF;
 IF h=13 AND blight>0 AND s->>'weather'<>'dry' AND s->>'farmControl'='villagers' AND (s->>'workers')::int>0 THEN blight:=greatest(0,blight-CASE WHEN d>=4 THEN 2 ELSE 1 END);lines:=array_append(lines,'Farmers contain some crop blight.'); END IF;
 -- Untended walls sag. Crowded woods spill their creatures onto the nearest fields.
 IF h=11 AND (s->>'defense')::int>10 AND d>=3 THEN s:=s||jsonb_build_object('defense',(s->>'defense')::int-1); END IF;
 IF h=9 AND (s->>'forestMonsters')::int>=13 AND s->>'farmControl'='villagers' AND d>=3 THEN
  blight:=least(8,blight+2);s:=s||jsonb_build_object('food',greatest(0,(s->>'food')::int-12));
  lines:=array_append(lines,'Creatures crowded out of Moonbarrow Woods trample the crops at Barleybrook Farm.'); END IF;
 -- Raiders live on traffic. A road nobody uses soon has nobody to rob.
 IF h=20 AND ((s->>'roadRaiders')::int>=6 OR ((s->>'roadRaiders')::int>=4 AND damage>=4)) AND a>=2 THEN
  s:=s||jsonb_build_object('roadRaiders',(s->>'roadRaiders')::int-3);lines:=array_append(lines,'With so little traffic left to rob, some raiders leave the East Road.'); END IF;
 IF h%4=0 THEN
  front:=CASE WHEN s->>'control'='goblins' THEN 'village' WHEN s->>'farmControl'='goblins' THEN 'farm' WHEN s->>'mineControl'='goblins' THEN 'mine' WHEN s->>'woodsControl'='goblins' THEN 'woods' ELSE CASE WHEN s->>'relations'='war' THEN CASE b WHEN 1 THEN 'farm' WHEN 2 THEN 'mine' WHEN 3 THEN 'woods' WHEN 4 THEN 'road' ELSE 'village' END WHEN s->>'relations'='uneasy' THEN CASE b WHEN 1 THEN 'woods' WHEN 2 THEN 'farm' WHEN 3 THEN 'road' ELSE 'camp' END ELSE 'camp' END END;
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
  ELSIF (s->>'food')::int>(s->>'population')::int*5 THEN stock:='food';units_to_sell:=least(10,(s->>'food')::int-(s->>'population')::int*5);price:=1;
  END IF;
  IF coalesce(units_to_sell,0)>0 THEN
   s:=s||jsonb_build_object(stock,(s->>stock)::int-units_to_sell,'gold',(s->>'gold')::int+units_to_sell*price);
   market:=format('Passing kingdom merchants buy %s %s for %s gold.',units_to_sell,stock,units_to_sell*price);
   s:=s||jsonb_build_object('lastTrade',market);
  END IF;
 END IF;
 r:=world.dragon_tick(s,n,a,b,c,d);s:=r->'state';
 IF r->>'summary'<>'' THEN lines:=array_append(lines,r->>'summary'); END IF;
 r:=world.character_tick(s,n,a,b,c,d);s:=r->'state';
 IF r->>'summary'<>'' THEN lines:=array_append(lines,r->>'summary'); END IF;
 RETURN jsonb_build_object('state',world.geography(world.adventure_locations(s)),'kind',CASE WHEN coalesce(first_event,'')<>'' OR coalesce(second_event,'')<>'' THEN 'threat' ELSE old_kind END,'summary',concat_ws(' ',old_summary,nullif(array_to_string(lines,' '),''),nullif(first_event,''),nullif(second_event,''),nullif(market,'')));
END $$;

-- Persistent dragon logistics and temporary expedition parties. Existing clock and saves remain intact.
CREATE OR REPLACE FUNCTION world.active_expeditions(s jsonb,n bigint) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) FROM jsonb_each(coalesce(s->'expeditionParties','{}'::jsonb)) WHERE coalesce((value->>'expires')::bigint,0)>n
$$;
CREATE OR REPLACE FUNCTION world.expedition_guards(s jsonb,n bigint) RETURNS int LANGUAGE sql IMMUTABLE AS $$
 SELECT coalesce(sum(coalesce((value->>'guards')::int,0)),0)::int FROM jsonb_each(world.active_expeditions(s,n))
$$;
CREATE OR REPLACE FUNCTION world.expedition_has(s jsonb,n bigint,who text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT EXISTS(SELECT 1 FROM jsonb_each(world.active_expeditions(s,n)) WHERE value->'members' ? who)
$$;
CREATE OR REPLACE FUNCTION world.dragon_state(s jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT '{"dragonConvoyStage":"idle","dragonConvoyFood":0,"dragonConvoyGuards":0,"dragonCouriersMissing":0,"dragonConvoyDue":0,"dragonConvoyCaptor":"","dragonDeliveries":0,"dragonAttacks":0,"shopAmmo":4,"expeditionParties":{}}'::jsonb||s
$$;
CREATE OR REPLACE FUNCTION world.dragon_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.dragon_state(input); hunger int; favor int; food int; cargo int; guards int; stage text; due bigint; workers int; warriors int; gf int; monsters int; goblin_food int; injury int; morale int; defense int; captured int; delivered int; attacks int; captor text; lines text[]:=ARRAY[]::text[]; stolen int; hazard int; raid int;
BEGIN
 hunger:=least(12,(s->>'dragonHunger')::int+1);favor:=(s->>'dragonFavor')::int;food:=(s->>'food')::int;
 stage:=s->>'dragonConvoyStage';cargo:=(s->>'dragonConvoyFood')::int;guards:=(s->>'dragonConvoyGuards')::int;due:=(s->>'dragonConvoyDue')::bigint;
 workers:=(s->>'workers')::int;warriors:=(s->>'warriors')::int;gf:=(s->>'goblinFighters')::int;monsters:=(s->>'forestMonsters')::int;goblin_food:=(s->>'goblinFood')::int;injury:=(s->>'injured')::int;
 morale:=(s->>'morale')::int;defense:=(s->>'defense')::int;captured:=(s->>'dragonCouriersMissing')::int;delivered:=(s->>'dragonDeliveries')::int;attacks:=(s->>'dragonAttacks')::int;captor:=s->>'dragonConvoyCaptor';
 IF stage='outbound' AND n>=due THEN
   -- Goblins seek real food; creatures may also disrupt the woodland route. Escorts oppose the attack.
   hazard:=CASE WHEN gf>0 AND (s->>'goblinFront'='woods' OR (goblin_food<greatest(1,(s->>'goblins')::int)*2 AND b>=4)) THEN least(6,gf) ELSE 0 END;
   IF (hazard>0 AND b+hazard>a+guards*2+2) OR (monsters>0 AND c+least(5,monsters)>a+guards*2+3) THEN
     IF hazard>0 THEN stolen:=least(cargo,250-goblin_food);goblin_food:=goblin_food+stolen;captor:='goblins';stage:='captured';
     ELSE captor:='creatures';stage:='stranded'; END IF;
     cargo:=0;captured:=least(workers,2);guards:=0;due:=n+2;morale:=greatest(0,morale-2);
     lines:=array_append(lines,CASE WHEN captor='goblins' THEN 'Goblin raiders intercept the dragon’s food delivery and capture the couriers.' ELSE 'Creatures scatter the dragon’s delivery party in Moonbarrow Woods.' END);
   ELSE
     hunger:=0;favor:=least(10,favor+1);delivered:=delivered+1;cargo:=0;guards:=0;captured:=0;stage:='idle';captor:='';due:=0;
     lines:=array_append(lines,'The delivery party reaches Dragon’s Peak. The dragon eats her fill and the couriers return.');
   END IF;
 ELSIF stage IN ('captured','stranded') AND n>=due THEN
   IF (captor='goblins' AND (gf=0 OR a+greatest(0,warriors-world.expedition_guards(s,n))>b+least(5,gf))) OR (captor='creatures' AND (monsters=0 OR a+warriors>c+least(5,monsters))) THEN
     captured:=0;stage:='idle';captor:='';due:=0;lines:=array_append(lines,'A village search party brings the missing couriers home.');
   ELSE due:=n+2; END IF;
 END IF;
 -- Dispatch early enough to arrive before starvation. Food is removed on departure, not on arrival.
 IF stage='idle' AND hunger>=4 AND workers>=2 AND s->>'control'='villagers' AND food>=greatest(8,(s->>'population')::int+8) AND s->>'woodsControl'<>'goblins' THEN
   cargo:=8;food:=food-cargo;guards:=least(2,greatest(0,warriors-world.expedition_guards(s,n)-2));stage:='outbound';due:=n+2;captor:='';
   lines:=array_append(lines,'The village’s dragon couriers leave for the mountain with food.');
 END IF;
 -- Starvation overrides goodwill: threats escalate, then real attacks damage the village.
 IF hunger>=8 AND (stage<>'outbound' OR hunger>=12) THEN
   IF hunger>=10 THEN favor:=greatest(-10,favor-1); END IF;
   IF hunger=12 OR (hunger>=10 AND d>=5) THEN
     raid:=least(food,CASE WHEN hunger=12 THEN 18 ELSE 10 END);food:=food-raid;defense:=greatest(0,defense-CASE WHEN coalesce((s->>'ward')::int,0)>0 THEN 1 WHEN hunger=12 THEN 4 ELSE 2 END);
     morale:=greatest(0,morale-5);attacks:=attacks+1;favor:=greatest(-10,favor-2);hunger:=greatest(0,hunger-raid/3);
     s:=s||jsonb_build_object('dragonTarget','village','farmBlight',least(8,coalesce((s->>'farmBlight')::int,0)+1));
     lines:=array_append(lines,'The starving dragon descends on Briarwatch, damages its defenses and takes food.');
   ELSE lines:=array_append(lines,'The hungry dragon circles above the village; the missed food delivery is becoming dangerous.'); END IF;
 ELSIF hunger<=4 THEN s:=s||jsonb_build_object('dragonTarget','none'); END IF;
 s:=s||jsonb_build_object('dragonHunger',hunger,'dragonFavor',favor,'food',food,'goblinFood',goblin_food,'defense',defense,'morale',morale,'dragonConvoyStage',stage,'dragonConvoyFood',cargo,'dragonConvoyGuards',guards,'dragonConvoyDue',due,'dragonCouriersMissing',captured,'dragonConvoyCaptor',captor,'dragonDeliveries',delivered,'dragonAttacks',attacks);
 RETURN jsonb_build_object('state',s,'summary',coalesce(array_to_string(lines,' '),''));
END $$;

CREATE OR REPLACE FUNCTION world.system_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.upgrade_state(input); lines text[]:=ARRAY[]::text[]; kind text:='routine'; hour int:=((n+7)%24)::int; day int:=1+floor((n+7)/24.0)::int;
 pop int; w int; f int; craft int; tr int; l int; m int; oth int; injured int; training int;
 food int; wood int; ore int; gear int; gold int; mana int; defense int; morale int;
 gf int; gw int; gc int; gi int; gfood int; gwood int; gore int; ggear int; ggold int; gpop int;
 tension int; ready int; relations text; control text; phase text; outcome text; weather text; standing int; aid int;
 hunger int; favor int; hoard int; target text; ward int; production jsonb; trade text; pf int; pw int; po int; pm int;
 available_guard int; assigned_workers int; raid_target text; raid_food int; raid_wood int; raid_ore int; raid_gold int; foodworkers int; woodworkers int; oreworkers int; amount int; hit int; va int; ga int; road_open boolean; farm_open boolean; woods_open boolean; mine_open boolean; farm_control text; mine_control text; woods_control text;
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
  foodworkers:=least(greatest(0,w-assigned_workers),CASE WHEN food<pop*3 THEN ceil(w*0.8)::int ELSE ceil(w*2.0/3)::int END);
  woodworkers:=least(greatest(0,w-assigned_workers-foodworkers),CASE WHEN wood<ore THEN ceil((w-foodworkers)*0.75)::int ELSE ceil((w-foodworkers)*0.6)::int END);
  oreworkers:=greatest(0,w-assigned_workers-foodworkers-woodworkers);
  pf:=greatest(0,CASE WHEN farm_open THEN foodworkers*CASE weather WHEN 'storm' THEN 3 WHEN 'dry' THEN 4 ELSE 5 END ELSE foodworkers*2 END-coalesce((s->>'farmBlight')::int,0)*3);
  pw:=CASE WHEN woods_open THEN woodworkers*3 ELSE woodworkers END;
  po:=CASE WHEN mine_open THEN oreworkers*2 ELSE 0 END; pm:=CASE WHEN woods_open AND d>=4 THEN least(3,woodworkers) ELSE 0 END;
  food:=least(600,food+pf); wood:=least(200,wood+pw); ore:=least(200,ore+po); mana:=least(100,mana+pm); production:=jsonb_build_object('food',pf,'wood',pw,'ore',po,'mana',pm);
  lines:=array_append(lines,format('Workers brought in %s food, %s wood, %s ore and %s mana crystals. Weather: %s.',pf,pw,po,pm,weather));
  IF food<pop THEN morale:=greatest(0,morale-8); IF oth>0 AND d=1 THEN oth:=oth-1; pop:=pop-1; lines:=array_append(lines,'A resident leaves because of hunger.'); END IF; ELSE morale:=least(100,morale+1); END IF;
  food:=greatest(0,food-pop);
  -- Scavenging and hunting provide limited supplies; stolen resources cover the rest.
  amount:=least(250-gfood,gw*CASE WHEN weather='dry' THEN 1 ELSE 2 END);
  gfood:=gfood+amount; gwood:=least(100,gwood+ceil(gw/3.0)::int); gore:=least(100,gore+floor(gw/4.0)::int);
  IF gw>0 THEN lines:=array_append(lines,format('Goblin scavengers find %s food and salvage timber and ore.',amount)); END IF;
  IF farm_control='goblins' THEN amount:=least(food,12,250-gfood);food:=food-amount;gfood:=gfood+amount; END IF;
  IF mine_control='goblins' THEN amount:=least(ore,4,100-gore);ore:=ore-amount;gore:=gore+amount; END IF;
  -- Small outside bands can replenish a depleted tribe; no endless automatic recovery to safety.
  IF gf<5 AND gpop<18 AND d>=4 THEN gf:=gf+2; gpop:=gpop+2; lines:=array_append(lines,'Two goblin raiders from beyond the valley join the camp.'); END IF;
  IF gfood<gpop THEN tension:=least(100,tension+8); IF gw>0 AND d=1 THEN gw:=gw-1; gpop:=gpop-1; END IF; END IF;
  gfood:=greatest(0,gfood-gpop);
  amount:=least(craft,wood,ore,greatest(0,f+injured+training+6-gear)); IF amount>0 THEN wood:=wood-amount; ore:=ore-amount; gear:=gear+amount; lines:=array_append(lines,format('Craftsmen made %s equipment using wood and ore.',amount)); END IF;
  amount:=least(greatest(0,craft/2),wood/2,greatest(0,25-defense)); IF control='villagers' AND amount>0 THEN wood:=wood-amount*2; defense:=defense+amount; lines:=array_append(lines,format('Builders used timber to add %s defense.',amount)); END IF;
  amount:=least(gc,gwood,gore,greatest(0,gf+gi+2-ggear)); gwood:=gwood-amount; gore:=gore-amount; ggear:=ggear+amount;
  -- Training takes a world day. Recruitment transfers workers rather than creating soldiers.
  IF training>0 THEN f:=f+training; lines:=array_append(lines,format('%s trained warrior(s) join the guard.',training)); training:=0; END IF;
  IF control='villagers' AND relations IN ('uneasy','war') AND f+injured<8 AND w>12 AND gear>=f+injured+1 AND food>=pop THEN w:=w-1; training:=training+1; lines:=array_append(lines,'A worker begins training for the guard.'); END IF;
  IF relations='war' AND gf<8 AND gw>4 AND ggear>gf THEN gw:=gw-1; gf:=gf+1; END IF;
  IF injured>0 AND food>=pop THEN amount:=least(1,injured); injured:=injured-amount; f:=f+amount; lines:=array_append(lines,'A wounded warrior recovers with rest.'); END IF;
  IF gi>0 AND gfood>=gpop THEN gi:=gi-1; gf:=gf+1; END IF;
  -- Kingdom commerce: use treasury for imports; sell only existing surplus. Not individual wallets.
  trade:='Road closed or no trade';
  IF road_open AND tr>0 THEN
   IF food>pop*4 THEN amount:=least(20,food-pop*4); food:=food-amount; gold:=gold+amount; trade:=format('Exported %s food for %s gold.',amount,amount);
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
 IF hour%4=0 AND gpop>0 AND control='villagers' THEN
  IF gfood<gpop*2 THEN tension:=least(100,tension+4+b); ELSE tension:=greatest(25,tension-1); END IF;
  IF relations='uneasy' THEN ready:=least(100,ready+b); END IF;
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
  IF relations='uneasy' AND tension>=70 AND ready>=30 AND gf>=4 THEN relations:='war'; phase:='siege'; kind:='siege_started'; lines:=array_append(lines,'Goblin raiders gather an army and besiege Briarwatch.'); END IF;
 END IF;
 -- Battles every four hours at most. Gear, numbers, morale and fortifications matter.
 IF relations='war' AND hour%4=2 THEN
  kind:='battle'; va:=a+available_guard+least(available_guard,gear)+defense/3+morale/25+CASE WHEN ward>0 THEN 2 ELSE 0 END+CASE WHEN hunger<=3 AND favor>0 THEN 2 WHEN hunger>=8 AND favor<0 THEN -2 ELSE 0 END; ga:=b+CASE WHEN s->>'goblinFront'='village' THEN ceil(gf/2.0)::int ELSE greatest(1,gf/3) END+least(gf,ggear)/2;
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
    IF mine_control='villagers' THEN mine_control:='goblins'; lines:=array_append(lines,'Goblins seize Ironhill Mine.');
    ELSIF farm_control='villagers' THEN farm_control:='goblins'; lines:=array_append(lines,'Goblins seize Barleybrook Farm.');
    ELSE woods_control:='goblins'; lines:=array_append(lines,'Goblins block access to the woods.'); END IF; END IF;
   lines:=array_append(lines,format('Goblins win the clash (%s versus %s). The village loses %s active fighters.',ga,va,hit));
  END IF;
  IF gf<=2 THEN relations:='uneasy'; phase:='preparing'; outcome:='defenders_victorious'; tension:=45; ready:=0; kind:='war_ended'; lines:=array_append(lines,'The goblin army withdraws. Briarwatch holds.');
  ELSIF f=0 OR defense=0 OR morale=0 THEN relations:='occupation'; phase:='aftermath'; control:='goblins'; outcome:='goblins_victorious'; kind:='war_ended'; lines:=array_append(lines,'Briarwatch surrenders. Goblins take control.'); END IF;
 END IF;
 -- Kingdom support: only if standing and treasury support a request. Relief arrives after 24 ticks.
 IF relations='war' AND aid IS NULL AND standing>=50 AND gold>=8 AND defense<12 THEN gold:=gold-8; aid:=(n+24)::int; lines:=array_append(lines,'Mara dispatches a paid request for kingdom aid.'); END IF;
 IF aid IS NOT NULL AND n>=aid THEN
   IF control='villagers' AND relations<>'war' AND coalesce((s->>'roadRaiders')::int,0)<6 AND coalesce((s->>'roadDamage')::int,0)<4 THEN gear:=gear+4; food:=least(600,food+24); aid:=null; lines:=array_append(lines,'Kingdom relief arrives on the open road.');
   ELSIF control='goblins' THEN aid:=null; standing:=greatest(0,standing-3); lines:=array_append(lines,'The kingdom cancels the relief convoy after the occupation.');
   ELSIF d>=5 THEN gear:=gear+3; food:=least(600,food+12); aid:=null; lines:=array_append(lines,'A relief party slips through the siege with supplies.');
   ELSE aid:=(n+6)::int; lines:=array_append(lines,'The relief convoy waits outside the blocked road.'); END IF;
 END IF;
 -- Occupation extracts resources by force; villagers can retake control militarily.
 IF control='goblins' AND hour=18 THEN amount:=least(6,food,250-gfood); food:=food-amount; gfood:=gfood+amount; morale:=greatest(0,morale-1); lines:=array_append(lines,format('Occupying goblins collect %s food in tribute.',amount));
  IF available_guard>=gf AND available_guard>0 AND a>=5 AND b<=3 THEN control:='villagers'; relations:='uneasy'; phase:='preparing'; tension:=50; ready:=0; farm_control:='villagers';mine_control:='villagers';woods_control:='shared';kind:='liberation';lines:=array_append(lines,'The village guard drives out the occupying goblins and retakes Briarwatch.'); END IF;
 END IF;
 IF control='goblins' THEN farm_control:='goblins'; mine_control:='goblins'; woods_control:='goblins';
 END IF;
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
  -- Hunger and meals are handled only by the persistent dragon delivery loop.
  msg:='';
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


CREATE OR REPLACE FUNCTION world.character_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.character_state(input); lines text[]:=ARRAY[]::text[]; safe boolean; qty int; gf int; target int; front int; hungry int;
BEGIN
 safe:=s->>'woodsControl'<>'goblins' AND (s->>'forestMonsters')::int<3 AND NOT(s->>'goblinFront'='woods' AND (s->>'goblinFighters')::int>0);
 -- Glowing mushrooms grow in a secluded patch of Moonbarrow Woods. No named individual locations are simulated.
 IF n%2=0 THEN s:=s||jsonb_build_object('mooncaps',least(16,(s->>'mooncaps')::int+1)); END IF;
 IF n%3=0 AND (s->>'elfMushrooms')::int>0 THEN s:=s||jsonb_build_object('elfMushrooms',(s->>'elfMushrooms')::int-1); END IF;
 IF safe AND s->>'control'='villagers' AND n%2=0 AND NOT world.expedition_has(s,n,'witch') THEN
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
 IF gf>0 AND NOT world.expedition_has(s,n,'elves') AND (s->>'elfMushrooms')::int>=2 AND (s->>'elfAid')::int=0 AND d=6 AND c=6 THEN
  qty:=least(gf,6);front:=greatest(0,coalesce((s->>'goblinFrontCount')::int,0)-qty);
  s:=s||jsonb_build_object('elfMushrooms',(s->>'elfMushrooms')::int-2,'elfAid',2,'goblinFighters',gf-qty,'goblinWorkers',(s->>'goblinWorkers')::int+qty,'goblinFrontCount',front);
  lines:=array_append(lines,'The High Elves turn up laughing and scatter a goblin raiding party.');
 END IF;
 -- An autonomous workshop economy: wholesale transfers consume ingredients and shop cash.
 IF s->>'control'='villagers' AND n%2=0 AND NOT world.expedition_has(s,n,'witch') AND (s->>'herbs')::int>=2 AND (s->>'minorPotions')::int<12 AND (s->>'shopGold')::int>=2 THEN
  s:=s||jsonb_build_object('herbs',(s->>'herbs')::int-2,'minorPotions',(s->>'minorPotions')::int+1,'shopGold',(s->>'shopGold')::int-2,'witchGold',(s->>'witchGold')::int+2);
  lines:=array_append(lines,'The witch delivers a healing potion to the shop.');
 END IF;
 IF s->>'control'='villagers' AND (s->>'mage')::int>0 AND NOT world.expedition_has(s,n,'wizard') AND n%6=0 AND (s->>'wizardReagents')::int>=2 AND (s->>'mana')::int>=1 AND (s->>'greaterPotions')::int<3 AND (s->>'shopGold')::int>=8 THEN
  s:=s||jsonb_build_object('wizardReagents',(s->>'wizardReagents')::int-2,'mana',(s->>'mana')::int-1,'greaterPotions',(s->>'greaterPotions')::int+1,'shopGold',(s->>'shopGold')::int-8,'wizardGold',(s->>'wizardGold')::int+8);
  lines:=array_append(lines,'The wizard delivers a rare full-healing potion to the shop.');
 END IF;
 IF (s->>'mage')::int>0 AND NOT world.expedition_has(s,n,'wizard') AND (s->>'dragonHunger')::int<=4 AND n%6=0 AND a>=4 AND (s->>'wizardReagents')::int<12 THEN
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
 IF s->>'control'='villagers' AND n%3=0 AND (s->>'wood')::int>=1 AND (s->>'shopAmmo')::int<8 THEN
  s:=s||jsonb_build_object('wood',(s->>'wood')::int-1,'shopAmmo',(s->>'shopAmmo')::int+1);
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
 s:=world.dragon_state(s);s:=s||jsonb_build_object('expeditionParties',world.active_expeditions(s,n));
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
 r:=world.dragon_tick(s,n,a,b,c,d);s:=r->'state';
 IF r->>'summary'<>'' THEN lines:=array_append(lines,r->>'summary'); END IF;
 r:=world.character_tick(s,n,a,b,c,d);s:=r->'state';
 IF r->>'summary'<>'' THEN lines:=array_append(lines,r->>'summary'); END IF;
 RETURN jsonb_build_object('state',world.geography(world.adventure_locations(s)),'kind',CASE WHEN coalesce(first_event,'')<>'' OR coalesce(second_event,'')<>'' THEN 'threat' ELSE old_kind END,'summary',concat_ws(' ',old_summary,nullif(array_to_string(lines,' '),''),nullif(first_event,''),nullif(second_event,''),nullif(market,'')));
END $$;



-- Initialize only new fields, never reset the world.
UPDATE world.realms SET state=world.dragon_state(state) WHERE id='briarwatch';

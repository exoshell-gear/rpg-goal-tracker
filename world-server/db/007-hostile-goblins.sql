CREATE OR REPLACE FUNCTION world.system_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.upgrade_state(input); lines text[]:=ARRAY[]::text[]; kind text:='routine'; hour int:=((n+7)%24)::int; day int:=1+floor((n+7)/24.0)::int;
 pop int; w int; f int; craft int; tr int; l int; m int; oth int; injured int; training int;
 food int; wood int; ore int; gear int; gold int; mana int; defense int; morale int;
 gf int; gw int; gc int; gi int; gfood int; gwood int; gore int; ggear int; ggold int; gpop int;
 tension int; ready int; relations text; control text; phase text; outcome text; weather text; standing int; aid int;
 hunger int; favor int; hoard int; target text; ward int; production jsonb; trade text; pf int; pw int; po int; pm int;
 raid_target text; raid_food int; raid_wood int; raid_ore int; raid_gold int; foodworkers int; woodworkers int; oreworkers int; amount int; hit int; va int; ga int; road_open boolean; farm_open boolean; woods_open boolean; mine_open boolean; farm_control text; mine_control text; woods_control text;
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
 -- Daily economy: assign aggregate workers dynamically in response to real shortages.
 IF hour=6 THEN
  kind:='economy'; weather:=CASE WHEN c=1 THEN 'storm' WHEN c=2 THEN 'dry' ELSE 'clear' END;
  foodworkers:=least(w,CASE WHEN food<pop*3 THEN ceil(w*0.8)::int ELSE ceil(w*2.0/3)::int END);
  woodworkers:=least(w-foodworkers,CASE WHEN wood<ore THEN ceil((w-foodworkers)*0.75)::int ELSE ceil((w-foodworkers)*0.6)::int END);
  oreworkers:=w-foodworkers-woodworkers;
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
  hunger:=least(12,hunger+2);
 END IF;
 -- Magic (every six hours). Crystal expenditure has actual consequences.
 IF hour%6=0 AND m>0 AND mana>0 AND injured>0 THEN amount:=least(2,injured,mana); mana:=mana-amount; injured:=injured-amount; f:=f+amount; kind:='magic'; lines:=array_append(lines,format('The mage expends %s crystals to heal %s injured warriors.',amount,amount));
 ELSIF hour%6=0 AND m>0 AND mana>=2 AND relations='war' AND ward=0 THEN mana:=mana-2; ward:=6; kind:='magic'; lines:=array_append(lines,'The mage spends two crystals on a six-hour protective ward.'); END IF;
 -- Dragon needs food; tribute consumes stock, raids remove it or reduce supplies.
 IF hour IN (8,20) AND hunger>=5 THEN
  kind:='dragon';
  IF food>=pop*3+10 AND gold>=3 AND control='villagers' AND a>=3 THEN food:=food-10; gold:=gold-3; hoard:=hoard+3; hunger:=greatest(0,hunger-4); favor:=least(10,favor+1); target:='none'; lines:=array_append(lines,'The village sends food and three gold to Dragon’s Peak. The dragon accepts.');
  ELSIF gfood>=gpop*2+8 AND ggold>=2 AND b>=4 THEN gfood:=gfood-8; ggold:=ggold-2; hoard:=hoard+2; hunger:=greatest(0,hunger-3); favor:=greatest(-10,favor-1); target:='none'; lines:=array_append(lines,'The goblins appease the dragon with food and treasure.');
  ELSIF c>=4 THEN target:=CASE WHEN favor<0 OR (favor=0 AND d<=3) THEN 'village' ELSE 'goblins' END;
   IF target='village' THEN amount:=least(12,food); food:=food-amount; defense:=greatest(0,defense-CASE WHEN ward>0 THEN 0 ELSE 1 END); favor:=greatest(-10,favor-1);
   ELSE amount:=least(10,gfood); gfood:=gfood-amount; ggear:=greatest(0,ggear-1); END IF;
   hunger:=greatest(0,hunger-ceil(amount/4.0)::int); lines:=array_append(lines,format('The hungry dragon raids the %s and takes %s food.',target,amount));
  ELSE lines:=array_append(lines,'The dragon hunts near its peak; both factions stay clear.'); END IF;
 END IF;
 -- Goblins raid for supplies even outside full-scale war; hunger and village riches drive aggression.
 IF hour%4=0 AND gpop>0 AND control='villagers' THEN
  IF gfood<gpop*2 THEN tension:=least(100,tension+4+b); ELSE tension:=greatest(25,tension-1); END IF;
  IF relations='uneasy' THEN ready:=least(100,ready+b); END IF;
  IF gf>=2 AND (gfood<gpop*2 OR gwood<12 OR gore<8 OR gold>=80) AND b>=3 THEN
   raid_target:=CASE WHEN gfood<gpop*2 AND farm_control='villagers' THEN 'farm' WHEN gore<8 AND mine_control='villagers' THEN 'mine' WHEN gwood<12 THEN 'woods' ELSE 'road' END;
   va:=a+greatest(1,f/3)+CASE WHEN raid_target='road' THEN 2 ELSE 0 END;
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
  kind:='battle'; va:=a+f+least(f,gear)+defense/3+morale/25+CASE WHEN ward>0 THEN 2 ELSE 0 END+CASE WHEN hunger<=3 AND favor>0 THEN 2 WHEN hunger>=8 AND favor<0 THEN -2 ELSE 0 END; ga:=b+CASE WHEN s->>'goblinFront'='village' THEN ceil(gf/2.0)::int ELSE greatest(1,gf/3) END+least(gf,ggear)/2;
  IF va>=ga THEN
   hit:=least(gf,CASE WHEN va-ga>=6 THEN 2 ELSE 1 END); gf:=gf-hit; gi:=gi+greatest(0,hit-1); ggear:=greatest(0,ggear-1); defense:=greatest(0,defense-1); morale:=least(100,morale+2);
   IF d>=5 THEN 
    IF farm_control='goblins' THEN farm_control:='villagers'; lines:=array_append(lines,'The guard retakes Barleybrook Farm.');
    ELSIF mine_control='goblins' THEN mine_control:='villagers'; lines:=array_append(lines,'The guard retakes Ironhill Mine.');
    ELSIF woods_control='goblins' THEN woods_control:='shared'; lines:=array_append(lines,'The forest route reopens.'); END IF; END IF;
   lines:=array_append(lines,format('Defenders win the clash (%s versus %s). The invading force loses %s active fighters.',va,ga,hit));
  ELSE
   hit:=least(f,CASE WHEN ga-va>=6 THEN 2 ELSE 1 END); f:=f-hit; injured:=injured+greatest(0,hit-CASE WHEN d=6 THEN 1 ELSE 0 END); gear:=greatest(0,gear-1); defense:=greatest(0,defense-3); morale:=greatest(0,morale-7);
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
  IF f>=gf AND f>0 AND a>=5 AND b<=3 THEN control:='villagers'; relations:='uneasy'; phase:='preparing'; tension:=50; ready:=0; farm_control:='villagers';mine_control:='villagers';woods_control:='shared';kind:='liberation';lines:=array_append(lines,'The village guard drives out the occupying goblins and retakes Briarwatch.'); END IF;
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



CREATE OR REPLACE FUNCTION world.geography_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.geography(input); r jsonb; h int:=((n+7)%24)::int; damage int; blight int; front text; lines text[]:=ARRAY[]::text[];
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
 s:=s||jsonb_build_object('roadDamage',damage,'farmBlight',blight,'goblinFront',front);
 r:=world.adventure_tick(s,n,a,b,c,d);s:=r->'state';

 RETURN jsonb_build_object('state',world.geography(s),'kind',r->>'kind','summary',concat_ws(' ',r->>'summary',nullif(array_to_string(lines,' '),'')));
END $$;

-- Expose causal signals, never a catalogue of quests.
CREATE OR REPLACE FUNCTION world.opportunities(s jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('title',title,'reason',reason,'effect',effect)),'[]'::jsonb) FROM (VALUES
 ('Forest access',(s->>'forestMonsters')::int>=4 OR s->>'woodsControl'='goblins','Monsters or hostile control threaten workers.','Wood and mana output may be restricted.'),
 ('East Road access',coalesce((s->>'roadDamage')::int,0)>=4 OR (s->>'roadRaiders')::int>=4 OR s->>'relations'='war','Raiders, damage or war limit safe passage.','Trade and relief are at risk.'),
 ('Village defense',(s->>'defense')::int<18 AND s->>'relations' IN ('uneasy','war'),'Fortifications are weak while conflict threatens.','Workers need safe conditions to repair them.'),
 ('Food production',(s->>'food')::int<(s->>'population')::int*3 OR s->>'farmControl'='goblins' OR coalesce((s->>'farmBlight')::int,0)>=3,'Food reserves or access to farmland are strained.','Shortages drive raids and competition for supplies.'),
 ('Magical instability',(s->>'riftPressure')::int>=4,'Ashen Hollow is unstable.','Creatures may spill into the woods.'),
 ('Faction tension',s->>'relations' IN ('uneasy','war','occupation'),'Goblins scavenge and raid for supplies.','Military strength, food and territory affect raids.'),
 ('Captives',(s->>'missingTravelers')::int>0,'Road raiders hold travelers.','Captives and safe commerce are at risk.'),
 ('Dragon pressure',(s->>'dragonHunger')::int>=5 OR (s->>'dragonFavor')::int<0,'The dragon needs food or is hostile.','Raids and defense modifiers may change.')
 ) AS signals(title,active,reason,effect) WHERE active
$$;

-- Invalidate the old diplomatic state without resetting resources or historical events.
UPDATE world.realms SET state=world.geography(world.adventure_locations(state||jsonb_build_object('relations','uneasy','phase','preparing','tension',greatest(40,(state->>'tension')::int),'readiness',0,'outcome',CASE WHEN state->>'outcome'='peaceful_treaty' THEN NULL ELSE state->>'outcome' END))) WHERE id='briarwatch' AND state->>'relations' IN ('peace','truce');

-- V2: aggregate population/economy simulation. No individual NPC AI or AI calls.
-- New state fields are initialized from v1 without replacing its recorded history.
CREATE OR REPLACE FUNCTION world.upgrade_state(s jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE p int:=coalesce((s->>'population')::int,48); g int:=greatest(0,coalesce((s->>'goblins')::int,18)); w int; f int; c int; t int; m int; l int; o int; gf int; gp int; gc int; oldphase text:=coalesce(s->>'phase','preparing');
BEGIN
 IF s->>'version'='2' THEN RETURN jsonb_build_object('farmControl','villagers','mineControl','villagers','woodsControl','shared')||s; END IF;
 w:=least(18,p); f:=least(8,greatest(0,p-w)); c:=least(6,greatest(0,p-w-f)); t:=least(3,greatest(0,p-w-f-c)); l:=least(1,greatest(0,p-w-f-c-t)); m:=least(1,greatest(0,p-w-f-c-t-l)); o:=p-w-f-c-t-l-m;
 gf:=least(g,ceil(g*10.0/18)::int); gp:=least(g-gf,ceil(g*6.0/18)::int); gc:=g-gf-gp;
 RETURN s || jsonb_build_object('version',2,'wood',36,'ore',16,'equipment',12,'mana',8,
 'workers',w,'warriors',f,'craftsmen',c,'merchants',t,'leader',l,'mage',m,'other',o,'injured',0,'training',0,
 'goblinFighters',gf,'goblinWorkers',gp,'goblinCraftsmen',gc,'goblinInjured',0,'goblinFood',g,'goblinWood',12,'goblinOre',8,'goblinGear',gf,'goblinGold',10,
 'tension',CASE WHEN oldphase='siege' THEN 80 WHEN oldphase='aftermath' THEN 30 ELSE 35 END,'relations',CASE WHEN oldphase='siege' THEN 'war' WHEN s->>'control'='goblins' THEN 'occupation' WHEN oldphase='aftermath' THEN 'truce' ELSE 'uneasy' END,
 'weather','clear','kingdomStanding',50,'kingdomAidDue',null,'dragonHunger',2,'dragonFavor',0,'dragonHoard',10,'dragonTarget','none','ward',0,'lastProduction',jsonb_build_object('food',0,'wood',0,'ore',0,'mana',0),'lastTrade','None yet','farmControl','villagers','mineControl','villagers','woodsControl','shared','locations',jsonb_build_array(jsonb_build_object('name','Briarwatch','type','settlement','status',CASE WHEN s->>'control'='goblins' THEN 'occupied' WHEN oldphase='siege' THEN 'under siege' ELSE 'secure' END),jsonb_build_object('name','Barleybrook Farm','type','food','status','working'),jsonb_build_object('name','Moonbarrow Woods','type','wood & crystals','status','accessible'),jsonb_build_object('name','Ironhill Mine','type','ore','status','working'),jsonb_build_object('name','East Road','type','trade & aid','status',CASE WHEN oldphase='siege' THEN 'blocked' ELSE 'open' END),jsonb_build_object('name','Dragon’s Peak','type','territory','status','dragon resting')));
END $$;

CREATE OR REPLACE FUNCTION world.opportunities(s jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE q jsonb:='[]'; pop int:=(s->>'population')::int;
BEGIN
 IF (s->>'food')::int<pop*3 THEN q:=q||jsonb_build_array(jsonb_build_object('id','food','title','Secure food','reason','The village has less than three days of rations.','effect','Increase the food stockpile')); END IF;
 IF (s->>'wood')::int<12 THEN q:=q||jsonb_build_array(jsonb_build_object('id','wood','title','Gather timber','reason','Construction is running short of wood.','effect','Increase wood stockpile')); END IF;
 IF s->>'mineControl'='goblins' THEN q:=q||jsonb_build_array(jsonb_build_object('id','mine','title','Reclaim Ironhill Mine','reason','Goblins control the mine and block village ore production.','effect','Restore village access to ore')); END IF;
 IF s->>'farmControl'='goblins' THEN q:=q||jsonb_build_array(jsonb_build_object('id','farm','title','Recover Barleybrook Farm','reason','Goblin control limits village food production.','effect','Restore farm production')); END IF;
 IF (s->>'ore')::int<8 THEN q:=q||jsonb_build_array(jsonb_build_object('id','ore','title','Secure ore','reason','The craftsmen need ore for equipment.','effect','Increase ore stockpile')); END IF;
 IF (s->>'defense')::int<18 AND s->>'control'='villagers' THEN q:=q||jsonb_build_array(jsonb_build_object('id','defense','title','Reinforce the barricades','reason','Briarwatch needs stronger defenses.','effect','Improve fortifications')); END IF;
 IF (s->>'equipment')::int<(s->>'warriors')::int+(s->>'injured')::int THEN q:=q||jsonb_build_array(jsonb_build_object('id','gear','title','Repair equipment','reason','There is not enough gear for the military.','effect','Increase equipment stockpile')); END IF;
 IF (s->>'injured')::int>0 THEN q:=q||jsonb_build_array(jsonb_build_object('id','medicine','title','Aid the wounded','reason','Injured warriors cannot fight.','effect','Return warriors to duty')); END IF;
 IF (s->>'mana')::int<5 THEN q:=q||jsonb_build_array(jsonb_build_object('id','mana','title','Gather mana crystals','reason','The mage needs crystals for healing and wards.','effect','Increase magical resources')); END IF;
 IF s->>'relations' IN ('uneasy','war') THEN q:=q||jsonb_build_array(jsonb_build_object('id','peace','title','Talk to the goblins','reason','The goblins need food and a safe territory.','effect','Reduce tension or negotiate a treaty')); END IF;
 IF s->>'relations'='war' THEN q:=q||jsonb_build_array(jsonb_build_object('id','scout','title','Scout the invading force','reason','Briarwatch is under attack.','effect','Help the defenders'),jsonb_build_object('id','road','title','Clear the East Road','reason','The siege is disrupting commerce.','effect','Restore access to trade and aid')); END IF;
 IF s->>'control'='goblins' THEN q:=q||jsonb_build_array(jsonb_build_object('id','occupation','title','Aid the occupied village','reason','Briarwatch is under goblin control.','effect','Support villagers or negotiate autonomy')); END IF;
 IF (s->>'dragonHunger')::int>=5 OR (s->>'dragonFavor')::int<0 THEN q:=q||jsonb_build_array(jsonb_build_object('id','dragon','title','Visit Dragon’s Peak','reason','The dragon is hungry or hostile.','effect','Offer food or treasure, or avert attacks')); END IF;
 RETURN q;
END $$;

CREATE OR REPLACE FUNCTION world.system_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.upgrade_state(input); lines text[]:=ARRAY[]::text[]; kind text:='routine'; hour int:=((n+7)%24)::int; day int:=1+floor((n+7)/24.0)::int;
 pop int; w int; f int; craft int; tr int; l int; m int; oth int; injured int; training int;
 food int; wood int; ore int; gear int; gold int; mana int; defense int; morale int;
 gf int; gw int; gc int; gi int; gfood int; gwood int; gore int; ggear int; ggold int; gpop int;
 tension int; ready int; relations text; control text; phase text; outcome text; weather text; standing int; aid int;
 hunger int; favor int; hoard int; target text; ward int; production jsonb; trade text; pf int; pw int; po int; pm int;
 foodworkers int; woodworkers int; oreworkers int; amount int; hit int; va int; ga int; road_open boolean; farm_open boolean; woods_open boolean; mine_open boolean; farm_control text; mine_control text; woods_control text;
BEGIN
 w:=(s->>'workers')::int; f:=(s->>'warriors')::int; craft:=(s->>'craftsmen')::int; tr:=(s->>'merchants')::int; l:=(s->>'leader')::int; m:=(s->>'mage')::int; oth:=(s->>'other')::int; injured:=(s->>'injured')::int; training:=(s->>'training')::int;
 pop:=w+f+craft+tr+l+m+oth+injured+training;
 food:=(s->>'food')::int; wood:=(s->>'wood')::int; ore:=(s->>'ore')::int; gear:=(s->>'equipment')::int; gold:=(s->>'gold')::int; mana:=(s->>'mana')::int; defense:=(s->>'defense')::int; morale:=(s->>'morale')::int;
 gf:=(s->>'goblinFighters')::int; gw:=(s->>'goblinWorkers')::int; gc:=(s->>'goblinCraftsmen')::int; gi:=(s->>'goblinInjured')::int; gpop:=gf+gw+gc+gi;
 gfood:=(s->>'goblinFood')::int; gwood:=(s->>'goblinWood')::int; gore:=(s->>'goblinOre')::int; ggear:=(s->>'goblinGear')::int; ggold:=(s->>'goblinGold')::int;
 tension:=(s->>'tension')::int; ready:=(s->>'readiness')::int; relations:=s->>'relations'; control:=s->>'control'; phase:=s->>'phase'; outcome:=s->>'outcome'; weather:=s->>'weather'; standing:=(s->>'kingdomStanding')::int; aid:=(s->>'kingdomAidDue')::int;
 hunger:=(s->>'dragonHunger')::int; favor:=(s->>'dragonFavor')::int; hoard:=(s->>'dragonHoard')::int; target:=s->>'dragonTarget'; ward:=greatest(0,(s->>'ward')::int-1); production:=s->'lastProduction'; trade:=s->>'lastTrade';
 farm_control:=coalesce(s->>'farmControl','villagers'); mine_control:=coalesce(s->>'mineControl','villagers'); woods_control:=coalesce(s->>'woodsControl','shared');
 road_open:=relations<>'war' AND control='villagers'; farm_open:=farm_control='villagers'; woods_open:=woods_control<>'goblins'; mine_open:=mine_control='villagers';
 -- Daily economy: assign aggregate workers dynamically in response to real shortages.
 IF hour=6 THEN
  kind:='economy'; weather:=CASE WHEN c=1 THEN 'storm' WHEN c=2 THEN 'dry' ELSE 'clear' END;
  foodworkers:=least(w,CASE WHEN food<pop*3 THEN ceil(w*0.8)::int ELSE ceil(w*2.0/3)::int END);
  woodworkers:=least(w-foodworkers,CASE WHEN wood<ore THEN ceil((w-foodworkers)*0.75)::int ELSE ceil((w-foodworkers)*0.6)::int END);
  oreworkers:=w-foodworkers-woodworkers;
  pf:=CASE WHEN farm_open THEN foodworkers*CASE weather WHEN 'storm' THEN 3 WHEN 'dry' THEN 4 ELSE 5 END ELSE foodworkers*2 END;
  pw:=CASE WHEN woods_open THEN woodworkers*3 ELSE woodworkers END;
  po:=CASE WHEN mine_open THEN oreworkers*2 ELSE 0 END; pm:=CASE WHEN woods_open AND d>=4 THEN least(3,woodworkers) ELSE 0 END;
  food:=least(600,food+pf); wood:=least(200,wood+pw); ore:=least(200,ore+po); mana:=least(100,mana+pm); production:=jsonb_build_object('food',pf,'wood',pw,'ore',po,'mana',pm);
  lines:=array_append(lines,format('Workers brought in %s food, %s wood, %s ore and %s mana crystals. Weather: %s.',pf,pw,po,pm,weather));
  IF food<pop THEN morale:=greatest(0,morale-8); IF oth>0 AND d=1 THEN oth:=oth-1; pop:=pop-1; lines:=array_append(lines,'A resident leaves because of hunger.'); END IF; ELSE morale:=least(100,morale+1); END IF;
  food:=greatest(0,food-pop);
  -- Goblin food is constrained too; foraging is worse in dry weather and war.
  gfood:=least(250,gfood+gw*CASE WHEN weather='dry' THEN 2 WHEN relations='war' THEN 2 ELSE 3 END+CASE WHEN farm_control='goblins' THEN 12 ELSE 0 END);
  gwood:=least(100,gwood+ceil(gw/2.0)::int); gore:=least(100,gore+floor(gw/3.0)::int+CASE WHEN mine_control='goblins' THEN 4 ELSE 0 END);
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
  IF relations='peace' AND gfood<gpop*2 AND food>pop*3 AND ggold>=2 THEN amount:=least(12,ggold/2,food-pop*3); food:=food-amount; gfood:=gfood+amount; ggold:=ggold-amount*2; gold:=gold+amount*2; tension:=greatest(0,tension-3); trade:=format('Sold %s food to goblin traders.',amount);
  ELSIF relations='peace' AND gfood<gpop*2 AND food>pop*3 AND gwood>=4 THEN amount:=least(12,food-pop*3); food:=food-amount; gfood:=gfood+amount; gwood:=gwood-4; wood:=least(200,wood+4); tension:=greatest(0,tension-3); trade:=format('Bartered %s food for four goblin timber.',amount); END IF;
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
 -- Goblin motives and diplomacy update every four in-world hours.
 IF hour%4=0 AND gpop>0 AND control='villagers' THEN
  IF gfood<gpop*2 THEN tension:=least(100,tension+5+b); ELSE tension:=greatest(0,tension-2); END IF;
  IF relations='uneasy' THEN ready:=least(100,ready+b);
   IF tension>=45 AND food>=pop*3+12 AND a+b>=8 THEN amount:=least(24,food-pop*3); food:=food-amount; gfood:=gfood+amount; tension:=greatest(0,tension-25); relations:='peace'; phase:='aftermath'; outcome:=coalesce(outcome,'peaceful_treaty'); ready:=0; kind:='treaty'; lines:=array_append(lines,format('The village and goblins agree to peace. Briarwatch shares %s food.',amount));
   ELSIF (tension>=70 AND ready>=30 AND gf>=4) THEN relations:='war'; phase:='siege'; kind:='siege_started'; lines:=array_append(lines,'Food shortages and failed talks drive goblins to besiege Briarwatch.'); END IF;
  ELSIF relations IN ('truce','peace') THEN
   IF tension>=75 AND gf>=4 THEN relations:='uneasy'; phase:='preparing'; ready:=0; lines:=array_append(lines,'Growing shortages strain relations. The treaty is under pressure.'); END IF;
  ELSIF relations='war' AND food>=pop*3+12 AND (gf<=5 OR morale<=40 OR gfood<gpop) AND a+b>=9 THEN amount:=least(24,food-pop*3); food:=food-amount; gfood:=gfood+amount; relations:='peace'; phase:='aftermath'; outcome:=coalesce(outcome,'peaceful_treaty'); tension:=25; ready:=0; kind:='treaty'; lines:=array_append(lines,'Both sides agree to end the siege in exchange for food and peace.');
  END IF;
 END IF;
 -- Battles every four hours at most. Gear, numbers, morale and fortifications matter.
 IF relations='war' AND hour%4=2 THEN
  kind:='battle'; va:=a+f+least(f,gear)+defense/3+morale/25+CASE WHEN ward>0 THEN 2 ELSE 0 END; ga:=b+gf+least(gf,ggear);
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
  IF gf<=2 THEN relations:='truce'; phase:='aftermath'; outcome:=coalesce(outcome,'defenders_victorious'); tension:=30; ready:=0; kind:='war_ended'; lines:=array_append(lines,'The goblin army withdraws. Briarwatch holds.');
  ELSIF f=0 OR defense=0 OR morale=0 THEN relations:='occupation'; phase:='aftermath'; control:='goblins'; outcome:=coalesce(outcome,'goblins_victorious'); kind:='war_ended'; lines:=array_append(lines,'Briarwatch surrenders. Goblins take control.'); END IF;
 END IF;
 -- Kingdom support: only if standing and treasury support a request. Relief arrives after 24 ticks.
 IF relations='war' AND aid IS NULL AND standing>=50 AND gold>=8 AND defense<12 THEN gold:=gold-8; aid:=(n+24)::int; lines:=array_append(lines,'Mara dispatches a paid request for kingdom aid.'); END IF;
 IF aid IS NOT NULL AND n>=aid THEN
   IF control='villagers' AND relations<>'war' THEN gear:=gear+4; food:=least(600,food+24); aid:=null; lines:=array_append(lines,'Kingdom relief arrives on the open road.');
   ELSIF control='goblins' THEN aid:=null; standing:=greatest(0,standing-3); lines:=array_append(lines,'The kingdom cancels the relief convoy after the occupation.');
   ELSIF d>=5 THEN gear:=gear+3; food:=least(600,food+12); aid:=null; lines:=array_append(lines,'A relief party slips through the siege with supplies.');
   ELSE aid:=(n+6)::int; lines:=array_append(lines,'The relief convoy waits outside the blocked road.'); END IF;
 END IF;
 -- Occupation transfers tribute, not free resources; possibility of autonomy with genuine surplus.
 IF control='goblins' AND hour=18 THEN amount:=least(6,food); food:=food-amount; gfood:=gfood+amount; morale:=greatest(0,morale-1); lines:=array_append(lines,format('Occupying goblins collect %s food in tribute.',amount));
  IF gfood>=gpop*3 AND a+b>=10 THEN control:='villagers'; relations:='truce'; tension:=35; kind:='treaty'; lines:=array_append(lines,'The goblins agree to withdraw in exchange for future peaceful trade.'); END IF;
 END IF;
 IF control='goblins' THEN farm_control:='goblins'; mine_control:='goblins'; woods_control:='goblins';
 ELSIF relations IN ('peace','truce') AND (farm_control='goblins' OR mine_control='goblins' OR woods_control='goblins') THEN farm_control:='villagers'; mine_control:='villagers'; woods_control:='shared'; lines:=array_append(lines,'The agreement restores access to the farm, mine and woods.'); END IF;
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

CREATE OR REPLACE FUNCTION world.advance(p_id text,p_now timestamptz DEFAULT clock_timestamp(),p_limit int DEFAULT 672)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE r world.realms%ROWTYPE; s jsonb; result jsonb; events jsonb; due bigint; n bigint; processed int:=0; a int; b int; c int; d int; actual_now timestamptz; was_v2 boolean;
BEGIN
 SELECT * INTO STRICT r FROM world.realms WHERE id=p_id FOR UPDATE;
 actual_now:=least(p_now,clock_timestamp());
 due:=greatest(r.tick,floor(extract(epoch from actual_now-r.started_at)/900)::bigint);
 was_v2:=coalesce(r.state->>'version'='2',false); s:=world.upgrade_state(r.state); n:=r.tick;
 WHILE n<due AND processed<greatest(1,least(p_limit,672)) LOOP
  n:=n+1; processed:=processed+1;
  a:=1+floor(random()*6)::int; b:=1+floor(random()*6)::int; c:=1+floor(random()*6)::int; d:=1+floor(random()*6)::int;
  result:=world.system_tick(s,n,a,b,c,d); s:=result->'state';
  INSERT INTO world.events(realm_id,tick,occurred_at,kind,summary,rolls,state_after)
  VALUES(p_id,n,r.started_at+n*interval '15 minutes',result->>'kind',result->>'summary',jsonb_build_object('village',a,'goblins',b,'weather',c,'event',d),s);
 END LOOP;
 IF processed>0 OR NOT was_v2 OR s<>r.state THEN UPDATE world.realms SET tick=n,state=s WHERE id=p_id; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('tick',e.tick,'at',e.occurred_at,'kind',e.kind,'summary',e.summary,'rolls',e.rolls) ORDER BY e.tick DESC),'[]'::jsonb) INTO events FROM (SELECT * FROM world.events WHERE realm_id=p_id ORDER BY tick DESC LIMIT 40) e;
 RETURN jsonb_build_object('id',p_id,'name',r.name,'startedAt',r.started_at,'tick',n,'state',s,'events',events,'opportunities',world.opportunities(s),'nextAt',r.started_at+(n+1)*interval '15 minutes','serverTime',actual_now,'caughtUp',n>=due,'processed',processed,'worldDay',1+floor((n+7)/24.0)::int,'worldHour',((n+7)%24)::int);
END $$;

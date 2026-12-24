// Procedural adventure RULEBOOK. No quest IDs, titles, premises or objective catalogue.
// The model may compose predicates and select legal action instances. It cannot supply effects/DCs.
export const RULES_VERSION=3;
const clone=x=>structuredClone(x);
const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const n=(s,k)=>Number(s[k]??0);
const names={village:'Briarwatch',farm:'Barleybrook Farm',woods:'Moonbarrow Woods',mine:'Ironhill Mine',road:'East Road',camp:'Goblin camp',peak:'Dragon’s Peak',rift:'Ashen Hollow'};
const links=[['village','farm'],['village','woods'],['village','mine'],['village','road'],['woods','peak'],['woods','rift'],['woods','farm'],['mine','camp'],['mine','road'],['camp','road'],['rift','farm']];
const coords={village:[2,2],farm:[1,3],woods:[1,1],mine:[3,1],road:[4,2],camp:[4,0],peak:[0,0],rift:[0,2]};
const controlKey={village:'control',farm:'farmControl',woods:'woodsControl',mine:'mineControl'};
const bounds={dragonCouriersMissing:[0,2],dragonDeliveries:[0,1000000],herbs:[0,16],mooncaps:[0,16],elfMushrooms:[0,8],elfAid:[0,3],wizardReagents:[0,12],salvage:[0,12],apprenticeMissing:[0,1],goblinFighters:[0,30],forestMonsters:[0,24],roadRaiders:[0,16],missingTravelers:[0,6],riftPressure:[0,12],roadDamage:[0,8],farmBlight:[0,8],defense:[0,25],food:[0,600],wood:[0,200],ore:[0,200],mana:[0,100],gold:[0,100000],dragonHunger:[0,12],dragonFavor:[-10,10],tension:[0,100],morale:[0,100]};
const high=new Set(['dragonDeliveries','herbs','elfMushrooms','elfAid','wizardReagents','defense','food','wood','ore','mana','dragonFavor','morale']);
const low=new Set(['dragonCouriersMissing','apprenticeMissing','goblinFighters','forestMonsters','roadRaiders','missingTravelers','riftPressure','roadDamage','farmBlight','dragonHunger','tension']);
const enumFields={control:['villagers'],farmControl:['villagers'],mineControl:['villagers'],woodsControl:['shared']};
export function geography(input){
 const s={roadDamage:0,farmBlight:0,goblinFront:'camp',...input};
 if(['peace','truce'].includes(s.relations))Object.assign(s,{relations:'uneasy',phase:'preparing',tension:Math.max(40,n(s,'tension')),readiness:0,...(s.outcome==='peaceful_treaty'?{outcome:null}:{})});
 if(!names[s.goblinFront])s.goblinFront='camp';
 const front=s.goblinFront==='camp'?0:cap(s.goblinFrontCount??Math.ceil(n(s,'goblinFighters')/2),0,n(s,'goblinFighters'));
 s.goblinFrontCount=front;
 s.map={nodes:Object.entries(names).map(([id,name])=>({id,name,x:coords[id][0],y:coords[id][1],control:controlKey[id]?s[controlKey[id]]:id==='camp'?'goblins':id==='peak'?'dragon':id==='road'&&s.relations==='war'?'contested':'shared'})),links,units:[{faction:'village guard',at:'village',count:n(s,'warriors')},{faction:'goblin fighters',at:'camp',count:n(s,'goblinFighters')-front},{faction:'goblin fighters',at:s.goblinFront,count:front},{faction:'monsters',at:'woods',count:n(s,'forestMonsters')},{faction:'raiders',at:'road',count:n(s,'roadRaiders')},{faction:'dragon',at:'peak',count:1}],roadBlocked:n(s,'roadDamage')>=4||n(s,'roadRaiders')>=6||s.relations==='war'||s.control==='goblins'};
 return s;
}
export function signals(s){
 const p=n(s,'population'),out=[];
 const add=(condition,fields,causes,impact)=>{if(condition)out.push({fields,causes,impact})};
 add(n(s,'forestMonsters')>0||s.woodsControl==='goblins',['forestMonsters','woodsControl','wood','mana'],['monsters or hostile occupation in woods'],'Wood and crystal production and worker safety');
 add(n(s,'roadRaiders')>0||n(s,'roadDamage')>0||s.relations==='war',['roadRaiders','roadDamage','relations','food','ore','gold'],['road raiders, damage or war'],'Trade and relief access');
 add(n(s,'defense')<18&&(s.relations==='war'||s.relations==='uneasy'||n(s,'forestMonsters')>=8||n(s,'dragonFavor')<0),['defense','wood','tension','relations'],['weak fortifications and external threat'],'Workers need cover; the guard needs protection');
 add(n(s,'food')<p*3||s.farmControl==='goblins'||n(s,'farmBlight')>=3,['food','farmControl','farmBlight','relations'],['limited rations or disrupted farmland'],'Hunger and faction tension');
 add(s.mineControl==='goblins'||n(s,'ore')<8,['mineControl','ore','relations'],['mining access or lack of ore'],'Equipment production');
 add(n(s,'riftPressure')>0,['riftPressure','forestMonsters','mana'],['unstable magical site'],'Creatures can enter woods');
 add(['war','uneasy','occupation'].includes(s.relations),['goblinFighters','control','farmControl','mineControl','woodsControl'],['goblin raiding parties seek food and supplies'],'Defense, autonomy and territory');
 add(n(s,'missingTravelers')>0&&n(s,'roadRaiders')>0,['missingTravelers','roadRaiders','roadDamage'],['travelers captive at raider camp'],'Human safety and travel');
 add(n(s,'dragonHunger')>=(s.dragonConvoyStage?8:5)||n(s,'dragonFavor')<0,['dragonHunger','dragonFavor','forestMonsters','defense'],['hungry or hostile dragon'],'Raids and defense');
 add(s.dragonConvoyStage==='outbound'&&n(s,'dragonConvoyFood')>0&&(n(s,'forestMonsters')>0||n(s,'goblinFighters')>0),['dragonDeliveries','forestMonsters','goblinFighters'],['the dragon’s regular food convoy is traveling through dangerous woods'],'Keep the delivery safe');
 add(n(s,'dragonCouriersMissing')>0,['dragonCouriersMissing','goblinFighters','forestMonsters'],['the dragon’s couriers were intercepted'],'Recover the missing villagers before the dragon grows hungry');
 if(s.loreVersion){
  const forestDanger=n(s,'forestMonsters')>=3||s.woodsControl==='goblins'||(s.goblinFront==='woods'&&n(s,'goblinFighters')>0);
  add(forestDanger&&n(s,'herbs')<12,['herbs','forestMonsters','woodsControl'],['the witch cannot safely forage for healing herbs'],'Healing potion production slows');
  add(forestDanger&&n(s,'elfMushrooms')<6&&n(s,'mooncaps')>0,['elfMushrooms','forestMonsters','woodsControl'],['High Elves are running low on glowing mushrooms'],'The witch loses her trade and the elves are harder to motivate');
  add(n(s,'goblinFighters')>0&&n(s,'elfMushrooms')>=2&&n(s,'elfAid')===0,['elfAid','goblinFighters','elfMushrooms'],['High Elves could provide military aid for mushrooms'],'Goblin raiding pressure');
  add(n(s,'mage')>0&&n(s,'wizardReagents')<9&&(n(s,'salvage')>0||n(s,'dragonFavor')>=1),['wizardReagents','goblinFighters','dragonHunger','dragonFavor'],['the wizard needs rare materials for his experiments and potions'],'Rare full-healing potion production');
  add(n(s,'apprenticeMissing')>0,['apprenticeMissing','goblinFighters','mineControl'],['Torren’s apprentice has not returned from the battlefield near the mine'],'A young apprentice is in danger');
 }
 return out;
}
function distance(from,to){if(from===to)return 0;let seen=new Set([from]),q=[[from,0]];while(q.length){const [a,d]=q.shift();for(const edge of links){const b=edge[0]===a?edge[1]:edge[1]===a?edge[0]:null;if(b&&!seen.has(b)){if(b===to)return d+1;seen.add(b);q.push([b,d+1])}}}return 99}
const set=(s,k,v)=>{s[k]=v};
const delta=(s,k,v)=>{const [lo,hi]=bounds[k]||[0,1e6];s[k]=cap(n(s,k)+v,lo,hi)};
const hostile=s=>n(s,'goblinFighters')>0&&['war','uneasy','occupation'].includes(s.relations)||s.control==='goblins';
function localGoblins(s,at){return (s.map?.units||[]).filter(u=>u.at===at&&u.faction==='goblin fighters').reduce((a,u)=>a+u.count,0)}
function removeGoblins(s,at,hit){
 const total=n(s,'goblinFighters'),front=n(s,'goblinFrontCount');
 delta(s,'goblinFighters',-hit);
 if(at===s.goblinFront&&at!=='camp')s.goblinFrontCount=Math.max(0,front-hit);
 else s.goblinFrontCount=Math.min(front,n(s,'goblinFighters'));
}
export function alerted(q,a){
 const faction=t=>['roadRaiders','missingTravelers'].includes(t)?'bandits':t;
 return !!q?.history?.some(h=>{const [verb,at,target]=h.action.split(':');return at===a.at&&faction(target)===faction(a.target)&&['fight','ambush','intimidate','attack','ward','liberate','bargain'].includes(verb)});
}
function localDanger(s,at){return (at==='woods'?Math.ceil(n(s,'forestMonsters')/4):at==='road'?Math.ceil(n(s,'roadRaiders')/3):at==='rift'?Math.ceil(n(s,'riftPressure')/4):at==='peak'?Math.ceil(n(s,'dragonHunger')/4):0)+(hostile(s)?Math.ceil(localGoblins(s,at)/3):0)}
function localEnemies(s,at){return (at==='woods'?n(s,'forestMonsters'):at==='road'?n(s,'roadRaiders'):0)+(hostile(s)?localGoblins(s,at):0)}
function transfer(s,from,to,amount){delta(s,from,-amount);delta(s,to,amount)}
function updateAfter(s){if(n(s,'roadRaiders')===0&&n(s,'missingTravelers')>0)set(s,'missingTravelers',0);return geography(s)}
function changes(before,after){return Object.fromEntries(Object.keys(after).filter(k=>typeof after[k]!=='object'&&before[k]!==after[k]).map(k=>[k,{before:before[k],after:after[k]}]))}
// Parameterized action instances; their effects are derived from the state. Action labels are mechanical descriptions, not quests.
export function legalActions(input,player,location='village',power){
 const s=geography(input),a=[],weather=s.weather==='storm'?2:0;
 const hitsFor=(verb,k)=>power&&['fight','ambush','ward'].includes(verb)?Math.max(1,Math.floor((power-1)/3)+1+(verb==='fight'?1:0)+(player.party?.length||0)):k;
 const add=(verb,at,target,skill,dc,risk,meaning,fn)=>{
  if(distance(location,at)>3)return;const next={...s};fn(next);const after=updateAfter(next);const effect=changes(s,after);if(!Object.keys(effect).length)return;
  a.push({id:[verb,at,target].join(':'),verb,at,target,skill,dc:cap(Math.round(dc)-(skill==='might'&&['fight','attack'].includes(verb)&&player.equipment?.includes('Tempered weapon')?1:0),4,20),risk:Math.max(0,risk-(player.party?.some(x=>x.id==='guards'||x.id==='witch')?1:0)-(risk>0&&player.equipment?.includes('Forged armor')?1:0)),meaning,effect,gearBonus:skill==='might'&&['fight','attack'].includes(verb)&&player.equipment?.includes('Tempered weapon')?1:0,...(target==='goblinFighters'?{localCount:localGoblins(s,at)}:{})});
 };
 // Reusable combat/stealth against actual groups. Effect sizes are bounded by their population.
 for(const [at,field,group] of [['woods','forestMonsters','forest monsters'],['road','roadRaiders','raiders']]){
  const count=n(s,field);if(count<1)continue;
  for(const [verb,skill,k,risk] of [['fight','might',3,4],['ambush','wits',2,2],['intimidate','presence',count<=3?count:Math.ceil(count/2),3]]){

   add(verb,at,field,skill,8+Math.ceil(count/3)+weather+(verb==='intimidate'?3:verb==='ambush'?-2:3),risk,verb+' '+group,x=>delta(x,field,-hitsFor(verb,k)));
  }
  if(s.mage>0&&n(s,'mana')>=2&&at==='woods'&&(player.className==='Mage'||player.party?.some(p=>p.id==='wizard')||!s.dragonConvoyStage))add('ward',at,field,'wits',8+Math.ceil(count/4),0,'Drive creatures off with a magical ward',x=>{delta(x,'mana',-2);delta(x,field,-4)});
 }
 for(const [at,key] of Object.entries(controlKey)){
  if(at==='village'||s[key]!=='goblins'||s.control!=='villagers')continue;
  for(const [verb,skill,risk] of [['attack','might',4],['infiltrate','wits',3]]){
   if(verb==='attack'&&n(s,'warriors')<1)continue;
   add(verb,at,key,skill,11+Math.ceil(localGoblins(s,at)/2),risk,verb+' occupying forces at '+names[at],x=>{set(x,key,at==='woods'?'shared':'villagers');if(n(x,'goblinFighters')>0){removeGoblins(x,at,1);delta(x,'goblinInjured',1)}});
  }
 }
 // Protect NPC work. Ordinary labor isn't a player action; concrete danger and available workers/materials are prerequisites.
 const guard=(at,target,need,cost,action,fn)=>{const danger=localDanger(s,at);if(need&&danger>0&&n(s,'workers')>0)add('protect',at,target,'might',8+localEnemies(s,at)+weather,3,action,fn)};
 guard('village','defense',n(s,'defense')<25&&n(s,'wood')>=2&&n(s,'craftsmen')>0,2,'Guard builders while they repair barricades',x=>{delta(x,'wood',-2);delta(x,'defense',2)});
 // Village can be threatened by nearby forest or unsettled war parties even when none are inside its walls.
 if(n(s,'defense')<25&&n(s,'wood')>=2&&n(s,'craftsmen')>0&&localDanger(s,'village')===0&&(hostile(s)||s.relations==='uneasy'&&n(s,'goblinFighters')>0&&n(s,'tension')>=35||n(s,'forestMonsters')>=8||n(s,'dragonFavor')<0))
  add('protect','village','defense','might',10+weather,3,'Guard builders while they repair barricades',x=>{delta(x,'wood',-2);delta(x,'defense',2)});
 guard('woods','wood',s.woodsControl!=='goblins'&&n(s,'wood')<200,0,'Escort timber workers through dangerous woods',x=>delta(x,'wood',6));
 guard('woods','mana',s.woodsControl!=='goblins'&&n(s,'mana')<100,0,'Protect crystal gatherers in dangerous woods',x=>delta(x,'mana',2));
 guard('farm','food',s.farmControl==='villagers'&&n(s,'food')<600,0,'Defend farmers while they bring in the harvest',x=>delta(x,'food',Math.max(2,10-n(s,'farmBlight'))));
 guard('mine','ore',s.mineControl==='villagers'&&n(s,'ore')<200,0,'Escort miners past the hostile patrols',x=>delta(x,'ore',4));
 if(n(s,'roadDamage')>0&&n(s,'craftsmen')>0&&n(s,'wood')>=2&&s.control==='villagers')add('protect','road','roadDamage','might',9+localEnemies(s,'road')+weather,localDanger(s,'road')>0?3:1,'Guide and protect the crew repairing the damaged road',x=>{delta(x,'wood',-2);delta(x,'roadDamage',-2)});
 if(n(s,'roadDamage')>0&&n(s,'craftsmen')>0&&n(s,'wood')>=2&&s.control==='villagers')add('survey','road','roadDamage','wits',8+Math.ceil(localEnemies(s,'road')/2)+weather,localDanger(s,'road')>0?2:0,'Scout a safe route for the road repair crew',x=>{delta(x,'wood',-2);delta(x,'roadDamage',-1)});
 if(n(s,'merchants')>0&&n(s,'gold')>=4&&n(s,'food')<n(s,'population')*3&&s.relations!=='war'&&n(s,'roadDamage')<4&&n(s,'roadRaiders')>0)add('escort','road','food','wits',9+localEnemies(s,'road'),3,'Escort a merchant convoy importing rations',x=>{const k=Math.min(6,Math.floor(n(x,'gold')/2),600-n(x,'food'));delta(x,'gold',-k*2);delta(x,'food',k)});
 if(n(s,'missingTravelers')>0&&n(s,'roadRaiders')>0){
  add('liberate','road','missingTravelers','wits',9+localEnemies(s,'road'),3,'Free captives from the raider camp',x=>delta(x,'missingTravelers',-2));
  if(n(s,'gold')>=4)add('bargain','road','missingTravelers','presence',9+localDanger(s,'road'),2,'Negotiate captive release',x=>{transfer(x,'gold','raiderLoot',4);delta(x,'missingTravelers',-2)});
 }
 if(n(s,'riftPressure')>0){
  if(n(s,'mana')>=2&&s.mage>0)add('bind','rift','riftPressure','wits',6+Math.ceil(n(s,'riftPressure')/4),1,'Use the mage’s crystals to bind the rift',x=>{delta(x,'mana',-2);delta(x,'riftPressure',-8)});
  if(s.mage>0)add('unweave','rift','riftPressure','wits',8+Math.ceil(n(s,'riftPressure')/4),2,'Follow the wizard’s instructions to undo the binding runes',x=>delta(x,'riftPressure',-6));
  else add('unweave','rift','riftPressure','wits',10+Math.ceil(n(s,'riftPressure')/4),2,'Untangle the runes on the magical anchors',x=>delta(x,'riftPressure',-6));
  add('disrupt','rift','riftPressure','might',9+Math.ceil(n(s,'riftPressure')/4),3,'Disrupt the magical anchors',x=>delta(x,'riftPressure',-6));
 }
 // Goblins are hostile raiders, never treaty partners. The player can drive off actual fighters.
 for(const at of new Set(['camp',s.goblinFront])){
  const count=localGoblins(s,at);if(count<1)continue;
  for(const [verb,skill,hits,risk] of [['fight','might',3,4],['ambush','wits',2,3],['intimidate','presence',count<=3?count:Math.ceil(count/2),3]])add(verb,at,'goblinFighters',skill,9+Math.ceil(count/3)+weather+(verb==='ambush'?-3:verb==='intimidate'?2:3),risk,verb+' goblin raiders at '+names[at],x=>{const hit=Math.min(count,hitsFor(verb,hits));removeGoblins(x,at,hit);if(verb==='intimidate'){delta(x,'goblinWorkers',hit)}else{delta(x,'goblinInjured',Math.max(0,hit-1));x.goblins=n(x,'goblins')-Math.min(1,hit)}});
 }
 if(s.control==='goblins'&&n(s,'goblinFighters')<=n(s,'warriors')+2)add('attack','village','control','might',12+Math.ceil(n(s,'goblinFighters')/2),4,'Drive the occupying goblins out of Briarwatch',x=>{set(x,'control','villagers');set(x,'farmControl','villagers');set(x,'mineControl','villagers');set(x,'woodsControl','shared');set(x,'relations','uneasy');set(x,'phase','preparing');set(x,'goblinFront','camp')});
 if(s.loreVersion){
  const danger=localEnemies(s,'woods'),woodsThreat=danger>0||s.woodsControl==='goblins';
  if(woodsThreat&&s.woodsControl!=='goblins'&&n(s,'herbs')<12)add('protect','woods','herbs','might',8+danger+weather,3,'Protect the witch while she gathers healing herbs',x=>delta(x,'herbs',4));
  if(n(s,'elfMushrooms')<6&&n(s,'mooncaps')>0&&s.woodsControl!=='goblins'&&woodsThreat){
   add('recover','woods','elfMushrooms','wits',8+danger+weather,3,'Recover glowing mushrooms from the dangerous woods for the High Elves',x=>{const k=Math.min(3,n(x,'mooncaps'));delta(x,'mooncaps',-k);delta(x,'elfMushrooms',k)});
   add('protect','woods','elfMushrooms','might',8+danger+weather,3,'Escort the witch to gather mushrooms for the High Elves',x=>{const k=Math.min(3,n(x,'mooncaps'),Math.floor(n(x,'elfGold')/3));delta(x,'mooncaps',-k);delta(x,'elfMushrooms',k);transfer(x,'elfGold','witchGold',k*3)});
  }
  if(n(s,'elfMushrooms')>=2&&n(s,'elfAid')===0&&n(s,'goblinFighters')>0){
   const at=localGoblins(s,s.goblinFront)>0?s.goblinFront:'camp',count=localGoblins(s,at);
   if(count>0)add('enlist','village','elfAid','presence',9,1,'Convince the High Elves to scatter a goblin raiding party',x=>{delta(x,'elfMushrooms',-2);delta(x,'elfAid',2);const hit=Math.min(6,count);removeGoblins(x,at,hit);delta(x,'goblinWorkers',hit)});
  }
  if(n(s,'mage')>0&&n(s,'wizardReagents')<9){
   const site=n(s,'goblinFighters')>0?(s.goblinFront==='village'?'camp':s.goblinFront):'mine';
   if(n(s,'salvage')>0)add('recover',site,'wizardReagents','wits',8+localDanger(s,site),localDanger(s,site)>0?3:1,'Search the old battlefield for enchanted salvage',x=>{const k=Math.min(3,n(x,'salvage'));delta(x,'salvage',-k);delta(x,'wizardReagents',k)});
   if(n(s,'dragonFavor')>=1&&(!s.dragonConvoyStage||n(s,'dragonHunger')<=5))add('request','peak','wizardReagents','presence',9+Math.floor(n(s,'dragonHunger')/3)-Math.floor(n(s,'dragonFavor')/3),2,'Ask the dragon for a shed scale',x=>{delta(x,'wizardReagents',2);delta(x,'dragonFavor',-1)});

  }
  if(n(s,'apprenticeMissing')>0){
   add('rescue','mine','apprenticeMissing','wits',10+localGoblins(s,'mine'),3,'Find Torren’s missing apprentice and guide him home',x=>delta(x,'apprenticeMissing',-1));
   add('escort','mine','apprenticeMissing','might',11+localGoblins(s,'mine'),4,'Lead a guard patrol to bring Torren’s apprentice home',x=>delta(x,'apprenticeMissing',-1));
  }
 }
 if(s.dragonConvoyStage==='outbound'&&n(s,'dragonConvoyFood')>0&&(n(s,'forestMonsters')>0||n(s,'goblinFighters')>0)){
  for(const [verb,skill,risk,label] of [['escort','might',3,'Protect the dragon’s food convoy'],['survey','wits',2,'Scout a safe route for the dragon’s food convoy']])add(verb,'woods','dragonDeliveries',skill,8+localDanger(s,'woods'),risk,label,x=>{delta(x,'dragonDeliveries',1);set(x,'dragonHunger',0);delta(x,'dragonFavor',1);Object.assign(x,{dragonConvoyStage:'idle',dragonConvoyFood:0,dragonConvoyGuards:0,dragonConvoyDue:0,dragonConvoyCaptor:'',dragonTarget:'none'});});
 }
 if(n(s,'dragonCouriersMissing')>0){
  const at=s.dragonConvoyCaptor==='goblins'?'camp':'woods';
  for(const [verb,skill,risk,label] of [['rescue','wits',3,'Find the missing dragon couriers'],['escort','might',4,'Lead the rescue party to the missing couriers']])add(verb,at,'dragonCouriersMissing',skill,8+localDanger(s,at),risk,label,x=>Object.assign(x,{dragonCouriersMissing:0,dragonConvoyStage:'idle',dragonConvoyFood:0,dragonConvoyGuards:0,dragonConvoyDue:0,dragonConvoyCaptor:''}));
 }
 if(n(s,'dragonHunger')>0||n(s,'dragonFavor')<0){
  if(n(s,'dragonHunger')>=(s.dragonConvoyStage?8:1)&&n(s,'food')>=8&&(s.dragonConvoyStage!=='outbound'||n(s,'dragonHunger')>=12))add('offer','peak','food','presence',9+Math.floor(n(s,'dragonHunger')/3)-Math.floor(n(s,'dragonFavor')/3),3,'Negotiate food tribute with the dragon',x=>{delta(x,'food',-8);delta(x,'dragonHunger',s.dragonConvoyStage?-12:-3);delta(x,'dragonFavor',1)});
  if(n(s,'forestMonsters')>=3&&n(s,'dragonHunger')>0)add('persuade','peak','forestMonsters','presence',12+Math.floor(n(s,'dragonHunger')/3)-Math.floor(n(s,'dragonFavor')/2),4,'Persuade the dragon to hunt the monster pack',x=>{const prey=n(x,'forestMonsters');delta(x,'forestMonsters',-prey);delta(x,'dragonHunger',s.dragonConvoyStage?-Math.min(12,prey*2):-3);delta(x,'dragonFavor',1)});
  if(n(s,'dragonFavor')<0&&n(s,'dragonHunger')<=4&&n(s,'gold')>=3)add('offer','peak','gold','presence',9-n(s,'dragonFavor'),2,'Offer treasure for safe passage',x=>{transfer(x,'gold','dragonHoard',3);delta(x,'dragonFavor',2)});
 }
 return a;
}
export function met(s,objective){return objective.op==='eq'?s[objective.field]===objective.value:objective.op==='gte'?n(s,objective.field)>=objective.value:n(s,objective.field)<=objective.value}
export const achieved=(s,q)=>q.conditions.every(c=>met(s,c));
function metric(s,c){if(met(s,c))return 0;if(c.op==='eq')return 1;return Math.abs(n(s,c.field)-c.value)/Math.max(1,Math.abs(c.baseline-c.value))}
function simulate(s,action){const next={...s};for(const [k,v] of Object.entries(action.effect))next[k]=v.after;return geography(next)}
function finishSafeRoad(next,action,conditions){const goal=conditions.find(c=>c.field==='roadDamage'&&!met(next,c));if(action.at!=='road'||!['roadRaiders','goblinFighters'].includes(action.target)||!goal||localEnemies(next,'road')!==0||next.control!=='villagers'||n(next,'craftsmen')<1)return 0;const repairs=Math.min(Math.ceil((n(next,'roadDamage')-goal.value)/2),Math.floor(n(next,'wood')/2));if(repairs>0){delta(next,'wood',-repairs*2);delta(next,'roadDamage',-repairs*2);}return repairs;}
// Search from the actual snapshot using the same rules. Prevent impossible or ungrounded AI objectives.
function reachable(s,p,conditions,location='village',budget=6){
 let beam=[{s,location}],seen=new Set();const score=x=>conditions.reduce((a,c)=>a+metric(x,c),0);
 for(let step=0;step<=budget;step++){
  if(beam.some(x=>conditions.every(c=>met(x.s,c))))return true;
  if(step===budget)break;
  const next=[];
  for(const x of beam)for(const a of legalActions(x.s,p,x.location)){
   const world=simulate(x.s,a);finishSafeRoad(world,a,conditions);const key=JSON.stringify(Object.keys(world).filter(k=>typeof world[k]!=='object').sort().map(k=>world[k]))+a.at;
   if(seen.has(key))continue;seen.add(key);next.push({s:world,location:a.at,score:score(world)});
  }
  beam=next.sort((a,b)=>a.score-b.score).slice(0,8);if(!beam.length)break;
 }
 return false;
}
export function conditionHints(s,available){
 const relevant=new Set(signals(s).flatMap(x=>x.fields)),hints=[];
 for(const a of available)for(const [field,effect] of Object.entries(a.effect)){
  if(!relevant.has(field))continue;
  const op=enumFields[field]?.includes(effect.after)?'eq':high.has(field)&&effect.after>effect.before?'gte':low.has(field)&&effect.after<effect.before?'lte':null;
  if(!op)continue;const item={field,op,value:effect.after};
  if(!hints.some(h=>h.field===field&&h.op===op&&h.value===item.value))hints.push(item);
 }
 if(n(s,'riftPressure')>0&&available.some(a=>a.target==='riftPressure')&&!hints.some(h=>h.field==='riftPressure'&&h.value===0))hints.push({field:'riftPressure',op:'lte',value:0});
 return hints;
}
export function validateQuest(s,p,proposal,location='village'){
 if(!proposal||typeof proposal.title!=='string'||!proposal.title.trim()||typeof proposal.premise!=='string'||!proposal.premise.trim()||!Array.isArray(proposal.conditions)||proposal.conditions.length<1||proposal.conditions.length>3)throw Error('A quest needs a title, premise and 1–3 conditions.');
 const relevant=new Set(signals(s).flatMap(x=>x.fields));
 const conditions=proposal.conditions.map(c=>{
  if(!c||typeof c.field!=='string'||!relevant.has(c.field))throw Error('Objective is not grounded in a current world problem.');
  if(enumFields[c.field]){if(c.op!=='eq'||!enumFields[c.field].includes(c.value))throw Error('Invalid objective comparison.')}
  else{if(!Number.isInteger(c.value)||!bounds[c.field]||c.value<bounds[c.field][0]||c.value>bounds[c.field][1]||(!high.has(c.field)&&!low.has(c.field))||c.op!==(high.has(c.field)?'gte':'lte'))throw Error('Invalid numeric objective.')}
  if(met(s,c))throw Error('Objective is already achieved.');
  return {field:c.field,op:c.op,value:c.value,baseline:s[c.field]};
 });
 if(new Set(conditions.map(c=>c.field)).size!==conditions.length)throw Error('Duplicate objectives.');
 if(!reachable(s,p,conditions,location,6))throw Error('Objective cannot be reached using current rules in six successful actions.');
 return {rulesVersion:3,title:proposal.title.trim().slice(0,100),premise:proposal.premise.trim().slice(0,240),conditions,status:'active',turn:0,limit:10,reward:8,xpReward:50,history:[]};
}
export function viableActions(s,p,q,location='village'){
 if(q.status!=='active'||achieved(s,q))return [];
 const score=x=>q.conditions.reduce((a,c)=>a+metric(x,c),0);
 const fields=new Set(q.conditions.map(c=>c.field));
 for(const signal of signals(s))if(signal.fields.some(f=>fields.has(f)))for(const f of signal.fields)fields.add(f);
 const all=legalActions(s,p,location).filter(a=>(a.verb!=='ambush'||!alerted(q,a))&&(a.verb!=='offer'||a.at!=='peak'||q.conditions.some(c=>['dragonHunger','dragonFavor'].includes(c.field))||q.conditions.some(c=>c.field==='forestMonsters')&&n(s,'dragonHunger')>=5&&n(s,'forestMonsters')>=3&&location==='peak')).map(a=>({...a,progress:score(s)-score(simulate(s,a))})).filter(a=>a.progress>0||(['herbs','elfMushrooms','elfAid','wizardReagents','apprenticeMissing'].includes(a.target)?(a.target==='elfMushrooms'&&q.conditions.some(c=>c.field==='elfAid')||a.target==='elfAid'&&q.conditions.some(c=>c.field==='goblinFighters')):Object.keys(a.effect).some(k=>fields.has(k)))).sort((a,b)=>b.progress-a.progress);
 const last=q.history?.at(-1), failed=last&&!last.success&&all.find(a=>a.id===last.action);
 // Only suspend an approach if another action can make progress. Never create a dead end.
 if(failed?.target==='riftPressure')return all;
 if(failed&&all.filter(a=>a.id!==failed.id&&a.progress>0).length>=2)return all.filter(a=>a.id!==failed.id);
 if(failed) return all.map(a=>a.id===failed.id?{...a,dc:Math.min(20,a.dc+2),retryPenalty:2}:a);
 return all;
}
const storyNumber=n=>({0:'none',1:'one',2:'two',3:'three',4:'four',5:'five',6:'six',7:'seven',8:'eight',9:'nine',10:'ten'})[n]||String(n);
function resultLine(before,after,a){
 const f=a.target,k=a.verb,count=(key)=>Math.max(0,n(before,key)-n(after,key));
 if(f==='dragonDeliveries')return 'You lead the couriers safely to the mountain. The dragon eats her fill, and the delivery party returns unharmed.';
 if(f==='dragonCouriersMissing')return 'You find the missing couriers and bring them safely home.';
 if(f==='apprenticeMissing')return 'You find Torren’s apprentice and guide him safely back to the village.';
 if(f==='elfAid')return 'The High Elves agree to help. Their arrows scatter the goblin fighters.';
 if(f==='elfMushrooms')return k==='protect'?'You keep watch while the witch gathers the glowing mushrooms. Together you deliver them to the delighted High Elves.':'You gather the glowing mushrooms and deliver them to the delighted High Elves.';
 if(f==='herbs')return 'The witch makes it back with the herbs she needs for her potions.';
 if(f==='wizardReagents')return k==='request'?'The dragon lets you take a shed scale. The wizard is delighted with what you bring him.':k==='trade'?'The dragon accepts your meal and gives you a shed scale in return.':'You find enchanted salvage among the wreckage and bring it back to the wizard.';
 if(f==='goblinFighters')return (k==='intimidate'?'The goblins scatter and give up fighting.':'You drive back the goblin fighters.')+' '+(localGoblins(after,a.at)?'The rest hold their ground.':'The immediate area is clear.')+(n(after,f)&&!localGoblins(after,a.at)?' Other goblin fighters remain elsewhere.':'');
 if(f==='roadRaiders'||f==='forestMonsters'){
  const what=f==='roadRaiders'?'raiders':'creatures',left=n(after,f);
  if(k==='persuade')return 'The dragon agrees to hunt and drives off '+storyNumber(count(f))+' creatures. '+(left?'More remain in the woods.':'The pack is gone.');
  return 'You drive back the '+what+'. '+(left?'Others remain nearby.':'The area is clear of them.');
 }
 if(f==='missingTravelers')return 'You secure the release of '+storyNumber(count(f))+' captive '+(count(f)===1?'traveler.':'travelers.')+(n(after,f)?' Others are still captive.':' No captives remain.');
 if(f==='riftPressure'){
  const act=k==='disrupt'?'Your blow shatters the anchor’s binding magic.':k==='unweave'?'You trace the runes in reverse. Their light fades.':'The crystals flare and the magic bends inward.';
  return act+' '+(n(after,f)>0?'The rift shrinks, but unstable magic still spills through.':'The tear closes with a final flash. Ashen Hollow falls silent.');
 }
 if(f==='defense')return 'You keep the danger at bay while the builders strengthen the barricades.';
 if(f==='roadDamage')return (k==='survey'?'You find a safer way across the damaged road and guide the crew through.':'You keep watch while the crew works.')+' '+(n(after,f)>0?'They repair part of the road.':'The crew finishes repairing the road.');
 if(k==='protect')return 'The workers make it through safely and deliver their supplies.';
 if(k==='escort')return 'The merchant convoy reaches safety and delivers purchased food.';

 if(f==='control'||f.endsWith('Control'))return 'The hostile force withdraws from the location. The villagers regain access.';
 if(a.at==='peak')return 'The dragon accepts your offer. She accepts the food and lets you leave unharmed.';
 return 'Your attempt succeeds.';
}
export function checkFor(player,action){
 const main=player.mainSkill||Object.keys(player.skills||{}).sort((a,b)=>n(player.skills,b)-n(player.skills,a))[0],levelBonus=action.skill===main?Math.min(3,Math.floor((player.level-1)/2)):0;const modifier=cap(n(player.skills,action.skill)+levelBonus+(player.party||[]).filter(x=>x.skills.includes(action.skill)).length,0,10),dc=action.dc;
 return {modifier,gearBonus:action.gearBonus||0,levelBonus:Math.max(0,modifier-n(player.skills,action.skill)),dc,target:cap(dc-modifier,2,20),skill:action.skill,risk:action.risk};
}
export function damageDieFor(player,action){
 if(!['fight','ambush','ward','attack'].includes(action.verb))return null;
 const die=player.className==='Mage'?12:player.className==='Warrior'?10:player.className==='Ranger'?(player.ammo>0?8:4):player.className==='Rogue'?6:4;
 return player.equipment?.includes('Tempered weapon')?Math.min(12,die+2):die;
}
export function resolveAction(input,player,quest,actionId,roll,location='village',lockedCheck,randomDie){

 const s=geography(input),p=clone(player),q=clone(quest);if(q.status!=='active')throw Error('This adventure has ended.');
 if(actionId==='abandon'){q.status='abandoned';return {state:s,player:p,quest:q,location:'village',outcome:{message:location==='village'?'You decline the assignment. Mara nods and lets you go.':'You pull back and return to Mara without completing the objective.',abandoned:true,declined:location==='village',dice:null,changes:{}}}}
 if(achieved(s,q)){q.status='resolved';return {state:s,player:p,quest:q,location:'village',outcome:{message:'The objective has already been achieved by the world.',dice:null,changes:{}}}}
 const a=legalActions(s,p,location).find(a=>a.id===actionId);if(!a)throw Error('Action is no longer possible.');
 if(!Number.isInteger(roll)||roll<1||roll>20)throw Error('Choose a valid D20 result.');
 const check=lockedCheck?.id===a.id&&lockedCheck.rollCheck?lockedCheck.rollCheck:checkFor(p,lockedCheck?.id===a.id?lockedCheck:a),mod=check.modifier,success=roll!==1&&(roll===20||roll+mod>=check.dc);
 let next=s,message;q.turn++;
 const damageDie=damageDieFor(p,a);
 const combat=!!damageDie;
 const power=success&&combat&&randomDie?randomDie(damageDie):null;
 const resolved=power?legalActions(s,p,location,power).find(x=>x.id===a.id)||a:a;
 if(combat&&p.className==='Ranger'&&p.ammo>0)p.ammo--;

 if(success){next=simulate(s,resolved);message=resultLine(s,next,a);
  const repairs=finishSafeRoad(next,a,q.conditions);if(repairs>0){message+=' With the danger gone, the crew finishes '+(met(next,q.conditions.find(c=>c.field==='roadDamage'))?'the agreed repairs.':'what repairs they can with the available timber.');}
 }else{const injury=check.risk&&randomDie?Math.min(check.risk,randomDie(check.risk<=4?4:6)):check.risk;p.hp=Math.max(0,p.hp-injury);message=({request:'The dragon refuses your request.',trade:'The dragon refuses the exchange.',recover:'You cannot recover the materials safely this time.',rescue:'You cannot reach the apprentice safely yet.',enlist:'The elves laugh off your request for now.',fight:'The enemy holds its ground and strikes back.',ambush:'The enemy spots your approach and strikes back.',intimidate:'The enemy refuses to back down and attacks.',ward:'The shield protects you, but the creatures refuse to retreat.',protect:'The threat breaks past you; the workers cannot finish their task.',escort:'The convoy cannot get through the danger.',liberate:'The guards stop your rescue attempt.',bargain:'The raiders refuse your offer.',offer:'The dragon refuses your offer.',persuade:'The dragon refuses to hunt.',bind:'The magic resists the crystals.',disrupt:'The magical anchors hold.',unweave:'The runes flare before you can undo them.',survey:'The crew cannot safely follow the route you found.',attack:'The hostile forces hold their position.',infiltrate:'The hostile forces spot you.'}[a.verb]||'Your attempt does not work.')+(check.risk?' You are hurt.':'')}
 const climax=success?message:null;let knockedOut=false,goldLost=0,payout=null;
 if(p.hp===0){q.status='failed';knockedOut=true;goldLost=Math.ceil(p.gold/2);p.gold-=goldLost;if(goldLost){if(a.target==='roadRaiders'||a.target==='missingTravelers')delta(next,'raiderLoot',goldLost);else if(a.target==='goblinFighters'||a.target.endsWith('Control')||a.target==='control')delta(next,'goblinGold',goldLost);else if(a.at==='peak')delta(next,'dragonHoard',goldLost);}message+=' You collapse and are brought back to Briarwatch. '+(goldLost?'You lose '+goldLost+' gold during the defeat.':'You have no gold to lose.');}
 else if(achieved(next,q)){q.status='completed';const pay=Math.max(8,q.reward||0);if(!q.rewardReserved)delta(next,'gold',-Math.min(pay,n(next,'gold')));payout={promised:pay,paid:pay};p.gold+=pay;p.xp+=q.xpReward+Math.min(50,q.history.filter(h=>h.success).length*10);const oldLevel=p.level;p.level=1+Math.floor(p.xp/100);if(p.level>oldLevel){const gain=2*(p.level-oldLevel);p.maxHp+=gain;p.hp=Math.min(p.maxHp,p.hp+gain);}message+=' You return to Mara. The objective is complete. Mara rewards you for your help.';}
 q.history.push({action:a.id,success,changes:changes(s,next)});
 return {state:geography(next),player:p,quest:q,location:q.status==='active'?a.at:'village',outcome:{message,climax:q.status==='completed'?climax:null,damageDice:power?{die:damageDie,roll:power}:undefined,dice:{roll,modifier:mod,dc:check.dc,target:check.target,success},knockedOut,goldLost,payout,encounter:a.target==='goblinFighters'?{before:localGoblins(s,a.at),removed:localGoblins(s,a.at)-localGoblins(geography(next),a.at),remaining:localGoblins(geography(next),a.at),total:n(next,'goblinFighters')}:(['roadRaiders','forestMonsters'].includes(a.target)?{before:n(s,a.target),removed:n(s,a.target)-n(next,a.target),remaining:n(next,a.target)}:undefined),changes:changes(s,next)}};
}

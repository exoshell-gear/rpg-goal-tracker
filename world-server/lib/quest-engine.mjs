// Shared deterministic rules. Only server-owned state is authoritative in production.
export const VERSION=2;
const copy=x=>JSON.parse(JSON.stringify(x));
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const num=(s,k)=>Number(s[k]??0);
const active=q=>q?.status==='active';
const hostile=s=>s.relations==='war'||s.control==='goblins';
const road=s=>!hostile(s)&&s.merchants>0;
const woods=s=>s.woodsControl!=='goblins';
const village=s=>s.control==='villagers';
const stockCaps={food:600,wood:200,ore:200,mana:100,defense:25,forestMonsters:24,roadRaiders:16,riftPressure:12,missingTravelers:6};
const titles={food:'Feed Briarwatch',farm:'Recover Barleybrook Farm',mine:'Recover Ironhill Mine',defense:'Strengthen the barricades',dragon:'Appease the dragon',peace:'Seek peace with the goblins',medicine:'Aid the wounded',gear:'Equip the guard',wood:'Gather timber',ore:'Secure ore',mana:'Gather mana crystals'};
export function newPlayer(){return {hp:12,maxHp:12,xp:0,gold:0,level:1,equipment:['Travel gear'],skills:{might:1,wits:1,presence:1}}}
export function goals(s){
 const g=[];
 const add=(id,title,need,target,priority)=>{if(need)g.push({id,title,target,priority:Math.round(priority)})};
 const p=num(s,'population');
 add('rescue','Rescue the missing travelers',num(s,'missingTravelers')>0&&num(s,'roadRaiders')>0,0,91+num(s,'missingTravelers'));
 add('forest','Hunt the Moonbarrow monsters',num(s,'forestMonsters')>=4,Math.min(3,num(s,'forestMonsters')-3),55+num(s,'forestMonsters')*3);
 add('road','Drive off the East Road raiders',num(s,'roadRaiders')>=4,Math.min(2,num(s,'roadRaiders')-2),55+num(s,'roadRaiders')*4);
 add('rift','Seal the rift at Ashen Hollow',num(s,'riftPressure')>=4,1,55+num(s,'riftPressure')*4);
 add('farm','Liberate Barleybrook Farm',s.farmControl==='goblins'&&village(s),1,65+(s.food<p*3?25:0));
 add('mine','Liberate Ironhill Mine',s.mineControl==='goblins'&&village(s),1,55+(s.ore<8?20:0));
 add('dragon','Parley with the dragon',s.dragonHunger>=5||s.dragonFavor<0,Math.max(0,Math.min(4,s.dragonHunger-2)),50+s.dragonHunger*3);
 add('peace','Broker peace with the goblins',['uneasy','war','occupation'].includes(s.relations)&&s.goblins>0,1,40+s.tension/2);
 return g.sort((a,b)=>b.priority-a.priority);
}
export function achieved(s,q){
 switch(q.id){
 case 'forest':return num(s,'forestMonsters')<=q.target;
 case 'road':return num(s,'roadRaiders')<=q.target;
 case 'rift':return num(s,'riftPressure')<=q.target;
 case 'rescue':return num(s,'missingTravelers')===0;
 case 'farm':return s.farmControl==='villagers';
 case 'mine':return s.mineControl==='villagers';
 case 'peace':return ['peace','truce'].includes(s.relations)&&village(s);
 case 'dragon':return s.dragonHunger<=q.target&&s.dragonFavor>=0;
 case 'medicine':return s.injured<=q.target;
 default:return num(s,q.id==='gear'?'equipment':q.id)>=q.target;
 }
}
export function start(s,p,id){
 if(p.hp<=0)throw Error('Recover before starting another quest.');
 const goal=goals(s).find(g=>g.id===id); if(!goal)throw Error('That opportunity is no longer available.');
 const q={...goal,rulesVersion:VERSION,status:'active',turn:0,limit:8,reward:Math.min(8,Math.max(0,s.gold)),xpReward:50,last:'',history:[]};
 if(!actions(s,p,q).length)throw Error('No viable approach exists right now.');
 return q;
}
// Legal actions are derived from the whole state, not just the quest objective.
// DCs depend on resources, weather, faction strength and motive.
export function actions(s,p,q){
 if(!active(q)||achieved(s,q)||p.hp<=0)return [];
 if(q.rulesVersion===2)return heroicActions(s,p,q);
 const a=[];
 const add=(id,label,skill,dc,risk=0)=>a.push({id,label,skill,dc:clamp(Math.round(dc),3,20),risk});
 const danger=hostile(s)?3:0, weather=s.weather==='storm'?3:s.weather==='dry'?1:0;
 if(q.id==='food'||(q.id==='dragon'&&s.food<8)||(q.id==='peace'&&s.food<12)||(q.id==='farm'&&s.food<12)){
  if(woods(s)&&s.food<600)add('forage','Forage for food in Moonbarrow Woods','wits',8+danger+weather,2);
  if(road(s)&&s.gold>=4&&s.food<600)add('buy_food','Purchase food on the East Road','presence',5+weather,0);
  if(s.farmControl==='villagers'&&s.workers>0&&s.food<600)add('harvest','Help harvest the accessible fields','wits',7+weather+danger,2);
 }
 if(['food','farm'].includes(q.id)&&s.farmControl==='goblins'&&village(s)&&s.warriors>0)add('retake_farm','Help the guard reclaim the farm','might',12+Math.ceil((s.goblinFighters-s.warriors)/2)+Math.floor((s.goblinGear-s.equipment)/4),4);
 if(['dragon','peace','food','farm','mine','defense'].includes(q.id)&&(s.dragonHunger>=5||(q.id==='dragon'&&s.dragonHunger>q.target))&&s.food>=8)add('feed_dragon','Deliver eight rations to the dragon','presence',7+Math.floor(s.dragonHunger/3)-Math.floor(s.dragonFavor/3),3);
 if(['dragon','peace','food','farm','mine','defense'].includes(q.id)&&s.gold>=3&&s.dragonHunger<=4&&s.dragonFavor<0)add('gift_dragon','Offer three gold to the dragon','presence',8-s.dragonFavor,1);
 if(['peace','food','farm','mine','defense'].includes(q.id)&&s.goblins>0&&!['peace','truce'].includes(s.relations)&&s.food>=12)add('negotiate','Offer twelve rations for a ceasefire','presence',11+Math.floor(s.tension/20)+Math.max(0,Math.floor((s.goblinFighters-s.warriors)/3))-Math.max(0,Math.floor((s.goblins*2-s.goblinFood)/5)),3);
 if((q.id==='food'||(q.id==='peace'&&s.food<12)||(q.id==='farm'&&s.food<12))&&s.goblins>0&&s.goblinFood>=6&&s.gold>=3&&s.food<600&&['peace','truce','uneasy'].includes(s.relations))add('barter','Buy six rations from the goblins','presence',8+Math.floor(s.tension/20),1);
 if(q.id==='mine'&&village(s)&&s.mineControl==='goblins'&&s.warriors>0)add('retake_mine','Help the guard reclaim the mine','might',12+Math.ceil((s.goblinFighters-s.warriors)/2),4);
 if(['wood','defense','gear'].includes(q.id)&&woods(s)&&s.wood<200)add('timber','Gather timber from the woods','might',7+danger+weather,2);
 if(['ore','gear'].includes(q.id)&&s.mineControl==='villagers'&&s.ore<200)add('mine_ore','Collect ore from Ironhill','might',8+danger,2);
 if(['mana','medicine'].includes(q.id)&&woods(s)&&s.mana<100)add('crystals','Gather mana crystals','wits',10+danger,2);
 if(q.id==='defense'&&village(s)&&s.wood>=4&&s.defense<25)add('build','Use four timber to reinforce the barricades','might',7+danger,2);
 if(q.id==='gear'&&s.craftsmen>0&&s.wood>=1&&s.ore>=1)add('craft','Help the smith turn materials into gear','wits',8+danger,1);
 if(q.id==='medicine'&&s.mage>0&&s.mana>=1&&s.injured>0)add('heal','Assist the mage with healing','wits',7+danger,1);
 if(q.id==='medicine'&&s.injured>0&&s.food>=2)add('treat','Use two rations to aid a wounded warrior','wits',10+danger,1);
 const direct={food:['harvest','forage','buy_food','barter'],farm:['retake_farm','negotiate'],mine:['retake_mine','negotiate'],dragon:['feed_dragon','gift_dragon'],peace:['negotiate'],defense:['build'],gear:['craft'],medicine:['heal','treat'],mana:['crystals'],wood:['timber'],ore:['mine_ore']}[q.id]||[];
 return a.sort((x,y)=>Number(direct.includes(y.id))-Number(direct.includes(x.id)));
}
function heroicActions(s,p,q){
 const a=[], add=(id,label,skill,dc,risk)=>a.push({id,label,skill,dc:clamp(Math.round(dc),3,20),risk});
 const m=num(s,'forestMonsters'),r=num(s,'roadRaiders'),rift=num(s,'riftPressure'),x=num(s,'missingTravelers');
 const weather=s.weather==='storm'?2:0;
 const war=s.relations==='war'?2:0;
 if(q.id==='forest'){
  add('hunt_pack','Confront the monster pack','might',9+Math.floor(m/3)+weather,4);
  add('trap_pack','Ambush the pack from cover','wits',10+Math.floor(m/4),2);
  if(s.mana>=2&&s.mage>0)add('ward_pack','Drive the creatures back with a magical ward','wits',8+Math.floor(m/4),2);
 }
 if(q.id==='road'||q.id==='rescue'){
  if(r>0){
   if(q.id==='rescue'&&x>0)add('free_captives','Slip into the raider camp and free captives','wits',9+Math.floor(r/3),3);
   add('fight_raiders',q.id==='rescue'?'Break through the raiders guarding the captives':'Confront the raider band','might',10+Math.floor(r/3)+weather,4);
   add('scatter_raiders','Intimidate the raiders into dispersing','presence',12+Math.floor(r/3)-Math.floor(s.warriors/5),2);
   if(x>0&&s.gold>=4)add('ransom_captives','Negotiate the captives’ release','presence',8+Math.floor(r/3),2);
  }
 }
 if(q.id==='rift'){
  if(s.mage>0&&s.mana>=2)add('bind_rift','Enter Ashen Hollow and bind the rift with the mage’s crystals','wits',9+Math.floor(rift/3),3);
  add('break_anchor','Destroy the unstable magical anchors','might',10+Math.floor(rift/3)+Math.floor(m/8),4);
  add('contain_rift','Decipher the ancient wards and contain the rift','wits',12+Math.floor(rift/3),3);
 }
 if(q.id==='farm'||q.id==='mine'){
  if(village(s)&&s.warriors>0)add(q.id==='farm'?'retake_farm':'retake_mine','Lead the guard to reclaim the '+q.id,'might',12+Math.ceil((s.goblinFighters-s.warriors)/2),4);
  add(q.id==='farm'?'infiltrate_farm':'infiltrate_mine','Infiltrate the occupied '+q.id+' and drive off its guards','wits',13+Math.floor(s.goblinFighters/4),4);
 }
 if(['peace','farm','mine'].includes(q.id)&&s.goblins>0&&!['peace','truce'].includes(s.relations)){
  if(s.food>=12)add('negotiate','Broker a ceasefire with a food offer','presence',11+Math.floor(s.tension/20)-Math.max(0,Math.floor((s.goblins*2-s.goblinFood)/5)),3);
  add('negotiate_terms','Negotiate safe borders and a ceasefire','presence',13+Math.floor(s.tension/20)+Math.max(0,Math.floor((s.goblinFighters-s.warriors)/3)),3);
 }
 if(q.id==='dragon'){
  if(s.food>=8&&s.dragonHunger>0)add('feed_dragon','Enter the dragon’s lair and negotiate tribute','presence',7+Math.floor(s.dragonHunger/3)-Math.floor(s.dragonFavor/3),3);
  if(s.gold>=3&&s.dragonHunger<=4&&s.dragonFavor<0)add('gift_dragon','Offer treasure and negotiate safe passage','presence',8-s.dragonFavor,2);
  if(s.dragonHunger>0&&m>=3)add('dragon_hunt','Convince the dragon to hunt the forest monsters','presence',11+Math.floor(s.dragonHunger/3)-Math.floor(s.dragonFavor/3),4);
  if(s.dragonHunger<=q.target&&s.dragonFavor<0)add('appeal_dragon','Persuade the dragon to leave Briarwatch in peace','presence',13-s.dragonFavor,3);
 }
 return a;
}
const change=(s,k,d)=>{s[k]=clamp(num(s,k)+d,k==='dragonFavor'?-10:0,stockCaps[k]??(k==='dragonFavor'?10:k==='tension'||k==='morale'?100:k==='dragonHunger'?12:Infinity))};
function apply(s,id){
 switch(id){
 case 'hunt_pack':{const n=Math.min(3,s.forestMonsters);change(s,'forestMonsters',-n);return 'You defeat or drive away '+n+' of the forest monsters.';}
 case 'trap_pack':{const n=Math.min(2,s.forestMonsters);change(s,'forestMonsters',-n);return 'Your ambush drives '+n+' monsters out of the woods.';}
 case 'ward_pack':{const n=Math.min(4,s.forestMonsters);change(s,'mana',-2);change(s,'forestMonsters',-n);return 'The magical ward consumes two crystals and drives '+n+' creatures away.';}
 case 'free_captives':{const n=Math.min(2,s.missingTravelers);change(s,'missingTravelers',-n);return 'You free '+n+' captive travelers from the raiders without alerting the camp.';}
 case 'fight_raiders':{const n=Math.min(3,s.roadRaiders), freed=Math.min(1,s.missingTravelers);change(s,'roadRaiders',-n);change(s,'missingTravelers',-freed);return n+' raiders are defeated or scatter.'+(freed?' A captive escapes.':'');}
 case 'scatter_raiders':{const n=Math.min(2,s.roadRaiders);change(s,'roadRaiders',-n);return n+' raiders abandon their band and flee.';}
 case 'ransom_captives':{const n=Math.min(2,s.missingTravelers);change(s,'gold',-4);change(s,'raiderLoot',4);change(s,'missingTravelers',-n);return 'The raiders accept four treasury gold and release '+n+' captives.';}
 case 'bind_rift':change(s,'mana',-2);change(s,'riftPressure',-4);return 'The mage’s crystals bind part of the rift and reduce its instability.';
 case 'break_anchor':change(s,'riftPressure',-3);return 'You shatter a magical anchor and the rift contracts.';
 case 'contain_rift':change(s,'riftPressure',-3);return 'The ancient ward takes hold and the rift contracts.';
 case 'dragon_hunt':change(s,'forestMonsters',-3);change(s,'dragonHunger',-3);change(s,'dragonFavor',1);return 'The dragon accepts your proposal and hunts the forest monsters, feeding herself.';
 case 'appeal_dragon':change(s,'dragonFavor',3);return 'The dragon agrees to leave the village alone; her favor improves.';
 case 'infiltrate_farm':case 'infiltrate_mine':{const key=id==='infiltrate_farm'?'farmControl':'mineControl';s[key]='villagers';if(s.goblinFighters>0){change(s,'goblinFighters',-1);change(s,'goblinInjured',1)}return 'The occupation ends at this location; one goblin fighter is wounded if present.'}
 case 'negotiate_terms':change(s,'tension',-25);s.relations='peace';s.phase='aftermath';s.control='villagers';s.readiness=0;s.outcome??='peaceful_treaty';s.farmControl='villagers';s.mineControl='villagers';s.woodsControl='shared';return 'Both sides accept peaceful borders and restore village access to territory.';
 case 'forage':change(s,'food',8);return 'Gathered eight rations from the accessible woods.';
 case 'harvest':change(s,'food',12);return 'Harvested twelve rations from the fields.';
 case 'buy_food':{const n=Math.min(12,Math.floor(s.gold/2),600-s.food);change(s,'gold',-2*n);change(s,'food',n);return 'Bought '+n+' rations from outside the village for '+2*n+' gold.'}
 case 'barter':{const n=Math.min(6,600-s.food);if(!n)return 'Food stores are full.';change(s,'gold',-3);change(s,'goblinGold',3);change(s,'goblinFood',-n);change(s,'food',n);change(s,'tension',-3);return 'Traded three gold for '+n+' goblin rations.'}
 case 'feed_dragon':change(s,'food',-8);change(s,'dragonHunger',-3);change(s,'dragonFavor',1);s.dragonTarget='none';return 'The dragon accepts eight rations; hunger falls and favor improves.';
 case 'gift_dragon':change(s,'gold',-3);change(s,'dragonHoard',3);change(s,'dragonFavor',2);return 'The dragon accepts three gold into her hoard.';
 case 'negotiate':change(s,'food',-12);change(s,'goblinFood',12);change(s,'tension',-25);s.relations='peace';s.phase='aftermath';s.control='villagers';s.readiness=0;s.outcome??='peaceful_treaty';s.farmControl='villagers';s.mineControl='villagers';s.woodsControl='shared';return 'Both factions accept a treaty and restore village access to territory.';
 case 'retake_farm':case 'retake_mine':{const key=id==='retake_farm'?'farmControl':'mineControl';s[key]='villagers';if(s.goblinFighters>0){change(s,'goblinFighters',-1);change(s,'goblinInjured',1)}change(s,'morale',2);return 'The guard reclaims '+(id==='retake_farm'?'the farm':'the mine')+'; one opposing fighter is wounded if present.'}
 case 'timber':change(s,'wood',6);return 'Gathered six timber.';
 case 'mine_ore':change(s,'ore',4);return 'Collected four ore.';
 case 'crystals':change(s,'mana',2);return 'Collected two mana crystals.';
 case 'build':change(s,'wood',-4);change(s,'defense',2);return 'Spent four timber and reinforced defenses by two.';
 case 'craft':change(s,'wood',-1);change(s,'ore',-1);change(s,'equipment',1);return 'Crafted one equipment using one timber and one ore.';
 case 'heal':change(s,'mana',-1);change(s,'injured',-1);change(s,'warriors',1);return 'One mana crystal heals a wounded warrior.';
 case 'treat':change(s,'food',-2);change(s,'injured',-1);change(s,'warriors',1);return 'Two rations assist a wounded warrior back to duty.';
 default:throw Error('Unknown action');
 }
}
export function refreshLocations(s){
 const status={'Briarwatch':s.control==='goblins'?'occupied':s.relations==='war'?'under siege':'secure','Barleybrook Farm':s.farmControl==='goblins'?'goblin controlled':s.relations==='war'?'at risk':'working','Ironhill Mine':s.mineControl==='goblins'?'goblin controlled':s.relations==='war'?'contested':'working','Moonbarrow Woods':!woods(s)?'inaccessible':s.relations==='war'?'contested':'accessible','East Road':s.control==='goblins'?'patrolled':s.relations==='war'?'blocked':'open','Dragon’s Peak':s.dragonHunger>=5?'dragon hungry':'dragon resting'};
 if(num(s,'forestMonsters')>=8&&woods(s))status['Moonbarrow Woods']='monster infested';else if(num(s,'forestMonsters')>=4&&woods(s))status['Moonbarrow Woods']='dangerous';
 if(!hostile(s)&&num(s,'roadRaiders')>=4)status['East Road']=num(s,'roadRaiders')>=6?'raider blockade':'raider activity';
 if('riftPressure' in s)status['Ashen Hollow']=s.riftPressure>=8?'rift spilling creatures':s.riftPressure>=4?'unstable':'quiet';
 s.locations=(s.locations||[]).map(l=>({...l,status:status[l.name]??l.status}));return s;
}
export function resolve(state,player,quest,actionId,roll){
 const s=copy(state),p=copy(player),q=copy(quest);
 if(!active(q))throw Error('Quest has already ended.');
 let message,success=false,dice=null;
 if(achieved(s,q)){q.status='resolved';message='The world changed: the objective was already achieved. No reward is paid.'}
 else if(actionId==='abandon'){q.status='abandoned';message='You returned to Briarwatch.'}
 else if(p.hp<=0){q.status='failed';message='You are unable to continue.'}
 else{
  const a=actions(s,p,q).find(x=>x.id===actionId);
  if(!a)throw Error('Action unavailable in the current world.');
  if(!Number.isInteger(roll)||roll<1||roll>20)throw Error('Roll must be an integer from 1 to 20.');
  const modifier=clamp(num(p.skills,a.skill)+Math.floor((p.level-1)/2),0,5);
  success=roll!==1&&(roll===20||roll+modifier>=a.dc);
  dice={roll,modifier,dc:a.dc,success};
  q.turn++;
  if(success){message=apply(s,a.id);if(('roadRaiders' in s)&&s.roadRaiders===0&&s.missingTravelers>0){s.missingTravelers=0;message+=' The remaining captives escape.'}}
  else{p.hp=Math.max(0,p.hp-a.risk);message='Attempt failed.'+(a.risk?' Lost '+Math.min(player.hp,a.risk)+' HP.':' No resources changed.')}
  if(p.hp===0){q.status='failed';message+=' You are brought back to Briarwatch.'}
  else if(achieved(s,q)){q.status='completed';const pay=Math.min(q.reward,s.gold);change(s,'gold',-pay);p.gold+=pay;p.xp+=q.xpReward;p.level=1+Math.floor(p.xp/100);message+=' Quest completed. Mara pays '+pay+' gold from the treasury. Earned '+q.xpReward+' XP.'}
  else if(q.turn>=q.limit){q.status='failed';message+=' The expedition ends without completing its objective.'}
  else if(!actions(s,p,q).length){q.status='blocked';message+=' No viable approach remains. Return to Briarwatch.'}
 }
 refreshLocations(s);q.last=message;q.history.push({action:actionId,dice,message});
 return {state:s,player:p,quest:q,outcome:{message,dice,success,changes:Object.fromEntries(Object.keys(s).filter(k=>typeof s[k]!=='object'&&s[k]!==state[k]).map(k=>[k,{before:state[k],after:s[k]}]))}};
}

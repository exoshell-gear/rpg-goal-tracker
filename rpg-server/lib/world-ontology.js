// The ontology describes the world's nouns and their physical/economic properties.
// NOT quests, plot sequences, or an enumerated menu of actions.
import {geography,signals} from './adventure-rules.mjs';
const num=(w,k)=>Number(w[k]||0);
const node=(id,name,kind,at,field,extra={})=>({id,name,kind,at,field,...extra});
export const PEOPLE=[
 {id:'mara',name:'Mara',kind:'person',at:'village',role:'village leader',interests:['defenses','road-surface','couriers','travelers'],skills:[],terms:[]},
 {id:'guards',name:'Village guards',kind:'person',at:'village',role:'protect people and village; available soldiers can join for a share of the reward',interests:['defenses','couriers','travelers'],skills:['might','wits'],terms:['share','free']},
 {id:'wizard',name:'Auren',kind:'person',at:'village',role:'ambitious wizard; experiments, runes, rare materials and friendship with the dragon',interests:['reagents','dragon-scale','rift'],skills:['wits'],terms:['favor','free']},
 {id:'witch',name:'The witch',kind:'person',at:'village',role:'healer and forager; supplies the shop and has dealings with elves',interests:['herbs','mushrooms'],skills:['wits','presence'],terms:['favor','free']},
 {id:'elves',name:'Leth and the High Elves',kind:'person',at:'village',role:'exceptional archers; indifferent to gold, motivated by glowing mushrooms',interests:['mushrooms'],skills:['might','wits'],terms:['favor','gift']},
 {id:'smith',name:'Torren',kind:'person',at:'village',role:'retired captain and smith; protective of apprentice, makes equipment',interests:['apprentice','ore','mine-access'],skills:[],terms:[]},
 {id:'shopkeeper',name:'The shopkeeper',kind:'person',at:'village',role:'sells stocked supplies and gear',interests:['road-surface'],skills:[],terms:[]},
 {id:'ilya',name:'Ilya',kind:'person',at:'village',role:'innkeeper; hears news and offers rooms',interests:[],skills:[],terms:[]}
];
export function worldObjects(input){
 const w=geography(input),o=[];
 const put=(x)=>{o.push(x);return x;};
 for(const u of w.map.units){
  if(u.count<=0||!['raiders','monsters','goblin fighters'].includes(u.faction))continue;
  const field={raiders:'roadRaiders',monsters:'forestMonsters','goblin fighters':'goblinFighters'}[u.faction],id=field==='goblinFighters'?'goblins-'+u.at:field==='roadRaiders'?'bandits':'monsters';
  if(o.some(x=>x.id===id))continue;
  put(node(id,u.faction,'hostile',u.at,field,{amount:u.count,goal:{op:'lte',value:0},local:true,motivation:field==='goblinFighters'?'raid for supplies; no treaties':field==='roadRaiders'?'loot and ransom':'hunt and defend territory'}));
 }
 if(num(w,'missingTravelers')>0)put(node('travelers','Missing travelers','captives','road','missingTravelers',{amount:num(w,'missingTravelers'),goal:{op:'lte',value:0},captor:'bandits'}));
 if(num(w,'apprenticeMissing')>0)put(node('apprentice','Torren’s missing apprentice','captives','mine','apprenticeMissing',{amount:1,goal:{op:'lte',value:0}}));
 if(num(w,'dragonCouriersMissing')>0)put(node('couriers','Missing dragon couriers','captives',w.dragonConvoyCaptor==='goblins'?'camp':'woods','dragonCouriersMissing',{amount:num(w,'dragonCouriersMissing'),goal:{op:'lte',value:0},captor:w.dragonConvoyCaptor}));
 if(w.dragonConvoyStage==='outbound'&&num(w,'dragonConvoyFood')>0)put(node('tribute','Dragon food convoy','convoy','woods','dragonDeliveries',{amount:num(w,'dragonConvoyFood'),goal:{op:'gte',value:num(w,'dragonDeliveries')+1},destination:'peak'}));
 if(num(w,'riftPressure')>0)put(node('rift','Rift at Ashen Hollow','magic','rift','riftPressure',{amount:num(w,'riftPressure'),goal:{op:'lte',value:0}}));
 if(num(w,'roadDamage')>0&&num(w,'craftsmen')>0)put(node('road-surface','Damaged East Road','work','road','roadDamage',{amount:num(w,'roadDamage'),goal:{op:'lte',value:0},direction:-1,step:4,cost:{wood:2},workers:'craftsmen'}));
 if(num(w,'defense')<18&&num(w,'craftsmen')>0&&signals(w).some(a=>a.fields.includes('defense')))put(node('defenses','Village barricades','work','village','defense',{amount:num(w,'defense'),goal:{op:'gte',value:Math.min(18,num(w,'defense')+4)},direction:1,step:4,cost:{wood:2},workers:'craftsmen'}));
 const occupied=[['village','control'],['farm','farmControl'],['mine','mineControl'],['woods','woodsControl']];
 for(const [at,field] of occupied)if(w[field]==='goblins')put(node(at+'-access',at+' under goblin control','occupation',at,field,{goal:{op:'eq',value:at==='woods'?'shared':'villagers'}}));
 const danger=o.some(x=>x.kind==='hostile'&&x.at==='woods')||w.woodsControl==='goblins';
 // Actual resource producers/consumers. Normal workers handle this when safe.
 const sources=[
  {id:'herbs',name:'Healing herbs',at:'woods',field:'herbs',need:12,step:4,worker:'witch',available:danger},
  {id:'mushrooms',name:'Glowing mushrooms',at:'woods',field:'elfMushrooms',need:6,step:3,source:'mooncaps',worker:'witch',available:danger&&num(w,'mooncaps')>0},
  {id:'reagents',name:'Enchanted salvage',at:num(w,'goblinFighters')>0?(w.goblinFront==='village'?'camp':w.goblinFront||'mine'):'mine',field:'wizardReagents',need:9,step:3,source:'salvage',worker:'wizard',available:num(w,'salvage')>0&&num(w,'mage')>0},
  {id:'ore',name:'Miners at Ironhill',at:'mine',field:'ore',need:8,step:4,worker:'workers',available:o.some(x=>x.kind==='hostile'&&x.at==='mine')&&w.mineControl==='villagers'},
  {id:'food',name:'Farm harvest',at:'farm',field:'food',need:num(w,'population')*3,step:10,worker:'workers',available:o.some(x=>x.kind==='hostile'&&x.at==='farm')&&w.farmControl==='villagers'},
  {id:'timber',name:'Timber workers',at:'woods',field:'wood',need:12,step:6,worker:'workers',available:danger},
  {id:'crystals',name:'Crystal gatherers',at:'woods',field:'mana',need:4,step:2,worker:'workers',available:danger}
 ];
 for(const r of sources)if(r.available&&num(w,r.field)<r.need)put(node(r.id,r.name,'resource',r.at,r.field,{amount:num(w,r.field),goal:{op:'gte',value:Math.min(r.need,num(w,r.field)+Math.min(r.step,r.source?num(w,r.source):r.step))},step:r.step,source:r.source,worker:r.worker}));
 // Dragon is a character, not a scripted scale or food quest. Capabilities expose real changes.
 const dragon=node('dragon','The dragon','dragon','peak',null,{hunger:num(w,'dragonHunger'),trust:num(w,'dragonFavor'),capabilities:['feed','hunt','request-scale','reassure']});
 put(dragon);
 if(dragon.hunger>=8&&(w.dragonConvoyStage!=='outbound'||dragon.hunger>=12)&&num(w,'food')>=8)put(node('dragon-hunger','Hungry dragon','need','peak','dragonHunger',{amount:dragon.hunger,goal:{op:'lte',value:0},actor:'dragon'}));
 if(dragon.trust<0&&dragon.hunger<8)put(node('dragon-trust','Dragon’s hostility','need','peak','dragonFavor',{amount:dragon.trust,goal:{op:'gte',value:0},actor:'dragon'}));
 if(dragon.hunger<=5&&dragon.trust>=1&&num(w,'mage')>0&&num(w,'wizardReagents')<7)put(node('dragon-scale','Shed dragon scale','resource','peak','wizardReagents',{amount:num(w,'wizardReagents'),goal:{op:'gte',value:num(w,'wizardReagents')+2},step:2,actor:'dragon'}));
 for(const p of PEOPLE)if(p.id==='wizard'?num(w,'mage')>0:p.id==='guards'?num(w,'warriors')>0:true)put({...p});
 return o;
}
// Plain-language objectives derived from the world object, never from an AI title.
export const resourceName=g=>({ore:'ore',food:'the harvest',timber:'timber',crystals:'mana crystals',herbs:'healing herbs',mushrooms:'glowing mushrooms',reagents:'enchanted salvage'}[g.id]||g.name.toLowerCase());
export function goalBrief(g){
 const names={travelers:'Rescue the missing travelers',apprentice:'Rescue Torren’s apprentice',couriers:'Rescue the missing couriers',rift:'Seal the rift at Ashen Hollow','road-surface':'Protect the crew until the East Road is repaired',defenses:'Protect the builders while they reinforce the barricades',tribute:'Get the food convoy safely to the dragon','dragon-hunger':'Feed the hungry dragon','dragon-trust':'Earn the dragon’s trust','dragon-scale':'Obtain a shed scale with the dragon’s permission and deliver it to Auren'};
 if(names[g.id])return names[g.id];
 if(g.kind==='hostile')return 'Drive the '+g.name.toLowerCase()+' out of the area';
 if(g.kind==='occupation')return 'Restore safe access to '+({village:'Briarwatch',farm:'Barleybrook Farm',woods:'Moonbarrow Woods',mine:'Ironhill Mine'}[g.at]||g.at);
 if(g.kind==='resource')return 'Get '+resourceName(g)+' safely back to Briarwatch';
 return g.name;
}
// These are factual stakes of live world pressures, not authored quests.
export function goalStakes(g,w){
 const specific={mushrooms:'The witch cannot safely gather the glowing mushrooms the High Elves trade for.',herbs:'The witch cannot safely gather herbs needed for healing potions.',ore:'The miners need protection to keep equipment production going.',food:'The farm workers need protection to keep Briarwatch supplied.',timber:'The timber workers cannot safely enter the woods.',crystals:'The crystal gatherers cannot safely enter the woods.',reagents:'Auren needs rare salvage for his work, but reaching it is dangerous.',travelers:'The missing travelers are in danger while the raiders hold them.',apprentice:'Torren’s apprentice is missing near the mine.',couriers:'The missing couriers are in danger and the dragon is waiting for her food.'};
 if(specific[g.id])return specific[g.id];
 if(g.kind==='hostile')return g.id==='bandits'?'The raiders are disrupting trade and threatening travelers.':g.id==='monsters'?'The creatures threaten people working and traveling in the woods.':'Goblin patrols threaten the people nearby.';
 if(g.kind==='magic')return 'The unstable rift allows creatures to enter the woods.';
 return '';
}
export function questObjectives(s){return (s.quest?.goals||[]).map(g=>({label:goalBrief(g),done:goalMet(s.world,g)}));}
export function readAmount(w,o){if(o.local&&o.field==='goblinFighters')return geography(w).map.units.filter(x=>x.at===o.at&&x.faction==='goblin fighters').reduce((n,x)=>n+x.count,0);return w[o.field];}
export function goalMet(w,g){const v=readAmount(w,g);return g.goal.op==='eq'?v===g.goal.value:g.goal.op==='lte'?Number(v||0)<=g.goal.value:Number(v||0)>=g.goal.value;}
export const goalsMet=(w,q)=>!!q?.goals?.length&&q.goals.every(g=>goalMet(w,g));
// A contracted job does not evaporate merely because the player dealt with its
// danger. Keep the agreed target available until its actual goal is met.
export const targetById=(s,id)=>worldObjects(s.world).find(o=>o.id===id)||[...(s.quest?.goals||[]),s.agreement?.goal].find(o=>o?.id===id&&['work','resource'].includes(o.kind)&&!goalMet(s.world,o));
export function opportunities(s,feasible=()=>true){
 const objects=worldObjects(s.world);
 // Routine repairs without an actual local threat are the villagers' job.
 const all=objects.filter(o=>o.goal&&!goalMet(s.world,o)&&(o.kind!=='work'||objects.some(t=>t.at===o.at&&t.kind==='hostile')&&geography(s.world).map.nodes.find(n=>n.id===o.at)?.control!=='goblins')&&feasible(o));
 const rejects=new Set((s.rejected||[]).filter(r=>r.tick===(s.snapshotTick||0)).flatMap(r=>r.ids));
 const completed=new Set((s.recentQuests||[]).filter(q=>q.status==='completed'&&(s.snapshotTick||0)-(q.tick||0)<3).flatMap(q=>q.goalIds||[]));
 const eligible=all.filter(o=>!rejects.has(o.id)&&(!completed.has(o.id)||o.kind==='captives'||o.id==='dragon-hunger'));
 const recent=(s.recentQuests||[]).slice(-3);
 const recentIds=new Set(recent.flatMap(q=>q.goalIds||[]));
 const fresh=eligible.filter(o=>!recentIds.has(o.id));
 const last=recent.at(-1);
 const pool=fresh.length?fresh:eligible;
 const noncombat=pool.filter(o=>o.kind!=='hostile');
 return last?.kinds?.includes('hostile')&&noncombat.length?noncombat:pool;
}

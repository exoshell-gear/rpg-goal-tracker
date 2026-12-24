// Universal verbs execute against typed world objects. The model never writes world fields.
import {randomInt} from 'node:crypto';
import {geography,damageDieFor,checkFor} from './adventure-rules.mjs';
import {worldObjects,goalMet,goalsMet,targetById,readAmount,resourceName} from './world-ontology.js';
import {partyOptions,recruit} from './party.js';
import {townServices,townAction} from './town.js';
import {plural} from './narration-guard.js';
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
const count=(w,k)=>Number(w[k]||0);
const add=(w,k,v)=>w[k]=Math.max(0,count(w,k)+v);
const rollDefault=sides=>randomInt(1,sides+1);
const methods={
 force:{skill:'might',risk:4,verb:'fight'},ambush:{skill:'wits',risk:2,verb:'ambush'},stealth:{skill:'wits',risk:2},distract:{skill:'presence',risk:2},trap:{skill:'wits',risk:1},intimidate:{skill:'presence',risk:3},guard:{skill:'might',risk:3},scout:{skill:'wits',risk:1},study:{skill:'wits',risk:2},magic:{skill:'wits',risk:1,verb:'ward'},persuade:{skill:'presence',risk:1},ransom:{skill:'presence',risk:2},trade:{skill:'presence',risk:1},escort:{skill:'might',risk:3}
};
const kindMethods={hostile:['force','ambush','distract','trap','intimidate','magic'],captives:['stealth','distract','force','ransom'],magic:['study','magic','force'],work:['guard','scout'],resource:['guard','scout','stealth'],convoy:['escort','scout'],occupation:['force','stealth','magic','guard','scout']};
export const VERBS={
 travel:'Move to a known map location. No roll or remote effect.',
 talk:'Approach a real character at their location. Opens a conversation.',
 recruit:'Negotiate support with a person you are talking to. Terms: share, free, gift, favor; NPC may refuse.',
 claim:'Ask a contacted NPC to honor an agreed favor that is already fulfilled.',
 investigate:'Scout a local object for information and a bonus on the next check. Cannot resolve it.',
 act:'Perform one concrete maneuver in the local encounter, not an entire quest. Work, protection, convoy and occupation encounters have persistent progress. For captives every act tries to free them; use investigate to scout without a rescue. Hostile distract drives some enemies away permanently, trap uses carried rope to snare enemies, intimidate demands that raiders leave (not available against other enemies). Label is compiled from the real effect.',
 dragon:'Ask the dragon for a real capability: feed, hunt, request-scale, reassure. Must be at the peak.',
 deliver:'Deliver cargo already collected to the relevant recipient in Briarwatch.',
 shop:'Buy an actual available item at the village shop.',
 use:'Use an item already carried.',
 rest:'Rest in the village.',
 decline:'Decline the assignment or withdraw.',
 return:'Return to Briarwatch when the adventure is finished.'
};
export const METHODS=kindMethods;
const activeGoals=s=>[...(s.quest?.goals||[]).filter(g=>!goalMet(s.world,g)),...(s.agreement&&!s.agreement.fulfilled?[s.agreement.goal]:[])];
function relevant(s,o){
 const gs=activeGoals(s);
 return gs.some(g=>g.id===o.id||g.at===o.at&&['hostile','occupation'].includes(o.kind))||s.agreement?.npc===o.id||o.kind==='dragon'&&gs.some(g=>g.actor==='dragon'||g.id==='monsters')||s.cargo?.some(c=>c.id===o.id);
}
// Encounter progress belongs to the expedition, not the autonomous world. Only
// the final, verified action changes control or delivers the workers' output.
const localThreats=(s,o)=>worldObjects(s.world).filter(x=>x.at===o.at&&x.kind==='hostile');
const defenders=(s,o)=>localThreats(s,o).filter(x=>x.field==='goblinFighters');
const encounterState=(s,o)=>s.encounters?.[o.id]||{};
const staged=o=>['work','resource','convoy','occupation'].includes(o.kind)&&!o.actor;
function phase(s,o){
 const e=encounterState(s,o),threats=localThreats(s,o);
 if(o.kind==='occupation')return defenders(s,o).length?'opposition':e.secured?'handover':'secure';
 if(o.kind==='work')return e.secured?'protect':'secure';
 if(o.kind==='resource')return threats.length&&!e.secured?'secure':'protect';
 if(o.kind==='convoy')return e.secured?'escort':'secure';
 return null;
}
function phaseLabel(s,o,method){
 const stage=phase(s,o),n=nameAt(s,o.at);
 if(o.kind==='occupation'){
  if(stage==='opposition')return ({force:'Attack the occupying goblins',magic:'Drive back the occupying goblins with magic',stealth:'Slip past patrols to scout their positions'})[method];
  if(stage==='secure')return method==='scout'?'Search for remaining patrols':'Secure the entrances to '+n;
  return method==='scout'?'Guide the villagers back through the secured route':'Hold the entrances while villagers return';
 }
 if(o.kind==='work'&&stage==='secure')return method==='scout'?'Scout the repair site for danger':'Secure the repair site for the builders';
 if(o.kind==='work'&&stage==='protect')return method==='scout'?'Watch the approaches while the builders work':'Guard the builders while they finish the repairs';
 if(o.kind==='resource'&&stage==='secure'&&method!=='stealth')return method==='scout'?'Scout a safe route to '+resourceName(o):'Secure a path for the gathering party';
 if(o.kind==='resource'&&stage==='protect'&&method==='scout'&&encounterState(s,o).secured)return 'Protect the gatherers as they collect and return with '+resourceName(o);
 if(o.kind==='convoy'&&stage==='secure')return method==='scout'?'Scout the convoy route through the woods':'Secure the convoy’s route through the woods';
 return actionLabel(o,method);
}
const availableAllies=s=>partyOptions(s.quest?s:{...s,quest:{status:'active',conditions:[]}},[]); // actual shared-world availability
export function actionContext(s){
 const objects=worldObjects(s.world),goals=activeGoals(s);for(const g of goals){if(!objects.some(o=>o.id===g.id)){const o=targetById(s,g.id);if(o)objects.push(o);}}
 const legalLocalActions=s.quest?.status==='active'?objects.filter(o=>o.at===s.location&&relevant(s,o)).flatMap(o=>[
  ...(METHODS[o.kind]||[]).map(method=>({verb:'act',target:o.id,method,label:'Act'})),
  {verb:'investigate',target:o.id,label:'Scout'}
 ]).flatMap(raw=>{try{const {verb,target,method,label,skill,risk}=compileAction(s,raw);return [{verb,target,method,label,skill,risk}];}catch{return [];}}):[];
 return {legalLocalActions,location:s.location,contact:s.contact||null,party:s.player.party||[],availableAllies:availableAllies(s).map(x=>x.id),agreement:s.agreement||null,contactOffers:conversationOffers(s).map(({verb,target,term,favor,label})=>({verb,target,term,favor,label})),cargo:s.cargo||[],knownIntel:s.intel||[],encounters:objects.filter(o=>staged(o)&&relevant(s,o)).map(o=>({id:o.id,phase:phase(s,o),progress:encounterState(s,o),threats:localThreats(s,o).map(t=>({id:t.id,name:t.name,amount:t.amount}))})),alerted:s.alerted||[],goals:goals.map(g=>({id:g.id,done:goalMet(s.world,g)})),objects:objects.map(({field,source,cost,workers,...o})=>({...o,related:relevant(s,o),...(o.kind==='work'?{materialsReady:Object.entries(cost||{}).every(([k,v])=>count(s.world,k)>=v)}:{})})),shop:townServices(s)?.shop?.filter(g=>g.stock&&s.player.gold>=g.price).map(({id,name,price})=>({id,name,price}))||[],items:townServices(s)?.consumables?.map(({id,name})=>({id,name}))||[]};
}
const fail=(m)=>{throw Error(m)};
function route(w,from,to){const seen=new Set([from]),q=[from];while(q.length){const a=q.shift();if(a===to)return true;for(const e of w.map.links){const b=e[0]===a?e[1]:e[1]===a?e[0]:null;if(b&&!seen.has(b)){seen.add(b);q.push(b)}}}return false;}
function cleanLabel(v){if(typeof v!=='string'||v.trim().length<2||v.length>100)return '';return v.trim().replace(/[\r\n]/g,' ');}
const nameAt=(s,id)=>s.world.map.nodes.find(x=>x.id===id)?.name||id;
// A label is an action contract, not another AI-generated world fact.
export function actionLabel(o,method){
 const single=o.kind==='hostile'&&o.amount===1,n=single?'last '+plural(o.name.toLowerCase(),1):o.name.toLowerCase(), people=o.id==='apprentice'?'the apprentice':o.id==='couriers'?'the captured couriers':'the missing travelers';
 if(o.kind==='hostile')return ({force:'Attack the '+n,ambush:'Ambush the '+n,distract:'Lure the '+n+' away',trap:'Snare the '+n+' with your rope',intimidate:single?'Let the last raider walk away':'Demand the raiders leave',magic:'Drive off the '+n+' with magic'})[method];
 if(o.kind==='captives')return ({stealth:'Sneak in and free '+people,distract:'Distract the captors and free '+people,force:'Fight your way to '+people,ransom:'Ransom '+people})[method];
 if(o.kind==='magic')return ({study:'Study the rift and try to seal it',magic:'Seal the rift with magic',force:'Force the rift shut'})[method];
 if(o.kind==='work')return method==='scout'?'Scout a safe route for the repair crew':'Guard the repair crew';
 if(o.kind==='resource'){const worker=o.worker==='witch'?'the witch':o.worker==='wizard'?'Auren':'the workers',material=resourceName(o);return ({guard:'Protect '+worker+' while gathering '+material,scout:'Guide '+worker+' safely to '+material,stealth:'Quietly secure '+material+' yourself'})[method];}
 if(o.kind==='convoy')return method==='escort'?'Escort the convoy to the dragon':'Scout ahead and guide the convoy to the dragon';
 if(o.kind==='occupation')return ({force:'Fight to reclaim access',stealth:'Sneak in and restore access',magic:'Use magic to reclaim access'})[method]+' at '+o.at;
 return 'Approach '+n;
}
const scoutLabel=o=>o.kind==='hostile'?'Watch the '+o.name.toLowerCase()+' for an opening':o.kind==='magic'?'Look for a weakness in the rift':o.kind==='captives'?'Find out how the prisoners are guarded':'Scout the area for danger';
export function actionKey(a){
 return [a.verb,a.target,a.verb==='act'?a.method:null,a.verb==='recruit'?a.term:null,a.verb==='recruit'&&a.term==='favor'?a.favor:null,a.verb==='dragon'?a.capability:null].join('|');
}
// A proposal describes an intention, not a DC, success, reward or effect.
export function compileAction(s,raw){
 if(!raw||typeof raw!=='object'||!Object.hasOwn(VERBS,raw.verb))fail('Unknown verb');
 const {verb,target,method,term,favor,capability}=raw, label=cleanLabel(raw.label);
 if(!label)fail('Missing short choice label');
 const a={verb,target,label,...(verb==='act'?{method}:{}),...(verb==='recruit'?{term,...(term==='favor'?{favor}:{})}:{}),...(verb==='dragon'?{capability}:{})};
 const obj=targetById(s,target),gs=activeGoals(s),local=obj?.at===s.location,w=s.world,p=s.player,q=s.quest;
 if(verb==='decline')return {...a,label:s.location==='village'?'Decline and see other adventures':'Give up this quest',roll:false};
 if(verb==='return'){if(q?.status==='active')fail('Quest still active');return {...a,label:s.location==='village'?'Find another adventure':'Return to Briarwatch',roll:false};}
 if(p.hp<=0)fail('Player unconscious');
 if(!q||q.status!=='active')fail('No active quest');
 if(verb==='travel'){
  if(!w.map.nodes.some(n=>n.id===target)||target===s.location||!route(w,s.location,target))fail('Invalid destination');
  const destinations=new Set(gs.map(g=>g.at));if(gs.some(g=>g.actor==='dragon'||g.id==='monsters'))destinations.add('peak');
  if(target!=='village'&&!destinations.has(target))fail('Destination is unrelated to the current adventure');
  return {...a,roll:false,label:'Travel to '+nameAt(s,target)};
 }
 if(verb==='talk'){
  if(!obj||!local||obj.kind!=='person'||s.contact===target)fail('Cannot talk to that person here');
  return {...a,roll:false,label:'Speak with '+obj.name};
 }
 if(verb==='shop'){
  if(!townServices(s)?.shop?.some(g=>g.id===target&&g.stock&&p.gold>=g.price&&!(g.kind==='gear'&&g.owned)))fail('Purchase unavailable');
  const item=townServices(s).shop.find(g=>g.id===target);return {...a,roll:false,label:'Buy '+item.name+' ('+item.price+' gold)'};
 }
 if(verb==='use'){
  if(!townServices(s)?.consumables?.some(g=>g.id===target))fail('Item unavailable');
  return {...a,roll:false,label:'Use '+townServices(s).consumables.find(g=>g.id===target).name};
 }
 if(verb==='rest'){
  if(s.location!=='village'||p.hp===p.maxHp||p.gold<4)fail('Cannot rest now');
  return {...a,roll:false,label:'Rest at the inn (4 gold)'};
 }
 if(verb==='deliver'){
  const cargo=s.cargo?.find(c=>c.id===target);if(s.location!=='village'||!cargo)fail('No cargo to deliver here');
  return {...a,roll:false,label:'Deliver '+cargo.name};
 }
 if(verb==='recruit'||verb==='claim'){
  if(!local||obj?.kind!=='person'||s.contact!==target||(term!=='favor'||verb==='claim')&&!availableAllies(s).some(x=>x.id===target))fail('Companion unavailable, or speak to them first');
  if(verb==='claim'){
   if(s.agreement?.npc!==target||!s.agreement.fulfilled)fail('Favor is not fulfilled');
   return {...a,roll:false,label:'Ask '+obj.name+' to honor the agreement'};
  }
  if(s.agreement?.npc===target)fail('Honor the existing agreement before negotiating another');
  if(!obj.terms.includes(term))fail('That NPC does not accept this kind of offer');
  if(term==='favor'){
   const f=targetById(s,favor);
   if(s.agreement||!f?.goal||!obj.interests.includes(favor)||goalMet(w,f)||gs.some(g=>g.id===favor))fail('Favor needs a real unmet NPC interest separate from the main goal');
   if(!questRoute(s,[f]))fail('This favor is not currently achievable');
   const promised=structuredClone(s);if(f.goal.op==='gte')promised.world[f.field]=Math.max(count(w,f.field),f.goal.value);
   if(!availableAllies(promised).some(x=>x.id===target))fail('This favor would not make the requested help available');
   return {...a,roll:true,skill:'presence',risk:0,dc:8,name:obj.name,label:'Offer to help '+obj.name+' with '+f.name.toLowerCase()+' in exchange for aid'};
  }
  if(term==='share'&&p.party?.some(x=>x.id===target))fail('Already recruited');
  if(term==='gift'&&(target!=='elves'||count(w,'elfMushrooms')<2))fail('No mushrooms available');
  const prior=(s.negotiationFailures||{})[target]||0;
  return {...a,roll:true,skill:'presence',risk:0,dc:cap((term==='free'?12:8)+prior,4,18),name:obj.name,label:term==='share'?'Offer the guards a share of the reward':term==='gift'?'Offer the available glowing mushrooms in exchange for help':'Ask '+obj.name+' to join you'};
 }
 if(verb==='investigate'){
  if(!obj||!local||!relevant(s,obj)||!['hostile','captives','magic','work','occupation','resource','convoy'].includes(obj.kind)||s.intel?.includes(target))fail('Nothing new to investigate here');
  return {...a,roll:false,label:scoutLabel(obj),name:obj.name};
 }
 if(verb==='dragon'){
  if(s.location!=='peak'||target!=='dragon'||!obj||!relevant(s,obj))fail('Dragon not part of this encounter');
  const allowed=capability==='feed'&&gs.some(g=>g.id==='dragon-hunger')&&count(w,'dragonHunger')>=8&&count(w,'food')>=8||
   capability==='hunt'&&gs.some(g=>g.id==='monsters')&&count(w,'forestMonsters')>0||
   capability==='request-scale'&&gs.some(g=>g.id==='dragon-scale')&&count(w,'dragonHunger')<=5&&count(w,'dragonFavor')>=1&&!s.cargo?.some(c=>c.id==='dragon-scale')||
   capability==='reassure'&&gs.some(g=>g.id==='dragon-trust')&&count(w,'dragonFavor')<0&&count(w,'dragonHunger')<8;
  if(!allowed)fail('Dragon capability not available in this situation');
  return {...a,roll:true,skill:'presence',dc:cap(10+Math.floor(count(w,'dragonHunger')/3)-Math.floor(count(w,'dragonFavor')/2),5,18),risk:3,name:obj.name,label:({'feed':'Offer food to the dragon','hunt':'Ask the dragon to hunt the monsters','request-scale':'Ask the dragon for a shed scale','reassure':'Try to earn the dragon’s trust'})[capability]};
 }
 if(verb!=='act'||!obj||!local||!relevant(s,obj)||!kindMethods[obj.kind]?.includes(method))fail('Action is not supported by this local object');
 const stage=phase(s,obj);
 if(obj.kind==='occupation'){
  if(stage==='opposition'&&!['force','magic','stealth'].includes(method))fail('The occupying patrols must be driven back first');
  if(stage==='opposition'&&method==='stealth'&&encounterState(s,obj).scouted)fail('You already know their positions');
  if(stage!=='opposition'&&localThreats(s,obj).length&&!gs.some(g=>g.id===obj.id))fail('Deal with the danger here first');
  if(stage!=='opposition'&&!['guard','scout'].includes(method))fail('No occupying patrols remain here; secure the site and restore access');
 }
 if(obj.kind==='work'&&w.map.nodes.find(n=>n.id===obj.at)?.control==='goblins')fail('The builders cannot work under hostile occupation');
 if(obj.kind==='resource'&&obj.actor==='dragon')fail('Ask the dragon rather than collect a scale yourself');
 if(obj.kind==='resource'&&s.cargo?.some(c=>c.id===target))fail('Already carrying these supplies');
 if(method==='trap'&&!s.identity?.inventory?.some(x=>/rope/i.test(x))&&!p.equipment?.some(x=>/rope/i.test(x)))fail('A rope is required for this trap');
 if(method==='intimidate'&&obj.id!=='bandits')fail('Only raiders can be persuaded to withdraw');
 if(method==='ambush'&&s.alerted?.includes(target))fail('Enemies are alerted');
 if(method==='magic'&&(!(p.className==='Mage'||p.party?.some(x=>x.id==='wizard'))||count(w,'mana')<2))fail('Magic requires an available caster and crystals');
 if(method==='ransom'&&(obj.captor!=='bandits'||p.gold<4))fail('No affordable ransom to these captors');
 if(obj.kind==='work'&&(!count(w,obj.workers)||!Object.entries(obj.cost||{}).every(([k,v])=>count(w,k)>=v)))fail('Workers or materials unavailable');
 if(obj.kind==='resource'&&obj.worker==='wizard'&&count(w,'mage')<1)fail('Auren is unavailable');
 if(obj.kind==='resource'&&obj.worker==='workers'&&count(w,'workers')<1)fail('No workers available');
 if(obj.kind==='resource'&&['guard','scout'].includes(method)&&['witch','wizard'].includes(obj.worker)&&Object.entries(w.expeditionParties||{}).some(([id,l])=>id!==s.liveId&&l.expires>(s.snapshotTick||0)&&l.members?.includes(obj.worker)))fail('The gatherer is away with another expedition');
 if(obj.kind==='resource'&&obj.source&&count(w,obj.source)<1)fail('No materials available');
 const m=methods[method],danger=worldObjects(w).filter(x=>x.at===s.location&&x.kind==='hostile').reduce((n,x)=>n+x.amount,0);
 // Reconnaissance of the captors also helps a rescue, escort or local protection.
 const scouting=s.intel?.includes(target)||localThreats(s,obj).some(t=>s.intel?.includes(t.id))?2:0;
 let dc=8+Math.min(4,Math.ceil(danger/3))+(method==='force'?3:method==='ambush'?-1:method==='intimidate'?2:0)+(obj.kind==='magic'?Math.ceil(obj.amount/4):0)-scouting;
 if(w.weather==='storm')dc++;
 if(s.failed?.target===target&&s.failed?.method===method)dc+=2;
 if(obj.kind==='work'&&danger===0)dc-=2;
 if(encounterState(s,obj).scouted)dc-=3;
 if(stage==='handover'||stage==='protect'&&!danger)dc-=2;
 const risk=Math.max(0,(danger||obj.kind==='magic'?m.risk+(method==='force'?Math.min(2,Math.floor(danger/4)):0):0)-(p.equipment?.includes('Forged armor')?1:0)-(p.party?.some(x=>['guards','witch'].includes(x.id))?1:0));
 if(method==='force'&&p.equipment?.includes('Tempered weapon'))dc--;
 return {...a,label:phaseLabel(s,obj,method)||actionLabel(obj,method),roll:true,skill:m.skill,dc:cap(dc,4,20),risk,name:obj.name,damageDie:['hostile','occupation'].includes(obj.kind)&&['force','ambush','magic'].includes(method)?damageDieFor(p,{verb:m.verb}):null};
}

export function conversationOffers(s){
 const npc=targetById(s,s.contact);
 if(npc?.kind!=='person')return [];
 const proposals=[];
 if(s.agreement?.npc===npc.id&&s.agreement.fulfilled)proposals.push({verb:'claim',target:npc.id,label:'Claim agreed aid'});
 for(const term of npc.terms||[]){
  if(term==='favor'){
   for(const favor of npc.interests||[])proposals.push({verb:'recruit',target:npc.id,term,favor,label:'Offer help in return'});
  }else proposals.push({verb:'recruit',target:npc.id,term,label:'Request support'});
 }
 return proposals.flatMap(raw=>{try{return [compileAction(s,raw)]}catch{return []}});
}

function diff(before,after){return Object.fromEntries(Object.keys(after).filter(k=>typeof after[k]!=='object'&&before[k]!==after[k]).map(k=>[k,{before:before[k],after:after[k]}]));}
function clearCourier(w){Object.assign(w,{dragonCouriersMissing:0,dragonConvoyStage:'idle',dragonConvoyFood:0,dragonConvoyGuards:0,dragonConvoyDue:0,dragonConvoyCaptor:''});}
function removeHostile(w,o,amount,method){
 const hit=Math.min(o.amount,amount);add(w,o.field,-hit);
 if(o.field==='goblinFighters'){
  if(o.at===w.goblinFront&&o.at!=='camp')add(w,'goblinFrontCount',-hit);else w.goblinFrontCount=Math.min(count(w,'goblinFrontCount'),count(w,'goblinFighters'));
  // Reclassify fighters instead of creating or deleting population.
  add(w,method==='distract'?'goblinWorkers':'goblinInjured',hit);
 }
 return hit;
}
// Big groups break in waves: a clear win always routs a real share of them, so a
// large battle takes a handful of good decisions, not a dozen identical turns.
const wave=(amount,share,base)=>Math.max(base,Math.ceil(amount*share));
function successful(s,a,random){
 const w=s.world,p=s.player,o=targetById(s,a.target),method=a.method;
 if(a.verb==='recruit'){
  if(a.term==='favor'){s.agreement={npc:a.target,goal:targetById(s,a.favor),fulfilled:false};return {message:o.name+' agrees to help if you fulfill the favor first.'};}
  const message=recruit(s,a.target,[]);if(a.term==='share')s.rewardShare=(s.rewardShare||0)+2;
  return {message:message+(a.term==='share'?' They will take two gold from your eventual reward.':'')};
 }
 if(a.verb==='dragon'){
  if(a.capability==='feed'){add(w,'food',-8);w.dragonHunger=0;w.dragonFavor=Math.min(10,count(w,'dragonFavor')+1);return {message:'The dragon eats her fill and lets you leave.'};}
  if(a.capability==='hunt'){const k=count(w,'forestMonsters');w.forestMonsters=0;add(w,'dragonHunger',-Math.min(12,k*2));w.dragonFavor=Math.min(10,count(w,'dragonFavor')+1);return {message:'The dragon takes flight and destroys the monster pack.',encounter:{before:k,removed:k,remaining:0}};}
  if(a.capability==='request-scale'){s.cargo??=[];s.cargo.push({id:'dragon-scale',name:'the shed scale',field:'wizardReagents',amount:2});w.dragonFavor=Math.max(-10,count(w,'dragonFavor')-1);return {message:'The dragon permits you to take a shed scale. You still need to bring it to Auren.'};}
  w.dragonFavor=Math.min(0,count(w,'dragonFavor')+3);return {message:'The dragon listens and her hostility softens.'};
 }
 if(method==='magic')add(w,'mana',-2);
 if(o.kind==='hostile'){
  const power=a.damageDie?random(a.damageDie):null;
  const hit=removeHostile(w,o,method==='intimidate'?Math.max(1,Math.ceil(o.amount/3)):method==='trap'?wave(o.amount,.2,2):method==='distract'?Math.max(1,Math.ceil(o.amount/2)):wave(o.amount,.35,1+Math.ceil((power||3)/3)+(p.party?.length||0)),method);
  const them=hit+' '+plural(o.name,hit);const action=method==='distract'?'Your diversion draws '+them+' away from the area.':method==='trap'?'Your rope snare catches '+them+' and takes '+(hit===1?'it':'them')+' out of the fight.':method==='intimidate'?'The threat is enough: '+(hit===1?'one raider abandons the fight and leaves alive.':hit+' raiders abandon the fight and leave alive.'):method==='ambush'?'Your ambush drives back '+them+'.':method==='magic'?'Your spell drives back '+them+'.':'You strike and drive back '+them+'.';
  return {message:action+' '+(o.amount-hit===1?'One remains.':o.amount-hit?'Others remain.':'The immediate group is gone.'),encounter:{name:o.name,before:o.amount,removed:hit,remaining:o.amount-hit},damageDice:power?{die:a.damageDie,roll:power}:null};
 }
 if(o.kind==='captives'){
  if(method==='ransom'){p.gold-=4;add(w,'raiderLoot',4);}
  const k=Math.min(o.amount,method==='force'?2:3);add(w,o.field,-k);
  if(o.id==='couriers'&&count(w,o.field)===0)clearCourier(w);
  const rescue=method==='stealth'?'You slip past the captors and free ':method==='distract'?'While the captors are distracted, you free ':method==='ransom'?'The captors accept your ransom and release ':'You fight through and free ';
  return {message:rescue+(o.id==='apprentice'?'the missing apprentice':(k===1?'one ':k+' ')+(o.id==='couriers'?(k===1?'courier':'couriers'):k===1?'traveler':'travelers'))+' and get them away from danger.'};
 }
 if(o.kind==='magic'){add(w,o.field,-(method==='magic'?8:6));if(!count(w,o.field))w.riftQuietUntil=(s.snapshotTick||0)+3;return {message:({study:'You find a weakness in the pulsing runes. ',magic:'Your spell counters the unstable magic. ',force:'You force the unstable runes out of alignment. '})[method]+(count(w,o.field)?'The rift shrinks, but the magic still holds.':'The tear closes and the rune stones go dark.')};}
 if(o.kind==='occupation'){
  s.encounters??={};const e=s.encounters[o.id]??={},stage=phase(s,o),hostiles=defenders(s,o);
  if(stage==='opposition'){
   if(method==='stealth'){e.scouted=true;return {message:'You slip past the patrols and identify their positions. Their control of the area remains, but you have an opening for an attack.'};}
   delete e.secured;const target=hostiles[0],power=random(a.damageDie||6),hit=removeHostile(w,target,wave(target.amount,.35,1+Math.ceil(power/3)+(p.party?.length||0)),method);
   const remaining=target.amount-hit;
   return {message:(method==='magic'?'Your spell drives back ':'You break through the patrol and drive back ')+hit+' goblin fighters. '+(remaining?'The remaining '+remaining+' fighters still hold the area.':'The local fighters have been driven off. The entrances still need to be secured.'),encounter:{name:'goblin fighters',before:target.amount,removed:hit,remaining},damageDice:{die:a.damageDie||6,roll:power}};
  }
  if(stage==='secure'){e.secured=true;e.scouted=method==='scout';return {message:method==='scout'?'You check the approaches and confirm that no occupying patrols remain. The villagers are still waiting for a safe way back.':'You secure the entrances. The villagers are still waiting to return through them.'};}
  w[o.field]=o.goal.value;return {message:'You hold the cleared route while the villagers return to '+nameAt(s,o.at)+'. The area is back in their hands. Hostile patrols elsewhere remain.'};
 }
 if(staged(o)&&phase(s,o)==='secure'&&method!=='stealth'){
  s.encounters??={};const e=s.encounters[o.id]??={};e.secured=true;e.scouted=method==='scout';
  if(o.kind==='work')return {message:method==='scout'?'You survey the approaches and show the builders a sheltered place to work. They begin the repairs; you still need to protect them.':'You establish a perimeter around the damaged site. The builders start work under your protection.'};
  if(o.kind==='convoy')return {message:method==='scout'?'You mark a route around the dangers in the woods. The convoy can now set out under your protection.':'You secure the approach through the woods. The couriers are ready to move; the food has not reached the dragon yet.'};
  return {message:method==='scout'?'You find a route around the local danger and guide the gathering party to the site. They still need time to gather the supplies.':'You secure a path and the gathering party reaches the site. They begin gathering; stay with them until they can leave.'};
 }
 if(o.kind==='work'){for(const [k,v] of Object.entries(o.cost||{}))add(w,k,-v);add(w,o.field,o.direction*o.step);return {message:(method==='scout'?'You find a safe approach for the crew. ':'You keep watch while the crew works. ')+(goalMet(w,o)?'The repairs are finished.':'The crew completes part of the repairs.')};}
 if(o.kind==='convoy'){w.dragonHunger=0;w.dragonFavor=Math.min(10,count(w,'dragonFavor')+1);w.dragonDeliveries=count(w,'dragonDeliveries')+1;clearCourier(w);s.location='peak';return {message:'The couriers reach the peak with the food. The dragon eats and the couriers set off home.'};}
 if(o.kind==='resource'){
  const k=Math.min(o.step,o.source?count(w,o.source):o.step);if(o.source)add(w,o.source,-k);
  const material=resourceName(o);
  if(['guard','scout'].includes(method)){
   add(w,o.field,k);
   const worker=o.worker==='witch'?'The witch':o.worker==='wizard'?'Auren':'The workers';
   return {message:(method==='guard'?'You keep watch and hold the danger at bay. ':encounterState(s,o).secured?'You guide the gathering party away from danger with their supplies. ':'You find a safe route and guide the gathering party through. ')+worker+(worker==='The workers'?' gather ':' gathers ')+material+' and sends the supplies safely back to Briarwatch.'.replace('sends',worker==='The workers'?'send':'sends')};
  }
  s.cargo??=[];s.cargo.push({id:o.id,name:material,field:o.field,amount:k});
  return {message:'You slip past the danger and secure '+material+'. You still need to bring it back to Briarwatch.'};
 }
 fail('Unsupported object');
}
// Checks and combat dice are generated internally, never by the player.
export function adaptiveCheck(s,a){
 const c=checkFor(s.player,a);
 return {skill:c.skill,modifier:c.modifier,dc:c.dc,target:c.target,risk:c.risk};
}
// Wounds stay meaningful as heroes grow: a level 1 hero (about 12 health) takes
// the base injury, a level 24 hero (58 health) three times as much.
const toughness=p=>Math.max(1,Math.round((p.maxHp||12)/18));
export function executeAdaptive(s,raw,random=rollDefault){
 const a=compileAction(s,raw),w=s.world,p=s.player,before=structuredClone(w),start={hp:p.hp,gold:p.gold,xp:p.xp,level:p.level},from=s.location;
 let outcome={message:''},success=true,die=null,check=null,injury=0,damage=null;
 if(a.roll){
  check=adaptiveCheck(s,a);
  die=random(20);
  if(!Number.isInteger(die)||die<1||die>20)fail('Enter a D20 result between 1 and 20.');
  success=die!==1&&(die===20||die+check.modifier>=check.dc);
  if(a.verb==='act'&&a.damageDie&&p.className==='Ranger'&&p.ammo>0)p.ammo--;
  if(success){outcome=successful(s,a,random);damage=outcome.damageDice||null;if(a.verb==='act'&&['force','ambush','magic'].includes(a.method)&&outcome.encounter?.remaining>0){injury=Math.min(p.hp,Math.max(1,Math.min(2,Math.ceil(outcome.encounter.remaining/6)))*toughness(p));p.hp-=injury;outcome.message+=outcome.encounter.remaining===1?' The last one strikes back.':' The rest strike back.';}}
  else{
   if(check.risk>0){injury=Math.min(p.hp,Math.min(check.risk,random(Math.max(4,check.risk)))*toughness(p));p.hp-=injury;}
   if(a.verb==='recruit'){s.negotiationFailures??={};s.negotiationFailures[a.target]=Math.min(4,(s.negotiationFailures[a.target]||0)+1);}
   s.failed={target:a.target,method:a.method};
   const obj=targetById(s,a.target),stage=obj&&phase(s,obj);
   const protectionFailure=obj?.kind==='resource'&&stage==='protect'&&['guard','scout'].includes(a.method)?(a.method==='guard'?'The monsters interrupt the gathering. The party has to stop and shelter; no supplies have reached Briarwatch.':'The route back is not safe. The gathering party has to wait; the supplies have not reached Briarwatch.'):obj?.kind==='work'&&stage==='protect'?'The repair crew cannot continue under the danger. They stop work and wait for cover.':obj?.kind==='convoy'&&stage==='escort'?'The couriers are forced to halt before reaching the dragon. The food remains undelivered.':null;
   const failure=protectionFailure||({force:'Your attack is beaten back.',ambush:'Your ambush is spotted before you can strike.',distract:'They see through your diversion.',trap:'The rope fails to hold; they break free.',intimidate:'The raiders refuse to back down.',stealth:'Your cover is blown before you can finish.',study:'The unstable magic resists your attempt.',magic:'Your spell fails to take hold.',ransom:'The captors reject your offer.',guard:'You cannot secure the area.',scout:'You cannot find a safe route.',escort:'You cannot get the convoy through.'})[a.method]||'Your approach fails.';
   outcome={message:(a.verb==='recruit'?a.name+(['elves','guards'].includes(a.target)?' refuse':' refuses')+' these terms.':a.verb==='dragon'?'The dragon refuses your request.':failure)};
  }
  if(a.verb==='act'&&['hostile','captives','occupation'].includes(targetById({world:before},a.target)?.kind)){s.alerted??=[];if(!s.alerted.includes(a.target))s.alerted.push(a.target);}
  if(success)s.failed=null;
  if(die===20)outcome.message='Your timing is exceptional. '+outcome.message;
  if(die===1)outcome.message='Nothing goes as planned. '+outcome.message;
  // Every wound has a visible cause, even when the narrator is unavailable.
  if(injury&&!success)outcome.message+=a.verb==='dragon'?' A sweep of her tail throws you back.':targetById({world:before},a.target)?.kind==='magic'?' The magic lashes out at you.':' You take a blow before you can pull back.';
  if(injury)outcome.message+=' You lose '+injury+' health.';
 }else if(a.verb==='travel'){for(const o of worldObjects(w).filter(o=>o.at===from&&staged(o))){if(s.encounters?.[o.id])delete s.encounters[o.id].secured;}s.location=a.target;s.contact=null;const crew=activeGoals(s).find(g=>g.at===a.target&&!g.actor&&['work','resource'].includes(g.kind)),who=crew&&(crew.kind==='work'?'The repair crew':crew.worker==='witch'?'The witch':crew.worker==='wizard'?'Auren':'The gatherers');outcome.message='You travel from '+nameAt(s,from)+' to '+nameAt(s,a.target)+'.'+(who?' '+who+(['The witch','Auren','The repair crew'].includes(who)?' follows':' follow')+' at a safe distance.':'');}
 else if(a.verb==='talk'){s.contact=a.target;outcome.message='You approach '+targetById(s,a.target).name+'.';}
 else if(a.verb==='investigate'){s.intel??=[];s.intel.push(a.target);const o=targetById(s,a.target),threats=localThreats(s,o);
 outcome.message=threats.length?'You watch the area and count '+threats.map(t=>t.amount+' '+t.name).join(' and ')+'. Your next attempt will be easier.':o.kind==='magic'?'You circle the rift and learn the rhythm of its pulses. Your next attempt will be easier.':'You look over the area and find a safer way in. Your next attempt will be easier.';}
 else if(a.verb==='claim'){outcome.message=recruit(s,a.target,[]);s.agreement=null;}
 else if(a.verb==='deliver'){
  const c=s.cargo.find(x=>x.id===a.target);add(w,c.field,c.amount);s.cargo=s.cargo.filter(x=>x.id!==a.target);outcome.message='You deliver '+c.name+' to the people who need it.';
 }else if(a.verb==='shop'||a.verb==='use'){const r=townAction(s,a.verb==='shop'?{shop:a.target}:{useItem:a.target},random);outcome=r.context.outcome;}
 else if(a.verb==='rest'){p.gold-=4;add(w,'gold',4);p.hp=p.maxHp;outcome.message='You rest at the inn and recover.';}
 else fail('Session verb handled separately');
 if(s.agreement&&!s.agreement.fulfilled&&goalMet(w,s.agreement.goal))s.agreement.fulfilled=true;
 s.world=geography(w);
 if(s.quest?.status==='active'){
  s.quest.history??=[];s.quest.history.push({turn:s.turn,verb:a.verb,target:a.target,method:a.method,label:a.label,success,outcome:outcome.message});
  if(s.quest.history.length>40)s.quest.history.shift();
  if(p.hp<=0){s.quest.status='failed';const loss=Math.ceil(p.gold/2);p.gold-=loss;s.location='village';outcome.message+=' You collapse and are carried back to Briarwatch.'+(loss?' You lose some gold.':'');}
  else if(goalsMet(s.world,s.quest)){
   s.quest.status='completed';const share=Math.min(4,s.rewardShare||0),pay=8-share;
   add(w,'gold',-Math.min(8,count(w,'gold')));p.gold+=pay;
   const xp=50+Math.min(50,s.quest.history.filter(x=>x.success&&['act','dragon'].includes(x.verb)).length*10);p.xp+=xp;const old=p.level;p.level=1+Math.floor(p.xp/100);
   if(p.level>old){const k=2*(p.level-old);p.maxHp+=k;p.hp=Math.min(p.maxHp,p.hp+k);}
   outcome.message+=' Your adventure is complete.';
  }
 }
 return {state:s,context:{event:s.quest?.status==='active'?'result':'end',attempt:a,outcome:{...outcome,dice:die===null?null:{roll:die,success},changes:diff(before,s.world)},from,worldChanged:true,playerChanges:{healthLost:start.hp-p.hp,goldEarned:p.gold-start.gold,xpEarned:p.xp-start.xp,levelsGained:p.level-start.level},lastRoll:die===null?null:{die:20,roll:die,success,...check,injury,damage}}};
}

// Prove a route using the actual compiler/resolver on a private copy. These are
// optimistic feasibility checks, not a scripted adventure or guaranteed rolls.
export function questRoute(state,goals){
 if(!goals.length||state.player.hp<=0)return null;
 const orders=xs=>xs.length<2?[xs]:xs.flatMap((x,i)=>orders(xs.filter((_,j)=>j!==i)).map(rest=>[x,...rest]));
 const proposal=(verb,target,extra={})=>({verb,target,label:'Check approach',...extra});
 const maximum=sides=>sides;
 for(const order of orders(goals)){
  const s=structuredClone(state);s.player.hp=s.player.maxHp;
  s.quest={status:'active',goals,conditions:goals.map(g=>({field:g.field,...g.goal})),history:[]};
  const steps=[];
  for(const g of order){
   for(let i=0;i<24&&!goalMet(s.world,g)&&s.quest.status==='active';i++){
    let candidates=[];
    const cargo=s.cargo?.find(c=>c.id===g.id||c.field===g.field&&g.goal.op==='gte'&&g.kind==='resource');
    if(cargo)candidates=[s.location==='village'?proposal('deliver',cargo.id):proposal('travel','village')];
    else if(s.location!==g.at)candidates=[proposal('travel',g.at)];
    else if(g.actor==='dragon')candidates=[proposal('dragon','dragon',{capability:g.id==='dragon-scale'?'request-scale':g.id==='dragon-hunger'?'feed':'reassure'})];
    else candidates=(METHODS[g.kind]||[]).map(method=>proposal('act',g.id,{method}));
    // The best direct combat result can vary by class. A successful dragon
    // hunt is an alternative for monster goals, even when direct combat fails.
    if(g.id==='monsters')candidates.push(s.location==='peak'?proposal('dragon','dragon',{capability:'hunt'}):proposal('travel','peak'));
    let moved=false;
    for(const a of candidates){
     try{
      const trial=structuredClone(s);const r=executeAdaptive(trial,a,maximum);
      if(r.context.lastRoll?.success===false)continue;
      Object.assign(s,trial);steps.push(a);moved=true;break;
     }catch{}
    }
    if(!moved)break;
   }
   if(!goalMet(s.world,g))break;
  }
  if(goalsMet(s.world,s.quest))return steps;
 }
 return null;
}

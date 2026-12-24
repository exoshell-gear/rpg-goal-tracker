// What can be true about the world, and how bad it is. These are gauges, not quests:
// a quest is whatever gauge is hurting people most right now, solved however the hero likes.
import {PLACES} from './names.js';
const n=(w,k)=>Number(w[k]||0),pop=w=>n(w,'population')||48;
const front=(w,at)=>w.goblinFront===at?Number(w.goblinFrontCount??Math.ceil(n(w,'goblinFighters')/2)):0;
const held=(at,field)=>({at,bad:'high',weight:at==='village'?1.6:1,calm:0,crisis:4,read:w=>w[field]==='goblins'?Math.max(1,front(w,at)):0,
 say:v=>v?v+' goblins hold '+PLACES[at]:PLACES[at]+' is free',about:'Goblins have taken '+PLACES[at]+'.',
 write:(w,v)=>{const now=front(w,at);routGoblins(w,Math.max(0,now-v),true);if(v<=0){w[field]=at==='woods'?'shared':'villagers';if(at==='village'){Object.assign(w,{relations:'uneasy',phase:'preparing',tension:50,readiness:0,morale:Math.max(45,n(w,'morale'))});}w.goblinFront='camp';w.goblinFrontCount=0;}}});
// Beaten goblins are wounded or run for good. Nobody is conjured and the head count always adds up.
function routGoblins(w,k,atFront=false){k=Math.min(k,n(w,'goblinFighters'));const gone=Math.floor(k/2);w.goblinFighters=n(w,'goblinFighters')-k;w.goblinInjured=n(w,'goblinInjured')+k-gone;w.goblins=n(w,'goblins')-gone;
 w.goblinFrontCount=Math.max(0,Math.min(n(w,'goblinFighters'),n(w,'goblinFrontCount')-(atFront||w.goblinFront!=='camp'?k:0)));}
const many=(one,plural)=>v=>v===0?'no '+plural:v===1?'one '+one:v+' '+plural;
const level=words=>v=>words.find(([max])=>v<=max)?.[1]||words.at(-1)[1];
export const FACTS={
 dragonHunger:{at:'peak',bad:'high',weight:1.5,calm:3,crisis:11,share:1,say:level([[3,'the dragon is fed'],[6,'the dragon is getting hungry'],[9,'the dragon is hungry and restless'],[12,'the dragon is starving']]),truth:'The dragon is female and highly intelligent.',about:'She only spares the village while it feeds her. Starving, she attacks it.',from:['food','goblinFood','forestMonsters'],or:'dragonAway'},
 dragonAway:{at:'peak',bad:'low',weight:0,calm:18,crisis:0,read:(w,t)=>Math.max(0,n(w,'dragonRestUntil')-t),write:(w,v,t)=>{w.dragonRestUntil=t+v;w.dragonTarget='none'},step:[8,14,22],say:v=>v>=18?'the dragon will leave the village alone for now':v?'the dragon is holding back for a little while':'nothing is holding the dragon back',about:'Keeping her away without feeding her: driving her off, calming her, striking a deal, hiding the village.'},
 dragonFavor:{at:'peak',bad:'low',weight:.6,calm:0,crisis:-10,min:-10,max:10,step:[1,2,4],gain:4,say:v=>v>=4?'the dragon tolerates humans':v>=0?'the dragon is wary of humans':v>-6?'the dragon resents the village':'the dragon hates the village',about:'How she feels about the village.'},
 dragonCouriersMissing:{at:'woods',bad:'high',weight:1.1,calm:0,crisis:1.5,say:many('food courier is missing','food couriers are missing'),about:'They carried the dragon’s food and never came back.',write:(w,v)=>{w.dragonCouriersMissing=v;if(!v)Object.assign(w,{dragonConvoyStage:'idle',dragonConvoyFood:0,dragonConvoyGuards:0,dragonConvoyDue:0,dragonConvoyCaptor:''})}},
 villageHeld:held('village','control'),farmHeld:held('farm','farmControl'),mineHeld:held('mine','mineControl'),woodsHeld:held('woods','woodsControl'),
 goblinFighters:{at:'camp',bad:'high',weight:1,calm:7,crisis:20,say:many('goblin fighter','goblin fighters'),about:'Left alone the tribe grows into an army and besieges the village.',write:(w,v)=>routGoblins(w,n(w,'goblinFighters')-v)},
 roadRaiders:{at:'road',bad:'high',weight:.9,calm:2,crisis:10,say:many('raider on the East Road','raiders on the East Road'),about:'Human bandits. They rob traders, take prisoners and choke off supplies.',truth:'The raiders are human bandits, not goblins.'},
 missingTravelers:{at:'road',bad:'high',weight:1.1,calm:0,crisis:3,say:many('traveler held captive','travelers held captive'),about:'Prisoners of the road raiders.',truth:'Their captors are the road raiders: human bandits, not goblins.'},
 forestMonsters:{at:'woods',bad:'high',weight:.9,calm:4,crisis:15,say:many('creature in the woods','creatures in the woods'),about:'They attack foragers and the dragon’s couriers, and trample crops when the woods get crowded.'},
 riftPressure:{at:'rift',bad:'high',weight:.9,calm:1,crisis:9,say:level([[0,'the rift is closed'],[3,'the rift is a faint crack'],[7,'the rift is open and unstable'],[12,'the rift is tearing wide open']]),about:'A magical tear. Creatures come through it.',write:(w,v,t)=>{w.riftPressure=v;if(v<=1){w.riftPressure=0;w.riftQuietUntil=t+12}}},
 apprenticeMissing:{at:'mine',bad:'high',weight:1.7,calm:0,crisis:1,say:v=>v?'the blacksmith’s young apprentice is missing':'the apprentice is safe at the forge',about:'He was told never to go near the battlefields.',truth:'He is a young boy, somewhere near the old battlefield by Ironhill Mine. The blacksmith loves him like a son.'},
 food:{at:'farm',bad:'low',weight:1.3,calm:w=>pop(w)*2,crisis:w=>pop(w)*.4,step:[8,18,32],gain:44,max:600,say:(v,w)=>{const d=v/pop(w);return d<.3?'the food is almost gone':d<1?'less than a day of food left':d<2?'food for about a day':d<3?'food for a couple of days':'plenty of food'},about:'Everyone in the village eats from the same stores.',from:['goblinFood','shopFood','wild']},
 farmBlight:{at:'farm',bad:'high',weight:.9,calm:2,crisis:7,say:level([[0,'the crops are healthy'],[2,'a little blight in the fields'],[5,'blight is spreading through the crops'],[8,'blight is destroying the crops']]),about:'Rotting crops mean less food for everyone.'},
 defense:{at:'village',bad:'low',weight:.7,calm:10,crisis:1,step:[2,4,6],gain:6,max:25,say:v=>v<3?'the village walls are in ruins':v<8?'the walls are badly damaged':v<14?'the walls are holding':'the walls are strong',about:'What stands between the village and an attack.'},
 morale:{at:'village',bad:'low',weight:.7,calm:40,crisis:8,step:[5,10,18],gain:20,max:100,say:v=>v<12?'the villagers have lost hope':v<30?'the villagers are frightened':v<60?'the villagers are holding on':'the villagers are in good spirits',about:'A village that gives up surrenders.'},
 injured:{at:'village',bad:'high',weight:.8,calm:1,crisis:5,say:many('wounded guard','wounded guards'),about:'They cannot defend anyone until they heal.',write:(w,v)=>{const k=n(w,'injured')-v;w.injured=v;w.warriors=n(w,'warriors')+k}},
 roadDamage:{at:'road',bad:'high',weight:.6,calm:2,crisis:8,say:level([[1,'the road is in good shape'],[3,'the road is rough'],[8,'the road is wrecked']]),about:'No wagons, no trade and no help from outside.'},
 elfMushrooms:{at:'woods',bad:'low',weight:.35,calm:3,crisis:0,step:[2,3,5],gain:4,max:16,say:v=>v<1?'the High Elves are out of glowing mushrooms':v<4?'the High Elves are running low on glowing mushrooms':'the High Elves have plenty of mushrooms',about:'The only thing that gets the High Elves to help anyone.',from:['mooncaps','wild']},
 wizardReagents:{at:'mine',bad:'low',weight:.35,calm:4,crisis:0,step:[2,3,5],gain:4,max:16,say:v=>v<2?'the wizard has run out of materials':v<5?'the wizard is short of materials':'the wizard has what he needs',about:'Goblin scraps, monster parts, crystals, dragon flame: his odd jobs.',from:['salvage','wild']},
 herbs:{at:'woods',bad:'low',weight:.35,calm:4,crisis:0,step:[2,4,6],gain:5,max:16,say:v=>v<2?'the witch is out of herbs':v<5?'the witch is short of herbs':'the witch has enough herbs',about:'No herbs, no healing potions.',from:['wild']}
};
const SOURCES={
 food:{say:'the village’s own food',take:w=>n(w,'food')>=8&&(w.food-=8,true),ok:w=>n(w,'food')>=16},
 goblinFood:{say:'food stolen from the goblins',ok:w=>n(w,'goblinFood')>=8,take:(w,k)=>{const x=Math.min(n(w,'goblinFood'),k||8);w.goblinFood-=x;return x}},
 forestMonsters:{say:'meat from creatures hunted in the woods',ok:w=>n(w,'forestMonsters')>=2,take:w=>{w.forestMonsters-=2;return true}},
 shopFood:{say:'the shopkeeper’s stock',ok:w=>n(w,'shopFood')>=4,take:(w,k)=>{const x=Math.min(n(w,'shopFood'),k);w.shopFood-=x;return x}},
 mooncaps:{say:'the glowing mushroom patch',ok:w=>n(w,'mooncaps')>=1,take:(w,k)=>{const x=Math.min(n(w,'mooncaps'),k);w.mooncaps-=x;return x}},
 salvage:{say:'scraps left on the battlefield',ok:w=>n(w,'salvage')>=1,take:(w,k)=>{const x=Math.min(n(w,'salvage'),k);w.salvage-=x;return x}},
 wild:{say:'what can be found in the wild',ok:()=>true,take:(w,k)=>Math.min(k,18)}
};
const val=(x,w)=>typeof x==='function'?x(w):x;
export const read=(w,k,t=0)=>FACTS[k].read?FACTS[k].read(w,t):n(w,k);
export const say=(w,k,t=0)=>FACTS[k].say(read(w,k,t),w);
export function severity(w,k,t=0){const f=FACTS[k],v=read(w,k,t),c=val(f.calm,w),x=val(f.crisis,w);
 if(k==='missingTravelers'&&v&&!n(w,'roadRaiders'))return 0;
 return Math.max(0,Math.min(1.2,(v-c)/(x-c)))*f.weight;}
// The heart of it: nothing here is a list of quests. It is the state of the world, worst first.
export function troubles(w,t=0){return Object.keys(FACTS).map(k=>({fact:k,severity:severity(w,k,t)})).filter(x=>x.severity>.12&&!(x.fact==='dragonHunger'&&read(w,'dragonAway',t)>=18)).sort((a,b)=>b.severity-a.severity);}
export const sourcesFor=(w,k)=>(FACTS[k].from||[]).filter(x=>SOURCES[x].ok(w));
export const sourceName=x=>SOURCES[x]?.say;
export function target(w,k,t=0){const f=FACTS[k],v=read(w,k,t),c=val(f.calm,w);return f.bad==='high'?c:f.gain?Math.min(c,v+f.gain):c;}
export function solved(w,q,t=0){const hit=(k,goal)=>FACTS[k].bad==='high'?read(w,k,t)<=goal:read(w,k,t)>=goal;return hit(q.fact,q.target)||!!FACTS[q.fact].or&&hit(FACTS[q.fact].or,val(FACTS[FACTS[q.fact].or].calm,w));}
// Bold plans change more. tier: 0 careful, 1 solid, 2 bold.
export function change(w,k,tier,t=0,source=null,scale=1){
 const f=FACTS[k],v=read(w,k,t);let by;
 if(f.bad==='high'){by=f.share?Math.ceil(v*[.4,.6,1][tier]):Math.ceil(v*[.2,.35,.55][tier])+[1,1,2][tier];by=Math.min(v,Math.max(1,Math.ceil(by*scale)));}
 else by=Math.max(1,Math.round(f.step[tier]*scale));
 if(source){const got=SOURCES[source].take(w,f.bad==='high'?8:by);if(!got)return 0;if(typeof got==='number'&&f.bad==='low')by=Math.min(by,got);}
 const next=f.bad==='high'?v-by:Math.min(f.max??999,v+by);
 if(f.write)f.write(w,next,t);else w[k]=next;
 return Math.abs(next-v);
}
export function worsen(w,k,t=0){const f=FACTS[k],v=read(w,k,t);if(/Held$|Missing$|^dragonAway$|^goblinFighters$|^injured$/.test(k))return false;
 const caps={dragonHunger:12,roadRaiders:16,forestMonsters:24,riftPressure:12,farmBlight:8,roadDamage:8,missingTravelers:v};
 const next=f.bad==='high'?Math.min(caps[k]??v,v+1):Math.max(f.min??0,v-Math.ceil(f.step[0]/2));w[k]=next;return next!==v;}

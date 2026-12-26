// The people. Everybody has places to be, reasons to go there, and people they look for or stay away from.
// Nothing here is made up as they go: each reason comes from what is really happening in the world at that hour.
// For now, their walks change nothing else in the world. We are watching first.
import {TOWN,NODES,way,fly,inTown} from './land.js';
import {MAP} from './spots.js';
import {num} from './sim.js';
export const WHO={mara:['Mara','hall'],smith:['The blacksmith','smithy'],boy:['The boy and the wolf','smithy'],witch:['The witch','The enchanted forest'],wizard:['The wizard','wizard'],keeper:['The shopkeeper','shop'],healer:['One of the healers','healing'],sister:['The other healer','healing'],elves:['The high elves','The woods'],dragon:['The dragon','The mountain']};
const HOUSE=[['smith','boy'],['healer','sister']]; // they live together, so it is not news when they meet
const KEEP=24;
export const nameOf=p=>TOWN[p]?.[2]||{north:'The north gate',south:'The south gate',east:'The east gate',west:'The west gate'}[p]||p;
const once=(me,key,w)=>{if(me.did?.[key]===Math.floor(w.tick/24))return false;(me.did??={})[key]=Math.floor(w.tick/24);return true;};
const boyGone=w=>w.boy.at!=='forge';
// What each of them wants to do now: where, what, and for how long at least.
const DAY={
 mara(w,h,me){
  if(h<6||h>=22)return ['hall','Sleeping'];
  if(h===7&&w.team.away&&w.team.due===w.tick+8&&once(me,'bye',w))return ['north','Saying goodbye to the warriors who feed the dragon',.4];
  if(h===7)return ['wall','Deciding who guards what today'];
  if(h===9&&w.gear<45&&once(me,'gear',w))return ['smithy','Asking the blacksmith for better weapons',.4];
  if(h===11&&(w.undead||0)>=2&&w.wizard.home&&me.was!=='undead'&&once(me,'undead',w)){me.was='undead';return ['wizard','Asking the wizard about the undead',.6];}
  if(h===11&&w.shop.potion===0&&w.witch.at==='home'&&once(me,'potions',w))return ['The enchanted forest','Asking the witch for potions',.4];
  if((w.undead||0)<2)me.was=null;
  if(h===10&&w.wounded&&once(me,'sick',w))return ['healing',`Visiting the wounded (${w.wounded})`,.7];
  if(h===13&&w.worry!=='walls'&&once(me,'worry',w))return w.worry==='mine'?['The mine','Looking at the mine. It is what she worries about most',.6]:w.worry==='road'?['north','Asking the warriors about the road. It is what she worries about most',1]:['The farms','Looking at the farms. They are what she worries about most',1];
  if(boyGone(w)&&h===17&&once(me,'boy',w))return ['smithy','Asking the blacksmith if there is news about the boy',.6];
  if(h===20)return ['wall','Walking along the wall'];
  return ['hall',w.food<150?'Counting the food. There is not much left':'Working'];},
 smith(w,h,me){
  if(h>=21&&h<23)return ['wall','Counting the fires of the orcs, like every night'];
  if(h<6||h>=23)return ['smithy','Sleeping'];
  if(boyGone(w)&&h===9&&w.tick-w.boy.since>18&&once(me,'search',w))return ['The battlefield','Looking for the boy',1.5];
  if(boyGone(w)&&(h===7||h===12||h===18))return ['west','Waiting for the boy'];
  if(w.smith.iron<4&&!w.mine.afraid&&w.spiders?.at!=='The mine'&&h>=8&&h<13&&once(me,'iron',w))return ['The mine','Asking the miners for iron',.5];
  if(h===17&&w.tick%48<24)return ['shop','Bringing what he made to the shop',.3];
  return ['smithy',boyGone(w)?'Sitting at the cold fire. He cannot work while the boy is gone':w.smith.iron<2?'Waiting for iron':'Making weapons'];},
 boy(w,h,me){
  if(boyGone(w))return ['The old watchtower','Hiding from the orcs',1];
  if(w.boy.trip===w.tick||me.at==='smithy'&&w.tick-(w.boy.trip??-99)<3&&once(me,'trip',w))return ['The battlefield','Looking for iron. The blacksmith does not know',.5];
  if(h<6||h>=21)return ['smithy','Sleeping'];
  if(h>=7&&h<10&&w.warriors>=6)return ['yard','Training with the warriors'];
  if(h===12&&w.tick%48<24)return ['shop','Buying food. The wolf eats a lot',.3];
  if(h===19&&w.weather!=='storm')return ['yard','Playing with the wolf'];
  return ['smithy','Helping the blacksmith'];},
 witch(w,h,me,L){
  if(!['home','woods'].includes(w.witch.at))return ['The woods','In trouble',1];
  if(w.witch.at==='woods')return ['The woods','Picking herbs'];
  const g=w.witch.gave,he=L.wizard?.to;
  if(g&&w.tick-g.t<3){
   if(g.potions&&he==='shop'&&me.did?.potions!==g.t){return ['west','Waiting until the wizard has left the shop'];}
   if(g.potions&&me.did?.potions!==g.t){(me.did??={}).potions=g.t;return ['shop',`Bringing ${num(g.potions).toLowerCase()} ${g.potions===1?'potion':'potions'} to the shop`,.3];}
   if(g.herbs&&me.did?.herbs!==g.t){(me.did??={}).herbs=g.t;return ['healing','Bringing herbs to the healers',.5];}}
  if(h<7||h>=22)return ['The enchanted forest','Sleeping'];
  return ['The enchanted forest',w.witch.herbs>=2?'Making potions':'At home. She has almost no herbs left'];},
 wizard(w,h,me){
  if(!w.wizard.home)return ['Other towns','Selling potions and spells in other towns',2];
  if(w.wizard.visit===w.tick)return ['The mountain','Bringing food to the dragon',1.5];
  if(h===9&&Math.floor(w.tick/24)%3===0&&w.weather!=='storm'&&once(me,'dragon',w))return ['The mountain','Visiting the dragon',2];
  if(h>=16&&h<21&&h>=16+Math.floor(w.tick/24)*7%3&&w.wizard.made&&me.did?.made!==w.wizard.made){(me.did??={}).made=w.wizard.made;return ['shop','Bringing an expensive potion to the shop',.4];}
  if(h===13&&(w.undead||0)>=2&&Math.floor(w.tick/24)%4===1&&once(me,'proof',w))return ['The battlefield','Looking for proof that there is a necromancer',1];
  if(h===17&&Math.floor(w.tick/24)%4===2&&once(me,'shop',w))return ['shop','Asking the shopkeeper if his potions sell well',.4];
  if(h>=3&&h<8)return ['wizard','Sleeping'];
  return ['wizard',w.shop.great<2?'Working on a potion':'Working on something new'];},
 keeper:(w,h)=>['shop',h<6||h>=22?'Sleeping':'Selling things'],
 healer:(w,h)=>['healing',w.wounded?`Taking care of the wounded (${w.wounded})`:h<6||h>=22?'Sleeping':h===7?'Praying':'Nobody is hurt right now'],
 sister(w,h,me){
  if(h>=10&&h<16&&w.healers.herbs<4&&w.witch.at==='home'&&once(me,'herbs',w))return ['The enchanted forest','Asking the witch for herbs',.4];
  return ['healing',w.wounded?'Helping her sister':h<6||h>=22?'Sleeping':h===7?'Praying':'Making bandages'];},
 elves:(w)=>['The woods',w.elves.mushrooms<=0?'Out of mushrooms. Somebody has to get up':'Talking about whether the world is real'],
 dragon(w,h,me){
  if(w.mourn?.since===w.tick)return ['Briarwatch','Attacking the village',.4];
  if(w.dragon.full>=70&&h===12&&w.weather!=='storm'&&once(me,'cows',w))return ['The farms','Flying around over the cows. She thinks they are hers',.8];
  return ['The mountain',w.dragon.full>=70?'Sleeping. She is full':w.dragon.full>=40?'Lying in the sun':w.dragon.full>=15?'Hungry. She is watching the road':'Starving'];}
};
const r2=n=>Math.round(n*1000)/1000;
// A part of somebody's day: [start, end, map (v = village, l = land), where to, what, the points they walk through]. No points: they stay there.
function move(w,id,L,T){
 const me=L[id];let guard=0;
 while(me.t<T-1e-6&&guard++<12){
  const now=me.s.at(-1);
  // They stay until they are done with what they came for.
  if(me.hold>me.t+1e-6){if(now&&!now[5])now[1]=r2(me.hold);else me.s.push([r2(me.t),r2(me.hold),inTown(me.at)?'v':'l',me.at,me.what]);me.t=me.hold;continue;}
  const [to,what,least=0]=DAY[id](w,Math.floor(me.t+1e-6)%24,me,L);
  if(to!==me.at){
   let t=me.t;for(const p of id==='dragon'?fly(me.at,to):way(me.at,to)){me.s.push([r2(t),r2(t+p.h),p.m,to,what,p.pts]);t+=p.h;}
   me.at=me.to=to;me.t=t;me.what=what;me.hold=t+least;continue;}
  const end=Math.floor(me.t+1e-6)+1,last=now;
  if(last&&!last[5]&&last[3]===to&&last[4]===what)last[1]=r2(end);else me.s.push([r2(me.t),r2(end),inTown(to)?'v':'l',to,what]);me.what=what;me.t=end;
 }
}
export function where(me,t){
 const s=me.s.findLast(s=>s[0]<=t+1e-6)||me.s[0];if(!s)return null;if(!s[5]||t>=s[1]){const p=s[5]?.at(-1)||(s[2]==='v'?TOWN[s[3]]:NODES[s[3]]);return {m:s[2],x:p[0],y:p[1],to:s[3],what:s[4],walks:false};}
 const l=s[5],d=l.slice(1).map((p,i)=>Math.hypot(p[0]-l[i][0],p[1]-l[i][1])),all=d.reduce((a,b)=>a+b,0);let left=all*Math.max(0,t-s[0])/(s[1]-s[0]),i=0;while(i<d.length-1&&left>d[i])left-=d[i++];const k=d[i]?left/d[i]:0;
 return {m:s[2],x:l[i][0]+(l[i+1][0]-l[i][0])*k,y:l[i][1]+(l[i+1][1]-l[i][1])*k,to:s[3],what:s[4],walks:true};
}
const IN={'The woods':'in the woods','The mountain':'on the mountain','The battlefield':'on the old battlefield','The hills':'in the hills','The mountain road':'on the mountain road','The south road':'on the south road','The enchanted forest':'at the house of the witch','The mine':'in the mine'},near=p=>Object.entries(MAP).map(([k,q])=>[k,Math.hypot(q.x-p.x,q.y-p.y)]).sort((a,b)=>a[1]-b[1])[0][0],the=s=>s.replace(/^The /,'the ');
const HATES=(a,b)=>a==='witch'&&b==='wizard';
const FOE={hunt:'orc',raid:'orc',band:'orc',undead:'dead'};
// Who ran into whom in the last hour, and who was close to something dangerous.
function meetings(w,L,T){
 const ids=Object.keys(WHO),M=w.meets??=[],put=(key,t,x,k)=>{if(M.some(m=>m.key===key&&t-m.t<20))return;M.push({t:r2(t),key,x,k});if(M.length>60)M.shift();};
 const still=ids.every(i=>{const x=L[i].s.at(-1);return x&&!x[5]&&x[0]<=T-1;});if(still&&w.tick%6)return; // nobody moved, so nobody new was met
 for(let t=T-1;t<T-1e-6;t+=still?.5:.1){
  const p={};for(const i of ids)p[i]=where(L[i],t);
  for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){const i=ids[a],j=ids[b],x=p[i],y=p[j];if(!x||!y||x.m!==y.m||Math.abs(x.x-y.x)>4||HOUSE.some(h=>h.includes(i)&&h.includes(j)))continue;
   if(Math.hypot(x.x-y.x,x.y-y.y)>(x.m==='v'?4:.03))continue;if(x.what==='Sleeping'||y.what==='Sleeping')continue;
   const spot=x.m==='l'?near(x):!x.walks?x.to:!y.walks?y.to:null,at=x.walks&&y.walks?(x.m==='v'?'on the street':'on the road, near '+the(near(x))):IN[spot]||'at '+the(nameOf(spot));
   const A=WHO[i][0],B=WHO[j][0].replace(/^(The|One) /,s=>s.toLowerCase());
   put(i+j,t,`${A} and ${B} met ${at}.`+(HATES(i,j)?' They said hello, and both of them left.':''),HATES(i,j)?'odd':'met');
   if(HATES(i,j))for(const q of [L.witch,L.wizard])if(q.hold>q.t)q.hold=q.t;}
  // Groups move in a straight line during the hour, so it is clear where they were.
  for(const g of w.out||[]){if(!FOE[g.k])continue;const f=t-(T-1),gx=(g.px??g.x)+(g.x-(g.px??g.x))*f,gy=(g.py??g.y)+(g.y-(g.py??g.y))*f,n=g.k==='band'?w.band?.n||0:g.n;if(!n)continue;
   for(const i of ids){const x=p[i];if(i==='elves'||i==='dragon'||x?.m!=='l'||x.to==='Other towns'&&!x.walks)continue;if(near(x)==='The enchanted forest')continue; // nothing evil gets in there
    const d=Math.hypot(x.x-gx,x.y-gy);if(d<.22)put(i+'!'+g.id,t,`${WHO[i][0]} ${i==='boy'?'were':'was'} ${x.walks?'on the road':'outside'} near ${the(near(x))}, and ${num(n).toLowerCase()} ${FOE[g.k]==='dead'?'undead':n===1?'orc':'orcs'} ${n===1?'was':'were'} only a few minutes away.`,'near');}}
 }
}
export function livesHour(w){
 const T=w.tick,L=w.lives??={};
 for(const id in WHO)L[id]??={at:WHO[id][1],to:WHO[id][1],t:T-1,s:[]};
 for(const id in WHO)move(w,id,L,T);
 meetings(w,L,T);
 for(const id in WHO)L[id].s=L[id].s.filter(s=>s[1]>T-KEEP);
 // Where the groups were, hour by hour, so that the last day can be played again.
 (w.trail??=[]).push([T,(w.out||[]).map(p=>[p.id,p.k,p.k==='team'?w.team.n:p.k==='help'?w.help?.n||0:p.k==='band'?w.band?.n||0:p.n,r2(p.x),r2(p.y)])]);if(w.trail.length>KEEP+1)w.trail.shift();
}

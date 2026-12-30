// Exploring. You walk in a circle through the four areas, and you start somewhere else every time.
// You meet one to three things before every landmark. Never two fights in a row.
import {CARDS,QUESTS} from './cards.js';
import {R,mix} from './text.js';
import {owns} from './bag.js';
export const AREAS=['x-forest','x-mountains','x-battlefield','x-farms'];
const TIMES=['Morning','Afternoon','Afternoon','Evening','Night','Night'];
const NEAR={'The dark forest':'x-forest','The mountains':'x-mountains','The battlefield':'x-battlefield','The river':'x-farms'}; // where the strange things are
// How often you meet something. The numbers are in percent, and they belong to all of them together.
export const TIERS=[['super',10],['rare',20],['uncommon',30],['common',40]];
const ULTRA=5; // Ultra rare: in 5 of 100 visits to its area.
const SKIP=['x-rules','x-witch','x-village','x-tavern'];
// Everything that can happen, and what is in it.
const inside=id=>{const seen=new Set(),todo=[id];while(todo.length){const k=todo.pop(),c=CARDS[k];if(!c||seen.has(k))continue;seen.add(k);for(const b of c.b)if(b.to)todo.push(b.to);}return [...seen].map(k=>CARDS[k]);};
const led=new Set(Object.values(CARDS).flatMap(c=>c.b.map(b=>b.to)).filter(Boolean));
const roots=Object.entries(CARDS).filter(([id,c])=>!led.has(id)&&['explore','moment','talk'].includes(QUESTS[c.q]?.group)&&!SKIP.includes(c.q)&&c.q!=='m-street'&&c.rate);
export const ALL=roots.filter(([,c])=>c.rate==='ultra'||TIERS.some(([t])=>t===c.rate)).map(([id,c])=>{const l=inside(id);
 return {id,tier:c.rate,areas:c.in||(AREAS.includes(c.q)?[c.q]:NEAR[c.place]?[NEAR[c.place]]:c.q==='m-elves'?['x-forest']:AREAS),fight:l.some(x=>['fight','boss'].includes(x.type)),orc:l.some(x=>x.foe==='Orc'),day:l.some(x=>/it is day/.test(x.text||'')),night:!!c.night,often:c.often,after:c.after||0};});
const first=a=>roots.find(([,c])=>c.q===a&&c.rate==='first')?.[0];
// The places that you always pass. The witch lives in the dark forest, too.
const lands=a=>[...roots.filter(([,c])=>c.q===a&&c.rate==='always').map(([id])=>id),...(a==='x-forest'&&CARDS['x-witch-pass']?['x-witch-pass']:[])];
const circle=()=>{const k=R(4);return AREAS.map((_,i)=>AREAS[(k+i)%4]);};
export function begin(s){s.trip={areas:circle(),i:-1,todo:[],gold:0,things:{},seen:[],fought:false,n:0};s.time=TIMES[0];}
// You are back at the gates, but you do not go home yet. Everything in your bag is still at risk, and now it is getting dark.
export function again(s){Object.assign(s.trip,{areas:circle(),i:-1,todo:[],seen:[],calm:false,soon:null});}
export function next(s){
 const t=s.trip;if(!t)return null;
 for(let k=0;k<20;k++){
  if(!t.todo.length){t.i++;if(t.i>=t.areas.length)return null;s.time=TIMES[(t.n||0)%6];t.n=(t.n||0)+1;const a=t.areas[t.i],l=mix(lands(a)),some=()=>Array.from({length:1+R(3)},()=>'meet');t.todo=[first(a),...(l.length?l.flatMap(x=>[...some(),x]):some())].filter(Boolean);
   const u=ALL.find(e=>e.tier==='ultra'&&e.areas.includes(a)&&s.done>=e.after&&!t.seen.includes(e.id));if(u&&R(100)<ULTRA){t.todo.splice(first(a)?1:0,0,u.id);t.seen.push(u.id);}}
  const what=t.todo.shift();if(what!=='meet'){t.fought=false;return what;}
  const id=meet(s,t.areas[t.i]);if(id)return id;
 }
 return null;
}
const NIGHT=22;
function meet(s,a){
 const t=s.trip;if(t.soon){const id=t.soon;t.soon=null;if(CARDS[id]&&!t.fought&&ALL.some(e=>e.id===id&&e.areas.includes(a))){t.seen.push(id);return id;}}
 const dark=['Evening','Night'].includes(s.time),l=ALL.filter(e=>e.tier!=='ultra'&&e.areas.includes(a)&&!t.seen.includes(e.id)&&!(t.fought&&e.fight)&&!(t.calm&&e.orc)&&!(e.day&&dark)&&!(e.night&&(!dark||owns(s,'Claw of the werewolf')))).map(e=>e.often===a?{...e,tier:'common'}:e);
 t.fought=false;if(!l.length)return null;
 // The werewolf only comes when it is dark. So that he is not rarer than the other super rare things, he comes first when you are in the forest at night.
 const wolf=l.find(e=>e.night&&e.tier==='super');if(wolf&&R(100)<NIGHT){t.seen.push(wolf.id);s.seen=[...s.seen,wolf.id].slice(-14);return wolf.id;}
 // First, how rare it is. Somebody who is only in one place does not come more often because nobody else is there.
 const roll=()=>{let x=R(100);return TIERS.findIndex(([,p])=>(x-=p)<0);};let at=roll(),of=TIERS[at][0]==='super'?l.filter(e=>e.tier==='super'&&(e.id!=='x-all-woman'||R(100)<17)):[];
 if(of.length>1&&of.some(e=>e.id==='x-all-woman'))of=of.filter(e=>e.id==='x-all-woman');
 while(!of.length&&TIERS[at][0]==='super')at=roll();
 if(TIERS[at][0]!=='super')of=l.filter(e=>e.tier===TIERS[at][0]);
 // If there is nothing left of that kind here, you meet the next one that is a bit more common.
 for(let k=at+1;!of.length&&k<TIERS.length;k++)of=l.filter(e=>e.tier===TIERS[k][0]);if(!of.length)of=l.filter(e=>e.tier!=='super');if(!of.length)return null;
 const w=of.map(e=>(e.id==='x-all-ambush'?.15:1)*(s.seen.includes(e.id)&&e.tier!=='super'?.35:1));let y=Math.random()*w.reduce((n,v)=>n+v,0);const e=of[w.findIndex(v=>(y-=v)<=0)]||of.at(-1);
 t.seen.push(e.id);s.seen=[...s.seen,e.id].slice(-14);return e.id;
}

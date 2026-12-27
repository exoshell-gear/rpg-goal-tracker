// Exploring. You walk in a circle through the four areas, and you start somewhere else every time.
// In every area, you meet two or three things, and you always pass the landmark. Never two fights in a row.
import {CARDS,QUESTS} from './cards.js';
import {R} from './text.js';
export const AREAS=['x-forest','x-mountains','x-battlefield','x-farms'];
const TIMES=['Morning','Afternoon','Afternoon','Evening','Night','Night'];
const NEAR={'The woods':'x-forest','The hills':'x-mountains','The old battlefield':'x-battlefield','The river':'x-farms'}; // where the strange things are
const RATE={often:6,sometimes:4,rare:1.6},SKIP=['x-rules','x-witch','x-village','x-tavern'];
const DEAD='x-battlefield-undead'; // you can meet them everywhere, but most of them are where the battle was
// Everything that can happen, and what is in it.
const inside=id=>{const seen=new Set(),todo=[id];while(todo.length){const k=todo.pop(),c=CARDS[k];if(!c||seen.has(k))continue;seen.add(k);for(const b of c.b)if(b.to)todo.push(b.to);}return [...seen].map(k=>CARDS[k]);};
const led=new Set(Object.values(CARDS).flatMap(c=>c.b.map(b=>b.to)).filter(Boolean));
const roots=Object.entries(CARDS).filter(([id,c])=>!led.has(id)&&['explore','moment'].includes(QUESTS[c.q]?.group)&&!SKIP.includes(c.q)&&c.q!=='m-street');
const elves=Object.entries(CARDS).filter(([id,c])=>c.q==='m-elves'&&!led.has(id)),own=elves.filter(([,c])=>c.rate);
export const ALL=[...roots,...own].filter(([,c])=>!['never','first','always'].includes(c.rate)).map(([id,c])=>{const l=inside(id),q=AREAS.includes(c.q)?c.q:c.q==='m-things'?NEAR[c.place]||'':c.q==='m-elves'?'x-forest':'';
 return {id,area:q,w:(RATE[c.rate]||RATE.often)*(AREAS.includes(c.q)?2:c.q==='m-things'?.5:1),fight:l.some(x=>['fight','boss'].includes(x.type)),hard:['fight','boss'].includes(c.type)||c.rate==='rare'&&l.some(x=>x.type==='boss'),orc:l.some(x=>x.foe==='Orc'),day:l.some(x=>/it is day/.test(x.text||''))};});
// Until the elves have their own moment, you only hear one of their conversations.
if(!own.length&&elves.length)ALL.push({id:'elves',area:'x-forest',w:RATE.rare*1.4});
const first=(a,r)=>roots.find(([,c])=>c.q===a&&c.rate===r)?.[0];
export function begin(s){const k=R(4);s.trip={areas:AREAS.map((_,i)=>AREAS[(k+i)%4]),i:-1,todo:[],gold:0,things:{},seen:[],fought:false,n:0,witch:R(3)};s.time=TIMES[0];}
// You are back at the gates, but you do not go home yet. Everything in your bag is still at risk, and now it is getting dark.
export function again(s){const t=s.trip,k=R(4);Object.assign(t,{areas:AREAS.map((_,i)=>AREAS[(k+i)%4]),i:-1,todo:[],seen:[],calm:false,soon:null,witch:R(3)});}
export function next(s){
 const t=s.trip;if(!t)return null;
 for(let k=0;k<12;k++){
  // The enchanted forest is between two areas, and you pass it once.
  if(!t.todo.length&&t.i>=0&&t.i===t.witch&&CARDS['x-witch-pass']){t.witch=-1;t.fought=false;return 'x-witch-pass';}
  if(!t.todo.length){t.i++;if(t.i>=t.areas.length)return null;s.time=TIMES[(t.n||0)%6];t.n=(t.n||0)+1;const l=Array.from({length:2+R(2)},()=>'meet');l.splice(R(l.length+1),0,'land');t.todo=['in',...l];}
  const what=t.todo.shift(),a=t.areas[t.i];
  if(what==='in'||what==='land'){const id=first(a,what==='in'?'first':'always');if(id){if(what==='land')t.fought=false;return id;}continue;}
  const id=meet(s,a);if(id)return id;
 }
 return null;
}
function meet(s,a){
 const t=s.trip;if(t.soon){const id=t.soon;t.soon=null;if(CARDS[id]&&!t.fought){t.seen.push(id);return id;}}
 const l=ALL.filter(e=>(!e.area||e.area===a||e.id===DEAD)&&!t.seen.includes(e.id)&&!(t.fought&&e.fight)&&!(t.calm&&e.orc)&&!(e.day&&['Evening','Night'].includes(s.time))&&!(e.id==='x-all-imp'&&t.gold<4)).map(e=>({...e,w:e.w*(e.id===DEAD&&a!==e.area?.4:1)*(s.seen.includes(e.id)?.2:1)}));
 t.fought=false;let x=Math.random()*l.reduce((n,e)=>n+e.w,0);const e=l.find(e=>(x-=e.w)<=0)||l.at(-1);if(!e)return null;
 t.seen.push(e.id);s.seen=[...s.seen,e.id].slice(-14);
 if(e.id==='elves'){const h=s.elves??=[];let c=elves.filter(([id])=>/-l\d/.test(id)&&!h.includes(id));if(!c.length){h.length=0;c=elves.filter(([id])=>/-l\d/.test(id));}if(!c.length)return null;const [id]=c[R(c.length)];h.push(id);return id;}
 return e.id;
}

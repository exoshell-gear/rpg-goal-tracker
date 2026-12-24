// The fair judge. The AI invents ideas; this decides what they can really change, rolls, and applies it.
import {randomInt} from 'node:crypto';
import {geography} from './geography.js';
import {PEOPLE,PLACES,NAMES} from './names.js';
import {FACTS,troubles,sourcesFor,solved,target,change,worsen,read,say,severity} from './facts.js';
import {gainXp} from './player.js';
export const rollDie=sides=>randomInt(1,sides+1);
const n=(w,k)=>Number(w[k]||0),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const RISKS=['careful','solid','bold'];
const HELP={
 guards:{bonus:2,ok:w=>n(w,'warriors')>=4},smith:{bonus:2,ok:()=>true},witch:{bonus:2,ok:()=>true},scout:{bonus:2,ok:()=>true},leader:{bonus:1,ok:()=>true},farmer:{bonus:1,ok:()=>true},innkeeper:{bonus:1,ok:()=>true},shop:{bonus:1,ok:()=>true},
 wizard:{bonus:3,ok:w=>n(w,'mage')>0&&n(w,'mana')>=1,pay:w=>w.mana--},
 // Casually the best archers in the realm, if someone brings mushrooms.
 elves:{bonus:9,ok:w=>n(w,'elfMushrooms')>=2,pay:w=>w.elfMushrooms-=2}
};
export const helpers=s=>Object.keys(HELP).filter(k=>HELP[k].ok(s.world));
export function findTrouble(s){
 const t=s.snapshotTick||0,w=s.world,skip=new Set([...(s.passed||[]).filter(x=>t-x.tick<8).map(x=>x.fact),...(s.deeds||[]).filter(d=>t-d.tick<3).map(d=>d.fact)]);
 const list=troubles(w,t).filter(x=>!skip.has(x.fact));return {worst:list[0]||null,others:troubles(w,t).filter(x=>x.fact!==list[0]?.fact).slice(0,5)};
}
export function openQuest(s,fact){const t=s.snapshotTick||0;return {fact,target:target(s.world,fact,t),severity:Math.round(severity(s.world,fact,t)*100)/100,start:say(s.world,fact,t),status:'active',beats:[],edge:0,tried:[]};}
const text=(v,max)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'';
const LEAK=/\b(?:roll|dice|d20|difficulty|DC|percent|odds|skill check|low risk|high risk)\b|%|→/i;
// Turns one AI idea into something the world can honestly carry out, or refuses it.
export function compileIdea(s,raw){
 const w=s.world,t=s.snapshotTick||0,q=s.quest,fail=m=>{throw Error(m)};
 const label=text(raw?.label,90),attempt=text(raw?.attempt,240);
 if(label.length<6||!attempt)fail('Each idea needs a label and an attempt line.');
 if(LEAK.test(label+' '+attempt))fail('Never mention dice, odds or risk to the player.');
 // A sloppy tag is not worth making the player wait for.
 const how=['might','wits','presence'].find(x=>String(raw.how).toLowerCase().includes(x))||'wits',tier=Math.max(0,RISKS.includes(raw.nerve)?RISKS.indexOf(raw.nerve):1);
 const place=PLACES[raw.place]?raw.place:FACTS[q.fact].at;
 let changes=raw.changes;if(changes==='prepare')return {label,attempt,how,tier,place,changes:null,who:helper(s,raw.who,fail)};
 const f=FACTS[q.fact],allowed=new Set([q.fact,f.or,...troubles(w,t).map(x=>x.fact)].filter(Boolean));
 if(!allowed.has(changes))fail('changes must be one of: '+[...allowed].join(', ')+', prepare. Got "'+String(changes).slice(0,30)+'".');
 let source=null;const from=FACTS[changes].from;
 if(from){const ok=sourcesFor(w,changes);source=ok.includes(raw.using)?raw.using:null;
  if(!source&&changes==='dragonHunger')fail('Feeding the dragon needs using: '+(ok.join(' or ')||'nothing is available, so use changes: dragonAway')+'.');
  if(!source)source=ok[0];if(!source)fail('There is nothing to provide that right now.');}
 return {label,attempt,how,tier,place,changes,source,who:helper(s,raw.who,fail)};
}
function helper(s,who,fail){if(!who||who==='nobody')return null;if(!HELP[who])return null;if(!HELP[who].ok(s.world))fail((NAMES[who]||who)+' cannot help right now'+(who==='elves'?'; they want glowing mushrooms and there are none':'')+'.');return who;}
export const direct=(s,o)=>!!o.changes&&(o.changes===s.quest.fact||o.changes===FACTS[s.quest.fact].or);
const toughness=p=>Math.max(1,p.maxHp/16);
export function need(s,o){const p=s.player,q=s.quest;
 return clamp([7,10,13][o.tier]+Math.round(q.severity)+(s.world.weather==='storm'&&o.place!=='village'?1:0)-n(p.skills||{},o.how)-Math.min(4,Math.floor(p.level/6))-(q.edge||0)-(o.who?HELP[o.who].bonus:0)-(o.how==='might'&&p.equipment?.includes('Tempered weapon')?1:0),2,18);}
export function resolve(s,o,random=rollDie){
 const w=s.world,q=s.quest,p=s.player,t=s.snapshotTick||0,die=random(20),goal=need(s,o),margin=die===1?-10:die===20?10:die-goal;
 const watched=[...new Set([q.fact,FACTS[q.fact].or,o.changes].filter(Boolean))],before=Object.fromEntries(watched.map(k=>[k,say(w,k,t)]));
 const grade=margin>=7?'triumph':margin>=2?'success':margin>=0?'costly success':margin>=-4?'setback':'disaster',won=margin>=0;
 if(o.who)HELP[o.who].pay?.(w);
 let hurt=0,opened=false;const safe=o.place==='village'&&!o.changes;
 const wound=(a,b)=>{hurt=Math.min(p.hp,Math.max(1,Math.round((a+random(b)-1)*toughness(p)*(p.equipment?.includes('Forged armor')?.8:1))));p.hp-=hurt;};
 const extra=[];
 if(won){
  // Serious trouble is never over in one move: an early win opens the way instead of ending the story.
  const depth=q.severity>.9?3:read(w,q.fact,t)===1&&q.severity<.5?1:2,wins=q.beats.filter(b=>b.won).length+1,after=structuredClone(w),tier=Math.min(2,o.tier+(grade==='triumph'?1:0));
  if(o.changes)change(after,o.changes,tier,t,o.source,direct(s,o)?1:.7);
  const early=direct(s,o)&&die!==20&&wins<depth&&solved(after,q,t);
  if(!early)Object.assign(w,after);
  opened=early;q.edge=early?5:direct(s,o)?0:grade==='triumph'?5:3;
  if(grade==='costly success'&&!safe)wound(1,1+o.tier);
  if(o.who){s.bonds??={};s.bonds[o.who]=Math.min(10,(s.bonds[o.who]||0)+1);}
 }else{
  if(!safe)wound(grade==='disaster'?1+o.tier:1,[1,3,4][o.tier]);
  q.edge=0;
  if(grade==='disaster'&&worsen(w,q.fact,t))extra.push('It made things worse.');
 }
 Object.assign(w,geography(w));
 const changed=watched.map(k=>[k,before[k],say(w,k,t)]).filter(([,a,b])=>a!==b).map(([k,a,b])=>({fact:k,before:a,after:b}));
 const done=solved(w,q,t);
 q.tried.push(o.label);q.beats.push({idea:o.label,grade,won,who:o.who||null,changed});
 const outcome={grade,won,die,legendary:die===20||undefined,cursed:die===1||undefined,hurt,badlyHurt:p.hp>0&&p.hp<=p.maxHp/4,changed,extra,prepared:won&&(opened||!direct(s,o))};
 let reward=null;
 if(p.hp<=0){q.status='failed';worsen(w,q.fact,t);}
 else if(done){
  q.status='completed';const beats=q.beats.filter(b=>b.changed.length).length,xp=50+Math.min(100,Math.round(q.severity*50)+beats*8),gold=Math.min(n(w,'gold'),8+Math.round(q.severity*4));
  w.gold-=gold;p.gold+=gold;const levels=gainXp(p,xp);
  w.morale=Math.min(100,n(w,'morale')+4);s.bonds??={};if(q.who)s.bonds[q.who]=Math.min(10,(s.bonds[q.who]||0)+2);
  reward={xp,gold,levels};
 }
 return {outcome,reward};
}
export function remember(s){const q=s.quest;if(!q)return;s.deeds=[...(s.deeds||[]),{title:q.title,who:q.who,fact:q.fact,status:q.status,how:q.beats.filter(b=>b.changed.length).slice(-2).map(b=>b.idea).join(', then '),tick:s.snapshotTick||0}].slice(-12);}
export {PEOPLE};

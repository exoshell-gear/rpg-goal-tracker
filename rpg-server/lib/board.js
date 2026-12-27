// Plays a quest that comes from the quest board, card by card. A quest is a list of cards, and a few rules for what only this quest knows.
import {screen,choice,fight,atLeast,ROLL,winQuest} from './tale.js';
import {stakes} from './greed.js';
import {num} from './sim.js';
import {round,view} from './fight.js';
import QUEST2 from './quest2.js';
const ODDS={always:0,easy:6,normal:9,hard:13,luck:17}; // what you have to roll, at least
const LUCK=[2,4,8,11,14,16,18],color=n=>n<2?0:n<4?1:2,HEAT=[0,2,3];
const N=n=>num(n).toLowerCase(),hurt=(s,part)=>{const p=s.player;p.hp=Math.max(1,p.hp-Math.ceil(p.maxHp*part));};
// How many of the six live. Every herb saves one of them, and everything that takes too long costs one. One of them always lives.
const alive=t=>Math.max(1,Math.min(6,t.herbs||1)-(t.late||0));
export const QUESTS={2:{cards:QUEST2,start:'bed',luck:[1,2,4,6,8],title:'Six wounded warriors',goal:'Find herbs before it is too late',
 enter:(s,t,at)=>{
  if(at==='slow')t.skip=2; // the moon is already higher when you start
  if(at==='late')t.late=(t.late||0)+1;
  if(at==='lost')t.herbs=Math.max(1,(t.herbs||1)-2);
  if(at==='fall'){t.late=(t.late||0)+1;hurt(s,.2);}
  if(at==='walk')t.late=(t.late||0)+1;
  if(at==='alive')t.late=0;
  if(at==='empty'){t.herbs=1;hurt(s,.3);}
  if(at==='all'||at==='some'){t.time='Morning';s.player.hp=s.player.maxHp;s.wounded=alive(t);}
 },
 took:t=>{t.herbs=(t.herbs||0)+1;},
 split:t=>alive(t)===6?0:1,
 // Only the ones who are alive can talk to you: first the one with the red beard, then the boy, then the big one.
 text:(t,at,x)=>{const n=alive(t);if(at==='some')return x.replace('“Four of them are alive,”',n===1?'“Only one of them is alive,”':`“${num(n)} of them are alive,”`);
  if(at==='beard'&&n===1)return x.replace('They are sitting in their beds.','He is sitting in his bed.');return x;},
 next:(t,at,to)=>to==='ears'&&alive(t)<2||to==='big'&&alive(t)<3?'end':to}};
export function beginBoard(s,w,n){s.tale={v:5,board:n};s.pos='Briarwatch';return go(s,w,QUESTS[n].start);}
const risk=t=>{const l=QUESTS[t.board].luck||LUCK;return l[Math.min(l.length-1,t.n-1+(t.skip?1:0))];};
const card=t=>QUESTS[t.board].cards[t.at];
function go(s,w,to,x={}){
 const t=s.tale,Q=QUESTS[t.board];to=Q.next?.(t,t.at,to)||to;const c=Q.cards[to],again=t.at===to;t.at=to;if(!c)throw Error('This card is missing: '+to);if(!again)Q.enter?.(s,t,to);
 const say=v=>(Q.text?.(t,to,v)||v).replaceAll('[name]',s.identity.name),at={place:c.place,...x},text=say(c.text||'');
 if(c.type==='split')return go(s,w,c.b[Q.split(t,to)].to,x);
 if(c.type==='dice')return screen(s,w,text,{type:'roll',label:c.label},{...at,...ROLL});
 if(c.type==='light')return screen(s,w,text,{type:'roll',label:c.label,skill:{speed:.95,words:['fail','good','perfect','good','fail'],go:c.label+'!'}},{...at,...ROLL});
 if(c.type==='fight')return screen(s,w,text,choice([['fight',c.label||'Fight']]),at);
 if(c.type==='more'){
  if(t.list!==to){t.list=to;t.n=0;}
  const [ask,get]=c.items[t.n],k=color(t.n-1+(t.skip||0));
  // The first one is always safe, and it says why all of this is dangerous.
  return t.n?screen(s,w,say(ask)+'\n'+c.danger[k],choice([['one',get],['stop',c.leave]],{stake:stakes(c.danger[k],HEAT[k])}),at):screen(s,w,say(ask),choice([['one',get]]),at);}
 if(c.type==='end')return winQuest(s,w,text,{title:Q.title,goal:Q.goal,gold:c.gold,xp:c.xp,label:'Play it again'});
 return screen(s,w,text,choice(c.b.map((b,i)=>['b'+i,b.t])),at);
}
export function boardTurn(s,input,w,random){
 const t=s.tale,c=card(t),id=String(input.id||''),p=s.player;
 if(s.pending?.type==='fight'){
  const m=id.match(/^m:([a-z]+)/)?.[1];if(!m)throw Error('Choose an available action.');
  const {beats,over}=round(s,w,null,m,random,input.hit);
  if(!over)return screen(s,w,beats.at(-1).text,{...view(s),flee:null},{beats,pending:{type:'fight'}});
  s.fight=null;atLeast(s,.4);return go(s,w,c.b[over==='won'?0:1].to,{beats});}
 if(t.at==='end'){if(id!=='return')throw Error('Choose an available action.');p.hp=p.maxHp;return beginBoard(s,w,t.board);}
 if(s.pending?.roll){
  if(c.type==='light'){if(!['fail','good','perfect'].includes(input.hit))throw Error('Choose an available action.');return go(s,w,c.b[input.hit==='fail'?1:0].to);}
  const die=random(20);return go(s,w,c.b[die>=ODDS[c.odds||'normal']?0:1].to,{lastRoll:{roll:die}});}
 if(!s.pending?.opts?.includes(id))throw Error('Choose an available action.');
 if(id==='fight'){atLeast(s,.5);return fight(s,w,c.n||1,t.at,'What do you do?',s.place);}
 if(c.type==='more'){
  if(id==='stop')return go(s,w,c.b[0].to);
  if(t.n&&random(20)<=risk(t))return go(s,w,c.b[1].to);
  QUESTS[t.board].took?.(t);t.n++;return t.n<c.items.length?go(s,w,t.at):go(s,w,(c.b[2]?.to||c.b[0].to));}
 return go(s,w,c.b[+id.slice(1)].to);
}

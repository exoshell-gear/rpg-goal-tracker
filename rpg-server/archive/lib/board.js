// Plays the quests that come from the quest board, card by card. A quest is a list of cards, and a few rules for what only this quest knows.
import {screen,choice,fight,atLeast,ROLL,winQuest,sorted,HOME,SAME,ON,RUN} from './tale.js';
import {stakes} from './greed.js';
import {num} from './sim.js';
import {slots} from './skill.js';
import {round,view,makeBoss} from './fight.js';
import {dragonFight} from './dragon.js';
import QUEST2 from './quest2.js';
import QUEST3 from './quest3.js';
import QUEST4 from './quest4.js';
import QUEST5 from './quest5.js';
import QUEST6 from './quest6.js';
const ODDS={always:0,easy:6,normal:9,hard:13,luck:17}; // what you have to roll, at least
const LUCK=[2,4,8,11,14,16,18],color=n=>n<2?0:n<4?1:2,HEAT=[0,2,3];
const R=n=>Math.floor(Math.random()*n),mix=l=>{const a=[...l];for(let i=a.length-1;i>0;i--){const j=R(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const hurt=(s,part)=>{const p=s.player;p.hp=Math.max(1,p.hp-Math.ceil(p.maxHp*part));};
// How many of the six live. Every herb saves one of them, and everything that takes too long costs one. One of them always lives.
const alive=t=>Math.max(1,Math.min(6,t.herbs||1)-(t.late||0));
const PRICE=6; // the witch
// Rock, paper, scissors: the dragon burns the orc, the orc steals the cow, and the cow beats the dragon.
const RPS=[['dragon','Dragon','the dragon'],['orc','Orc','the orc'],['cow','Cow','the cow']],BEATS={dragon:'orc',orc:'cow',cow:'dragon'};
// Where the wizard is. Three people say something, and exactly one of them is right. That can only be true for one place.
const WHERE=[['castle','in his castle','Castle','The castle','There is light behind the window.'],['mine','in the mine','Mine','The mine','There is a door in the mine.\nThere is light behind it.'],['tower','in the watchtower','Watchtower','The old watchtower','There is light behind the window.']];
function puzzle(){const [x,y]=mix(WHERE),who=mix(['the healer','a guard','the shopkeeper']);return {right:y[0],lines:mix([`He is ${x[1]}`,`He is not ${x[1]}`,`He is not ${y[1]}`]).map((l,i)=>`“${l},” says ${who[i]}.`)};}
const boy=s=>(s.wounded??3)>1; // is the boy with the big ears still alive?
export const QUESTS={
 2:{cards:QUEST2,start:'bed',luck:[1,2,4,6,8],title:'Six wounded warriors',goal:'Find herbs before it is too late',time:'Night',label:'Go to sleep',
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
  text:(s,t,at,x)=>{const n=alive(t);if(at==='some')return x.replace('“Four of them are alive,”',n===1?'“Only one of them is alive,”':`“${num(n)} of them are alive,”`);
   if(at==='beard'&&n===1)return x.replace('They are sitting in their beds.','He is sitting in his bed.');return x;},
  next:(t,at,to)=>to==='ears'&&alive(t)<2||to==='big'&&alive(t)<3?'end':to},
 3:{cards:QUEST3,start:'need',luck:[3,5,8],title:'Potions',goal:'Buy potions from the witch',time:'Morning',label:'Next',
  enter:(s,t,at)=>{if(at==='made')s.player.gold+=5;if(at==='quiet')t.time='Afternoon';}},
 4:{cards:QUEST4,start:'gates',luck:[6,10],title:'Feed the dragon',goal:'Bring food to the dragon',time:'Afternoon',label:'Next',
  enter:(s,t,at)=>{if(at==='wake'){s.player.hp=Math.ceil(s.player.maxHp*.4);t.time='Evening';}}},
 5:{cards:QUEST5,start:'walk',title:'Find Bram',goal:'Find Bram in the woods',time:'Evening',label:'Next',
  rounds:{wizard:['You take a step.\nThe dragon breathes out.','One more step.\nThe wizard says something in his sleep.']},
  enter:(s,t,at)=>{if(at==='fire')t.time='Night';if(at==='tail')hurt(s,.25);}},
 6:{cards:QUEST6,start:'wall',title:'The long night',goal:'Save the village',time:'Night',label:'Play it again',last:true,
  rounds:{burns:['A burning wall falls down in front of you.','The fire is right behind you.']},
  enter:(s,t,at)=>{if(at==='where')t.puzzle||=puzzle();if(at==='back2')hurt(s,.3);if(at==='wing')hurt(s,.5);if(at==='axe')s.player.hp=1;if(at==='she')atLeast(s,.5);if(at==='morning')t.time='Morning';},
  text:(s,t,at,x)=>{if(at==='light')return WHERE.find(p=>p[0]===t.puzzle.right)[4];
   if(boy(s))return x;return at==='pull'?'You fall.\nA young guard pulls you up.':at==='boy'?'The young guard is lying on the ground.\nHe does not move anymore.':x;},
  place:(t,at,x)=>at==='light'?WHERE.find(p=>p[0]===t.puzzle.right)[3]:x}
};
export function beginBoard(s,w,n){const Q=QUESTS[n];s.tale={v:5,board:n,time:Q.time};s.pos='Briarwatch';s.fight=null;return go(s,w,Q.start,{place:'Briarwatch'});}
// For the test links: what a player usually has when he gets to this quest.
export function kit(s,n){const p=s.player;if(n>2)p.gold=60;if(n>3)p.items.minor=Math.min(2,slots(p));if(n>2)s.wounded=3;}
const risk=t=>{const l=QUESTS[t.board].luck||LUCK;return l[Math.min(l.length-1,t.n-1+(t.skip?1:0))];};
const PULL={speed:1,words:['fail','good','perfect','good','fail']};
function light(c,n){return {speed:.95+.12*n,words:PULL.words,go:c.label.split(' ').length>1?'Now!':c.label+'!'};}
function go(s,w,to,x={}){
 const t=s.tale,Q=QUESTS[t.board];to=Q.next?.(t,t.at,to)||to;const c=Q.cards[to],again=t.at===to;if(!c)throw Error('This card is missing: '+to);
 t.at=to;if(!again){t.round=0;Q.enter?.(s,t,to);}
 const say=v=>(Q.text?.(s,t,to,v)??v).replaceAll('[name]',s.identity.name),at={place:Q.place?.(t,to,c.place)||c.place,...x},text=say(c.text||'');
 if(c.type==='split')return go(s,w,c.b[Q.split(t,to)].to,x);
 if(c.type==='dice')return screen(s,w,text,{type:'roll',label:c.label},{...at,...ROLL});
 if(c.type==='light')return screen(s,w,t.round?Q.rounds[to][t.round-1]:text,{type:'roll',label:c.label,skill:light(c,t.round||0)},{...at,...ROLL});
 if(c.type==='fight'||c.type==='boss')return screen(s,w,text,choice([['fight',c.label||'Fight']]),at);
 if(c.type==='path')return path(s,w,c,at);
 if(c.type==='wrong')return screen(s,w,[...t.puzzle.lines,text].join('\n'),choice(WHERE.map(p=>['p-'+p[0],p[2]])),at);
 if(c.type==='game'){
  if(c.game==='Fishing')return t.round?screen(s,w,'Something pulls on the line!',{type:'roll',label:'Pull',skill:{...PULL,go:'Pull!'}},{...at,...ROLL}):screen(s,w,text,choice([['cast','Wait for a fish']]),at);
  if(c.game==='Buy potions'){const p=s.player,free=slots(p)-(p.items.minor||0),n=Math.min(free,Math.floor(p.gold/PRICE)),l=[];for(let i=1;i<=n;i++)l.push(['buy'+i,`${num(i)} · ${i*PRICE} gold`]);
   return screen(s,w,n?text:free?text+'\nYou do not have enough gold.':text+'\nBut your bag is already full.',choice([...l,['buy0',n?'I do not need any':'Leave']]),at);}
  return screen(s,w,x.say||text,choice(RPS.map(([id,l])=>[id,l])),at);}
 if(c.type==='more'){
  if(t.list!==to){t.list=to;t.n=0;}
  const [ask,get]=c.items[t.n],k=Math.min(2,color(t.n-1+(t.skip||0))+(c.items.length<4&&t.n>1?1:0));
  // The first one is always safe, and it says why all of this is dangerous.
  return t.n?screen(s,w,say(ask)+'\n'+c.danger[k],choice([['one',get],['stop',c.leave]],{stake:stakes(c.danger[k],HEAT[k])}),at):screen(s,w,say(ask),choice([['one',get]]),at);}
 if(c.type==='end')return winQuest(s,w,text,{title:Q.title,goal:Q.goal,gold:c.gold,xp:c.xp,label:Q.label,next:!Q.last});
 return screen(s,w,(x.say?x.say+'\n':'')+text,choice(c.b.map((b,i)=>['b'+i,b.t])),at);
}
// Remember the way. The first time, it is a different way for everybody. On the way back, left is right and right is left.
function path(s,w,c,x){
 const t=s.tale,n=c.n||3;
 if(c.mode==='there'){
  if(!t.forks){const d=mix(c.dead);t.fork=0;t.forks=Array.from({length:n},(_,i)=>{const l=i?['left','right']:['left','straight'];return {l,right:l[R(2)],dead:d[i%d.length]};});x={...x,first:true};}
  const f=t.forks[t.fork],a=sorted(f.l);if(t.fork)a.options.push({id:'turn',label:'Turn back'});
  return screen(s,w,x.first?c.text:x.same?SAME:x.turned?'You go back to where the path split before.':ON[t.fork%2?1:2],a,x);}
 if(!t.run){t.run=true;t.fork=t.forks.length-1;x={...x,first:true};}
 const l=HOME[t.forks[t.fork].right]==='straight'?['straight','right']:['left','right'];
 return screen(s,w,x.first?c.text:(x.same?SAME:t.fork%2?RUN[1]:RUN[0])+' Which way did you come?',sorted(l),x);
}
function walk(s,w,c,id){
 const t=s.tale,f=t.forks[t.fork],there=c.mode==='there';
 if(t.dead){t.dead=false;if(there||t.orc)return go(s,w,t.at,{same:true});t.orc=true;return go(s,w,c.b[1].to);}
 if(id==='turn'){t.fork--;return go(s,w,t.at,{turned:true});}
 if(id!==(there?f.right:HOME[f.right])){t.dead=true;return screen(s,w,f.dead,choice([['back','Turn back']]));}
 if(there)t.fork++;else t.fork--;
 return (there?t.fork<t.forks.length:t.fork>=0)?go(s,w,t.at):go(s,w,c.b[0].to);
}
const NEED=['fail','good','perfect'];
export function boardTurn(s,input,w,random){
 const t=s.tale,Q=QUESTS[t.board],c=Q.cards[t.at],id=String(input.id||''),p=s.player;
 if(!c||s.pending?.type==='fight'&&!s.fight)return beginBoard(s,w,t.board);
 if(s.pending?.type==='fight'){
  const m=id.match(/^m:([a-z]+)/)?.[1];if(!m)throw Error('Choose an available action.');
  const {beats,over}=round(s,w,null,m,random,input.hit);
  // Some fights cannot be won. He is simply too strong.
  if(c.nowin&&!over&&s.fight.boss!=='dragon'&&m!=='potion'&&(s.fight.rounds=(s.fight.rounds||0)+1)>=5&&p.hp>0){p.hp=0;beats.push({text:'He picks you up with one hand, and he throws you against the wall.',turn:'His turn',hp:0,foe:beats.at(-1).foe,shake:true},{text:'You are down!',turn:'',hp:0,foe:beats.at(-1).foe});return fell(beats);}
  if(!over)return screen(s,w,beats.at(-1).text,{...view(s),flee:null},{beats,pending:{type:'fight'}});
  if(over==='won'&&!c.nowin)return after(0,beats);
  return fell(beats);}
 function after(i,beats){s.fight=null;atLeast(s,.4);const to=c.b[i].to;return go(s,w,to,{beats,...(Q.cards[to]?.type==='path'?{same:true}:{})});}
 function fell(beats){return after(1,beats);}
 if(c.type==='end'){if(id!=='return')throw Error('Choose an available action.');p.hp=p.maxHp;return beginBoard(s,w,Q.last?t.board:t.board+1);}
 if(s.pending?.roll){
  if(c.type==='light'||c.type==='game'){
   if(!NEED.includes(input.hit))throw Error('Choose an available action.');const ok=input.hit!=='fail';
   if(ok&&c.type==='light'&&(t.round||0)<(Q.rounds?.[t.at]?.length||0)){t.round=(t.round||0)+1;return go(s,w,t.at);}
   return go(s,w,c.b[ok?0:1].to);}
  const die=random(20);return go(s,w,c.b[die>=ODDS[c.odds||'normal']?0:1].to,{lastRoll:{roll:die}});}
 if(!s.pending?.opts?.includes(id))throw Error('Choose an available action.');
 if(id==='fight'){atLeast(s,.5);
  if(c.type==='boss'){if(/dragon/i.test(c.foe))s.fight=dragonFight(s);else{s.fight=makeBoss(s,'captain');s.fight.foe={name:'the biggest orc',hp:s.fight.foe.max*4,max:s.fight.foe.max*4};s.fight.half=true;}return screen(s,w,'What do you do?',{...view(s),flee:null},{pending:{type:'fight'}});}
  return fight(s,w,c.n||1,t.at,'What do you do?',s.place);}
 if(c.type==='path')return walk(s,w,c,id);
 if(c.type==='wrong')return go(s,w,c.b[id==='p-'+t.puzzle.right?0:1].to);
 if(c.type==='game'){
  if(id==='cast'){t.round=1;return go(s,w,t.at);}
  if(id.startsWith('buy')){const n=+id.slice(3);p.gold-=n*PRICE;p.items.minor=(p.items.minor||0)+n;return go(s,w,c.b[0].to);}
  const her=RPS[random(3)-1];if(her[0]===id)return go(s,w,t.at,{say:`She takes ${her[2]} too.\n“Again!” she says.`});
  return go(s,w,c.b[BEATS[id]===her[0]?0:1].to,{say:`She takes ${her[2]}.`});}
 if(c.type==='more'){
  if(id==='stop')return go(s,w,c.b[0].to);
  if(t.n&&random(20)<=risk(t))return go(s,w,c.b[1].to);
  Q.took?.(t);t.n++;return t.n<c.items.length?go(s,w,t.at):go(s,w,(c.b[2]?.to||c.b[0].to));}
 return go(s,w,c.b[+id.slice(1)].to);
}

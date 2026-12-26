// The story. Reesh wrote it, scene by scene, and every screen is one row of the plan. It has its own little engine, and it changes nothing in the shared world.
// For now it only starts with the test link (/rpg/?story).
import {makeFight,view,round} from './fight.js';
import {gainXp} from './player.js';
import {progress} from './story.js';
import {slots} from './skill.js';
import {stakes} from './greed.js';
const ID='briarwatch-living',V='Briarwatch',F='The dark forest';
const mix=l=>{const a=[...l];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// The three forks. The first way is the right one, there and back.
const FORKS=[
 {there:'The path splits. The marks go under a tree that was split by lightning.',go:['Go under the split tree','Go past the old well'],back:['Under the split tree','Past the old well'],run:'The orcs are getting closer.'},
 {there:'The path splits again. Something big has broken the branches of the birch trees.',go:['Go through the birch trees','Go along the stream'],back:['Through the birch trees','Along the stream'],run:'“Are we there yet?” asks the girl.'},
 {there:'You can hear voices. A small silk shoe is lying in front of a hollow tree.',go:['Go past the hollow tree','Go past the bear rock'],back:['Past the hollow tree','Past the bear rock'],run:''}
];
const WANT={hat:['“My hat,” whispers the father.','Get the hat'],necklace:['“My mother’s necklace,” whispers his wife.','Get the necklace'],bear:['“My bear!” whispers the girl.','Get the bear'],wine:['“The wine,” whispers the father. “It is a gift.”','Get the wine'],book:['“My book,” whispers the father. “I have only ten pages left.”','Get the book'],glasses:['“My glasses,” whispers the father. “I cannot even see who you are.”','Get the glasses'],clock:['“The clock,” whispers the father. “It was very expensive.”','Get the clock']};
const NEAR=['The orcs are still fighting over the ham.','The orcs have heard something.','One of the orcs is coming over to check.'];
// How many of twenty chances it goes wrong with the next thing. The letter is always safe.
const LUCK=[2,4,8,11,14,16,18],color=n=>n<2?0:n<4?1:2,HEAT=[0,2,3];
const WHICH='Which way did you come?';
export function beginTale(s,w){s.tale={at:'start'};s.pos=V;return go(s,w,'start');}
function screen(s,w,text,action,x={}){
 const p=s.player,t=s.tale;s.turn++;const narration=[[text].flat().filter(Boolean).join('\n')];s.history=[...(s.history||[]),{turn:s.turn,narration}].slice(-40);s.place=x.place||t.place||V;t.place=s.place;s.pending=x.pending||{type:'tale',opts:(action.options||[]).map(o=>o.id)};
 return {state:s,lastRoll:x.lastRoll,scene:{adventureId:ID,story:true,title:V,location:s.place,time:'Evening',weather:'clear',line:'',objective:'',objectives:[],narration,
  character:{...s.identity,hp:Math.max(0,Math.round(p.hp)),maxHp:p.maxHp,gold:p.gold,potions:p.items.minor||0,great:p.items.greater||0,slots:slots(p),xp:p.xp,...progress(p),companions:[],inventory:[],deeds:s.deeds||[],people:[],trophies:s.trophies||[]},action,beats:x.beats,turn:s.turn,town:null,lastRoll:x.lastRoll,victory:x.victory}};
}
const choice=(opts,x={})=>({type:'choice',step:true,options:opts.map(([id,label])=>({id,label})),...x});
const ways=(l)=>mix([['right',l[0]],['wrong',l[1]]]);
const fight=(s,w,n,next,text,place)=>{s.fight=makeFight(s,w,{kind:'orc',n,sub:null});s.tale.next=next;return screen(s,w,[text],{...view(s),flee:null},{place,pending:{type:'fight'}});};
const atLeast=(s,part)=>{const p=s.player;p.hp=Math.max(p.hp,Math.ceil(p.maxHp*part));};
const greed=(s,w,lead)=>{const t=s.tale,k=t.want[t.n],c=color(t.n),say=k==='hat'&&!t.n?'“Wonderful,” he whispers. “And my hat.”':WANT[k][0];return screen(s,w,[[lead,say].filter(Boolean).join(' '),NEAR[c]],choice([['one',WANT[k][1]],['stop','We leave now']],{stake:stakes(NEAR[c],HEAT[c])}),{place:F});};
const back=(s,w,lead,x)=>{const f=FORKS[s.tale.fork];s.tale.at='back';return screen(s,w,lead,choice(ways(f.back)),{place:F,...x});};
function go(s,w,at,lead='',x={}){
 const t=s.tale;t.at=at;
 if(at==='start')return screen(s,w,'You are looking for adventure, and you find a village. People at the gate start to clap. Then they see that it is only you, and a woman asks: “Did you see a carriage?”',choice([['marks','“No, but I saw wheel marks.”']]),{place:V});
 if(at==='favor')return screen(s,w,'“The king has sent a family to visit us, and they are late,” she says. Her name is Mara, and she is in charge here. “Could you do me a favor and find them?”',choice([['find','Find the family'],['later','Not now']]));
 if(at==='later')return screen(s,w,'“I will be right here if you change your mind,” she says.',choice([['find','Find the family']]));
 if(at==='there'){const f=FORKS[t.fork];return screen(s,w,[[lead,f.there].filter(Boolean).join(' ')],choice(ways(f.go)),{place:F});}
 if(at==='carriage')return screen(s,w,'The carriage is lying on its side. A group of orcs is sitting next to it and fighting over a ham. Under the carriage, a small hand waves at you.',{type:'roll',label:'Crawl to the carriage'},{place:F,pending:{type:'tale',roll:true}});
 if(at==='under'){atLeast(s,.5);return screen(s,w,[lead+' A family is hiding here. “We cannot go without the king’s letter,” whispers the father. “It is still in the carriage.”'],choice([['letter','Get the letter']]),{place:F,...x});}
}
export function taleTurn(s,input,w,random){
 const t=s.tale,id=String(input.id||'');
 if(s.pending?.type==='fight')return fightOn(s,input,w,random);
 if(s.pending?.roll){const die=random(20),r={lastRoll:{roll:die}};return die>=9?go(s,w,'under','Nobody has heard you.',r):Object.assign(fight(s,w,1,'crawl','A branch breaks under your knee. One of the orcs comes to look.',F),r,{});}
 if(t.at==='end'){if(id!=='return')throw Error('Choose an available action.');s.player.hp=s.player.maxHp;return beginTale(s,w);}
 if(!s.pending?.opts?.includes(id))throw Error('Choose an available action.');
 if(id==='marks')return go(s,w,'favor');
 if(id==='later')return go(s,w,'later');
 if(id==='find'){t.fork=0;return go(s,w,'there','You follow the wheel marks into the dark forest.');}
 if(t.at==='there'){if(id==='wrong')return go(s,w,'there','There are no wheel marks here. You go back.');t.fork++;return t.fork<3?go(s,w,'there'):go(s,w,'carriage');}
 if(id==='letter'){t.at='more';t.n=0;t.want=mix(Object.keys(WANT));return greed(s,w,'You have the letter.');}
 if(t.at==='more'){
  if(id==='stop'){t.fork=2;return back(s,w,'“We leave now,” you say. Then the girl sneezes, and the orcs see you. Run! '+WHICH);}
  if(random(20)<=LUCK[t.n]){t.fork=2;s.player.hp=Math.max(1,s.player.hp-Math.ceil(s.player.maxHp*.2));return back(s,w,'The orcs have seen you. One of them throws the ham bone at your head, and it really hurts. Run! '+WHICH);}
  t.n++;if(t.n>=t.want.length){t.fork=2;return back(s,w,'“We leave now,” you say. Then the girl sneezes, and the orcs see you. Run! '+WHICH);}return greed(s,w,'');}
 if(t.at==='back'){
  if(id==='wrong')return fight(s,w,1,'lostway','You have never been here before. An orc has caught up with you.',F);
  if(t.fork>0){t.fork--;return back(s,w,FORKS[t.fork].run+' '+WHICH);}
  atLeast(s,.5);return fight(s,w,2,'road','You can see the road. “Run!” you tell the family. You turn around, and two orcs are coming.','The road');}
 throw Error('Choose an available action.');
}
// In the story, you can lose a fight, and the story still goes on.
function fightOn(s,input,w,random){
 const id=String(input.id).match(/^m:([a-z]+)/)?.[1],t=s.tale;if(!id)throw Error('Choose an available action.');
 const {beats,over}=round(s,w,null,id,random,input.hit);
 if(!over)return screen(s,w,beats.at(-1).text,{...view(s),flee:null},{beats,pending:{type:'fight'}});
 s.fight=null;const won=over==='won';
 if(t.next==='crawl')return go(s,w,'under',won?'The others have not noticed anything. They have more ham now.':'“It was a rabbit,” he tells the others. Everything hurts, but you crawl on.',{beats});
 if(t.next==='lostway'){atLeast(s,.4);return back(s,w,(won?'“Wrong way,” you say.':'The mother hits him on the head with a branch. “Get up,” she says.')+' You all run back. '+WHICH,{beats});}
 const p=s.player,gold=20+5*(t.n||0),xp=100;p.gold+=gold;const old=p.stage;gainXp(p,xp);p.hp=p.maxHp;t.at='end';s.deeds=[...(s.deeds||[]),{title:'Find the family',goal:'Find the family that the king has sent'}].slice(-40);
 return screen(s,w,won?'You can hardly stand when you reach the gate. The family is already there. People start to clap, and this time, they mean you.':'You wake up in the healing house. “They are safe,” says the healer. “You held the orcs long enough.”',{type:'end',status:'completed',village:true,quiet:false,outcome:'Quest completed',canReturn:true,returnLabel:'Play it again'},{beats,place:won?V:'The healing house',victory:{title:'Find the family',goal:'Find the family that the king has sent',gold,xp,level:p.stage>old?p.stage:undefined},pending:{type:'tale',opts:['return']}});
}

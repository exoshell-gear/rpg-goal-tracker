// The story. Reesh wrote it, scene by scene, and every screen is one row of the plan. It has its own little engine, and it changes nothing in the shared world.
// For now it only starts with the test link (/rpg/?story).
import {makeFight,view,round} from './fight.js';
import {gainXp} from './player.js';
import {progress} from './story.js';
import {slots} from './skill.js';
import {stakes} from './greed.js';
import {beginBoard,boardTurn} from './board.js';
const ID='briarwatch-living',V='Briarwatch',F='The dark forest';
const mix=l=>{const a=[...l];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// Every wrong way has its own dead end. You see each of them only once in a playthrough.
const DEAD=["A troll is sleeping against a rock. It’s a dead end.","There are ten dead orcs on fire. Definitely not this way.","Two trolls are fighting over a cow. Definitely not this way.","A giant spider is eating an orc. Definitely not this way.","An elf points an arrow at you. Definitely not this way.","A dead warrior is leaning against a tree. It’s a dead end.","Wolves are eating a dead horse. Definitely not this way."];
const WAY={left:'Go left',straight:'Go straight',right:'Go right'},ORDER=['left','straight','right'];
export const HOME={left:'right',right:'left',straight:'straight'};
const WANT={hat:['“Can you get my hat too? I will pay you,” whispers the father.','Get the hat'],necklace:['“Can you get my necklace?” whispers the mother.','Get the necklace'],bear:['“Can you get my bear?” whispers the girl.','Get the bear'],wine:['“Can you get my wine?” whispers the father.','Get the wine'],book:['“Can you get my book?” whispers the father.','Get the book'],glasses:['“Can you get my glasses?” whispers the father.','Get the glasses']};
// Always the same three lines: green, yellow, red.
const NEAR=['The orcs have not noticed you.','The orcs have heard something.','The orcs are coming closer.'];
// How many of twenty chances it goes wrong with the next thing. The letter is always safe.
const LUCK=[2,4,8,11,14,16],color=n=>n<2?0:n<4?1:2,HEAT=[0,2,3];
const pick=l=>l[Math.floor(Math.random()*l.length)];
export function beginTale(s,w,quest=1){if(quest>1)return beginBoard(s,w,quest);s.tale={v:5,at:'start'};s.pos=V;return go(s,w,'start');}
// Every thought gets its own line. A text that already has lines stays as it is.
const lines=t=>t.includes('\n')?t:t.replace(/([.!?]”?) (?=[“A-Z])/g,'$1\n');
export function screen(s,w,text,action,x={}){
 const p=s.player,t=s.tale;s.turn++;const narration=[lines([text].flat().filter(Boolean).join('\n'))];s.history=[...(s.history||[]),{turn:s.turn,narration}].slice(-40);s.place=x.place||t.place||V;t.place=s.place;s.pending=x.pending||{type:'tale',opts:(action.options||[]).map(o=>o.id)};
 return {state:s,lastRoll:x.lastRoll,scene:{adventureId:ID,story:true,title:V,location:s.place,time:t.time||'Night',weather:'clear',line:'',objective:'',objectives:[],narration,
  character:{...s.identity,hp:Math.max(0,Math.round(p.hp)),maxHp:p.maxHp,gold:p.gold,potions:p.items.minor||0,great:p.items.greater||0,slots:slots(p),xp:p.xp,...progress(p),companions:[],inventory:[],deeds:s.deeds||[],people:[],trophies:s.trophies||[]},action,beats:x.beats,turn:s.turn,town:null,lastRoll:x.lastRoll,victory:x.victory}};
}
export const choice=(opts,x={})=>({type:'choice',step:true,options:opts.map(([id,label])=>({id,label})),...x});
export const fight=(s,w,n,next,text,place)=>{s.fight=makeFight(s,w,{kind:'orc',n,sub:null});s.tale.next=next;return screen(s,w,[text],{...view(s),flee:null},{place,pending:{type:'fight'}});};
export const atLeast=(s,part)=>{const p=s.player;p.hp=Math.max(p.hp,Math.ceil(p.maxHp*part));};
export const sorted=l=>choice(ORDER.filter(k=>l.includes(k)).map(k=>[k,WAY[k]]));
const roll=label=>({type:'roll',label});
export const ROLL={pending:{type:'tale',roll:true}};
// The simple screens: the text, the buttons, and the place.
const STEP={
 king:['“The king has sent us some important guests. They should have been here this morning.”',[['night','Next']],V],
 night:['“Now it is night, and there is still no sign of them.”',[['orcs','Next']]],
 orcs:['“The orcs attack us more and more often, and I am getting really worried.”',[['favor','Next']]],
 favor:['“You said that you are looking for adventure. Find our guests, and we will never forget it.”',[['clues','I will find them'],['later','Not now']]],
 later:['“Come back if you change your mind,” says Mara.',[['clues','I will find them']]],
 tracks:['You find carriage tracks. They go into the woods.',[['there','Follow them']],'The road'],
 carriage:['You find the carriage. It is lying on its side.',[['hide','Go closer']],F],
 hide:['You hear orcs, and you hide behind a tree.',[['sneak','Look']]],
 past:['The orc falls. The others have not heard anything.',[['family','Go to the carriage']]],
 crawl:['You fall. The orc thinks that you are dead, and he goes back to the fire.',[['family','Crawl to the carriage']]],
 family:['A family is hiding behind the carriage. “Mara sent me,” you whisper.',[['letter','“Let’s get out of here.”']],F],
 letter:['“Wait! I REALLY need that letter!” whispers the father.\nIt is lying right next to the orcs.',[['more','Get the letter']]],
 caught:['A branch breaks under your foot. You are spotted.',[['fight','Fight']],F],
 blocked:['An orc blocks your path.',[['fight','Fight']],F],
 gates:['Two orcs catch up with you.',[['fight','Fight']],'The road'],
 sneeze:['The girl sneezes, and the orcs see you.',[['back','Run']]],
 seen:['An orc sees you and throws a stone at your head.',[['back','Run']]],
 road:['You run out of the forest, and you are back on the road.',[['gates','Keep running']],'The road'],
 home:['The orcs are dead. The guests are safe.',[['walk','Get back to Mara']],'The road'],
 walk:['You walk through the night together. The girl falls asleep on her father’s back.',[['arrive','Next']],'The road'],
 arrive:['The gates of Briarwatch open. “You found them!” says Mara.',[['end','Next']],V],
 fell:['You fall. The last thing you see is the orcs going after the family.',[['wake','Wake up']],'The road'],
 wake:['You wake up in the healing house. “The family is safe,” says the healer. “Our guards heard them scream.”',[['end','Next']],'The healing house']};
export const SAME='You are back where the path splits.',ON=['','The path splits again.','You walk on, and the path splits again.'],RUN=['You run on, and the path splits again.','The path splits again.','The path splits.'];
function go(s,w,at,x={}){
 const t=s.tale,p=s.player;t.at=at;
 // The player has just said who he is. That screen is on the page itself (game.js).
 if(at==='start')return screen(s,w,`“I am Mara, and I am in charge of this village. What brings you here, ${s.identity.name}?”`,choice([['king','“I am looking for adventure.”']]),{place:V});
 if(at==='clues')return screen(s,w,'You follow the road and look for clues.',roll('Roll the dice'),{place:'The road',...ROLL});
 if(at==='sneak')return screen(s,w,'The orcs are sitting around a fire. They have not seen you.',roll('Sneak past them'),{place:F,...ROLL});
 if(at==='there'){
  if(!t.forks){const d=mix(DEAD);t.fork=0;t.forks=[['left','straight'],['left','right'],['left','right']].map((l,i)=>({l,right:pick(l),dead:d[i]}));x={...x,first:true};}
  const f=t.forks[t.fork],a=sorted(f.l);if(t.fork)a.options.push({id:'turn',label:'Turn back'});
  return screen(s,w,x.first?'The tracks disappear in a stream. The path splits.':x.same?SAME:x.turned?'You go back to where the path split before.':ON[t.fork],a,{place:F});}
 if(at==='dead')return screen(s,w,t.forks[t.fork].dead,choice([['turn','Turn back']]),{place:F});
 if(at==='more'){
  if(!t.want){t.n=0;t.want=['hat',...mix(Object.keys(WANT).filter(k=>k!=='hat'))];}
  const [say,get]=WANT[t.want[t.n]],c=color(t.n);return screen(s,w,say+'\n'+NEAR[c],choice([['one',get],['sneeze','Leave now']],{stake:stakes(NEAR[c],HEAT[c])}),{place:F});}
 if(at==='back'){
  if(!t.run){t.run=true;t.fork=2;}
  const h=HOME[t.forks[t.fork].right],l=h==='straight'?['straight','right']:['left','right'];
  return screen(s,w,(x.lead||'')+(x.same?SAME:RUN[t.fork])+' Which way did you come?',sorted(l),{place:F,beats:x.beats});}
 if(at==='wake')p.hp=p.maxHp;
 if(at==='end')return end(s,w);
 const [text,opts,place]=STEP[at];return screen(s,w,text,choice(opts),{place,...x});
}
export function taleTurn(s,input,w,random){
 if(input.hit)s.lit=true;
 if(s.tale.board)return boardTurn(s,input,w,random);
 const t=s.tale,p=s.player,id=String(input.id||'');
 if(t.v!==5){s.fight=null;p.hp=p.maxHp;return beginTale(s,w);}
 if(s.pending?.type==='fight')return fightOn(s,input,w,random);
 if(s.pending?.roll){const die=random(20),r={lastRoll:{roll:die}};
  if(t.at==='clues')return go(s,w,'tracks',r);
  if(die>=9){atLeast(s,.5);return go(s,w,'family',r);}
  return go(s,w,'caught',r);}
 if(t.at==='end'){if(id!=='return')throw Error('Choose an available action.');p.hp=p.maxHp;return beginBoard(s,w,2);}
 if(!s.pending?.opts?.includes(id))throw Error('Choose an available action.');
 if(t.at==='there'){
  if(id==='turn'){t.fork--;return go(s,w,'there',{turned:true});} if(id!==t.forks[t.fork].right)return go(s,w,'dead');t.fork++;
  return go(s,w,t.fork<3?'there':'carriage');}
 // A dead end on the way back: the first time, the orc who is following you is standing there. After that fight, he is gone.
 if(t.at==='dead')return !t.run?go(s,w,'there',{same:true}):t.orc?go(s,w,'back',{same:true}):go(s,w,'blocked');
 if(id==='fight'){const next=t.at;if(next==='blocked')t.orc=true;if(next==='gates')atLeast(s,.5);return fight(s,w,next==='gates'?2:1,next,'What do you do?',next==='gates'?'The road':F);}
 if(id==='one'){
  if(random(20)<=LUCK[t.n]){p.hp=Math.max(1,p.hp-Math.ceil(p.maxHp*.2));return go(s,w,'seen');}
  t.n++;return go(s,w,t.n<t.want.length?'more':'sneeze');}
 if(t.at==='back'){
  if(id!==HOME[t.forks[t.fork].right])return go(s,w,'dead');
  if(t.fork>0){t.fork--;return go(s,w,'back');}
  return go(s,w,'road');}
 return go(s,w,id);
}
// In the story, you can lose a fight, and the story still goes on.
function fightOn(s,input,w,random){
 const id=String(input.id).match(/^m:([a-z]+)/)?.[1],t=s.tale;if(!id)throw Error('Choose an available action.');
 const {beats,over}=round(s,w,null,id,random,input.hit);
 if(!over)return screen(s,w,beats.at(-1).text,{...view(s),flee:null},{beats,pending:{type:'fight'}});
 s.fight=null;const won=over==='won';
 if(t.next==='caught'){atLeast(s,.5);return go(s,w,won?'past':'crawl',{beats});}
 if(t.next==='blocked'){atLeast(s,.4);return go(s,w,'back',{same:true,beats,lead:won?'':'The mother hits the orc with a stone, and he runs away. '});}
 return go(s,w,won?'home':'fell',{beats});
}
const end=(s,w)=>winQuest(s,w,'“You were looking for adventure,” says Mara. “I think you have found it.”',{title:'The king’s guests',goal:'Bring the king’s guests to Briarwatch',gold:20+5*(s.tale.n||0),xp:100,label:'Go to bed',next:true});
export function winQuest(s,w,text,{title,goal,gold,xp,label,next}){
 const p=s.player;p.gold+=gold;const old=p.stage;gainXp(p,xp);p.hp=p.maxHp;s.deeds=[...(s.deeds||[]),{title,goal}].slice(-40);
 return screen(s,w,text,{type:'end',status:'completed',village:true,quiet:false,outcome:'Quest completed',canReturn:true,returnLabel:label,next},{victory:{title,goal,gold,xp,level:p.stage>old?p.stage:undefined},pending:{type:'tale',opts:['return']}});
}

// One player's turn. The world decides what is wrong, the player decides what to do, the die decides how it goes.
import {fit} from './light.js';
import {vary} from './vary.js';
import {upToYou,speed,words,HITS,slots,room} from './skill.js';
import {stake} from './stakes.js';
import {overhead} from './overhead.js';
import * as X from './explore.js';
import {nearVillage} from './dead.js';
import {greedy,GREED,RISK,heat,stakes,sofar} from './greed.js';
import {packs,trip,ask,result,KIT} from './pack.js';
import {manyPrey,cutOne,lastOne,caughtThere} from './nest.js';
import {actions,fought,nest as nestOf} from './nest.js';
import {bodiesNear,bury} from './dead.js';
import {lairStart,lairStep,dragonFight,BACK,WAKE} from './dragon.js';
import {nameOf,SIGNS,THEIRS,sign,news} from './hub.js';
import {fell,giveUp,hello,join,note} from './again.js';
import {randomInt} from 'node:crypto';
import {QUESTS,offered,wizardWhy,meet} from './quests.js';
import {pass,log,dragonMood,feed,num as word} from './sim.js';
import {newHero,gainXp} from './player.js';
import {big} from './trails.js';
import {beginTale,taleTurn} from './tale.js';
import {kit as storyKit} from './board.js';
import {has,quiet,chapter,progress} from './story.js';
import {seal,skillsOf} from './engine.js';
import {MOMENTS} from './more.js';
import {TROUBLE,chased,bridge,howManyOrcs,danger} from './trouble.js';
import {learn,introduce,explain,fewest,lesson} from './know.js';
import {asks,giver,giverOf} from './givers.js';
import {pages} from './pages.js';
import {real,inVillage,spot,far,partOf,leave,arriveAt,walk,meeting,eventOf,MAP,clock} from './places.js';
import {plain} from './price.js';
// The new orcs are a big group, so only a few of them come after you.
const chaseOf=n=>n===1?'One of the orcs comes after you. The others stay on the road and laugh.':`${word(n)} of the orcs come after you. The others stay on the road and laugh.`;
import {trophy} from './trophies.js';
import {BATTLES,after} from './battles.js';
import {makeFight,makeBoss,view,round,runAway,settle} from './fight.js';
import {onTheWay,smith,forge,hall,tell,saw,level as gearOf} from './village.js';
import * as FOLK from './people.js';
import {VISITS,visit,visitOptions} from './visit.js';
import {TALKS,topics,say as speak} from './talk.js';
export const BUILD='B105',ENGINE=6,ID='briarwatch-living';
export const rollDie=n=>randomInt(1,n+1);
const say=(v,...a)=>typeof v==='function'?v(...a):v;
const num=v=>Math.max(0,Math.round(v));
export function begin(identity,w,trophies=[]){const s={trophies:trophies.map(t=>({...t})),kind:'living-preview',adventureId:ID,engine:ENGINE,turn:0,history:[],met:[],recent:[],...newHero(identity)};s.player.gold=10;outfit(s);if(identity?.story){const n=[2,3,4,5,6].includes(identity.story)?identity.story:1;if(n>1)storyKit(s,n);return beginTale(s,w,n);}const hello=['You travel from village to village. You help people, and they pay you for it. Some days they pay you in soup.','This is Briarwatch. Orcs steal its food, and people here do not like to talk about the mountain. You will not be bored here.'];learn(s,hello.join(' '));s.first=true;s.hubs=0;s.pos='Briarwatch';return show(s,w,hello,{step:{kind:'arrive',opts:[['go','Go into the village']]},place:'Briarwatch'});}
// A new hero gets the easier jobs first. The deadly ones have to wait until you have done something here.
const rookie=s=>(s.wins||0)<2&&s.player.level<3;
const deadly=(w,id)=>['spiders','siege','horde','griffin','dragon','carried','mourn','band','missing'].includes(id)||id==='undead'&&(w.undead||0)>5;
const EASY='wounded family cattle escort patrol hope hungry forge herbs scared refuge recruits digger undead mine boy'.split(' ');
// Whoever sends you there knows how dangerous it is, and they say so.
const WARN={spiders:w=>`There are ${word(nestOf(w).n).toLowerCase()} of them. Please do not go alone.`,griffin:()=>'They are big enough to carry you away. Please be careful.',horde:()=>'Please do not just walk into that camp.',dragon:()=>'Nobody here can stop her if she gets angry. Please be careful.',undead:w=>(w.undead||0)>5?'There are a lot of them. Please be careful.':''};
function warned(s,w,id,text){const t=s.player.level<6&&WARN[id]?.(w);if(!t)return text;return /”$/.test(text)?text.slice(0,-1)+' '+t+'”':text+' '+t.replace(/Please do not go alone/,'Nobody should go there alone').replace(/Please be careful/,'You should be careful').replace(/Please do not just walk/,'Nobody should just walk');}
// When you are badly hurt, somebody tells you, once.
function hurtLine(s,home){const p=s.player,part=p.hp/p.maxHp;if(part>=.6)s.hurtTold=false;if(s.hurtTold||p.hp<=0||part>(home?.4:.3))return '';s.hurtTold=true;const has=Object.values(p.items).some(n=>n>0);
 if(home)return p.gold>=healPrice(s)?'“You look terrible,” an old woman tells you. “Go to the healing house before you do anything else.”':'“You look terrible,” an old woman tells you. “Eat something, and do not fight anybody today.”';
 return has?'You are badly hurt. Something from your bag would help you now.':'You are badly hurt, and you have nothing with you that helps. The healing house in the village can help you.';}
function outfit(s){const p=s.player;p.items={minor:0,greater:0,ration:0,...(p.consumables||{}),...(p.items||{})};delete p.consumables;p.mushrooms??=0;p.gear??={weapon:!!p.equipment?.includes('Tempered weapon'),armor:!!p.equipment?.includes('Forged armor')};}
// A character saved by the old game keeps everything they earned.
export function upgrade(s){{const p=s.player,min=75*(p.level||1)*((p.level||1)-1);if(p.xp<min&&!p.stage)p.xp=min;} // levels cost more now, and nobody has to pay for the old ones again
 if(s.engine===ENGINE)return s;const n={kind:s.kind,adventureId:ID,engine:ENGINE,turn:s.turn,history:s.history||[],met:[],recent:[],identity:s.identity,player:s.player,liveId:s.liveId,moved:true};if(n.player.hp<=0)n.player.hp=n.player.maxHp;outfit(n);return n;}
// One thing at a time. Whatever happens between two quests gets its own screen.
// Everything that is really wrong right now, the worst first.
const problems=(s,w)=>{const seen=new Set();return Object.keys(SIGNS).filter(id=>open_(s,w,id)&&!(id==='patrol'&&open_(s,w,'siege'))).map(id=>[id,QUESTS[id].weight(w)-((s.played||[]).includes(id)?3:0)+(id==='spiders'&&!s.nestSeen?5:0)]).sort((a,b)=>b[1]-a[1]).map(([id])=>id).filter(id=>!seen.has(sign(w,id)[1])&&seen.add(sign(w,id)[1]));};
const onBoard=(s,w)=>{let l=problems(s,w);if(rookie(s)){const easy=l.filter(id=>!deadly(w,id));l=easy.length?easy:l;}l=l.slice(0,(s.hubs??99)<4?2:3);if(l.length)return l;
 // A problem that is still there is a problem, even if you have just tried to help with it. Only the last one has to wait.
 // But when you have solved it, it stays solved for a while.
 const last=s.recent.at(-1)?.id,solved=id=>s.recent.some(r=>r.id===id&&r.done&&w.tick-r.t<r.wait);return Object.keys(SIGNS).filter(id=>id!==last&&!solved(id)&&offered(id,s)&&QUESTS[id].when(w,s)).sort((a,b)=>QUESTS[b].weight(w)-QUESTS[a].weight(w)).slice(0,2);};
// The village. It always looks the same: what you can do, who needs help, and at most a line or two about what is going on.
// If there is a longer story to tell first, it gets its own page.
function hub(s,w,before=[]){
 const said=before.filter(Boolean),yard=s.yard;s.quest=null;s.talk=null;s.yard=false;s.fork=null;s.pos='Briarwatch';s.visited=[];
 // The first thing that happens to a new hero: somebody needs help. The village comes after that.
 if(s.first){delete s.first;const id=EASY.find(id=>SIGNS[id]&&open_(s,w,id)&&!deadly(w,id));if(id)return arrive(s,w,said,id);}
 const step=s.told?'':chapter(s);if(step)return show(s,w,[...said,introduce(s,step)],{step:{kind:'arrive',opts:[['go','Go to the village']]},place:'Briarwatch'});
 const told=s.told,calm_=said.length||told||yard||(s.hubs??99)<3;s.told=false;s.hubs=(s.hubs??99)+1;
 const ids=onBoard(s,w),above=calm_?'':overhead(s,w),fresh=calm_||above?'':news(s,w,ids);
 const now=[...said,above,fresh||(!calm_&&!above?moment(s,w)||'':''),hurtLine(s,true)].filter(Boolean).map(t=>introduce(s,t));
 const facts=told?[]:lesson(s,ids.map(id=>nameOf(w,id)));if(facts.length)now.push((now.length?'':'People tell you about this place. ')+facts.join(' '));
 // The buttons of the village are always in the same place, so anything longer gets its own page first.
 if(now.join(' ').length>120){s.told=true;return show(s,w,now,{step:{kind:'arrive',opts:[['go','Go to the village']]},place:'Briarwatch'});}
 return show(s,w,now,{end:'quiet',hub:true});
}
// You offered to help while you were already talking to them, so nobody introduces themselves again.
const ACCEPT={boy:()=>'“He left this morning,” he says. “People remember a boy with a wolf as tall as a cow, so somebody must have seen him.” His hands are shaking, and he puts them behind his back.',forge:()=>'“I can pay you 30 gold,” he says. “I do not care where you find the iron, as long as it is real iron.”',herbs:()=>'“Oh, good!” she says. “I can give you 25 gold for it. I saw a few orcs there yesterday, but it is perfectly safe, really.” She takes her basket, and she is out of the door before you are.',wizard:w=>wizardWhy(w)+' I will pay you 55 gold.”'};
function arrive(s,w,before,only,talked){
 if(typeof only!=='string'||!open_(s,w,only)&&!onBoard(s,w).includes(only))return hub(s,w,before);
 before=before.map(t=>introduce(s,t));s.pos='Briarwatch';
 if(only==='spiders')s.nestSeen=true;const id=only,q=QUESTS[id],c=s.quest={id,stage:0,t0:s.turn,tried:[],seed:Math.floor(Math.random()*1e6)};s.played=[...(s.played||[]),id].slice(-4);const acc=talked&&ACCEPT[id],asked=s.offered?.[id],seen=!talked&&asked&&w.tick-asked.t<48?asked:null,here=talked&&!acc?talked:null,g=acc||id==='siege'&&big(s,1)?null:here?(q.who===here?null:asks(id,here)||giver(s,w,id)):seen?giverOf({id,giver:seen.g}):giver(s,w,id);if(g){c.giver=g.id;c.who=g.meet||'folk';c.gold=g.gold;if(g.wizard)c.wizard=true;(s.gave??={})[id]=g.id;}
 const name=nameOf(w,id);q.start?.(w,s,c);c.goal=say(q.goal,w,s,c);c.title=name||say(q.title,w,s,c);
 const who=g?g.meet:c.quiet?null:q.start?c.who:q.who,open=g?.open?say(g.open,w,s,c):q.open(w,s,c);
 let text=Array.isArray(open)?open[0]:open;if(!['wizard','shop','miner'].includes(who))text=plain(text);if(!acc)text=warned(s,w,id,text); // only people who do business talk about money
 const words=seen&&text.match(/“[^”]*”/g);if(words)text='You ask about it again. “'+words.map(t=>t.slice(1,-1).replace(/,$/,'.')).join(' ')+'”';if(asked)delete s.offered[id];
 const again=who&&!acc&&!words&&who!==here?hello(s,w,who,id):null;text=acc?acc(w):again?join(again.text,text,w,id,again.same):(who&&!words&&who!==here?meet(s,who)+' ':'')+text;
 // Nobody asks you again as if it were the first time.
 const no=s.saidNo?.[id];if(no){delete s.saidNo[id];if(no.tried&&w.tick-no.t<480&&!again&&!['boy','witch'].includes(id))before=[...before,'You have tried to help with this before. The problem is still there, so somebody asks you again.'];}s.pos=g?.at||q.startAt||'Briarwatch';if(/^(It is late|It is the middle|At night,|You wake up because|You hear drums)/.test(text))clock(w,'It is late');
 return show(s,w,[...before,text],{fresh:true,offer:!acc});
}
// How long until the same job may come back, in game hours. Small jobs stay away much longer.
const WAIT={patrol:1440,wizard:336,herbs:72,witch:3,band:240,escort:168,exes:240,father:96,uncle:360,scared:200,refuge:200,hope:96,stormy:140,horde:72,recruits:72,family:96,undead:1,griffin:72,spiders:72};WAIT.herbs=480;WAIT.wounded=96;
// A new hero sees fewer kinds of trouble, so new trouble of the same kind may come sooner. It is always really new.
const rest=id=>({wounded:60,herbs:60,scared:200,refuge:200,boy:72}[id]||20);
const waits=(id,least=12)=>Math.max(least,['patrol','wizard','herbs','family','exes','father'].includes(id)?WAIT[id]:0);
const REAL=(s,w)=>Object.entries(QUESTS).some(([id,q])=>!['patrol','wizard'].includes(id)&&offered(id,s)&&q.when(w,s)&&!s.recent.some(r=>r.id===id&&w.tick-r.t<r.wait));
const open_=(s,w,id)=>offered(id,s)&&QUESTS[id].when(w,s)&&!s.recent.some(r=>r.id===id&&w.tick-r.t<r.wait);
function moment(s,w){const seen=s.seen??=[],l=MOMENTS.map((m,i)=>[m,i]).filter(([m,i])=>m[0](w,s)&&!seen.includes(i)&&!quiet(s,m[1]));if(!l.length)return '';const [m,i]=l[Math.floor(Math.random()*l.length)];seen.push(i);if(/around the same corner/.test(m[1]))s.saw=true; // you see this once, and nobody explains it
 if(seen.length>7)seen.shift();return m[1];}
const stageOf=(s,w)=>s.quest.trouble?TROUBLE:QUESTS[s.quest.id].live?(QUESTS[s.quest.id].actions||actions)(w,s,s.quest):QUESTS[s.quest.id].stages[s.quest.stage];
// What each class can do in every quest. The player is told what it does, never the numbers.
const cls=s=>s.identity.className;
const POWER={Mage:{label:'Cast a spell',text:'You close your eyes and say the old words. For a moment, the whole world listens to you.'},Merchant:{label:'Pay somebody to help you · 15 gold',cost:15,text:'You know that everybody has a price. You put 15 gold into the right hand, and suddenly everything is easier.'}};
const power=(s,w)=>{const p=POWER[cls(s)],c=s.quest;if(!p||cls(s)==='Mage'&&options(s,w).some(o=>o.id==='spell')||c.trouble||c.power||c.stage==='talk'||p.cost&&s.player.gold<p.cost)return null;const a=options(s,w).filter(o=>!o.sure).sort((x,y)=>y.tier-x.tier)[0];return a?{...p,a}:null;};
const softer=(s,h)=>Math.max(1,h-gearOf(s.player,'armor')-(cls(s)==='Warrior'?1:0));
function options(s,w){
 const c=s.quest,q=QUESTS[c.id];if(q.live&&!c.trouble)return stageOf(s,w);const open=stageOf(s,w).filter(a=>(c.trouble||!c.tried.includes(c.stage+a.id))&&(!a.ok||a.ok(w,s,c)));if(q.shuffle&&!c.trouble&&c.stage!=='talk'){const k=a=>(a.special?0:1000)+((c.seed*(a.id.charCodeAt(0)*31+a.id.charCodeAt(1)*17+a.id.length))%997);open.sort((a,b)=>k(a)-k(b));}return open;
}
export function need(s,a){const p=s.player;return Math.max(2,Math.min(17,[10,13,16][a.tier]-(p.skills[a.how]||0)+Math.min(3,Math.floor((p.level-1)/3))-(a.how==='might'&&p.gear.weapon?1+Math.ceil(gearOf(p,'weapon')/2):0)-(s.quest.wolf?3:0)-(s.quest.ready||0)-2*(s.quest.failed||[]).length));}
// The world has moved on, and there is nothing left to do here.
function nothingLeft(s,w,text){const c=s.quest;s.recent.push({id:c.id,t:w.tick,wait:24});return show(s,w,[...text,say(QUESTS[c.id].over,w,s,c)],{end:'resolved'});}
export function turn(s,input,w,random=rollDie){
 for(const q of s.recent||[])if(q.id==='exes'&&q.wait<240)q.wait=240; // nobody asks for the same crystal three times in a row
 s=upgrade(s);if(s.tale)return taleTurn(s,input,w,random);s.lit??=(s.turn||0)>60;if(input.hit)s.lit=true;s.wins??=(s.turn||0)>60?9:0;
 s.mem??={};if(s.classes!==2){s.classes=2;s.player.skills=skillsOf(s.identity.className);}
 if(!s.nestSeen){s.recent=(s.recent||[]).filter(r=>r.id!=='spiders');s.played=(s.played||[]).filter(x=>x!=='spiders');} // the old spider quest does not block the new one
 if(s.moved){delete s.moved;return arrive(s,w,[]);}
 if(s.pending?.type==='fork'||s.pending?.kind==='between')return hub(s,w); // saves from before the village showed its problems
 if(s.quest&&QUESTS[s.quest.id]?.live&&!s.quest.live){const c=s.quest,went=c.went;QUESTS[c.id].start(w,s,c);c.went=went;c.trouble=false;c.tried=[];if(s.pending?.type!=='fight')return show(s,w,[c.id==='spiders'?'You stop for a moment and think. You still do not know where the spiders live.':'You stop for a moment and think.']);if(c.id==='spiders'){c.front='nest';c.near=6;}else c.front=c.id==='griffin'?'face':'see';} // a save from before the spiders were real
 if(s.pending?.type==='fight')return s.fight?.wild?wildFight(s,input,w,random):fightTurn(s,input,w,random);
 if(s.pending?.type==='wildroll')return wildRoll(s,w,random);
 if(input.id==='buy')return service(s,{shop:'witch'},w);
 if(s.pending?.type==='offer'&&!input.shop&&!input.forge&&!input.useItem&&!input.heal){if(!['accept','decline'].includes(input.id))throw Error('Choose an available action.');s.pending={type:'choice'};if(input.id==='accept')return show(s,w,[s.quest.quiet?'You stay. What do you do?':'What do you want to do first?']);}
 if(s.pending?.type==='pack')return unpack(s,input,w,random);
 if(s.pending?.type==='step'&&!input.shop&&!input.forge&&!input.useItem&&!input.heal){
  const d=s.pending;if(!d.opts.some(o=>o[0]===input.id))throw Error('Choose an available action.');
  if(d.kind==='arrive')return hub(s,w);
  if(d.kind==='mara'){if(input.id==='go')return hub(s,w);const x=tell(s,w,input.id);if(x.xp)gainXp(s.player,x.xp);return inHall(s,w,x.text);}
  if(d.kind==='wild')return wild(s,w,random,d,input.id);
  if(d.kind==='greed')return greedTurn(s,w,random,input.id);
  if(d.kind==='lair')return lair(s,w,input.id);
  if(d.kind==='bodies'){const b=bodiesNear(w,s.pos);if(input.id==='bury'&&b){pass(w,3);bury(w,b);s.sawDead=w.tick;return show(s,w,['You take a shovel from a broken cart and start to dig. It takes three hours. At the end you say something, because somebody should.'],{step:d.next,place:s.pos});}return show(s,w,[b?PASS_BY(b.us+b.orc):'Somebody has already buried them.'],{step:d.next,place:s.pos});}
  if(d.kind==='road'){const e=d.event===null?null:eventOf(d.event)?.opts[Number(String(input.id).slice(1))];
   if(e){const t=typeof e[1]==='function'?e[1](s,w):e[1];e[2]?.(s,w);return show(s,w,[t],{step:{...d,event:null,side:true,opts:[['go',inVillage(s.pos)?'Walk home':'Keep walking']]},place:'On the way'});}
   const c=s.quest;c.stage=d.then;s.pending={type:'choice'};return show(s,w,[arriveAt(s,w,s.pos,d.h),say(QUESTS[c.id].scenes[d.then],w,s,c)]);}
  if(d.kind==='home'){s.pending=null;const h=walk(s,w,'Briarwatch');return complete(s,w,[arriveAt(s,w,'Briarwatch',h)],{best:d.best});}
  if(d.kind==='travel'){const e=d.event===null?null:eventOf(d.event)?.opts[Number(String(input.id).slice(1))],text=[...(d.pre||[])];if(e){text.push(typeof e[1]==='function'?e[1](s,w):e[1]);e[2]?.(s,w);}
   const o=options(s,w).find(x=>x.id===d.act),here=d.dead?'':arriveAt(s,w,s.pos,d.h);
   if(!o){if(!options(s,w).length)return nothingLeft(s,w,[...text,here]);s.pending={type:'choice'};return show(s,w,[...text,here,'But something has changed while you were walking. You need another plan.']);}
   return d.power?usePower(s,w,random,o,[...text,here]):doIt(s,w,random,o,[...text,here]);} // you have already chosen, so it just happens
  if(d.kind==='there'){const o=options(s,w).find(x=>x.id===d.act);if(!o){if(!options(s,w).length)return nothingLeft(s,w,[]);s.pending={type:'choice'};return show(s,w,['But something has changed. You need another plan.']);}
   if(d.power)return usePower(s,w,random,o);return doIt(s,w,random,o,[]);}
 }
 if(s.quest&&!stageOf(s,w))return arrive(s,w,[]);
 if(input.shop||input.forge||input.useItem||input.heal)return service(s,input,w);
 const a=s.pending;
 if(a.type==='end'){
  if(a.status==='quiet'&&s.hub){
   if(input.id==='mara'){if(w.mara?.away)return hub(s,w,['Mara is on her way to the next town. She asks for more warriors there.']);return inHall(s,w);}
   if(String(input.id).startsWith('q:')){const id=String(input.id).slice(2);return onBoard(s,w).includes(id)?arrive(s,w,[],id):hub(s,w,['Somebody else has already taken care of that.']);}
  }
  if(a.status==='quiet'&&s.yard)return practice(s,w,input);
  if(a.status==='quiet'&&input.id==='train'){s.yard=true;s.talk=null;return show(s,w,[(s.yardSeen?'You go to the training yard.':'Behind the healing house there is a yard with a lot of sand in it. This is where the warriors practice.')+' '+(s.yardSeen=true,'Wooden swords are standing against the wall. “Do you want to try?” one of the warriors asks you.')],{end:'quiet',place:YARD});}
  if(a.status==='quiet'&&s.talk){
   if(input.id==='decline'){const bye=TALKS[s.talk.who].bye;return hub(s,w,[bye]);}
   if(input.id==='offer'){const id=s.talk.offer?.id,who_=s.talk.who==='wolf'?'boy':s.talk.who;s.talk=null;if(id&&open_(s,w,id))return arrive(s,w,[],id,who_);return show(s,w,['Things have changed while you were talking.'],{end:'quiet'});}
   const x=speak(s,w,String(input.id));if(!x)return show(s,w,['You wait for a moment, but neither of you says anything.'],{end:'quiet',place:TALKS[s.talk.who].place});
   if(!s.talk.next&&later(w,x.text)){s.talk=null;return show(s,w,[x.text],{end:'quiet'});} // the talk is over when the evening or the next day comes
   if(x.quest)s.talk.offer=open_(s,w,x.quest)?{id:x.quest,label:x.offer}:null;return show(s,w,[x.text],{end:'quiet',place:TALKS[s.talk.who].place});
  }
  if(a.status==='quiet'&&input.id==='more'){s.calmPage=(s.calmPage||0)+1;return show(s,w,['Who else do you want to visit?'],{again:true,end:'quiet'});}
  if(a.status==='quiet'&&String(input.id).startsWith('v:')){const id=input.id.slice(2);if(!VISITS[id]?.ok(w))return show(s,w,['Nobody is there right now.'],{end:'quiet'});const text=visit(s,w,id);if(!TALKS[id])return show(s,w,[text],{end:'quiet'});s.talk={who:id,asked:[],next:null};pass(w,1);const own=THEIRS[id]?.find(q=>open_(s,w,q));if(own)s.talk.offer={id:own,label:sign(w,own)[1].replace(/^(Talk to|Sit down with|Ask about the dragon).*/,'Ask what is wrong')};return show(s,w,[text],{end:'quiet',place:TALKS[id].place});}
  if(a.status==='quiet'&&input.id==='decline'){return hub(s,w);}
  if(a.status==='quiet'&&input.id==='look')return hub(s,w);
  if(a.status==='quiet'&&input.id==='explore'){s.talk=null;return show(s,w,['Where do you want to go?'],{step:{kind:'wild',at:'ask',opts:X.asks(s)},place:'Briarwatch'});}
  if(input.id!=='return'&&input.id!=='village')throw Error('Choose an available action.');
  if(a.status==='failed')return wake(s,w);
  return hub(s,w); // nobody can push the clock of the world
 }
 if(a.type==='roll'&&!stageOf(s,w)?.some(o=>o.id===a.act))return QUESTS[s.quest.id].live?show(s,w,['The weather has changed, and that does not work anymore.']):arrive(s,w,[]);
 const q=QUESTS[s.quest.id],c=s.quest;if(input.id!=='decline'){if(c.id==='siege')w.hold=w.tick+24;if(c.id==='wizard')w.wizard.job=w.tick;if(c.id==='stormy'&&w.strays)w.strays.since=w.tick;} // what you are working on waits for you
 // The world moves on without the player.
 if(!c.went&&(q.still?!q.still(w,s,c):!q.when(w,s)&&!c.meal)&&a.type!=='roll'){s.recent.push({id:c.id,t:w.tick,wait:6});return show(s,w,[say(q.over,w,s,c)],{end:'resolved'});}
 if(a.type==='roll'){const o=stageOf(s,w)?.find(x=>x.id===a.act);a.hit=o&&upToYou(c.id,o)&&HITS[input.hit]?input.hit:null;return act(s,w,random);}
 if(input.id==='decline'&&!c.trouble&&!c.tried.length&&!c.went&&!c.quiet){if(c.id==='siege')w.hold=0;(s.offered??={})[c.id]={t:w.tick,g:c.giver||null};return hub(s,w);} // you can come back for it, but the world does not wait
 if(input.id==='decline'&&!c.trouble){remember(s,c,'refused',w);(s.saidNo??={})[c.id]={t:w.tick,tried:c.tried.length>0};s.recent.push({id:c.id,t:w.tick,wait:waits(c.id,c.tried.length?18:12)});if(c.tried.length&&QUESTS[c.id].fail){s.recent.pop();return failed(s,w,['You turn around and walk away.']);}return show(s,w,['You turn around and walk away. Somebody else has to do it now.'],{end:'abandoned'});}
 if(input.id==='more'){c.page=(c.page||0)+1;return show(s,w,['What else could you do?'],{again:true});}
 if(input.id==='power'){const p=power(s,w);if(!p)return show(s,w,['That is not possible right now.']);const to=say(p.a.at,w,s,c);if(spot(to)!==spot(s.pos||'Briarwatch')){c.went=true;const h=walk(s,w,to);s.pending={type:'step',kind:'travel',act:p.a.id,power:true,h,event:null,pre:[],opts:[['go','Keep walking']]};return turn(s,{id:'go'},w,random);}return usePower(s,w,random,p.a);}
 if(c.id==='undead')s.sawDead=w.tick;
 const pick=options(s,w).find(o=>o.id===input.id);if(!pick){if(!QUESTS[c.id].live&&!stageOf(s,w).some(o=>o.id===input.id))throw Error('Choose an available action.');return show(s,w,['Things have changed while you were thinking, and that is not possible anymore.']);}
 // Everything has a place. If you are somewhere else, you have to walk there first.
 const to=say(pick.at,w,s,c),here=s.pos||'Briarwatch';
 const missing=pick.fetch&&c.company!==pick.fetch&&!inVillage(here); // you have to go back for them
 if(!c.trouble&&(spot(to)!==spot(here)||missing)&&!(pick.sure&&inVillage(to))){
  if(!missing&&packs(s,w,c,inVillage(here),spot(to))){s.packedAt=s.turn;c.packed=true;const l=trip(w,spot(to));s.pending={type:'pack',act:pick.id,trip:l};return show(s,w,ask(w,spot(to),l),{pack:true,place:'Briarwatch'});}
  c.went=true;const get=pick.fetch&&c.company!==pick.fetch&&(inVillage(here)?['father','iron'].includes(c.id)?`You leave the village with ${pick.fetch} and take ${MAP[spot(to)].how}.`:`First you go and get ${pick.fetch}. Then you leave the village${/^a /.test(pick.fetch)?'':' together'} and take ${MAP[spot(to)].how}.`:`You walk back to the village and get ${pick.fetch}. ${/^a /.test(pick.fetch)?'Then':'Together,'} you take ${MAP[spot(to)].how}.`);
  const waited=clock(w,String(say(pick.label,w,s,c))),road=leave(s,w,to,get||null),text=[];if(get&&!inVillage(here))walk(s,w,'Briarwatch');if(pick.fetch)c.company=pick.fetch;const h=walk(s,w,to),m=h>=.3&&(c.events||0)<2?meeting(s,w,here,to):null,event=m?m.event:null;const plain=m||c.trip?road.slice(0,-(s.lastView.length+1)):road;if(waited||get||m&&!c.trip)text.push((waited?waited+' ':'')+plain);if(c.trip){text.push(...c.trip);delete c.trip;}if(m){c.events=(c.events||0)+1;text.push(m.text);}
  if(event===null){s.pending={type:'step',kind:'travel',act:pick.id,h,event,pre:text,opts:[['go','Keep walking']]};return turn(s,{id:'go'},w,random);} // nothing happens on the way, so there is nothing to press
  return show(s,w,text,{step:{kind:'travel',act:pick.id,h,event,opts:event===null?[['go','Keep walking']]:roadOpts(event)},place:'On the way'});
 }
 if(!c.trouble){if(pick.sure&&spot(to)!==spot(here))walk(s,w,to);else s.pos=to;}
 return doIt(s,w,random,pick,[]);
}
function usePower(s,w,random,a,lead=[]){const c=s.quest,p=POWER[cls(s)];if(p.cost&&s.player.gold<p.cost)return doIt(s,w,random,a,[]);c.power=true;if(p.cost)s.player.gold-=p.cost;a.cost?.(s,w);s.pending=null;return act(s,w,random,a,[...lead,say(a.go,w,s,c),p.text]);}
// You chose three things from the box at the gate. What happens on the way is already decided.
function unpack(s,input,w,random){
 const d=s.pending,take=[...new Set(Array.isArray(input.take)?input.take:[])].filter(x=>KIT[x]);if(take.length!==3)return show(s,w,ask(w,'The mine',d.trip).slice(0,1),{pack:true,place:'Briarwatch'});
 const {text,good}=result(s,d.trip,take);s.quest.trip=text;if(good===3)s.quest.ready=2;s.pending={type:'choice'};return turn(s,{id:d.act},w,random);
}
// You have enough, and you can always stop. But there is more of it.
const greedOpts=(G,n=0)=>[['one',G.more],['stop',G.stop+(n?`, with ${word(n).toLowerCase()} extra`:'')]];
function greedTurn(s,w,random,id){
 const c=s.quest,g=c.greed,spin=h=>heat(h),bad=random(20)<=RISK[g.heat];
 if(g.nest){
  if(id==='stop'){c.greed=null;c.heat=g.heat;s.pending={type:'choice'};return show(s,w,['You put your knife away and crawl back into the dark. The others look at you, and they do not make a sound.'],{place:s.pos});}
  if(!manyPrey(w)&&!bad){c.greed=null;c.heat=0;s.pending={type:'choice'};return show(s,w,lastOne(w,c),{place:s.pos});}
  if(bad){c.greed=null;c.heat=0;s.pending={type:'choice'};return show(s,w,caughtThere(c),{place:s.pos});}
  g.heat=spin(g.heat);const cut=cutOne(w,c,g.heat);return show(s,w,cut,{step:{kind:'greed',act:g.act,opts:NESTOPTS,stake:stakes(cut.at(-1),g.heat)},place:s.pos});
 }
 const pick=q0(c).stages[c.stage].find(o=>o.id===g.act),G=GREED[c.id+'/'+g.act],win=over=>({...pick,win:(...a)=>{const t=say(pick.win,...a);return over||t;}});
 if(id==='stop'){G.bonus(w,s,c,g.n);c.greed=null;s.pending=null;pass(w,1);return act(s,w,random,win(),[G.leave(g.n)]);}
 if(!bad){const t=G.got[(g.n+(c.seed||0))%G.got.length];g.n++;g.heat=spin(g.heat);return show(s,w,[t,G.warn[g.heat]],{step:{kind:'greed',act:g.act,opts:greedOpts(G,sofar(c.id+'/'+g.act,g.n)?g.n:0),stake:stakes(G.warn[g.heat],g.heat)},place:s.pos});}
 const had=g.n;g.n=Math.floor(g.n/2);G.bonus(w,s,c,g.n);pass(w,1);
 if(G.fight){g.done=true;s.fight=makeFight(s,w,{...G.fight,next:'@'+g.act});return show(s,w,[G.caught(had),s.fight.intro],{fight:true,place:s.pos});}
 c.greed=null;s.pending=null;s.player.hp=Math.max(1,s.player.hp-G.harm);return act(s,w,random,win(G.after),[G.caught(had)]);
}
const NESTOPTS=[['one','Cut one more of them free'],['stop','Crawl back into the dark']];
function doIt(s,w,random,pick,lead){
 if(pick.lair)return enter(s,w,pick.lair,lead);
 const c=s.quest,wait=!c.trouble&&!QUESTS[c.id].scenes&&/at night/.test(String(say(pick.label,w,s,c)))?clock(w,'at night'):null,go=say(pick.go,w,s,c);if(wait)lead=[...lead,wait];
 if(c.id==='spiders'&&pick.id==='free'&&manyPrey(w)){c.went=true;c.greed={act:'free',nest:true,heat:heat(c.heat||0)};const cut=cutOne(w,c,c.greed.heat);return show(s,w,[...lead,go,...cut],{step:{kind:'greed',act:'free',opts:NESTOPTS,stake:stakes(cut.at(-1),c.greed.heat)},place:s.pos});}
 const G=greedy(c,pick);if(G){pick.cost?.(s,w);c.went=true;c.greed={act:pick.id,n:0,heat:0};return show(s,w,[...lead,c.id==='wizard'||c.id==='witch'||c.id==='herbs'||c.id==='iron'?go:'',G.first],{step:{kind:'greed',act:pick.id,opts:greedOpts(G),stake:stakes(G.warn[0],0)},place:s.pos});}
 // Some choices lead to a real fight, and so does standing up to whoever is chasing you.
 const B=c.trouble?pick.id==='stand'&&{kind:'orc',n:c.orcs||2}:BATTLES[c.id+'/'+c.stage+'/'+pick.id];
 if(B){pick.cost?.(s,w);if(!c.trouble)c.went=true;s.fight=makeFight(s,w,{...B,next:'@'+(c.trouble?'trouble':pick.id)});return show(s,w,[...lead,go,s.fight.intro],{fight:true,place:s.pos});}
 // Nobody catches a rogue, and no orc finds a ranger in the woods.
 if(c.trouble&&['Rogue','Ranger'].includes(cls(s))){s.pending=null;return trouble(s,w,{...pick,win:cls(s)==='Rogue'?'But nobody catches a rogue. One moment you are there, and the next moment you are gone.':'But you know every tree in these woods, and they do not. They lose you after a minute.'},true,random,{place:s.pos},[go]);}
 s.pending={type:'roll',act:pick.id};pick.cost?.(s,w);if(!c.trouble&&!QUESTS[c.id].scenes)clock(w,go);
 if(pick.sure){s.pending=null;return act(s,w,random,pick,[...lead,go]);}
 return show(s,w,[...lead,go],{roll:pick});
}
// After most steps you are already standing where the next one happens. These are the exceptions.
const STAY=['undead/heal','horde/ask','siege/scout','siege/poison','siege/warn'];
const COMPANY={carried:'You start to walk home. The people you have saved stay very close to you, and nobody talks.',digger:'The miner puts his arm over your shoulder, and you walk home slowly.',cattle:'You start to walk home, and the bags get heavier with every step.',stormy:'You walk back to the village, wet and tired.',father:'You start to walk home. The boy holds on to the wolf, and nobody says anything.',herbs:'You walk home together. The witch hums all the way.',escort:'“Is it far?” one of the new warriors asks. “No,” you say. You all start to walk.',family:'The wagon starts to roll. The children want to walk next to you.',iron:'You carry the heavy bags home, and you have to stop a few times.',wizard:'You put everything into your bag and start to walk home.'};
const HURT=/\b(hits?|bites?|bit|burns?|cuts?|scratch(es)?|kicks?|hurts?|knocks?|throws?|falls?|fell|slams?|swell|sting|head|shoulder|back|arm|leg|knee|foot|ribs?|shoots|knife|teeth|rocks|slide|limp|horns|ants|branches|bottom|roll|hole|tree)\b/i;
// In a long quest, the story walks with you from one place to the next.
function takeRoad(s,w,random,to,then,text,lastRoll){
 const c=s.quest,here=s.pos,home=inVillage(to),extra=home?(c.with?c.carried?'You all walk home slowly, and you take a break every few minutes.':c.hurt?'You all walk home slowly. The miners carry their friend.':'You all walk home together.':null):c.with?`You leave the village together and take ${MAP[spot(to)].how}.`:null;
 text.push(leave(s,w,to,extra));const h=walk(s,w,to),m=meeting(s,w,here,to);c.went=true;if(m)text.push(m.text);
 return show(s,w,text,{lastRoll,step:{kind:'road',then,h,event:m?m.event:null,opts:m?roadOpts(m.event):[['go',home?'Walk home':'Keep walking']]},place:'On the way'});
}
// The same mistake twice is not told twice.
function swap(c,t){c.swap=c.lastLose===t?t:null;c.lastLose=t;}
function act(s,w,random,sure,lead=[]){
 const q=QUESTS[s.quest.id],c=s.quest,a=sure||stageOf(s,w).find(x=>x.id===s.pending.act),hit=sure?null:s.pending.hit,die=sure?null:hit?HITS[hit]:random(20),n=sure?0:need(s,a),won=sure||(hit?hit!=='fail':die===20||die!==1&&die>=n);
 if(q.live)return liveAct(s,w,a,die,won,lead,hit);
 if(a.fight){c.tried.push(c.stage+a.id);s.pos=say(a.at,w,s,c);c.went=true;return startFight(s,w,a,lead);}
 if(c.trouble)return trouble(s,w,a,won,random,{lastRoll:hit?undefined:{roll:die},place:s.place});
 const lastRoll=die&&!hit?{roll:die}:undefined,beats=a.beats;c.tried.push(c.stage+a.id);c.rolls=(c.rolls||0)+1;
 const text=[...lead],was=c.stage;let place=s.pos=say(a.at,w,s,c);c.went=true;
 if(won){
  const next=a.next===undefined?null:say(a.next,w,s,c);
  const line=say(a.win,w,s,c);if(a.fought)text.push(...a.fought.filter(Boolean));if(line)text.push(a.fought?after(line):line);
  if(a.road)return takeRoad(s,w,random,a.road,next,text,lastRoll);
  if(q.heal&&s.player.hp<s.player.maxHp&&c.id==='herbs')s.player.hp=Math.min(s.player.maxHp,s.player.hp+1);
  if(!q.scenes)clock(w,text.join(' '));if(!sure)pass(w,1);
  if(next!==null){c.stage=next;
   if(next==='talk')s.pos='Briarwatch';else if(!STAY.includes(c.id+'/'+a.id)){const ats=q.stages[next].map(o=>say(o.at,w,s,c)),n={};for(const x of ats)n[x]=(n[x]||0)+1;const [top,k]=Object.entries(n).sort((x,y)=>y[1]-x[1])[0];if(k/ats.length>=.5){s.pos=top;if(!inVillage(top))c.went=true;}}
   if(q.scenes?.[next]&&next!==was)text.push(say(q.scenes[next],w,s,c));
   return show(s,w,text,{lastRoll,beats,place:s.pos});}
  if((!sure||a.fought)&&!inVillage(s.pos)){return goHome(s,w,text,{lastRoll,beats,best:die===20});}
  return complete(s,w,text,{lastRoll,beats,best:die===20});
 }
 if(c.id==='missing'&&a.id==='shields'){const x=lairStart(s,w,'lost');s.lair.i=3;return show(s,w,[...lead,'One eye opens.','You are standing in front of a white hill, and the hill is breathing.'],{lastRoll,step:{kind:'lair',opts:[['still','Stand still'],['slow','Walk backward very slowly'],['run','Run']]},place:'The mountain'});}
 text.push(say(a.lose,w,s,c));(c.failed??=[]).push(a.id);if(!q.scenes)clock(w,text.at(-1));if(!sure)pass(w,1);
 const harm=a.harm??Math.round(s.player.maxHp*(die===1?.26:.15))+random(2);if(harm)s.player.hp=Math.max(0,s.player.hp-softer(s,harm));
 if(harm&&!HURT.test(text.at(-1)))text.push('That hurt.'); // nobody loses health without knowing why
 swap(c,say(a.lose,w,s,c));const missed=(c.miss??={})[was+a.id]=(c.miss[was+a.id]||0)+1;if(missed<2)c.tried=c.tried.filter(t=>t!==was+a.id); // one bad moment is not the end of a plan
 // An artificer looks at what went wrong, fixes it, and can try the same plan once more.
 if(cls(s)==='Artificer'&&!c.fixed&&s.player.hp>0&&!a.sure){c.fixed=true;c.failed.push(a.id);text.push('You look at what went wrong, and you know how to fix it.');}
 if(s.player.hp<=0){s.recent.push({id:c.id,t:w.tick,wait:0});return show(s,w,[...text,'You try to stand up, but your legs do not listen anymore. Then everything goes dark.'],{lastRoll,place,end:'failed'});}
 if(a.fail!==undefined){c.stage=a.fail;a.fx?.(w,s,c);if(q.scenes?.[a.fail])text.push(say(q.scenes[a.fail],w,s,c));return show(s,w,text,{lastRoll,place});} // some mistakes only cost you something, and the story goes on
 if(options(s,w).length){
  if(!q.noChase&&chased(text.find(t=>chased(t,harm))||'',harm)){
   c.trouble=true;c.orcs=howManyOrcs(text.at(-1));return show(s,w,[...text,c.id==='band'?chaseOf(c.orcs):danger(c.orcs,c.seed+(c.rolls||0))],{lastRoll,place});}
  return show(s,w,/one more time\.$/.test(text.at(-1))?text:[...text,bridge(c)],{lastRoll,place});
 }
 if(q.fail)return failed(s,w,[...text,c.id==='siege'?giveUp(w,s,c):'You have tried everything you can think of.'],{lastRoll});
 const who=c.who||q.who;s.recent.push({id:c.id,t:w.tick,wait:s.player.stage?rest(c.id):Math.max(48,waits(c.id,0),WAIT[c.id]||0)});note(s,w,who,'tried',c.id);const sorry=giveUp(w,s,c,who);if(c.id==='exes')w.exes=null;s.pos='Briarwatch';return show(s,w,[...text,sorry],{lastRoll,place:'Briarwatch',end:'abandoned'});
 return show(s,w,text,{lastRoll,place});
}
// Too high up on the mountain. There are no dice here.
function enter(s,w,why,lead=[]){const x=lairStart(s,w,why);s.pos='The mountain';return show(s,w,[...lead,...x.text],{step:{kind:'lair',opts:x.opts},place:'The mountain'});}
function lair(s,w,id){
 const x=lairStep(s,w,id),food=s.lair.why==='food';
 if(x.fight){s.dragon={...s.dragon,met:(s.dragon?.met||0)+1,t:w.tick};s.quest=null;s.fight=dragonFight(s);s.dragon.fought=true;s.lair=null;log(w,'info','A stranger attacked the dragon. Nobody knows why.');return show(s,w,[s.fight.intro],{fight:true,place:'The mountain'});}
 if(!x.end)return show(s,w,x.text,{step:{kind:'lair',opts:x.opts},place:'The mountain'});
 const met=x.end!=='back';if(met)s.dragon={...s.dragon,met:(s.dragon?.met||0)+1,t:w.tick,told:false};
 if(x.end==='burned'){if(food)feed(w,s.quest?.meal||30);s.quest=null;s.lair=null;s.lostTo='dragon';return show(s,w,[...x.text,'Then everything goes dark.'],{place:'The mountain',end:'failed'});}
 const scale=x.end==='alive'&&trophy(s,w,'scale','A white scale','It was lying on the path when you walked away from the dragon.'),text=[...x.text,scale?'A white scale is lying on the path. It is as big as a plate, and it is still warm. You take it with you.':'',...BACK[x.end](s)];
 if(x.end==='alive')log(w,'good','A stranger went up to the dragon and came back.');
 s.lair=null;walk(s,w,'Briarwatch');if(food&&s.quest)return complete(s,w,text,{});s.quest=null;return hub(s,w,text);
}
// A quest without a script: what you did changes what is in front of you, and the next choices come from there.
function liveAct(s,w,a,die,won,lead,hit){
 const c=s.quest,lastRoll=die&&!hit?{roll:die}:undefined,text=[...lead];c.tried=['live'];c.went=true;s.pos=say(a.at,w,s,c);if(a.fight)return startFight(s,w,a,text);
 text.push(...[won?a.win(w,s,c):a.lose(w,s,c)].flat().filter(Boolean));if(die)pass(w,1);
 if(!won){(c.failed??=[]).push(a.id);swap(c,text.at(-1));if(a.harm){s.player.hp=Math.max(0,s.player.hp-softer(s,Math.round(s.player.maxHp*.12)+1));if(s.player.hp<=0){s.recent.push({id:c.id,t:w.tick,wait:0});return show(s,w,[...text,'You try to stand up, but your legs do not listen anymore. Then everything goes dark.'],{lastRoll,place:s.pos,end:'failed'});}}}
 return c.ending?liveEnd(s,w,text,{lastRoll,best:die===20}):show(s,w,text,{lastRoll,place:s.pos});
}
function liveEnd(s,w,text,x){if(inVillage(s.pos))return complete(s,w,text,x);return goHome(s,w,text,x);}
// The way home is not a story. You are there, and you hear how it ended.
function goHome(s,w,text,x){walk(s,w,'Briarwatch');return complete(s,w,text,x);}
function trouble(s,w,a,won,random,x,lead=[]){
 const c=s.quest,text=[...lead,say(won?a.win:a.lose,w,s,c)];c.trouble=false;c.rolls=(c.rolls||0)+1;
 if(!won)s.player.hp=Math.max(0,s.player.hp-(s.player.gear.armor?1:random(2)));
 if(s.player.hp<=0){s.recent.push({id:c.id,t:w.tick,wait:0});return show(s,w,[...text,'You sit down for a moment, only to rest. Then everything goes dark.'],{...x,end:'failed'});}
 return show(s,w,[...text,bridge(c,true)],x);
}
// A fight: you attack, he attacks, until one of you is done.
function startFight(s,w,a,text){const c=s.quest;const cfg=a.fight(w,s,c);s.fight=cfg.boss?makeBoss(s,cfg.boss,a.next):makeFight(s,w,{next:a.next,...cfg});s.fight.opt=a.id;return show(s,w,[...text,s.fight.intro],{fight:true,place:s.pos});}
function fightTurn(s,input,w,random){
 const c=s.quest,f=s.fight;
 if(f?.v!==3){if(f?.practice)return practiceOver(s,w,[]);s.fight=null;s.player.hp=s.player.maxHp;const a=c&&QUESTS[c.id].stages[c.stage]?.find(o=>o.fight&&o.next===f?.next);return a?startFight(s,w,a,['You take a deep breath, and you start again.']):arrive(s,w,[]);} // a fight that began under the old rules starts over
 if(input.id==='flee'&&!f.boss){if(f.practice)return practiceOver(s,w,[]);const beats=runAway(s,random);settle(w,f);if(c){c.killed=(c.killed||0)+f.dead-(f.paid||0);c.foe=f.kind;}s.fight=null;if(f.next==='@trouble'){c.trouble=false;return show(s,w,[bridge(c,true)],{beats,place:s.pos});}return failed(s,w,['You run until you cannot hear them anymore. Then you walk home.'],{beats});}
 const id=String(input.id).match(/^m:([a-z]+)/)?.[1];if(!id)throw Error('Choose an available action.');
 const {beats,over}=round(s,w,c,id,random,input.hit);if(over&&c&&!f.practice&&!f.boss){c.killed=(c.killed||0)+f.dead-(f.paid||0);c.foe=f.kind;}
 if(f.boss==='dragon'){if(!over)return show(s,w,[beats.at(-1).text],{fight:true,beats,place:s.pos});s.fight=null;s.lostTo='dragon-fight';return show(s,w,['Everything goes white.'],{beats,place:s.pos,end:'failed'});}
 if(!over)return show(s,w,[beats.at(-1).text],{fight:true,beats,place:f.practice?YARD:s.pos});
 if(f.practice)return practiceOver(s,w,beats,over);
 const live=q0(c||{})?.live,own=!live&&over==='won'&&String(f.next).startsWith('@')&&f.next!=='@trouble';if(!own)settle(w,f);if(f.kind==='undead'&&f.dead)restXp(s,f.dead);s.fight=null;const found=over==='won'?loot(s,f,random,live&&!['nest','awake'].includes(c.front)):'';c.fought=true;c.dead=f.dead-(f.paid||0);c.fled=f.paid||0;pass(w,1);
 if(over==='lost'){s.recent.push({id:c.id,t:w.tick,wait:0});return show(s,w,['Everything goes dark.'],{beats,place:s.pos,end:'failed'});}
 if(live){const text=[f.news,found,...(q0(c).fought||fought)(w,s,c,f)].filter(Boolean);return c.ending?liveEnd(s,w,text,{beats}):show(s,w,text,{beats,place:s.pos});}
 if(f.next==='@trouble'){c.trouble=false;return show(s,w,[found,bridge(c,true)],{beats,place:s.pos});}
 if(own){const a=q0(c).stages[c.stage].find(o=>o.id===f.next.slice(1)),G=c.greed?.done&&GREED[c.id+'/'+a.id];if(G)c.greed=null;return act(s,w,random,{...a,...(G?{win:(...z)=>{say(a.win,...z);return G.after;}}:{}),fought:[f.news,found],beats},[]);}
 const q=QUESTS[c.id],end=say(q.stages[c.stage].find(o=>o.id===f.opt)?.after,w,s,c);if(f.next===undefined)return complete(s,w,[f.news,end].filter(Boolean),{beats});c.stage=f.next;return show(s,w,[f.news,found,end,say(q.scenes?.[f.next],w,s,c)].filter(Boolean),{beats,place:s.pos});
}
// The training yard. The warriors practice there with wooden swords, and you can join them whenever you want.
const YARD='The training yard',YARD_OPTS=[['spar1','Fight one warrior'],['spar3','Fight three warriors, one after the other'],['boss','Fight the old blacksmith'],['leave','Back to the village']];
function practice(s,w,input){
 if(input.id==='leave'){return hub(s,w);}
 if(input.id==='boss'){
  if(w.boy.at!=='forge')return show(s,w,['The old blacksmith is not here. His boy has not come home, and nobody wants to fight for fun today.'],{end:'quiet',place:YARD});
  if(!s.yardBeat)return show(s,w,['The old blacksmith does not look up. “You are not ready,” he says. “Nobody has ever beaten him,” one of the warriors tells you. “Beat three of us first.”'],{end:'quiet',place:YARD});
  s.hpBefore=s.player.hp;s.player.hp=s.player.maxHp;s.fight=makeBoss(s);return show(s,w,[s.fight.intro],{fight:true,place:YARD});}
 const n=Number(String(input.id).slice(4));if(![1,3].includes(n))throw Error('Choose an available action.');
 s.hpBefore=s.player.hp;s.player.hp=s.player.maxHp;s.fight=makeFight(s,w,{kind:'spar',n,practice:true,tough:(n===1?5:0)+((s.arena??={})[n]||0)});return show(s,w,['Somebody throws you a wooden sword. '+s.fight.intro],{fight:true,place:YARD});
}
function practiceOver(s,w,beats,over){
 const n=s.fight?.n===3?3:1,boss=s.fight?.boss;if(over==='won'&&n===3&&!boss)s.yardBeat=true;if(boss&&over){const new_=over==='won'&&trophy(s,w,'sword','The old blacksmith’s sword','He gave it to you in the training yard, after you had beaten him.');if(new_)log(w,'good','A stranger beat the old blacksmith in the training yard. Nobody has ever done that before.');s.fight=null;s.player.hp=Math.max(1,s.hpBefore||s.player.hp);pass(w,1);s.yard=true;return show(s,w,[(over==='won'?new_?'For a moment, nobody says anything. The old man goes inside, and he comes back with a sword. It is old, and it is very clean. “I do not need it anymore,” he says.':'For a moment, nobody says anything. Then the old man picks up his hammer again. “Good,” he says.':'The old man holds out his hand and pulls you up. “Not yet,” he says.')+' It was only practice, so you are as healthy as before.'],{beats,end:'quiet',place:YARD});}
 if(over){s.arena??={};s.arena[n]=Math.max(-5,Math.min(30,(s.arena[n]||0)+(over==='won'?1:-1)));} // the warriors learn how good you are
 s.fight=null;s.player.hp=Math.max(1,s.hpBefore||s.player.hp);pass(w,1);s.yard=true;
 return show(s,w,[(over==='won'?pick_(['The warriors clap. One of them pays another one, very quietly.',...(w.boy.at==='forge'&&has(s,2)?['“Again!” shouts the blacksmith’s boy. He has been watching the whole time.']:[]),n===3?'“I let you win,” says the last one. Nobody believes him.':'“I let you win,” he says. Nobody believes him.'],s):over==='lost'?pick_(['You are lying on your back. A hand comes down and pulls you up. “Again?” somebody asks.','“You were thinking,” says one of the warriors. “Do not think.”'],s):'You put the wooden sword down.')+' It was only practice, so you are as healthy as before.'],{beats:beats.length?beats:undefined,end:'quiet',place:YARD});
}
const pick_=(l,s)=>l[(s.turn||0)%l.length];
const q0=c=>QUESTS[c.id];
// If you stand and fight, it is worth something. You learn from it, and they do not need their things anymore.
function loot(s,f,random,outside){
 if(f.practice||f.boss)return '';const p=s.player,tiny=['spider','imp'].includes(f.kind),n=tiny?2:f.i+1,gold=n*(2+random(4))+Math.floor(f.L/2);p.gold+=gold;const got=[gold+' gold'],luck=random(100);
 let full='';const found=(k,name)=>{if(room(p,k)>0){p.items[k]++;got.push(name);return;}full=p.hp<p.maxHp?` There is ${name} too. You cannot carry any more, so you drink it right away.`:` There is ${name} too, but you cannot carry any more, so you leave it there.`;if(p.hp<p.maxHp)p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+8);};
 if(luck<=30)found('minor','a healing potion');else if(luck<=50){p.items.ration++;got.push('some food');}else if(luck<=52)found('greater','a small bottle that looks very expensive');
 const up=gainXp(p,15*n);return `${f.kind==='imp'?'They have dropped a small bag, and it is full of other people’s things. In it you':f.wild&&f.kind==='griffin'?'It flies away, and it does not look back. Where it was standing, you':tiny&&outside?'There is an old bag lying in the grass. In it you':tiny?'An old bag is hanging in the web. In it you':f.kind==='griffin'?'You look into the nest. Between the bones you':`You look through ${n>1?'their':'his'} pockets and`} find ${got.join(' and ')}.${full}${up?` You have learned something in this fight. You are level ${p.stage||p.level} now.`:''}`;
}
// On the way to somewhere else, you do not start a fight.
const roadOpts=e=>eventOf(e).opts.map((o,i)=>['e'+i,o[0],o.fight]).filter(o=>!o[2]);
// The hall of Mara. After every answer you can tell her the next thing.
function inHall(s,w,text){const h=hall(s,w);return show(s,w,[text||h.text],{step:{kind:'mara',opts:h.opts},place:'The village hall'});}
// Exploring. Nothing here moves the clock of the world, so everybody can stay out for as long as they are brave.
const PASS_BY=n=>n===1?'You walk past, and you try not to look at the face.':'You walk around them, and you try not to look at their faces.';
const ONWARD=[['further','Go further'],['home','Back to the village']];
const onward=(s,w,text,x={})=>show(s,w,text,{...x,step:{kind:'wild',at:'next',opts:ONWARD},place:X.WHERE[s.out.to]});
function wildHome(s,w,why){const o=s.out,n=o?s.player.gold-o.gold:0;s.out=null;const saw_=o&&!w.mara?.away&&has(s,2)?onTheWay(s,w,X.WHERE[o.to]):'';return hub(s,w,[saw_,why||(!o||o.n<1||saw_&&!n?'':n>0?`You come home with ${n} gold more than before.`:n<0?`You come home with ${-n} gold less than before.`:'You come home, and your pockets are as full as they were before.')]);}
function wild(s,w,random,d,id){
 if(d.at==='ask'){if(id==='back')return hub(s,w);s.out={to:id,n:0,gold:s.player.gold};s.pos=X.WHERE[id];return wildNext(s,w,true);}
 const o=s.out,place=X.WHERE[o?.to];if(!o)return hub(s,w);
 if(d.at==='next')return id==='home'?wildHome(s,w):wildNext(s,w);
 if(d.at==='foe'){
  if(id==='fight')return wildStart(s,w,d.foe,[],d.n);
  const label=X.sneak[d.foe];return show(s,w,[X.fresh(s,'try'+d.foe,X.sneaking[d.foe])],{wildroll:{foe:d.foe,n:d.n,label},place});}
 if(d.at==='fish')return fishTurn(s,w,random,d,id);
 if(d.at==='soup')return soupTurn(s,w,random,d,id);
 if(d.at==='real'){const e=eventOf(d.event)?.opts[Number(id.slice(1))];if(!e)return onward(s,w,['They are gone.']);if(e.fight){const p=(w.out||[]).find(p=>p.id===s.metParty);if(!p||p.n<1)return onward(s,w,['They are gone.']);const x=wildStart(s,w,e.fight,[],Math.min(p.n,4));x.state.fight.party=p.id;return x;}const t=typeof e[1]==='function'?e[1](s,w):e[1];e[2]?.(s,w);gainXp(s.player,6);return onward(s,w,[t]);}
 if(d.at==='dead'){const b=bodiesNear(w,place);if(id==='bury'&&b){bury(w,b);s.sawDead=w.tick;gainXp(s.player,15);return onward(s,w,['You take a shovel from a broken cart and start to dig. It takes a long time. At the end you say something, because somebody should.']);}return onward(s,w,[PASS_BY(b?b.us+b.orc:1)]);}
 if(d.at==='thing'){const t=thingOf(d.id),p=t.opts[Number(id.slice(1))];if(p.play==='fish')return fishNext(s,w,{n:0,bad:0},[X.FISH.start[s.fish?1:0]]);if(p.play==='soup'){s.player.hp=Math.min(s.player.maxHp,s.player.hp+4);return show(s,w,[X.SOUP.first],{step:{kind:'wild',at:'soup',n:1,heat:0,opts:SOUPOPTS,stake:SOUPSTAKE(1,0)},place});}if(!p.how){return onward(s,w,[p.win(s,w,kit(w,d.id,place))],{stranger:!!FOLK.sceneOf(d.id)});}return show(s,w,[p.how==='might'?'You use all of your strength.':p.how==='wits'?'You take your time.':'You try to look friendly.'],{wildroll:{id:t.id,opt:Number(id.slice(1)),label:p.label},place});}
 if(d.at==='hoard'){const h=X.HOARDS.find(h=>h.id===d.id),have=d.gold??d.n*7;
  if(id==='stop'){s.player.gold+=have;gainXp(s.player,5*d.n);return onward(s,w,[h.out,`You keep all of it. That is ${have} gold.`]);}
  if(random(20)<=RISK[d.heat]){const n=Math.floor(have/2);s.player.gold+=n;const foe=h.foe==='griffin'&&s.player.level<4?'imp':h.foe==='undead'&&!has(s,3)?'orc':h.foe;return wildStart(s,w,foe,[foe===h.foe?h.bad:foe==='orc'?'The wagon goes down, and you only just get out. An orc is sitting on the shore. He has waited until you were done.':'The branch breaks, and you fall out of the tree. Half of the gold stays up there. Three imps are already going through your bag.',`You still have ${n} gold of it.`],foe===h.foe?h.count:foe==='orc'?1:3);}
  const g=h.got[(d.n+(d.seed||0))%h.got.length],heat_=heat(d.heat),more=have+hoardGold(s,random);return show(s,w,[g,h.warn[heat_]],{step:{...d,n:d.n+1,gold:more,heat:heat_,opts:hoardOpts(h,more),stake:stakes(h.warn[heat_],heat_)},place});}
}
const hoardGold=(s,random)=>5+random(4)+Math.floor(s.player.level/2),hoardOpts=(h,n)=>[['one',h.more],['stop',`${h.stop} with ${n} gold`]];
const SOUPSTAKE=(n,h)=>stakes(X.SOUP.warn[h],h);
const SOUPOPTS=[['one',X.SOUP.more],['stop',X.SOUP.stop]];
// Three good answers, and the ring is yours. Two wrong ones, and the fish is gone.
function fishNext(s,w,d,lead){const l=Object.keys(X.FISH.does).filter(k=>k!==d.last||Math.random()<.3),now=l[Math.floor(Math.random()*l.length)];return show(s,w,[...lead,X.fresh(s,'fish'+now,X.FISH.does[now])],{step:{kind:'wild',at:'fish',n:d.n,bad:d.bad,now,last:now,opts:X.FISH.opts},place:X.WHERE[s.out.to]});}
function fishTurn(s,w,random,d,id){
 const F=X.FISH,right=id===d.now,text=X.fresh(s,(right?'fg':'fb')+id,F[right?'good':'bad'][id]);if(!text)throw Error('Choose an available action.');
 if(right){if(d.n>=2){const n=34+random(18)+s.player.level*2;s.player.gold+=n;s.fish=(s.fish||0)+1;gainXp(s.player,30);return onward(s,w,[text,F.won(n)]);}return fishNext(s,w,{...d,n:d.n+1},[text]);}
 s.player.hp=Math.max(1,s.player.hp-Math.round(s.player.maxHp*.12));if(d.bad>=1)return onward(s,w,[text,F.lost]);return fishNext(s,w,{...d,bad:d.bad+1},[text]);
}
function soupTurn(s,w,random,d,id){
 const S=X.SOUP;if(id==='stop')return onward(s,w,[d.n>=3?S.strong:'',d.heat>=2?S.out:S.early]);
 if(random(20)<=RISK[d.heat]){const r=wildStart(s,w,'orc',[S.bad],1);return r;}
 s.player.hp=Math.min(s.player.maxHp,s.player.hp+4);const n=d.n+1,h=heat(d.heat);if(n===3)s.strong=true;
 return show(s,w,[S.got[Math.min(d.n-1,S.got.length-1)],S.warn[h]],{step:{...d,n,heat:h,opts:SOUPOPTS,stake:SOUPSTAKE(n,h)},place:X.WHERE[s.out.to]});
}
function wildNext(s,w,first){
 const o=s.out,place=X.WHERE[o.to],lead=first?'':X.deeper(s);o.n++;
 const folk=FOLK.meet(s,w,place);if(folk)return show(s,w,[lead,folk.text],{stranger:true,step:{kind:'wild',at:'thing',id:folk.id,opts:folk.opts.map((p,i)=>['e'+i,p.label])},place});
 const m=Math.random()<.4?real(s,w,'Briarwatch',place):null;if(m)return show(s,w,[lead,m.text],{step:{kind:'wild',at:'real',event:m.event,opts:eventOf(m.event).opts.map((x,i)=>['e'+i,x[0],x.fight]).filter(x=>!x[2]||(w.out||[]).find(p=>p.id===s.metParty)?.n<=4)},place});
 const x=Math.random(),h=x>=.52&&x<.66?X.hoard(s):null,t=x>=.52&&!h?X.thing(s):null;
 if(h){const gold=5+Math.ceil(Math.random()*4)+Math.floor(s.player.level/2);return show(s,w,[h.first],{step:{kind:'wild',at:'hoard',id:h.id,n:1,gold,heat:0,seed:Math.floor(Math.random()*4),opts:hoardOpts(h,gold),stake:stakes(h.warn[0],0)},place});}
 if(t)return show(s,w,[lead,t.text],{step:{kind:'wild',at:'thing',id:t.id,opts:t.opts.map((p,i)=>['e'+i,p.label])},place});
 const k=X.foe(s,w);if(k==='dragon'){count(s,'dragon');s.out=null;s.dragon={...s.dragon,t:w.tick};return enter(s,w,'lost',[lead]);}
 const n=X.howMany(k,s);s.lastFoe=k;return show(s,w,[lead,X.start(k,s,n)+X.more(k,n)],{step:{kind:'wild',at:'foe',foe:k,n,opts:[['fight',k==='griffin'?'Fight the griffin':k==='spider'&&n===1?'Fight the giant spider':k==='captain'?'Fight the captain of the orcs':FIGHTS[k]?.[n>1?1:0]||'Fight'],['sneak',X.sneak[k]]]},place});
}
const FIGHTS={orc:['Fight the orc','Fight the orcs'],imp:['Fight the imp','Fight the imps'],undead:['Fight the undead','Fight the undead'],spider:['Fight the giant spider','Fight the giant spiders']};
const count=(s,k)=>{(s.foes??={})[k]=(s.foes[k]||0)+1;if(Object.values(s.foes).reduce((a,b)=>a+b,0)>60)for(const x in s.foes)s.foes[x]=Math.round(s.foes[x]/2);};
function wildStart(s,w,k,lead,n=1,x={}){s.fight=k==='captain'?makeBoss(s,'captain'):makeFight(s,w,{kind:k,n,tough:k==='orc'?4:0});s.fight.wild=true;if(s.strong){s.strong=false;s.fight.power=true;lead=[...lead,'You still feel strong from the soup.'];}return show(s,w,[...lead,s.fight.intro],{...x,fight:true,place:X.WHERE[s.out.to]});}
const thingOf=id=>X.THINGS.find(t=>t.id===id)||FOLK.sceneOf(id),kit=(w,id,place)=>({room,at:FOLK.near(w,FOLK.sceneOf(id)?.who,place)||MAP[place]});
function wildRoll(s,w,random){
 if(s.pending.foe){const {foe,n}=s.pending,die=random(20),won=die===20||die!==1&&die>=(foe==='captain'?13:9)-Math.floor((s.player.skills?.wits||0)/2),big=foe==='spider'&&n===1,t=X.fresh(s,(won?'sy':'sn')+foe+(big?'1':''),(big?X.BIG:X.sneaked[foe])[won?0:1]);if(won)gainXp(s.player,8);const lastRoll={roll:die};return won?onward(s,w,[t],{lastRoll}):wildStart(s,w,foe,[t],n,{lastRoll});}
 const d=s.pending,p=thingOf(d.id).opts[d.opt],die=random(20),need_=Math.max(2,[10,13,16][p.tier]-(s.player.skills?.[p.how]||0)-Math.min(3,Math.floor((s.player.level-1)/3))),won=die===20||die!==1&&die>=need_,x={lastRoll:{roll:die},stranger:!!FOLK.sceneOf(d.id)};
 if(won){gainXp(s.player,8+4*p.tier);return onward(s,w,[p.win(s,w,kit(w,d.id,X.WHERE[s.out.to]))],x);}
 if(p.harm){s.player.hp=Math.max(0,s.player.hp-softer(s,Math.round(s.player.maxHp*.09*p.harm)+1));if(s.player.hp<=0){s.out=null;return show(s,w,[p.lose,'You try to get up, but your legs do not listen anymore. Then everything goes dark.'],{...x,end:'failed',place:s.pos});}}
 return onward(s,w,[p.lose],x);
}
function wildFight(s,input,w,random){
 const f=s.fight,place=X.WHERE[s.out?.to]||s.pos;
 if(input.id==='flee'&&!f.boss){const beats=runAway(s,random);settle(w,f);s.fight=null;return show(s,w,['You run until you cannot hear anything behind you anymore. Then you see that you are almost home.'],{beats,step:{kind:'arrive',opts:[['go','Go to the village']]},place:'On the way'});}
 const id=String(input.id).match(/^m:([a-z]+)/)?.[1];if(!id)throw Error('Choose an available action.');
 const {beats,over}=round(s,w,null,id,random,input.hit);if(!over)return show(s,w,[beats.at(-1).text],{fight:true,beats,place});
 if(f.party){const p=(w.out||[]).find(p=>p.id===f.party),n=f.dead-(f.paid||0);if(p){p.n=Math.max(0,p.n-n);w.out=w.out.filter(q=>q.n>0||q.k==='team');}if(f.kind==='undead')w.undead=Math.max(0,(w.undead||0)-n);if(over==='won'&&n)log(w,'good',`A stranger ${f.kind==='orc'?'fought orcs':'put the dead to rest'} ${X.near(place)}.`);}
 settle(w,f);s.fight=null;
 if(over==='lost'){s.out=null;return show(s,w,['Everything goes dark.'],{beats,place,end:'failed'});}
 if(f.boss){gainXp(s.player,120);return onward(s,w,[X.beatCaptain(s,w)],{beats});}
 if(f.kind==='undead'&&f.dead)restXp(s,f.dead);
 return onward(s,w,[f.kind==='imp'&&!f.dead?'You look into your bag for a while. It does not get better.':loot(s,f,random,true)],{beats});
}
// A failed mission has a price, and people tell you what it is.
function failed(s,w,text,x={}){const c=s.quest,q=QUESTS[c.id],cost=q.fail?.(w,s,c);s.recent.push({id:c.id,t:w.tick,wait:24});(s.saidNo??={})[c.id]={t:w.tick,tried:true};remember(s,c,'refused',w);s.pos='Briarwatch';return show(s,w,[...text,...(cost?[cost]:[])],{...x,end:'abandoned',place:'Briarwatch'});}
// People remember who helped them and who did not.
function remember(s,c,what,w){const who=c.who||QUESTS[c.id].who;if(!who||who==='folk')return;const m=(s.mem??={})[who]??={helped:0,refused:0};m[what]=(m[what]||0)+1;if(w)note(s,w,who,what==='helped'?'won':'left',c.id);}
// Every one of the dead who can rest now is worth something, also when you do not finish the quest.
const REST_XP=8;
function restXp(s,n){const c=s.quest,xp=n*REST_XP;if(gainXp(s.player,xp)&&c)c.up=true;if(c)c.restXp=(c.restXp||0)+xp;s.rested=(s.rested||0)+n;}
function complete(s,w,text,x){
 if(s.quest.laid){restXp(s,s.quest.laid);s.quest.laid=0;}
 const q=QUESTS[s.quest.id],p=s.player;const c=s.quest;q.done(w,s,c);remember(s,c,'helped',w);const gold=Math.round((c.gold??q.gold)*(cls(s)==='Merchant'?1.25:1))+(x.best&&(c.gold??q.gold)>=20?10:0)+(c.extra||0),xp=Math.round(q.xp*(s.turn-(c.t0??-99)<=5?.6:1));s.wins=(s.wins||0)+1;s.deeds=[...(s.deeds||[]),{title:c.title||say(q.title,w,s,c),goal:c.goal}].slice(-40);p.gold+=gold;const up=gainXp(p,xp);if(q.heal)p.hp=Math.min(p.maxHp,p.hp+q.heal);
 const end=ending(w,text,say(giverOf(c)?.end||q.end,w,s,c));s.recent=s.recent.filter(r=>w.tick-r.t<r.wait);s.recent.push({id:s.quest.id,t:w.tick,wait:s.player.stage?rest(s.quest.id):Math.max(24,WAIT[s.quest.id]||0),done:true});
 return show(s,w,[...text,end],{...x,end:'completed',victory:{title:c.title||q.title,goal:c.goal,before:say(q.before,w,s,c),after:say(q.after,w,s,c),gold,xp:xp+(c.restXp||0),level:up||c.up?p.stage||p.level:undefined}});
}
// You lost, but what you did still counts.
function done_(c,w){const n=c.killed||0;if(!n)return '';const N=word(n);if(c.foe==='spider'){const left=w.spiders?.n||0;return `But ${N.toLowerCase()} of them ${n===1?'is':'are'} dead because of you${left?`, and only ${word(left).toLowerCase()} ${left===1?'is':'are'} left`:''}.`;}return c.foe==='orc'?`But ${N.toLowerCase()} ${n===1?'orc':'orcs'} will never hurt anybody again, because of you.`:c.foe==='undead'?`But ${N.toLowerCase()} of the undead can rest now, because of you.`:'';}
function wake(s,w){
 const lostQ=s.quest,cost=lostQ&&QUESTS[lostQ.id]?.fail?.(w,s,lostQ);if(cost){(s.saidNo??={})[lostQ.id]={t:w.tick,tried:true};remember(s,lostQ,'refused');}
 const p=s.player,bill=Math.floor(p.gold/4);p.gold-=bill;p.hp=p.maxHp;pass(w,24);log(w,'info','A stranger was carried into the healing house and woke up a day later.');
 const q=lostQ&&QUESTS[lostQ.id],still=!!q?.when(w,s),back=q?fell(s,lostQ,still,say(q.over,w,s,lostQ)):null;if(q&&!still)for(const x of s.recent)if(x.id===lostQ.id&&!x.wait)x.wait=WAIT[x.id]||48; // it is over, so it does not start again tomorrow
 if(q)note(s,w,lostQ.who||q.who,'lost',lostQ.id);const first=!(s.known??=[]).includes('healer');if(first)s.known.push('healer');
 return arrive(s,w,[`You wake up in the healing house${first?', where people who are hurt are taken care of':''}. A whole day has passed, and the village did not wait for you.${bill?` The healers take ${bill} gold for their work.`:' You have no gold, so the healers let you go for free.'}`,...(cost&&q?.live?[fell(s,lostQ,false,''),cost]:cost?[cost]:back?[back]:[]),...(still?[done_(lostQ,w)]:[]),...(s.lostTo?[WAKE(s.lostTo==='dragon-fight')]:[]),(s.lostTo=null,'')]);
}
const GOODS=[['minor','potion','Healing potion',8,'Made by the witch. Heals some of your wounds.'],['greater','great','Wizard’s potion',60,'Made by the wizard. Heals all of your wounds.'],['ration','food','Food',4,'Heals a little. Orcs like it too.']];
const healPrice=s=>Math.max(2,Math.ceil((s.player.maxHp-s.player.hp)*.8));
// Whenever the witch is standing in front of you, you can buy a potion from her. It is cheaper than in the shop.
const WITCH_PRICE=6;
function withWitch(s,w){const c=s.quest,a=s.pending;if(!['choice','end'].includes(a?.type))return false;if(s.talk)return s.talk.who==='witch';if(!c||a.type!=='choice')return false;
 return c.id==='herbs'||c.id==='exes'&&(c.from==='witch'?!c.went:c.went)||c.id==='witch'&&c.stage==='talk'||w.witch.at==='home'&&s.pos==='The enchanted forest';}
// The end of a story often says “that night” or “the next day”, and then it really is.
function ending(w,text,end){const t=[...text,end].join(' '),h=w.tick%24;if(/next (day|morning)|in the morning/i.test(t)&&!/that night/i.test(end)&&h>=6&&h<=11)pass(w,24-h+8);else clock(w,t);return end;}
function later(w,text){if(/By (the )?evening|By noon/.test(text)){while(partOf(w)!=='Evening')pass(w,1);return true;}if(/That night|[Tt]he next (day|morning)/.test(text)){clock(w,text);return true;}if(/Then it is morning/.test(text))clock(w,text);return false;}
export function town(s,w){
 const a=s.pending,p=s.player;if(a?.type==='roll'||a?.type==='fight'||a?.status==='failed')return null;const home=inVillage(s.pos||'Briarwatch')&&!(a?.type==='step'&&a.kind!=='between'),hurt=p.hp<p.maxHp;
 return {witch:withWitch(s,w)?{price:WITCH_PRICE,full:room(p)<=0}:null,shop:home?GOODS.map(([id,k,name,price,description])=>({id,name,description,price:unit(w,id,k,price),prices:p.gear[id]===undefined?totals(w,p,id,k,price):undefined,stock:w.shop[k]>0?1:0,full:['minor','greater'].includes(id)&&room(p,id)<=0,kind:p.gear[id]===undefined?'consumable':'gear',owned:p.gear[id]===undefined?p.items[id]:p.gear[id]})):null,smith:home&&has(s,2)?smith(s,w):null,mara:home&&has(s,2)?!w.mara?.away:null,heal:home&&hurt?{price:healPrice(s)}:null,
  consumables:hurt?GOODS.filter(([id])=>p.items[id]>0).map(([id,,name,,description])=>({id,name,description,owned:p.items[id]})):[]};
}
// The last one of something is more expensive.
const unit=(w,id,k,price,left=w.shop[k])=>left<=1&&['minor','ration'].includes(id)?Math.ceil(price*1.5):price;
// What one, two, three... of them cost together, as many as the shop has and you can carry.
function totals(w,p,id,k,price){const max=Math.min(9,w.shop[k],['minor','greater'].includes(id)?Math.max(0,room(p,id)):9),l=[];let sum=0;for(let i=0;i<max;i++){sum+=unit(w,id,k,price,w.shop[k]-i);l.push(sum);}return l;}
// What you have already read does not come back when you drink or buy something. It only stays when you still have to answer it.
function reread(s){const t=s.pending?.type,stay=['step','offer'].includes(t)&&s.pending?.kind!=='arrive'&&s.pending?.at!=='next'||s.quest?.trouble||s.talk?.next;return stay?(s.history.at(-1)?.narration||[]).slice(s.quest?.trouble?-2:0).map(x=>x.replace(/ ?You are badly hurt[^“]*?(would help you now|can help you)\./,'')).filter(Boolean).slice(s.quest?.trouble?-1:0):[];}
function service(s,input,w){
 if((input.shop&&input.shop!=='witch'||input.heal)&&s.talk)s.talk=null; // you have left the house you were in
 const t=town(s,w),p=s.player;if(!t)throw Error('Finish what you are doing first.');let text;
 if(input.shop==='witch'){if(!t.witch||t.witch.full||p.gold<WITCH_PRICE)return show(s,w,reread(s),{keep:true,again:true,place:s.talk?TALKS[s.talk.who].place:s.place,note:t.witch?.full?'You cannot carry any more potions. You have to drink one first.':p.gold<WITCH_PRICE?'You do not have enough gold for that.':'The witch has no potion for you right now.'});p.gold-=WITCH_PRICE;p.items.minor++;w.witch.herbs=Math.max(0,w.witch.herbs-1);text='The witch gives you a healing potion.';}
 else if(input.forge){if(!t.smith)throw Error('You cannot do that right now.');text=forge(s,w,input.forge);}
 else if(input.shop){const g=t.shop?.find(x=>x.id===input.shop),[,k]=GOODS.find(x=>x[0]===input.shop)||[];if(g?.full)return show(s,w,reread(s),{keep:true,again:true,place:s.place,note:'You cannot carry any more potions. You have to drink one first.'});if(!g||!g.stock||p.gold<g.price||g.kind==='gear'&&g.owned)return show(s,w,reread(s),{keep:true,again:true,place:s.place,note:'The shopkeeper shakes his head. Someone else was faster, or it costs more now.'});const many=g.kind==='gear'?1:Math.max(1,Math.min(9,Math.floor(Number(input.qty)||1))),cost=g.kind==='gear'?g.price:g.prices[many-1];if(cost===undefined||p.gold<cost)return show(s,w,reread(s),{keep:true,again:true,place:s.place,note:'The shopkeeper shakes his head. He does not have that many, or it costs more now.'});
  p.gold-=cost;w.shop[k]-=many;if(g.kind==='gear')p.gear[g.id]=true;else p.items[g.id]+=many;text=`The shopkeeper takes ${cost} gold and puts it on the counter for you: ${many>1?word(many).toLowerCase()+' '+(g.id==='ration'?'pieces of food':g.id==='greater'?'potions from the wizard':'healing potions'):g.name.toLowerCase()}.${w.shop[k]<=0?` ${many>1?'They were':'It was'} the last ${many>1?'ones':'one'} he had.`:''}`;}
 else if(input.useItem){const g=t.consumables.find(x=>x.id===input.useItem);if(!g)throw Error('You cannot use that right now.');p.items[g.id]--;p.hp=g.id==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+(g.id==='minor'?6:2));text=g.id==='greater'?'You drink the wizard’s potion. A second later, it is as if you were never hurt.':g.id==='minor'?'You drink the witch’s potion. It tastes like grass, but you feel better.':'You sit down and eat something. It helps a little.';}
 else{if(!t.heal||p.gold<t.heal.price)throw Error('You cannot do that right now.');p.gold-=t.heal.price;p.hp=p.maxHp;pass(w,3);text='You lie down in the healing house. The healers clean your wounds and make you rest for a few hours. When you get up, you feel like new.';}
 return show(s,w,reread(s),{keep:true,again:true,note:text,place:s.talk?TALKS[s.talk.who].place:s.place});
}
const PEOPLE=[['mara','Mara, who is in charge of the village'],['smith','The blacksmith'],['boy','The blacksmith’s boy'],['wolf','The wolf'],['witch','The witch'],['wizard','The wizard'],['healer','The two healers'],['shop','The shopkeeper'],['elves','The high elves'],['dragon','The dragon']];
function show(s,w,narration,x={}){
 if(x.end&&x.end!=='quiet'||x.fresh){s.talk=null;s.yard=false;}if(!x.keep&&!x.again)s.hub=!!x.hub;
 const p=s.player,q=s.quest;let action;s.turn++;s.stranger=x.stranger||undefined;
 if(q?.swap){narration=narration.map(t=>t===q.swap?'It goes wrong again, just like the last time.'+(HURT.test(t)?' And it hurts again.':''):t);q.swap=null;}
 if((q||s.out)&&!x.again&&!x.keep&&!x.end&&!x.fight&&!x.roll&&!x.wildroll&&!x.pack&&!x.offer){const h=hurtLine(s,false);if(h)narration=[...narration,h];}
 // Somebody you meet out there for the first time does not come with an explanation.
 if(!x.again)narration=narration.filter(Boolean).map(t=>fit(w,vary(s,fit(w,x.stranger?t:introduce(s,t)))));
 if(x.end&&x.end!=='failed'&&x.end!=='quiet'||x.end==='quiet'&&!x.place)s.pos=x.end==='completed'||x.end==='quiet'?'Briarwatch':s.pos;
 if(x.step||x.keep&&s.pending?.type==='step'){if(x.step)s.pending={type:'step',...x.step};action={type:'choice',step:true,options:s.pending.opts.map(([id,label])=>({id,label})),...(s.pending.stake?{stake:s.pending.stake}:{})};}
 else if(x.wildroll){s.pending={type:'wildroll',...x.wildroll};action={type:'roll',label:x.wildroll.label};}
 else if(x.offer||x.keep&&s.pending?.type==='offer'){s.pending={type:'offer'};action={type:'choice',options:[{id:'accept',label:q.quiet?'Stay here':'I will do it'},...buyable(s,w),{id:'decline',label:'No, back to the village'}]};}
 else if(x.pack)action={type:'pack',items:Object.entries(KIT).map(([id,name])=>({id,name})),count:3};
 else if(x.fight){if(s.pending?.type!=='fight'&&!s.fight.practice)count(s,s.fight.boss||s.fight.kind);s.pending={type:'fight'};action=view(s);}
 else if(x.roll)action={type:'roll',label:say(x.roll.label,w,s,s.quest),...(upToYou(s.quest.id,x.roll)?{skill:{speed:speed(need(s,x.roll)),words:words(need(s,x.roll)),stake:stake(s.quest.id,x.roll),...(s.lit?{}:{lesson:'This is not about luck. It is about the right moment. Stop the light on the target.'})}}:{})};
 else if(x.end){s.pending={type:'end',status:x.end,victory:x.victory};action=x.end==='quiet'?calm(s,w):endAction(x.end);}
 else if(x.keep){action=s.pending.type==='end'?(s.pending.status==='quiet'?calm(s,w):endAction(s.pending.status)):choices(s,w);if(s.pending.victory)x.victory=s.pending.victory;}
 else action=choices(s,w);
 if(x.stranger);else if(!x.again)explain(s,action,narration,['end','step'].includes(s.pending?.type)?'quiet':!q?.tried?.length);else explain(s,action,narration=[...narration],false);
 if(!(x.fight&&x.beats))narration=x.step?.kind==='lair'?narration.flatMap(t=>pages([t])):pages(narration);
 if(x.again)s.history[s.history.length-1]={...s.history.at(-1),turn:s.turn,narration};else s.history=[...s.history,{turn:s.turn,narration}].slice(-40);
 const status=x.end||(s.pending?.type==='end'?s.pending.status:null),done=status==='completed';
 const place=x.place||(status==='quiet'?'Briarwatch':s.pos)||'Briarwatch';s.place=place;
 return {state:s,lastRoll:x.lastRoll,scene:{adventureId:ID,title:'Briarwatch',location:place,time:partOf(w),weather:w.weather,undead:(s.known||[]).includes('undead')?nearVillage(w):undefined,line:lineOf(s,status,place),objective:q&&status!=='quiet'&&s.pending?.type!=='offer'?q.title:'',objectives:q&&status!=='quiet'&&s.pending?.type!=='offer'?[{label:q.goal,done}]:[],narration,
  character:{...s.identity,hp:num(p.hp),maxHp:p.maxHp,gold:p.gold,levelXp:Math.max(0,p.xp-75*p.level*(p.level-1)),levelNeed:150*p.level,potions:p.items.minor||0,great:p.items.greater||0,slots:slots(p),xp:p.xp,level:p.level,...(p.stage?progress(p):{}),companions:[],inventory:bag(s),deeds:s.deeds||[],people:PEOPLE.filter(([k])=>(s.known||[]).includes(k)).map(([,n])=>n),trophies:s.trophies||[]},action,beats:x.beats,turn:s.turn,town:town(s,w),lastRoll:x.lastRoll,victory:x.victory,note:x.note,build:BUILD}};
}
// One small line at the top: what you are doing right now.
function lineOf(s,status,place){const d=s.pending,q=s.quest;if(status&&status!=='completed'||d?.type==='offer'||s.fight?.practice)return '';if(s.out)return 'Exploring';if(!q)return '';
 if(d?.type==='step'&&['road','travel'].includes(d.kind)&&(d.side||d.event!==null&&d.event!==undefined))return place==='On the way'?'This is not part of your quest':'On the way. This is not part of your quest';return 'Your quest: '+q.title;}
const calm=(s,w)=>{if(s.yard)return {type:'choice',options:YARD_OPTS.filter(([id])=>id!=='boss'||has(s,2)).map(([id,label])=>({id,label}))};if(s.talk)return {type:'choice',options:[...(s.talk.offer?[{id:'offer',label:s.talk.offer.label}]:[]),...topics(s,w),...buyable(s,w),{id:'decline',label:'Say goodbye'}]};
 if(s.hub){const q=onBoard(s,w);return {type:'choice',village:true,options:[...q.map(id=>({id:'q:'+id,label:nameOf(w,id)})),{id:'explore',label:'Go exploring'},...(w.mara?.away||!has(s,2)?[]:[{id:'mara',label:'Talk to Mara'}]),{id:'train',label:'Practice fighting'}]};}
 return {type:'choice',options:[...visitOptions(s,w).map(({id,label})=>({id,label})),{id:'decline',label:'Back to the village'}]};};
// The witch sells you a potion whenever she is standing in front of you.
const buyable=(s,w)=>withWitch(s,w)&&room(s.player)>0&&s.player.gold>=WITCH_PRICE?[{id:'buy',label:`Buy a potion · ${WITCH_PRICE} gold`}]:[];
const endAction=status=>({type:'end',status,village:['completed','abandoned','resolved'].includes(status),quiet:status==='quiet',outcome:{failed:'You have fallen',abandoned:'You walked away',resolved:'Others got there first',quiet:'A quiet moment',completed:'Quest completed'}[status],canReturn:true,returnLabel:status==='failed'?'Wake up':'Go to the village'});
function choices(s,w){
 s.pending={type:'choice'};const all=fewest(s,options(s,w).map(a=>({a,text:String(say(a.label,w,s,s.quest))}))).map(x=>x.a),near=s.quest.failed?.length&&!s.quest.trouble&&!QUESTS[s.quest.id].live?all.filter(a=>spot(say(a.at,w,s,s.quest))===spot(s.pos||'Briarwatch')):[],split=near.length>0&&near.length<all.length,pg=s.quest.page||0;
 // After something went wrong, you first see what you can do right where you are.
 const n=split?5:all.length,start=n>4?(pg*4)%all.length:0,list=split?(pg%2?all.filter(a=>!near.includes(a)):near).slice(0,4):n>4?Array.from({length:4},(_,i)=>all[(start+i)%n]):all;
 return {type:'choice',options:[...list.map(a=>({id:a.id,label:say(a.label,w,s,s.quest)})),...(power(s,w)?[{id:'power',label:power(s,w).label}]:[]),...buyable(s,w),...(n>4?[{id:'more',label:'Other ideas'}]:[]),...(s.quest.trouble||QUESTS[s.quest.id].noLeave?.includes(s.quest.stage)?[]:[{id:'decline',label:'Give up this quest'}])]};
}
function bag(s){const p=s.player,base=(s.identity.inventory||[]).slice(0,5).filter(x=>!/rope|lantern|lamp|suppl|tool|kit\b/i.test(x));return [...base,...(p.gear.weapon?['Weapon, level '+gearOf(p,'weapon')]:[]),...(p.gear.armor?['Armor, level '+gearOf(p,'armor')]:[]),...(p.mushrooms?['Glowing mushrooms × '+p.mushrooms]:[]),...GOODS.filter(([id])=>p.items[id]>0).map(([id,,name])=>name+' × '+p.items[id])];}
export const sealed=r=>({...r.scene,token:seal(r.state)});

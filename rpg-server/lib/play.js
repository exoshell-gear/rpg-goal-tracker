// The game. Every text and every choice is a card from the quest board (cards.js), and this file plays them.
// A player is always in one of these: a quest, the village, a visit to somebody in the village, or a trip outside.
import {randomInt} from 'node:crypto';
import {QUESTS,CARDS} from './cards.js';
import {newHero,gainXp} from './player.js';
import {seal} from './engine.js';
import {turnPage,screen,fightScreen,canFlee,canBlow,choice,ROLL} from './scene.js';
import {shop,pay,restock,use,FOOD,GOODS,SELL,wanted} from './shop.js';
import {gold,thing,health,owns,keep,lose,atLeast,slots,room} from './bag.js';
import {RULES,kit} from './rules.js';
import {GAMES,bets,rule,start as deal,play as playGame,PURSE,RPS,BEATS,WHERE} from './games.js';
import {makeFight,makeBoss,round,ORCS,LOOK} from './fight.js';
import {dragonFight} from './dragon.js';
import {begin as leave,next as walkOn,again} from './trip.js';
import QUOTES from './quotes.js';
import {GOALS} from './goals.js';
import {num,cap,R,pick,mix,an,list,flow,SEP} from './text.js';
export const BUILD='B123',ENGINE=7;
export const rollDie=n=>randomInt(1,n+1);
const STORY=Object.entries(QUESTS).filter(([,q])=>q.group==='story').sort((a,b)=>a[1].order-b[1].order).map(([id])=>id);
const ODDS={always:0,easy:6,normal:9,hard:13,luck:17}; // what you have to roll, at least
const LUCK=[2,4,8,11,14,16,18],HEAT=[-1,2,3],SMITH=[8,18,32,52,80],HEAL=2,PRICE={minor:1,greater:4};
const PAUSE=new Set(['q1-fell', 'q2-alive', 'q2-river', 'q4-end', 'q4-wake', 'q4-black', 'q5-tail', 'q6-axe', 'q6-boy', 'q6-dies', 'q6-end', 'q6-hot', 'q6-look', 'q6-puzzle', 'q6-sit', 'q6-sun', 'q6-jump', 'x-forest-stop', 'x-forest-thing', 'x-mountains-shadow']); // here, the break is a real pause
const card=(s,id)=>s.over?.[id]||CARDS[id];
const name=q=>(QUESTS[q]?.name||'').replace(/^\d+\.\s*/,'');
const local=(c,id)=>id.startsWith(c.q+'-')?id.slice(c.q.length+1):id;
export function begin(identity,old){
 const s={kind:'living-preview',adventureId:'briarwatch-living',engine:ENGINE,turn:0,history:[],...newHero(identity),done:0,things:{},trip:null,t:{},order:{},told:{},purse:{},seen:[]},p=s.player;
 p.gold=2;s.lean=true;p.items={minor:0,greater:0};p.gear={weapon:0};
 const x=identity?.start;
 if(x?.cards&&typeof x.cards==='object')return tryOut(s,x);
 const n=STORY.indexOf(x);if(n>0){kit(s,n+1);return quest(s,n+1);}
 if(['explore','tavern','village','wizard','dungeon'].includes(x)){kit(s,4);p.gold=20;if(x==='dungeon')s.things.Torch=1;if(x==='explore')return trip(s);if(x==='tavern')return visit(s,'tavern');if(x==='wizard')return visit(s,'wizard');if(x==='dungeon'){trip(s);return go(s,'x-forest-dungeon');}return village(s);}
 return quest(s,1);
}
// The board can send its own cards along, so that they can be played before they are in the game.
function tryOut(s,x){
 const ok={};let size=0;for(const [id,c] of Object.entries(x.cards).slice(0,400)){if(!c||typeof c!=='object'||typeof c.type!=='string'||!Array.isArray(c.b))continue;size+=JSON.stringify(c).length;if(size>150000)throw Error('This is too much to try out.');ok[id]={...c,text:String(c.text||'')};}
 if(!ok[x.at])throw Error('This card is empty.');
 const q=ok[x.at].q,n=STORY.indexOf(q);kit(s,n>0?n+1:4);s.player.gold=20;s.player.items.minor=n===2||q==='x-witch'?0:2;s.over=ok;s.try=x.at;
 return restart(s);
}
function restart(s){const q=card(s,s.try).q;s.trip=null;s.t={};s.fight=null;s.player.hp=s.player.maxHp;s.player.gold=Math.max(20,s.player.gold);if(STORY.includes(q)){s.mode='quest';s.q=q;s.t.time=RULES[q]?.time;}else if(/^x-(village|tavern)/.test(q))s.mode='visit';else{s.mode='trip';s.trip={areas:[],gold:4,things:{},seen:[]};s.time='Afternoon';}if(q==='x-witch'){s.player.hp=Math.ceil(s.player.maxHp*.4);s.player.items.minor=0;}return go(s,s.try);}
// Before a quest starts, you hear what it is, and you can still say no.
function brief(s,n){
 const id=STORY[n-1];if(s.waiting===id||n<3)return quest(s,n);s.t={};
 return screen(s,`Quest: ${RULES[id]?.goal||name(id)}.`,choice([['begin','Start the quest'],['home','Not now']],{calm:true}),{place:'Briarwatch',time:s.time});
}
function quest(s,n){
 const id=STORY[n-1],Q=QUESTS[id],back=s.waiting===id&&card(s,RULES[id]?.wait?.start)?RULES[id].wait.start:null;s.waiting=null;s.mode='quest';s.q=id;s.t={time:RULES[id]?.time};s.fight=null;s.place='Briarwatch';s.purse={};let at=back||Q.start;
 for(let i=0;n===1&&i<6&&at;i++){const c=card(s,at);if(!c)break;if(c.type==='name'){at=c.b[0]?.to;break;}const to=c.b[0]?.to;if(!to)break;at=to;} // you have already said who you are
 return go(s,at||Q.start);
}
// ---- The village
const SPOT={tavern:'Tavern',shop:'Shop',smith:'Blacksmith',dojo:'Dojo',heal:'Healing house'};
// What the last quest has done to the village. You read it once. After that, you are simply in the village.
function marks(s,text){const l=text.split('\n');if(l.length<2||s.home===s.done&&s.done!==5)return l[0];return (s.done===2&&s.wounded===6?'All six beds in the healing house are full.':l[1])+SEP+l[0];}
function village(s,x={}){
 s.mode='village';s.fight=null;s.t={};s.place='Briarwatch';const h=card(s,'x-village-home'+s.done),n=s.done+1,closed=s.done===5,wait=s.waiting===STORY[n-1]?RULES[s.waiting]?.wait:null,text=marks(s,h?.text||'');
 s.home=s.done;s.time=h?.time||'Afternoon';
 const o=[];if(n<=STORY.length)o.push(['story',wait?.button||h?.b?.[0]?.t||name(STORY[n-1])]);if(s.done>=3&&!closed)o.push(['explore','Go exploring']);
 for(const [k,l] of Object.entries(SPOT))if(!(closed&&['tavern','dojo'].includes(k)))o.push(['to:'+k,l]);
 return screen(s,[x.say,text],choice(o,{village:true,calm:true}),{place:'Briarwatch',time:s.time});
}
function visit(s,k){
 s.mode='visit';s.t={};const p=s.player,to={tavern:s.done>5&&!s.told.quiet&&card(s,'x-tavern-after')?'x-tavern-after':'x-tavern-in',shop:'x-village-shop0',smith:p.gear.weapon>=SMITH.length?'x-village-best':'x-village-smith',heal:p.hp<p.maxHp?'x-village-heal':'x-village-well',dojo:'x-village-dojo',wizard:'x-mountains-busy'}[k];
 if(k==='tavern'){if(s.done>5)s.told.quiet=true;s.t.owner=!!s.order['x-tavern-bar']&&R(4)===0;}
 return go(s,to,{place:k==='wizard'?'The wizard’s castle':undefined});
}
// ---- Outside
// Mara tells you once that she needs weapons. That is how you can always earn some gold.
function out(s){if(!s.told.mara&&card(s,'x-village-weapons')){s.told.mara=true;s.mode='visit';s.t={};return go(s,'x-village-weapons');}return trip(s);}
const ARMS=['Axe','Club','Spear'],arms=l=>list(ARMS.map(a=>[a.toLowerCase(),l.filter(x=>x===a).length]).filter(([,n])=>n).map(([a,n])=>n>1?num(n).toLowerCase()+' '+a+'s':an(a)));
function page(s){const n=s.pages.shift();return go(s,n.to,{...n.x,pause:[['home',s.pages.length?'Continue':'Go to the village']]});}
function trip(s){s.mode='trip';s.pages=[];s.t={};s.purse={};leave(s);const warn=!s.told.gates&&card(s,'x-village-warn');s.told.gates=true;return go(s,warn?'x-village-warn':'x-village-leave',{pause:[['walk','Go through the gates']]});}
function walk(s){
 s.t={};
 // The first time that you find something special, you hear once more that it is not yours yet.
 if(s.trip.horn){s.trip.horn=false;return go(s,'x-all-horn');}
 const f=s.trip.first;if(f){s.trip.first=null;s.told.find=true;if(s.trip.things[f]&&card(s,'x-village-find'))return go(s,'x-village-find',{thing:'the '+f[0].toLowerCase()+f.slice(1),pause:[['walk','Keep walking']]});}
 const to=walkOn(s);
 if(to){const a=s.trip.areas[s.trip.i],here=a&&QUESTS[a]?.name;if(here)s.place=here;const q=card(s,to)?.q;return go(s,to,here&&q!==a&&q!=='x-witch'&&(q==='x-all'||/^x-/.test(q))?{here}:{});}
 return go(s,'x-village-round',{pause:[['on','Keep exploring'],['home',card(s,'x-village-round')?.b?.[0]?.t||'Go home']]});
}
function comeHome(s){
 restock(s);s.ate=false;s.sold=0;
 const lost=s.trip?.lost,bag=s.trip?.things||{},won=lost?[]:ARMS.flatMap(a=>Array(bag[a]||0).fill(a)),map=!lost&&bag['Map of the orcs'];for(const k of [...ARMS,'Map of the orcs'])delete bag[k];
 const {gold:g,things}=keep(s);s.pages=[];
 if(won.length){gold(s,won.length);s.pages.push({to:'x-village-paid',x:{fill:{weapons:arms(won),gold:num(won.length).toLowerCase()}}});}
 if(map&&!s.told.map){s.told.map=true;s.pages.push({to:'x-village-mapped',x:{}});}
 const l=[...(g>0?[g+' gold']:[]),...things.map(([k,n])=>n>1?`${num(n).toLowerCase()} ${k[0].toLowerCase()+k.slice(1)}${/(s|silk|bread|cider)$/i.test(k)?'':'s'}`:(/spoons$/.test(k)?t=>t:an)(k[0].toLowerCase()+k.slice(1)))];if(l.length>4)l.splice(3,l.length,`${num(l.length-3).toLowerCase()} other things`);s.t={};s.mode='visit';
 if(lost)return village(s);
 const more=s.pages.length>0;if(l.length||!more)s.pages.push({to:l.length?'x-village-back':'x-village-empty',x:{add:l.length?`You have brought home ${list(l.slice(0,2))}.`+(l.length>2?`${SEP}And ${list(l.slice(2))}!`:''):'',...(more?{only:'Everything else in your bag is safe now, too.'}:{})}});
 return page(s);
}
// ---- Playing the cards
const risk=(s,c)=>{const t=s.t,l=RULES[s.mode==='quest'?c.q:'']?.luck||(c.items.length<5?[4,8,12]:LUCK);return l[Math.min(l.length-1,t.n-1+(t.skip?1:0))];};
const color=n=>n<2?0:n<4?1:2;
// What you have to pay when you press this button, or what you can lose in the next roll.
const cost=(s,id)=>{const pay=k=>Math.max(0,-(+card(s,k)?.gold||0)),c=card(s,id);return Math.max(pay(id),...(['dice','light'].includes(c?.type)?c.b.map(b=>b.to?pay(b.to):0):[0]));};
// The end of something. What comes next depends on where you are.
function after(s,x={}){
 if(s.try)return [['again','Play it again']];
 if(x.pause)return x.pause;
 if(s.mode==='trip')return s.trip.lost?[['home','Go to the village']]:card(s,s.t.at)?.rate==='first'?[['walk','Keep walking'],['home','Return to the village']]:[['walk','Keep walking']]; // you can only go home between two areas
 return s.mode==='quest'?[['done','Go to the village']]:[['home','Back to the village']];
}
const over=(s,x)=>s.try?restart(s):s.mode==='trip'&&!s.trip.lost?walk(s):s.mode==='trip'?comeHome(s):s.mode==='quest'?finishQuest(s):village(s);
function finishQuest(s){restock(s);s.ate=false;s.sold=0;s.done=Math.max(s.done,STORY.indexOf(s.q)+1);s.player.hp=s.player.maxHp;s.purse={};return village(s);}
function light(c,n){return {speed:.95+.12*n,words:['fail','good','perfect','good','fail'],go:(c.label||'Now').split(' ').length>1?'Now!':(c.label||'Now')+'!'};}
// Some buttons are only there when they make sense.
const SHOW={'x-witch-healed':s=>s.player.hp<s.player.maxHp,'x-village-shop':s=>owns(s,'Glowing mushroom'),'x-village-ask':s=>s.done>=3,'x-forest-drop':s=>s.player.gold>0,'x-all-war2y':s=>s.player.items.minor>0,'x-tavern-beard':s=>s.done>1&&s.done<6,'x-tavern-bar':s=>!s.t.busy,'x-village-mandrake':s=>owns(s,'Mandrake'),'x-village-healbye':s=>s.t.at!=='x-village-well'||owns(s,'Mandrake')};
// The bartender: four questions on each visit, and you always see two. What you have not asked yet comes first, and some things you only know about after the third quest.
const TOPIC=/^x-tavern-her\d+$/,LATER=/r([5-9]|1[01])$/;
function topics(s,l){const n=b=>s.asked?.[b.to]||0,k=l.filter(([,b])=>(s.try||s.done>=3||!LATER.test(b.to))&&!s.t.asked?.includes(b.to));return k.sort((a,b)=>n(a[1])-n(b[1])).slice(0,2);}
const shown=(s,c)=>{const l=c.b.map((b,i)=>['b'+i,b]).filter(([,b])=>b.t&&(s.try||!SHOW[b.to]||SHOW[b.to](s)));const q=l.filter(([,b])=>TOPIC.test(b.to));return q.length>2?[...topics(s,q),...l.filter(([,b])=>!TOPIC.test(b.to))]:l;};
const buttons=(s,c)=>shown(s,c).map(([id,b])=>[id,
 b.to==='x-village-better'?`${b.t} · ${SMITH[s.player.gear.weapon||0]} gold`:b.to==='x-village-healed'&&s.player.gold>=HEAL?`${b.t} · ${HEAL} gold`:['x-mountains-advice','x-tavern-beer','x-tavern-food'].includes(b.to)?`${b.t} · ${-card(s,b.to).gold} gold`:b.t]);
function reach(s,id){ // somebody who has never been here
 const k=s.order[id]||0;s.order[id]=k+1;return k;}
function branch(s,c,id,at){
 const Q=RULES[c.q],n=s.mode==='quest'?Q?.split?.(s,s.t,at):null;if(n!=null)return n;const l=c.b.length;
 if(id==='x-all-imps'&&s.player.gold<1)return 1+R(l-1);
 if(at==='seen'&&c.q==='x-witch')return card(s,'q3-woods')&&unseen(s,card(s,'q3-woods')).length?0:1;
 if(c.how==='bar'){reach(s,id);if(s.t.owner)s.t.busy=true;return s.t.owner?1:0;}
 if(c.how==='been')return s.castle?0:1;if(c.how==='thing')return owns(s,c.thing||'')?0:1;if(c.how==='first')return R(10)<7?0:1+R(l-1);if(c.how==='random')return R(l);{const k=reach(s,id);return c.stay?Math.min(k,l-1):k%l;}
}
// Where you fall. A rope holds you once.
const FALLS=['x-forest-stairsl','m-things-h-nestl','x-forest-slip'];
function go(s,to,x={},deep=0){
 // It is the same forest as in the third quest, but now she already knows you.
 if(to==='q3-house'&&s.mode==='trip'&&card(s,'x-witch-arrive'))to='x-witch-arrive';
 const t=s.t;let c=card(s,to);if(!c||deep>30)return over(s,x);
 if(to==='x-village-warn'&&s.mode==='visit')return trip(s);
 // She only has to go when you have asked her enough.
 if(to==='x-tavern-gone'&&!s.try){if((t.asked?.length||0)<4)return go(s,'x-tavern-her',{only:'“What else do you want to know?” she asks.'});t.busy=true;}
 // Nobody goes down there without a light. Every trip burns one torch.
 if(to==='x-forest-down'&&s.mode==='trip'&&!s.try&&card(s,'x-forest-dark')&&!use(s,'Torch'))return go(s,'x-forest-dark',x);
 const Q=s.mode==='quest'?RULES[c.q]:null,was=t.at&&card(s,t.at);
 if(Q?.next){const n=Q.next(s,t,was?local(was,t.at):'',local(c,to)),id=c.q+'-'+n;if(n!==local(c,to)&&card(s,id)){to=id;c=card(s,to);}}
 const at=local(c,to),again=t.at===to&&!x.fresh;t.at=to;
 // Some things only happen once.
 const old=!again&&c.again&&!s.try&&(to==='x-battlefield-map1'?s.told.map||s.done>5||owns(s,'Map of the orcs'):to==='x-forest-web1'?owns(s,'Spider silk'):reach(s,to)>0);if(old)c={...c,item:''};
 // Some places say something else each time that you come in.
 const own=c.lines?.length&&c.game!=='Shop'?c.lines[(t.line??={})[to]??=reach(s,to)%c.lines.length]:old?c.again:c.text||'';
 let text=PAUSE.has(to)?c.text:flow(own);const held=!again&&FALLS.includes(to)&&!s.try&&(owns(s,'Spider silk')?'silk':use(s,'Rope')&&'rope');if(held){c={...c,hp:0};text=held==='silk'?'You fall, but your rope of spider silk holds you.':'You fall, but your rope holds you.'+SEP+'Then it breaks.';}
 let got=[];
 if(!again){
  t.round=0;t.g=null;const goal=c.goal??GOALS[to];if(goal!=null)t.goal=goal;
  if(+c.gold&&c.type!=='end')gold(s,+c.gold);
  if(c.item){thing(s,c.item);if(s.trip&&s.mode==='trip'&&!s.told.find&&c.item[0]!=='-'&&!GOODS[c.item])s.trip.first=c.item;}
  // Mara needs the weapons of the orcs. If some of them ran away, you get fewer.
  if(c.loot){const n=Math.min(c.loot,x.killed??c.loot);got=Array.from({length:n},()=>c.loot>5?'Axe':pick(ARMS));for(const a of got)thing(s,a);if(n<c.loot)text=n?`You take ${arms(got)} for Mara.`:c.loot>1?'The orcs are gone.':'The orc is gone.';}
  if(to==='x-mountains-busy')s.castle=true;if(TOPIC.test(to)){(s.asked??={})[to]=(s.asked[to]||0)+1;(t.asked??=[]).push(to);}if(+c.hp&&!(to==='x-tavern-plate'&&s.ate))health(s,+c.hp);if(to==='x-tavern-plate')s.ate=true;
  if(to==='x-village-better'){gold(s,-SMITH[s.player.gear.weapon||0]);s.player.gear.weapon=(s.player.gear.weapon||0)+1;}
  if(to==='x-village-healed')gold(s,-HEAL);
  // She buys all of your mandrakes at once.
  if(to==='x-village-mandrake'&&!s.try){const n=s.things.Mandrake||0;delete s.things.Mandrake;gold(s,n);if(n>1)text=`“These will save somebody,” says the healer.${SEP}She gives you ${num(n).toLowerCase()} gold for the mandrakes.`;}
  if(c.all){gold(s,-s.player.gold);if(s.trip)s.trip.gold=0;}if(+c.potion){if(c.potion>0&&room(s.player,'minor')<1){text=c.full||text+SEP+'But your bag is already full.';if(to==='q6-gift')s.player.hp=Math.min(s.player.maxHp,s.player.hp+8);}else s.player.items.minor=Math.max(0,(s.player.items.minor||0)+ +c.potion);}if(+c.xp&&c.type!=='end')gainXp(s.player,+c.xp);
  if(to==='x-all-imp'&&s.trip){t.stolen=Math.min(s.player.gold,Math.max(1,Math.round(s.trip.gold*.4)));gold(s,-t.stolen);}
  if(to==='x-all-upside'&&t.stolen)gold(s,t.stolen);
  if(to==='x-battlefield-drink'&&s.trip)s.trip.calm=true;
  if(to==='x-all-hill'&&s.trip)s.trip.soon='x-all-ambush';
  Q?.enter?.(s,t,at);
 }
 // One of Reesh's quotes, and nothing else on the page.
 if(to==='x-mountains-advice'){if(!again){let left=QUOTES.map((_,i)=>i).filter(i=>!(s.heard||[]).includes(i));if(!left.length){s.heard=[];left=QUOTES.map((_,i)=>i).filter(i=>i!==t.quote);}t.quote=pick(left);(s.heard??=[]).push(t.quote);}text=`“${QUOTES[t.quote]}”`;}
 text=(Q?.text?.(s,t,at,text)??text);
 const F=v=>Q?.fill?Q.fill(t,v):v,say=v=>F(v).replaceAll('[name]',s.identity.name).replace('[thing]',x.thing||'it').replace('[weapons]',x.fill?.weapons||arms(got.length?got:['Axe','Club'])).replace('[weapon]',(got[0]||'Axe').toLowerCase()).replace('[gold]',x.fill?.gold||'one'),where={place:x.here||Q?.place?.(t,at,c.place)||c.place||x.place,time:s.mode==='quest'?t.time:s.time,beats:x.beats,lastRoll:x.lastRoll};
 const front=x.say?x.say+(x.flow?' ':SEP):'';text=x.only||say(front+text);if(x.add)text+=SEP+x.add;
 const opts=(l,y={})=>screen(s,y.text||text,choice(l,y.x),where);
 switch(c.type){
  case 'split':{const n=branch(s,c,to,at);t.at=to;return go(s,c.b[n]?.to||c.b.at(-1)?.to,x,deep+1);}
  case 'name':return go(s,c.b[0]?.to,x,deep+1);
  case 'dice':return screen(s,text,{type:'roll',label:c.label||'Roll the dice'},{...where,...ROLL});
  case 'light':{const r=c.rounds||[];return screen(s,t.round?say(flow(r[t.round-1])):text,{type:'roll',label:c.label,skill:light(c,t.round||0)},{...where,...ROLL});}
  case 'fight':case 'boss':return opts([['fight',c.label||'Fight']]);
  case 'path':return path(s,c,where,x,front);
  case 'follow':return follow(s,c,where,x);
  case 'wrong':return opts(Object.keys(WHERE).filter(k=>!t.puzzle.tried.includes(k)).map(k=>['p-'+k,WHERE[k].b]));
  case 'game':return game(s,c,text,where,x);
  case 'more':{
   if(t.list!==to||x.fresh){t.list=to;t.n=0;t.items=(Q?.order?.(c.items.map((_,i)=>i))||c.items.map((_,i)=>i));}
   const it=c.items[t.items[t.n]];if(!it)return go(s,c.b[0]?.to,x,deep+1);
   const k=Math.min(2,color(t.n-1+(t.skip||0))+(c.items.length<5&&t.n>1?1:0)),warn=c.danger?.[k]||'';
   // The first one is always safe, and it says why all of this is dangerous.
   return t.n?opts([['one',it[1]],['stop',c.leave||'Stop']],{text:front+say(flow(it[0]))+'\n'+warn,x:{stake:{warn,heat:HEAT[k]}}}):opts([['one',it[1]]],{text:front+(c.text?say(flow(c.text))+'\n':'')+say(flow(it[0]))});}
  case 'end':return win(s,c,text,where);
 }
 if(to==='x-village-sell'&&!s.try){const l=wanted(s),more=buttons(s,c);if((s.sold||0)>=2)return go(s,'x-village-sellno');if(!l.length&&more.length<2)return go(s,'x-village-sellnone');return opts([...l.slice(0,5).map(([k,g])=>['sell:'+k,`${k} · ${g} gold`]),...more]);}
 const l=buttons(s,c).map(([k,b])=>[k,F(b)]);
 if(x.pause||!l.length){const a=after(s,x);if(s.mode==='trip'&&!again&&!x.pause)gainXp(s.player,5);return screen(s,text,choice(a,{calm:s.mode!=='quest'&&!s.try}),where);}
 if(l.length>1)t.from=to;return opts(l,/^x-tavern-(in|after)$/.test(to)?{x:{village:true,room:'tavern'}}:c.heat!=null?{x:{heat:+c.heat}}:{});
}
// The last words of a quest have their own screen, and then you see what you have done.
const win=(s,c,text,where)=>screen(s,text,choice([['finish',c.b[0]?.t||'Next']]),where);
function completed(s,c){
 const p=s.player,Q=RULES[c.q],n=STORY.indexOf(c.q)+1,first=!s.try&&s.done<n,g=(+c.gold||0)+(Q?.bonus?.(s.t)||0),old=p.stage,title=name(c.q);const tired=p.hp<p.maxHp;gold(s,g);gainXp(p,+c.xp||0);p.hp=p.maxHp;
 if(!s.try&&s.t.saw)s.wonders=[...new Set([...(s.wonders||[]),...s.t.saw])];
 if(first)s.deeds=[...(s.deeds||[]),{title,goal:Q?.goal||''}].slice(-40);
 return screen(s,'',{type:'end',status:'completed',village:true,quiet:false,outcome:'Quest completed',canReturn:true,returnLabel:s.try?'Play it again':'Go to the village',next:true},{time:s.t.time||s.time,victory:{title,did:Q?.did||'',goal:Q?.goal||'',gold:g,xp:+c.xp||0,level:p.stage>old?p.stage:undefined,rest:tired||undefined},pending:{type:'card',opts:['return']}});
}
// ---- Remember the way, and running away
const WAY={left:'Go left',straight:'Go straight',right:'Go right'},ORDER=['left','straight','right'],BACK={left:'right',right:'left',straight:'straight'};
const sorted=l=>choice(ORDER.filter(k=>l.includes(k)).map(k=>[k,WAY[k]]));
const SAME='You are back where the path splits.';
function path(s,c,w,x,front){
 const t=s.t,n=Math.max(1,Math.min(9,+c.n||3)),runs=s.mode==='quest';
 if(c.mode==='run'){if(!t.run_){t.run_=1;return screen(s,front+flow(c.text),sorted(['left','right']),w);}const said=(c.lines||['It is still behind you.','You can hear it breathe.','A tree falls down behind you.']).filter(v=>v!==t.said);t.said=pick(said.length?said:[t.said]);return screen(s,front+t.said,sorted(['left','right']),w);}
 if(c.mode!=='back'){
  if(!t.forks||t.way!==t.at){const d=mix(c.dead?.length?c.dead:['It’s a dead end.']);t.way=t.at;t.fork=0;t.run=false;t.forks=Array.from({length:n},(_,i)=>{const l=i?['left','right']:['left','straight'];return {l,right:pick(l),dead:d[i%d.length]};});x={...x,first:true};}
  const f=t.forks[t.fork],a=sorted(f.l),r=c.rooms?.[t.fork-1];if(t.fork)a.options.push({id:'turn',label:'Turn back'});else if(c.rooms?.length)a.options.push({id:'door',label:'Go back to the door'});
  return screen(s,front+(x.first?flow(c.text):x.same?SAME:x.turned?c.rooms?.length?(r?'You go back. '+flow(r):'You are back at the door.'):'You go back to where the path split before.':r?flow(r):t.fork%2?'The path splits again.':'You walk on, and the path splits again.'),a,w);}
 if(!t.forks){const d=['It’s a dead end.'];t.forks=Array.from({length:n},(_,i)=>{const l=i?['left','right']:['left','straight'];return {l,right:pick(l),dead:d[0]};});}
 if(!t.run){t.run=true;t.fork=t.forks.length-1;x={...x,first:true};}
 const l=BACK[t.forks[t.fork].right]==='straight'?['straight','right']:['left','right'],q='Which way did you come?';
 return screen(s,front+(x.first?flow(c.text)+(flow(c.text).includes(q)?'':' '+q):(x.same?SAME:t.fork===0?'The path splits.':t.fork%2?'The path splits again.':runs?'You run on, and the path splits again.':'You walk on, and the path splits again.')+' '+q),sorted(l),w);
}
function step(s,c,id,r){
 const t=s.t,f=t.forks?.[t.fork],there=c.mode!=='back';
 if(c.mode==='run'){
  if(t.dead){t.dead=false;return go(s,c.b[1]?.to);}
  if(r(1000)<=(+c.risk||85)){t.dead=true;return screen(s,pick(c.dead?.length?c.dead:['It’s a dead end.']),choice([['back','Turn around']]));}
  if(++t.run_>Math.max(1,+c.n||4))return go(s,c.b[0]?.to);return go(s,t.at);}
 // The first dead end on the way back: whoever is following you is standing there. After that, he is gone.
 if(t.dead){t.dead=false;if(there||t.orc||!c.b[1]?.to)return go(s,t.at,{same:true});t.orc=true;return go(s,c.b[1].to);}
 // You can always leave a dungeon the way you came in.
 if(id==='door')return go(s,card(s,c.q+'-sky')?c.q+'-sky':'');
 if(id==='turn'){t.fork--;return go(s,t.at,{turned:true});}
 if(id!==(there?f.right:BACK[f.right])){t.dead=true;return screen(s,f.dead,choice([['back','Turn back']]));}
 if(there)t.fork++;else t.fork--;
 return (there?t.fork<t.forks.length:t.fork>=0)?go(s,t.at):go(s,c.b[0]?.to);
}
// ---- Follow your senses. There is no wrong way. The first one is where you want to go, and the others are only there because they are beautiful.
const seenThere=s=>s.mode==='trip'?s.wonders||=[]:s.t.saw||=[];
function unseen(s,c){const night=s.mode==='trip'&&['Evening','Night'].includes(s.time);return c.b.map((_,i)=>i).slice(1).filter(i=>c.b[i].to&&!seenThere(s).includes(c.b[i].to)&&!(night&&/middle of the day/.test(card(s,c.b[i].to)?.text||'')));}
function follow(s,c,w,x){
 const t=s.t;
 if(!t.near)t.near=mix([0,...mix(unseen(s,c)).slice(0,2)]);
 // Outside of the quest, you can always go straight to the witch, and you can always leave.
 const out=s.mode==='trip'&&card(s,'x-witch-out'),text=(x.say?x.say+SEP:'')+flow((out?t.been?c.tripagain:c.trip:t.been&&c.again)||c.text||'');
 return screen(s,text.replaceAll('[name]',s.identity.name),choice([...(out?[...t.near].sort((a,b)=>a-b):t.near).map(i=>['f'+i,out&&!i?'Go to the witch':c.b[i].t]),...(out?[['leave','Leave the forest']]:[])]),w);
}
// ---- Small games
const TITLE=n=>cap(num(n));
function game(s,c,text,w,x){
 const t=s.t,p=s.player,say=(l,y)=>screen(s,y||text,choice(l),w);
 if(c.game==='Shop'){const x0=x,{say,...it}=shop(s,c.lines?.length?c.lines:[c.text]),l=buttons(s,c);return screen(s,x0.paid?'“Always a pleasure, my friend!”':say,{type:'shop',...it,options:l.map(([id,label])=>({id,label}))},{...w,pending:{type:'card',opts:l.map(([id])=>id),shop:true}});}
 // These two are played on the page itself. It only tells us if it went well.
 if(c.game==='Fishing')return screen(s,text,{type:'fish',label:'Wait for a fish'},{...w,...ROLL});
 if(c.game==='Balancing')return screen(s,text,{type:'balance',label:c.label||'Walk',...(c.gusts?{start:c.start,gusts:c.gusts,steps:c.steps}:{})},{...w,...ROLL});
 // Tap as fast as you can. The button fills up, and it empties when you stop.
 if(c.game==='Button mash')return screen(s,text,{type:'mash',label:c.label||'Push!',secs:+c.secs||11,...(c.up?{up:true}:{})},{...w,...ROLL});
 if(/^Buy/.test(c.game)){
  const k=/wizard/.test(c.game)?'greater':'minor',one=+c.price||PRICE[k],free=room(p,k),n=Math.min(free,Math.floor(p.gold/one)),l=[];for(let i=1;i<=n;i++)l.push(['buy'+i,`${TITLE(i)} · ${i*one} gold`]);
  return say([...l,['buy0',n?'I do not need any':'Leave']],n?text:text+SEP+(free?`One costs ${one} gold, and you do not have that.`:'But your bag is already full.'));}
 if(GAMES.includes(c.game)){
  if(t.g)return say(t.g.opts,t.g.text);
  const left=PURSE-(s.purse[t.at]||0),b=bets(s,left);if(left<1)return say([['stop','Stand up']],'“I have no gold left,” you hear.'.replace('you hear',c.q.includes('tavern')&&/woman/.test(t.at)?'she says':'he says'));
  if(!b.length)return say([['stop','Stand up']],'You do not have enough gold to play.');
  return s.told[c.game]?say([...b.map(n=>['bet'+n,`Play for ${n} gold`]),['how','How does it work?'],['stop','Not today']]):say([['rules','Continue']],rule(c.game));}
 return say(RPS.map(([id,l])=>[id,l]));
}
function played(s,c,id,r){
 const t=s.t,p=s.player;
 if(id.startsWith('buy')){const k=/wizard/.test(c.game)?'greater':'minor',n=+id.slice(3);gold(s,-n*(+c.price||PRICE[k]));p.items[k]=(p.items[k]||0)+n;return go(s,(n?c.b[0]:c.b[1]||c.b[0])?.to);}
 if(GAMES.includes(c.game)){
  if(id==='rules'||id==='how'){s.told[c.game]=id==='rules';return go(s,t.at);}
  if(id==='stop'&&!t.g)return go(s,t.from&&card(s,t.from)&&t.from!==t.at?t.from:c.b[1]?.to,{fresh:true});
  if(id.startsWith('bet')){const bet=+id.slice(3),at=t.at,left=PURSE-(s.purse[at]||0),{g,text,opts}=deal(c.game,{bet,left,who:/-big/.test(at)?'big':''},r);t.g={...g,text,opts};return go(s,at);}
  const o=playGame(t.g,id,r);if(o.won===undefined){t.g.text=o.text;t.g.opts=o.opts;return go(s,t.at);}
  const n=o.won?o.gold??t.g.bet:t.g.bet;s.purse[t.at]=(s.purse[t.at]||0)+(o.won?n:-n);gold(s,o.won?n:-n);t.g=null;return go(s,c.b[o.won?0:1]?.to,{say:o.text});}
 const her=RPS[r(3)-1];if(her[0]===id)return go(s,t.at,{only:`You: ${id}. She: ${id}.\nNobody wins!`});
 return go(s,c.b[BEATS[id]===her[0]?0:1]?.to,{say:`You: ${id}. She: ${her[0]}.${s.mode==='quest'?'':BEATS[id]===her[0]?' You win!':' You lose!'}`});
}
// ---- Fights
const FOE={Imp:['imp'],Warrior:['spar'],'Small spiders':['spider'],Orc:['orc'],Troll:['orc','the troll'],Wolf:['orc','the wolf'],Spider:['spider'],Skeleton:['undead'],Griffin:['griffin']};
function fight(s,c){
 const quest=s.mode==='quest',p=s.player;const was=p.hp;if(c.practice)p.hp=p.maxHp;
 if(c.type==='boss'){
  if(/dragon/i.test(c.foe||''))s.fight=dragonFight(s);
  else{s.fight=makeBoss(s,c.practice?'smith':/werewolf/i.test(c.foe||'')?'werewolf':/orc/i.test(c.foe||'')?'captain':'monster');s.fight.foe.name=(c.foe||'it').replace(/^The /,'the ').replace(/^It$/,'it');if(c.nowin){s.fight.foe.hp=s.fight.foe.max=s.fight.foe.max*4;s.fight.half=true;}
   if(+c.strength)s.fight.foe.hp=s.fight.foe.max=+c.strength;}} // it does not grow with you: one day, somebody can beat it
 else{const [kind,own]=FOE[c.foe]||FOE.Orc;const orc=kind==='orc'&&!own,kinds=c.kinds||(orc?mix(ORCS):undefined);s.fight=makeFight(s,null,{kind,n:Math.max(1,Math.min(6,+c.n||1)),kinds,practice:!!c.practice,sub:own==='the troll'?'troll':kinds?undefined:own||kind==='undead'||kind==='spar'?null:undefined,name:own});if(c.endless)s.fight.endless=true;if(c.strong){s.fight.strong=+c.strong;s.fight.foe.hp=s.fight.foe.max=Math.round(s.fight.foe.max*s.fight.strong);}}
 s.fight.was=was;s.fight.gold=p.gold;
 if(s.trip)s.trip.fought=true;return fightScreen(s,(LOOK[s.fight.foe.sub]?LOOK[s.fight.foe.sub].replace(/^He/,cap(s.fight.foe.name)):'What do you do?'));
}
function fightOn(s,c,input,r){
 const id=String(input.id||'').match(/^m:([a-z]+)/)?.[1],p=s.player,f=s.fight;if(!id)throw Error('Choose an available action.');
 const {beats,over:end}=round(s,null,null,id,r,input.hit);let done=end;
 // Some fights cannot be won. He is simply too strong.
 if(c.nowin&&!end&&f.boss!=='dragon'&&id!=='potion'&&(f.rounds=(f.rounds||0)+1)>=5&&p.hp>0){p.hp=0;const foe=beats.at(-1).foe;beats.push({text:'He picks you up with one hand, and he throws you against the wall.',turn:'His turn',hp:0,foe,shake:true},{text:'You are down!',turn:'',hp:0,foe});done='lost';}
 if(!done)return fightScreen(s,beats.at(-1).text,{beats});
 const won=done==='won'&&!c.nowin,n=f.dead||(f.kind==='orc'?1:0),killed=Math.max(0,(f.dead||0)-(f.paid||0));s.fight=null;if(s.trip)s.trip.gold=Math.max(0,s.trip.gold+p.gold-f.gold);
 if(c.practice){p.hp=f.was;if(won)gainXp(p,5*(f.dead||1));}else if(s.mode==='quest'){if(!won)atLeast(s,.4);}else if(won)gainXp(p,12*n);else if(c.keep)p.hp=Math.max(1,Math.ceil(p.maxHp*.3)); // somebody has saved you, and your bag too
 else{lose(s);p.hp=p.maxHp;}
 const to=c.b[won?0:1]?.to;if(!to)return s.mode==='trip'&&!won?card(s,'x-village-wake')?go(s,'x-village-wake',{beats,place:'The healing house'}):screen(s,'You wake up in the healing house.'+SEP+'Your bag is empty.',choice(after(s)),{place:'The healing house',beats}):over(s,{beats});
 if(won&&s.trip&&f.kind==='orc'&&f.kinds?.includes('horn')&&killed&&!owns(s,'Orc horn')&&card(s,'x-all-horn')&&R(2))s.trip.horn=true;
 return go(s,to,{beats,...(won&&f.kind==='orc'?{killed}:{}),...(!won&&s.trip&&!c.keep?{place:'The healing house'}:{}),...(card(s,to)?.type==='path'?{same:true}:{})});
}
// ---- One turn
export function turn(s,input={},random=rollDie){
 if(s.engine!==ENGINE)return begin({mode:'custom',name:s.identity?.name,className:s.identity?.className});
 // Gold is worth more than it was. An older game gets the same amount in new coins.
 if(!s.lean){s.lean=true;s.player.gold=Math.round(s.player.gold/5);if(s.trip)s.trip.gold=Math.round((s.trip.gold||0)/5);if(s.fight)s.fight.gold=s.player.gold;for(const x of s.shop?.shelf||[])delete x.sale;}
 if(input.id==='page'){if(!s.held)throw Error('Choose an available action.');return turnPage(s);}
 if(input.hit)s.lit=true;const t=s.t||={},p=s.player,id=String(input.id||''),no=()=>{throw Error('Choose an available action.');};
 if(input.useItem){
  const k=input.useItem;if(s.last&&FOOD[k]&&use(s,k)){p.hp=Math.min(p.maxHp,p.hp+FOOD[k]);const l=s.last;return screen(s,l.text,l.action,{place:l.place,time:l.time});}
  if(!s.last||!(p.items[k]>0)||!['minor','greater'].includes(k))no();
  p.items[k]--;p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+8);const l=s.last;return screen(s,l.text,l.action,{place:l.place,time:l.time});}
 if(s.pending?.type==='fight'&&s.fight&&input.id==='flee'){if(!canFlee(s)||!use(s,'Smoke bomb'))no();s.fight=null;return go(s,card(s,'x-all-smoke')?'x-all-smoke':'');}
 if(s.pending?.type==='fight'&&s.fight&&input.id==='horn'){if(!canBlow(s)||!use(s,'Orc horn'))no();input={...input,id:'m:horn'};}else if(input.id==='m:horn')no();
 if(s.pending?.type==='fight'&&s.fight)return fightOn(s,card(s,t.at),input,random);
 const c=card(s,t.at);
 if(s.pending?.roll){
  if(!c)return over(s);
  if(c.type==='light'||c.type==='game'){
   if(!['fail','good','perfect'].includes(input.hit))no();const ok=input.hit!=='fail';
   if(ok&&c.type==='light'&&(t.round||0)<(c.rounds||[]).length){t.round=(t.round||0)+1;return go(s,t.at);}
   return go(s,c.b[ok?0:1]?.to||c.b[0]?.to);}
  const die=random(20),ok=die>=(ODDS[c.odds||'normal']??9);
  // It goes wrong, but you have a lucky coin. Then you can roll again, once.
  if(!ok&&!t.coin&&!s.try&&s.things['Lucky coin']>0){t.coin=t.at;return screen(s,'This is going wrong.'+SEP+'But you still have your lucky coin.',choice([['coin','Use the coin, and roll again'],['nocoin','Keep the coin']]),{lastRoll:{roll:die}});}
  t.coin=null;return go(s,c.b[ok?0:1]?.to||c.b[0]?.to,{lastRoll:{roll:die}});}
 if(s.pending?.shop&&id==='pay'){pay(s,input.basket);return go(s,t.at,{paid:true});}
 if(!s.pending?.opts?.includes(id))no();
 if(id==='coin'){use(s,'Lucky coin');return go(s,t.at);}
 if(id==='nocoin'){t.coin=null;return go(s,c.b[1]?.to||c.b[0]?.to);}
 if(id==='again')return restart(s);
 if(id==='walk')return walk(s);
 if(id.startsWith('sell:')){const k=id.slice(5);if(!SELL[k]||!use(s,k))no();gold(s,SELL[k]);s.sold=(s.sold||0)+1;return go(s,'x-village-sold',{fill:{gold:num(SELL[k]).toLowerCase()}});}
 if(id==='on'){again(s);return walk(s);}
 if(id==='finish')return c?completed(s,c):over(s);
 if(id==='home')return s.mode==='trip'?comeHome(s):s.pages?.length?page(s):village(s);
 if(id==='done')return finishQuest(s);
 if(id==='return')return s.try?restart(s):finishQuest(s);
 if(id==='story')return brief(s,s.done+1);
 if(id==='begin')return quest(s,s.done+1);
 if(id==='explore')return out(s);
 if(id.startsWith('to:'))return visit(s,id.slice(3));
 if(id==='poor')return go(s,t.from,{fresh:false});
 if(!c)return over(s);
 if(id==='fight')return fight(s,c);
 if(c.type==='path')return step(s,c,id,random);
 if(c.type==='follow'){if(id==='leave')return go(s,'x-witch-out');const i=+id.slice(1);if(i)seenThere(s).push(c.b[i].to);t.near=null;t.been=true;return go(s,c.b[i]?.to);}
 if(c.type==='wrong'){t.puzzle.pick=id.slice(2);return go(s,c.b[t.puzzle.tried.length?1:0]?.to);}
 if(c.type==='game'&&c.game!=='Shop')return played(s,c,id,random);
 if(c.type==='more'){
  if(id==='stop')return go(s,c.b[0]?.to);
  if(t.n&&random(20)<=risk(s,c))return go(s,c.b[1]?.to);
  const g=c.gets?.[t.items[t.n]];if(typeof g==='string')thing(s,g);else if(g)gold(s,g);
  if(+c.each)gold(s,+c.each);if(c.eachItem)thing(s,c.eachItem);RULES[s.mode==='quest'?c.q:'']?.took?.(t,c,t.n);t.n++;return t.n<c.items.length?go(s,t.at):go(s,c.b[2]?.to||c.b[0]?.to);}
 let to=c.b[+id.slice(1)]?.to;
 if(!to&&s.mode==='quest'&&!s.try&&RULES[c.q]?.wait?.at===local(c,t.at)){s.waiting=c.q;return village(s);}
 if(!to)return over(s);
 if(to==='x-village-healed'&&p.gold<HEAL)to='x-village-healfree';
 const need=to==='x-village-better'?SMITH[p.gear.weapon||0]:cost(s,to);
 if(need>p.gold)return screen(s,`You need ${need} gold for that.`,choice(t.from===t.at?[['poor','Go back']]:after(s)));
 return go(s,to,{fresh:to===t.at});
}
export const sealed=r=>({...r.scene,token:seal(r.state)});
// The first two screens are on the page itself, because there is no character yet.
export function opening(){let at=QUESTS[STORY[0]]?.start;const out=[];for(let i=0;i<6&&at;i++){const c=CARDS[at];if(!c)break;c.text.split(SEP).forEach((v,j,l)=>out.push({text:v,button:j<l.length-1?'Continue':c.b[0]?.t||'Next',name:c.type==='name'&&j===l.length-1}));if(c.type==='name')break;at=c.b[0]?.to;}return out;}

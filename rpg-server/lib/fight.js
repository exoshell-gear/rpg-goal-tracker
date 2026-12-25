// Combat, like a Pokemon battle. You use an attack, then the enemy uses one. The dice roll in the background.
// Every line follows the same pattern: who uses what, and what it does. Low rolls miss, high rolls hurt more.
import {kill,battle,num} from './sim.js';
import {lay} from './dead.js';
import {dragonRound} from './dragon.js';
const cap=t=>t[0].toUpperCase()+t.slice(1),pick=(l,r)=>l[r(l.length)-1];
const missAt=d=>({4:0,6:1,8:1,10:2,12:4})[d]||0;
const H=(id,label,die)=>({id,label,die}),G=(id,label)=>({id,label,die:8,guard:true});
export const MOVES={
 Warrior:[H('strike','Heavy strike',10),H('bash','Shield bash',6),G('shield','Block')],
 Rogue:[H('deep','Deep cut',12),H('stab','Quick stab',6),G('vanish','Vanish')],
 Ranger:[H('shoot','Arrow',10),H('knife','Knife',6),G('back','Dodge')],
 Mage:[H('fire','Fire',12),H('ice','Ice',6),G('ward','Magic shield')],
 Artificer:[H('bomb','Bomb',12),H('wrench','Wrench',6),G('wall','Metal wall')],
 Merchant:[H('bag','Coin bag',10),H('cane','Walking stick',6),{id:'bribe',label:'Offer 10 gold',die:20,bribe:true,cost:10},G('duck','Duck')]
};
const FOES={
 orc:{names:['the big orc','the one-eared orc','the small orc','the red-nosed orc','the old orc'],attacks:[[8,'Club'],[6,'Rock throw'],[4,'Bite'],[6,'Headbutt']]},
 undead:{names:['the tall dead man','the dead warrior','the dead farmer','the dead orc'],attacks:[[4,'Scratch'],[6,'Grab'],[8,'Broken sword']]},
 spider:{names:['the first spider','the second spider','the third spider','the fourth spider','the fifth spider','the sixth spider','the seventh spider','the eighth spider']},
 griffin:{names:['the griffin']},
 spar:{names:['the tall warrior','the bearded warrior','the young warrior'],attacks:[[6,'Wooden sword'],[4,'Kick'],[8,'Charge'],[6,'Push']]}
};
// Every kind of enemy fights in its own way, and the same three buttons are enough for all of them.
// Orcs are wild: they miss a lot, but it hurts. Undead are slow and weak, but they grab you through your block and never stop.
// Spiders are gone after one hit, but there are many, and big slow attacks miss them. Griffins fly up, and then they dive.
const MISS={orc:.4,undead:.15},FORCE={orc:1.45,undead:.9},FAR=['shoot','fire','ice','bomb'],BIG={undead:1,griffin:1.4};
const beast=k=>k==='spider'||k==='griffin';
// Enemies grow with you. One alone is about as tough as you are. In a group, each of them is a bit weaker.
// A boss. Same screen, same buttons. But his bar goes down slowly, there is no way out, and halfway through he gets serious.
const BOSSES={
 smith:{name:'the old blacksmith',kind:'spar',practice:true,intro:()=>'The old blacksmith puts down his hammer. Everybody in the yard stops to watch.',attacks:['Wooden sword','Kick','Shoulder','Hammer fist'],half:'He takes off his apron. “Now we can start,” he says.'},
 captain:{name:'the captain of the orcs',kind:'orc',intro:s=>s.captain?.lost?'The captain of the orcs walks out alone. He looks at you for a while. “You,” he says.':'The captain of the orcs walks out alone. The other orcs take a few steps back.',attacks:['Big axe','Headbutt','Kick','Iron fist'],half:'He throws away his shield and picks up a second axe.'}
};
export function makeBoss(s,key='smith',next){const B=BOSSES[key];const p=s.player,L=p.level,cls=p.className||s.identity.className,best=(MOVES[cls]||MOVES.Warrior)[0].die,hit=(best+1)/2+Math.floor(L/3)+(p.gear.weapon?1:0),max=Math.round(hit*BOSS_HITS);
 return {v:3,n:1,kind:B.kind,boss:key,practice:!!B.practice,next,L,side:0,friends:[],dead:0,i:0,left:0,tough:0,foe:{name:B.name,hp:max,max},intro:B.intro(s)};}
export const BOSS_HITS=11,BD=.01,BH=1.3;
// Whoever is losing fights harder. That is why nobody knows who will win until the end.
const behind=(mine,his)=>1+Math.max(0,Math.min(.7,(his-mine)*1.3));
const newFoe=(kind,i,L,n,t=0)=>{const hp=kind==='spider'?Math.round((6+L*1.05)*Math.min(1,6/n)**2):Math.round((9+L*1.9)*(BIG[kind]||1)*(n>=3?.62:n===2?.78:1)*(1+t*.08))+(i===0&&kind==='orc'?2:0)+(kind==='griffin'?4:0);return {name:kind==='spider'&&n===1?'the giant spider':FOES[kind].names[i%FOES[kind].names.length],hp,max:hp};};
export function makeFight(s,w,{kind,n,friends=[],next,practice,tough=0,share:own}){
 const L=s.player.level,share=friends.length?own||Math.min(n-1,friends.length>1?2:Math.floor(n/2)):0,f={v:3,tough,n:n-share,kind,next,practice,L,side:share,friends,dead:0,i:0,left:n-share-1,foe:newFoe(kind,0,L,n-share,tough)};
 f.intro=(share?`${cap(friends.map(a=>a.name).join(' and '))} ${friends.length>1||friends[0].many?'take':'takes'} on ${share===1?'one':num(share).toLowerCase()} of them. `:'')+`${cap(f.foe.name)} wants to fight you!`;return f;
}
const bar=f=>({name:cap(f.foe.name),hp:Math.max(0,f.foe.hp),max:f.foe.max});
export function view(s){
 const f=s.fight,p=s.player,cls=p.className||s.identity.className,potion=!f.practice&&p.hp<p.maxHp&&(p.items.minor>0||p.items.greater>0);
 const l=(MOVES[cls]||MOVES.Warrior).filter(m=>!m.cost||p.gold>=m.cost&&f.kind==='orc'&&!f.boss).filter((m,i,all)=>m.id!=='cane'||!all.some(x=>x.bribe));
 return {type:'fight',foe:bar(f),moves:l.slice(0,3).map(m=>({id:m.id,label:m.label})),potion:potion?{label:`Potion · ${(p.items.minor||0)+(p.items.greater||0)} left`}:null,flee:f.boss?null:f.practice?'Stop':'Run away'};
}
// One round. Every beat is one short line, with the health of both sides after it.
export function round(s,w,c,id,r){
 const f=s.fight,p=s.player,cls=p.className||s.identity.className,beats=[],say=(text,x={})=>beats.push({text,hp:p.hp,foe:bar(f),...x}),bonus=Math.floor(f.L/3)+(p.gear.weapon?1:0);
 const K=f.boss?'boss':f.kind,it=beast(K)?'it':'him',up=!!f.up,share=(a)=>Math.max(1,Math.round(p.maxHp*a));let rises=false;
 const hurt=(n,q)=>{p.hp=Math.max(0,p.hp-n);if(!q)say(n>=p.maxHp*.35?'That really hurts!':n>=p.maxHp*.18?'It hits you hard.':'It only hurts a little.',{shake:n>=p.maxHp*.18});};
 const bite=()=>{if(r(100)<=60){p.hp=Math.max(0,p.hp-share(.08+.03*r(2)));say(`${cap(f.foe.name)} bites you!`,{shake:true});}else say(`${cap(f.foe.name)} jumps at you, but it misses!`);};
 if(id==='potion'){const k=p.items.minor>0?'minor':'greater';if(!(p.items[k]>0))throw Error('You do not have that.');p.items[k]--;p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+8);say('You drink a potion!');say('You feel better.');return {beats,over:null};} // it costs you a potion, not your move
 if(f.boss==='dragon'){const over=dragonRound(s,f,(MOVES[cls]||MOVES.Warrior).find(x=>x.id===id),id==='potion',r,say);if(over)say('You are down!');return {beats,over};}
 let block=false;const guarded=f.guarded;f.guarded=false;
 {
  const m=(MOVES[cls]||MOVES.Warrior).find(x=>x.id===id);if(!m||m.cost&&p.gold<m.cost)throw Error('You cannot do that right now.');const v=r(m.die);say(m.bribe?`You offer ${f.foe.name} 10 gold!`:`You use ${m.label}!`);
  if(m.guard){if(guarded&&!up&&v<=5)say('It does not work twice in a row.');else{block=true;f.guarded=true;}}
  else if(m.bribe){p.gold-=m.cost;if(v>=9){f.foe.hp=0;f.paid=(f.paid||0)+1;say(`${cap(f.foe.name)} takes the money and leaves!`,{hit:true});}else say('He takes the money. But he stays.');}
  else if(K==='griffin'&&up&&(!FAR.includes(m.id)||v<=m.die*.6))say(FAR.includes(m.id)?'It is too high up. You miss!':'You cannot reach it up there!');
  else if(K==='spider'){if(m.die>6&&v<=m.die*.55)say('You miss! It is too small and too fast.');else{const n=Math.round((v+bonus)*(m.die>6?1.5:1.15)*(f.power?1.5:1)*(f.web?.5:1));f.foe.hp-=n;if(f.foe.hp>0)say(`You hit ${f.foe.name}, but it does not stop.`,{hit:true});}f.power=false;f.web=false;}
  else if(v<=missAt(m.die))say('You miss!');
  else{const n=Math.round((v+bonus+(v===m.die?2:0))*(f.power?f.boss?2.2:1.5:1)*(f.boss?behind(p.hp/p.maxHp,f.foe.hp/f.foe.max):1)),part=f.foe.max*(f.boss?.45:1);f.foe.hp-=n;f.power=false;say(v===m.die?'A perfect hit!':n>=part*.4?`That really hurt ${it}!`:n>=part*.2?`It hits ${it} hard.`:`It only hurts ${it} a little.`,{hit:true});}
 }
 if(f.boss&&!f.half&&f.foe.hp>0&&f.foe.hp<=f.foe.max/2){f.half=true;say(BOSSES[f.boss].half);}
 if(rises); // he needs a moment to stand up
 else if(f.foe.hp>0&&K==='spider'){
  if(block){f.power=true;f.web=false;say(`${cap(f.foe.name)} jumps at you, but it does not reach you. Your next hit will be stronger.`);}
  else if(!f.web&&r(100)<=22){f.web=true;say(`${cap(f.foe.name)} throws its web over you! You can hardly move your arms.`,{shake:true});}
  else{bite();if(f.left>=2&&p.hp>0&&r(100)<=40){p.hp=Math.max(0,p.hp-share(.08+.03*r(2)));say('Another one bites you from behind!',{shake:true});}}}
 else if(f.foe.hp>0&&K==='griffin'){
  if(up){say(`${cap(f.foe.name)} dives at you!`);f.up=false;if(block){f.power=true;say('It crashes into the ground! Your next hit will be stronger.');if(r(100)<=50){p.hp=Math.max(0,p.hp-share(.1+.03*r(4)));say('But one of its wings hits you.',{shake:true});}}else hurt(share(.24+.03*r(4))-(p.gear.armor?1:0));}
  else{say(`${cap(f.foe.name)} uses Claws!`);if(block)say('It does not hit you!');else if(r(100)<=30)say('It misses!');else hurt(share(.1+.03*r(4)));if(p.hp>0){f.up=true;say('It flies up!');}}
 }
 else if(f.foe.hp>0){
  const [d,name]=f.boss?[10,pick(BOSSES[f.boss].attacks,r)]:pick(FOES[f.kind].attacks,r),v=f.boss?Math.max(f.landed?1:7,r(d)):r(d);say(`${cap(f.foe.name)} uses ${name}!`);
  if(block&&K==='undead'){say('He grabs you right through it!');hurt(Math.max(1,Math.round((v+Math.floor(f.L*.45))*FORCE.undead*.7)));}
  else if(block){f.power=true;say((['vanish','back','duck'].includes(id)?'He does not hit you!':'You block it!')+' Your next hit will be stronger.');}
  else if(MISS[K]?r(100)<=MISS[K]*100:v<=(f.boss?1:missAt(d)))say('He misses!');
  else{const n=f.boss?Math.round(p.maxHp*(BD+.026*v)*(f.half?BH:1)*behind(f.foe.hp/f.foe.max,p.hp/p.maxHp)):Math.max(1,Math.min(Math.round(p.maxHp*.36),Math.round((v+Math.floor(f.L*.45+(f.tough||0)*.4))*(FORCE[K]||1))-(p.gear.armor?1:0)-(cls==='Warrior'?1:0)));p.hp=Math.max(0,p.hp-n);f.landed=true;say(n>=p.maxHp*.35?'That really hurts!':n>=p.maxHp*.18?'It hits you hard.':'It only hurts a little.',{shake:n>=p.maxHp*.18});}
 }
 let over=p.hp<=0?'lost':null;
 if(!over&&f.foe.hp<=0){f.dead++;if(id!=='bribe')say(`${cap(f.foe.name)} is down!`);
  const nextFoe=()=>{f.i++;f.guarded=false;f.foe=newFoe(f.kind,f.i,f.L,f.n,f.tough);if(K==='spider'&&f.left===0&&f.n>1)f.foe.name='the last spider';};
  if(f.left>0){f.left--;nextFoe();if(K==='spider'){bite();if(p.hp<=0)over='lost';}else say(`${cap(f.foe.name)} wants to fight you!`);}
  else if(f.side>0){ // your friends fought in the background, and now you hear how it went
   const n=f.side,names=f.friends.map(a=>a.name).join(' and '),b=battle(w,{n:f.friends.reduce((k,a)=>k+a.n,0),p:.2},{n,p:.13});f.side=0;
   if(b.downA&&f.friends.some(a=>a.k==='miners')&&c)c.hurt='fight';
   if(b.won){f.dead+=n;f.news=`${cap(names)} ${f.friends.length>1||f.friends[0].many?'have':'has'} won too.`;over='won';}
   else{f.dead+=n-1;nextFoe();say(`${cap(names)} could not stop the last one. ${cap(f.foe.name)} wants to fight you!`);}
  }else over='won';
  if(over==='won')say('You have won the fight!');}
 if(over==='lost')say('You are down!');
 return {beats,over};
}
export function runAway(s,r){const f=s.fight,p=s.player,beats=[],say=(text,x={})=>beats.push({text,hp:p.hp,foe:bar(f),...x});say('You run away!');const v=r(6);if(v>1){const n=Math.max(1,v-(p.gear.armor?1:0));p.hp=Math.max(1,p.hp-n);say(`${cap(f.foe.name)} hits you from behind.`,{shake:true});}return beats;}
export function settle(w,f){if(f.practice||f.boss)return;const n=f.dead-(f.paid||0);if(f.kind==='orc')kill(w,n);else if(f.kind==='spider'){if(w.spiders)w.spiders.n=Math.max(0,w.spiders.n-n);}else if(f.kind==='undead')lay(w,n);}

// Combat. You pick an attack and roll its die. Then the enemy picks one of his attacks and rolls his. That is all.
// Every attack has one die. Low means it misses, high means it hurts. Big dice hit harder, but they also miss more often.
import {kill,battle,num} from './sim.js';
const cap=t=>t[0].toUpperCase()+t.slice(1),pick=(l,r)=>l[r(l.length)-1];
const missAt=d=>({4:1,6:1,8:2,10:3,12:4})[d]||1;
const H=(id,label,die,go,hit,miss)=>({id,label,die,go,hit,miss}),G=(id,label,die,go,hit,miss)=>({...H(id,label,die,go,hit,miss),guard:true});
export const MOVES={
 Warrior:[H('strike','Heavy strike',10,'You put your whole weight into it.',['It hits him hard.','He tries to block it, and it goes right through.'],['He steps back, and you hit the ground.','You swing right over his head.']),
  H('bash','Hit him with your shield',6,'You run at him with your shield in front of you.',['It gets him right in the face.','He flies back against the wall.'],['He jumps to the side, and you run past him.']),
  G('shield','Hide behind your shield',8,'You go behind your shield and wait for him.')],
 Rogue:[H('stab','Quick stab',6,'You are fast, and he is not.',['You get him in the side before he even sees it.','In and out. He looks down and wonders what that was.'],['Your knife only gets his sleeve.']),
  H('deep','Go for the throat',12,'You wait for one good moment.',['There it is, and you do not miss it.'],['The moment does not come, and you jump too early.','He sees you coming.']),
  G('vanish','Vanish in the dark',8,'You take one step back, and you are gone.')],
 Ranger:[H('shoot','Shoot an arrow',8,'You breathe out, and you let go.',['The arrow hits him in the shoulder.','He looks at the arrow in his leg. He did not hear it coming.'],['The arrow goes past his ear.']),
  H('knife','Use your knife',6,'You drop the bow and pull out your knife.',['You get in close, and you cut him.'],['He keeps you away with his long arms.']),
  G('back','Jump back',8,'You jump back and keep an eye on him.')],
 Mage:[H('fire','Fire',12,'You say one word, and your hand starts to burn.',['The fire jumps on him and holds on.','For a moment, everything is as bright as day, and he is in the middle of it.'],['The fire goes out too early. It smells like burned hair, and it is yours.']),
  H('ice','Ice',6,'You breathe out, and the air gets very cold.',['Ice hits him in the chest.','His fingers freeze to his own weapon.'],['It gets a little colder. That is all.']),
  G('ward','Magic shield',10,'You draw a circle into the air, and it stays there.')],
 Artificer:[H('bomb','Throw a bomb',12,'You count to two, because three is too late.',['It lands right in front of his feet.','He catches it. That was a mistake.'],['It rolls away and blows up a rock.']),
  H('wrench','Hit him with your wrench',6,'It is made for screws, but it also works for this.',['You hit him where his armor is held together.'],['You hit his shield, and your whole arm shakes.']),
  {id:'patch','label':'Patch yourself up',die:6,heal:true,go:'You pull a bandage out of your toolbox.'}],
 Merchant:[H('bag','Swing your coin bag',8,'It is a lot heavier than it looks.',['You always knew that money is powerful.','It gets him on the ear, and it makes a lovely sound.'],['You miss, and a coin rolls away. You try not to look at it.']),
  H('cane','Hit him with your walking stick',6,'You only carry it because it looks good.',['It also works very well.','You hit him on the hand, and then on the head.'],['He takes one step back, and you almost fall over.']),
  {id:'bribe',label:'Offer him 10 gold',die:20,bribe:true,cost:10,go:'You hold up a small bag and shake it.'}]
};
const FOES={
 orc:{names:['the big orc','the orc with one ear','the small orc','the orc with the red nose','the old orc'],next:['The next one steps forward. It is NAME.','Now NAME comes at you.'],
  attacks:[[8,'swings his club at you.'],[6,'picks up a rock and throws it.'],[4,'tries to bite you.'],[6,'runs at you with his head down.'],[10,'lifts his club with both hands.']]},
 undead:{names:['the tall dead man','the dead man with the helmet','the dead man without a shoe','the dead man with the long hair'],next:['Behind him, NAME is already coming.','Now NAME walks toward you.'],
  attacks:[[4,'scratches at your face.'],[6,'tries to grab you.'],[8,'falls on you with his whole weight.'],[6,'swings a broken sword.']]},
 spar:{names:['the tall warrior','the warrior with the beard','the young warrior'],next:['He laughs and sits down. Now it is the turn of NAME.'],
  attacks:[[6,'swings his wooden sword.'],[4,'tries to kick your leg away.'],[8,'comes at you with everything he has.'],[6,'pushes you with his shoulder.']]}
};
const DOWN={orc:['He falls down, and he does not get up again.','He sits down against the wall, and he stays there.'],undead:['He falls apart, and this time he stays that way.'],spar:['“Enough!” he shouts, and he holds up both hands.','He is lying on his back and looking at the sky. “Good one,” he says.']};
const WEAK={orc:['He can hardly stand.','He is breathing hard now.'],undead:['There is not much left of him, but he keeps coming.'],spar:['“Not bad,” he says. He is not smiling anymore.','He needs a moment.']};
const newFoe=(kind,i,L)=>({name:FOES[kind].names[i%FOES[kind].names.length],hp:(i===0&&kind==='orc'?7:5)+Math.floor(L*.5)});
export function makeFight(s,w,{kind,n,friends=[],next,practice}){
 const L=s.player.level,share=friends.length?Math.min(n-1,friends.length>1?2:Math.floor(n/2)):0,f={v:2,kind,next,practice,L,side:share,friends,dead:0,i:0,left:n-share-1,foe:newFoe(kind,0,L)};
 f.intro=(share?`${cap(friends.map(a=>a.name).join(' and '))} ${share===1?(friends.length>1||friends[0].many?'take on one of them':'takes on one of them'):(friends.length>1||friends[0].many?`take on ${num(share).toLowerCase()} of them`:`takes on ${num(share).toLowerCase()} of them`)}. `:'')+`${cap(f.foe.name)} comes straight at you.`;return f;
}
export function view(s){
 const f=s.fight,p=s.player,cls=p.className||s.identity.className,potion=p.hp<=p.maxHp/2&&!f.practice?(p.items.minor>0?'minor':p.items.greater>0?'greater':null):null;
 return {type:'fight',moves:(MOVES[cls]||MOVES.Warrior).filter(m=>!m.cost||p.gold>=m.cost&&f.kind==='orc').map(m=>({id:m.id,label:m.label,die:m.die})),potion:potion?{id:potion,label:'Drink a potion'}:null,flee:f.practice?'Stop':'Run away'};
}
// One round: your attack, and then his. Every beat is one moment on the screen, with one die.
export function round(s,w,c,id,r){
 const f=s.fight,p=s.player,cls=p.className||s.identity.className,beats=[],say=(go,d,v,text,x={})=>beats.push({go,die:d?{d,v}:null,text,hp:p.hp,...x}),bonus=Math.floor(f.L/3)+(p.gear.weapon?1:0);
 let guard=0;const foe=f.foe,hurt=n=>{const was=foe.hp;foe.hp-=n;return foe.hp<=0?' '+pick(DOWN[f.kind],r):foe.hp<=3&&was>3?' '+pick(WEAK[f.kind],r):'';};
 if(id==='potion'){const k=p.items.minor>0?'minor':'greater';if(!(p.items[k]>0))throw Error('You do not have that.');p.items[k]--;p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+6);say('',0,0,'You drink the potion with one hand and keep the other one up. It helps.');}
 else{
  const m=(MOVES[cls]||MOVES.Warrior).find(x=>x.id===id);if(!m||m.cost&&p.gold<m.cost)throw Error('You cannot do that right now.');const v=r(m.die);
  if(m.guard){guard=v+Math.floor(bonus/2);beats.push({go:m.go,die:{d:m.die,v},text:v<=2?'It is not perfect.':v>=m.die-1?'Nothing will get through here.':'You are ready for him.',hp:p.hp});}
  else if(m.heal){p.hp=Math.min(p.maxHp,p.hp+v+Math.floor(bonus/2)+1);say(m.go,m.die,v,v<=2?'It is not pretty, but it holds.':'That feels a lot better.');}
  else if(m.bribe){p.gold-=m.cost;if(v>=11){foe.hp=0;f.paid=(f.paid||0)+1;say(m.go,20,v,'He looks at the bag, and then at his friends. He takes it and walks away.');}else say(m.go,20,v,'He takes the bag. And he stays.');}
  else{const miss=v<=missAt(m.die),best=v===m.die;if(miss)say(m.go,m.die,v,pick(m.miss,r));else say(m.go,m.die,v,pick(m.hit,r)+(best?' It could not have been better.':'')+hurt(v+bonus+(best?2:0)),{big:best});}
 }
 if(foe.hp>0){
  const l=FOES[f.kind].attacks.filter(a=>a[0]!==10||f.i===0),[d,go]=pick(l,r),v=r(d),line=`${cap(foe.name)} ${go}`;
  if(v<=missAt(d))say(line,d,v,pick(['He misses.','You jump to the side just in time.','He was too slow.'],r));
  else{let n=Math.max(1,v+Math.floor(f.L/5)-(p.gear.armor?1:0)-(cls==='Warrior'?1:0));
   if(guard>=n){const back=guard-n+1;say(line,d,v,'It does not get through.'+(back>1?' And you hit him back.':'')+(back>1?hurt(back):''));}
   else{n-=guard;p.hp=Math.max(0,p.hp-n);say(line,d,v,guard?'You stop most of it, but not all.':n<=2?pick(['It only gets your arm.','That was close.'],r):v===d?'It hits you exactly where it hurts the most.':pick(['It hits you in the ribs.','It hits you hard on the shoulder.','That one hurts.'],r),{shake:n>=3});}}
 }
 let over=p.hp<=0?'lost':null;
 if(!over&&foe.hp<=0){f.dead++;
  if(f.left>0){f.left--;f.i++;f.foe=newFoe(f.kind,f.i,f.L);beats.at(-1).then=pick(FOES[f.kind].next,r).replace('NAME',f.foe.name);}
  else if(f.side>0){ // your friends fought their own fight the whole time, and now you hear how it went
   const n=f.side,names=f.friends.map(a=>a.name).join(' and '),many=f.friends.length>1||f.friends[0].many,b=battle(w,{n:f.friends.reduce((k,a)=>k+a.n,0),p:.2},{n,p:.13});f.side=0;
   if(b.downA&&f.friends.some(a=>a.k==='miners')&&c)c.hurt='fight';
   if(b.won==='a'){f.dead+=n;f.news=`You look around. ${cap(names)} ${many?'have':'has'} beaten the other${n===1?' one':' '+num(n).toLowerCase()}.`;over='won';}
   else{f.dead+=n-1;f.i++;f.foe=newFoe(f.kind,f.i,f.L);beats.at(-1).then=`But ${names} could not stop the last one. Now ${f.foe.name} comes at you.`;}
  }else over='won';}
 return {beats,over};
}
export function runAway(s,r){const f=s.fight,p=s.player,d=6,v=r(d),n=Math.max(1,v-(p.gear.armor?1:0));if(v<=1)return [{go:'You turn around and run.',die:{d,v},text:'Nobody is fast enough to stop you.',hp:p.hp}];p.hp=Math.max(1,p.hp-n);return [{go:`You turn around and run, and ${f.foe.name} hits you from behind.`,die:{d,v},text:'It hurts, but you are gone.',hp:p.hp,shake:true}];}
export function settle(w,f){if(f.practice)return;const n=f.dead-(f.paid||0);if(f.kind==='orc')kill(w,n);else w.undead=Math.max(0,w.undead-n);}

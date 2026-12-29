// Combat, like a Pokemon battle. First it is your turn, and then it is his. Your attacks are a matter of timing: a light moves, and you stop it.
// What he does to you is decided by dice. A heavy attack is hard to land and hurts a lot. A quick one is easy to land and hurts less.
// Every line follows the same pattern: who uses what, and what it does. Low rolls miss, high rolls hurt more.
import {num} from './text.js';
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
 Merchant:[H('bag','Coin bag',10),H('cane','Walking stick',6),{id:'bribe',label:'Offer 2 gold',die:20,bribe:true,cost:2},G('duck','Duck')]
};
const heavy=m=>m.die>6;
// How fast they move. The light follows it: small and quick enemies are hard to hit, and slow ones are easy.
// It goes both ways. Whoever is quick also hits you more often, and whoever is big and slow misses more. But the big ones can take a lot.
const AGILE={spider:3.3,imp:3.1,griffin:2.2,orc:1.8,undead:1.5,spar:1.8};
const agile=f=>f.boss==='smith'?(f.half?3.5:3):f.boss?2.1:KIND[f.foe.sub]?.agile??AGILE[f.kind]??1;
// How hard it is to land this attack right now.
function light(s,f,m){
 if(m.guard||m.bribe||m.horn||f.boss==='dragon'||f.up&&!FAR.includes(m.id))return null;
 // The quick attack shows it the most. It does not get faster with your level: only who is in front of you matters.
 const a=agile(f),v=heavy(m)?1.4*a:.47*a**1.55;
 return {speed:Math.round((v+(f.up?.25:0))*.78*100)/100,words:heavy(m)||!f.boss&&['spider','imp'].includes(f.kind)?['fail','fail','perfect','good','fail']:['fail','good','perfect','good','fail'],...(s.lit?{}:{lesson:'Stop the light on the target. The skull means that you miss.'})};
}
// Now that your attacks are up to you, they land more often. So everybody can take more.
const TOUGH={orc:2.1,undead:1.4,spider:.62,griffin:1.1,imp:.6,spar:1.35};
const LAND={perfect:1,good:1,fail:1};
const FOES={
 orc:{names:['the big orc','the one-eared orc','the small orc','the red-nosed orc','the old orc'],attacks:[[8,'Club'],[6,'Rock throw'],[4,'Bite'],[6,'Headbutt']]},
 imp:{names:['the first imp','the second imp','the third imp','the fourth imp']},
 undead:{names:['the tall dead man','the dead farmer','the young dead man','the dead man with one shoe'],attacks:[[4,'Scratch'],[6,'Grab'],[8,'Broken sword']]},
 spider:{names:['the first spider','the second spider','the third spider','the fourth spider','the fifth spider','the sixth spider','the seventh spider','the eighth spider']},
 griffin:{names:['the griffin']},
 spar:{names:['the tall warrior','the bearded warrior','the young warrior'],attacks:[[6,'Wooden sword'],[4,'Kick'],[8,'Charge'],[6,'Push']]}
};
// Every kind of enemy fights in its own way, and the same three buttons are enough for all of them.
// Orcs are wild: they miss a lot, but it hurts. Undead are slow and weak, but they grab you through your block and never stop.
// Small spiders are gone after one hit, but they are very fast, and there are many. The big ones come alone.
// Griffins fly up, and then they dive.
// Imps do not want to hurt you. They take your things and run, and you have one turn to stop them.
// Some of the undead and some of the orcs are not like the others.
const KINDS={undead:[['walker',55],['deadorc',25],['armor',20]],orc:[['brute',1],['knives',1],['shield',1],['angry',1],['coward',1],['horn',1]]};
// Six kinds of orcs. Each of them has one thing that changes how you fight him.
export const ORCS=KINDS.orc.map(([k])=>k);
const KIND={deadorc:{name:'the dead orc',hp:1.25,force:1.08,miss:.24,agile:1.7},armor:{name:'the dead warrior in armor',hp:1,agile:1.4},hand:{name:'the dead hand',hp:.7,force:.7,agile:2.4},brute:{name:'the big orc',hp:1.3,force:1.9,miss:.55,cap:.5,agile:1.6},knives:{name:'the orc with two knives',hp:1,force:.65,miss:.16,agile:2.3},shield:{name:'the orc with the shield',hp:.8,force:.92,agile:1.6},angry:{name:'the angry orc',hp:1.15,force:.7,agile:1.8},coward:{name:'the scared orc',hp:1.1,force:.8,agile:1.9},horn:{name:'the orc with the horn',hp:1.1,force:.84,agile:1.8},big:{name:'the giant spider',agile:2.6},troll:{name:'the troll',hp:1.22,force:1.22,miss:.42,cap:.5,agile:1.3}};
const kindOf=k=>{let x=Math.random()*(k==='orc'?6:100);for(const [id,p] of KINDS[k]||[]){x-=p;if(x<=0)return id;}return null;};
const MISS={orc:.25,undead:.2},FORCE={orc:.68,undead:.72},FAR=['shoot','fire','ice','bomb'],BIG={undead:1,griffin:1.4};
const SPECIAL={knives:[[4,'Knife'],[6,'Two knives']],coward:[[6,'Rock throw'],[4,'Bite']],shield:[[6,'Shield'],[6,'Club']],brute:[[8,'Big club'],[8,'Headbutt']],troll:[[8,'Big club'],[8,'Stomp']]};
export const LOOK={troll:'He is slow, but you do not want him to hit you.',brute:'He is slow, but you do not want him to hit you.',knives:'He is fast, and he has two knives.',shield:'He is hiding behind his shield.',angry:'He is already shaking.',coward:'He looks for a way out.',horn:'He has a horn around his neck.'};
const beast=k=>k==='spider'||k==='griffin';
const LAUGH=['He laughs at you.','“Ha!” says the imp.','He sticks out his tongue.'];
// Enemies grow with you. One alone is about as tough as you are. In a group, each of them is a bit weaker.
// A boss. Same screen, same buttons. But his bar goes down slowly, there is no way out, and halfway through he gets serious.
const BOSSES={
 smith:{name:'the old blacksmith',kind:'spar',practice:true,intro:()=>'The old blacksmith puts down his hammer. Everybody in the yard stops to watch.',attacks:['Wooden sword','Kick','Shoulder','Hammer fist'],half:'He takes off his apron. “Now we can start,” he says.'},
 monster:{name:'it',kind:'orc',it:true,intro:()=>'',attacks:['Scream','Darkness','Shadow','Weight'],half:'It screams so loud that the trees shake.'},
 werewolf:{name:'the werewolf',kind:'orc',intro:()=>'',attacks:['Bite','Claws','Jump','Kick'],half:'He howls so loud that you cannot hear anything else.'},
 captain:{name:'the captain of the orcs',kind:'orc',intro:s=>s.captain?.lost?'The captain of the orcs walks out alone. He looks at you for a while. “You,” he says.':'The captain of the orcs walks out alone. The other orcs take a few steps back.',attacks:['Big axe','Headbutt','Kick','Iron fist'],half:'He throws away his shield and picks up a second axe.'}
};
// How good your weapon and your armor are, from 0 to 5.
const gl=(p,k)=>Math.min(5,Number(p.gear?.[k])||0);
export function makeBoss(s,key='smith',next){const B=BOSSES[key];const p=s.player,L=p.level,cls=p.className||s.identity.className,best=(MOVES[cls]||MOVES.Warrior)[0].die,hit=(best+1)/2+Math.floor(L/3)+gl(p,'weapon'),max=Math.round(hit*(key==='smith'?SMITH_HITS:key==='monster'?BOSS_HITS*.8:key==='werewolf'?BOSS_HITS*.72:BOSS_HITS));
 return {v:3,n:1,kind:B.kind,boss:key,practice:!!B.practice,next,L,side:0,friends:[],dead:0,i:0,left:0,tough:0,foe:{name:B.name,hp:max,max},intro:B.intro(s)};}
export const BOSS_HITS=11,SMITH_HITS=14,BD=.01,BH=1.3;
// Whoever is losing fights harder. That is why nobody knows who will win until the end.
const behind=(mine,his)=>1+Math.max(0,Math.min(.7,(his-mine)*1.3));
const newFoe=(kind,i,L,n,t=0,own)=>{const sub=own?own:kind==='spider'?(n===1?'big':null):kindOf(kind);return shape(kind,i,L,n,t,KIND[sub]?sub:null);};
const shape=(kind,i,L,n,t,sub)=>{const K=KIND[sub],hp=kind==='imp'?Math.round(5+L*1.25):kind==='spider'&&sub==='big'?Math.round((9+L*1.9)*2.6):kind==='spider'?Math.round(6+L*1.05):Math.round((9+L*1.9)*(BIG[kind]||1)*(n>=3?.62:n===2?.78:1)*(1+t*.08))+(i===0&&kind==='orc'?2:0)+(kind==='griffin'?4:0);const h=Math.round(hp*(K?.hp||1)*(TOUGH[kind]||1));return {name:K?K.name:n===1&&kind==='spider'?'the giant spider':n===1&&kind==='imp'?'the imp':FOES[kind].names[i%FOES[kind].names.length],hp:h,max:h,sub:K?sub:undefined};};
export function makeFight(s,w,{kind,n,friends=[],next,practice,tough=0,share:own,name,sub,kinds}){
 const L=s.player.level,share=friends.length?own||Math.min(n-1,friends.length>1?2:Math.floor(n/2)):0,f={v:3,tough,n:n-share,kind,next,practice,L,side:share,friends,dead:0,i:0,left:n-share-1,kinds,foe:sub===null?shape(kind,0,L,n-share,tough,null):newFoe(kind,0,L,n-share,tough,sub||kinds?.[0])};
 if(name){f.foe.name=name;if(name==='the wolf')f.wolf=true;}
 f.intro=(share?`${cap(friends.map(a=>a.name).join(' and '))} ${friends.length>1||friends[0].many?'take':'takes'} on ${share===1?'one':num(share).toLowerCase()} of them. `:'')+`${cap(f.foe.name)} wants to fight you!`;return f;
}
const bar=f=>({name:cap(f.foe.name),hp:Math.max(0,f.foe.hp),max:f.foe.max,boss:!!f.boss||undefined,of:f.n>1&&!f.endless?`${Math.min((f.i||0)+1,f.n)} of ${f.n}`:''});
export function view(s){
 const f=s.fight,p=s.player,cls=p.className||s.identity.className,potion=!f.practice&&p.hp<p.maxHp&&(p.items.minor>0||p.items.greater>0);
 // The old blacksmith teaches you to look at him. When he attacks, it is up to you again.
 if(f.parry)return {type:'fight',foe:bar(f),defend:`${cap(f.foe.name)} uses ${f.parry}! Stop the light to block it.`,moves:[{id:'parry',label:'Block it',skill:{speed:Math.round((f.half?3.4:2.8)*.86*100)/100,words:['fail','fail','perfect','good','fail']}}],potion:null,flee:null};
 const l=(MOVES[cls]||MOVES.Warrior).filter(m=>!(f.boss==='smith'&&m.guard)).filter(m=>!m.cost||p.gold>=m.cost&&f.kind==='orc'&&!['the wolf','the troll'].includes(f.foe.name)&&!f.boss).filter((m,i,all)=>m.id!=='cane'||!all.some(x=>x.bribe));
 return {type:'fight',foe:bar(f),moves:l.slice(0,3).map(m=>({id:m.id,label:m.label,skill:light(s,f,m)})),potion:potion?{label:`Potion · ${(p.items.minor||0)+(p.items.greater||0)} left`}:null,flee:f.boss?null:f.practice?'Stop':'Run away'};
}
// One round. Every beat is one short line, with the health of both sides after it.
export function round(s,w,c,id,r,hit){
 const f=s.fight,p=s.player,cls=p.className||s.identity.className,beats=[];let who='Your turn';const say=(text,x={})=>beats.push({text,turn:who,hp:p.hp,foe:bar(f),...x}),bonus=Math.floor(f.L/3)+gl(p,'weapon');
 const K=f.boss?'boss':f.kind,it=beast(K)||f.wolf||BOSSES[f.boss]?.it?'it':'him',up=!!f.up,share=(a)=>Math.max(1,Math.round(p.maxHp*a));let rises=false;
 const hurt=(n,q)=>{p.hp=Math.max(0,p.hp-n);if(!q)say(n>=p.maxHp*.35?(f.practice?'That really hurts!':'It goes deep, and you scream!'):n>=p.maxHp*.18?(f.practice?'It hits you hard.':'It hits you hard. You are bleeding.'):'It only hurts a little.',{shake:n>=p.maxHp*.18});};
 const bite=()=>{const big=f.foe.sub==='big';if(r(100)<=(big?78:80)){p.hp=Math.max(0,p.hp-share(big?.18+.04*r(3):.1+.03*r(2)));say(`${cap(f.foe.name)} bites you!`,{shake:true});}else say(`${cap(f.foe.name)} jumps at you, but it misses!`);};
 if(id==='potion'){const k=p.items.minor>0?'minor':'greater';if(!(p.items[k]>0))throw Error('You do not have that.');p.items[k]--;p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+8);say('You drink a potion!');say('You feel better.');return {beats,over:null};} // it costs you a potion, not your move
 if(f.boss==='dragon'){const over=dragonRound(s,f,(MOVES[cls]||MOVES.Warrior).find(x=>x.id===id),id==='potion',r,say);if(over)say('You are down!');return {beats,over};}
 // His attack, and nothing here is luck. You see it coming, and you stop it, or you do not.
 if(f.boss==='smith'&&f.parry){
  if(id!=='parry')throw Error('Choose an available action.');who='His turn';const name=f.parry;f.parry=null;if(!LAND[hit])hit=['perfect','good','fail'][r(3)-1];
  const n=Math.round(p.maxHp*(f.half?.42:.36)*(hit==='perfect'?0:hit==='good'?.5:1));p.hp=Math.max(0,p.hp-n);
  if(hit==='perfect'){f.power=true;say('A perfect block! Your next hit will be stronger.');}else say(hit==='good'?'You block most of it, but you can feel it in your arms.':`${name} hits you, and it really hurts!`,{shake:hit==='fail'});
  if(p.hp<=0){who='';say('You are down!');return {beats,over:'lost'};}return {beats,over:null};}
 if(id==='parry')throw Error('Choose an available action.');
 let block=false;const guarded=f.guarded;f.guarded=false;
 {
  const m=id==='horn'?{id,label:'Horn',die:20,horn:true}:(MOVES[cls]||MOVES.Warrior).find(x=>x.id===id);if(!m||m.cost&&p.gold<m.cost)throw Error('You cannot do that right now.');
  // Without a light, the dice decide, and they are about as good as somebody who has never done this before.
  const lit=!!light(s,f,m);if(lit&&!LAND[hit]){const x=r(100);hit=heavy(m)?x<=30?'perfect':x<=57?'good':'fail':x<=40?'perfect':x<=85?'good':'fail';}
  const miss=lit&&hit==='fail';f.missed=miss;const perfect=lit&&hit==='perfect',v=lit?Math.round(m.die*(heavy(m)?perfect?1.25:.8:perfect?1:.7)):r(m.die);if(!lit)say(m.horn?'You blow the horn of the orc!':m.bribe?`You offer ${f.foe.name} 2 gold!`:`You use ${m.label}!`);
  if(m.guard){if(guarded&&!up&&v<=5)say('It does not work twice in a row.');else{block=true;f.guarded=true;}}
  else if(m.horn){f.foe.hp=0;f.paid=(f.paid||0)+1;say(`${cap(f.foe.name)} hears the horn, and he runs away!`,{hit:true});}
  else if(m.bribe){p.gold-=m.cost;if(v>=9){f.foe.hp=0;f.paid=(f.paid||0)+1;say(`${cap(f.foe.name)} takes the money and leaves!`,{hit:true});}else say('He takes the money. But he stays.');}
  else if(K==='griffin'&&up&&(!FAR.includes(m.id)||miss))say(FAR.includes(m.id)?'It is too high up. You miss!':'You cannot reach it up there!');
  else if(K==='spider'){if(miss)say(f.foe.sub==='big'?'You miss! It is faster than it looks.':'You miss! It is too small and too fast.');else{const n=Math.round((v+bonus)*(m.die>6?1.5:1.15)*(f.power?1.5:1)*(f.web?.5:1));f.foe.hp-=n;if(f.foe.hp>0)say(`You hit ${f.foe.name}, but it does not stop.`,{hit:true});}f.power=false;f.web=false;}
  else if(K==='imp'){
   if(miss){say('You miss! '+pick(LAUGH,r));}
   else{const n=Math.round((v+bonus)*(f.power?1.5:1));f.foe.hp-=n;f.power=false;say(f.foe.hp>0?`You hit ${f.foe.name}, and he screams much louder than he has to.`:'That was a good hit!',{hit:true});
    if(f.thief){const t=f.thief;f.thief=null;if(t.gold)p.gold+=t.gold;else p.items[t.item]++;say(t.gold?`He drops your ${t.gold} gold!`:'He drops your potion, and you catch it!');}}}
  else if(miss)say('You miss!');
  else{const n=Math.round((v+bonus)*(f.foe.sub==='armor'&&m.die<=6||f.foe.sub==='shield'&&!perfect?.35:1)*(f.power?f.boss?2.2:1.5:1)*(f.boss&&f.boss!=='smith'?behind(p.hp/p.maxHp,f.foe.hp/f.foe.max):1)),part=f.foe.max*(f.boss?.45:1);f.foe.hp-=n;f.power=false;say(f.foe.sub==='armor'&&m.die<=6?'It slides off his armor. You have to hit harder.':f.foe.sub==='shield'&&!perfect?'You hit his shield. Only a perfect hit gets past it.':perfect?'A perfect hit!':f.practice||K==='undead'?n>=part*.4?`That really hurt ${it}!`:n>=part*.2?`It hits ${it} hard.`:`It only hurts ${it} a little.`:n>=part*.4?`${it==='it'?'It':'He'} screams, and there is blood everywhere!`:n>=part*.2?`You hit ${it} hard. ${it==='it'?'It':'He'} is bleeding.`:`It only hurts ${it} a little.`,{hit:true});
   // A perfect quick hit costs him his turn. But only once, because he learns.
   if(perfect&&!heavy(m)&&!f.boss&&K!=='griffin'&&f.foe.hp>0&&!f.foe.fell){f.foe.fell=rises=true;say(`${cap(f.foe.name)} almost falls over! He cannot attack you this time.`);}}
 }
 who=it==='it'?'Its turn':'His turn';
 if(f.boss&&!f.half&&f.foe.hp>0&&f.foe.hp<=f.foe.max/2){f.half=true;say(BOSSES[f.boss].half);}
 let both=false;if(f.boss==='smith'&&f.foe.hp>0){f.parry=pick(BOSSES.smith.attacks,r);say(`${cap(f.foe.name)} uses ${f.parry}!`);return {beats,over:null};}
 if(rises); // he needs a moment
 else if(f.foe.hp>0&&K==='spider'){
  if(block){f.power=true;f.web=false;say(`${cap(f.foe.name)} jumps at you, but it does not reach you. Your next hit will be stronger.`);}
  else if(!f.web&&r(100)<=(f.foe.sub==='big'?35:14)){f.web=true;say(`${cap(f.foe.name)} throws its web over you! You can hardly move your arms.`,{shake:true});}
  else{bite();if(f.left>=2&&p.hp>0&&r(100)<=35){p.hp=Math.max(0,p.hp-share(.07+.03*r(2)));say('Another one bites you from behind!',{shake:true});}}}
 else if(f.foe.hp>0&&K==='griffin'){
  if(up){say(`${cap(f.foe.name)} dives at you!`);f.up=false;if(block){f.power=true;say('It crashes into the ground! Your next hit will be stronger.');if(r(100)<=50){p.hp=Math.max(0,p.hp-share(.1+.03*r(4)));say('But one of its wings hits you.',{shake:true});}}else hurt(share(.24+.03*r(4))-gl(p,'armor'));}
  else{say(`${cap(f.foe.name)} uses Claws!`);if(block)say('It does not hit you!');else if(r(100)<=30)say('It misses!');else hurt(share(.1+.03*r(4)));if(p.hp>0){f.up=true;say('It flies up!');}}
 }
 else if(f.foe.hp>0&&K==='imp'){
  if(f.thief){const t=f.thief;f.thief=null;say(`${cap(f.foe.name)} runs away with your ${t.gold?t.gold+' gold':'potion'}!`);f.gone=(f.gone||0)+1;f.foe.hp=0;f.fled=true;}
  else if(block){f.power=true;say(`${cap(f.foe.name)} jumps at your bag, but you are watching him. Your next hit will be stronger.`);}
  else{const x=r(100),item=p.items.minor>0?'minor':p.items.greater>0?'greater':null;
   if(x<=38&&(p.gold>=1||item)){const potion=item&&(p.gold<1||r(4)===1);if(potion){p.items[item]--;f.thief={item};}else{const n=Math.min(p.gold,r(2));p.gold-=n;f.thief={gold:n};}
    say(`${cap(f.foe.name)} takes ${potion?'a potion out of your bag':f.thief.gold+' gold out of your pocket'}! Now he wants to run.`,{shake:true});}
   else if(x<=90){p.hp=Math.max(0,p.hp-share(.09+.02*r(3)));say(pick([`${cap(f.foe.name)} bites you in the leg!`,`${cap(f.foe.name)} pulls your hair!`,`${cap(f.foe.name)} throws a stone at you!`],r),{shake:true});}
   else say(`${cap(f.foe.name)} jumps at you, and he misses. He pretends that he wanted to do that.`);}
 }
 else if(f.foe.hp>0){
  const Z=KIND[f.foe.sub]||{},sub=f.foe.sub;f.turns=(f.turns||0)+1;
  if(sub==='coward'&&f.foe.hp<=f.foe.max*.4){const n=f.practice?0:Math.min(p.gold,r(2)-1);p.gold-=n;f.foe.hp=0;f.fled=f.ran=true;say(n?`He takes ${n} gold out of your pocket, and he runs away!`:'He turns around, and he runs away!');}
  else if(sub==='horn'&&f.turns===4&&!f.blown){f.blown=true;f.n++;f.left++;if(f.kinds)f.kinds=[...f.kinds.slice(0,f.i+1),'coward',...f.kinds.slice(f.i+1)];say('He blows his horn! Another orc is coming.',{shake:true});}
  else for(let hits=sub==='knives'?2:1;hits>0&&p.hp>0;hits--){const rage=sub==='angry'?1+1.5*(1-f.foe.hp/f.foe.max):1;if(sub==='angry'&&f.foe.hp<=f.foe.max*.5&&!f.foe.mad){f.foe.mad=true;say('He screams. Now he is really angry!');}
  const [d,name]=f.boss?[10,pick(BOSSES[f.boss].attacks,r)]:pick(f.wolf?[[8,'Bite'],[6,'Claws'],[6,'Jump']]:SPECIAL[sub]||FOES[f.kind].attacks,r),v=f.boss?Math.max(f.landed?1:7,r(d)):r(d);say(`${cap(f.foe.name)} uses ${name}!`);
  if(block&&K==='undead'){say('He grabs you right through it!');hurt(Math.max(1,Math.round((v+Math.floor(f.L*.45))*(Z.force||FORCE.undead)*.7)));}
  else if(block){f.power=true;say((['vanish','back','duck'].includes(id)?(it==='it'?'It':'He')+' does not hit you!':'You block it!')+' Your next hit will be stronger.');}
  else if(!(f.missed&&f.both)&&(MISS[K]?r(100)<=(Z.miss??MISS[K])*100:v<=(f.boss?1:missAt(d)))){if(f.missed)both=true;say(it==='it'?'It misses!':'He misses!');} // never both of you twice in a row
  else{const n=f.boss?Math.round(p.maxHp*(BD+.026*v)*(f.half?BH:1)*(f.boss==='monster'?1.7:1)*behind(f.foe.hp/f.foe.max,p.hp/p.maxHp)):Math.max(1,Math.min(Math.round(p.maxHp*(Z.cap||.36)),Math.round((v+Math.floor(f.L*.45+(f.tough||0)*.4))*(Z.force||FORCE[K]||1)*rage)-gl(p,'armor')-(cls==='Warrior'?1:0)));p.hp=Math.max(0,p.hp-n);f.landed=true;say(n>=p.maxHp*.35?(f.practice?'That really hurts!':'It goes deep, and you scream!'):n>=p.maxHp*.18?(f.practice?'It hits you hard.':'It hits you hard. You are bleeding.'):'It only hurts a little.',{shake:n>=p.maxHp*.18});}
  if(block)break;}
 }
 f.both=both;let over=p.hp<=0?'lost':null;
 if(!over&&f.foe.hp<=0){if(!f.fled)who='Your turn';f.dead++;if(f.fled){f.dead--;f.fled=false;}else if(!['bribe','horn'].includes(id))say(f.practice||K==='imp'||K==='undead'||f.boss?`${cap(f.foe.name)} is down!`:`${cap(f.foe.name)} is dead!`);if(f.thief){const t=f.thief;f.thief=null;if(t.gold)p.gold+=t.gold;else p.items[t.item]++;say('You take your things back.');}
  const nextFoe=()=>{who='';f.i++;f.guarded=false;f.foe=newFoe(f.kind,f.i,f.L,f.n,f.tough,f.kinds?.[f.i%f.kinds.length]);f.turns=0;if(K==='spider'&&f.left===0&&f.n>1)f.foe.name='the last spider';};
  if(f.left>0){f.left--;nextFoe();if(K==='spider'){who='Its turn';bite();if(p.hp<=0)over='lost';}else say(`${cap(f.foe.name)} wants to fight you!`);}
  else over='won';
  if(over==='won')who='';if(over==='won')say(f.endless?'There is no time to rest.':f.ran&&!f.dead?'He is gone, and you are still standing.':f.kind==='imp'&&!f.dead?'They are gone, and so are your things.':'You have won the fight!');}
 if(over==='lost'){who='';say('You are down!');}
 return {beats,over};
}
export function runAway(s,r){const f=s.fight,p=s.player,beats=[],say=(text,x={})=>beats.push({text,hp:p.hp,foe:bar(f),...x});say('You run away!');const v=r(6);if(v>1){const n=Math.max(1,v-gl(p,'armor'));p.hp=Math.max(1,p.hp-n);say(`${cap(f.foe.name)} hits you from behind.`,{shake:true});}return beats;}

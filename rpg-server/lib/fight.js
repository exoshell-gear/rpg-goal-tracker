// Combat. Every round: you do one thing, your friends help, and then the enemies do what they were getting ready to do.
// The d20 says if something lands. The other dice say how hard. The player sees the dice, but never what was needed.
import {kill} from './sim.js';
const cap=t=>t[0].toUpperCase()+t.slice(1),pick=(l,r)=>l[r(l.length)-1];
const M=(id,label,note,o)=>({id,label,note,...o});
// need: what the d20 has to reach. Lower is easier.
export const MOVES={
 Warrior:[
  M('strike','Heavy strike','One strong hit',{die:8,plus:2,need:7,hit:['You put your whole weight into it.','You swing from above, and he is too slow.','He blocks high, so you hit low.'],miss:['He steps back, and you only hit the wall.','Metal hits metal. Your whole arm shakes, and his does too.']}),
  M('shield','Raise your shield','Hits hurt you a lot less this turn, and your next hit is stronger',{cd:1,self:'shield',go:['You go behind your shield and wait.','You put your shield up. Only your eyes are looking over it.']}),
  M('taunt','Challenge them','They all come for you, but angry people miss a lot',{cd:2,self:'taunt',go:['“Is that all?” you shout. You can see that it hurts their feelings.','You laugh at the biggest one, right into his face.']}),
  M('swing','Wide swing','Hits everybody who is close',{lvl:3,cd:1,die:6,plus:0,need:8,all:true,hit:['You turn once around yourself with your weapon out.'],miss:['You turn once around yourself. Everybody takes a step back.']})],
 Rogue:[
  M('stab','Quick stab','Two fast hits',{die:4,plus:1,need:6,times:2,hit:['You are already behind him when he starts to look for you.','In and out, and he did not see your hand move.','You find the place between two pieces of armor.'],miss:['He turns at the wrong moment, and you only cut his sleeve.','Your knife slides off his belt.']}),
  M('vanish','Vanish','Nobody can hit you this turn, and your next hit always lands',{cd:2,self:'vanish',go:['You take one step back into the dark, and you are gone.','They blink, and you are not there anymore.']}),
  M('trick','Dirty trick','Sand in the eyes. He loses his turn',{die:4,plus:0,need:6,stun:true,cd:1,hit:['You throw a hand full of dirt into his face.','You step on his foot and pull his helmet down over his eyes.'],miss:['The wind is not on your side. Most of the dirt lands on you.']}),
  M('deep','Deep cut','Very strong, but hard to land',{lvl:3,cd:2,die:12,plus:2,need:10,hit:['You wait, and wait, and then you see the opening.'],miss:['You wait a second too long, and the opening is gone.']})],
 Ranger:[
  M('shoot','Shoot','One arrow',{die:8,plus:1,need:7,hit:['You breathe out, and you let go.','The arrow is faster than his shield.','You do not even have to aim. He is as wide as a door.'],miss:['The arrow goes past his ear. He looks at it, and then at you.','The arrow breaks on the rock behind him.']}),
  M('trap','Set a trap','The next one who comes for you steps into it',{cd:2,self:'trap',go:['You put a trap on the ground in front of you and push some dirt over it.']}),
  M('mark','Call out a weak spot','Every hit on him hurts more from now on',{cd:1,mark:true,go:['“His left knee!” you shout. He looks down at his left knee.','You watch how he moves. He is hiding something on his right side, and now everybody knows it.']}),
  M('rain','Three arrows at once','Hits everybody',{lvl:3,cd:2,die:6,plus:0,need:9,all:true,hit:['You put three arrows on the string at the same time. Your teacher told you never to do that.'],miss:['Three arrows fly in three wrong directions.']})],
 Mage:[
  M('fire','Fire','Strong, but it can bite back',{die:10,plus:1,need:8,burn:true,hit:['Fire jumps out of your hand and holds on to him.','You say one word, and his sleeve is burning.','For a moment, the whole place is as bright as day.'],miss:['The fire goes out halfway. There is a smell of burned hair, and it is yours.','You say the word wrong. A small cloud comes out of your hand.']}),
  M('frost','Frost','He freezes and loses his turn',{die:6,plus:0,need:7,stun:true,cd:1,hit:['Ice grows up from the ground and holds his feet.','You breathe out, and his weapon freezes to his hand.'],miss:['It gets a little colder. That is all.']}),
  M('ward','Magic shield','It catches the next hits for you',{cd:2,self:'ward',go:['You draw a circle into the air, and it stays there.']}),
  M('bolt','Lightning','The strongest spell you know, and the hardest one',{lvl:3,cd:2,die:12,plus:3,need:11,hit:['Your hair stands up. Then there is a very loud, very white line between you and him.'],miss:['The lightning hits the ceiling. Everybody looks up, and then at you.']})],
 Artificer:[
  M('bomb','Throw a bomb','Hits everybody',{die:6,plus:1,need:6,all:true,cd:1,hit:['It rolls between their feet. They look down. That was the plan.','You count to two, because three is too late.'],miss:['It rolls away and goes off behind a rock. The rock is very dead.']}),
  M('wrench','Hit him with your wrench','Not pretty, but it works',{die:6,plus:1,need:7,hit:['It is made for screws, but it also works for this.','You hit him where the armor is held together. Something falls off.'],miss:['You hit his shield, and now you know exactly how it was made.']}),
  M('build','Build a small helper','It fights for you until it breaks',{once:true,build:true,go:['You put four parts together and wind it up. It stands up on two short legs, and it is angry at everybody except you.']}),
  M('net','Throw a net','Two of them lose their turn',{lvl:3,cd:2,net:true,go:['The net opens in the air, exactly the way you drew it on paper.']})],
 Merchant:[
  M('bag','Swing your coin bag','It is heavier than it looks',{die:6,plus:1,need:7,hit:['You always knew that money is powerful.','He looks at the bag. The bag looks at him. Then it gets there.','A few coins fall out, and he makes the mistake of looking down.'],miss:['You miss, and a coin rolls away. You try not to look at it.']}),
  M('bribe','Bribe one of them · 10 gold','He takes the money and leaves',{cost:10,cd:1,bribe:true,need:8,go:['You hold up a small bag and shake it. It makes a lovely sound.']}),
  M('hire','Pay for a fighter · 15 gold','Somebody fights for you',{cost:15,once:true,hire:true,go:['You whistle. One of the warriors from the village steps out behind you. He has followed you, because he knows that you pay well.']}),
  M('talk','Make them fight each other','One of them hits another one',{lvl:3,cd:2,confuse:true,need:8,go:['“Do you know what he says about you?” you ask one of them, and you point at another one.']})]
};
export const known=(cls,level)=>(MOVES[cls]||MOVES.Warrior).filter(m=>!m.lvl||level>=m.lvl);
const ORCS=[{name:'the big orc',die:8,hp:4},{name:'the orc with one ear',die:6,hp:1},{name:'the small orc',die:4,hp:-2,shy:true},{name:'the orc with the red nose',die:6,hp:0},{name:'the old orc',die:6,hp:-1}];
const DEAD=[{name:'the tall one',die:6,hp:1},{name:'the one with the helmet',die:4,hp:3},{name:'the one without a shoe',die:4,hp:0},{name:'the one with the long hair',die:4,hp:-1}];
export function makeFight(s,{kind,n,friends=[],next,near=2}){
 const L=s.player.level,base=5+Math.floor(L*.75),list=kind==='undead'?DEAD:ORCS;
 const f={kind,near,next,r:0,cd:{},once:{},flag:{},total:n,dead:0,fled:0,friends:friends.map(x=>({...x})),foes:Array.from({length:n},(_,i)=>{const t=list[i%list.length],hp=base+t.hp;return {name:t.name,die:t.die,shy:!!t.shy,hp,max:hp,plus:Math.floor(L/5),plan:'hit'};})};
 return f;
}
const alive=f=>f.foes.filter(x=>x.hp>0&&!x.gone);
const look=x=>{const p=x.hp/x.max;return p>=1?'not hurt':p>.6?'a little hurt':p>.3?'badly hurt':'almost down';};
const PLAN={hit:'He is coming for you',big:'He is about to hit very hard',run:'He is looking for a way out',wait:'He cannot get to you yet',stun:'He cannot move'};
const planOf=(f,x)=>x.plan==='friend'?`He is going for ${f.friends.find(a=>a.hp>0)?.name||'you'}`:PLAN[x.plan];
export function plans(f,r){
 let close=0;for(const x of alive(f)){
  if(x.stun){x.plan='stun';close++;continue;}
  const scared=f.kind==='orc'&&f.r>0&&(f.dead+f.fled>=f.total/2||x.hp/x.max<=.35||x.shy&&f.dead>0);
  if(scared&&r(100)<=30){x.plan='run';continue;}
  if(close>=f.near){x.plan='wait';continue;}close++;
  const pal=f.friends.some(a=>a.hp>0);x.plan=x.plan!=='big'&&f.r>0&&r(100)<=25?'big':pal&&r(100)<=38?'friend':'hit';
 }
}
export function view(s){
 const f=s.fight,p=s.player,list=known(p.className||s.identity.className,p.level);
 return {type:'fight',foes:f.foes.map((x,i)=>({i,name:cap(x.name),x})).filter(o=>o.x.hp>0&&!o.x.gone).map(o=>({i:o.i,name:o.name,state:look(o.x),plan:planOf(f,o.x),danger:o.x.plan==='big',marked:!!o.x.mark})),
  friends:f.friends.filter(a=>a.hp>0).map(a=>({name:cap(a.name),state:look(a)})),
  moves:list.map(m=>({id:m.id,label:m.label,note:m.note,die:m.die?(m.times>1?m.times:'')+'d'+m.die:'',target:!!(m.die&&!m.all||m.mark||m.bribe),wait:f.once[m.id]?'Only once in a fight':(f.cd[m.id]||0)>0?`Ready again in ${f.cd[m.id]===1?'one turn':'two turns'}`:m.cost&&p.gold<m.cost?'Not enough gold':''})),
  items:[...(p.hp<p.maxHp&&p.items.minor>0?[{id:'minor',label:'Drink a healing potion · '+p.items.minor+' left'}]:[]),...(p.hp<p.maxHp&&p.items.greater>0?[{id:'greater',label:'Drink the wizard’s potion · '+p.items.greater+' left'}]:[])],
  flee:'Run away'};
}
const DOWN={orc:['He falls down, and he does not get up again.','He sits down against the wall, and he stays there.','He drops his weapon first, and then he drops too.'],undead:['He falls apart, and this time he stays that way.','He lies down as if he were very tired.']};
const HURT={orc:{'badly hurt':['He goes down on one knee, and he gets up again.','He is breathing hard now.'],'almost down':['He can hardly stand.','He is holding on to the wall.']},undead:{'badly hurt':['He has one arm less now, and he does not care.'],'almost down':['There is not much left of him, but he keeps coming.']}};
// One full round. Returns the beats: short lines with the dice that belong to them.
export function round(s,w,c,id,target,r){
 const f=s.fight,p=s.player,cls=s.identity.className,beats=[],beat=(side,text,dice=[],x={})=>beats.push({side,text:text.replace(/ +/g,' ').trim(),dice,hp:p.hp,...x});
 const damage=(x,n)=>{const was=look(x);x.hp=Math.max(0,x.hp-n);if(x.hp<=0){f.dead++;return ' '+pick(DOWN[f.kind],r);}const l=HURT[f.kind][look(x)];return l&&look(x)!==was?' '+pick(l,r):'';};
 const roll=(die,crit)=>{const a=r(die),b=crit?r(die):0;return {n:a+b,dice:crit?[{d:die,v:a},{d:die,v:b}]:[{d:die,v:a}]};};
 f.flag={ward:f.flag.ward||0,trap:f.flag.trap,power:f.flag.power,sure:f.flag.sure};
 if(id==='i:minor'||id==='i:greater'){const k=id.slice(2);if(!(p.items[k]>0))throw Error('You do not have that.');p.items[k]--;p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+6);beat('you',k==='greater'?'You drink the wizard’s potion. It tastes like a thunderstorm, and nothing hurts anymore.':'You drink the potion with one hand and keep the other one up. It helps.');}
 else{
  const m=known(cls,p.level).find(x=>x.id===id);if(!m||f.once[id]||f.cd[id]>0||m.cost&&p.gold<m.cost)throw Error('You cannot do that right now.');
  if(m.cd)f.cd[id]=m.cd+1;if(m.once)f.once[id]=true;if(m.cost)p.gold-=m.cost;
  let x=f.foes[target];if(!x||x.hp<=0||x.gone)x=alive(f)[0];
  const better=m2=>m2-(p.gear.weapon?1:0)-Math.min(2,Math.floor(p.level/4));
  if(m.die){
   const goals=m.all?alive(f).slice(0,f.near+1):[x];
   for(let i=0;i<(m.times||1);i++)for(const [j,g] of goals.entries()){
    let y=g;if(y.hp<=0||y.gone){y=alive(f)[0];if(!y)break;}
    const die=r(20),power=f.flag.power,sure=f.flag.sure,crit=die===20,ok=sure&&die!==1||crit||die!==1&&die>=better(m.need),lead=m.all&&j>0?'':pick(ok?m.hit:m.miss,r)+' ';f.flag.sure=false;
    if(!ok){if(die===1){const h=Math.min(p.hp-1,m.burn?r(4):r(2));p.hp-=Math.max(0,h);beat('bad',lead+(m.burn?'The fire comes back to you, and you burn your hand.':pick(['And you trip over your own feet. That hurts.','And you hit your own knee. Nobody saw it. Everybody saw it.'],r)),[{d:20,v:die}],{shake:h>0});}
     else beat('miss',lead+(m.all?`${cap(y.name)} gets away from it.`:''),[{d:20,v:die}]);if(m.all&&j===0&&die===1)break;continue;}
    f.flag.power=false;const d=roll(m.die,crit),e=y.mark?roll(6):null,n=(d.n+m.plus+(p.gear.weapon&&['Warrior','Rogue','Ranger'].includes(cls)?1:0)+Math.floor(p.level/4)+(e?e.n:0))*(power?2:1);
    if(m.stun&&y.hp-n>0){y.stun=1;y.plan='stun';}
    const after=damage(y,n);beat('you',lead+(crit?'It could not have been better. ':'')+(m.all?`It gets ${y.name}.`:'')+(m.stun&&y.hp>0?` ${cap(y.name)} cannot do anything for a moment.`:after),[{d:20,v:die},...d.dice,...(e?e.dice:[])],{big:crit||n>=10,shake:crit});
   }
  }else if(m.self){beat('you',pick(m.go,r));f.flag[m.self]=m.self==='ward'?5+p.level:true;if(m.self==='shield')f.flag.power=true;if(m.self==='vanish')f.flag.sure=true;}
  else if(m.mark){x.mark=true;beat('you',pick(m.go,r));}
  else if(m.build||m.hire){f.friends.unshift(m.build?{k:'helper',name:'your small helper',hp:6+p.level,max:6+p.level,die:4}:{k:'hired',name:'the warrior you paid',hp:9+p.level,max:9+p.level,die:8});beat('you',pick(m.go,r));}
  else if(m.net){const l=alive(f).slice(0,2);for(const y of l){y.stun=1;y.plan='stun';}beat('you',pick(m.go,r)+` ${l.map((y,i)=>i?y.name:cap(y.name)).join(' and ')} ${l.length>1?'are':'is'} stuck in it.`);}
  else if(m.bribe||m.confuse){
   const die=r(20),l=alive(f);if(m.bribe&&f.kind==='undead'){beat('miss',pick(m.go,r)+' The undead do not care about gold. You really should have known that.');}
   else if(die!==1&&(die===20||die>=better(m.need)+(m.bribe&&x.name==='the big orc'?3:0))){
    if(m.bribe){x.gone=true;f.fled++;beat('you',pick(m.go,r)+` ${cap(x.name)} looks at the bag, and then at his friends. He takes it and walks away.`,[{d:20,v:die}]);}
    else if(l.length<2)beat('miss','You start to say something about his friends, but he does not have any left.',[{d:20,v:die}]);
    else{const [a,b]=l,d=roll(a.die,die===20);a.stun=1;a.plan='stun';const after=damage(b,d.n+2);beat('you',pick(m.go,r)+` ${cap(a.name)} turns around and hits ${b.name}.`+after,[{d:20,v:die},...d.dice],{big:true});}}
   else beat('miss',pick(m.go,r)+(m.bribe?' He takes the bag. And he stays.':' They look at each other, and they do not believe you.'),[{d:20,v:die}]);
  }
 }
 // Friends act on their own.
 for(const a of f.friends){const l=alive(f);if(a.hp<=0||!l.length)continue;const x=a.k==='miners'?l[0]:a.k==='orc'?[...l].sort((u,v)=>v.hp-u.hp)[0]:l[r(l.length)-1],die=r(20);
  if(die<(a.need||10)){beat('miss',{miners:pick(['The miners all swing at the same time, and they hit each other’s pickaxes.','The miners try to help, but they are standing in each other’s way.','A pickaxe flies past your ear. “Sorry!” shouts one of the miners.'],r),helper:'Your small helper runs into a wall. It is angry at the wall now.',orc:pick(['The orc next to you swings his club, and he almost hits you.','The orc next to you misses. He pretends that he wanted to do that.'],r),hired:'The warrior you paid misses. “That one was for free,” he says.'}[a.k],[{d:20,v:die}]);continue;}
  const d=roll(a.die,die===20),e=x.mark?roll(6):null,after=damage(x,d.n+(a.plus||0)+(e?e.n:0));beat('friend',{miners:pick([`The miners stay close together and hit ${x.name} from three sides.`,`“That is for my lamp!” shouts one of the miners, and he hits ${x.name}.`,`One miner points up, ${x.name} looks up, and the other three hit him.`],r),helper:pick([`Your small helper bites ${x.name} in the leg.`,`Your small helper runs into ${x.name} as fast as it can.`],r),orc:pick([`The orc next to you hits ${x.name} and shouts something. It is probably rude.`,`The orc next to you picks up a rock that you could never lift, and he throws it at ${x.name}.`,`The orc next to you hits ${x.name}. Then he looks at you, to see if you were watching.`],r),hired:`The warrior you paid hits ${x.name} without saying a word.`}[a.k]+after,[{d:20,v:die},...d.dice,...(e?e.dice:[])],{big:die===20});}
 // Now the enemies.
 for(const x of [...alive(f)]){
  if(x.hp<=0||x.gone||p.hp<=0)continue;
  if(x.stun){x.stun=0;continue;}if(x.plan==='wait')continue;
  if(x.plan==='run'){x.gone=true;f.fled++;beat('friend',`${cap(x.name)} ${pick(['has seen enough. He runs past you, and he does not look back.','drops his weapon and runs.','says something about his mother, and then he is gone.'],r)}`);continue;}
  const pal=x.plan==='friend'&&!f.flag.taunt?f.friends.find(a=>a.hp>0):null;
  if(!pal&&f.flag.vanish){beat('miss',`${cap(x.name)} ${pick(['looks for you everywhere, and he does not find you.','hits the place where you were a second ago.'],r)}`);continue;}
  if(!pal&&f.flag.trap){f.flag.trap=false;const d=roll(8),after=damage(x,d.n+2);beat('you',`${cap(x.name)} runs at you and steps right into your trap.`+after,d.dice,{big:true});continue;}
  const big=x.plan==='big',die=r(20),need=10+(big?1:0)+(!pal&&p.gear.armor?1:0)+(!pal&&f.flag.taunt?4:0);
  if(die!==20&&(die===1||die<need)){beat('miss',pal?`${cap(x.name)} runs at ${pal.name}, but ${pal.k==='miners'?'they see him coming.':'he does not hit anything.'}`:cap(x.name)+' '+pick(big?['swings with both hands. You step to the side, and the ground gets it instead.']:['swings, and you jump back just in time.','hits the wall next to your head.','tries to hit you, but you are faster.'],r),[{d:20,v:die}]);continue;}
  const d=roll(x.die,die===20||big);let n=d.n+x.plus;
  if(pal){pal.hp=Math.max(0,pal.hp-n);const down=pal.hp<=0;if(pal.k==='miners'&&(down||pal.hp<pal.max/2)&&c)c.hurt='fight';
   beat('bad',`${cap(x.name)} hits ${pal.k==='miners'?'one of the miners':pal.name}.`+(down?{miners:' The others pull him away, and all of them move back. They cannot help you anymore.',helper:' It falls into four parts.',orc:' He falls against the wall. He is alive, but he is done.',hired:' “You did not pay me enough for this,” he says, and he sits down.'}[pal.k]:''),[{d:20,v:die},...d.dice],{shake:down});continue;}
  if(f.flag.shield)n=Math.floor(n/2);n=Math.max(1,n-(p.gear.armor?1:0)-(cls==='Warrior'?1:0));let ward='';
  if(f.flag.ward>0){const q=Math.min(n,f.flag.ward);f.flag.ward-=q;n-=q;ward=f.flag.ward>0?' Your magic shield catches it.':' Your magic shield breaks.';}
  p.hp=Math.max(0,p.hp-n);beat(n?'bad':'miss',`${cap(x.name)} ${n?pick(big?['hits you with both hands. For a moment, you do not know where up is.']:die===20?['hits you exactly where it hurts the most.']:n<=2?['gets you, but not very hard.','hits your arm.']:['hits you in the ribs.','hits you hard on the shoulder.','gets past your weapon and hits you.'],r):'hits you.'}${ward}${f.flag.shield&&n?' Your shield takes most of it.':''}`,[{d:20,v:die},...d.dice],{shake:n>=4,big:n>=6});
 }
 f.r++;for(const k of Object.keys(f.cd))if(f.cd[k]>0)f.cd[k]--;const over=p.hp<=0?'lost':!alive(f).length?'won':null;if(!over)plans(f,r);
 return {beats,over};
}
// Running always works, but one of them gets a last hit.
export function runAway(s,r){const f=s.fight,p=s.player,x=alive(f).find(y=>!y.stun),beats=[];if(x){const d=r(x.die),n=Math.max(1,d-(p.gear.armor?1:0));p.hp=Math.max(1,p.hp-n);beats.push({side:'bad',text:`You turn around and run. ${cap(x.name)} hits you in the back before you are gone.`,dice:[{d:x.die,v:d}],hp:p.hp,shake:true});}else beats.push({side:'miss',text:'You turn around and run, and nobody can follow you.',dice:[],hp:p.hp});return beats;}
export function settle(w,f){if(f.kind==='orc')kill(w,f.dead);else w.undead=Math.max(0,w.undead-f.dead);}

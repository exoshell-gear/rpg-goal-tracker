// The dead. Whoever dies lies where they fell. Somebody buries them, or some of them get up again, a few every night.
// They do not know that they are dead. They only want to go home, and whoever stands in their way gets hurt.
import {num,log,mood,chance,int,battlefield} from './sim.js';
import {out,send,whereIs,nearest} from './roads.js';
import {partOf,inVillage,MAP} from './places.js';
const N=n=>num(n).toLowerCase(),cap=t=>t[0].toUpperCase()+t.slice(1),HOME='Briarwatch',CAMP='The orc camp',far=p=>Math.hypot(p.x,p.y);
export const RISE=.22,NIGHTS=3;
// Every few days, warriors from another town are on their way to help the village, and the orc king’s army is waiting for them.
// They are not from here, so the village does not lose its own people. But their dead lie where they fell, and nobody dares to go there.
export function clash(w){
 if(w.tick%24!==20||w.tick<(w.nextClash??0))return;w.nextClash=w.tick+int(w,72,120);
 const us=int(w,10,16),orc=int(w,11,19);fallen(w,us,'us');fallen(w,orc,'orc');w.bodies.at(-1).far=true;battlefield(w,int(w,1,3));mood(w,-1);
 log(w,'bad',`Warriors from another town were on their way to Briarwatch. The army of the orc king found them on the old battlefield. ${num(us)} warriors and ${N(orc)} orcs are dead, and nobody dares to bury them.`);
}
// How many of the dead are walking to the village, and how bad that is.
export const nearVillage=w=>{const n=groups(w).filter(p=>p.who!=='orc').reduce((k,p)=>k+p.n,0);return {n,level:n>=6?'high':n>=3?'some':n?'low':'none'};};
export const groups=w=>out(w).filter(p=>p.k==='undead'&&p.n>0);
const count=w=>w.undead=groups(w).reduce((n,p)=>n+p.n,0);
export function fallen(w,n,side='us',at='The battlefield'){if(!(n>0))return;const p=MAP[at]||at,l=w.bodies??=[];let b=l.find(b=>Math.hypot(b.x-p.x,b.y-p.y)<.3&&w.tick-b.t<12);if(!b)l.push(b={x:p.x,y:p.y,us:0,orc:0,t:w.tick});b[side]+=n;if(l.length>12)l.shift();}
export function lay(w,n){for(const p of groups(w)){const k=Math.min(n,p.n);p.n-=k;n-=k;if(n<=0)break;}w.out=out(w).filter(p=>p.k!=='undead'||p.n>0);count(w);}
// Worlds from before the dead were real only had a number.
const wake=w=>{const have=groups(w).reduce((n,p)=>n+p.n,0);if((w.undead||0)>have)send(w,'undead',Math.min(14,w.undead-have),'The battlefield',[HOME],{night:true,who:'us'});};
// Everything that has to do with the dead, once an hour.
export function deadHour(w){
 const h=w.tick%24;clash(w);if(w.graves>0){fallen(w,Math.min(12,w.graves));w.graves=0;}
 wake(w);
 for(const p of groups(w)){if(p.until&&(p.n>=3||w.tick>=p.until))p.until=0;p.wait=p.until?2:0;p.who??=p.path?.at(-1)===CAMP?'orc':'us';p.night=true;if(p.back||!p.path?.length||![HOME,CAMP].includes(p.path.at(-1))){p.back=false;p.path=[p.who==='orc'?CAMP:HOME];}}
 count(w);w.bodies??=[];
 if(h===10)for(const b of [...w.bodies]){const home=far(b)<.6;if(!home&&!(w.warriors>=8&&w.mood>=30&&chance(w,b.us+b.orc>8?.08:.35)))continue;w.bodies=w.bodies.filter(x=>x!==b);if(!home&&b.us>0)log(w,'info',`People from the village went out and buried the dead ${whereIs(b)}.`);}
 if(h===21)for(const b of [...w.bodies]){if(w.tick-b.t<20)continue;b.nights=(b.nights||0)+1;if(b.nights>=NIGHTS)w.bodies=w.bodies.filter(x=>x!==b);
  for(const side of ['us','orc']){let n=0;for(let i=0;i<b[side];i++)if(chance(w,side==='orc'?RISE*.3:RISE))n++;if(!n)continue;b[side]-=n;
   // They do not like to walk alone. They stand where they fell until there are three of them, or until they are tired of waiting.
   const g=groups(w).find(p=>p.who===side&&p.until&&!!p.far===(side==='us'&&!!b.far));if(g){g.n+=n;g.x=b.x;g.y=b.y;}else send(w,'undead',n,{x:b.x,y:b.y},[side==='us'?HOME:CAMP],{night:true,who:side,until:w.tick+30,...(side==='us'&&b.far?{far:true}:{})});
   log(w,side==='us'?'bad':'info',side==='us'&&b.far?`${n===1?'One of the dead warriors':num(n)+' of the dead warriors'} ${whereIs(b)} ${n===1?'has':'have'} stood up. ${n===1?'He was':'They were'} on the way to Briarwatch, and ${n===1?'he still is':'they still are'}.`:side==='us'?`${n===1?'One of the dead warriors':num(n)+' of the dead warriors'} ${whereIs(b)} ${n===1?'has':'have'} stood up. ${n===1?'He wants':'They want'} to go home.`:`${n===1?'A dead orc':num(n)+' dead orcs'} ${n===1?'has':'have'} stood up ${whereIs(b)}. ${n===1?'He wants':'They want'} to go back to the orc camp.`);}}
 count(w);
}
// Bodies that nobody has buried yet, close to a place where a player is walking.
export const bodiesNear=(w,at)=>{const m=MAP[at];return m&&(w.bodies||[]).find(b=>b.us+b.orc>0&&Math.hypot(b.x-m.x,b.y-m.y)<.45);};
export const bury=(w,b)=>{w.bodies=w.bodies.filter(x=>x!==b);mood(w,1);log(w,'good',`A stranger buried the dead ${whereIs(b)}.`);};

// The quest. There is no script: a real group is really walking toward the village.
const coming=w=>(wake(w),groups(w)).filter(p=>p.who!=='orc'&&p.n>=1&&far(p)>.12).sort((a,b)=>far(a)-far(b))[0];
const mine=(w,c)=>groups(w).find(p=>p.id===c.pid);
const at=p=>nearest(p)==='Briarwatch'?'The farms':nearest(p);
const front=(c,f)=>{c.front=f;c.did=[];c.stage=f==='grab'?'danger':'live';};
const gone=(w,p,c)=>{c.laid=(c.laid||0)+p.n;p.n=0;lay(w,0);};
const see=(w,s,c)=>{const p=mine(w,c);front(c,'see');return p.n===1?[`One of the undead is walking toward you, and he is very slow. ${p.far?'His armor is not from here.':'He is wearing the armor of the village.'}`,'He does not look at you.']:[`${num(p.n)} undead are walking toward you, very slowly, side by side. ${p.far?'Their armor is not from here. They wanted to help this village.':'They are wearing the armor of the village.'}`,'None of them looks at you.'];};
const grab=(c,t)=>{front(c,'grab');return [t,'One of them takes your arm. His hand is as cold as ice, and he does not let go.'];};
const S=(id,label,where,win,x={})=>({id,label,how:'wits',tier:0,at:where,go:'',win,sure:true,...x}),R=(id,label,how,tier,where,go,win,lose,x={})=>({id,label,how,tier,at:where,go,win,lose,...x});
const over=(c,e)=>{c.ending=e;};
export function deadActions(w,s,c){
 const p=mine(w,c),here=s.pos||HOME,f=c.front||'none',l=[],did=c.did||[],away=!inVillage(here);if(p)p.busy=w.tick;
 if(!p)return [S('leave','Go home',HOME,()=>{over(c,'gone');return 'There is nobody here anymore. Somebody else was faster than you.';})];
 const fight=()=>({kind:'undead',n:Math.min(4,p.n),friends:c.men&&p.n>1?[{k:'men',name:'the warriors',many:true,n:3}]:c.front==='gate'&&p.n>1?[{k:'men',name:'the guards',many:true,n:4}]:[]});
 const F=S('fight',p.n===1?'Fight him':p.n>4?'Fight the undead':`Fight the ${N(p.n)} undead`,here,'',{go:p.n>4?'You step in front of four of them. The others walk on as if nothing had happened.':'',fight});
 if(f==='none'){
  l.push(S('goto',p.n===1?'Go and meet him on the road':'Go and meet them on the road',at(p),()=>see(w,s,c)));
  if(!c.men&&w.warriors>=12)l.push(S('men','Ask Mara for a few warriors',HOME,()=>{c.men=true;return [away?'You walk back to the village.':'','“I can give you three,” says Mara. '+(p.far?'“They were waiting for these men,” she says.':'“They knew some of them.” She does not say anything else.')];}));
  l.push(S('gate','Wait for them at the village gate','The village gate',()=>{front(c,'gate');return ['In the middle of the night, they stop in front of the closed gate. They do not shout, and they do not climb.','One of them lifts his hand, and he knocks.'];},{go:()=>partOf(w)==='Night'?'You stand on the wall with the guards.':'You stand on the wall with the guards and wait until it is dark.'}));
 }
 if(f==='see'||f==='gate'){
  l.push(F);
  if(!did.includes('home'))l.push(R('home',p.n===1?'Tell him that he is home':'Tell them that they are home','presence',1,here,'You put down your weapon. “You are home,” you say. “You can sleep now.”',()=>{gone(w,p,c);over(c,'rest');return [p.n===1?'He stops.':'They stop. For the first time, they look at you.','Then they lie down in the grass, one after the other, like people after a very long day. They do not get up again.'];},()=>{c.did.push('home');return grab(c,'They walk on as if you had not said anything.');}));
  if(f==='see'){
   l.push(R('lamp','Lead them away with a lamp','wits',0,here,'You light your lamp, and you walk away from the village.',()=>{gone(w,p,c);over(c,'lamp');return ['They follow the light. You hang the lamp on a tree far away and leave.','They stand around it and wait for somebody to open the door. When the lamp goes out a few nights later, only bones are lying there.'];},()=>grab(c,'The wind blows out your lamp, and you are standing in the dark between them.')));
   l.push(R('pit','Dig a hole in the road','might',1,here,'They are slow, so you have some time. You dig as fast as you can.',()=>{gone(w,p,c);over(c,'pit');return 'They do not walk around the hole. They only know one way, and it goes straight ahead. All of them fall in, and you fill the hole with earth.';},()=>grab(c,'You are still standing in the hole when they reach you.')));}
 }
 if(f==='grab'){
  l.push(F);
  if(!did.includes('pull'))l.push(R('pull','Pull your arm free','might',0,here,'You pull as hard as you can.',()=>['You are free. They walk on as if you had never been there.',...see(w,s,c)],()=>{c.did.push('pull');return 'He pulls too, and he is stronger than you. It feels like your arm is coming off.';},{harm:1}));
  l.push(R('still','Go with him for a while','presence',0,here,'You stop fighting it, and you walk next to him. He holds on to you like a child.',()=>['After a while, his fingers open. You think that he has forgotten why he took your arm.',...see(w,s,c)],()=>{c.did.push('still');return 'His hand gets tighter, and you cannot feel your fingers anymore.';},{harm:1,hide:did.includes('still')}));
 }
 return l.filter(a=>!a.hide);
}
export function deadFought(w,s,c){
 const p=mine(w,c);if(!p||p.n<=0){over(c,'dead');return ['They are lying still now, and this time they will not get up again. You bury all of them.'];}
 if(c.front==='gate'){front(c,'gate');return [`The others are still standing in front of the gate. There ${p.n===1?'is one':'are '+N(p.n)} left, and somebody knocks again.`];}
 front(c,'see');return [`The others have not even looked at the fight. ${p.n===1?'One of them is':num(p.n)+' of them are'} still walking to the village.`];
}
export const DEADQ={who:'mara',title:'They are coming home',goal:'Stop the undead before they reach the village',gold:50,xp:110,live:true,noLeave:['danger'],stages:{},actions:deadActions,fought:deadFought,
 when:w=>!!coming(w),weight:()=>12,ask:['Stop the undead','“The dead are walking home!” shouts a guard.'],still:(w,s,c)=>!!mine(w,c),
 start:(w,s,c)=>{const p=coming(w)||groups(w)[0];c.live=1;c.front='none';c.stage='live';c.did=[];c.who='mara';if(p)p.until=0;c.pid=p?.id;},
 open:(w,s,c)=>{const p=mine(w,c),n=p?.n||3;if(p?.far)return [`“${n===1?'A warrior':cap(N(n))+' warriors'} from another town wanted to help us, but the orcs were faster,” she says. “${n===1?'He is':'They are'} dead, and ${n===1?'he is':'they are'} still on the way to us. Please stop ${n===1?'him':'them'} before ${n===1?'he is':'they are'} here. I will pay you 50 gold.”`];return [`“A guard has seen ${n===1?'one':N(n)} of our dead ${p?whereIs(p):'on the road'},” she says. “They are walking home. They always come home, and they never know us. Please stop them before they are here. I will pay you 50 gold.”`];},
 before:'walking home at night',after:(w,s,c)=>c.ending==='lamp'?'waiting at a lamp':'resting in peace',
 fail:w=>coming(w)?'The undead are still walking, and nobody has stopped them.':'',
 done:(w,s,c)=>{mood(w,c.ending==='gone'?1:7);log(w,'good',c.ending==='rest'?'A stranger told the dead that they were home, and they lay down.':c.ending==='lamp'?'A stranger led the undead away from the village with a lamp.':'A stranger stopped the undead before they reached the village.');},
 end:(w,s,c)=>c.ending==='gone'?'Mara gives you the gold anyway. “You went,” she says.':c.ending==='rest'?'You tell Mara what you said to them. She turns around and looks out of the window for a long time. “Thank you,” she says.':c.ending==='lamp'?'“And they are still standing there?” asks Mara. You nod. “I would have done the same,” she says, but she does not look happy.':'Mara has a list of names. She crosses out a few of them, very slowly.',
 over:'The undead are gone. Somebody was faster than you.'};

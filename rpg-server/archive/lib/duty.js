// What everybody out there is doing, day and night. Warriors walk to a post, take over from the others, fight, and walk home. Orcs do the same from their side.
// Three warriors take food to the dragon twice a day. If they do not come back, nobody knows why, until somebody goes and looks.
// Nothing here is written in advance. It only says who leaves, where to, and what they do with what they find.
import {MAP} from './spots.js';
import {hunt} from './herds.js';
import {out,send,nearest,whereIs,orcsAtHome} from './roads.js';
import {log,num,mood,chance,int,grave,freeCaptive} from './sim.js';
const HOME='Briarwatch',CAMP='The orc camp',N=n=>num(n).toLowerCase(),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const POSTS=['The battlefield','The old bridge','The woods','The mountain road','The mine','The farms','The old mine shaft'];
// Warriors who are in the village right now.
export const atHome=w=>Math.max(0,w.warriors-out(w).filter(p=>['patrol','chase','attack','search'].includes(p.k)).reduce((n,p)=>n+p.n,0));
export const guards=(w,place)=>out(w).filter(p=>p.k==='patrol'&&p.post===place&&p.here).reduce((n,p)=>n+p.n,0);
const own=(w,k)=>out(w).find(p=>p.k==='search'&&p.for===k);
// Every post gets new people twice a day, but never all of them at the same time, so there is always somebody on the road.
export function shifts(w){
 const h=w.tick%24;
 POSTS.forEach((post,i)=>{if((h-i*2+24)%12&&!(post==='The battlefield'&&(h-6+24)%12===0))return;const free=atHome(w)-6,near=w.worry==={'The farms':'farms','The mine':'mine','The mountain road':'road'}[post]?1:0,n=Math.min(free,post==='The battlefield'?5+(free>18?3:free>12?1:0):3+near);if(n>=2)send(w,'patrol',n,HOME,[post],{post,stay:26});});
 w.posts={walls:atHome(w),farms:guards(w,'The farms'),mine:guards(w,'The mine'),road:guards(w,'The mountain road')};
}
// The new ones have arrived, so the old ones can go home.
export function relieve(w,p){for(const q of out(w))if(q!==p&&q.k==='patrol'&&q.post===p.post&&q.here){q.here=false;q.wait=0;}p.here=true;if(p.post==='The mine'&&w.mine.afraid&&w.tick-w.mine.since>=24){w.mine.afraid=false;log(w,'good','There are enough warriors at the mine again, so the miners went back to work.');}}
// Which way the orcs walk. They do not like to walk past the walls of the village.
const PATH={'The old bridge':['The old bridge'],'The woods':['The woods'],'The mountain road':['The woods','The mountain road'],'The mine':['The woods','The mountain road','The hills','The mine'],'The old mine shaft':['The south road','The old mine shaft'],'The hills':['The woods','The mountain road','The hills'],'The river':['The woods','The mountain road','The river'],'The battlefield':['The battlefield']};
export const path=to=>[...PATH[to]];
// The two armies meet on the battlefield. Everything else is a small group that tries something.
const AIM=[['The battlefield',12],['The woods',4],['The old bridge',2],['The mountain road',7],['The old mine shaft',2],['The mine',1.6],['The hills',1],['The river',1]];
export function orcWaves(w){
 if(w.tick%3!==1||w.truce>w.tick)return;
 for(let i=0;i<(orcsAtHome(w)>18?2:1);i++){const free=orcsAtHome(w)-6;if(free<2)return;
  const l=AIM;let r=int(w,1,1000)/1000*l.reduce((a,b)=>a+b[1],0),to=l[0][0];for(const [k,v] of l){r-=v;if(r<=0){to=k;break;}}
  send(w,'hunt',Math.min(free,to==='The battlefield'?int(w,4,free>16?9:6):int(w,2,free>18?5:4)),CAMP,path(to),{stay:int(w,4,8)});}
}
// ---- The food for the dragon.
export function foodPatrol(w){
 const h=w.tick%24,t=w.team;if(h!==7&&h!==14||t.away||w.closed||w.dragon.full>=94||w.missing&&!w.missing.known)return;
 if(atHome(w)<5){if(!t.none){t.none=true;log(w,'bad','There are not enough warriors left to take food to the dragon.');}return;}
 // Dead orcs do not get up again if somebody eats them.
 const b=(w.bodies||[]).find(b=>b.orc>=2&&!b.far&&Math.hypot(b.x,b.y)<1.3);let cargo;
 if(b){const n=Math.min(4,b.orc);b.orc-=n;cargo={what:`${N(n)} dead orcs`,fill:5*n+2};}
 else{const got=hunt(w,{x:0,y:.4},1.1,.7);if(got)cargo={what:got.one+' they hunted',fill:got.fill};else if(w.cattle>=5){w.cattle--;cargo={what:'a cow',fill:24};}else return;}
 t.none=false;w.warriors-=3;w.team={...t,n:3,hurt:0,fed:false,away:true,failed:false,due:w.tick+7,cargo};send(w,'team',3,HOME,['The mountain road','The mountain']);
}
// Nobody came home. The world knows what happened. The village does not.
export function lost(w,cause,at,by,hurt=0){
 const t=w.team,had=!!t.cargo;w.missing={since:w.tick,due:t.due+2,cause,x:at.x,y:at.y,by:by?.id,hurt,had,known:false,tries:w.missing?.tries||0};
 t.away=false;t.cargo=null;t.lost+=3;t.lastLost=w.tick;t.n=0;t.hurt=0;
}
const TRUTH=m=>({dragon:'The dragon was hungry, and she ate them too.',orcs:'Orcs killed them',griffin:'A griffin came down on them',undead:'The undead got them'})[m.cause]+(m.cause==='dragon'?'':` ${whereIs(m)}.${m.hurt?` ${num(m.hurt)} of them ${m.hurt===1?'is':'are'} still alive and hiding.`:''}`);
function search(w,k,n,path,x={}){const free=atHome(w)-3,m=Math.min(n,free);if(m<2)return null;return send(w,'search',m,HOME,path,{for:k,...x});}
// Did they walk past this place in the last hour?
const passed=(p,q,d)=>{const ax=p.px??p.x,ay=p.py??p.y,L=(p.x-ax)**2+(p.y-ay)**2,t=L?Math.max(0,Math.min(1,((q.x-ax)*(p.x-ax)+(q.y-ay)*(p.y-ay))/L)):0;return Math.hypot(ax+(p.x-ax)*t-q.x,ay+(p.y-ay)*t-q.y)<d;};
const goHome=p=>{p.path=[HOME];p.back=true;p.wait=0;p.stay=0;};
export function missing(w){
 const m=w.missing;if(w.closed&&w.tick-w.closed>48&&w.warriors>=(w.tick-w.closed>120?12:22)){w.closed=0;log(w,'good','Mara opened the road to the dragon again. There are enough warriors now.');}
 if(!m)return;
 if(m.hurt&&w.tick-m.since>40){grave(w,m.hurt,'us',m);m.hurt=0;log(w,'bad','A wounded warrior was hiding and waiting for help. Nobody came in time.');}
 if(!m.known){if(w.tick<m.due)return;m.known=true;m.next=w.tick;w.mystery={cause:m.cause,since:w.tick};mood(w,-3);log(w,'bad','The warriors who took food to the dragon should be home by now. Nobody knows where they are.');w.events.at(-1).s=TRUTH(m);}
 const p=own(w,'team');
 if(!p){if(w.tick<m.next)return;
  if(m.sent){m.tries++;m.sent=false;
   if(m.tries>=2){w.closed=w.tick;w.missing=null;mood(w,-5);log(w,'bad','The second search party has failed too. Mara closed the road to the mountain. Nobody will feed the dragon now.');return;}
   // The next ones come from the farms and the mine, and now those are open.
   for(const q of out(w))if(q.k==='patrol'&&q.here&&['The farms','The mine'].includes(q.post)){q.here=false;q.wait=0;}m.next=w.tick+1;
   log(w,'bad','The search party has failed. Mara called the warriors back from the farms and the mine, and she is sending more of them.');return;}
  const go=search(w,'team',m.tries?8:4,m.y>1.25?['The mountain road','The mountain']:['The mountain road']);if(go){m.sent=true;if(!m.tries)log(w,'info',`Mara sent ${N(go.n)} warriors to look for them.`);}else m.next=w.tick+6;return;}
 if(!passed(p,m,.35))return;
 // They have found the place. What they see is what is really there.
 const b=(w.bodies||[]).find(b=>b.us>0&&dist(b,m)<.35),by=out(w).find(q=>q.id===m.by);w.missing=null;w.mystery=null;goHome(p);
 if(m.cause==='dragon'){if(w.dragon.full<30&&chance(w,.4)){w.warriors-=p.n;log(w,'bad','The search party went up to the dragon, and she was still hungry. None of them came back.');w.missing={...m,known:true,tries:m.tries,sent:true,next:w.tick+8};w.mystery={cause:'dragon',since:w.tick};p.n=0;return;}log(w,'bad','The search party found burned ground and one boot. The dragon ate them.');return;}
 if(m.hurt){p.carry=m.hurt;log(w,'good',`The search party found ${m.hurt===1?'a wounded warrior':N(m.hurt)+' wounded warriors'} ${whereIs(m)}, hiding behind the rocks. They are carrying ${m.hurt===1?'him':'them'} home.`);return;}
 const who={orcs:'Orcs did this',griffin:'There are big feathers everywhere',undead:'They were killed by the dead'}[m.cause];
 if(b){b.us=0;log(w,'info',`The search party found them ${whereIs(m)}. All three are dead. ${who}. They buried them next to the road.`);}
 else log(w,'bad',`The search party found three swords ${whereIs(m)}, and no bodies. ${who}. The dead have already stood up and left.`);
 if(m.cause==='orcs'&&by&&p.n>=4&&chance(w,.4)){p.path=[nearest(by)];p.back=false;p.after=true;log(w,'info','They found the tracks of the orcs, and they are following them.');}
}
// ---- The boy. He is safe in the tower with the wolf, but he cannot get out while the orcs are waiting.
export function trapped(w,met){const n=Math.min(met,Math.max(0,orcsAtHome(w)-2));if(n>0)send(w,'hunt',n,'The battlefield',['The south road','The old watchtower'],{stay:400,boy:true});}
const TOWER={x:-1.2,y:-1.6};
export function boySearch(w){
 if(w.boy.at!=='missing')return;const p=own(w,'boy'),age=w.tick-w.boy.since,orcs=out(w).find(q=>q.boy&&q.n>0);
 if(p){if(passed(p,TOWER,.3)&&!(orcs&&dist(orcs,TOWER)<.45)){freeCaptive(w,'boy');goHome(p);log(w,'good','The warriors found the blacksmith’s boy and the wolf in the old watchtower. They are bringing them home.');}return;}
 if(age>=24&&w.tick>=(w.boy.look||0)){w.boy.look=w.tick+20;const looks=w.boy.looks=(w.boy.looks||0)+1,go=search(w,'boy',looks>1?7:5,looks===1&&chance(w,.5)?['The battlefield','The woods']:['The battlefield','The farms','The old mine shaft','The old watchtower']);
  if(go)log(w,'info',looks===1?`${num(go.n)} warriors went out to look for the blacksmith’s boy.`:'The boy is still missing. More warriors went out to look for him.');}
 if(age>300){freeCaptive(w,'boy');log(w,'good','The blacksmith’s boy and the wolf found their own way home. They were tired and very hungry.');}
}
// ---- The dragon. How she behaves only depends on how full she is.
export function dragonWatch(w){
 const h=w.tick%24,d=w.dragon,f=w.feast;
 if(!f){if(d.full<25&&w.cattle>4&&h>=7&&h<18&&w.weather!=='storm'){w.feast={since:w.tick,eaten:0};mood(w,-6);log(w,'bad','The dragon is so hungry that she flew down to the farms. She is eating the cows, and nobody can stop her.');}return;}
 if(w.wizard.home&&f.eaten>=3&&chance(w,.16)){w.feast=null;d.full=Math.max(d.full,45);d.called=w.tick;log(w,'good',`The wizard heard about it and came to the farms. He talked to the dragon for a while, and she followed him home. She had eaten ${N(f.eaten)} cows.`);return;}
 w.cattle--;f.eaten++;d.full=Math.min(100,d.full+7);
 if(d.full>=62||w.cattle<=3){w.feast=null;log(w,'bad',`The dragon flew back to her mountain. She had eaten ${N(f.eaten)} cows.`);}
}
// A happy dragon loves a good fight. If she sees one, she takes part in it, and she is on our side.
export function dragonHelps(w,orcs,at){
 const d=w.dragon;if(d.full<75||w.feast||w.weather==='storm'||w.tick-(d.flew??-99)<14||!chance(w,nearest(at)==='The battlefield'?.4:.06))return 0;
 d.flew=w.tick;d.to=nearest(at);d.full-=6;return Math.max(1,Math.round(orcs*(chance(w,.5)?1:.6)));
}
// ---- Mara. Once a month she walks to the next town and asks for more warriors. She does not send a letter, because letters can say no.
export function maraTrip(w){
 const m=w.mara??={next:w.tick+int(w,20,60)},h=w.tick%24;
 if(!m.away){if(w.tick>=m.next&&h===8&&w.weather!=='storm'&&!w.missing&&!w.closed&&!w.feast&&w.boy.at==='forge'){m.away=true;m.until=w.tick+12;m.next=w.tick+720+int(w,-60,60);log(w,'info','Mara left for the next town. She wants to ask for more warriors.');}return;}
 if(w.tick>=m.until){m.away=false;const n=int(w,4,8);if(w.help)w.help.n+=n;else w.help={n,due:w.tick+20};log(w,'good',`The next town said yes to Mara. ${num(n)} warriors will follow her to Briarwatch.`);}
}

// Every place in the village is good for one thing. The blacksmith makes you stronger, and Mara listens to what you have seen.
import {has} from './story.js';
import {out,send,SIDE,whereIs} from './roads.js';
import {atHome} from './duty.js';
import {MAP} from './spots.js';
import {nearest} from './roads.js';
import {num,log,mood,foodDays} from './sim.js';
// ---- The blacksmith. Every step costs more, and every step needs iron.
export const MAX_GEAR=5,PRICE={weapon:[40,90,160,260,400],armor:[50,110,190,300,450]},IRON=2;
export const level=(p,k)=>Math.min(MAX_GEAR,Number(p.gear?.[k])||0);
const WORK=[[w=>w.boy.at!=='forge','He looks at the road, and then he goes on hammering.'],[w=>w.wounded>=8,'“Too many of them come back hurt,” he says. “So hold still, I am measuring.”'],[w=>w.war<=40,'“The orc king does not sleep,” he says. “So I do not sleep either.”'],[()=>true,'“Show me your hands,” he says. That is hello.'],[()=>true,'He does not look up. “Sword or armor?” he asks.'],[()=>true,'“You are still alive,” he says. “Good. What do you need?”']];
export function smith(s,w){
 const cold=w.smith.idle||w.smith.iron<IRON,l=WORK.filter(x=>x[0](w)),p=s.player;
 return {line:cold?'The fire is out. “No iron, no work,” he says.':l[(s.hubs||0)%l.length][1],items:['weapon','armor'].map(k=>{const n=level(p,k);return {id:k,name:k==='weapon'?'Weapon':'Armor',level:n,max:MAX_GEAR,does:k==='weapon'?'You hit harder.':'You get hurt less.',price:n<MAX_GEAR?PRICE[k][n]:null,cold};})};
}
export function forge(s,w,k){
 const p=s.player,n=level(p,k),cost=PRICE[k]?.[n];if(cost===undefined)return 'He cannot make it any better than this.';if(w.smith.idle||w.smith.iron<IRON)return 'The blacksmith has no iron, so he cannot work.';if(p.gold<cost)return 'You do not have enough gold for that.';
 p.gold-=cost;w.smith.iron-=IRON;p.gear[k]=n+1;return k==='weapon'?['He sharpens your weapon until it can cut a hair.','He makes your weapon heavier in the right place.','He melts your weapon and makes it again from the start.','He folds the iron a hundred times. You count.','He gives you your weapon and does not say anything. He has never made a better one.'][n]:['He gives you a shirt made of small iron rings.','He puts iron on your shoulders and on your arms.','He makes every piece again, and now it fits.','He closes every hole that a sword could find.','He hits you with his hammer to test it. You do not feel anything.'][n];
}
// ---- Mara. You are out there, and she is not. What you have seen decides where her warriors go.
export const saw=(s,w,l)=>{const k=s.seen??=[];for(const p of l)if(p?.id&&!k.some(x=>x.id===p.id))k.push({id:p.id,t:w.tick});};
const THE=p=>p.replace(/^The /,'the ');
export function toTell(s,w){
 s.seen=(s.seen||[]).filter(x=>w.tick-x.t<14);const at={};
 for(const x of s.seen){const p=out(w).find(p=>p.id===x.id);if(!p||x.told||SIDE[p.k]==='dead'&&!has(s,3)||p.n<1||p.back||!SIDE[p.k]||SIDE[p.k]==='us'||p.k==='band')continue;const key=SIDE[p.k]+'/'+nearest(p);(at[key]??={kind:SIDE[p.k],place:nearest(p),n:0,ids:[]}).n+=p.n;at[key].ids.push(p.id);}
 return Object.values(at).sort((a,b)=>b.n-a.n).slice(0,3);
}
const what=x=>x.kind==='orc'?x.n===1?'the orc':'the '+num(x.n).toLowerCase()+' orcs':x.n===1?'the dead man':'the '+num(x.n).toLowerCase()+' undead';
// On the way home you look around, and you remember what Mara should know.
export function onTheWay(s,w,place){
 const q=MAP[place];if(!q)return '';const l=out(w).filter(p=>['orc','dead'].includes(SIDE[p.k])&&(SIDE[p.k]==='orc'||has(s,3))&&p.k!=='band'&&!p.back&&p.n>0&&!(s.seen||[]).some(x=>x.id===p.id)&&Math.hypot(p.x-q.x,p.y-q.y)<1);if(!l.length)return '';
 saw(s,w,l);const x=toTell(s,w).find(x=>l.some(p=>x.ids.includes(p.id)));return x?`On your way back you saw ${what(x).replace(/^the /,x.n===1?'an ':'').replace('an dead','a dead').replace(/undead$/,'of the undead')} ${whereIs(MAP[x.place])}. Mara should know about that.`:'';
}
const PAY=[['hire','Pay for four new warriors',80,w=>!w.help&&w.warriors<34,w=>{w.help={n:4,due:w.tick+30};log(w,'good','A stranger paid for four new warriors. They are on their way.');return 'She writes a letter before you can change your mind. “They will be here in a day or two,” she says. “If the road is good to them.”';}],
 ['arms','Pay for better weapons for the warriors',50,w=>w.gear<85,w=>{w.gear=Math.min(100,w.gear+18);log(w,'good','A stranger paid for new weapons for the warriors.');return 'She looks at the gold, and then she runs to the smithy herself. “Tonight, everybody gets a sharp sword,” she says.';}],
 ['wall','Pay for repairs on the wall',40,w=>(w.wall||0)<70,w=>{w.wall=Math.min(100,(w.wall||0)+35);mood(w,3);log(w,'good','A stranger paid for repairs on the wall.');return 'An hour later, half of the village is on the wall with hammers and wood. A child writes your name on one of the boards. It is spelled wrong.';}]];
export function hall(s,w){
 const l=toTell(s,w),opts=l.map((x,i)=>['n'+i,`Tell her about ${what(x)} ${whereIs(MAP[x.place])}`]);
 const pay=PAY.filter(p=>p[3](w)&&s.player.gold>=p[2]).slice(0,2).map(p=>[p[0],`${p[1]} · ${p[2]} gold`]);
 const low=foodDays(w)<2?'We have food for one or two days.':w.dragon.full<35?'The dragon is getting hungry.':w.warriors<14?`I have only ${num(w.warriors).toLowerCase()} warriors left.`:'';
 return {text:'Mara is standing in front of a big map. '+(l.length?'“You were out there,” she says. “What did you see?”':`“${low?low+' ':''}I cannot see anything from in here,” she says. “If you see something dangerous out there, come and tell me. Then I know where to send my warriors.”`),opts:[...opts,...pay,['go','Back to the village']]};
}
export function tell(s,w,id){
 const pay=PAY.find(p=>p[0]===id);if(pay){if(!pay[3](w)||s.player.gold<pay[2])return {text:'Somebody else has already paid for that.'};s.player.gold-=pay[2];return {text:pay[4](w)};}
 const x=toTell(s,w)[Number(String(id).slice(1))];if(!x)return {text:'You want to tell her about it, but a warrior comes in and says that they are gone.'};
 for(const k of s.seen)if(x.ids.includes(k.id))k.told=true;
 const free=atHome(w)-5,n=Math.min(free,Math.max(4,x.n+3)),q=MAP[x.place];
 if(n<Math.min(4,x.n)){ // nobody is left at the wall, so she asks the ones who are already out there
  const p=out(w).filter(p=>p.k==='patrol'&&p.n>=3&&!p.back).sort((a,b)=>Math.hypot(a.x-q.x,a.y-q.y)-Math.hypot(b.x-q.x,b.y-q.y))[0];
  if(p&&x.n<=p.n+3){p.here=false;p.wait=0;p.path=[x.place];p.stay=3;log(w,'info',`A stranger told Mara about ${what(x)} ${whereIs(q)}, and she sent the warriors who were close.`);return {text:`She has nobody left at the wall, so she sends a rider to the ${num(p.n).toLowerCase()} warriors who are ${whereIs(p)}. “They are close,” she says. “They will take care of it.”`,xp:20};}
  return {text:'She looks at the map for a long time. “I have nobody left to send,” she says. “But now we can close the gate in time.”',xp:10};}
 send(w,'chase',n,'Briarwatch',[x.place],{stay:3});log(w,'info',`A stranger told Mara about ${what(x)} ${whereIs(MAP[x.place])}, and she sent ${num(n).toLowerCase()} warriors.`);s.told_=(s.told_||0)+1;
 return {text:`She puts a red stone on the map, right where you point. “${num(n)} of you, with me to the gate!” she shouts. A minute later, ${num(n).toLowerCase()} warriors are on their way.`,xp:20};
}

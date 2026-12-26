// The animals. Deer, wild boars and mountain goats really live here. They eat, they have young ones, and they run from everybody.
// Orcs hunt them, and so do the warriors when they need food for the dragon. When there are too few left, new ones come from far away.
import {MAP} from './spots.js';
import {chance,rnd,int} from './sim.js';
export const GAME={deer:{one:'a deer',homes:['The woods','The river'],fill:16},boar:{one:'a wild boar',homes:['The old mine shaft','The woods'],fill:20},goat:{one:'a mountain goat',homes:['The hills','The mountain road'],fill:13}};
const START=[['deer','The woods',5],['deer','The river',4],['boar','The old mine shaft',3],['boar','The woods',3],['goat','The hills',4],['goat','The mountain road',4]];
const herd=(w,k,home,n,x,y)=>{const h=MAP[home];return {id:w.herdId=(w.herdId||0)+1,k,home,n,x:x??h.x+(rnd(w)-.5)*.5,y:y??h.y+(rnd(w)-.5)*.5};};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const herds=w=>w.herds??=START.map(([k,home,n])=>herd(w,k,home,n));
export function herdHour(w){
 const l=herds(w),h=w.tick%24,night=h<5||h>=21,danger=(w.out||[]).filter(p=>p.n>0);
 for(const a of l){
  a.px=a.x;a.py=a.y;const near=danger.map(p=>[p,dist(p,a)]).sort((x,y)=>x[1]-y[1])[0];
  // They hear you long before you see them.
  if(near&&near[1]<.3){const d=near[1]||.01,s=.28;a.x+=(a.x-near[0].x)/d*s;a.y+=(a.y-near[0].y)/d*s;}
  else{const c=MAP[a.home],s=night?.03:.12,t={x:c.x+(rnd(w)-.5)*.8,y:c.y+(rnd(w)-.5)*.7},d=dist(t,a)||1;a.x+=(t.x-a.x)/d*Math.min(s,d);a.y+=(t.y-a.y)/d*Math.min(s,d);}
  const v=Math.hypot(a.x,a.y);if(v<.42){const k=.42/(v||.1);a.x=(a.x||.1)*k;a.y=(a.y||.1)*k;} // never close to the village
  a.x=Math.round(Math.max(-1.5,Math.min(1.5,a.x))*1000)/1000;a.y=Math.round(Math.max(-1.7,Math.min(2.2,a.y))*1000)/1000;
 }
 if(h===6){for(const a of l)if(a.n>=2&&a.n<8&&chance(w,.4))a.n++;
  for(const k in GAME)if(l.filter(a=>a.k===k).reduce((n,a)=>n+a.n,0)<4&&chance(w,.3))l.push(herd(w,k,GAME[k].homes[int(w,0,1)],int(w,3,4),rnd(w)<.5?-1.5:1.5,int(w,0,15)/10));}
 w.herds=l.filter(a=>a.n>0);
}
// Somebody hunts here. Gives back what they got, if anything was close enough.
export function hunt(w,at,reach,odds=1){const a=herds(w).filter(a=>a.n>0&&dist(a,at)<reach).sort((x,y)=>dist(x,at)-dist(y,at))[0];if(!a||!chance(w,odds))return null;a.n--;w.herds=w.herds.filter(x=>x.n>0);return GAME[a.k];}

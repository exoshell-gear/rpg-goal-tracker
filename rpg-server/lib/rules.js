// What only one quest knows. Everything else is on the cards. If a card is gone from the board, its rule simply never happens.
import {num,cap,mix} from './text.js';
import {atLeast,gold,room} from './bag.js';
import {puzzle,WHERE} from './games.js';
import {slots} from './bag.js';
// How many of the six live. Every herb saves one of them, and everything that takes too long costs one. One of them always lives.
const alive=t=>Math.max(1,Math.min(6,t.herbs||1)-(t.late||0));
const boy=s=>(s.wounded??3)>1; // is the boy with the big ears still alive?
export const RULES={
 q1:{goal:'Bring the king’s guests to Briarwatch',time:'Night',luck:[2,4,8,11,14,16],
  took:t=>{t.took=(t.took||0)+1;},
  // The letter and the hat come first, and the rest is different every time.
  order:l=>[...l.slice(0,2),...mix(l.slice(2))],
  bonus:t=>5*Math.max(0,(t.took||0)-1)},
 q2:{goal:'Find herbs before it is too late',time:'Night',luck:[1,2,4,6,8],
  enter:(s,t,at)=>{
   if(at==='slow')t.skip=2; // the moon is already higher when you start
   if(at==='late'||at==='fall'||at==='walk')t.late=(t.late||0)+1;
   if(at==='lost')t.herbs=Math.max(1,(t.herbs||1)-2);
   if(at==='alive')t.late=0;
   if(at==='empty')t.herbs=1;
   if(at==='all'||at==='some'){t.time='Morning';s.player.hp=s.player.maxHp;s.wounded=alive(t);}},
  took:t=>{t.herbs=(t.herbs||0)+1;},
  split:(s,t,at)=>at==='count'?alive(t)===6?0:1:null,
  text:(s,t,at,x)=>{const n=alive(t);if(at==='some')return x.replace(/“(Three|Four|Five|Two) of them are alive,”/,n===1?'“Only one of them is alive,”':`“${cap(num(n))} of them are alive,”`);
   if(at==='beard'&&n===1)return x.replace('They are sitting in their beds.','He is sitting in his bed.');return x;},
  // Only the ones who are alive can talk to you: first the one with the red beard, then the boy, then the big one.
  next:(s,t,at,to)=>to==='ears'&&alive(t)<2||to==='big'&&alive(t)<3?'end':to},
 q3:{goal:'Buy potions from the witch',time:'Morning',luck:[3,5,8],enter:(s,t,at)=>{const p=s.player,i=p.items;
   if(at==='quiet'||at==='huge')t.time='Afternoon';if(at==='out')t.time='Evening';
   // Everybody gets hurt on the way home, so that everybody learns how a potion works.
   if(at==='won'||at==='lost')p.hp=Math.max(1,Math.ceil(p.maxHp*.25));
   if(at==='free'||at==='pocket')i.minor=(i.minor||0)+1;
   if(at==='drink'){i.minor=Math.max(0,(i.minor||0)-1);p.hp=Math.min(p.maxHp,p.hp+8);}},
  next:(s,t,at,to)=>to==='free'&&room(s.player,'minor')<1?'bye':to==='drink'&&at!=='pocket'&&!(s.player.items.minor>0)?'pocket':to},
 q4:{goal:'Bring food to the dragon',time:'Afternoon',luck:[6,10],enter:(s,t,at)=>{if(at==='wake'){s.player.hp=Math.ceil(s.player.maxHp*.4);t.time='Evening';}}},
 q5:{goal:'Find Bram in the woods',time:'Evening',enter:(s,t,at)=>{if(at==='fire')t.time='Night';}},
 q6:{goal:'Save the village',time:'Night',
  enter:(s,t,at)=>{if(at==='axe')s.player.hp=1;if(at==='she')atLeast(s,.5);if(at==='morning')t.time='Morning';},
  text:(s,t,at,x)=>{if(at==='light'&&t.puzzle)return WHERE.find(p=>p[0]===t.puzzle.right)[4];
   if(boy(s))return x;return at==='pull'?'You fall.\nA young guard pulls you up.':at==='boy'?'The young guard is lying on the ground.\nHe does not move anymore.':x;},
  place:(t,at,x)=>at==='light'&&t.puzzle?WHERE.find(p=>p[0]===t.puzzle.right)[3]:x}
};
export const wrong=t=>t.puzzle||=puzzle();
// What a player usually has when he gets to this quest. Only for the test links.
export function kit(s,n){const p=s.player;s.done=n-1;if(n>2){p.gold=60;s.wounded=3;}if(n>3)p.items.minor=Math.min(2,slots(p));}

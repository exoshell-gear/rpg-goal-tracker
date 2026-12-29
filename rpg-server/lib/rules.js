// What only one quest knows. Everything else is on the cards. If a card is gone from the board, its rule simply never happens.
import {num,cap,mix} from './text.js';
import {atLeast,gold,room} from './bag.js';
import {puzzle,WHERE} from './games.js';
import {slots} from './bag.js';
// How many of the six live. Every herb saves one of them, and everything that takes too long costs one. One of them always lives.
const alive=t=>Math.max(1,Math.min(6,Math.max(1,t.herbs||1))-(t.late||0));
const boy=s=>(s.wounded??3)>1; // is the boy with the big ears still alive?
export const RULES={
 q1:{goal:'Bring the king’s guests to Briarwatch',did:'The king’s guests are safe.',time:'Night',luck:[2,4,8,11,14,16],
  took:t=>{t.took=(t.took||0)+1;},
  // The letter and the hat come first, and the rest is different every time.
  order:l=>[...l.slice(0,2),...mix(l.slice(2))],
  enter:(s,t,at)=>{if(at==='wake')t.fell=true;},
  bonus:t=>t.fell?0:5*Math.max(0,(t.took||0)-1)},
 q2:{goal:'Find mandrakes before it is too late',did:'You found the herbs.',time:'Night',luck:[1,1,2,4,6],
  // You can say no. Then the healer waits for you.
  wait:{at:'later',start:'q2-moon',button:'Go to the healer'},
  enter:(s,t,at)=>{
   if(at==='splost')t.skip=1;if(at==='slow')t.skip=2; // the moon is already higher when you start
   if(at==='late'||at==='walk')t.late=(t.late||0)+1;
   if(at==='fall'){t.herbs=(t.herbs||1)-1;t.fell=true;} // the river takes one
   if(at==='lost')t.herbs=Math.max(1,(t.herbs||1)-2);
   if(at==='alive'&&!t.fell)t.late=0;
   if(at==='empty')t.herbs=1;
   if(at==='all'||at==='some'){t.time='Morning';s.player.hp=s.player.maxHp;s.wounded=alive(t);}},
  took:(t,c,n)=>{t.herbs=(t.herbs||0)+(+(c.items[n]?.[2]??1)||0);},
  split:(s,t,at)=>at==='count'?alive(t)===6?0:1:at==='when'?t.late?1:0:null,
  text:(s,t,at,x)=>{const n=alive(t),d=6-n;if(at==='some')return x.replace(/“\w+ of the warriors/,`“${cap(num(d))} of the warriors`);
   if(at==='alive'&&t.fell)return x.replace('You are alive!','You are alive, but one of your mandrakes is gone.');
   if(n===1){if(/the rest only survived/.test(x))return x.replace('the rest only survived','the last one only survived');if(at==='beard')return x.replace('The men are sitting in their beds.','Only one man is sitting in his bed.').replace('says a man with a red beard','he says. He has a red beard').replace('red beard.','red beard.');}
   return x;},
  // Only the ones who are alive can talk to you: first the one with the red beard, then the boy, then the big one.
  next:(s,t,at,to)=>to==='ears'&&alive(t)<2||to==='big'&&alive(t)<3?'end':to},
 q3:{goal:'Buy potions from the witch',did:'You brought back the potions.',wait:{at:'later',start:'cmy64trj0ht4a',button:'Go to the witch'},time:'Morning',luck:[3,5,8],enter:(s,t,at)=>{const p=s.player,i=p.items;
   if(at==='quiet'||at==='huge')t.time='Afternoon';if(at==='out')t.time='Evening';
   // Everybody gets hurt on the way home, so that everybody learns how a potion works.
   if(at==='won'||at==='lost')p.hp=Math.max(1,Math.ceil(p.maxHp*.25));
   if(at==='gift'||at==='pocket')i.minor=(i.minor||0)+1;
   if(at==='drink'){i.minor=Math.max(0,(i.minor||0)-1);p.hp=Math.min(p.maxHp,p.hp+8);}},
  split:(s,t,at)=>at==='has'?s.player.items.minor>0?0:1:null,
  next:(s,t,at,to)=>to==='gift'&&room(s.player,'minor')<1?'bye':to},
 q4:{goal:'Bring food to the dragon',did:'The dragon has her food.',wait:{at:'later',start:'q4-push',button:'Go to Bram'},time:'Afternoon',luck:[6,10],enter:(s,t,at)=>{if(at==='wake'){s.player.hp=Math.ceil(s.player.maxHp*.4);t.time='Evening';}}},
 q5:{goal:'Find Bram in the woods',did:'You found Bram.',wait:{at:'later',start:'q5-fire',button:'Look for Bram'},time:'Evening',enter:(s,t,at)=>{if(at==='fire')t.time='Night';}},
 q6:{goal:'Save the village',time:'Night',
  enter:(s,t,at)=>{if(at==='axe')s.player.hp=1;if(at==='she')atLeast(s,.5);if(at==='morning')t.time='Morning';},
  text:(s,t,at,x)=>{if(at==='light'&&t.puzzle)return WHERE.find(p=>p[0]===t.puzzle.right)[4];
   if(boy(s))return x;return at==='pull'?'You fall.\nA young guard pulls you up.':at==='boy'?'The young guard is lying on the ground.\nHe does not move anymore.':x;},
  place:(t,at,x)=>at==='light'&&t.puzzle?WHERE.find(p=>p[0]===t.puzzle.right)[3]:x}
};
export const wrong=t=>t.puzzle||=puzzle();
// What a player usually has when he gets to this quest. Only for the test links.
export function kit(s,n){const p=s.player;s.done=n-1;if(n>2){p.gold=60;s.wounded=3;}if(n>3){p.items.minor=Math.min(2,slots(p));s.things['Spell book of the witch']=1;}}

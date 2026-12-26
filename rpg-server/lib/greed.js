// One more? You already have enough, and you can stop whenever you want. The text tells you how close the trouble is, and never a number.
import {num,mood} from './sim.js';
const N=n=>num(n).toLowerCase(),pay=(s,c,n)=>{c.extra=(c.extra||0)+n;};
// How likely it goes wrong the next time you stay, out of twenty.
export const RISK=[0,1,4,9,14];
export const heat=h=>Math.min(4,h+1);
// The last sentence on the screen tells you how close the trouble is. It turns from green to red, one step every time you stay.
export const stakes=(warn,heat)=>({warn,heat});
const UNIT={'cliff/nest':'things','herbs/pick':'herbs','witch/pick':'herbs','iron/grab':'pieces of iron','wizard/dig':'crystals','hungry/raid':'bags of food','band/camp':'bags of food'};
export const sofar=(key,n)=>n>1&&UNIT[key]?` That makes ${N(n)} extra ${UNIT[key]}.`:'';
const HERBS={more:'Pick one more herb',stop:'Go home with the herbs',first:'The basket is full enough now, and the witch would be happy with it. But there are more herbs, a little deeper in the woods. Every one of them can help somebody in the healing house.',
 got:['You find another one under a bush.','There is a big one next to an old tree.','You have to lie down on your stomach to get this one.','You pull it out together with its roots.'],
 warn:['It is quiet.','Far away, a branch breaks.','You hear voices. They are orcs, and they are talking about food.','The voices have stopped.','Something is breathing behind the next tree.'],
 leave:n=>n?`You stop, and you have ${n===1?'one herb':N(n)+' herbs'} more than you came for.`:'You stop while it is still quiet.',
 caught:n=>`An orc is standing right in front of you, and he is not alone. You drop ${n>1?'half of the herbs':'the herbs'}.`,fight:{kind:'orc',n:2},after:'The orcs are gone, but nobody wants to stay here now. You and the witch take the basket and go.',
 bonus:(w,s,c,n)=>{w.witch.herbs+=n;w.healers.herbs+=n;if(n>=3)w.shop.potion=Math.min(8,w.shop.potion+1);}};
export const GREED={
 'cliff/nest':{more:'Look a little longer',stop:'Climb down',first:'The nest is full of bones, and something is shining between them. It has eaten people who had money.',
  got:['You find a purse, and it is still full.','You find a silver button.','You find a ring. You have to take it off somebody first.','You find a gold cup with teeth marks in it.'],
  warn:['The sky is empty.','Far away, something screams.','A shadow moves over the hill.','You can hear wings.','It gets dark above you.'],
  leave:n=>n?'You put everything into your bag.':'You have seen enough.',caught:()=>'It lands right behind you. You jump over the edge, and a claw cuts your back. Half of what you found falls out of your bag.',harm:4,after:'You fall from one bush into the next one. At the bottom you are still alive, and that surprises you.',
  bonus:(w,s,c,n)=>{s.player.gold+=n*7;}},
 'herbs/pick':HERBS,'witch/pick':HERBS,
 'iron/grab':{more:'Take one more piece of iron',stop:'Run home with the iron',first:'You have enough iron for a few swords now. But there is more of it everywhere, and the blacksmith pays 5 gold for every piece that you bring on top.',
  got:['You pull a sword out of the mud.','You find half of a shield.','You find a helmet. You look inside before you take it.','You need both hands for this one.'],
  warn:['There is nobody around.','You see some orcs, far away on the other side of the field.','The orcs have started to walk in your direction.','They have seen that something is moving here, and they walk faster.','You can see their teeth now.'],
  leave:n=>n?`You run, with ${n===1?'one piece':N(n)+' pieces'} more in your bag.`:'You run before anybody has seen you.',
  caught:n=>`An orc wants the same piece as you. His friend is standing behind you.${n>1?' Your bag tears, and half of the iron falls out.':' Your bag tears.'}`,fight:{kind:'orc',n:2},after:'You pick up what is left, and you go before their friends come.',
  bonus:(w,s,c,n)=>{w.smith.iron+=n;w.field.scrap=Math.max(0,w.field.scrap-n);pay(s,c,5*n);}},
 'wizard/dig':{more:'Break off one more crystal',stop:'Climb out of the mine',first:'The walls are full of small lights. You break off a crystal, and that is all the wizard needs. But he pays 8 gold for every one that you bring on top.',
  got:['The next one comes out easily.','You have to hit this one three times.','This one is as big as your hand.','This one is so bright that you have to close your eyes.'],
  warn:['The mine is quiet.','A little sand falls on your head.','The wood above you makes a cracking sound.','The first small stones fall down around you.','There is a crack in the roof now, and it is getting longer.'],
  leave:n=>n?`You climb out with ${n===1?'one crystal':N(n)+' crystals'} more in your bag. Behind you, something heavy falls down.`:'You climb out right away. Better safe than flat.',
  caught:n=>`The roof comes down. You jump, and the rocks hit your back and your legs.${n>1?' Half of the crystals are gone.':''} You dig yourself out with your hands.`,harm:3,after:'You still have the crystal for the wizard.',
  bonus:(w,s,c,n)=>pay(s,c,8*n)},
 'hungry/raid':{more:'Go back for one more bag',stop:'Go home with the food',first:'The orcs have a cave full of stolen food, and all of them are asleep. You carry a few bags to your cart. That is enough for some days, but there is a lot more in there.',
  got:['You find a bag of flour, and it still has the name of the village on it.','You find a whole cheese. It is so heavy that you have to roll it.','You take a bag from right next to a sleeping orc.','You find apples, and you do not drop a single one.'],
  warn:['All of the orcs are snoring.','One of them stops snoring, and then he starts again.','One of them says something in his sleep. It sounds like “cheese”.','One of them sits up and scratches his head. He has not seen you yet.','Somebody in the dark asks, “Who is there?”'],
  leave:n=>n?`You take the cart and go, with ${n===1?'one bag':N(n)+' bags'} more.`:'You take the cart and go, very slowly.',
  caught:n=>`A stolen chicken starts to scream when you pick it up. Two orcs wake up.${n>1?' You have to leave half of the bags behind.':''}`,fight:{kind:'orc',n:2},after:'You push the cart as fast as you can, before the rest of the camp is awake.',
  bonus:(w,s,c,n)=>{w.food+=9*n;w.orcs.food=Math.max(0,w.orcs.food-9*n);if(n>=3)mood(w,2);}},
 'band/camp':{more:'Take one more bag of food',stop:'Crawl away',first:'You crawl to the bags with the food and pull a few of them into the bushes. The new orcs will be hungry tomorrow. But every bag that you take is also a bag for the village.',
  got:['You take a bag from next to a big orc.','You take a bag from under a small orc.','One of the bags is moving. You take another one.','You take a bag with two hands, very slowly.'],
  warn:['All of them are snoring.','One of them turns around in his sleep.','One of them has opened his eyes, and then he closes them again.','One of them gets up and goes behind a tree. He will be back soon.','Somebody asks, “Where is the food?”'],
  leave:n=>n?`You crawl away, and you pull ${n===1?'one bag':N(n)+' bags'} more behind you.`:'You crawl away, and nobody wakes up.',
  caught:n=>`One of them uses a bag of food as a pillow, and it is the one that you are pulling on.${n>1?' You let go of half of the bags.':''}`,fight:{kind:'orc',n:2},after:'You run into the dark, and the others are too sleepy to follow you.',
  bonus:(w,s,c,n)=>{w.food+=7*n;}},
 'horde/spy':{more:'Stay and count some more',stop:'Go with what you know',first:'You lie on a hill above the orc camp, and you have counted the tents. That is enough for a plan. But the longer you look, the better you will know them.',
  got:['Now you know when the guards change.','You see where the biggest one of them sleeps.','You see which of them never stands guard, and just sleeps.','You find a way between the tents that nobody watches.'],
  warn:['Nobody is looking up here.','One of the guards looks at the hill for a while.','Two of the guards are talking, and one of them points at the hill.','The guards are not at the fire anymore.','You hear steps in the grass behind you.'],
  leave:n=>n?'You crawl back down the hill. You know this camp better than the orcs do, and that will help you later.':'You crawl back down the hill.',
  caught:()=>'Somebody taps on your shoulder. It is an orc, and he has brought a friend.',fight:{kind:'orc',n:2},after:'You hide them behind a bush. You still know what you came here to find out.',
  bonus:(w,s,c,n)=>{c.ready=Math.min(4,n);}}
};
export const greedy=(c,a)=>c.trouble?null:GREED[c.id+'/'+a.id]||null;

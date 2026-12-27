// The people you run into while you are out. They are only there when their own day has really brought them to this place.
// Something is always happening, and you do something about it. Afterwards you may hear one small thing about them, and never more than one.
import {where} from './lives.js';
import {MAP} from './spots.js';
import {SIDE,out} from './roads.js';
import {num,kill,log} from './sim.js';
import {LINES as ELF} from './elves.js';
import {has} from './story.js';
const r=n=>Math.ceil(Math.random()*n),gold=(s,a,b)=>{const n=a+r(b-a+1)-1;s.player.gold+=n;return n;},heal=(s,n)=>{s.player.hp=Math.min(s.player.maxHp,s.player.hp+n);};
const R=(label,how,tier,win,lose,harm=0,o={})=>({label,how,tier,win,lose,harm,...o}),D=(label,win,o={})=>({label,win,...o});
// Small things you hear, one per meeting, in this order.
const SPICE={
 witch:['“The forest around my house listens,” she says. “If something bad comes in, the paths move until it goes home.”','“If I am friendly, nobody asks me to leave,” she says. Then she looks as if she did not want to say that.','“The wizard says that somebody is waking up the dead,” she says. “I hope that it is only a story.”','You ask her about the wizard. “Nunya,” she says. You ask her who Nunya is. “Nunya business.”'],
 boy:['“The wolf is called Wolf,” he says. “The old man is not good with names. He calls me ‘boy’.”','“I live with the old blacksmith,” he says. “He thought that the wolf was a dog.”','“My dad was a warrior,” he says. “Everybody says that he was brave. Nobody can tell me if he snored.”'],
 wizard:['“The dragon is my friend,” he says. “People always ask how that happened. It is a long story.” He does not tell it.','“She is not angry,” he says about the dragon. “She is sad, and she has very big teeth.”','“One day, everybody in Veronium will know my name,” he says. You ask what happens after that. He has no answer.']};
const spice=(s,who)=>{const n=(s.spice??={})[who]||0,t=SPICE[who]?.[n];if(!t)return '';s.spice[who]=n+1;return ' '+t;};
const potion=(s,room)=>{if(room(s.player)>0){s.player.items.minor++;return 'She gives you a healing potion.';}s.player.items.ration++;return 'You cannot carry another potion, so she gives you bread.';};
const orcsHere=(w,p)=>out(w).find(o=>SIDE[o.k]==='orc'&&o.k!=='band'&&o.n>0&&o.n<6&&Math.hypot(o.x-p.x,o.y-p.y)<.7);
const elf=(s,w)=>{const l=ELF.map((x,i)=>[x,i]).filter(([x,i])=>x[1].startsWith('“')&&x[0](w,s)&&!(s.elfRead||[]).includes(i));const e=l[Math.floor(Math.random()*l.length)];if(!e){s.elfRead=[];return '“We have told you everything,” one of them says. “Now you have to forget it, and then we start again.”';}(s.elfRead??=[]).push(e[1]);return e[0][1];};
export const SCENES=[
 {id:'w-hide',who:'witch',ok:(w,s,p)=>!!orcsHere(w,p),text:(w,p)=>{const n=orcsHere(w,p)?.n||1;return `Somebody pulls you behind a bush. It is a witch, and she puts a finger on her lips. ${n===1?'An orc is':num(n)+' orcs are'} walking past.`;},opts:[
  R('Throw a stone to lead them away','wits',0,(s,w,k)=>`The stone hits a tree far away, and they run after the sound. “I was not scared at all,” she says. ${potion(s,k.room)}`+spice(s,'witch'),'The stone hits one of them on the head. You take a hit before you both get away.',2),
  D('Do not move',(s)=>'They walk on, very slowly. She holds your sleeve the whole time, and she does not notice it.'+spice(s,'witch'))]},
 {id:'w-hole',who:'witch',text:()=>'A witch is lying on her stomach at the edge of a deep hole. “There is a very good plant down there,” she says. “I only need somebody to hold my feet.”',opts:[
  R('Hold her feet','might',0,(s,w,k)=>{w.witch.herbs+=2;return `You pull her up again, and she has mud on her nose and two plants in her hand. ${potion(s,k.room)}`+spice(s,'witch');},'You hold her feet. Then the edge of the hole breaks. You both fall, and she lands on you.',1),
  D('Tell her that it is too dangerous',()=>'“You are right,” she says, and she smiles at you. When you look back, you only see her feet.')]},
 {id:'w-hurt',who:'witch',ok:(w,s)=>s.player.hp<s.player.maxHp*.65,text:()=>'A witch with a basket sees your wounds before she sees your face. “Sit down,” she says. She does not ask.',opts:[
  D('Sit down',s=>{heal(s,Math.ceil(s.player.maxHp*.4));return 'She puts something green on it and tells you a story about a frog. When the story is over, it does not hurt anymore.'+spice(s,'witch');}),
  D('Say that it is nothing',s=>{s.player.items.ration++;return '“Of course,” she says. Later you find some bread in your bag, and you did not put it there.';})]},
 {id:'w-bees',who:'witch',text:()=>'A witch is standing very still, and her hair is full of bees. “Please do not scream,” she says. “They did not like it when I did it.”',opts:[
  R('Lead the bees away with some honey','wits',0,(s)=>{s.player.items.ration+=2;return 'They follow you to an old tree, and they look happy there. You keep some of the honey.'+spice(s,'witch');},'The bees like you much better than her. They show you how much.',1),
  D('Walk away backward',()=>'“That is probably smart,” she says without moving her lips.')]},
 {id:'b-trail',who:'boy',text:()=>'The bushes move, and a wolf as tall as a cow comes out. A boy is holding on to its fur. “It smells something!” he says. “Come on!”',opts:[
  R('Run after them','might',0,(s)=>`The wolf digs under an old tree and finds a bag that somebody has hidden there. The boy gives you half. That is ${gold(s,12,20)} gold.`+spice(s,'boy'),'They are much faster than you. When you get there, the wolf is eating a whole cheese, and it does not share.'),
  D('Let them go',()=>'You hear them for a long time. It sounds as if trees are falling down.')]},
 {id:'b-orc',who:'boy',ok:(w,s,p)=>!!orcsHere(w,p),text:()=>'An orc is running toward you as fast as he can. He is not interested in you. Behind him comes a wolf as tall as a cow.',opts:[
  R('Stand in his way','might',1,(s,w,k)=>{const o=orcsHere(w,k.at);kill(w,1);if(o)o.n--;log(w,'good','A stranger and a very big wolf stopped an orc together.');return `He looks at you, he looks at the wolf, and that is one look too long. In his bag you find ${gold(s,12,20)} gold. A boy comes running. “Good wolf!” he shouts.`+spice(s,'boy');},'He runs right over you. A second later, the wolf does the same.',2),
  D('Step to the side',()=>'The orc runs past you. The wolf runs past you. Then a boy runs past you. “Sorry!” he shouts.')]},
 {id:'b-tree',who:'boy',text:()=>'A boy is sitting in a tree. Under it lies a wolf as tall as a cow, and it is looking up at him. “It wants to play,” he says. “I need a break.”',opts:[
  R('Throw a stick for the wolf','wits',0,(s)=>{s.player.items.ration++;return 'The wolf is gone for a while. It comes back with a whole tree. The boy laughs so much that he falls down. He gives you his bread.'+spice(s,'boy');},'You throw it. The wolf does not look at the stick. It looks at you. Now you are sitting in the tree too.'),
  D('Sit down next to the wolf',s=>{heal(s,5);return 'It puts its head on your legs. You cannot feel them after a minute, but everything else feels better.'+spice(s,'boy');})]},
 {id:'b-iron',who:'boy',places:['The battlefield'],text:()=>'A boy is pulling a sword out of the mud, and a wolf as tall as a cow is watching the road for him. “You have not seen me,” he says.',opts:[
  R('Help him pull','might',0,(s,w)=>{w.smith.iron+=2;return `It comes out so fast that you both sit down in the mud. Under it are ${gold(s,8,14)} gold. “That is yours,” he says. “I only need the iron.” He ties it to the back of the wolf.`+spice(s,'boy');},'You pull, and it breaks. He looks at you as if you had done that on purpose.'),
  D('Say that you have not seen anybody',(s)=>'He grins. The wolf looks the other way, as if it had not seen you either.'+spice(s,'boy'))]},
 {id:'z-stone',who:'wizard',text:()=>'An old wizard is talking to a stone. “It was a man this morning,” he tells you. “I think.”',opts:[
  R('Say hello to the stone','presence',0,(s)=>`“Hello,” says the stone. The wizard writes that down very fast. He gives you ${gold(s,18,30)} gold, because now he knows which one it is.`+spice(s,'wizard'),'The stone does not answer. “He is shy,” says the wizard. A different stone behind you laughs.'),
  D('Ask what the man did',(s)=>'“He asked too many questions,” says the wizard. He looks at you, and then he laughs. You are not sure about that laugh.'+spice(s,'wizard'))]},
 {id:'z-hat',who:'wizard',text:()=>'Something explodes. An old wizard walks out of the smoke, and his hat is on fire. “Do you have any water?” he asks calmly.',opts:[
  R('Hit the fire out with your coat','might',0,(s,w,k)=>{if(k.room(s.player,'greater')>0&&Math.random()<.35){s.player.items.greater++;return 'You hit the hat, and then you hit the wizard, but the fire is out. “Very good!” he says, and he gives you one of his own potions.'+spice(s,'wizard');}return `You hit the hat, and then you hit the wizard, but the fire is out. “Very good!” he says, and he gives you ${gold(s,15,25)} gold.`+spice(s,'wizard');},'Now your coat is on fire too. “Interesting,” says the wizard, and he takes a step back.',1),
  D('Tell him that his hat is on fire',(s)=>'“Yes,” he says. “That is why I asked.” He takes it off, looks at it, and puts it back on.')]},
 {id:'z-prints',who:'wizard',places:['The battlefield'],text:()=>'An old wizard is on his knees in the mud. “Look at these footprints,” he says. “They come out of the grave. None of them go in.”',opts:[
  R('Look for more of them','wits',1,(s)=>`You find another row, and those are the prints of somebody with good boots. He stops smiling. He gives you ${gold(s,20,32)} gold and tells you to go home before it is dark.`+spice(s,'wizard'),'You find a lot of footprints. They are your own.'),
  D('Go away quickly',()=>'“Also a good idea,” he says, and he does not look up.')]},
 {id:'e-light',who:'elves',text:()=>'There is a small blue light between the trees, and it is not a fire. Three tall people in white are sitting around a mushroom that glows. They do not look surprised to see you.',opts:[
  D('Sit down with them',(s,w)=>{heal(s,99);s.strong=true;s.elfFound=(s.elfFound||0)+1;return elf(s,w)+' You sit there until your wounds are gone, and you get up stronger than before.';}),
  D('Ask them for one of the mushrooms',(s,w)=>{s.player.mushrooms=(s.player.mushrooms||0)+1;s.elfFound=(s.elfFound||0)+1;return elf(s,w)+' One of them puts a glowing mushroom into your bag. He does not say what it is for.';}),
  D('Go away without a sound',()=>'“This one did not press anything,” says a voice behind you. “Write that down.”')]}
];
export const sceneOf=id=>SCENES.find(x=>x.id===id);
// Who is really near this place right now?
export function near(w,id,place){
 const L=w.lives?.[id];if(!L?.s?.length)return null;const p=where(L,w.tick),q=MAP[place];if(!p||!q||p.m!=='l'||p.what==='Sleeping'||/^Other towns$/.test(p.to)&&!p.walks||id==='boy'&&w.boy.at!=='forge'||id==='witch'&&(!['home','woods'].includes(w.witch.at)||p.to==='The enchanted forest'&&!p.walks))return null;
 const t=Math.max(.15,Math.min(1,(p.x*q.x+p.y*q.y)/(q.x*q.x+q.y*q.y||1)));return Math.hypot(t*q.x-p.x,t*q.y-p.y)<.6?p:null;
}
const FIRST={witch:2,boy:2,wizard:2,elves:5};
const WAIT={witch:8,boy:30,wizard:20,elves:60};
export function meet(s,w,place){
 const o=s.out;for(const who of ['wizard','witch','boy','elves']){
  if(!has(s,FIRST[who])||(o.folk||[]).includes(who)||w.tick-(s.folkSeen?.[who]??-99)<WAIT[who])continue;const p=near(w,who,place);if(!p)continue;
  // The elves sit where nobody goes. You only find them when you are deep in the woods, and not often.
  if(who==='elves'?o.n<4||Math.random()>.14:Math.random()>.75)continue;
  const l=SCENES.filter(x=>x.who===who&&(!x.places||x.places.includes(place))&&(!x.ok||x.ok(w,s,p))),seen=(s.scenes??=[]);let f=l.filter(x=>!seen.includes(x.id));if(!f.length){s.scenes=seen.filter(id=>!l.some(x=>x.id===id));f=l;}
  const x=f[Math.floor(Math.random()*f.length)];s.scenes.push(x.id);(o.folk??=[]).push(who);(s.folkSeen??={})[who]=w.tick;return {id:x.id,text:x.text(w,p),opts:x.opts};
 }
 return null;
}

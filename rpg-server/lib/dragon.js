// The dragon. She cannot be killed, and there are no dice here. You climb too high, you feel it before you see it, and then she is already looking at you.
// Only the wizard thinks that she is sweet. Nobody else has a reason to.
import {num} from './sim.js';
const GO=[['go','Keep going'],['back','Turn back']];
const SIGNS=[
 ['The trees are black here. They have no leaves, and there is no grass under them.','You touch one of them, and your fingers are black too.'],
 ['You stop, because something is wrong. It takes you a moment to notice what it is.','There are no birds. There is no wind. You cannot hear anything at all.'],
 ['There is a big black stone. Somebody has cut four lines into it, and he was in a hurry. “Do not lie. Do not run. Do not betray anybody. Do not say her name.”','A melted helmet is lying in front of it. Behind this stone, the dragon is waiting. This is the last place where you can still turn around.']
];
// What she asks. The first answer that is marked is the one that she can live with, and the player is never told.
const ASK=[
 {q:()=>'“You smell like the village,” says the dragon. You do not only hear her voice. You feel it in your teeth. “Did you come here because you like me?”',a:[['Say no',1,'“No,” you say. “Good,” she says. “The ones who say yes burn first.”'],['Say that you are her friend',0,'“The men who killed my mother said that too,” she says.']]},
 {q:()=>'The dragon puts her head down on the ground, and the ground shakes. “Why did you climb all the way up here?” she asks.',a:[['Tell her the truth',1,'You tell her. It sounds very stupid when you say it out loud. “Yes,” says the dragon. “It is.”'],['Lie and say that you got lost',0,'“Nobody gets lost uphill,” she says.']]},
 {q:()=>'The dragon puts one foot down on each side of you, very slowly. Each of her claws is as long as you are. “Are you afraid?” she asks.',a:[['Say yes',1,'“Then you are not as stupid as you look,” she says.'],['Say no',0,'“I do not like it when they lie,” she says. She says it to herself, not to you.']]},
 {q:w=>`The dragon looks over your head at the village. “How many warriors are standing on your wall tonight?” she asks.`,a:[['Do not tell her',1,w=>`“${num(w.warriors)},” she says. “I can count from up here. I only wanted to know what you would do.”`],['Tell her how many there are',0,'“You sold them very quickly,” she says.']]},
 {q:()=>'The dragon blinks, and it takes a long time. “The little wizard calls me Buttercup,” she says. “What do you call me?”',a:[['Say that you have no name for her',1,'“Keep it that way,” she says.'],['Call her Buttercup',0,'It gets very quiet. “He is allowed to,” she says.']]}
];
export const HIGH=8; // from this level on, you stay on your feet long enough to understand how small you are
export function lairStart(s,w,why){s.lair={i:0,burns:0,why,seed:Math.floor(Math.random()*1e6)};s.quest=why==='food'?s.quest:null;const [a,b]=SIGNS[0];return {text:[why==='food'?'Nobody goes higher than the black stone. You do.':'You have climbed too high. This is the mountain of the dragon.',a+' '+b],opts:GO};}
const pickAsk=(L)=>{const l=ASK.map((x,i)=>[x,(L.seed*(i+3)*7919)%1009]).sort((a,b)=>a[1]-b[1]).map(([x])=>x);return l.slice(0,3);};
const question=(w,L)=>{const A=pickAsk(L)[L.n];const o=A.a.map((x,i)=>['a'+i,x[0]]);if((L.seed+L.n)%2)o.reverse();return {q:A.q(w),opts:[...o,['attack','Attack the dragon']]};};
function burn(s,L,why){L.burns++;const p=s.player;if(L.burns>1){p.hp=0;return [...why,'You see the light before you feel the heat.'];}p.hp=Math.max(1,Math.min(p.hp,Math.round(p.maxHp*.25)));return [...why,'She breathes out, only a little. Your coat is on fire, and then your arm is. When you can see again, she is still in the same place.'];}
// One step. Gives back what you read, what you can do, and how it ended, if it did.
export function lairStep(s,w,id){
 const L=s.lair,hurt=t=>{const x=burn(s,L,t);return s.player.hp<=0?{text:x,end:'burned'}:{text:x};};
 if(L.i<3){
  if(id==='back')return {text:[L.i===0?'You turn around. You do not feel better until the trees are green again.':'You turn around, and you walk down faster than you came up. The whole way, you have the feeling that somebody is reading over your shoulder.'],end:'back'};
  L.i++;if(L.i<3)return {text:SIGNS[L.i],opts:GO};
  return {text:['There is a white hill in front of you. You are almost there when you see that the hill is breathing. It is not a hill. It is her.'],opts:[['still','Stand still'],['slow','Walk backward very slowly'],['run','Run']]};}
 if(L.i===3){L.i=4;L.n=0;
  const eye='One of her eyes opens. It is blue, and it is taller than you are.';
  const q=question(w,L);
  if(id==='run'){const r=hurt(['You run. Behind you, nothing moves. She does not even get up.']);return {text:[...r.text,'“Sit,” says the dragon. You sit. '+eye,q.q],opts:q.opts};}
  return {text:[id==='slow'?'You take one step back, and then another one. A very small stone rolls away from your foot.':'You do not move. You count your heartbeats, because they are the only thing that you can hear.',eye,q.q],opts:q.opts};}
 if(L.i===4){
  if(id==='attack')return {fight:true};
  const [,ok,line]=pickAsk(L)[L.n].a[Number(String(id).slice(1))]||pickAsk(L)[L.n].a[1],t=typeof line==='function'?line(w):line;let text=[t];
  if(!ok){const r=hurt([t]);if(r.end)return r;text=r.text;}
  L.n++;if(L.n<3){const q=question(w,L);return {text:[...text,q.q],opts:q.opts};}
  L.i=5;return {text:[...text,'She moves her head to the side, and now there is a way out. “Walk,” she says. “Do not run. I like it when they run.”'],opts:[['walk','Walk away'],['look','Look back at her'],['run','Run'],['attack','Attack the dragon']]};}
 if(id==='attack')return {fight:true};
 if(id==='run'){const r=hurt(['You know that you should not run, but your legs do not ask you.']);if(r.end)return r;return {text:[...r.text,'You hear her laugh until you are back at the black stone.'],end:'alive'};}
 if(id==='look'&&!L.looked){L.looked=true;return {text:['You look back. She is right behind you. Her head is so close that you can see yourself in her eye.','You never heard her move.'],opts:[['walk','Walk away'],['run','Run']]};}
 return {text:['You walk. You do not know how long you walk. Nothing burns you.'],end:'alive'};
}
export const BACK={
 alive:s=>['At the gate, people stop talking. A guard touches your arm to see if you are real. “Nobody comes back from up there,” he says.',s.player.hp<s.player.maxHp/2?'That night, you can still smell the smoke in your hair.':'That night, you leave the lamp on.'],
 back:()=>['In the village, somebody asks you how high you went. You tell them. They do not ask you anything else.']};
export const WAKE=fought=>fought?'Two warriors found you at the black stone. Somebody had put you there, very carefully. “She could have eaten you,” says the healer. “I would think about that.”':'Two warriors found you at the black stone, and your coat was still smoking. “She let you live,” says the healer. “She must have been in a good mood.”';
// The fight. She has a hundred health, and you will see three of it.
export const dragonFight=s=>({v:3,n:1,kind:'orc',boss:'dragon',L:s.player.level,side:0,friends:[],dead:0,i:0,left:0,tough:0,turn:0,foe:{name:'the dragon',hp:100,max:100},intro:s.dragon?.fought?'“You again,” says the dragon. She does not stand up.':'The dragon looks at your weapon, and then she looks at you. She does not stand up.'});
export function dragonRound(s,f,m,potion,r,say){
 const p=s.player,high=p.level>=HIGH;
 if(potion){const k=p.items.minor>0?'minor':'greater';if(!(p.items[k]>0))throw Error('You do not have that.');p.items[k]--;p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+8);say('You drink a potion!');say('You feel better.');}
 else if(!m)throw Error('You cannot do that right now.');
 else if(m.guard){say(`You use ${m.label}!`);say('She watches you do it.');}
 else{const n=high?1+r(2):r(3);f.foe.hp-=n;say(`You use ${m.label}!`);say('You hit her with everything you have.',{hit:true});say(f.turn?'It feels like hitting the mountain.':'She looks at the place where you hit her. Then she looks at you again.');}
 if(high&&!f.turn){f.turn=1;say(`The dragon uses ${['Yawn','Little Sneeze','Gentle Tap','Sniff'][r(4)-1]}!`);p.hp=Math.max(1,Math.round(p.maxHp*.07));say('You cannot see anything. You cannot hear anything. You are lying forty steps away.',{shake:true});say('“Oh,” says the dragon. “You are still there.”');return null;}
 say(high?'The dragon stops playing.':'The dragon breathes out.');p.hp=0;say('Everything goes white.',{shake:true});return 'lost';
}

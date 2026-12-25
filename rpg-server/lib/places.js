// The map. Everything has a place, and it takes time to walk there. One step on the map is one hour on foot. North is up.
import {pass,num,dragonMood,log} from './sim.js';
import {out,whereIs,drop,SIDE} from './roads.js';
const P=(x,y,how,see)=>({x,y,how,see});
export const MAP={
 'Briarwatch':P(0,0,'the road back to the village','you walk through the gate of Briarwatch'),
 'The enchanted forest':P(-.2,0,'the small bridge that leads to the enchanted forest','the trees move aside and let you in'),
 'The farms':P(0,-.35,'the path down to the farms','you can smell the cows'),
 'The river':P(-.4,.3,'the path down to the river','you can hear the water'),
 'The old bridge':P(.45,-.45,'the path to the old bridge','the old bridge is right in front of you'),
 'The woods':P(.7,.5,'the path into the woods','there are trees on every side of you'),
 'The battlefield':P(1,0,'the east road, where the last fights were','you can see the old battlefield, with broken swords in the grass'),
 'The mine':P(-.8,.7,'the road up to the mine','you can see the dark entrance of the mine'),
 'The hills':P(-.5,1,'the narrow path into the hills','you are standing high up, and you can see the whole land'),
 'The mountain road':P(0,1.1,'the north road, toward the mountain','the road gets steep, and there are rocks on both sides'),
 'The mountain':P(0,2.8,'the north road, all the way up the mountain','you are so high up that Briarwatch looks like a toy'),
 'The south road':P(0,-1.2,'the south road, which goes to the other towns','there is nothing around you but the road and the wind'),
 'The orc camp':P(1.4,-1.4,'a hidden path to the orc camp','you can smell smoke, and you can hear orcs'),
 'The old watchtower':P(-1.2,-1.6,'the old path to the watchtower','you can see the old tower'),
 'The old mine shaft':P(-1,-1,'the path across the empty fields','you see a hole in the ground')
};
const INSIDE=['The village wall','The village gate','The healing house','The smithy','The shop','The village hall','The wizard’s house'];
export const spot=at=>MAP[at]?at:'Briarwatch';
export const inVillage=at=>spot(at)==='Briarwatch';
export const far=(a,b)=>{const p=MAP[spot(a)],q=MAP[spot(b)];return Math.hypot(p.x-q.x,p.y-q.y);};
const long=h=>h<.3?'After a few minutes':h<.8?'After half an hour':h<1.5?'After an hour':h<2.5?'After two hours':'After three hours';
export const partOf=w=>{const h=w.tick%24;return h<5?'Night':h<11?'Morning':h<17?'Afternoon':h<21?'Evening':'Night';};
const when=w=>({Night:'It is dark outside.',Morning:'It is still early.',Afternoon:'The sun is high.',Evening:'The sun is going down.'})[partOf(w)];
// What you see on the way. It depends on the sky, the time and what is really going on.
const VIEW=[
 [w=>w.weather==='storm','The wind is so strong that you have to hold on to your hat.'],
 [w=>w.weather==='rain','It is raining, and after a while your boots make a funny noise with every step.'],
 [w=>w.weather==='fog','The fog is so thick that you can only see the next few steps.'],
 [w=>partOf(w)==='Night'&&w.weather==='clear','There are a lot of stars, and they are bright enough to walk by.'],
 [w=>partOf(w)==='Morning'&&w.weather==='clear','The grass is still wet, and the birds are very loud.'],
 [w=>partOf(w)==='Evening'&&w.weather==='clear','The sky turns red, and then it turns purple.'],
 [w=>partOf(w)==='Afternoon'&&w.weather==='clear','It is warm, and you walk with your coat over your arm.'],
 [w=>w.dragon.full>=70,'Far away on the mountain, something white turns over in its sleep.'],
 [w=>w.dragon.full<40,'Up on the mountain, something white is sitting very still and looking down at you.'],
 [w=>w.orcs.n>=30,'You can see smoke in the east. The orcs have a lot of fires today.'],
 [w=>w.war<=40,'You pass an empty farm. The door is open, and nobody lives there anymore.'],
 [w=>true,'For a while, you do not see anybody.'],
 [w=>true,'You try to walk quietly, but your boots do not agree.'],
 [w=>true,'A small bird follows you from tree to tree. Then it finds something better to do.'],
 [w=>true,'You eat something while you walk, and you think about what you will do when you get there.'],
 [w=>w.food>=80&&partOf(w)!=='Night','People are working in the fields, and one of them lifts his hat.'],
 [w=>w.warriors>=12,'Two warriors are on their way back from their round. They nod at you.'],
 [w=>true,'You pass an old stone with a name on it. The rain has washed most of the letters away.']
];
const pick=(l,n)=>l[n%l.length];
// People and things you meet on the way. Small moments, and a small choice.
export const MEET=[
 {ok:(w,p)=>(w.griffins?.n||0)>=3&&!['storm','fog'].includes(w.weather)&&partOf(w)!=='Night',text:'A big shadow moves over the grass. A griffin is flying in a circle, right above you.',opts:[
  ['Stand very still','You do not even breathe. The griffin looks at you, decides that you are not a cow, and flies on.'],
  ['Wave your arms and shout','It comes down to see what is wrong with you. For a moment you look right into one big yellow eye. Then it leaves. It looks like it feels sorry for you.']]},
 {ok:(w,p)=>w.orcs.n>=12&&!inVillage(p),text:'There are fresh footprints on the path. They are twice as big as yours.',opts:[
  ['Follow them for a while','They end at a tree. There is a sleeping orc on the other side of it, with a bag next to him. You take what is in the bag, very slowly.',s=>{s.player.gold+=4;}],
  ['Leave the path and go around','It takes a little longer, and there are a lot of thorns. But you do not meet anybody.']]},
 {ok:()=>true,text:'An old woman is sitting next to the road with a very heavy basket.',opts:[
  ['Carry it for her','You carry it to her house. It is full of stones. “I am building a wall,” she says. She gives you an apple.',s=>{s.player.items.ration++;}],
  ['Say hello and walk on','“Hello yourself,” she says. When you look back, she is walking away with the basket on her head, as if it weighed nothing.']]},
 {ok:w=>w.war<=60,text:'Three people are walking toward you with everything they own on their backs. “Is it safe in Briarwatch?” one of them asks.',opts:[
  ['Tell them yes','They smile, and they walk faster. You hope that you did not lie to them.'],
  ['Tell them the truth','“Not really,” you say. “But the people are good.” They look at each other. “That is more than we had,” says one of them.']]},
 {ok:(w,p)=>partOf(w)==='Night'&&(w.undead||0)>=2,text:'Somebody is walking in front of you in the dark. He walks slowly, and he does not turn around when you say hello.',opts:[
  ['Let him walk on','You wait until you cannot hear his steps anymore. There was no breathing. You only notice that now.'],
  ['Walk faster and look at his face','You wish you had not done that. You run until you cannot run anymore. Behind you, he is still walking, and he is still slow.',s=>{s.player.hp=Math.max(1,s.player.hp-1);}]]},
 {ok:()=>true,text:'A goat is standing in the middle of the path. It looks at you, and it does not move.',opts:[
  ['Ask it nicely','It thinks about it. Then it walks next to you for a while, as if it had been your idea.'],
  ['Push it','You are lying on your back. The sky is very blue. The goat looks down at you, and then it moves, because now it wants to.',s=>{s.player.hp=Math.max(1,s.player.hp-1);}]]},
 {ok:()=>true,text:'You find a small wooden box under a bush. Somebody has written on it: “Do not open.”',opts:[
  ['Open it','There is a piece of paper in it. It says: “I knew it.” Under the paper are 3 gold coins.',s=>{s.player.gold+=3;}],
  ['Leave it alone','You put it back. A voice from behind the bush says, “Thank you.” You walk a bit faster.']]},
 {ok:w=>w.dragon.full>=60,text:'The dragon flies over you, very high up. She is white, and for a second she covers the whole sun.',opts:[
  ['Take off your hat','She does not look at you. But you could swear that she flies a little slower, so that you can see all of her.'],
  ['Hide in the ditch','There is already somebody in the ditch. “First time?” he asks. “I come here every day,” he says.']]},
 {ok:(w,p)=>!inVillage(p),text:'A warrior is sitting on a stone, and he is trying to take off his boot. His foot is bleeding.',opts:[
  ['Help him','You clean the cut and tie your scarf around it. “I walked from the wall to the mountain and back,” he says. “Every day, for a year.” He gives you a healing potion that he was saving.',s=>{s.player.items.minor++;}],
  ['Tell him where the healing house is','“I know where it is,” he says. “I cannot get there. That is the whole problem.” You help him up, and he says that he can do the rest.']]}
];
// Real groups that are walking around right now. If one of them is near your road, you meet it.
const N=(n,one,many)=>n===1?'one '+one:num(n).toLowerCase()+' '+many,cap=t=>t[0].toUpperCase()+t.slice(1);
const find=(s,w)=>out(w).find(p=>p.id===s.metParty);
const spotted=(w,me)=>out(w).filter(p=>p!==me&&SIDE[p.k]==='orc').map(p=>`${cap(N(p.n,'orc','orcs'))} ${p.n===1?'is':'are'} ${whereIs(p)}`);
export const REAL_MEET=[
 {kind:(w,p,s)=>['hunt','raid'].includes(p.k)&&(p.loot?.cows||p.loot?.people)&&p.n>=2&&p.n<=12&&!['cattle','carried'].includes(s.quest?.id),
  text:(w,p)=>`You hear voices and lie down in the grass. ${cap(N(p.n,'orc is','orcs are'))} walking home to the camp, and they have ${p.loot.people?'people from the village':p.loot.cows===1?'a cow':N(p.loot.cows,'cow','cows')} with them.`,
  opts:[['Cut the rope when they stop to drink',(s,w)=>{const p=find(s,w);if(!p)return 'But they do not stop, and then they are gone.';const people=p.loot?.people;drop(w,p);log(w,'good',people?'A stranger freed the people the orcs had taken.':'A stranger cut the rope, and the stolen cows ran home.');return people?'You crawl to the rope and cut it. Nobody says a word. The people run home through the high grass, and the orcs only notice it when the rope gets very light.':'You crawl to the rope and cut it. The cows know the way home, and they are a lot faster than they look.';}],
        ['Stay in the grass until they are gone',()=>'You lie still and count their feet. You feel bad about it for a long time. Then you walk on.']]},
 {kind:(w,p)=>SIDE[p.k]==='orc'&&p.k!=='band'&&!p.loot,
  text:(w,p)=>`${cap(N(p.n,'orc is','orcs are'))} on the same road as you. They are looking for food, and they have not seen you yet.`,
  opts:[['Hide until they are gone',()=>'You hide behind a rock. They walk past you, very close. One of them is talking about soup. He sounds sad.'],
        ['Throw a stone far away',(s,w)=>{const p=find(s,w);if(p){p.path=['The orc camp'];p.wait=0;}return '“Rabbit!” shouts one of them, and they all run after the sound. You can hear them fight about whose rabbit it is for a long time.';}]]},
 {kind:(w,p)=>p.k==='team'&&!!w.team.cargo,
  text:(w)=>`${cap(N(w.team.n,'warrior is','warriors are'))} walking on the road with ${w.team.cargo.what}. ${w.team.n===1?'“It is for the dragon,” he says. “There were more of us this morning.”':'“It is for the dragon,” says the first one. “We drew straws. We lost.”'}`,
  opts:[['Walk with them for a while',(s,w)=>{const p=find(s,w);if(p)p.friend=true;return 'You walk next to them and look into every bush. They tell you a joke about the dragon, very quietly. It is a good joke.';}],
        ['Wish them luck',(s,w)=>'“Thank you,” '+(w.team.n===1?'he says':'says the last one')+'. “If I do not come back, my brother gets my boots.” He is not joking.']]},
 {kind:(w,p)=>['patrol','chase'].includes(p.k)&&p.n>0,
  text:(w,p)=>`${cap(N(p.n,'warrior','warriors'))} from the village ${p.n===1?'comes':'come'} toward you. ${p.n===1?'He puts':'They put'} away ${p.n===1?'his sword':'their swords'} when they see that it is only you.`.replace(/when they see(?= that it is only you)/,p.n===1?'when he sees':'when they see'),
  opts:[['Ask what they have seen',(s,w)=>{const l=spotted(w);return l.length?`“${l.slice(0,2).join('. ')},” one of them says. “Be careful.”`:'“Nothing at all today,” one of them says. “I do not like it.”';}],
        ['Share your food with them',(s,w)=>{const p=find(s,w);if(p)p.n+=1;w.mood=Math.min(100,w.mood+1);return 'You sit down together for ten minutes. Nobody talks about orcs. Then they stand up, and they walk a little faster than before.';}]]},
 {kind:(w,p)=>p.k==='help'&&w.help,
  text:(w)=>`${cap(N(w.help.n,'warrior is','warriors are'))} coming up the road. You have never seen them before. “Is this the way to Briarwatch?” asks the first one.`,
  opts:[['Show them the way',()=>'You point at the smoke of the village. “It is smaller than I thought,” says one of them. “Everything is,” says another one.'],
        ['Ask them how the war is going',(s,w)=>w.war>=60?'“Better,” says the first one. “We have won a few times. People are starting to plant things again.”':w.war<=40?'They look at each other. “We were more when we started,” says the first one.':'“Some days we win,” says the first one. “Some days they do. It has been like that since I was a child.”']]}
];
export const eventOf=e=>typeof e==='string'?REAL_MEET[Number(e.slice(1))]:MEET[e];
function real(s,w,from,to){
 const a=MAP[spot(from)],b=MAP[spot(to)],L=(b.x-a.x)**2+(b.y-a.y)**2||1;
 const near=p=>{const t=Math.max(.15,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/L));return Math.hypot(a.x+t*(b.x-a.x)-p.x,a.y+t*(b.y-a.y)-p.y)<.45;};
 for(const [i,m] of REAL_MEET.entries()){const p=out(w).find(p=>p.id!==s.metParty&&near(p)&&m.kind(w,p,s));if(p){s.metParty=p.id;return {event:'r'+i,text:m.text(w,p)};}}
 return null;
}
export function leave(s,w,to,extra){
 const from=s.pos||'Briarwatch',p=MAP[spot(to)],n=Math.floor(Math.random()*99);s.views=(s.views||0)+1;const v=VIEW.filter(x=>x[0](w)).map(x=>x[1]).filter(x=>x!==s.lastView),view=pick(v,n+s.views);s.lastView=view;
 const start=extra||(inVillage(from)?`You leave the village and take ${p.how}.`:inVillage(to)?'You start to walk back to the village.':`From here, you take ${p.how}.`);
 return start+' '+view;
}
export const arriveAt=(s,w,to,h)=>`${long(h)}, ${MAP[spot(to)].see}.`+(h>=.8?' '+when(w):'');
export function walk(s,w,to){const h=far(s.pos||'Briarwatch',to);s.legs=(s.legs||0)+h;const whole=Math.floor(s.legs);if(whole>0){pass(w,whole);s.legs-=whole;}s.pos=to;return h;}
export function meeting(s,w,from,to){const r=real(s,w,from,to);if(r)return r;if(Math.random()>.5)return null;const met=s.metOnRoad??=[],l=MEET.map((m,i)=>[m,i]).filter(([m,i])=>!met.includes(i)&&m.ok(w,to));if(!l.length)return null;const [,i]=l[Math.floor(Math.random()*l.length)];met.push(i);if(met.length>6)met.shift();return {event:i,text:MEET[i].text};}
// When a story says that it is night, or that it is the next morning, the clock agrees.
export function clock(w,text){
 const t=text.replace(/last night|the night before/gi,''),last=re=>{let i=-1;for(const m of t.matchAll(re))i=m.index;return i;};
 const night=last(/until it is dark|\bin the dark\b|\bthe moon\b|\bat night\b|that night|moonlight|after dark|middle of the night|It is late|tonight,|in the dark woods/gi),day=last(/in the morning|(?:a|the) whole night|by morning|next morning|sun comes up|the next day|sun came up|until the morning/gi);
 const go=h=>{let k=(h-w.tick%24+24)%24;if(k>0&&k<=16){pass(w,k);return true;}};
 if(day>night&&!(w.tick%24>=6&&w.tick%24<=11))return go(8)&&'You wait until the sun comes up.';else if(night>day&&!(w.tick%24>=20||w.tick%24<4))return go(21)&&'You wait until it is dark.';
}
export {INSIDE};

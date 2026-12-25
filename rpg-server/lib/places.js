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
const SKY={storm:'The rain comes down so hard that it hurts.',rain:'It is raining.',fog:'There is a lot of fog.'};
export const partOf=w=>{const h=w.tick%24;return h<5?'Night':h<11?'Morning':h<17?'Afternoon':h<21?'Evening':'Night';};
const when=w=>SKY[w.weather]||({Night:'It is dark outside.',Morning:'It is still early.',Afternoon:'The sun is high.',Evening:'The sun is going down.'})[partOf(w)];
// What you see on the way. It depends on the sky, the time and what is really going on.
const VIEW=[
 [w=>w.weather==='storm','The wind is so strong that you have to hold on to your hat.'],
 [w=>w.weather==='rain','It is raining, and after a while your boots make a funny noise with every step.'],
 [w=>w.weather==='fog','The fog is so thick that you can only see the next few steps.'],
 [w=>partOf(w)==='Night'&&w.weather==='clear','There are a lot of stars, and they are bright enough to walk by.'],
 [w=>w.tick%24>=5&&w.tick%24<9&&w.weather==='clear','The grass is still wet, and the birds are very loud.'],
 [w=>partOf(w)==='Evening'&&w.weather==='clear','The sky turns red, and then it turns purple.'],
 [w=>partOf(w)==='Afternoon'&&w.weather==='clear','It is warm, and you walk with your coat over your arm.'],
 [w=>w.dragon.full>=70,'Far away on the mountain, something white moves. All of the birds stop singing at the same time.'],
 [w=>w.dragon.full<40,'Up on the mountain, something white is sitting very still and looking down at you.'],
 [w=>w.orcs.n>=30,'You can see smoke in the east. The orcs have a lot of fires today.'],
 [w=>true,'For a while, you do not see anybody.'],
 [w=>true,'You try to walk quietly, but your boots do not agree.'],
 [w=>true,'A small bird follows you from tree to tree. Then it finds something better to do.'],
 [w=>true,'You eat something while you walk.'],
 [w=>true,'You pass an old stone with a name on it. The rain has washed most of the letters away.']
];
const pick=(l,n)=>l[n%l.length];
// Things you can see on the way that really exist in this world. No random strangers.
export const MEET=[];
// Real groups that are walking around right now. If one of them is near your road, you meet it.
const N=(n,one,many)=>n===1?'one '+one:num(n).toLowerCase()+' '+many,cap=t=>t[0].toUpperCase()+t.slice(1);
const find=(s,w)=>out(w).find(p=>p.id===s.metParty);
const spotted=(w,me)=>out(w).filter(p=>p!==me&&SIDE[p.k]==='orc').map(p=>`${cap(N(p.n,'orc','orcs'))} ${p.n===1?'is':'are'} ${whereIs(p)}`);
// Every group on the road is really there. You hear who they are, where they are going, and what your choice changed.
const goal=p=>MAP[spot(p.path?.at(-1)||'')]?p.path.at(-1).replace(/^The /,'the '):'';
const home=p=>{p.back=true;p.path=['The orc camp'];p.wait=0;p.stay=0;};
const target=p=>p.army?'Briarwatch':p.path?.includes('The mine')?'the mine':'the farms';
export const REAL_MEET=[
 {kind:(w,p,s)=>['hunt','raid'].includes(p.k)&&(p.loot?.cows||p.loot?.people)&&p.n>=2&&p.n<=12&&!['cattle','carried'].includes(s.quest?.id),
  text:(w,p)=>`${cap(N(p.n,'orc is','orcs are'))} on their way back to their camp, and they have ${p.loot.people?'people from the village':p.loot.cows===1?'a stolen cow':N(p.loot.cows,'stolen cow','stolen cows')} with them. They have not seen you.`,
  opts:[['Cut the rope and free them',(s,w)=>{const p=find(s,w);if(!p)return 'You wait too long, and they are gone.';const people=p.loot?.people;drop(w,p);log(w,'good',people?'A stranger freed the people the orcs had taken.':'A stranger cut the rope, and the stolen cows ran home.');return people?'When the orcs stop to drink, you cut the rope. The people run home, and all of them are safe.':'When the orcs stop to drink, you cut the rope. The cows run home to the farms.';}],
        ['Let them go',()=>'You stay in the grass until they are gone. They take everything to their camp.']]},
 {kind:(w,p)=>p.k==='raid'&&!p.loot&&!p.back&&!p.warned&&p.n>=2,
  text:(w,p)=>`${cap(N(p.n,'orc is','orcs are'))} on their way to ${target(p)}. They want to ${p.army?'attack the village':target(p)==='the mine'?'attack the miners':'steal cows'}. They have not seen you.`,
  opts:[['Lead them away with a noise',(s,w)=>{const p=find(s,w);if(p){home(p);log(w,'good','A stranger led a group of orcs away before they could attack.');}return 'You throw a stone far away. “Rabbit!” shouts one of them, and they all run after the sound. Nobody will be robbed tonight.';}],
        ['Run ahead and warn the people',(s,w)=>{const p=find(s,w),t=p?target(p):'the farms';if(p){if(p.army)w.wall=Math.min(100,(w.wall||0)+25);else p.warned=true;}return `You are faster than they are. You reach ${t} first, and everybody has time to ${t==='the farms'?'hide the cows':t==='the mine'?'hide':'get ready'}.`;}],
        ['Let them pass',(s,w)=>{const p=find(s,w);return `You hide, and they walk past you. They go on to ${p?target(p):'the farms'}.`;}]]},
 {kind:(w,p,s)=>s.quest?.id!=='band'&&p.k==='hunt'&&!p.loot&&!p.back&&p.n>=2,
  text:(w,p)=>`${cap(N(p.n,'orc is','orcs are'))} on the road. They are looking for something to eat, and they have not seen you.`,
  opts:[['Lead them away with a noise',(s,w)=>{const p=find(s,w);if(p)home(p);return 'You throw a stone far away. “Rabbit!” shouts one of them, and they all run after the sound. In the end, they go home hungry.';}],
        ['Let them pass',()=>'You hide behind a rock until they are gone. They keep looking for food.']]},
 {kind:(w,p,s)=>p.k==='undead'&&p.n>0&&s.quest?.id!=='undead',
  text:(w,p)=>p.until?`${cap(N(p.n,'of the undead is','of the undead are'))} standing in the grass, not far from the road. ${p.n===1?'He does':'They do'} not move. It looks like ${p.n===1?'he is':'they are'} waiting for somebody.`:`${cap(N(p.n,'of the undead is','of the undead are'))} walking past you, very slowly. ${p.who==='orc'?`${p.n===1?'He was an orc, and he is':'They were orcs, and they are'} on the way home to the camp.`:`${p.n===1?'He is wearing the armor of the village, and he is':'They are wearing the armor of the village, and they are'} on the way home.`}`,
  opts:[['Hang a lamp in a tree and leave',(s,w)=>{const p=find(s,w);if(p){w.undead=Math.max(0,w.undead-p.n);w.out=out(w).filter(q=>q!==p);log(w,'good','A stranger hung a lamp in a tree for the dead, and they stayed there.');}return 'They turn their heads. Then they walk to the light and stand around it, and they wait for somebody to open the door. They will not go any further.';}],
        ['Walk around them',(s,w)=>{const p=find(s,w);return p?.until?'You walk around them, and they do not turn their heads.':`You walk around them, and they do not turn their heads. They go on to ${p?.who==='orc'?'the orc camp':'Briarwatch'}.`;}]]},
 {kind:(w,p)=>p.k==='team'&&!!w.team.cargo,
  text:(w)=>`${cap(N(w.team.n,'warrior is','warriors are'))} on the road with ${w.team.cargo.what}. It is food for the dragon. Orcs often attack them on the way.`,
  opts:[['Walk with them for a while',(s,w)=>{const p=find(s,w);if(p)p.friend=true;return 'You walk next to them and look into every bush. If orcs come now, you will help them fight.';}],
        ['Wish them luck',()=>'“Thank you,” says one of them, and you both go on.']]},
 {kind:(w,p)=>['patrol','chase'].includes(p.k)&&p.n>0,
  text:(w,p)=>p.k==='chase'?`${cap(N(p.n,'warrior','warriors'))} from the village ${p.n===1?'runs':'run'} toward you. ${p.n===1?'He is':'They are'} looking for the orcs who robbed us.`:`You meet ${N(p.n,'warrior','warriors')} from the village. ${p.n===1?'He is':'They are'} keeping the road safe.`,
  opts:[['Ask if they have seen orcs',(s,w)=>{const l=spotted(w);return l.length?`“${l.slice(0,2).join('. ')},” one of them says. “Be careful.”`:'“No orcs today,” one of them says. “The road is safe.”';}],
        ['Keep walking',()=>'You nod at each other, and you both go on.']]},
 {kind:(w,p)=>p.k==='help'&&w.help,
  text:(w)=>`${cap(N(w.help.n,'new warrior is','new warriors are'))} on the road. They have come to help Briarwatch, and they do not know the way.`,
  opts:[['Show them the safest way',(s,w)=>{if(w.help)w.help.safe=true;return 'You tell them which roads the orcs use, and which ones they do not. “Thank you,” says the first one. Now they will get there safely.';}],
        ['Ask them how the war is going',(s,w)=>w.war>=60?'“Better,” says the first one. “We have won a few times. People are starting to plant things again.”':w.war<=40?'“Badly,” says the first one. “There were more of us when we started.”':'“Some days we win,” says the first one. “Some days they do.”']]}
];
export const eventOf=e=>typeof e==='string'?REAL_MEET[Number(e.slice(1))]:MEET[e];
export function real(s,w,from,to){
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
export const arriveAt=(s,w,to,h)=>`${long(h)}, ${MAP[spot(to)].see}.`+(s.toldPart!==partOf(w)?(s.toldPart=partOf(w),' '+when(w)):'');
export function walk(s,w,to){const h=far(s.pos||'Briarwatch',to);s.legs=(s.legs||0)+h;const whole=Math.floor(s.legs);if(whole>0){pass(w,whole);s.legs-=whole;}s.pos=to;return h;}
export function meeting(s,w,from,to){const r=real(s,w,from,to);if(r){
 const p=find(s,w);if(p?.k!=='patrol')return r;if(w.tick-(s.metPatrol??-99)>96){s.metPatrol=w.tick;return r;}} // the same friendly warriors every day would be noise
 if(Math.random()>.25)return null;const met=s.metOnRoad??=[],l=MEET.map((m,i)=>[m,i]).filter(([m,i])=>!met.includes(i)&&m.ok(w,to));if(!l.length)return null;const [,i]=l[Math.floor(Math.random()*l.length)];met.push(i);if(met.length>6)met.shift();return {event:i,text:MEET[i].text};}
// When a story says that it is night, or that it is the next morning, the clock agrees.
export function clock(w,text){
 const t=text.replace(/last night|the night before/gi,''),last=re=>{let i=-1;for(const m of t.matchAll(re))i=m.index;return i;};
 const night=last(/until it is dark|\bin the dark\b|\bthe moon\b|\bat night\b|that night|moonlight|after dark|middle of the night|It is late|tonight,|in the dark woods|sun goes down/gi),day=last(/in the morning|during the day|(?:a|the) whole night|by morning|next morning|then it is morning|sun comes up|the next day|sun came up|until the morning/gi);
 const go=h=>{let k=(h-w.tick%24+24)%24;if(k>0){pass(w,k);return true;}};
 if(day>night&&!(w.tick%24>=6&&w.tick%24<=11))return go(8)&&'You wait until the sun comes up.';else if(night>day&&!(w.tick%24>=20||w.tick%24<4))return go(21)&&'You wait until it is dark.';
}
export {INSIDE};

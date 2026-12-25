// A quest without a script. The spiders are real: how many, where they live, what is hanging in their web, and whether they are asleep.
// What the player can do comes from what is in front of them, and a failed plan changes the situation instead of starting it again.
import {num,log,mood,hurtWarriors} from './sim.js';
import {partOf,walk,inVillage} from './places.js';
const cap=t=>t[0].toUpperCase()+t.slice(1),N=n=>num(n).toLowerCase();
const LAIR={
 'The woods':{in:'in the woods',to:'into the woods',web:'a web as big as a house, between four trees'},
 'The mine':{in:'in the mine',to:'into the mine',web:'a web that goes from one wall of the tunnel to the other'},
 'The river':{in:'at the river',to:'down to the river',web:'a web that hangs over the water like a bridge'},
 'The hills':{in:'in the hills',to:'up into the hills',web:'a web in front of a dark cave'}
};
export const nest=w=>{const g=w.spiders??={n:4,out:0};g.at??='The woods';return g;};
const lair=w=>LAIR[nest(w).at]||LAIR['The woods'];
// They leave when somebody scares them, and then somebody else has a problem.
export function move(w,r=Math.random(),not){const g=nest(w),l=Object.keys(LAIR).filter(x=>x!==g.at&&x!==not);g.at=l[Math.floor(r*l.length)%l.length];if(g.at==='The mine'){w.mine.afraid=false;g.mineSince=w.tick;g.took=false;}return g.at;}
export function spiderNight(w,chance,int){
 const g=nest(w);if(w.tick-(g.busy??-99)<30)return; // somebody is dealing with them right now, so the numbers do not change behind their back
 // Whoever is dead stays dead. When almost all of them are gone, it takes weeks until others come from somewhere else.
 if(g.big===undefined||g.n>=5)g.big=true;if(g.n<3&&g.big){g.big=false;g.rest=w.tick+24*int(w,14,24);}
 if(g.rest>w.tick&&g.n<3)return;if(g.rest){g.rest=0;log(w,'info','New giant spiders have come down from the hills. They are looking for a place to live.');}
 if(g.n<14&&chance(w,.45))g.n++;
 // When there are too many of them, the web gets too small. They look for a new home, and somebody else has a problem.
 if(['The woods','The river','The hills'].includes(g.at)&&g.n>=9&&!g.prey&&chance(w,.07)){const was=LAIR[g.at],at=move(w,chance(w,.5)?.0:.99);g.n-=int(w,1,3);log(w,at==='The mine'?'bad':'info',at==='The mine'?'Giant spiders have moved into the mine. All of the miners ran out.':`The giant spiders do not live ${was.in} anymore. Their new web is ${LAIR[at].in}.`);return;}
 if(g.prey&&w.tick-g.prey.since>=44){
  if(g.prey.k==='miner'){hurtWarriors(w,2);log(w,'info','A few warriors went into the mine and pulled the miner'+((g.prey.n||1)>1?'s':'')+' out of the web. The spiders bit two of them.');}
  else log(w,'bad','The spiders have eaten the cow that they took.');
  g.prey=null;}
 if(g.at==='The orc camp'){
  const o=Math.min(int(w,1,3),Math.max(0,w.orcs.n-4)),d=int(w,1,3);w.orcs.n-=o;g.n=Math.max(1,g.n-d);
  log(w,'info','People heard screams from the orc camp all night. The orcs are fighting giant spiders.');
  if(g.n<4){g.at='The woods';log(w,'info','The orcs threw the last spiders out of their camp. The spiders went back into the woods.');}
  return;}
 if(g.at==='The mine'){
  if(w.tick-(g.mineSince||0)>=144&&w.warriors>=10){hurtWarriors(w,3);g.n=Math.min(g.n,3);g.at='The woods';g.prey=null;log(w,'good','Mara sent warriors into the mine, and they drove the spiders out. The miners went back to work.');return;}
  if(w.tick-(g.mineSince||0)>=168&&!g.prey){const at=move(w,.99,'The mine');log(w,'good',`There was nothing to eat in the mine, so the giant spiders left. Now they live ${LAIR[at].in}, and the miners went back to work.`);return;}
  if(!g.prey&&!g.took&&g.n>=5&&chance(w,.35)){g.took=true;const n=int(w,1,3);g.prey={k:'miner',n,since:w.tick};g.out=w.tick;mood(w,-1);log(w,'bad',n===1?'A miner went to look at the giant spiders in the mine. Now he is hanging in their web.':`${num(n)} miners went to look at the giant spiders in the mine. Now they are hanging in the web.`);}
  return;}
 if(g.n<6||!chance(w,g.n>=9?.4:.22))return;
 if(w.orcs.n>8&&g.at==='The woods'&&chance(w,.5)){const d=int(w,1,2);w.orcs.n-=d;log(w,'info',`${d===1?'An orc':'Two orcs'} walked into a giant web in the woods and did not come home.`);return;}
 if(w.cattle<4)return;w.cattle--;g.out=w.tick;g.prey={k:'cow',since:w.tick};mood(w,-1);log(w,'bad',`Giant spiders came to the farms at night and took a cow.`);
}
// One person after the other. Everybody you cut free is really free, and the web moves a little more every time.
const SHAKE=['The web is quiet.','The web moves a little.','One of the spiders pulls in its legs.','One of the spiders opens an eye, and then seven more.','The spiders are waking up.'];
export const manyPrey=w=>nest(w).prey?.k==='miner'&&(nest(w).prey.n||1)>1;
export function cutOne(w,c,h){const p=nest(w).prey;p.n--;c.saved='miner';return [`You cut one of them free, and he crawls out of the tunnel on his hands and knees. ${p.n===1?'One miner is':num(p.n)+' miners are'} still hanging there.`,SHAKE[h]];}
export const lastOne=(w,c)=>{nest(w).prey=null;c.saved='miner';return ['You cut the last one free, and he runs. Now all of them are out, and the spiders have not noticed anything.'];};
export const caughtThere=c=>wakeUp(c,'Your knife slips, and the whole web starts to shake.');
export const active=w=>{const g=w.spiders;return !!g&&g.n>=3&&g.at!=='The orc camp'&&(g.at==='The mine'||g.out>0&&w.tick-g.out<(g.n>=9?120:48));};
const say2=(c,l)=>l[(c.seed+(c.lines=(c.lines||0)+1))%l.length];
const asleep=w=>['Morning','Afternoon'].includes(partOf(w));
const front=(c,f,near)=>{c.front=f;if(near!==undefined)c.near=near;c.did=[];c.stage=['one','awake','fled'].includes(f)?'danger':'live';};
const find=(w,c)=>{c.know=nest(w).at;c.goal=`Get rid of the giant spiders ${lair(w).in}`;};
// You are standing in front of the web, and nobody has seen you yet.
function web(w,c){
 const g=nest(w),day=asleep(w)||g.n<5;find(w,c);const here=day?g.n:Math.ceil(g.n/2);c.away=g.n-here;front(c,'nest',here);
 return [`In front of you is ${lair(w).web}. `+(day&&asleep(w)?`${num(here)} giant spiders are in it, and all of them are asleep.`:c.away?`${num(here)} giant spiders are in it. The other${c.away===1?' one is':` ${N(c.away)} are`} out hunting.`:`${num(here)} giant spiders are in it, and they are awake.`),
  (g.prey?.k==='cow'?'Something big is hanging in the web, wrapped up like a present. It says “moo”. ':g.prey?(g.prey.n||1)>1?`${num(g.prey.n)} miners are hanging in the web, wrapped up to their chins. “Please be quiet,” one of them whispers. `:'A miner is hanging in the web, wrapped up to his chin. “Please be quiet,” he whispers. ':'')+'They have not seen you.'];
}
const wakeUp=(c,t)=>{front(c,'awake',Math.min(c.near,8));return [t,c.near===1?'The spider is awake, and it is coming toward you.':`${num(c.near)} giant spiders are awake now, and all of them are coming toward you.`];};
function freed(w,c){const g=nest(w),p=g.prey;if(!p)return '';g.prey=null;c.saved=p.k;if(p.k==='cow'){w.cattle++;return 'You cut the cow out of the web, and she walks home without you.';}if((p.n||1)>1)return `You cut the ${N(p.n)} miners out of the web. “We only wanted to have a look,” they say, and they run home.`;return 'You cut the miner out of the web. “I only wanted to have a look,” he says, and he runs home.';}
// They have had enough. The first time, they look for a new home. The second time, they run in all directions.
// They pack up and move, and now they are somewhere else for everybody.
function chase(w,c,t,all=true){const g=nest(w),was=g.at,who=all?g.n===2?'Both of them':`All ${N(g.n)} of them`:g.n===1?'The last one':`The other ${N(g.n)}`,help=freed(w,c);
 if(c.moves>=1){g.n=Math.min(g.n,2);over(c,'dead');return [t,`${who} ${g.n===1&&!all?'runs':'run'} away. This time, every spider runs in a different direction. They have no home anymore.`,help];}
 const at=move(w,Math.random(),c.from);c.from=was;c.know=at;c.goal=`Get rid of the giant spiders ${lair(w).in}`;front(c,'fled');c.moves=(c.moves||0)+1;return [t,`${who} run away. You climb up a little and watch them. They go ${LAIR[at].to}.`,help];}
const over=(c,e)=>{c.ending=e;};
const S=(id,label,at,win,x={})=>({id,label,how:'wits',tier:0,at,go:'',win,sure:true,...x});
const R=(id,label,how,tier,at,go,win,lose,x={})=>({id,label,how,tier,at,go,win,lose,...x});
export function actions(w,s,c){
 const g=nest(w);g.busy=w.tick;const L=lair(w),here=s.pos||'Briarwatch',f=c.front||'none',l=[],food=s.player.items.ration>0,did=c.did||[];
 const away=!inVillage(here),wolf=!c.wolf&&w.boy.at==='forge';
 const throwFood=S('food','Throw them your food',here,()=>{s.player.items.ration--;front(c,'nest',c.near);return ['You throw your food as far as you can. They run after it, and they fight about every piece.','Now they are busy, and nobody is looking at you.'];});
 if(f==='none'&&!c.know){
  l.push(R('thread','Look for their threads at the farms','wits',0,'The farms','You walk along the fence and look at the grass.',()=>{find(w,c);return [`You find a long white thread, and it is as thick as your finger. It goes ${L.to}.`,'Now you know where they live.'];},()=>{front(c,'one',1);return ['You find a long white thread, and you pull on it. Something pulls back.','A giant spider comes out of the grass and stops right in front of you.'];}));
  if(w.witch.at==='home')l.push(S('askw','Ask the witch about the spiders','The enchanted forest',()=>{find(w,c);const n=g.n;return g.at==='The woods'?`“Oh, them,” the witch says. “They are not evil, they are only hungry. I saw their web when I picked herbs. It is in the woods, and there are ${N(n)} of them.”`:`“They do not live in the woods anymore,” the witch says. “I saw their threads this morning, and they go ${L.to}.”`;}));
  if(w.cattle>0)l.push(S('wait','Hide between the cows and wait','The farms',()=>{front(c,'pair',Math.min(2,g.n));return [c.near===2?'Two giant spiders climb over the fence, very quietly. They look at the cows, and they cannot decide which one they want.':'A giant spider climbs over the fence, very quietly.','They have not seen you.'];},{go:()=>partOf(w)==='Night'?'You sit down between the cows and wait.':'You sit down between the cows and wait until it is dark.'}));
 }
 if(f==='none'&&c.know){
  const look=()=>c.know!==g.at?(find(w,c),[`Their web is empty. New threads go ${L.to}.`]):web(w,c);
  // By day they sleep, and it is up to your feet and your luck if it stays that way.
  if(asleep(w)&&c.know===g.at)l.push(R('goto',`Go to the spiders ${L.in}`,'wits',0,g.at,'The spiders sleep during the day. You try to get close to their web without a sound.',look,()=>{web(w,c);return wakeUp(c,'A stone rolls away under your foot. It is only a small stone, but you can hear it for a very long time.');}));
  else l.push(S('goto',`Go to the spiders ${L.in}`,g.at,look));
  if(wolf)l.push(S('wolf','Ask the boy to bring the wolf','Briarwatch',()=>{c.wolf=true;return [away?'You walk back to the village.':'','You ask the boy if the wolf is afraid of spiders. “It is not afraid of anything,” he says.','The boy and the wolf come with you.'];}));
 }
 if(f==='one'){
  l.push(S('fight1','Fight the spider',here,'',{fight:()=>({kind:'spider',n:1})}));
  if(!did.includes('still'))l.push(R('still','Stand still until it goes away','wits',0,here,'You do not move, and you do not breathe.',()=>{walk(s,w,g.at);return ['It touches your face with one long leg. Then it turns around and walks home, and you walk behind it, all the way '+lair(w).to+'.',...web(w,c)];},()=>{c.did.push('still');return 'You have to sneeze. It bites you, and it is still standing in front of you.';},{harm:1}));
  l.push(R('run1','Run away from the spider','might',0,here,'You turn around and run.',()=>{front(c,'none');return 'It has eight legs, but you are faster today. After a while, you cannot hear it anymore.';},()=>{c.did.push('run1');return 'It has eight legs, and you have two. It bites you, and it is in front of you again.';},{harm:1,hide:did.includes('run1')}));
 }
 if(f==='pair'){
  l.push(S('fight2',c.near===1?'Fight the spider':'Fight both of the spiders',here,'',{fight:()=>({kind:'spider',n:c.near})}));
  l.push(R('home','Follow them to their web','wits',0,here,'You make a noise like a wolf, and they run. You run after them.',()=>{walk(s,w,g.at);return [`They never look back. You follow them all the way ${lair(w).to}.`,...web(w,c)];},()=>{return wakeUp(c,'You step on a dry branch. They stop, and they turn around.');}));
 }
 if(f==='nest'){
  l.push(S('fight',c.near===1?'Fight the spider':`Fight the ${N(c.near)} spiders`,here,'',{go:c.near>8?'Eight of them come at you first, and the others are right behind them.':'',fight:()=>({kind:'spider',n:Math.min(8,c.near),friends:c.wolf&&c.near>1?[{k:'wolf',name:'the wolf',n:7}]:[]})}));
  if(g.prey)l.push(R('free',g.prey.k==='cow'?'Cut the cow free':(g.prey.n||1)>1?'Cut the miners free':'Cut the miner free','wits',asleep(w)?0:1,here,'You take out your knife, and you try not to touch any of the threads.',()=>{const t=freed(w,c);return [t,'The spiders have not noticed anything.'];},()=>wakeUp(c,g.prey.k==='cow'?'“Moo!” says the cow.':'“Careful!” shouts the miner, much too loudly.')));
  if(!['rain','storm'].includes(w.weather)&&g.at!=='The river'&&g.prey?.k!=='miner')l.push(R('burn','Set the web on fire','wits',1,here,'You make a torch and hold it to the web.',()=>{g.n=Math.max(2,g.n-2);return chase(w,c,'It burns very fast.');},()=>wakeUp(c,'The web is wet, and it only smokes.')));
  if(g.at==='The mine')l.push(R('smoke','Fill the tunnel with smoke','wits',1,here,'You make a fire out of wet wood, and you push the smoke into the tunnel with your coat.',()=>chase(w,c,'You hear a lot of legs, all at the same time.'),()=>wakeUp(c,'The wind turns, and all the smoke comes back to you. You have to cough.')));
  if(g.at==='The river')l.push(R('cut','Cut the web so it falls into the water','wits',1,here,'The whole web hangs on two thick threads. You cut the first one.',()=>{g.n=Math.max(2,g.n-3);return chase(w,c,'Then you cut the second one, and the river takes the web away. Giant spiders cannot swim.');},()=>wakeUp(c,'The second thread is as hard as iron, and the whole web starts to shake.')));
  if(g.at==='The hills')l.push(R('rock','Roll a big rock down on the web','might',1,here,'You climb up behind the cave, find a big rock, and push.',()=>{g.n=Math.max(2,g.n-2);return chase(w,c,'The rock goes right through the web and does not stop until it is in the river.');},()=>wakeUp(c,'The rock rolls past the web. It makes a lot of noise.'),{hide:!!g.prey}));
  if(w.orcs.n>=8&&g.n>=4&&g.at!=='The mine')l.push(R('orcs','Wake them up and run to the orc camp','might',1,here,'You shake the web as hard as you can, and then you run.',()=>{const t=freed(w,c);g.at='The orc camp';g.prey=null;s.pos='The orc camp';over(c,'orcs');return ['You run right through the orc camp and out on the other side. The spiders do not follow you anymore. They have found something bigger.',t?'On the way back, you pass the empty web. '+t:''];},()=>wakeUp(c,'You fall over a root after three steps.')));
 }
 if(f==='awake'){
  l.push(S('fight',c.near===1?'Fight the spider':`Fight the ${N(c.near)} spiders`,here,'',{fight:()=>({kind:'spider',n:c.near,friends:c.wolf&&c.near>1?[{k:'wolf',name:'the wolf',n:7}]:[]})}));
  if(food)l.push(throwFood);
  if(c.wolf&&!did.includes('wolfgo'))l.push(R('wolfgo','Let the wolf play with them','presence',0,here,'The boy whistles, and the wolf jumps.',()=>{g.n=Math.max(2,g.n-1);return chase(w,c,'The wolf thinks that they are toys. It throws one of them into the air and catches it again.');},()=>{c.did.push('wolfgo');return 'Now the wolf has a web on its nose. It sits down and tries to get it off, and the spiders walk around it.';}));
  l.push(R('run','Run away from the spiders','might',0,here,'You turn around and run.',()=>{front(c,'none');find(w,c);return 'You run until it is quiet. They have gone back to their web.';},()=>{front(c,'one',1);return 'You lose all of them but one. It is faster than the others, and now it is standing in front of you.';}));
 }
 if(f==='fled'){
  l.push(S('goto',`Follow them ${L.to}`,g.at,()=>web(w,c)));
  l.push(S('done',c.who==='miner'?'Go home and tell the miners':'Go home and tell the farmer','Briarwatch',()=>{over(c,'away');return away?'You walk back to the village.':'';}));
 }
 return l.filter(a=>!a.hide);
}
// What the fight changed. The dead ones are really gone from the world.
export function fought(w,s,c,f){
 const g=nest(w),at=c.front;
 if(['one','pair'].includes(at)&&s.pos!==g.at){
  if(g.n<=2){over(c,'dead');return ['There are almost none of them left now, and they will not come back for a long time.'];}
  front(c,'none');find(w,c);return [`Its thread is still lying in the grass. It goes ${lair(w).to}. Now you know where the others live, and there are ${N(g.n)} of them.`];}
 if(at==='one'&&g.n>2){front(c,'none');find(w,c);return ['The others have gone back to their web.'];}
 if(c.away>0&&g.n>2){const k=Math.min(8,c.away,g.n);c.away=0;front(c,'awake',k);return [k===1?'Then the one that was out hunting comes home, and it sees you.':`Then the ones that were out hunting come home. There are ${N(k)} of them, and they see you.`];}
 if(g.n<=3||(c.moves||0)>=1){const t=freed(w,c),left=g.n;g.n=Math.min(g.n,2);over(c,'dead');return [left?`The last ${left===1?'one runs':N(left)+' run'} away, and ${left===1?'it does':'they do'} not look back. You cut the web down, piece by piece.`:'Nothing moves in the web anymore. You cut it down, piece by piece.',t];}
 return chase(w,c,'The others have seen enough.',false);
}
export const NEST={who:'farmer',title:'Too many legs',goal:'Find the giant spiders',gold:30,xp:85,live:true,noLeave:['danger'],stages:{},
 when:active,weight:()=>6.4,ask:['Stop the giant spiders','“Giant spiders!” shouts a farmer.'],still:w=>nest(w).n>=1,
 start:(w,s,c)=>{const g=nest(w);c.live=1;c.front='none';c.stage='live';c.did=[];c.who=g.at==='The mine'?'miner':'farmer';if(g.at==='The mine')find(w,c);else c.goal='Find the giant spiders';},
 open:(w,s,c)=>{const g=nest(w);if(g.at==='The mine')return [g.prey&&(g.prey.n||1)>1?`“Giant spiders have moved into our mine,” he says. “${num(g.prey.n)} of us went in to look at them, and now they are hanging in the web. Please get them out.”`:g.prey?'“Giant spiders have moved into our mine,” he says. “One of us went in to look at them, and now he is hanging in their web. Please get him out.”':say2(c,['“Giant spiders have moved into our mine,” he says. “I am not going in there. I have a wife. Can you do something?”','“We came to work this morning, and there was a web in the tunnel,” he says. “There were too many legs in it. Can you get them out of there?”'])];
  return [say2(c,g.prey?['“Giant spiders came to the farms last night,” he says. “They wrapped up one of my cows like a present, and they carried her away. I do not know where. She could still be alive.”','“I am not afraid of spiders,” he says. “I am afraid of spiders that can carry a cow. They took one of mine last night. Please find her.”']:['“Giant spiders took one of my cows,” he says. “They will come back for the others. I do not know where they live, but somebody has to find them.”','“The spiders have eaten my cow,” he says. “Tonight they will be hungry again. Can you stop them?”'])];},
 before:'coming at night',after:(w,s,c)=>c.ending==='orcs'?'in the orc camp now':c.ending==='away'?'gone from here':'almost all gone',
 // If you give up, they are still hungry.
 fail:(w,s,c)=>{const g=nest(w);if(g.at==='The mine')return 'The spiders are still in the mine, and nobody can work there.';if(g.at==='The orc camp'||g.n<4||w.cattle<5)return '';g.out=w.tick;if(g.prey)return 'The spiders are still there, and so is the cow.';w.cattle--;g.prey={k:'cow',since:w.tick};log(w,'bad','Giant spiders came to the farms at night and took a cow.');return `That night, the spiders come to the farms and take another cow. There are ${N(g.n)} of them left.`;},
 done:(w,s,c)=>{const g=nest(w),L=LAIR[g.at];g.out=0;mood(w,4);if(c.ending==='dead'){g.n=Math.min(g.n,2);g.at='The woods';log(w,'good','A stranger fought the giant spiders. There are almost none of them left.');}
  else if(c.ending==='orcs')log(w,'good','A stranger led the giant spiders right into the orc camp.');else log(w,'info',`A stranger drove the giant spiders out of their web. They went ${L.to}, and now they live there.`);},
 end:(w,s,c)=>{const g=nest(w),m=c.who==='miner';
  const who=m?(c.saved==='miner'?'The miner tells everybody that he was never afraid. ':''):c.saved==='cow'?'The cow is already standing in front of her door. ':'';
  if(c.ending==='away')return who+(m?'“Thank you,” say the miners. “Where did they go?” You tell them, and they are very happy that it is not the mine.':g.at==='The mine'?'“They are in the mine now?” asks the farmer. He thinks about it. “The miners are not going to like that,” he says.':'“So they are still alive,” says the farmer. He looks at his cows. “But they are not here,” he says, and he gives you your money.');
  if(c.ending==='orcs')return who+(m?'The miners listen for a while. Far away, orcs are screaming.':'In the evening, you can hear the orcs scream. The farmer smiles for the first time today.');
  return who+(m?'That evening, you can hear pickaxes in the mine again.':say2(c,['The farmer counts his cows in the evening. Then he counts them again, because he likes the number.','That night, the farmer sleeps in his own bed again, and not between his cows.']));},
 over:'The spiders are gone. Nobody asks why.'};

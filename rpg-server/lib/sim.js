// The world. Everything here runs by itself, one game hour at a time, with no AI.
// Every rule comes from the world map Reesh approved. Change a number here and the whole world follows.
export const VERSION=1,HOUR_MS=300000;
export function newWorld(seed=Date.now()%2147483647){return {v:VERSION,tick:6,rng:seed||1,
 folk:34,farmers:12,miners:8,warriors:18,wounded:0,food:300,cattle:22,mood:65,gear:60,
 dragon:{full:88},team:{away:false,due:0,lost:0,lastLost:null,cargo:null},mystery:null,
 orcs:{n:24,food:80},posts:{walls:7,farms:4,mine:2,road:2},worry:'farms',
 smith:{iron:10,hurt:0},boy:{at:'forge',since:0,bold:0,quiet:0},wolf:{hurt:0},mine:{afraid:false,since:0},
 witch:{at:'home',since:0,herbs:8,near:18},wizard:{home:true,until:150,need:null,brew:0},
 healers:{herbs:6},elves:{mushrooms:3},shop:{potion:5,great:1,weapon:1,armor:1,food:6},
 field:{scrap:0,since:0},stolen:null,events:[{t:6,k:'start',x:'A new day begins in Briarwatch.'}]};}
export const rnd=w=>{w.rng=(w.rng+0x6D2B79F5)|0;let t=Math.imul(w.rng^w.rng>>>15,1|w.rng);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const chance=(w,p)=>rnd(w)<p,int=(w,a,b)=>a+Math.floor(rnd(w)*(b-a+1));
export const people=w=>w.folk+w.farmers+w.miners+w.warriors+w.wounded+4;
export const foodDays=w=>w.food/people(w);
export const orcDays=w=>w.orcs.food/Math.max(1,w.orcs.n);
export const dragonMood=w=>w.dragon.full>=70?'happy':w.dragon.full>=40?'fine':w.dragon.full>=15?'hungry':'starving';
export const smithWorks=w=>w.boy.at==='forge'&&w.smith.hurt<=0;
export function log(w,k,x){w.events.push({t:w.tick,k,x});if(w.events.length>160)w.events.splice(0,w.events.length-160);}
export function mood(w,n){w.mood=Math.max(5,Math.min(100,w.mood+n));}
export function feed(w,n){w.dragon.full=Math.min(100,w.dragon.full+n);}
export function hurtWarriors(w,total){total=Math.min(w.warriors,Math.max(0,Math.round(total)));const dead=Math.floor(total/2);w.warriors-=total;w.wounded+=total-dead;if(dead)mood(w,-2*dead);return {dead,hurt:total-dead};}
function battlefield(w,n){if(n>0){w.field.scrap+=Math.ceil(n);w.field.since=w.tick;}}
const lost=l=>l.dead&&l.hurt?`${num(l.dead)} died and ${l.hurt===1?'one was':num(l.hurt).toLowerCase()+' were'} hurt`:l.dead?`${num(l.dead)} died`:l.hurt?`${num(l.hurt)} ${l.hurt===1?'was':'were'} hurt`:'';
export const num=n=>['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'][n]||String(n);
// Orcs against warriors. Better weapons help the village.
function fight(w,orcs,guards){
 const r=guards*(.7+w.gear/140)*1.25/Math.max(1,orcs),won=chance(w,r/(r+.9));
 const dead=Math.min(w.orcs.n,Math.round(guards*(won?.45:.2)*(.5+rnd(w)))),l=guards?hurtWarriors(w,orcs*(won?.12:.3)*(.4+rnd(w))):{dead:0,hurt:0};
 w.orcs.n-=dead;battlefield(w,dead+l.dead);return {won,dead,l};
}
function dawn(w){
 const sky=rnd(w);w.weather=sky<.12?'storm':sky<.22?'fog':sky<.42?'rain':'clear';
 // Farms, meals and the herd.
 const eat=people(w),grown=Math.round(w.farmers*6.4);w.food+=grown-eat;
 if(w.cattle>=2&&chance(w,Math.min(.8,w.cattle*.03)*(w.cattle>30?.4:1)))w.cattle++;
 if(w.food<eat&&w.cattle>2){w.cattle--;w.food+=45;}
 if(w.food<0){w.food=0;const d=Math.min(w.folk-8,int(w,1,2));if(d>0){w.folk-=d;log(w,'bad',`${num(d)} ${d===1?'person':'people'} died of hunger in the village.`);}mood(w,-6);}
 w.food=Math.min(560,w.food);
 // Healing house.
 if(w.wounded){const care=w.healers.herbs>0;const well=Math.min(w.wounded,care?int(w,0,2):chance(w,.4)?1:0);w.wounded-=well;w.warriors+=well;if(care)w.healers.herbs-=Math.min(w.healers.herbs,Math.ceil(w.wounded/4)||1);else if(w.wounded&&chance(w,.25)){w.wounded--;mood(w,-2);log(w,'bad','A wounded warrior died because the healers had no herbs left.');}}
 if(w.smith.hurt>0)w.smith.hurt--;
 // More orcs keep arriving from wherever they were driven out of. Hungry camps shrink.
 w.orcs.food+=int(w,7,12)-w.orcs.n*.9;
 if(w.orcs.n<48&&chance(w,w.orcs.n<14?.95:.55))w.orcs.n+=int(w,1,2);
 if(w.orcs.food<=0){w.orcs.food=0;if(w.orcs.n>10&&chance(w,.5))w.orcs.n--;}
 w.orcs.food=Math.min(w.orcs.n*7,w.orcs.food);
 // Slow help from the rest of Veronium, only when the village is nearly empty.
 if(w.folk<20?chance(w,.35):w.folk<40&&chance(w,.05)){w.folk+=2;w.newcomers={since:w.tick};log(w,'info','A family from another town moved to Briarwatch.');}
 if(w.farmers<8&&w.folk>12){w.farmers++;w.folk--;}if(w.miners<5&&w.folk>12){w.miners++;w.folk--;}
 if(w.warriors+w.wounded<20&&w.folk>14&&chance(w,.38)){w.warriors++;w.folk--;log(w,'info','A villager picked up a sword and joined the warriors.');}
 mood(w,(foodDays(w)>2?1:-2)+(w.boy.at!=='forge'||witchGone(w)?-1:0)+(w.mood<50?1:0));
 w.gear=Math.max(10,w.gear-2.5);w.shop.food=Math.min(8,w.shop.food+(foodDays(w)>1.5?2:0));
}
function assign(w){
 const free=w.warriors-(w.team.away?0:3);let left=Math.max(0,free);const walls=Math.min(left,Math.max(3,Math.round(left*.45)));left-=walls;
 const p={walls,farms:0,mine:0,road:0},places=['farms','mine','road'],order=places.includes(w.worry)?[w.worry,...places.filter(x=>x!==w.worry)]:places,share=[.6,.25,.15];
 order.forEach((k,i)=>{p[k]=i===2?left-p[order[0]]-p[order[1]]:Math.round(left*share[i]);});w.posts=p;
 if(w.mine.afraid&&p.mine>=5&&w.tick-w.mine.since>=48){w.mine.afraid=false;log(w,'good','Mara sent enough warriors to guard the mine, so the miners went back to work.');}
}
function sendTeam(w){
 if(w.team.away||w.dragon.full>=65)return;
 if(w.team.lastLost!==null&&w.tick-w.team.lastLost<48)return;
 if(w.warriors<6){if(!w.team.none){w.team.none=true;log(w,'bad','There are not enough warriors left to take food to the dragon.');}return;}
 w.team.none=false;let cargo;if(w.cattle>=3){w.cattle--;cargo={what:'a cow',fill:42};}else if(chance(w,.6))cargo={what:'a deer they hunted',fill:25};else return log(w,'bad','The village had nothing to send the dragon today.');
 w.warriors-=3;w.team={...w.team,away:true,due:w.tick+8,cargo};log(w,'info',`Three warriors left for the mountain with ${cargo.what} for the dragon.`);
}
function teamArrives(w){
 const {cargo}=w.team;w.team.away=false;
 const robbed=orcDays(w)<2.5&&chance(w,Math.max(.06,.32-w.posts.road*.06));
 if(robbed){w.orcs.food+=cargo.fill;w.team.lost+=3;w.team.lastLost=w.tick;w.mystery={cause:'orcs',since:w.tick};w.worry='road';battlefield(w,2);mood(w,-6);log(w,'bad','The warriors who took food to the dragon did not come back. Nobody knows why.');w.events.at(-1).s='Orcs killed them on the road.';return;}
 if(w.dragon.full<40){feed(w,cargo.fill+12);w.team.lost+=3;w.team.lastLost=w.tick;w.mystery={cause:'dragon',since:w.tick};mood(w,-6);log(w,'bad','The warriors who took food to the dragon did not come back. Nobody knows why.');w.events.at(-1).s='The dragon was so hungry that she ate them too.';return;}
 feed(w,cargo.fill);w.warriors+=3;w.team.lost=0;w.mystery=null;log(w,'good','The dragon was fed, and all three warriors came home.');
}
export function kill(w,n){n=Math.min(n,Math.max(0,w.orcs.n-4));w.orcs.n-=n;w.field.scrap+=n;w.field.since=w.tick;return n;}
export const witchGone=w=>!['home','woods'].includes(w.witch.at);
// The witch is smart. She stays home when it is too dangerous, and she is careful after something went wrong.
function witchDay(w){
 const h=w.tick%24,x=w.witch;if(witchGone(w))return;
 if(h===9){
  if(x.guard>0)x.guard--;const danger=orcDays(w)<1.5&&!(x.guard>0);
  if(x.wary>0){x.wary--;return;}
  if(danger){if(!x.afraid&&x.herbs<9){x.afraid=true;log(w,'info','The witch says that there are too many orcs in the woods. She will not go out for herbs.');}return;}
  if(x.afraid&&orcDays(w)>2){x.afraid=false;log(w,'info','The witch thinks that the woods are safe enough again.');}
  if(!x.afraid&&x.herbs<14){x.at='woods';x.far=x.near<4;}
 }
 if(h===15&&x.at==='woods'){
  const guard=x.guard>0?.3:1,storm=w.weather==='storm'?.3:w.weather==='fog'?.2:0,hungry=orcDays(w)<2.2?.13:.04,far=x.far?.15:0;
  if(chance(w,(storm+hungry+far)*guard)){
   const r=rnd(w)*(storm+hungry+far),orcs=r<hungry,rare=w.tick-(x.taken??-9999)>24*45;
   x.at=orcs?(rare&&chance(w,.3)?'captive':'hiding'):r<hungry+storm?(chance(w,.6)?'lost':'hurt'):chance(w,.5)?'hurt':'lost';if(x.at==='captive')x.taken=w.tick;
   x.since=w.tick;x.count=(x.count||0)+1;x.afraid=false;mood(w,-3);log(w,'bad','The witch went into the woods for herbs and did not come home.');
   w.events.at(-1).s={captive:'Orcs caught her.',hiding:'She is hiding from orcs.',lost:'She got lost in bad weather.',hurt:'She fell and cannot walk.'}[x.at];return;
  }
  x.at='home';const got=x.far?5:Math.min(6,x.near);if(!x.far)x.near-=got;x.herbs+=got;
 }
 if(h===18&&x.at==='home'){
  while(x.herbs>=2&&w.shop.potion<7&&chance(w,.7)){x.herbs-=2;w.shop.potion++;}
  if(w.healers.herbs<4&&x.herbs>0){const g=Math.min(3,x.herbs);x.herbs-=g;w.healers.herbs+=g;}
 }
}
// The boy can never be killed or caught. The worst that can happen is that he and the wolf are gone, and nobody knows where.
// The wolf is magical and as tall as a cow. Up to three orcs are no problem for it.
export const WOLF_BEATS=3;
function boyDay(w){
 if(w.boy.at!=='forge')return;w.boy.quiet++;
 const fresh=w.field.scrap>0&&w.tick-w.field.since<96;if(!fresh)return;
 if(!chance(w,(w.smith.iron<4?.4:.06)+w.boy.bold*.04+w.boy.quiet*.012))return;
 const met=chance(w,(orcDays(w)<2?.6:.38)+w.boy.bold*.04)?int(w,1,7):0;
 if(met>WOLF_BEATS){w.boy.at='missing';w.boy.since=w.tick;mood(w,-6);log(w,'bad','The blacksmith’s boy went out with the wolf and did not come home. Nobody knows where they are.');w.events.at(-1).s=`They ran from ${num(met).toLowerCase()} orcs and are hiding in an old watchtower.`;return;}
 const dead=Math.min(met,Math.max(0,w.orcs.n-4));w.orcs.n-=dead;
 const got=Math.min(5,w.field.scrap);w.field.scrap-=got;w.smith.iron+=got;w.boy.bold=Math.min(5,w.boy.bold+1);w.boy.quiet=0;
 log(w,'info',`The blacksmith’s boy sneaked onto a battlefield with the wolf and brought back iron.${dead?` ${num(dead)} ${dead===1?'orc':'orcs'} tried to stop them, and the wolf killed ${dead===1?'it':'them all'}.`:''}`);
}
export function freeCaptive(w,who){const p=w[who];p.at=who==='boy'?'forge':'home';p.since=0;if(who==='boy'){w.boy.bold=0;w.boy.quiet=0;}mood(w,8);}
function rescues(w){
 if(['hiding','lost','hurt'].includes(w.witch.at)&&w.tick-w.witch.since>=60){const was=w.witch.at;freeCaptive(w,'witch');w.witch.wary=was==='hurt'?6:3;log(w,'info',was==='hurt'?'After two days, the witch came home with a broken stick under her arm. She has to rest her leg.':'After two days, the witch found her own way home. She says that it was nothing.');}
 if(w.boy.at==='missing'&&w.tick-w.boy.since>=96){freeCaptive(w,'boy');log(w,'good','After four days, the blacksmith’s boy and the wolf found their own way home. They were tired and very hungry.');}
 // If no hero shows up, the village pays for it with its own people. The witch always makes it home.
 if(w.witch.at==='captive'&&w.tick-w.witch.since>=96){
  if(w.warriors>=9){const l=hurtWarriors(w,int(w,3,6));freeCaptive(w,'witch');w.witch.wary=5;log(w,'bad',`Mara sent warriors to the orc camp to save the witch. They brought her home, but ${lost(l).toLowerCase()}.`);}
  else{freeCaptive(w,'witch');w.witch.wary=5;w.witch.herbs=0;log(w,'info','The witch escaped from the orcs in the night and walked home.');}
 }
}
function orcNight(w){
 const d=orcDays(w),n=w.orcs.n;
 if(w.field.scrap>0&&chance(w,.5)){w.orcs.food+=Math.min(18,w.field.scrap*3);w.field.scrap=Math.max(0,w.field.scrap-3);}
 if(d>=3.2)return;
 const happy=dragonMood(w)==='happy';
 if(d<1&&n>=16&&chance(w,.55)){ // starving: attack the village
  const party=Math.round(n*.7);
  if(happy&&chance(w,.8)){const dead=Math.round(party*.4);w.orcs.n-=dead;battlefield(w,dead);mood(w,3);log(w,'good','Orcs attacked the village at night, but the dragon came down from the mountain and burned them. The rest ran.');return;}
  const f=fight(w,party,w.posts.walls+Math.round(w.folk/12));
  if(f.won){log(w,'good',`Orcs attacked the village at night. The warriors held the walls${lost(f.l)?', but '+lost(f.l).toLowerCase():''}.`);mood(w,2);}
  else{const taken=Math.min(Math.max(0,w.folk-8),int(w,2,4)),food=Math.min(w.food,int(w,60,110));w.folk-=taken;w.food-=food;w.orcs.food+=food;if(taken)w.prisoners={n:taken+(w.prisoners?.n||0),since:w.tick};mood(w,-10);w.worry='walls';log(w,'bad',`Orcs broke into the village at night. They took food${taken?` and ${num(taken).toLowerCase()} people`:''}.`);}
  return;
 }
 if(!chance(w,d<1.8?.72:.42))return;
 const party=Math.min(n,int(w,6,10)),r=rnd(w),place=r<.55?'farms':r<.82?'mine':'farms';
 if(place==='farms'){
  if(happy&&chance(w,.75)){const dead=Math.min(n,int(w,1,3));w.orcs.n-=dead;battlefield(w,dead);log(w,'good','Orcs came for the cattle, but the dragon was watching the farms. She burned some and chased off the rest.');return;}
  const f=fight(w,party,w.posts.farms);w.worry='farms';
  if(f.won)return log(w,'good',`Orcs tried to rob the farms. The warriors stopped them${lost(f.l)?', but '+lost(f.l).toLowerCase():''}.`);
  const cows=Math.min(Math.max(0,w.cattle-2),int(w,2,4)),food=Math.min(w.food,int(w,25,50));w.cattle-=cows;w.food-=food;w.orcs.food+=food+cows*20;w.stolen={cows,food,since:w.tick};mood(w,-3);
  if(chance(w,.25)&&w.farmers>6)w.farmers--;
  return log(w,'bad',`Orcs robbed the farms at night. They took ${cows?`${num(cows).toLowerCase()} ${cows===1?'cow':'cows'} and `:''}food.`);
 }
 const f=fight(w,party,w.posts.mine);
 if(f.won)return log(w,'good',`Orcs came to the mine. The warriors there stopped them${lost(f.l)?', but '+lost(f.l).toLowerCase():''}.`);
 w.worry='mine';w.orcs.food+=int(w,10,25);if(!w.mine.afraid){w.mine.afraid=true;w.mine.since=w.tick;}
 if(w.miners>4&&chance(w,.5)){w.miners--;w.digger={since:w.tick};log(w,'bad','Orcs attacked the mine and took a miner. The other miners will not go back.');}else log(w,'bad','Orcs attacked the mine. The miners got away, but they will not go back.');
 mood(w,-3);
}
function dragonHour(w){
 w.dragon.full=Math.max(0,w.dragon.full-.5);
 if(w.dragon.full<15&&w.tick%24===17){
  const d=Math.min(Math.max(0,w.folk-8),int(w,3,6)),c=Math.min(w.cattle,2);w.folk-=d;w.cattle-=c;w.food=Math.max(0,w.food-40);const l=hurtWarriors(w,int(w,1,4));feed(w,48);mood(w,-16);
  w.mourn={d:d+l.dead,since:w.tick};log(w,'bad',`The dragon was starving, so she attacked the village. ${num(d+l.dead)} ${d+l.dead===1?'person':'people'} died.`);
 }
}
const NEEDS=['orc teeth','glowing mushrooms','crystals from the mine','ash from a battlefield'];
function wizardDay(w){
 if(w.tick>=w.wizard.until){w.wizard.home=!w.wizard.home;w.wizard.until=w.tick+(w.wizard.home?int(w,100,170):int(w,40,80));w.wizard.need=null;log(w,'info',w.wizard.home?'The wizard came back to the village.':'The wizard left to sell his spells and potions in other towns.');}
 if(!w.wizard.home)return;
 if(++w.wizard.brew>=4&&w.shop.great<2){w.shop.great++;w.wizard.brew=0;}
 if(!w.wizard.need&&chance(w,.45))w.wizard.need=NEEDS[int(w,0,NEEDS.length-1)];
 // His best friend comes first. He brings her something himself when she is close to starving.
 if(w.dragon.full<22&&chance(w,.3)){feed(w,22);log(w,'info','The wizard was seen carrying food up the mountain to the dragon.');}
}
export function hour(w){
 if(w.boy.at==='captive')w.boy.at='missing';w.wolf.hurt=0;w.tick++;const h=w.tick%24;dragonHour(w);
 if(h===6)dawn(w);if(h===7){assign(w);wizardDay(w);rescues(w);}if(h===8)sendTeam(w);
 if(w.team.away&&w.tick>=w.team.due)teamArrives(w);
 witchDay(w);if(h===10)boyDay(w);
 if(h===12&&!w.mine.afraid)w.smith.iron=Math.min(30,w.smith.iron+Math.round(w.miners*.4));
 if(h===14&&smithWorks(w)){if(w.smith.iron>=2){w.smith.iron-=2;w.gear=Math.min(100,w.gear+5);if(chance(w,.3)&&w.shop.weapon<3)w.shop.weapon++;else if(chance(w,.3)&&w.shop.armor<2)w.shop.armor++;w.smith.idle=false;}else if(!w.smith.idle){w.smith.idle=true;log(w,'bad','The blacksmith ran out of iron and had to stop working.');}}
 if(h===2)orcNight(w);
 if(h===20){w.witch.near=Math.min(20,w.witch.near+2);if(w.shop.potion>0&&chance(w,.5))w.shop.potion--;if(w.elves.mushrooms<=0){w.elves.mushrooms=6;log(w,'info','The high elves ran out of glowing mushrooms, so they finally got up and picked some more.');}else if(chance(w,.5))w.elves.mushrooms--;}
 if(w.prisoners&&w.tick-w.prisoners.since>=60){w.orcs.food+=w.prisoners.n*18;mood(w,-8);log(w,'bad','The people who were carried off by orcs never came home.');w.prisoners=null;}
 if(w.digger&&w.tick-w.digger.since>=48){w.orcs.food+=18;w.digger=null;}
 if(w.stolen&&w.tick-w.stolen.since>72)w.stolen=null;
 return w;
}
export function pass(w,hours){for(let i=0;i<hours;i++)hour(w);return w;}
// Truths a player may be told, in plain words.
export const dayOf=t=>Math.floor(t/24)+1;

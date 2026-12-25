import {spiderNight} from './nest.js';
// The world. Everything here runs by itself, one game hour at a time, with no AI.
// Every rule comes from the world map Reesh approved. Change a number here and the whole world follows.
import {walkAll,send,orcMorning,warriorMorning,orcsAtHome,chase} from './roads.js';
export const VERSION=1,HOUR_MS=300000;
export function newWorld(seed=Date.now()%2147483647){return {v:VERSION,tick:6,rng:seed||1,
 folk:34,farmers:12,miners:8,warriors:18,wounded:0,food:300,cattle:22,mood:65,gear:60,
 dragon:{full:88},team:{away:false,due:0,lost:0,lastLost:null,cargo:null},mystery:null,
 orcs:{n:24,food:80},graves:0,undead:0,vets:5,war:50,king:20,band:null,help:null,griffins:{n:4,cow:-999},posts:{walls:7,farms:4,mine:2,road:2},worry:'farms',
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
export function hurtWarriors(w,total){total=Math.min(w.warriors,Math.max(0,Math.round(total)));let dead=0;for(let i=0;i<total;i++)if(chance(w,.38))dead++;w.warriors-=total;w.wounded+=total-dead;let old=0;for(let i=0;i<dead;i++)if(w.vets>0&&chance(w,.55*w.vets/Math.max(1,w.warriors+total))){w.vets--;old++;}
 w.vets=Math.min(w.vets||0,w.warriors+w.wounded+(w.team?.away?3:0));if(dead){mood(w,-2*dead-2*old);w.fallen={n:dead,since:w.tick};}return {dead,hurt:total-dead};}
// Whoever lives through a won fight may become a veteran.
export function learned(w,n){for(let i=0;i<n;i++)if(w.vets<w.warriors&&chance(w,.05))w.vets++;}
export function battlefield(w,n){if(n>0){w.field.scrap+=Math.ceil(n);w.field.since=w.tick;}}
export const lost=l=>l.dead&&l.hurt?`${num(l.dead)} died and ${l.hurt===1?'one was':num(l.hurt).toLowerCase()+' were'} hurt`:l.dead?`${num(l.dead)} died`:l.hurt?`${num(l.hurt)} ${l.hurt===1?'was':'were'} hurt`:'';
export const num=n=>['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'][n]||String(n);
// A real fight, round by round. Everybody who is still standing rolls to hit. A side that loses too many people may lose its nerve and run.
export function battle(w,a,b){
 const s={a:a.n,b:b.n};let x=a.n,y=b.n,won=null;
 for(let round=0;round<12&&!won;round++){
  let hx=0,hy=0;for(let i=0;i<x;i++)if(chance(w,a.p))hx++;for(let i=0;i<y;i++)if(chance(w,b.p))hy++;
  y=Math.max(0,y-hx);x=Math.max(0,x-hy);
  if(x<=0&&y<=0)won=chance(w,.5)?'a':'b';else if(y<=0)won='a';else if(x<=0)won='b';
  else{const fa=!a.fearless&&1-x/s.a>.3&&chance(w,.45),fb=!b.fearless&&1-y/s.b>.3&&chance(w,.45);if(fa&&!fb)won='b';else if(fb&&!fa)won='a';}
 }
 return {won:won==='a'||!won&&x>=y,downA:s.a-x,downB:s.b-y};
}
// Better weapons help everybody. Veterans hit harder. Villagers are brave, but nobody has ever taught them how to fight.
export const steel=w=>.125+w.gear/520+.09*Math.min(1,(w.vets||0)/Math.max(1,w.warriors)),VILLAGER=.08,ORC=.17,DEAD=.13,GRIFFIN=.3;
export const grave=(w,n)=>{w.graves=Math.min(40,(w.graves||0)+n);};
// Orcs against warriors. Better weapons and good cover help the village.
function fight(w,orcs,guards,cover=1,villagers=0){
 orcs=Math.max(1,Math.round(orcs));guards=Math.round(guards);villagers=Math.round(villagers);const all=guards+villagers;if(all<=0)return {won:false,dead:0,l:{dead:0,hurt:0}};
 const f=battle(w,{n:all,p:(guards*steel(w)+villagers*VILLAGER)/all},{n:orcs,p:ORC*cover}),dead=Math.min(Math.max(0,w.orcs.n-4),f.downB),folk=Math.min(villagers,Math.round(f.downA*villagers/all*1.4)),l=hurtWarriors(w,f.downA-folk);
 let lostFolk=0;for(let i=0;i<folk;i++)if(w.folk>8&&chance(w,.35)){w.folk--;lostFolk++;}l.dead+=lostFolk;
 w.orcs.n-=dead;w.king=Math.min(100,w.king+dead*.8);battlefield(w,dead+l.dead);grave(w,dead+l.dead);if(f.won)learned(w,guards);return {won:f.won,dead,l};
}
export const cost=l=>lost(l)?', but '+lost(l).toLowerCase():'';
// The dead who are not buried in time get up again. They do not eat, they are not afraid, and they attack anybody.
// The warriors who were sent to the camp have arrived. Orcs who are out looking for food are not there.
function attackCamp(w,p){
 const f=fight(w,Math.max(4,orcsAtHome(w)*.7),p.n,1.1);p.n=Math.max(1,p.n-f.l.dead-f.l.hurt);
 log(w,f.won?'good':'bad',f.won?`The warriors reached the orc camp. They won and killed ${num(f.dead).toLowerCase()} orcs${cost(f.l)}.`:`The warriors reached the orc camp, but the orcs were too strong${lost(f.l)?'. '+lost(f.l):''}.`);if(f.won){mood(w,4);w.orcs.food*=.7;}else mood(w,-4);
}
const home=w=>{const t=w.team;w.warriors+=t.n;w.wounded+=t.hurt;t.away=false;t.n=0;t.hurt=0;};
function atDragon(w){
 const t=w.team,{cargo}=t;if(!cargo)return;
 if(w.dragon.full<40){feed(w,cargo.fill+12);t.away=false;t.cargo=null;t.lost+=3;t.lastLost=w.tick;t.n=0;t.hurt=0;w.mystery={cause:'dragon',since:w.tick};mood(w,-6);log(w,'bad','The warriors who took food to the dragon did not come back. Nobody knows why.');w.events.at(-1).s='The dragon was so hungry that she ate them too.';return 'gone';}
 feed(w,cargo.fill);t.cargo=null;t.fed=true;
}
// Somebody has reached the place they were walking to.
function arrive(w,p,place){
 if(p.k==='team'){if(place==='The mountain')return atDragon(w);const all=w.team.n===3,fed=w.team.fed;home(w);if(fed){w.team.lost=0;w.mystery=null;log(w,'good',all?'The dragon was fed, and all three warriors came home.':'The dragon was fed, and the warriors who were left came home.');}return;}
 if(p.k==='attack'&&place==='The orc camp')return void attackCamp(w,p);
 if(p.k==='band'){const n=w.band.n;w.orcs.n+=n;w.orcs.food+=n*1.5;log(w,'bad',`${num(n)} new orcs reached the camp in the woods.`);w.band=null;return;}
 if(p.k==='help'){const n=w.help.n;w.help=null;w.warriors+=n;if(chance(w,.3)&&w.vets<w.warriors)w.vets++;mood(w,3);log(w,'good',`${num(n)} new warriors from other towns in Veronium reached the village.`);return;}
 if(p.k==='hunt'){if(place==='The orc camp'){w.orcs.food+=(p.food||0)+(p.loot?.dragon||0);return;}p.food=int(w,2,5);if(place==='The battlefield'){const s=Math.min(4,w.field.scrap);w.field.scrap-=s;p.food+=s*2;}return;}
 if(p.k==='raid'){if(place==='The orc camp'){if(p.loot)w.orcs.food+=(p.loot.food||0)+(p.loot.cows||0)*20+(p.loot.dragon||0);return;}return raidArrives(w,p);}
 if(p.k==='undead'&&p.night){if(place==='The orc camp')return deadAtCamp(w,p);return deadAtWall(w,p);}
}
function undeadNight(w){
 w.graves??=0;w.undead??=0;
 const up=w.weather==='fog'?.24:.16;let rise=0;for(let i=0;i<w.graves;i++)if(chance(w,up))rise++;
 rise=Math.min(rise,30-w.undead);if(rise>0){w.graves-=rise;const first=w.undead<=0;w.undead+=rise;if(first)log(w,'bad','Some of the dead on the old battlefield have stood up again.');}
 if(w.undead<24&&chance(w,.06)){const k=int(w,2,4);w.undead+=k;log(w,'bad',`${num(k)} undead came out of the woods at night. Nobody in the village knows who they used to be.`);}
 if(w.undead<4||!chance(w,.16+w.undead*.008))return;
 send(w,'undead',Math.min(w.undead,int(w,4,10)),'The battlefield',[chance(w,.4)?'The orc camp':'Briarwatch'],{night:true});
}
function deadAtCamp(w,p){
 const f=battle(w,{n:Math.max(2,Math.round(orcsAtHome(w)*.5)),p:ORC},{n:p.n,p:DEAD,fearless:true}),dead=Math.min(Math.max(0,w.orcs.n-4),f.downA);w.orcs.n-=dead;p.n-=f.downB;w.undead=Math.max(0,w.undead-f.downB);grave(w,dead);log(w,'info',`The undead attacked the orc camp at night.${dead?` ${num(dead)} ${dead===1?'orc':'orcs'} died.`:''}`);
}
function deadAtWall(w,p){
 const f=battle(w,{n:Math.max(1,w.posts.walls+2),p:steel(w)},{n:p.n,p:DEAD*.75,fearless:true}),l=hurtWarriors(w,f.downA);p.n-=f.downB;w.undead=Math.max(0,w.undead-f.downB);grave(w,l.dead);
 if(f.won){log(w,'good',`The undead came to the village at night. The warriors stopped them at the wall${cost(l)}.`);return;}
 const d=Math.min(Math.max(0,w.folk-8),int(w,1,3));w.folk-=d;grave(w,d);mood(w,-7);w.worry='walls';log(w,'bad',`The undead got into the village at night. ${d?`${num(d)} ${d===1?'villager':'villagers'} died.`:'Everybody hid, and nobody died.'}`);
}
// Griffins live on the cliffs and love beef. They come by day, out of the sky, whether the orcs are hungry or not.
function griffinDay(w){
 const g=w.griffins??={n:4,cow:-999};
 if(w.tick%72===13&&g.n<8&&chance(w,.35))g.n++;
 if(['storm','fog'].includes(w.weather)||w.cattle<4||!chance(w,.035*g.n))return;
 if(w.dragon.full>=40&&w.dragon.full<85&&chance(w,.35)){if(chance(w,.4)&&g.n>2)g.n--;log(w,'good','A griffin tried to take a cow, but the dragon does not share. She chased it across the whole sky.');return;}
 if(w.posts.farms&&chance(w,Math.min(.5,w.posts.farms*.09))){if(chance(w,.3)&&g.n>2)g.n--;log(w,'good','A griffin came for a cow. The warriors at the farms chased it away with arrows.');return;}
 w.cattle--;g.cow=w.tick;mood(w,-1);log(w,'bad','A griffin came down from the sky and flew away with a cow.');
}
// Somewhere out there, all of Veronium is fighting the orc king. Some weeks go well, and some do not.
function war(w){
 if(w.wall>0)w.wall--;
 w.war=Math.max(5,Math.min(95,w.war+int(w,-5,5)));w.king=Math.max(5,w.king-1.5);
 const z=rnd(w);
 if(z<.035){w.war=Math.max(5,w.war-14);w.news={bad:true,since:w.tick};mood(w,-4);log(w,'bad','A town somewhere in Veronium has fallen to the orc king.');if(!w.band)w.band={n:int(w,8,13),due:w.tick+36};if(chance(w,.6)){w.folk+=2;w.newcomers={since:w.tick};}}
 else if(z<.07){w.war=Math.min(95,w.war+14);w.news={bad:false,since:w.tick};mood(w,5);log(w,'good','A town somewhere in Veronium has beaten the orcs of the king.');if(!w.help)w.help={n:int(w,4,6),due:w.tick+36};}
 if(!w.band&&w.orcs.n<46&&chance(w,.2+(100-w.war)/400+w.king/350+(w.orcs.n<14?.25:0))){w.band={n:int(w,4,9)+(w.king>60?3:0),due:w.tick+30};log(w,'bad',`Drums in the night. The orc king is sending ${w.king>60?'a big group of ':''}new orcs.`);}
 if(!w.help&&w.warriors+w.wounded<19&&chance(w,.04+w.war/560)){w.help={n:int(w,3,6),due:w.tick+30};log(w,'info','A messenger rode into the village. New warriors are on their way to Briarwatch.');}
}
// A storm can break the fence. Then the cows are really gone, until somebody finds them or somebody else does.
function strays(w){
 if(w.strays&&w.tick-w.strays.since>=36){const n=w.strays.n,home=Math.floor(n/2);w.cattle+=home;w.orcs.food+=(n-home)*20;w.strays=null;log(w,'bad',`${home?`${num(home)} of the cows that ran away in the storm came home on ${home===1?'its':'their'} own.`:'None of the cows came home after the storm.'} The orcs found the others first.`);}
 if(!w.strays&&w.weather==='storm'&&w.cattle>=8&&w.tick-(w.strayLast??-999)>140){const n=int(w,3,5);w.cattle-=n;w.strays={n,since:w.tick};w.strayLast=w.tick;log(w,'bad',`The storm broke a fence at the farms, and ${num(n).toLowerCase()} cows ran away.`);}
}
function dawn(w){
 const sky=rnd(w);w.weather=sky<.12?'storm':sky<.22?'fog':sky<.42?'rain':'clear';strays(w);if(w.strays)w.weather='storm';
 // Farms, meals and the herd.
 const eat=people(w),grown=Math.round(w.farmers*7);w.food+=grown-eat;
 if(w.cattle>=2&&chance(w,Math.min(.8,w.cattle*.03)*(w.cattle>30?.4:1)))w.cattle++;
 if(w.food<eat&&w.cattle>2){w.cattle--;w.food+=45;}
 if(w.food<0){w.food=0;const d=Math.min(w.folk-8,int(w,1,2));if(d>0){w.folk-=d;log(w,'bad',`${num(d)} ${d===1?'person':'people'} died of hunger in the village.`);}mood(w,-6);}
 w.food=Math.min(560,w.food);
 // Healing house.
 if(w.wounded){const care=w.healers.herbs>0;const well=Math.min(w.wounded,care?int(w,0,2):chance(w,.4)?1:0);w.wounded-=well;w.warriors+=well;if(care)w.healers.herbs-=Math.min(w.healers.herbs,Math.ceil(w.wounded/4)||1);else if(w.wounded&&chance(w,.25)){w.wounded--;mood(w,-2);log(w,'bad','A wounded warrior died because the healers had no herbs left.');}}
 if(w.smith.hurt>0)w.smith.hurt--;
 // The camp near Briarwatch is one small piece of a big war. Both armies send new people here, in groups, by road.
 w.orcs.food+=int(w,4,8)-w.orcs.n*.9;if(w.orcs.food<=0){w.orcs.food=0;if(w.orcs.n>10&&chance(w,.5))w.orcs.n--;}w.orcs.food=Math.min(w.orcs.n*7,w.orcs.food);
 war(w);
 // The village buries its dead when it can. The oldest undead fall apart.
 w.graves=Math.max(0,(w.graves||0)-(w.mood<30?0:1));if(w.undead>0&&chance(w,.2))w.undead--;
 // Slow help from the rest of Veronium, only when the village is nearly empty.
 if(w.folk<20?chance(w,.35):w.folk<40&&chance(w,.05)){w.folk+=2;w.newcomers={since:w.tick};log(w,'info','A family from another town moved to Briarwatch.');}
 if(w.farmers<8&&w.folk>12){w.farmers++;w.folk--;}if(w.miners<5&&w.folk>12){w.miners++;w.folk--;}
 if(w.warriors+w.wounded<9&&w.folk>14&&chance(w,.38)){w.warriors++;w.folk--;log(w,'info','A villager picked up a sword and joined the warriors.');}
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
 w.warriors-=3;w.team={...w.team,n:3,hurt:0,fed:false,away:true,due:w.tick+8,cargo};log(w,'info',`Three warriors left for the mountain with ${cargo.what} for the dragon.`);
 send(w,'team',3,'Briarwatch',['The mountain road','The mountain']);
}
export function kill(w,n){n=Math.min(n,Math.max(0,w.orcs.n-4));w.orcs.n-=n;w.field.scrap+=n;w.field.since=w.tick;w.graves=Math.min(40,(w.graves||0)+n);return n;}
export const witchGone=w=>!['home','woods'].includes(w.witch.at);
// The witch is smart. She stays home when it is too dangerous, and she is careful after something went wrong.
function witchDay(w){
 const h=w.tick%24,x=w.witch;if(!x.strong){x.strong=true;x.lostAt=w.tick;if(witchGone(w)){x.at='home';x.since=0;log(w,'good','The witch came home. She says that she was never lost, and that the others were looking in the wrong place.');}}
 x.afraid=false;x.wary=0;if(witchGone(w))return; // she is a real witch: she is not scared of the woods, and almost nothing can stop her
 if(h===9){
  if(x.guard>0)x.guard--;const danger=orcDays(w)<1.5&&!(x.guard>0);
  if(x.wary>0){x.wary--;return;}
  if(danger){if(!x.afraid&&x.herbs<9){x.afraid=true;log(w,'info','The witch says that there are too many orcs in the woods. She will not go out for herbs.');}return;}
  if(x.afraid&&orcDays(w)>2){x.afraid=false;log(w,'info','The witch thinks that the woods are safe enough again.');}
  if(!x.afraid&&x.herbs<14){x.at='woods';x.far=x.near<4;}
 }
 if(h===15&&x.at==='woods'&&w.tick-(x.lostAt??-999)<24*240){ // orcs who try it are sorry
  if(w.orcs.n>8&&chance(w,.02)){const d=int(w,1,2);w.orcs.n-=d;log(w,'good',`${d===1?'An orc':'Two orcs'} tried to catch the witch in the woods. She came home with a basket full of herbs, and nobody has seen ${d===1?'him':'them'} since.`);}
  x.at='home';const got=x.far?5:Math.min(6,x.near);if(!x.far)x.near-=got;x.herbs+=got;
 }
 if(h===15&&x.at==='woods'){
  const guard=x.guard>0?.3:1,storm=w.weather==='storm'?.3:w.weather==='fog'?.2:0,hungry=orcDays(w)<2.2?.13:.04,far=x.far?.15:0;
  if(chance(w,(storm+hungry+far)*guard)){
   const r=rnd(w)*(storm+hungry+far),orcs=r<hungry,rare=w.tick-(x.taken??-9999)>24*45;
   x.at=orcs?(rare&&chance(w,.3)?'captive':'hiding'):r<hungry+storm?(chance(w,.6)?'lost':'hurt'):chance(w,.5)?'hurt':'lost';if(x.at==='captive')x.taken=w.tick;
   x.since=w.tick;x.lostAt=w.tick;x.count=(x.count||0)+1;x.afraid=false;mood(w,-3);log(w,'bad','The witch went into the woods for herbs and did not come home.');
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
 if(w.truce>w.tick||w.hold>w.tick)return; // hold: a hero is getting the village ready right now, and the attack waits for the end of that story
 // without their captain, nobody tells them to attack
 const d=orcDays(w),n=w.orcs.n;
 if(w.field.scrap>0&&chance(w,.5)){w.orcs.food+=Math.min(18,w.field.scrap*3);w.field.scrap=Math.max(0,w.field.scrap-3);}
 if(d>=3.2)return;
 const happy=dragonMood(w)==='happy';
 if(orcsAtHome(w)<6)return;
 if(d<1&&n>=16&&chance(w,.55))return void send(w,'raid',Math.round(orcsAtHome(w)*.75),'The orc camp',['Briarwatch'],{army:true}); // starving: attack the village
 if(!chance(w,d<1.8?.72:.42))return;
 send(w,'raid',Math.min(orcsAtHome(w),int(w,6,10)),'The orc camp',[rnd(w)<.73?'The farms':'The mine']);
}
function raidArrives(w,p){
 const n=w.orcs.n,happy=dragonMood(w)==='happy',back=(f)=>{p.n=Math.max(1,p.n-f.dead);};
 if(p.army){
  let party=p.n,burned=0;
  if(happy&&chance(w,w.dragon.full>=85?.3:.55)){burned=Math.min(party,Math.max(0,n-4),int(w,3,7));party-=burned;p.n=Math.max(1,party);w.orcs.n-=burned;battlefield(w,burned);grave(w,Math.floor(burned/2));
   if(party<=9){mood(w,3);log(w,'good','Orcs attacked the village at night, but they woke up the dragon. She burned some of them, and the rest ran.');return;}
   log(w,'info',`An army of orcs came to the village at night. The dragon burned ${num(burned).toLowerCase()} of them. Then she had enough and flew home, and the rest kept coming.`);}
  const f=fight(w,party,w.posts.walls,.74-(w.wall||0)*.002,w.folk/8);back(f);
  if(f.won){log(w,'good',`Orcs attacked the village at night. The warriors held the walls${lost(f.l)?', but '+lost(f.l).toLowerCase():''}.`);mood(w,2);}
  else{const taken=Math.min(Math.max(0,w.folk-8),int(w,2,4)),food=Math.min(w.food,int(w,60,110));w.folk-=taken;w.food-=food;p.loot={food,people:taken};if(taken)w.prisoners={n:taken+(w.prisoners?.n||0),since:w.tick};mood(w,-10);w.worry='walls';log(w,'bad',`Orcs broke into the village at night. They took food${taken?` and ${num(taken).toLowerCase()} people`:''}.`);chase(w,'Briarwatch',p);}
  return;
 }
 const party=p.n;
 if(p.warned){log(w,'good',`Orcs came to ${p.x===0?'the farms':'the mine'}, but somebody had warned the people there. The orcs found nothing.`);return;}
 if(p.x===0){
  if(happy&&chance(w,w.dragon.full>=85?.3:.5)){const dead=Math.min(Math.max(0,n-4),int(w,1,3));w.orcs.n-=dead;battlefield(w,dead);log(w,'good','Orcs came for the cattle, but the dragon thinks that the cows are hers. She burned some of the orcs and chased off the rest.');return;}
  const f=fight(w,party,w.posts.farms,.85);back(f);w.worry='farms';
  if(f.won)return void log(w,'good',`Orcs tried to rob the farms. The warriors stopped them${lost(f.l)?', but '+lost(f.l).toLowerCase():''}.`);
  const cows=Math.min(Math.max(0,w.cattle-2),int(w,2,4)),food=Math.min(w.food,int(w,25,50));w.cattle-=cows;w.food-=food;p.loot={food,cows};w.stolen={cows,food,since:w.tick};mood(w,-3);
  if(chance(w,.25)&&w.farmers>6)w.farmers--;
  log(w,'bad',`Orcs robbed the farms at night. They took ${cows?`${num(cows).toLowerCase()} ${cows===1?'cow':'cows'} and `:''}food.`);chase(w,'The farms',p);return;
 }
 const f=fight(w,party,w.posts.mine,.8);back(f);
 if(f.won)return void log(w,'good',`Orcs came to the mine. The warriors there stopped them${lost(f.l)?', but '+lost(f.l).toLowerCase():''}.`);
 if(w.spiders?.at==='The mine'){const d=Math.min(2,p.n-1);w.orcs.n=Math.max(4,w.orcs.n-d);back({dead:d});w.spiders.n=Math.max(1,w.spiders.n-1);log(w,'info','Orcs wanted to attack the mine, but giant spiders live there now. The orcs ran home.');return;}
 w.worry='mine';p.loot={dragon:int(w,10,25)};if(!w.mine.afraid){w.mine.afraid=true;w.mine.since=w.tick;}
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
// The wizard only asks for something when he has a reason. Each of them helps the village in its own way.
export const NEEDS=[
 [w=>w.wounded>=2,'glowing mushrooms','wounded'],[w=>(w.undead||0)>=2&&w.field.since>0,'ash from a battlefield','undead'],
 [w=>w.orcs.n>=20,'orc teeth','orcs'],[w=>w.shop.great===0,'crystals from the mine','potions']];
function wizardDay(w){
 if(w.tick>=w.wizard.until){w.wizard.home=!w.wizard.home;w.wizard.until=w.tick+(w.wizard.home?int(w,100,170):int(w,40,80));w.wizard.need=null;w.exes=null;log(w,'info',w.wizard.home?'The wizard came back to the village.':'The wizard left to sell his spells and potions in other towns.');}
 if(!w.wizard.home)return;
 if(++w.wizard.brew>=4&&w.shop.great<2){w.shop.great++;w.wizard.brew=0;}
 w.wizard.job??=w.tick;const now=NEEDS.find(n=>n[1]===w.wizard.need);if(w.wizard.need&&!now?.[0](w)&&w.tick-(w.wizard.job??-99)>72)w.wizard.need=null;
 if(!w.wizard.need&&chance(w,.45)){const l=NEEDS.filter(n=>n[0](w));if(l.length)w.wizard.need=l[int(w,0,l.length-1)][1];}
 // His best friend comes first. He brings her something himself when she is close to starving.
 if(w.dragon.full<22&&chance(w,.3)){feed(w,22);log(w,'info','The wizard was seen carrying food up the mountain to the dragon.');}
}
export function hour(w){
 w.vets??=Math.round(w.warriors*.3);w.war??=50;w.king??=20;w.band??=null;w.help??=null;
 if(w.boy.at==='captive')w.boy.at='missing';w.wolf.hurt=0;w.tick++;const h=w.tick%24;dragonHour(w);
 if(h===6)dawn(w);if(h===7){assign(w);wizardDay(w);rescues(w);}if(h===8)sendTeam(w);
 if(h===5)orcMorning(w);if(h===9||h===15)warriorMorning(w,h===15);if(h===23)orcNight(w);if(h===2)undeadNight(w);walkAll(w,arrive);
 w.exes=null;witchDay(w);if(h===10)boyDay(w);
 if(h===12&&!w.mine.afraid&&w.spiders?.at!=='The mine')w.smith.iron=Math.min(30,w.smith.iron+Math.round(w.miners*.4));
 if(h===14&&smithWorks(w)){if(w.smith.iron>=2){w.smith.iron-=2;w.gear=Math.min(100,w.gear+5);if(chance(w,.3)&&w.shop.weapon<3)w.shop.weapon++;else if(chance(w,.3)&&w.shop.armor<2)w.shop.armor++;w.smith.idle=false;}else if(!w.smith.idle){w.smith.idle=true;log(w,'bad','The blacksmith ran out of iron and had to stop working.');}}
 if(h===13)griffinDay(w);if(h===22)spiderNight(w,chance,int);
 if(h===20){w.witch.near=Math.min(20,w.witch.near+2);if(w.shop.potion>0&&chance(w,.5))w.shop.potion--;if(w.elves.mushrooms<=0){w.elves.mushrooms=6;log(w,'info','The high elves ran out of glowing mushrooms, so they finally got up and picked some more.');}else if(chance(w,.5))w.elves.mushrooms--;}
 if(w.prisoners&&w.tick-w.prisoners.since>=60){w.orcs.food+=w.prisoners.n*18;mood(w,-8);log(w,'bad','The people who were carried off by orcs never came home.');w.prisoners=null;}
 if(w.digger&&w.tick-w.digger.since>=48){w.orcs.food+=18;w.digger=null;}
 if(w.stolen&&w.tick-w.stolen.since>72)w.stolen=null;
 return w;
}
export function pass(w,hours){for(let i=0;i<hours;i++)hour(w);return w;}
// Truths a player may be told, in plain words.
export const dayOf=t=>Math.floor(t/24)+1;

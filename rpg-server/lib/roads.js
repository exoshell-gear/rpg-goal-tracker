// Everybody who is outside the village has a real place on the map, and walks there step by step.
// Two groups only fight when they really meet. Nobody appears out of nowhere.
import {MAP} from './places.js';
import {battle,rnd,num,log,mood,feed,hurtWarriors,steel,lost,cost,grave,battlefield,learned,ORC,DEAD,GRIFFIN,orcDays} from './sim.js';
const chance=(w,p)=>rnd(w)<p,int=(w,a,b)=>a+Math.floor(rnd(w)*(b-a+1)),CAMP='The orc camp',HOME='Briarwatch';
export const SIDE={patrol:'us',chase:'us',attack:'us',team:'us',help:'us',hunt:'orc',raid:'orc',band:'orc',undead:'dead'};
const WHERE={'Briarwatch':'near the village','The enchanted forest':'near the village','The farms':'near the farms','The river':'at the river','The old bridge':'at the old bridge','The woods':'in the woods','The battlefield':'on the old battlefield','The mine':'near the mine','The hills':'in the hills','The mountain road':'on the mountain road','The mountain':'on the mountain','The south road':'on the south road','The orc camp':'near the orc camp','The old watchtower':'near the old watchtower','The old mine shaft':'in the empty fields'};
export const nearest=p=>Object.entries(MAP).map(([k,q])=>[k,Math.hypot(q.x-p.x,q.y-p.y)]).sort((a,b)=>a[1]-b[1])[0][0];
export const whereIs=p=>WHERE[nearest(p)];
export const out=w=>w.out??=[];
export function send(w,k,n,from,path,x={}){const a=MAP[from]||from;w.ids=(w.ids||0)+1;const p={id:w.ids,k,n,x:a.x,y:a.y,path,wait:0,met:[],...x};out(w).push(p);return p;}
const size=(w,p)=>p.k==='team'?w.team.n:p.k==='help'?w.help?.n||0:p.k==='band'?w.band?.n||0:p.n;
const away=(w,...ks)=>out(w).filter(p=>ks.includes(p.k)).reduce((n,p)=>n+p.n,0);
export const orcsAtHome=w=>Math.max(0,w.orcs.n-away(w,'hunt','raid'));
const turnBack=p=>{p.path=[SIDE[p.k]==='orc'?CAMP:HOME];p.wait=0;p.back=true;};
export function drop(w,p){ // whatever the orcs were carrying goes back to the village
 if(!p.loot)return '';const {cows=0,food=0,people=0}=p.loot,got=[];w.cattle+=cows;w.food+=food;if(cows)got.push(cows===1?'the cow':'the cows');else if(food)got.push('the food');
 if(people&&w.prisoners){const n=Math.min(people,w.prisoners.n);w.folk+=n;w.prisoners.n-=n;if(w.prisoners.n<=0)w.prisoners=null;got.push('the people');}
 if(cows||food)w.stolen=null;p.loot=null;return got.length?` They brought ${got.join(' and ')} back home.`:'';
}
const orcsDie=(w,p,n)=>{const d=Math.min(Math.max(0,w.orcs.n-4),n);if(p.k==='band')w.band.n=Math.max(0,w.band.n-n);else{w.orcs.n-=d;p.n=Math.max(0,p.n-n);}return p.k==='band'?n:d;};
const remove=(w,p)=>{w.out=out(w).filter(q=>q!==p);};
// Two groups see each other.
function meet(w,a,b){
 if(SIDE[a.k]!=='us'&&SIDE[b.k]==='us'||SIDE[a.k]==='dead'&&SIDE[b.k]==='orc')[a,b]=[b,a];
 const at=whereIs(a),na=size(w,a),nb=size(w,b);if(na<=0||nb<=0)return;
 if(SIDE[a.k]==='orc'){ // orcs against the undead
  const f=battle(w,{n:na,p:ORC},{n:nb,p:DEAD,fearless:true}),d=orcsDie(w,a,f.downA);b.n-=f.downB;w.undead=Math.max(0,w.undead-f.downB);grave(w,d);if(f.won)turnBack(b);else turnBack(a);
  log(w,'info',`Orcs and the undead ran into each other ${at}.${d?` ${num(d)} ${d===1?'orc':'orcs'} died.`:''}`);return;}
 const orcs=SIDE[b.k]==='orc',friends=out(w).filter(p=>p!==a&&['patrol','chase'].includes(p.k)&&Math.hypot(p.x-a.x,p.y-a.y)<.5),extra=(a.k==='team'||a.k==='help'?friends.reduce((n,p)=>n+p.n,0):0)+(a.friend?2:0),us=na+extra;
 const f=battle(w,{n:us,p:steel(w)+(a.k==='team'?.03:0)},{n:nb,p:orcs?ORC:DEAD,fearless:!orcs});
 const k=orcs?orcsDie(w,b,f.downB):Math.min(b.n,f.downB);if(!orcs){b.n-=k;w.undead=Math.max(0,w.undead-k);}else{w.king=Math.min(100,w.king+k*.8);battlefield(w,k);grave(w,k);}
 const them=orcs?'orcs':'the undead',Them=orcs?'Orcs':'The undead';
 if(a.k==='team')return teamFight(w,a,b,f,us,Them,at);
 if(a.k==='help'){const d=Math.min(na,Math.round(f.downA*na/us));w.help.n-=d;grave(w,d);battlefield(w,d);if(f.won)turnBack(b);
  if(w.help.n<=0){w.help=null;remove(w,a);mood(w,-6);log(w,'bad',`${Them} attacked the new warriors ${at}. None of them made it to the village.`);}
  else log(w,d?'bad':'good',`${Them} attacked the new warriors ${at}. ${d?`${num(w.help.n)} of ${num(na).toLowerCase()} got away, and they are still coming.`:'They won, and all of them are still on their way.'}`);return;}
 const l=hurtWarriors(w,f.downA);a.n=Math.max(0,a.n-f.downA);battlefield(w,l.dead);grave(w,l.dead);
 if(f.won){learned(w,na);const back=orcs?drop(w,b):'';turnBack(b);if(back)mood(w,4);
  log(w,'good',`Warriors and ${them} fought ${at}, and ${orcs?'the orcs ran away':'the warriors won'}${orcs&&k?`. ${num(k)} ${k===1?'orc':'orcs'} died`:''}${lost(l)?(orcs&&k?'. On our side, '+lost(l).toLowerCase():'. '+lost(l)):''}.${back}`);if(l.dead+l.hurt)turnBack(a);}
 else{w.worry='road';turnBack(a);log(w,'bad',`Warriors and ${them} fought ${at}, and our warriors had to run${lost(l)?'. '+lost(l):''}.`);}
}
// The three warriors who feed the dragon. Each of them can fall, get hurt or get away.
function teamFight(w,p,b,f,us,name,at,griffin){
 const t=w.team,had=!!t.cargo;let down=Math.min(t.n,Math.round(f.downA*t.n/us));const orcs=b&&SIDE[b.k]==='orc';if(!orcs&&down>=t.n)down=t.n-1;
 let d=0;for(let i=0;i<down;i++)if(chance(w,griffin?.25:.5))d++;if(orcs&&!f.won&&down>=t.n)d=t.n;
 t.n-=down;t.hurt+=down-d;const fell={dead:d,hurt:down-d};if(d){mood(w,-2*d);grave(w,d);battlefield(w,d);}
 const way=had?'on the way to the dragon':'on the way home from the dragon';
 if(f.won&&t.n>0){if(b)turnBack(b);log(w,'good',`${name} attacked the warriors ${way}, ${at}. The warriors won${cost(fell)}.${had?' They still have the food.':''}`);return;}
 if(orcs){if(had)b.loot={dragon:t.cargo.fill};w.worry='road';turnBack(b);}if(griffin&&had)w.griffins.cow=w.tick;
 if(t.n+t.hurt<=0){t.away=false;t.cargo=null;t.lost+=3;t.lastLost=w.tick;w.mystery={cause:'orcs',since:w.tick};mood(w,-4);remove(w,p);log(w,'bad','The warriors who took food to the dragon did not come back. Nobody knows why.');w.events.at(-1).s=`Orcs killed them ${at}.`;return;}
 t.cargo=null;t.fed??=false;if(had)t.failed=true;turnBack(p);
 log(w,'bad',griffin?`${name} came down on the warriors ${at}${had?' and took the food for the dragon':''}${cost(fell)}.`:`${name} attacked the warriors ${way}, ${at}${had?', and the food is lost':''}${lost(fell)?'. '+lost(fell):''}. The rest got away.`);
}
// The orcs in the camp look for food by day. The hungrier they are, the more of them go out.
export function orcMorning(w){
 const d=orcDays(w),groups=(chance(w,d<2.5?.95:.75)?1:0)+(w.orcs.n>=20&&chance(w,d<2.5?.6:.35)?1:0);
 const spots=['The woods','The woods','The hills','The river','The mountain road','The mountain road','The old bridge',...(w.field.scrap>2?['The battlefield','The battlefield']:[]),...(d<2.5?['The mountain road']:[])];
 for(let i=0;i<groups;i++){const free=orcsAtHome(w)-4;if(free<2)return;const to=spots[int(w,0,spots.length-1)];send(w,'hunt',Math.min(free,int(w,2,d<2.5?7:6)),CAMP,['The hills','The river','The mountain road'].includes(to)?['The woods',to]:[to],{stay:int(w,3,7)});}
 // They have heard about the new warriors, so they wait for them on the road.
 if(w.help&&!w.help.safe&&w.help.due-w.tick<=24&&chance(w,.12+w.orcs.n*.01)){const free=orcsAtHome(w)-4;if(free>=2)send(w,'hunt',Math.min(free,int(w,3,8)),CAMP,['The south road'],{stay:Math.max(1,w.help.due-w.tick+1)});}
 if(w.undead>=4&&chance(w,.25))send(w,'undead',Math.min(w.undead,int(w,2,5)),'The battlefield',[['The woods','The mountain road','The south road'][int(w,0,2)]],{stay:6});
}
export function warriorMorning(w,late){
 if(!late&&w.warriors>=15&&w.orcs.n<30&&chance(w,.07)){send(w,'attack',Math.round(w.warriors*.6),HOME,[CAMP]);log(w,'info','Mara sent warriors to attack the orc camp.');return;}
 const n=Math.min(w.warriors,Math.max(2,w.posts.road+int(w,0,2)));if(n<2)return;
 const to=w.team.away||chance(w,.25)?'The mountain road':w.help&&w.help.due-w.tick<12?'The south road':['The woods','The woods','The battlefield','The old bridge','The river'][int(w,0,4)];
 send(w,'patrol',n,HOME,[to],{stay:int(w,2,4)});
}
// When the orcs get away with something, warriors sometimes run after them. Cows and people who do not want to come are slow.
export function chase(w,from,raid){if(w.warriors<5||!chance(w,.45))return;send(w,'chase',Math.min(w.warriors,Math.max(3,Math.min(8,w.posts.road+int(w,2,3)))),from,[CAMP],{wait:1,after:raid.id});}
const speed=p=>p.k==='raid'&&p.loot&&(p.loot.cows||p.loot.people)?.6:p.k==='undead'?.8:1;
export const slow=speed;
function sync(w){
 const has=k=>out(w).some(p=>p.k===k),o=out(w);
 w.out=o.filter(p=>p.k==='band'?w.band&&w.band.due-w.tick<=7:p.k==='help'?w.help&&w.help.due-w.tick<=7:p.k==='team'?w.team.away:true);
 for(const p of w.out)if(['hunt','raid'].includes(p.k))p.n=Math.min(p.n,w.orcs.n);
 if(w.band&&w.band.due-w.tick<=5&&!has('band'))send(w,'band',w.band.n,{x:0,y:-1.2-Math.max(0,w.band.due-w.tick-1.4)},['The south road',CAMP]);
 if(w.help&&w.help.due-w.tick<=5&&!has('help'))send(w,'help',w.help.n,{x:0,y:-Math.max(1.2,w.help.due-w.tick)},[HOME]);
 if(w.team.away&&!has('team'))send(w,'team',3,HOME,[w.team.cargo?'The mountain':HOME],{});
}
// One hour on the map, in small steps, so that nobody can walk through anybody else.
export function walkAll(w,arrive){
 sync(w);const eyes=(w.weather==='fog'?.55:w.weather==='storm'?.7:.95)*(w.tick%24<5||w.tick%24>20?.85:1);
 for(const p of out(w))p.move=p.wait>0?(p.wait--,0):speed(p);
 for(let i=0;i<4;i++){
  for(const p of [...out(w)]){if(p.move<=0||!p.path.length)continue;const q=MAP[p.path[0]],d=Math.hypot(q.x-p.x,q.y-p.y),s=speed(p)/4;
   if(d>s){p.x+=(q.x-p.x)/d*s;p.y+=(q.y-p.y)/d*s;continue;}
   p.x=q.x;p.y=q.y;const place=p.path.shift();if(!p.path.length){p.move=0;if(place===HOME&&SIDE[p.k]==='us'||place===CAMP&&SIDE[p.k]==='orc'){arrive(w,p,place);remove(w,p);}else if(arrive(w,p,place)!=='gone'){if(p.stay){p.wait=p.stay;p.stay=0;}turnHome(p);}else remove(w,p);}
  }
  const l=out(w);for(let a=0;a<l.length;a++)for(let b=a+1;b<l.length;b++){const p=l[a],q=l[b];if(SIDE[p.k]===SIDE[q.k]||p.met.includes(q.id)||(p.k==='help'||q.k==='help')&&w.help?.safe||Math.hypot(p.x-q.x,p.y-q.y)>.4)continue;p.met.push(q.id);q.met.push(p.id);if(chance(w,eyes))meet(w,p,q);}
  w.out=out(w).filter(p=>size(w,p)>0||p.k==='team'&&w.team.away);
 }
 // Griffins see everything that walks on the mountain road.
 const t=out(w).find(p=>p.k==='team');if(t&&!t.sky&&w.team.cargo&&t.y>1){t.sky=true;if(!['storm','fog'].includes(w.weather)&&chance(w,.03*(w.griffins?.n||0))){const g=chance(w,.25)?2:1,f=battle(w,{n:w.team.n,p:steel(w)+.03},{n:g,p:GRIFFIN});if(f.downB&&w.griffins.n>2)w.griffins.n-=Math.min(f.downB,w.griffins.n-2);teamFight(w,t,null,f,w.team.n,g>1?'Two griffins':'A griffin',whereIs(t),true);}}
}
const turnHome=p=>{p.back=true;p.path=[SIDE[p.k]==='us'?HOME:SIDE[p.k]==='orc'?CAMP:'The battlefield'];};

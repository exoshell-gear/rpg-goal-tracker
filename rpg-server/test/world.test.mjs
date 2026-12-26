import test from 'node:test';import assert from 'node:assert/strict';
import {newWorld,pass,hour} from '../lib/sim.js';import {QUESTS} from '../lib/quests.js';import {begin as first_,turn as raw_,sealed,upgrade} from '../lib/play.js';const first=(...a)=>{let r=first_(...a);for(let p=r.state.pending;p?.kind==='arrive'||p?.type==='offer';p=r.state.pending)r=raw_(r.state,{id:p.type==='offer'?'decline':'go'},a[1]);return r;};const turn_=(...a)=>{let r=raw_(...a);for(;;){const p=r.state.pending;if(r.scene.action.type==='pack')r=raw_(r.state,{take:['rope','lamp','meat']},...a.slice(2));else if(p?.type==='offer')r=raw_(r.state,{id:'accept'},...a.slice(2));else if(p?.kind==='arrive')r=raw_(r.state,{id:'go'},...a.slice(2));else return r;}};import {open} from '../lib/engine.js';import {GONE} from '../lib/quests.js';GONE.clear(); // the quests that are not offered anymore still have to work for whoever is in the middle of one
import {playTurn,readWorld} from '../lib/store.js';
process.env.DEEPINFRA_API_KEY='local-only-test';
// A player in the tests fights with any move that is ready. Every other test step sees fights as one step.
const turn=(s,i,w,...r)=>{let x=turn_(s,i,w,...r);while(x.scene.action.type==='fight'){for(const p of x.scene.narration)assert(p&&!/undefined|NaN|null|\[object/.test(p),p);const a=x.scene.action,m=a.moves,k=m[Math.floor(Math.random()*m.length)];x=turn_(x.state,a.flee&&Math.random()<.02?{id:'flee'}:{id:'m:'+k.id},w,...r);}return x;};
const begin=(who,w)=>{let r=first(who,w);while(r.scene.action.options?.[0]?.id==='go')r=turn(r.state,{id:'go'},w);return r;};
const sane=w=>{const walk=(o,p)=>{for(const [k,v] of Object.entries(o)){if(p===''&&['lives','meets','trail','herds'].includes(k))continue;if(/^(out|bodies)\./.test(p)&&['x','y','px','py'].includes(k))assert(Number.isFinite(v));else if(typeof v==='number')assert(Number.isFinite(v)&&(v>=0||k==='rng'||k==='cow'||k==='quiet'||k==='since'),p+k+'='+v);else if(v&&typeof v==='object')walk(v,p+k+'.')}};walk(w,'')};
const goTo=(r,w,id)=>r.scene.action.options?.some(o=>o.id==='q:'+id)?turn(r.state,{id:'q:'+id},w):r;
test('the world runs for a year without breaking',()=>{for(let i=1;i<20;i++){const w=newWorld(i);for(let d=0;d<365;d++){pass(w,24);sane(w);assert(w.folk>=8&&w.orcs.n>=4)}}});
test('hundreds of heroes play thousands of turns, and every line is complete',()=>{
 const ends={},per={},rolls=[];let r0=0;
 for(let i=1;i<=400;i++){const w=pass(newWorld(i*13),i%900),cls=['Warrior','Mage','Rogue'][i%3];let r=begin({mode:'custom',className:cls,name:'Test'},w),s=r.state;const rand=n=>1+Math.floor(Math.random()*n);
  for(let t=0;t<60;t++){
   const sc=r.scene;assert((sc.narration.length>=1||sc.action.village)&&sc.narration.length<=14&&sc.narration.every(p=>p.length<=440));for(const p of sc.narration){assert(typeof p==='string'&&p.length>8,JSON.stringify(sc));assert(!/undefined|NaN|null|\[object|\bFen\b|Elsin|Ilya|Torren|Auren|goblin/i.test(p),p);assert(/[.!?]”?$/.test(p),p);assert(p.split(/\s+/).length<170,p)}
   assert(!/\b(dice|roll|DC|odds)\b/.test(JSON.stringify(sc.action.options||'')));sane(w);
   const a=sc.action;let input;
   if(a.type==='roll'){input={auto:true};r0++}else if(a.type==='end'){ends[a.status]=(ends[a.status]||0)+1;if(a.status==='completed'){assert(sc.victory.gold>=0);per[s.quest.id]=(per[s.quest.id]||0)+1;rolls.push(s.quest.rolls||1)}input=sc.town?.heal&&s.player.gold>=sc.town.heal.price?{heal:true}:{id:'return'}}
   else{assert(a.options.length>=1);if(s.pending.status==='quiet')ends.quiet=(ends.quiet||0)+1;let o=a.options.filter(x=>x.id!=="decline"||rand(15)===1);if(!o.length)o=a.options;input={id:o[rand(o.length)-1].id};const b=sc.town?.shop?.find(g=>g.stock&&g.price<=s.player.gold&&!(g.kind==='gear'&&g.owned));if(b&&rand(8)===1)input={shop:b.id}}
   hour(w);r=turn(JSON.parse(JSON.stringify(s)),input,w,rand);s=r.state;}}
 console.log('ends',ends,'\nwon',per,'\nrolls per win',(rolls.reduce((a,b)=>a+b,0)/rolls.length).toFixed(1));
});
test('saves work, old characters move over, and a turn never happens twice',async()=>{
 const rows={living:null,turns:new Map()};const query=async(q,a=[])=>{if(/^SELECT state/.test(q))return {rows:rows.living?[{...structuredClone(rows.living),now:new Date()}]:[]};if(/^INSERT INTO world.living/.test(q)){rows.living={state:JSON.parse(a[0]),skipped:a[1],epoch:new Date()};return {rows:[]}}if(/^UPDATE world.living/.test(q)){rows.living.state=JSON.parse(a[0]);rows.living.skipped=a[1];return {rows:[]}}if(/^SELECT scene/.test(q)){const s=rows.turns.get(a[0]+a[1]);return {rows:s?[{scene:JSON.parse(s)}]:[]}}if(/^INSERT INTO world.live_turns/.test(q)){rows.turns.set(a[0]+a[1],a[3])}return {rows:[]}};
 const db={connect:async()=>({query,release(){}})};
 const a=await playTurn({identity:{mode:'custom',name:'Ann'}},{db});assert(a.token);const id=a.action.options?.[0].id||'return';
 const go=()=>playTurn({existing:open(a.token),token:a.token,input:{id}},{db});const x=await go(),y=await go();assert.deepEqual(x.narration,y.narration);assert.equal(x.token,y.token);
 const before=(await readWorld(0,db)).state.tick;const after=(await readWorld(24,db)).state.tick;assert.equal(after,before+24);assert.equal((await readWorld(0,db)).state.tick,after);
 const old=upgrade({kind:'living-preview',adventureId:'briarwatch-living',turn:9,history:[],identity:{name:'Bro',inventory:['Steel sword']},player:{hp:3,maxHp:14,gold:33,xp:120,level:2,skills:{might:3,wits:1,presence:2},equipment:['Steel sword','Forged armor'],consumables:{minor:2}}});assert.equal(old.player.gold,33);assert.equal(old.player.items.minor,2);assert.equal(old.player.gear.armor,true);const n=turn(old,{id:'b'},pass(newWorld(5),50));assert(n.scene.narration.length||n.scene.action.village);
});

test('every new quest can be played to the end, by every choice, and two people can need you at once',()=>{
 const set={band:w=>{w.band={n:7,due:w.tick+24}},escort:w=>{w.help={n:4,due:w.tick+24}},undead:w=>{w.undead=9},griffin:w=>{w.griffins={n:5,cow:w.tick}},spiders:w=>{w.spiders={n:9,out:w.tick}},carried:w=>{w.prisoners={n:3,since:w.tick}},digger:w=>{w.digger={since:w.tick}},forge:w=>{w.smith.idle=true;w.boy.at='forge'},mourn:w=>{w.mourn={d:4,since:w.tick}},hope:w=>{w.mood=20},recruits:w=>{w.warriors=5;w.folk=30},horde:w=>{w.orcs.n=44},hungry:w=>{w.food=40},family:w=>{w.newcomers={since:w.tick}},stormy:w=>{w.weather='storm';w.cattle=20;w.strays={n:4,since:w.tick}},wounded:w=>{w.wounded=6}};
 let forks=0;const lines=new Set();
 for(const [id,f] of Object.entries(set)){const won=new Set();for(let i=0;i<120;i++){const w=pass(newWorld(i*7+3),30);Object.assign(w,{prisoners:null,digger:null,mourn:null,newcomers:null,stolen:null,mystery:null});w.mine.afraid=false;w.witch.at='home';w.boy.at='forge';w.orcs.food=200;w.mood=60;w.weather='clear';w.strays=null;f(w);
  let r=begin({mode:'custom',className:'Mage',name:'T'},w);if(r.scene.action.options.filter(o=>o.id.startsWith('q:')).length>1)forks++;r=goTo(r,w,id);
  if(r.state.quest?.id!==id)continue;
  for(let t=0;t<20;t++){for(const p of r.scene.narration){assert(!/undefined|NaN|null|\[object/.test(p),id+': '+p);lines.add(p)}const a=r.scene.action;if(a.type==='end'){won.add(a.status);break}const o=a.options?.filter(x=>x.id!=='decline'&&x.id!=='more');r=turn(r.state,a.type==='roll'?{auto:true}:{id:(o.length?o:a.options)[(i+t)%(o.length||1)].id},w)}}
  assert(won.has('completed'),id+' '+[...won]);}
 const w=pass(newWorld(9),30);w.boy.at='missing';w.boy.since=w.tick;w.prisoners={n:2,since:w.tick};w.band=null;w.help=null;w.mystery=null;w.strays=null;let r=begin({name:'T',mode:'custom'},w);r.state.wins=5;r.state.recent=[]; // the first person who asks is sent away above, and it may have been the blacksmith
 r=turn(r.state,{id:'look'},w);assert(r.scene.action.options.filter(o=>o.id.startsWith('q:')).length>1);r=goTo(r,w,'boy');assert.equal(r.state.quest.id,'boy');
 console.log('different lines seen',lines.size,'forks',forks);
});

test('the boy can be found in every way, and everyone can be visited',async()=>{
 const {VISITS,visit}=await import('../lib/visit.js');const paths=new Set(),types=new Set();
 for(let i=0;i<1500;i++){const w=pass(newWorld(i+1),40);Object.assign(w,{prisoners:null,digger:null,mourn:null});w.boy.at='missing';w.boy.since=w.tick;w.orcs.food=200;w.dragon.full=80;w.witch.at='home';w.mystery=null;w.mine.afraid=false;w.stolen=null;
  let r=begin({mode:'custom',name:'T',className:['Mage','Rogue','Warrior'][i%3]},w);r=goTo(r,w,'boy');if(r.state.quest?.id!=='boy')continue;const path=[r.state.quest.type];
  for(let t=0;t<30;t++){for(const p of r.scene.narration)assert(!/undefined|NaN|null|\[object/.test(p),p);const a=r.scene.action;if(a.type==='end'){path.push(a.status);break}if(a.type==='roll'){r=turn(r.state,{auto:true},w);continue}const o=a.options.filter(x=>!['decline','more'].includes(x.id)),k=o[Math.floor(Math.random()*o.length)];path.push(k.id);r=turn(r.state,{id:k.id},w)}
  if(path.at(-1)==='completed'){types.add(path[0]);paths.add(path.join())}}
 assert.equal(types.size,5);const w=pass(newWorld(3),200),r=begin({name:'T',mode:'custom'},w);let c=0;for(const id of Object.keys(VISITS))for(let i=0;i<9;i++){const t=visit(r.state,w,id);assert(t.length>20&&!/undefined/.test(t));c++}
 console.log('boy: different ways to finish',paths.size);
});
test('a brand new player is never told about anyone who has not been introduced',async()=>{
 let hidden='';const turn=(s,q,w)=>{let r=raw_(s,q,w);while(['pack','fight'].includes(r.scene.action.type)){hidden+=' '+r.scene.narration.join(' ');r=raw_(r.state,r.scene.action.type==='pack'?{take:['rope','lamp','meat']}:{id:'m:'+r.scene.action.moves[0].id},w);}return r;};const {FACTS}=await import('../lib/know.js');const bad={};let players=0;const lens=[];
 for(let i=0;i<4000;i++){const w=pass(newWorld(i*3+1),i%1300);if(i%4===0){w.witch.at=['captive','hiding','lost','hurt'][i%16/4|0];w.witch.since=w.tick}if(i%9===0){w.boy.at='missing';w.boy.since=w.tick}
  let r=first_({mode:'custom',name:'N',className:['Warrior','Mage','Rogue','Merchant'][i%4]},w),told='';hidden='';players++;
  for(let t=0;t<14;t++){const a=r.scene.action,page=r.scene.narration.join(' ')+(a.options?' '+a.options.map(o=>o.label).join('. '):'');if(t===0)lens.push(r.scene.narration.join(' ').split(' ').length);
   for(const [k,[re]] of Object.entries(FACTS)){if(re.test(told+hidden))continue;const at=page.search(re);if(at<0)continue;
    const ok={imp:/Imps are red/,mara:/Mara is the woman|A woman named Mara/,smith:/The village has an old blacksmith|He is the village blacksmith|The blacksmith has a helper|learning to be a blacksmith/,boy:/The blacksmith has a helper|A boy runs up/,wolf:/magical wolf that is as tall/,witch:/A witch lives in|She is a witch/,king:/at war with the orc king/,wizard:/A wizard lives|He is a wizard/,elves:/High elves live/,dragon:/[Aa] ((hungry|white) )?dragon lives/,undead:/The undead are dead/,griffin:/Griffins live on/,spider:/Giant spiders are as big/,shop:/only one shop|runs the only shop/,healer:/healing house for people|She is a healer|where people who are hurt/,landlady:/call the dragon the Landlady/,buttercup:/calls the dragon Buttercup/,orcs:/Orcs camp near|Orcs steal its food/}[k].exec(page);
    if(!ok||ok.index>at+80)(bad[k]??=[]).push(page.slice(Math.max(0,at-90),at+60));}
   told+=' '+page;if(/” “/.test(page.replace(/[^.!?]” “/g,'')))(bad.quotes??=[]).push(page.slice(0,200));
   if(a.type==='roll')r=turn(r.state,{auto:true},w);else if(a.type==='end')r=turn(r.state,{id:'return'},w);else{const o=a.options.filter(x=>x.id!=='decline');r=turn(r.state,{id:(o.length?o:a.options)[Math.floor(Math.random()*(o.length||1))].id},w)}}}
 lens.sort((a,b)=>a-b);console.log('new players',players,'first screen words: median',lens[lens.length>>1],'longest',lens.at(-1));
 for(const [k,v] of Object.entries(bad))console.log('NOT INTRODUCED',k,v.length,v.slice(0,2));assert.deepEqual(Object.keys(bad),[]);
});

test('every visit says who you are visiting, and every failed try says where things stand',async()=>{const {VISITS}=await import('../lib/visit.js'),{bridge}=await import('../lib/trouble.js');
 for(const [id,v] of Object.entries(VISITS))assert(({smith:/blacksmith/,wolf:/wolf/,witch:/witch/,mara:/Mara/,wizard:/wizard/,elves:/elves/,shop:/shop/,healer:/healing house/})[id].test(v.go),id);
 for(const [id,q] of Object.entries(QUESTS))for(const st of Object.keys(q.stages)){if(['0','search','talk'].includes(st))continue;assert(!/You still have to (find|get back)/.test(bridge({id,stage:st,seed:1,rolls:0,goal:q.goal instanceof Function?'x':q.goal},false)),id+':'+st);}
});

test('a new world opens in the middle of trouble, and it is still standing',async()=>{const {grownWorld,troubles}=await import('../lib/store.js');let ok=0;for(let i=1;i<=300;i++){const w=grownWorld(i*31);sane(w);assert(w.folk>=8&&w.tick>=840);if(troubles(w).length>=2)ok++;}console.log('worlds that open with two or more problems',ok,'of 300');assert(ok>=285);});

test('every class has a power that works, and the boy meets his father',()=>{
 const seen={};for(const cls of ['Warrior','Ranger','Artificer','Mage','Rogue','Merchant'])for(let i=0;i<60;i++){const w=pass(newWorld(i*5+2),200);w.undead=6;w.boy.at='forge';let r=begin({mode:'custom',className:cls,name:'T'},w);r.state.player.gold=100;
  for(let t=0;t<60;t++){const a=r.scene.action,txt=r.scene.narration.join(' ');if(/old words/.test(txt))seen.Mage=1;if(/right hand/.test(txt))seen.Merchant=1;if(/how to fix it/.test(txt))seen.Artificer=1;if(/catches a rogue/.test(txt))seen.Rogue=1;if(/every tree in these woods/.test(txt))seen.Ranger=1;if(r.state.quest?.id==='father')seen['father'+(a.status==='completed'?' done':'')]=1;
   const p=a.options?.find(o=>o.id==='power'),o=a.options?.filter(x=>!['decline','more'].includes(x.id));r=turn(r.state,a.type==='roll'?{auto:true}:a.type==='end'?{id:'return'}:{id:p&&i%2?'power':(o.length?o:a.options)[Math.floor(Math.random()*(o.length||1))].id},w);}}
 console.log('seen',Object.keys(seen).join(', '));for(const k of ['Mage','Merchant','Artificer','Rogue','Ranger','father done'])assert(seen[k],k);
});

test('every conversation can be finished, every answer works, and nothing said is broken',async()=>{
 const {TALKS}=await import('../lib/talk.js');const seen=new Set(),bad=[];
 for(let i=0;i<1500;i++){const w=pass(newWorld(i*3+1),200+i%500);w.boy.at='forge';w.witch.at='home';w.wizard.home=true;w.undead=i%16<8?6:0;w.boy.bold=i%4;if(i%5===0)w.smith.idle=true;
  let r=begin({mode:'custom',name:'T',className:'Warrior'},w);const s=r.state;w.witch.at="home";w.boy.at="forge";w.wizard.home=true;s.player.gold=200;s.player.hp=6;s.quest=null;s.turn=80;s.saw=true;s.pending={type:'end',status:'quiet'};s.mem={father:i%3?0:'say',smith:{helped:3,refused:0,trust:true},boy:{helped:2,refused:0},witch:{helped:2,refused:0},mara:{helped:2,refused:0,secret:'keep'},shop:{helped:1,refused:0,secret:'carry'},wizard:{helped:2,refused:0}};s.known=['mara','smith','boy','wolf','witch','wizard','elves','dragon','shop','healer','orcs','undead','king','landlady','buttercup','griffin','spider'];
  const who=Object.keys(TALKS)[i%8];r=turn(s,{id:'v:'+who},w);if(!r.state.talk){bad.push(who+' did not open');continue}
  for(let t=0;t<14;t++){const o=r.scene.action.options;assert(o?.length>=1&&o.length<=7,who+o?.length);for(const p of r.scene.narration)if(/undefined|null|NaN|\[object|” “/.test(p)||!/[.!?”]$/.test(p))bad.push(who+': '+p);
   const pick=o[Math.floor(Math.random()*o.length)];seen.add(who+'/'+pick.label);if(pick.id==='decline'||pick.id==='offer'){r=turn(r.state,{id:pick.id},w);break}r=turn(r.state,{id:pick.id},w);if(!r.state.talk)break;}
  assert(r.scene.action);sane(w);}
 const all=Object.entries(TALKS).flatMap(([k,T])=>T.topics.flatMap(x=>[k+'/'+x.label,...(x.next||[]).map(o=>k+'/'+o.label)])),missed=all.filter(x=>!seen.has(x));
 console.log('things you can say',all.length,'said',all.length-missed.length,'missed',missed.join('; '));assert.deepEqual([...new Set(bad)].slice(0,8),[]);assert(missed.length<6);
});

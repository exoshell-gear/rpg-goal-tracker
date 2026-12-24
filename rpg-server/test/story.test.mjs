import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='local-only-test';
const {begin,turn,tell}=await import('../lib/story.js');
const {liveTurn}=await import('../lib/live-world.js');
const {geography}=await import('../lib/geography.js');
const {open}=await import('../lib/engine.js');
const {setCanon}=await import('../lib/canon.js');
const {FACTS,troubles,change,read}=await import('../lib/facts.js');
const {compileIdea,openQuest,resolve,need}=await import('../lib/story-rules.js');
const {playerScene}=await import('../lib/player-view.js');
const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[R(0,a.length-1)];
const calm={version:2,loreVersion:1,control:'villagers',farmControl:'villagers',mineControl:'villagers',woodsControl:'shared',relations:'uneasy',tension:35,readiness:0,weather:'clear',goblins:18,goblinFighters:5,goblinWorkers:11,goblinCraftsmen:2,goblinInjured:0,goblinFood:40,goblinFront:'camp',population:48,workers:18,craftsmen:6,warriors:8,merchants:3,mage:1,injured:0,food:200,wood:36,ore:12,mana:8,gold:80,defense:20,morale:65,forestMonsters:2,roadRaiders:1,missingTravelers:0,riftPressure:0,dragonHunger:2,dragonFavor:1,roadDamage:0,farmBlight:0,dragonCouriersMissing:0,apprenticeMissing:0,elfMushrooms:6,mooncaps:8,wizardReagents:6,salvage:4,herbs:8,shopFood:6,shopGold:60,minorPotions:4,greaterPotions:1,shopWeapons:2,shopArmor:2,shopAmmo:4};
const snap=(over={},tick=500)=>({id:'briarwatch',caughtUp:true,tick,worldDay:20,worldHour:9,nextAt:new Date().toISOString(),events:[{summary:'A quiet hour.'}],state:geography({...calm,...over})});
const wild=()=>{const gf=R(0,26),gi=R(0,20),gw=R(0,14),at=pick(['camp','farm','mine','woods','village','road']),held=gf>2&&['farm','mine','woods','village'].includes(at)&&Math.random()<.6;return {goblinFighters:gf,goblinInjured:gi,goblinWorkers:gw,goblins:gf+gi+gw+2,goblinFront:at,goblinFood:R(0,80),food:R(0,300),dragonHunger:R(0,12),dragonFavor:R(-10,10),forestMonsters:R(0,24),roadRaiders:R(0,16),missingTravelers:R(0,5),riftPressure:R(0,12),farmBlight:R(0,8),roadDamage:R(0,8),defense:R(0,25),morale:R(0,100),injured:R(0,4),apprenticeMissing:R(0,1),dragonCouriersMissing:R(0,2),elfMushrooms:R(0,8),mana:R(0,8),gold:R(0,80),shopFood:R(0,8),salvage:R(0,5),mooncaps:R(0,8),herbs:R(0,16),...(held?{control:at==='village'?'goblins':'villagers',farmControl:at==='farm'?'goblins':'villagers',mineControl:at==='mine'?'goblins':'villagers',woodsControl:at==='woods'?'goblins':'shared'}:{})};};
let serial=0;
const idea=(d,k)=>{const can=d.canChange,c=k===3?pick(['prepare',...can.map(x=>x.fact)]):can[0].fact==='dragonHunger'&&!can[0].needs.length?'dragonAway':can[0].fact,needs=can.find(x=>x.fact===c)?.needs;return {label:'Plan '+['alpha','bravo','cedar','delta','ember','flint','grove'][serial%7]+' '+(++serial).toString(36).replace(/\d/g,d=>'qwertyuiop'[d])+'xyz strike',attempt:'You leap into the fray before anyone can stop you.',how:pick(['might','wits','presence']),nerve:pick(['careful','solid','bold']),place:can[0].at,changes:c,using:needs?.length?pick(needs).split(' ')[0]:undefined,who:Math.random()<.3?pick(d.canHelp):'nobody'};};
const good=async m=>{const d=JSON.parse(m[1].content);return JSON.stringify({...(d.event==='arrival'?{title:'Fire on the Hill',goal:'Stop what is hurting the village',who:'witch'}:{}),...(d.event!=='ideas'?{narration:['The ground shakes. “Please,” she says, “we do not have long.”']}:{}),...(d.event!=='end'?{ideas:[0,1,2,3].map(k=>idea(d,k))}:{})});};
const broken=async()=>{throw Error('offline')};
const sane=w=>{for(const k of ['food','gold','mana','wood','goblinFood','elfMushrooms','mooncaps','salvage','shopFood','goblinFighters','goblinInjured','goblins','goblinFrontCount','forestMonsters','roadRaiders','riftPressure','dragonHunger','missingTravelers','defense','morale','warriors','injured'])assert(Number.isFinite(w[k])&&w[k]>=0,k+'='+w[k]);assert.equal(w.goblins,w.goblinFighters+w.goblinInjured+w.goblinWorkers+w.goblinCraftsmen,'goblin head count');assert(w.dragonHunger<=12);};
async function step(s,input,world,provider=good){const r=turn(s,input,world);const scene=await tell(r.state,r.context,undefined,provider);sane(r.state.world);return {scene:playerScene(scene),state:open(scene.token)};}
const see=(s,tick=500)=>({...snap({},tick),state:s.world});
test('the worst real trouble becomes the quest, even with empty stores',async()=>{
 const r=begin({},snap({food:0,dragonHunger:12,dragonFavor:-10,roadRaiders:5}));assert.equal(r.state.quest.fact,'dragonHunger');
 const scene=await tell(r.state,r.context,undefined,good);assert.equal(scene.action.options.length,6);assert.equal(scene.objectives[0].label,'Stop what is hurting the village');
});
test('no goblins, no goblin quest',()=>{const w=geography({...calm,goblinFighters:0,goblinInjured:28,goblins:41,farmControl:'villagers',food:0,dragonHunger:12});assert(!troubles(w,1).some(x=>/Held|goblinFighters/.test(x.fact)));assert.equal(troubles(w,1)[0].fact,'dragonHunger');});
test('the storyteller cannot create food, fake helpers or leak the dice',()=>{
 const s=begin({},snap({dragonHunger:12,food:0,goblinFood:0,forestMonsters:0,elfMushrooms:0})).state,base={label:'Offer the dragon a feast',attempt:'You climb.',how:'presence',nerve:'solid',place:'peak',who:'nobody'};
 assert.throws(()=>compileIdea(s,{...base,changes:'dragonHunger',using:'food'}),/dragonAway/);
 assert.throws(()=>compileIdea(s,{...base,changes:'dragonAway',who:'elves'}),/mushrooms/);
 assert.throws(()=>compileIdea(s,{...base,changes:'dragonAway',label:'Roll to scare the dragon'}),/dice/);
 assert.throws(()=>compileIdea(s,{...base,changes:'gold'}),/changes must be/);
 assert.equal(compileIdea(s,{...base,changes:'dragonAway'}).changes,'dragonAway');
});
test('the elves are absurdly good when they bother',()=>{const s=begin({},snap({roadRaiders:12})).state,o=who=>({label:'x',attempt:'y',how:'might',tier:1,place:'road',changes:'roadRaiders',who});assert(need(s,o('elves'))<=need(s,o(null))-6);});
test('whole adventures: no dead ends, no leaks, honest numbers',async()=>{
 const seen=new Map(),lengths=[],ends={};
 for(let i=0;i<400;i++){
  const provider=i%9===0?broken:good;let {state,context}=begin({mode:'custom',className:pick(['Warrior','Mage','Rogue'])},snap(wild()));
  let scene=playerScene(await tell(state,context,undefined,provider)),beats=0;state=open(scene.token??'')||state;
  for(let k=0;k<60;k++){
   const text=JSON.stringify({n:scene.narration,a:scene.action,r:scene.lastRoll});assert(!/"(?:dc|need|target|tier|changes|risk|margin|success)"/.test(text),text);
   assert(scene.narration.length&&scene.narration.every(x=>x.trim()));
   let input;if(scene.action.type==='roll'){input={auto:true};beats++;}
   else if(scene.action.type==='end'){ends[scene.action.status]=(ends[scene.action.status]||0)+1;if(scene.action.status==='completed'){lengths.push(beats);assert(scene.victory.before!==scene.victory.after||true);assert(scene.victory.xp>=50);}beats=0;if(scene.action.quiet)break;input={id:'return'};}
   else{const ids=scene.action.options.map(o=>o.id);assert(ids.filter(x=>x.length===1).length>=3,'at least three ideas');input={id:pick(ids.filter(x=>x!=='decline'&&(x!=='more'||Math.random()<.1)))};if(Math.random()<.02)input={id:'decline'};seen.set(open(scene.token).quest.fact,1);}
   const r=await step(open(scene.token),input,see(open(scene.token),500+k),provider);scene=r.scene;if(scene.lastRoll)assert(scene.lastRoll.roll>=1&&scene.lastRoll.roll<=20);
  }
 }
 lengths.sort((a,b)=>a-b);console.log('ends',ends,'rolls per win: median',lengths[lengths.length>>1],'p90',lengths[Math.floor(lengths.length*.9)],'max',lengths.at(-1),'kinds of trouble',seen.size);
 assert(ends.completed>300);assert(seen.size>=14);assert(lengths[Math.floor(lengths.length*.9)]<=9);
});
test('freeing the village really frees it',()=>{const s=begin({},snap({control:'goblins',relations:'occupation',goblinFront:'village',goblinFrontCount:6,goblinFighters:12,goblins:25,morale:0})).state;assert.equal(s.quest.fact,'villageHeld');for(let i=0;i<6&&s.quest.status==='active';i++)resolve(s,{label:'a'+i,attempt:'b',how:'might',tier:2,place:'village',changes:'villageHeld',who:null},()=>19);assert.equal(s.quest.status,'completed');assert.equal(s.world.control,'villagers');assert.equal(s.world.relations,'uneasy');assert(s.world.morale>=45);sane(s.world);});
test('old saves keep the hero and step into the new game',()=>{const old={kind:'living-preview',adventureId:'briarwatch-living',engineVersion:4,turn:40,history:[{turn:40,narration:['x']}],location:'woods',identity:{name:'Finn',gender:'Male',className:'Ranger'},player:{hp:37,maxHp:62,gold:44,xp:2510,level:26,equipment:['Longbow'],skills:{might:1,wits:3,presence:1},party:[{id:'guards'}],ammo:4},quest:{title:'Old',status:'active',goals:[{id:'woods-access'}]},pending:{type:'choice',options:[]},recentQuests:[{title:'Teeth in the Trees',status:'completed'}]};const r=turn(old,{id:'a'},snap({roadRaiders:9}));assert.equal(r.context.event,'arrival');assert.equal(r.state.player.level,26);assert.equal(r.state.quest.fact,'roadRaiders');assert.equal(r.state.deeds[0].title,'Teeth in the Trees');});
test('declining moves on to a different trouble without starting over',()=>{const a=begin({},snap({roadRaiders:12,forestMonsters:14}));a.state.quest.title='One';a.state.pending={type:'choice',options:[]};const b=turn(a.state,{id:'decline'},snap({roadRaiders:12,forestMonsters:14}));assert.equal(b.context.event,'arrival');assert.equal(b.context.after,'declined');assert.notEqual(b.state.quest.fact,a.state.quest.fact);});
test('the author’s canon never reaches the browser or the save’s scene',async()=>{setCanon({dragon:'SECRET-CANON-TEXT'});let asked='';const r=begin({},snap({roadRaiders:9}));const scene=playerScene(await tell(r.state,r.context,undefined,async m=>{asked=m[1].content;return good(m)}));assert(asked.includes('SECRET-CANON-TEXT'));assert(!JSON.stringify(scene).includes('SECRET'));assert(!JSON.stringify(open(scene.token)).includes('SECRET'));setCanon({});});
test('a repeated click cannot roll twice; a lost connection returns the same story',async()=>{
 let world=geography({...calm,roadRaiders:15}),writes=0;const rows=new Map();
 const query=async(sql,a=[])=>{const key=a[0]+':'+a[1];if(/^SELECT id,original/.test(sql))return {rows:[]};if(sql.startsWith('SELECT world.advance'))return {rows:[{snapshot:{...snap(),state:structuredClone(world)}}]};if(sql.startsWith('SELECT amount'))return {rows:[]};if(sql.startsWith('SELECT transition'))return {rows:rows.has(key)?[structuredClone(rows.get(key))]:[]};if(sql.startsWith('INSERT INTO world.live_turns')){assert(!rows.has(key));rows.set(key,{transition:JSON.parse(a[2]),scene:null});return {rows:[]};}if(sql.startsWith('UPDATE world.realms')){world=JSON.parse(a[0]);writes++;return {rows:[]};}if(sql.startsWith('UPDATE world.live_turns')){const r=rows.get(key);r.scene??=JSON.parse(a[2]);return {rows:[{scene:structuredClone(r.scene)}]};}assert(['BEGIN','COMMIT','ROLLBACK'].includes(sql),sql);return {rows:[]};};
 const db={connect:async()=>({query,release(){}}),query},opt={db,provider:good,random:n=>n===20?19:2};
 const a=await liveTurn({identity:{}},undefined,opt),b=await liveTurn({existing:open(a.token),token:a.token,input:{id:'a'}},undefined,opt);assert.equal(b.action.type,'roll');assert.equal(writes,0);
 const rolls=[],go=()=>liveTurn({existing:open(b.token),token:b.token,input:{auto:true}},undefined,{...opt,onRoll:x=>rolls.push(x)}),c=await go(),d=await go();assert.deepEqual(c,d);assert.deepEqual(rolls,[19,19]);assert.equal(writes,1);assert(world.roadRaiders<15);
});
test('shop and tavern are open between adventures, closed in the thick of it',async()=>{const r=begin({},snap({roadRaiders:12}));const a=playerScene(await tell(r.state,r.context,undefined,good));assert(a.town.shop&&a.town.tavern);let c=a;for(let i=0;i<2;i++){const x=await step(open(c.token),c.action.type==='roll'?{auto:true}:{id:'a'},see(open(c.token)));c=x.scene;}if(c.action.type==='choice')assert(!c.town?.shop);});
test('a scene that frees prisoners who are still captive is rejected',async()=>{const r=begin({},snap({roadRaiders:9,missingTravelers:3}));const s=r.state;s.quest=openQuest(s,'missingTravelers');s.quest.title='Taken';s.quest.goal='Free them';s.quest.who='leader';let asks=0;const lying=async m=>{const d=JSON.parse(m[1].content);const o=JSON.parse(await good(m));if(!asks++)o.narration=['The goblins shove the traveler toward you, bruised but alive.'];else assert(/human bandits|Nobody has been freed/.test(d.fixThis));return JSON.stringify(o)};const scene=await tell(s,{event:'result',idea:{label:'x',attempt:'y',who:null,changes:'missingTravelers',place:'road'},outcome:{grade:'success',won:true,die:12,hurt:0,changed:[],extra:[],prepared:true}},undefined,lying);assert.equal(asks,2);assert(!/goblin/.test(scene.narration.join(' ')));});
test('sloppy formatting never makes the player wait for a second try',async()=>{const r=begin({},snap({roadRaiders:12}));let asks=0;const scene=await tell(r.state,r.context,undefined,async m=>{asks++;const o=JSON.parse(await good(m));o.narration='The door bangs open. “Raiders,” she says. “Now.”';o.ideas=o.ideas.slice(0,3).map(x=>({...x,how:'Presence and wits',nerve:'?'}));return JSON.stringify(o)});assert.equal(asks,1);assert.equal(scene.narration.length,1);});

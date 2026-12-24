import test from 'node:test';
import assert from 'node:assert/strict';
import {geography,signals,legalActions,validateQuest,resolveAction} from '../lib/adventure-rules.mjs';
import {beginProcedural,proceduralScene,proceduralTransition} from '../lib/procedural-living.js';
import {open} from '../lib/engine.js';
process.env.DEEPINFRA_API_KEY='local-only-test';
const base={version:2,control:'villagers',farmControl:'villagers',mineControl:'villagers',woodsControl:'shared',relations:'uneasy',tension:45,weather:'clear',goblins:18,goblinFighters:10,goblinInjured:0,goblinFood:7,goblinFront:'woods',population:48,workers:18,craftsmen:6,warriors:8,merchants:3,mage:1,food:100,wood:36,ore:12,mana:8,gold:80,defense:12,morale:65,forestMonsters:9,roadRaiders:6,missingTravelers:2,riftPressure:5,dragonHunger:6,dragonFavor:0,roadDamage:3,farmBlight:0};
const p={hp:12,maxHp:12,gold:0,xp:0,level:1,skills:{might:3,wits:3,presence:3}};
const proposed={title:'A wall before nightfall',premise:'Protect the repair crew while driving off beasts.',conditions:[{field:'defense',op:'gte',value:14},{field:'forestMonsters',op:'lte',value:6}]};
test('map units conserve fighters and road access reflects damage',()=>{const s=geography(base);assert.equal(s.map.units.filter(u=>u.faction==='goblin fighters').reduce((a,u)=>a+u.count,0),base.goblinFighters);assert.equal(s.map.roadBlocked,true);assert(s.map.links.some(l=>l.includes('woods')&&l.includes('village')))});
test('arbitrary two-condition AI objective is validated and resolves through distinct mechanics',()=>{let s=base,q=validateQuest(s,p,proposed);let r=resolveAction(s,p,q,'protect:village:defense',20);assert.equal(r.state.defense,14);assert.equal(r.state.wood,34);assert.equal(r.quest.status,'active');r=resolveAction(r.state,r.player,r.quest,'fight:woods:forestMonsters',20,r.location);assert.equal(r.state.forestMonsters,6);assert.equal(r.quest.status,'completed');assert.equal(r.player.gold,8);assert.equal(r.state.gold,72)});
test('another unique objective combines road repairs and rescue',()=>{let q=validateQuest(base,p,{title:'Last cart home',premise:'Free travelers and protect the repair crew.',conditions:[{field:'roadDamage',op:'lte',value:1},{field:'missingTravelers',op:'lte',value:0}]});let r=resolveAction(base,p,q,'protect:road:roadDamage',20);r=resolveAction(r.state,r.player,r.quest,'liberate:road:missingTravelers',20,r.location);assert.equal(r.quest.status,'completed');assert.equal(r.state.roadDamage,1);assert.equal(r.state.missingTravelers,0)});
test('reject fake variables, already met objectives, impossible goals, fake actions; no work when safe',()=>{for(const c of [{field:'gold',op:'gte',value:99999},{field:'fake',op:'lte',value:0},{field:'forestMonsters',op:'lte',value:9},{field:'defense',op:'gte',value:25}])assert.throws(()=>validateQuest(base,p,{...proposed,conditions:[c]}));const q=validateQuest(base,p,proposed);assert.throws(()=>resolveAction(base,p,q,'award_gold',20));assert(!legalActions({...base,relations:'uneasy',goblinFighters:0,goblins:0,tension:0,forestMonsters:0,roadRaiders:0,roadDamage:0,dragonFavor:0,dragonHunger:0},p).some(a=>a.verb==='protect'));assert(signals(base).length>1)});
test('a failed roll really fails and does not mutate stock or objective',()=>{const q=validateQuest(base,p,proposed),r=resolveAction(base,p,q,'protect:village:defense',1);assert.equal(r.state.defense,12);assert.equal(r.state.wood,36);assert.equal(r.player.hp,9);assert.equal(r.outcome.dice.success,false)});
test('AI generates objective and first choice; next turn roll, then result then end, no repeated board',async()=>{const {state,context}=await beginProcedural({mode:'custom',name:'Reesh',gender:'Male',className:'Warrior'},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,worldDay:1,worldHour:7,state:base})}));const provider=async(messages)=>{const data=JSON.parse(messages[1].content);return JSON.stringify({narration:['Mara asks for your help.'],...(data.event==='arrival'?{quest:proposed,choices:[{id:'protect:village:defense'}]}:data.event==='result'?{choices:[{id:'fight:woods:forestMonsters'}]}:{})})};let x=await proceduralScene(state,context,undefined,provider);assert.equal(x.objective,proposed.title);let pick=x.action.options.find(o=>o.label.includes('Guard builders'));let z=proceduralTransition(open(x.token),{id:pick.id});x=await proceduralScene(z.state,z.context,undefined,provider);assert.equal(x.action.type,'roll');z=proceduralTransition(open(x.token),{roll:20});x=await proceduralScene(z.state,z.context,undefined,provider);assert.equal(x.action.type,'choice');pick=x.action.options.find(o=>o.label.toLowerCase().includes('fight the creatures'));assert(pick);z=proceduralTransition(open(x.token),{id:pick.id});x=await proceduralScene(z.state,z.context,undefined,provider);assert.equal(x.action.type,'roll');z=proceduralTransition(open(x.token),{roll:20});x=await proceduralScene(z.state,z.context,undefined,provider);assert.equal(x.action.type,'end');assert.equal(x.character.xp,60)});
test('unavailable AI cannot silently substitute a predefined quest',async()=>{const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:base})}));const x=await proceduralScene(state,context,undefined,async()=>{throw Error('offline')});assert.equal(x.action.type,'choice');const q=open(x.token).quest;assert(q.conditions.length===1);assert(legalActions(base,p).some(a=>a.effect[q.conditions[0].field]?.after===q.conditions[0].value))});
test('DM preserves full conversational narration and remembers the entire current adventure, including the locked roll',async()=>{
 const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:base})}));
 const setup=['The builders are working outside the village walls, but the creatures keep coming out of the woods. Mara asks you to stand guard while they work.','A creature moves between the trees as the crew lifts another piece of wood. You step between the creature and the crew. If you can keep it away, the workers can finish the barricade. If you can’t, you could get hurt.'];
 const result=['The creature pulls back into the trees, and the builders finish the repairs. One of them grins. “Thanks for that!”','The woods are still dangerous, though. Mara needs you to drive more creatures away before the village can relax.'];
 let oldState;
 const provider=async messages=>{
  const d=JSON.parse(messages[1].content);
  if(d.event==='arrival')return JSON.stringify({narration:['Mara asks you to guard the builders and drive creatures out of the woods.'],quest:proposed,choices:[{id:'protect:village:defense'},{id:'fight:woods:forestMonsters'}]});
  if(d.event==='attempt'){assert.equal(d.attempt.id,'protect:village:defense');assert.equal(d.attempt.risk,3);assert(d.storyHistory[0].narration[0].includes('Mara'));return JSON.stringify({narration:setup})}
  assert.equal(d.event,'result');assert.equal(d.outcome.dice.success,true);assert.equal(d.goals.find(g=>g.field==='defense').done,true);assert.equal(d.goals.find(g=>g.field==='forestMonsters').done,false);assert.deepEqual(d.storyHistory.at(-1).narration,setup);
  return JSON.stringify({narration:result,choices:[{id:'fight:woods:forestMonsters'}]});
 };
 let x=await proceduralScene(state,context,undefined,provider);
 let pick=x.action.options.find(o=>o.label.includes('Guard builders'));
 let z=proceduralTransition(open(x.token),{id:pick.id});
 x=await proceduralScene(z.state,z.context,undefined,provider);
 assert.deepEqual(x.narration,setup);assert.equal(x.action.type,'roll');
 oldState=open(x.token);delete oldState.storyStartTurn;
 z=proceduralTransition(oldState,{roll:20});x=await proceduralScene(z.state,z.context,undefined,provider);
 assert.deepEqual(x.narration,result);assert.equal(x.action.type,'choice');assert.equal(x.lastRoll.success,true);
});
test('incomplete AI paragraph is retried without clipping or changing the roll or choices',async()=>{
 const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:base})}));
 const x=await proceduralScene(state,context,undefined,async()=>JSON.stringify({narration:['Mara asks you to help the builders.'],quest:proposed,choices:[{id:'protect:village:defense'}]}));
 const z=proceduralTransition(open(x.token),{id:x.action.options[0].id});let calls=0;
 const y=await proceduralScene(z.state,z.context,undefined,async()=>JSON.stringify({narration:[++calls===1?'The creature starts to':'A creature approaches. You raise your sword to keep it away from the builders. If it gets past you, the repairs have to wait.']}));
 assert.equal(calls,2);assert(y.narration[0].endsWith('wait.'));assert.equal(y.action.type,'roll');assert.equal(open(y.token).quest.turn,0);
});

test('goblins cannot be offered peace and can be fought at actual group locations',()=>{const state=geography({...base,relations:'peace'});assert.equal(state.relations,'uneasy');const actions=legalActions(state,p);assert(!actions.some(a=>a.at==='camp'&&['offer','negotiate'].includes(a.verb)));assert.throws(()=>validateQuest(state,p,{title:'Peace',premise:'Treaty',conditions:[{field:'relations',op:'eq',value:'peace'}]}));const q=validateQuest(state,p,{title:'Raiders at the gate',premise:'Drive off goblins',conditions:[{field:'goblinFighters',op:'lte',value:7}]});const a=actions.find(a=>a.target==='goblinFighters'&&a.verb==='fight');const r=resolveAction(state,p,q,a.id,20);assert(r.state.goblinFighters<state.goblinFighters);assert.notEqual(r.state.relations,'peace')});

test('road bandits remain distinct from goblins across consecutive fights, and arrows cannot be invented as depleted',async()=>{
 const world={...base,roadRaiders:5,goblinFront:'road'};
 const {state,context}=await beginProcedural({mode:'custom',name:'Bram',className:'Ranger'},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:world})}));
 const quest={title:'Open the road',premise:'Drive off bandits and goblins and free the travelers.',conditions:[{field:'roadRaiders',op:'lte',value:2},{field:'goblinFighters',op:'lte',value:7},{field:'missingTravelers',op:'lte',value:0}]};
 let rejected=false;
 const provider=async messages=>{
  const d=JSON.parse(messages[1].content),f=d.sceneFacts;
  assert.equal(f.captives.heldBy,'East Road bandits, NOT goblins');
  assert(f.equipment.includes('Longbow'));
  if(d.event==='arrival'){assert(f.firstVisit);return JSON.stringify({narration:['Mara, the leader of Briarwatch, welcomes you to the village. Bandits have taken two travelers, and goblins are raiding the same road. She asks you to help both groups of villagers.'],quest,choices:[{id:'fight:road:roadRaiders'},{id:'fight:road:goblinFighters'}]})}
  if(d.event==='attempt'&&d.attempt.target==='roadRaiders'){assert.equal(f.roadBandits,5);assert.match(f.target,/bandits/);return JSON.stringify({narration:['You aim at the road bandits, hoping to drive them away before they can fight back.']})}
  if(d.event==='result'){assert.equal(f.roadBandits,2);assert.equal(f.goblinsOnEastRoad,5);assert.equal(f.captives.count,2);assert(!d.attempt.effect);return JSON.stringify({narration:['Bandits flee, leaving others guarding the travelers. A separate goblin patrol is still nearby.'],choices:[{id:'fight:road:goblinFighters'},{id:'liberate:road:missingTravelers'}]})}
  assert.equal(d.attempt.target,'goblinFighters');assert.equal(f.roadBandits,2);assert.equal(f.goblinsOnEastRoad,5);assert.match(f.target,/not the bandits/);assert.match(f.lastScene[0],/separate goblin/);
  if(!rejected){rejected=true;return JSON.stringify({narration:['Your arrows are spent. You draw your bow.']})}
  return JSON.stringify({narration:['You turn toward the separate goblin patrol and raise your bow. The bandits still hold the prisoners. If you drive the goblins away, the road will be a little safer.']});
 };
 let x=await proceduralScene(state,context,undefined,provider);
 let z=proceduralTransition(open(x.token),{id:x.action.options.find(o=>o.label==='Fight the bandits').id});x=await proceduralScene(z.state,z.context,undefined,provider);
 z=proceduralTransition(open(x.token),{roll:20});x=await proceduralScene(z.state,z.context,undefined,provider);
 z=proceduralTransition(open(x.token),{id:x.action.options.find(o=>o.label.includes('Fight the goblin')).id});x=await proceduralScene(z.state,z.context,undefined,provider);
 assert(rejected);assert.equal(x.narrationSource,'ai');assert(!x.narration.join(' ').includes('spent'));assert.equal(x.action.type,'roll');
});

test('knockout costs half gold, not XP; recovering never restores full health for free',async()=>{
 const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:base})}));
 state.player.hp=2;state.player.gold=15;state.player.xp=50;
 const provider=async messages=>{const d=JSON.parse(messages[1].content);return JSON.stringify({narration:['Mara asks for help.'],...(d.event==='arrival'?{quest:proposed,choices:[{id:'protect:village:defense'}]}:{})})};
 const a=await proceduralScene(state,context,undefined,provider);
 let z=proceduralTransition(open(a.token),{id:a.action.options[0].id});
 const b=await proceduralScene(z.state,z.context,undefined,provider);assert.equal(b.action.type,'roll');assert.equal(b.action.target,open(b.token).pending.check.rollCheck.target);assert.equal(b.action.risk,3);assert.equal(open(b.token).pending.check.rollCheck.risk,3);
 z=proceduralTransition(open(b.token),{roll:1});
 const c=await proceduralScene(z.state,z.context,undefined,provider);assert.equal(c.character.hp,0);assert.equal(c.character.gold,7);assert.equal(c.character.xp,50);assert.equal(c.playerChanges.knockedOut,true);assert.equal(c.action.outcome,'Knocked out');
 const recovered=proceduralTransition(open(c.token),{id:'return'});assert.equal(recovered.state.player.hp,3);
 const rested=proceduralTransition(open(c.token),{id:'rest'});assert.equal(rested.state.player.hp,12);assert.equal(rested.state.player.gold,3);assert.equal(rested.state.world.gold,base.gold+4);
});
test('level up increases max HP, and a precommitted roll target remains fixed',()=>{
 const q=validateQuest(base,p,{title:'Clear woods',premise:'Fight monsters',conditions:[{field:'forestMonsters',op:'lte',value:6}]});
 const player={...p,hp:8,xp:50};
 const a=legalActions(base,player).find(a=>a.id==='fight:woods:forestMonsters');
 let r=resolveAction(base,player,q,a.id,20,'village',a);assert.equal(r.player.level,2);assert.equal(r.player.maxHp,14);assert.equal(r.player.hp,10);
 const harder={...base,forestMonsters:13};r=resolveAction(harder,player,q,a.id,9,'village',a);assert.equal(r.outcome.dice.dc,a.dc);
});
test('broke hero at critical health has emergency treatment without unlimited full healing',async()=>{
 const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:base})}));
 state.player.hp=1;state.player.gold=0;
 const x=await proceduralScene(state,context,undefined,async()=>JSON.stringify({narration:['Mara asks for help.'],quest:proposed,choices:[{id:'protect:village:defense'}]}));
 assert(x.action.options.some(o=>o.id==='rest'));
 const z=proceduralTransition(open(x.token),{id:'rest'});assert.equal(z.state.player.hp,3);assert.equal(z.state.player.gold,0);assert.equal(z.state.world.gold,base.gold);
 const y=await proceduralScene(z.state,z.context,undefined,async()=>{throw Error('Rest should not require AI')});assert.equal(y.action.type,'choice');assert(!y.action.options.some(o=>o.id==='rest'));
});

test('goblin combat removes exact local fighters without redistributing the camp',()=>{
 const s=geography({...base,goblinFighters:8,goblinFront:'road'}),count=(w,at)=>w.map.units.filter(u=>u.at===at&&u.faction==='goblin fighters').reduce((n,u)=>n+u.count,0);
 const q=validateQuest(s,p,{title:'Road',premise:'Drive off goblins',conditions:[{field:'goblinFighters',op:'lte',value:3}]});
 const r=resolveAction(s,p,q,'ambush:road:goblinFighters',20);
 assert.equal(count(s,'road'),4);assert.equal(count(r.state,'road'),2);assert.equal(count(r.state,'camp'),4);
 assert.deepEqual(r.outcome.encounter,{before:4,removed:2,remaining:2,total:6});
});
test('old inn choice cannot teleport a hero and ambush disappears after engagement',async()=>{
 const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:base})}));
 state.player.gold=20;state.player.hp=12;
 const provider=async messages=>{const d=JSON.parse(messages[1].content);return JSON.stringify({narration:['Mara needs help with the road.'],...(d.event==='arrival'?{quest:{title:'Road',premise:'Clear the road',conditions:[{field:'roadRaiders',op:'lte',value:0}]},choices:[{id:'ambush:road:roadRaiders'}]}:{choices:[{id:'ambush:road:roadRaiders'}]})})};
 let scene=await proceduralScene(state,context,undefined,provider);let st=proceduralTransition(open(scene.token),{id:scene.action.options.find(o=>o.label==='Ambush the bandits').id});scene=await proceduralScene(st.state,st.context,undefined,provider);
 st=proceduralTransition(open(scene.token),{roll:1});scene=await proceduralScene(st.state,st.context,undefined,provider);
 assert(!scene.action.options.some(o=>o.id==='rest'||o.label==='Ambush the bandits'));
 const old=open(scene.token);old.pending.options.push({id:'rest',command:'rest'});const redo=proceduralTransition(old,{id:'rest'});assert.equal(redo.state.location,'road');assert.equal(redo.state.player.gold,20);assert.equal(redo.state.player.hp,10);
});
test('declined objective is excluded when another grounded objective exists',async()=>{
 const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:10,state:base})}));
 state.previousQuest={title:'Road',status:'abandoned',conditions:[{field:'roadRaiders'}]};
 const scene=await proceduralScene(state,context,undefined,async messages=>{const d=JSON.parse(messages[1].content);assert(!d.validPredicateExamples.some(c=>c.field==='roadRaiders'));throw Error('offline')});
 assert.notEqual(open(scene.token).quest.conditions[0].field,'roadRaiders');
});

const quietWorld={...base,defense:25,food:190,ore:28,wood:22,mana:6,goblins:14,goblinWorkers:6,goblinInjured:6,goblinFighters:0,goblinFront:'camp',forestMonsters:0,roadRaiders:0,missingTravelers:0,riftPressure:0,dragonHunger:0,dragonFavor:4,roadDamage:0,farmBlight:0};
const snap=state=>async()=>({ok:true,json:async()=>({id:'briarwatch',caughtUp:true,tick:100,state})});
test('low-pressure rift is still actionable; crystal cost private, only charged on success',async()=>{
 const {state,context}=await beginProcedural({mode:'custom',name:'Finn',className:'Warrior'},snap({...quietWorld,riftPressure:2}));
 const provider=async messages=>{const d=JSON.parse(messages[1].content);return JSON.stringify({narration:['Mara asks you to finish calming the rift.'],...(d.event==='arrival'?{quest:{title:'Last traces of magic',premise:'Calm the rift',conditions:[{field:'riftPressure',op:'lte',value:0}]},choices:[{id:'bind:rift:riftPressure'},{id:'disrupt:rift:riftPressure'}]}:{})})};
 let scene=await proceduralScene(state,context,undefined,provider);
 let pick=scene.action.options.find(o=>o.label.includes('crystals'));assert.deepEqual(Object.keys(pick).sort(),['id','label']);
 let t=proceduralTransition(open(scene.token),{id:pick.id});scene=await proceduralScene(t.state,t.context,undefined,provider);
 const threshold=scene.action.target;
 t=proceduralTransition(open(scene.token),{roll:1});assert.equal(t.state.world.mana,6);scene=await proceduralScene(t.state,t.context,undefined,provider);
 assert(scene.action.options.some(o=>o.label.includes('crystals')));pick=scene.action.options.find(o=>o.label.includes('anchors'));
 t=proceduralTransition(open(scene.token),{id:pick.id});scene=await proceduralScene(t.state,t.context,undefined,provider);
 t=proceduralTransition(open(scene.token),{roll:1});scene=await proceduralScene(t.state,t.context,undefined,provider);pick=scene.action.options.find(o=>o.label.includes('crystals'));assert(pick);
 t=proceduralTransition(open(scene.token),{id:pick.id});scene=await proceduralScene(t.state,t.context,undefined,provider);
 t=proceduralTransition(open(scene.token),{roll:20});assert.equal(t.state.world.mana,4);scene=await proceduralScene(t.state,t.context,undefined,provider);
 assert.equal(scene.action.type,'end');assert.equal(scene.worldFeedback,undefined);
});
test('a genuinely quiet valley gets a peaceful ending with no AI call; new threat reopens adventure',async()=>{
 const {state,context}=await beginProcedural({},snap(quietWorld));
 let calls=0;const offline=async()=>{calls++;throw Error('offline')};
 let scene=await proceduralScene(state,context,undefined,offline);assert.equal(calls,0);assert.equal(scene.action.quiet,true);assert.equal(scene.action.outcome,'A moment of peace');
 const old=open(scene.token);old.world=geography({...quietWorld,roadRaiders:2});old.snapshotTick++;
 const t=proceduralTransition(old,{id:'return'});scene=await proceduralScene(t.state,t.context,undefined,offline);assert.equal(scene.action.type,'choice');assert.equal(open(scene.token).quest.conditions[0].field,'roadRaiders');
});
test('failed ambush exposes fight and scare off, with no travel-based roll discount',async()=>{
 const {state,context}=await beginProcedural({mode:'custom',name:'Finn',className:'Warrior'},snap({...quietWorld,goblinFighters:4,goblinWorkers:2,goblins:12}));
 const provider=async messages=>{const d=JSON.parse(messages[1].content);return JSON.stringify({narration:['The goblin fighters block your path.'],...(d.event==='arrival'?{quest:{title:'Camp',premise:'Drive off goblins',conditions:[{field:'goblinFighters',op:'lte',value:0}]},choices:[{id:'ambush:camp:goblinFighters'},{id:'fight:camp:goblinFighters'}]}:{})})};
 let scene=await proceduralScene(state,context,undefined,provider);
 const fight=scene.action.options.find(o=>o.label.startsWith('Fight the goblin'));assert(fight);assert.equal(fight.details,undefined);
 let t=proceduralTransition(open(scene.token),{id:scene.action.options.find(o=>o.label.startsWith('Ambush')).id});scene=await proceduralScene(t.state,t.context,undefined,provider);
 t=proceduralTransition(open(scene.token),{roll:1});scene=await proceduralScene(t.state,t.context,undefined,provider);
 assert(!scene.action.options.some(o=>o.label.startsWith('Ambush')));assert(scene.action.options.find(o=>o.label.startsWith('Fight the goblin')));
 const scare=scene.action.options.find(o=>o.label.startsWith('Scare off'));assert(scare);assert.equal(scare.details,undefined);
 t=proceduralTransition(open(scene.token),{id:scare.id});scene=await proceduralScene(t.state,t.context,undefined,provider);
 t=proceduralTransition(open(scene.token),{roll:20});assert.equal(t.state.world.goblinFighters,2);assert.equal(t.state.world.goblinWorkers,4);assert.equal(t.state.world.goblins,12);assert.equal(t.state.world.relations,'uneasy');
 scene=await proceduralScene(t.state,t.context,undefined,provider);assert.equal(scene.worldFeedback,undefined);assert(!scene.narration.join(' ').includes('remain across the valley'));
});
test('decline is an authoritative village scene without an AI call or movement',async()=>{
 const {state,context}=await beginProcedural({},snap({...quietWorld,riftPressure:2}));
 const x=await proceduralScene(state,context,undefined,async()=>{throw Error('offline')});
 const t=proceduralTransition(open(x.token),{id:x.action.options.find(o=>o.label==='Decline this quest').id});
 const y=await proceduralScene(t.state,t.context,undefined,async()=>{assert.fail('decline must not call AI')});
 assert.equal(y.action.outcome,'Quest abandoned');assert.equal(y.location,'Briarwatch');assert.match(y.narration[0],/decline/);assert.equal(open(y.token).world.mana,6);
});

test('crystals are safer and more powerful while anchors cost no village resources',()=>{
 const a=legalActions({...base,riftPressure:9},p);
 const bind=a.find(x=>x.verb==='bind'), disrupt=a.find(x=>x.verb==='disrupt');
 assert(bind.dc<disrupt.dc);assert(bind.risk<disrupt.risk);
 assert.equal(bind.effect.riftPressure.after,1);assert.equal(disrupt.effect.riftPressure.after,3);
 assert.equal(bind.effect.mana.after,base.mana-2);assert.equal(disrupt.effect.mana,undefined);
});
test('quiet victory recalls actual completed deeds, not declined ones',async()=>{
 const {state,context}=await beginProcedural({mode:'custom',name:'Finn',className:'Warrior'},snap(quietWorld));
 state.recentQuests=[{status:'completed',conditions:[{field:'roadRaiders'}]},{status:'completed',conditions:[{field:'riftPressure'}]},{status:'abandoned',conditions:[{field:'missingTravelers'}]}];
 const x=await proceduralScene(state,context,undefined,async()=>{assert.fail('no AI needed')});
 const text=x.narration.join(' ');assert.match(text,/Finn/);assert.match(text,/calmed the rift/);assert.match(text,/drove bandits/);assert(!text.includes('freed captive'));
});

test('failed sole approach stays available and failed alternatives rotate',async()=>{
 const {state,context}=await beginProcedural({mode:'custom',name:'Finn',className:'Warrior'},snap({...quietWorld,riftPressure:2,mana:0}));
 const offline=async()=>{throw Error('offline')};
 let scene=await proceduralScene(state,context,undefined,offline),pick=scene.action.options.find(o=>o.label.includes('anchors'));
 let t=proceduralTransition(open(scene.token),{id:pick.id});scene=await proceduralScene(t.state,t.context,undefined,offline);
 t=proceduralTransition(open(scene.token),{roll:1});scene=await proceduralScene(t.state,t.context,undefined,offline);assert(scene.action.options.some(o=>o.label.includes('anchors')));
});
test('guaranteed rewards with zero and partial village gold',()=>{
 const q=validateQuest({...base,gold:8,roadRaiders:3},p,{title:'Road',premise:'Scare bandits away',conditions:[{field:'roadRaiders',op:'lte',value:0}]});
 let r=resolveAction({...base,gold:0,roadRaiders:3},p,q,'intimidate:road:roadRaiders',20);assert.equal(r.outcome.payout.paid,8);assert.equal(r.player.gold,8);assert.equal(r.state.gold,0);assert.doesNotMatch(r.outcome.message,/treasury|coffers|no gold/i);assert.equal(r.player.xp,50);
 r=resolveAction({...base,gold:3,roadRaiders:3},p,q,'intimidate:road:roadRaiders',20);assert.equal(r.outcome.payout.paid,8);assert.equal(r.player.gold,8);assert.equal(r.state.gold,0);
});
test('combat tuning and protection difficulty use actual local threats',()=>{
 const world=geography({...base,goblinFront:'camp',forestMonsters:5,food:100});
 const actions=legalActions(world,p),fight=actions.find(a=>a.id==='fight:woods:forestMonsters'),shield=actions.find(a=>a.id==='ward:woods:forestMonsters');
 assert.equal(fight.dc,13);assert.equal(shield.risk,0);
 const before=actions.find(a=>a.id==='protect:woods:mana');
 const after=legalActions({...world,forestMonsters:2},p).find(a=>a.id===before.id);
 assert.equal(before.dc-after.dc,3);
 assert(legalActions(world,p).some(a=>a.verb==='escort'));assert(!legalActions({...world,food:180},p).some(a=>a.verb==='escort'));
 const q=validateQuest(world,p,{title:'Woods',premise:'Clear creatures',conditions:[{field:'forestMonsters',op:'lte',value:0}]});
 const r=resolveAction(world,p,q,shield.id,1);assert.equal(r.player.hp,p.hp);assert.equal(r.state.mana,world.mana);
});

test('live road quest stays active after failed scare even beyond the original planning horizon',()=>{
 const w=geography({...base,goblinFighters:0,goblinFront:'camp',roadRaiders:13,roadDamage:4,wood:32});
 const q=validateQuest(w,p,{title:'Clear the road',premise:'Drive back the bandits and protect the road crew.',conditions:[{field:'roadRaiders',op:'lte',value:0},{field:'roadDamage',op:'lte',value:0}]});
 q.turn=11;const r=resolveAction(w,p,q,'intimidate:road:roadRaiders',5);
 assert.equal(r.quest.status,'active');assert.equal(r.state.roadRaiders,13);assert.equal(r.location,'road');
 assert(legalActions(r.state,r.player,r.location).some(a=>a.id==='protect:road:roadDamage'));
});
test('clearing last bandits allows crew to finish actual repairs and pays reward',()=>{
 const w=geography({...base,goblinFighters:0,goblinFront:'camp',roadRaiders:3,roadDamage:4,wood:32});
 const q=validateQuest(w,p,{title:'Clear and repair',premise:'Make the road safe for the crew.',conditions:[{field:'roadRaiders',op:'lte',value:0},{field:'roadDamage',op:'lte',value:0}]});
 const r=resolveAction(w,p,q,'intimidate:road:roadRaiders',20);
 assert.equal(r.state.roadRaiders,0);assert.equal(r.state.roadDamage,0);assert.equal(r.state.wood,28);assert.equal(r.quest.status,'completed');assert.equal(r.player.gold,8);assert.match(r.outcome.message,/crew finishes/);
});
test('scare drives off half a large group, and fight is still useful against small groups',()=>{
 const w=geography({...base,roadRaiders:16});const a=legalActions(w,p).find(a=>a.id==='intimidate:road:roadRaiders');assert.equal(a.effect.roadRaiders.after,8);
});

test('damaged road alone is not peace and has two ways to help, even with no enemies',async()=>{
 const {state,context}=await beginProcedural({},snap({...quietWorld,roadDamage:6,wood:20}));
 const scene=await proceduralScene(state,context,undefined,async()=>{throw Error('offline')});
 assert.equal(scene.action.type,'choice');assert(scene.action.options.some(o=>o.label.includes('crew')));assert(open(scene.token).pending.options.filter(o=>o.command==='attempt').length>=2);
 const q=open(scene.token).quest;assert(q.conditions.some(c=>c.field==='roadDamage'));
});
test('rift with no crystals offers two distinct strategies, stays active until closed, and final success is shown even if the DM skips it',async()=>{
 const {state,context}=await beginProcedural({},snap({...quietWorld,riftPressure:12,mana:0}));
 const provider=async messages=>{const d=JSON.parse(messages[1].content);return JSON.stringify({narration:['You return to Briarwatch.'],...(d.event==='arrival'?{quest:{title:'Seal the rift',premise:'Close the tear',conditions:[{field:'riftPressure',op:'lte',value:0}]},choices:[{id:'disrupt:rift:riftPressure'}]}:{})})};
 let scene=await proceduralScene(state,context,undefined,provider);assert(scene.action.options.some(o=>o.label.includes('runes')));
 let pick=scene.action.options.find(o=>o.label.includes('anchors'));let t=proceduralTransition(open(scene.token),{id:pick.id});scene=await proceduralScene(t.state,t.context,undefined,provider);
 t=proceduralTransition(open(scene.token),{roll:20});scene=await proceduralScene(t.state,t.context,undefined,provider);assert.equal(scene.action.type,'choice');assert.equal(open(scene.token).world.riftPressure,6);
 pick=scene.action.options.find(o=>o.label.includes('anchors'));t=proceduralTransition(open(scene.token),{id:pick.id});scene=await proceduralScene(t.state,t.context,undefined,provider);
 t=proceduralTransition(open(scene.token),{roll:20});scene=await proceduralScene(t.state,t.context,undefined,provider);assert.equal(scene.action.type,'end');assert.match(scene.narration[0],/tear closes/);assert.equal(scene.character.xp,60);
});
test('16 bandits plus damaged road: deliberate failure, repeated success, worker repairs and payment',()=>{
 let w=geography({...quietWorld,roadRaiders:16,roadDamage:6,wood:32,gold:40});
 let q=validateQuest(w,p,{title:'Road recovery',premise:'Clear the bandits and repair the road.',conditions:[{field:'roadRaiders',op:'lte',value:0},{field:'roadDamage',op:'lte',value:0}]});
 let r=resolveAction(w,p,q,'intimidate:road:roadRaiders',1);assert.equal(r.quest.status,'active');
 for(let i=0;i<5&&r.quest.status==='active';i++)r=resolveAction(r.state,r.player,r.quest,'intimidate:road:roadRaiders',20,r.location);
 assert.equal(r.quest.status,'completed');assert.equal(r.state.roadRaiders,0);assert.equal(r.state.roadDamage,0);assert.equal(r.state.wood,26);assert.equal(r.player.gold,8);assert(r.player.xp>50);
});

test('declining East Road excludes both road repair and bandits when another task is possible',async()=>{
 const {state,context}=await beginProcedural({},snap({...quietWorld,roadDamage:6,roadRaiders:6,missingTravelers:2,riftPressure:4}));
 state.previousQuest={status:'abandoned',conditions:[{field:'roadRaiders'}]};
 state.recentQuests=[state.previousQuest];
 const scene=await proceduralScene(state,context,undefined,async(messages)=>{
  const d=JSON.parse(messages[1].content);
  assert(d.validPredicateExamples.every(h=>!['roadRaiders','roadDamage','missingTravelers'].includes(h.field)));
  return JSON.stringify({narration:['The wizard needs your help.'],quest:{title:'Seal the rift',premise:'Stop the magical tear.',conditions:[{field:'riftPressure',op:'lte',value:0}]},choices:[]});
 });
 assert.equal(open(scene.token).quest.conditions[0].field,'riftPressure');
});
test('short rest after a completed quest restores four health, not after a decline',async()=>{
 const {state}=await beginProcedural({},snap(quietWorld));state.player.hp=3;state.player.gold=8;state.pending={type:'end',canReturn:true};state.quest={status:'completed',conditions:[],history:[]};
 const rested=proceduralTransition(state,{id:'return'});assert.equal(rested.state.player.hp,7);assert.equal(rested.state.player.gold,8);
 state.quest.status='abandoned';assert.equal(proceduralTransition(state,{id:'return'}).state.player.hp,3);
});
test('after a bandit fight another enemy group is not substituted when the wizard needs help',async()=>{
 const {state,context}=await beginProcedural({},snap({...quietWorld,roadRaiders:6,forestMonsters:9,riftPressure:4,mana:6}));
 state.previousQuest={status:'completed',conditions:[{field:'roadRaiders'}]};state.recentQuests=[state.previousQuest];
 const scene=await proceduralScene(state,context,undefined,async messages=>{
  const d=JSON.parse(messages[1].content);
  assert(!d.validPredicateExamples.some(h=>['roadRaiders','forestMonsters','goblinFighters'].includes(h.field)));
  return JSON.stringify({narration:['The wizard asks you to close the tear.'],quest:{title:'Seal the rift',premise:'Close the tear.',conditions:[{field:'riftPressure',op:'lte',value:0}]},choices:[]});
 });
 assert.equal(open(scene.token).quest.conditions[0].field,'riftPressure');
});

test('after declining the only road fight, available road rescue or repair is not suppressed',async()=>{
 const {state,context}=await beginProcedural({},snap({...quietWorld,roadRaiders:6,roadDamage:4,wood:20,missingTravelers:2}));
 state.previousQuest={status:'abandoned',conditions:[{field:'roadRaiders'}]};state.recentQuests=[state.previousQuest];
 const scene=await proceduralScene(state,context,undefined,async messages=>{
  const d=JSON.parse(messages[1].content);
  assert(!d.validPredicateExamples.some(h=>h.field==='roadRaiders'));
  return JSON.stringify({narration:['A traveler begs for your help rescuing their family.'],quest:{title:'Bring them home',premise:'Free the captives.',conditions:[{field:'missingTravelers',op:'lte',value:0}]},choices:[]});
 });
 assert.equal(scene.action.type,'choice');assert.equal(open(scene.token).quest.conditions[0].field,'missingTravelers');
});

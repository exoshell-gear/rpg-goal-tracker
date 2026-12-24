import test from 'node:test';
import assert from 'node:assert/strict';
import {beginAdaptive,adaptiveScene,adaptiveTransition} from '../lib/adaptive-dm.js';
import {compileAction,executeAdaptive} from '../lib/adaptive-mechanics.js';
import {worldObjects,opportunities} from '../lib/world-ontology.js';
import {geography} from '../lib/adventure-rules.mjs';
import {open} from '../lib/engine.js';
process.env.DEEPINFRA_API_KEY='local-test';
const base=geography({version:2,loreVersion:1,control:'villagers',farmControl:'villagers',mineControl:'villagers',woodsControl:'shared',relations:'uneasy',goblins:12,goblinFighters:4,goblinFront:'camp',population:48,workers:18,craftsmen:6,warriors:8,mage:1,food:180,wood:36,ore:12,mana:8,gold:40,defense:20,forestMonsters:8,roadRaiders:5,roadDamage:4,missingTravelers:2,riftPressure:5,dragonHunger:1,dragonFavor:3,dragonConvoyStage:'idle',wizardReagents:0,salvage:3,herbs:5,mooncaps:5,elfMushrooms:1,shopGold:20,minorPotions:4,shopWeapons:3,shopArmor:3,expeditionParties:{}});
const snap=(state=base,tick=100)=>({id:'briarwatch',caughtUp:true,tick,worldDay:5,worldHour:12,state,events:[{summary:'Bandits blocked the road.'}]});
const max=s=>s;
const proposal=(verb,target,label,extra={})=>({verb,target,label,...extra});
const hero=async()=>{const {state}=await beginAdaptive({mode:'custom',className:'Warrior',name:'Finn'},snap());state.live=true;state.liveId='test';return state;};
const q=(s,ids)=>{const gs=worldObjects(s.world).filter(x=>ids.includes(x.id));s.quest={title:'Test',premise:'Test',status:'active',goals:gs,conditions:gs.map(g=>({field:g.field,...g.goal})),history:[]};};
const planner=(goals,choices,narration=['Mara points to the forest. “We need your help.”'])=>async messages=>{const p=JSON.parse(messages[1].content);return JSON.stringify({narration,...(p.event==='arrival'?{quest:{title:'A dangerous journey',premise:'Help the village',goals}}:{}),choices});};
test('AI-authored plan compiles arbitrary choices from typed verbs, no predefined action IDs',async()=>{
 const s=await hero();
 const scene=await adaptiveScene(s,{event:'arrival'},undefined,planner(['monsters'],[proposal('travel','woods','Leave now'),proposal('talk','guards','Find help'),proposal('talk','wizard','Ask Auren')]));
 assert.equal(scene.narrationSource,'ai');assert.equal(scene.action.options.length,4);assert.equal(scene.location,'Briarwatch');
 const state=open(scene.token);assert.equal(state.quest.goals[0].id,'monsters');assert.deepEqual(state.pending.options.map(x=>x.proposal.verb),['travel','talk','talk','decline']);
 const r=adaptiveTransition(state,{id:'b'},snap());assert.equal(r.state.contact,'guards');assert.equal(r.state.location,'village');
 const offer=await adaptiveScene(r.state,r.context,undefined,planner([], [proposal('recruit','guards','Split reward',{term:'share'}),proposal('travel','woods','Go alone')],['The guards look ready for a fight. “We can go if you share the reward.”']));
 assert.equal(offer.action.options[0].label,'Offer the guards a share of the reward');
 const a=adaptiveTransition(open(offer.token),{id:'a'},snap());assert.equal(a.context.lastRoll!==null,true);
 const roll=adaptiveTransition(open(offer.token),{id:'a'},snap(),max);assert.equal(roll.state.player.party[0].id,'guards');assert.equal(roll.state.rewardShare,2);assert.equal(roll.state.world.expeditionParties.test.guards,2);
});
test('declining immediately requests a different real problem, even without advancing time',async()=>{
 const s=await hero(),offer=await adaptiveScene(s,{event:'arrival'},undefined,planner(['monsters'],[proposal('travel','woods','Go'),proposal('talk','wizard','Talk')]));
 const r=adaptiveTransition(open(offer.token),{id:'decline'},snap());assert.equal(r.context.event,'arrival');assert.equal(r.state.location,'village');assert.equal(r.state.quest,null);assert(!opportunities(r.state).some(x=>x.id==='monsters'));
 const next=await adaptiveScene(r.state,r.context,undefined,planner(['rift'],[proposal('travel','rift','Visit'),proposal('talk','wizard','Talk')]));
 assert.equal(next.narrationSource,'ai');assert.equal(open(next.token).quest.goals[0].id,'rift');
});
test('NPC favor can generate a detour, carry materials, deliver, then claim support',async()=>{
 const s=await hero();q(s,['monsters']);s.contact='wizard';
 const offer=proposal('recruit','wizard','Offer to help',{term:'favor',favor:'reagents'});
 executeAdaptive(s,offer,max);assert.equal(s.agreement.goal.id,'reagents');assert.equal(s.player.party?.length||0,0);
 assert.throws(()=>compileAction(s,proposal('claim','wizard','Claim')),/not fulfilled/);
 executeAdaptive(s,proposal('travel','camp','Travel'),max);assert.equal(s.location,'camp');
 executeAdaptive(s,proposal('act','reagents','Find salvage',{method:'stealth'}),max);
 assert.equal(s.world.salvage,0);assert.equal(s.world.wizardReagents,0);assert.equal(s.cargo[0].amount,3);
 executeAdaptive(s,proposal('travel','village','Return'),max);
 executeAdaptive(s,proposal('deliver','reagents','Deliver'),max);assert.equal(s.world.wizardReagents,3);assert.equal(s.agreement.fulfilled,true);
 executeAdaptive(s,proposal('talk','wizard','Ask'),max);executeAdaptive(s,proposal('claim','wizard','Claim'),max);
 assert.equal(s.player.party[0].id,'wizard');assert.equal(s.quest.status,'active');assert.equal(s.agreement,null);
});
test('engine refuses remote action, spoofed outcomes, fake cargo, and magical action without caster',async()=>{
 const s=await hero();q(s,['monsters']);
 assert.throws(()=>compileAction(s,proposal('act','monsters','Attack',{method:'force',effect:{forestMonsters:0}})),/local/);
 assert.throws(()=>compileAction(s,proposal('deliver','dragon-scale','Deliver')),/No cargo/);
 executeAdaptive(s,proposal('travel','woods','Travel'),max);
 assert.throws(()=>compileAction(s,proposal('act','monsters','Cast',{method:'magic'})),/caster/);
 const r=executeAdaptive(s,proposal('act','monsters','Attack',{method:'force',effect:{forestMonsters:0},dc:1,success:true}),()=>1);
 assert.equal(r.context.lastRoll.success,false);assert.equal(s.world.forestMonsters,8);assert(s.player.hp<12);
});
test('dragon hunt is a dynamically proposed alternative to fighting; scale delivery is not implied',async()=>{
 const s=await hero();q(s,['monsters']);executeAdaptive(s,proposal('travel','peak','Travel'),max);
 const r=executeAdaptive(s,proposal('dragon','dragon','Ask her to hunt',{capability:'hunt'}),max);
 assert.equal(s.world.forestMonsters,0);assert.equal(s.quest.status,'completed');assert.equal(s.player.gold,8);assert.equal(s.world.wizardReagents,0);assert(r.context.playerChanges.xpEarned>0);
});
test('model failure still offers a real, playable world problem instead of a dead end',async()=>{
 const s=await hero(),scene=await adaptiveScene(s,{event:'arrival'},undefined,async()=>'{invalid');
 const state=open(scene.token);
 assert.equal(scene.narrationSource,'rules');assert.equal(state.quest.status,'active');assert.equal(state.pending.type,'choice');
 assert(worldObjects(state.world).some(o=>o.id===state.quest.goals[0].id));
 const lines=scene.narration.join(' ');assert.match(lines,/Your goal:/);assert.equal(new Set(scene.narration).size,scene.narration.length);
});
test('server rolls resolve once and stale world changes never grant an unearned reward',async()=>{
 const s=await hero();q(s,['monsters']);s.location='woods';s.pending={type:'choice',options:[{id:'a',proposal:proposal('act','monsters','Fight',{method:'force'})}]};
 s.pending.contract=2;
 assert.throws(()=>adaptiveTransition(s,{id:'a',roll:20,damageRoll:10},snap(),max),/rolled by the game/);
 const failed=adaptiveTransition(s,{id:'a'},snap(),()=>1);assert.equal(failed.context.lastRoll.roll,1);assert.equal(failed.context.lastRoll.success,false);
 const stale=adaptiveTransition(s,{id:'a'},snap({...base,forestMonsters:0}),max);assert.equal(stale.state.quest.status,'resolved');assert.equal(stale.state.player.gold,0);
});

test('upgrade retains prior objectives for diversity and excludes the offered legacy quest',async()=>{
 const {upgradeAdaptive}=await import('../lib/adaptive-dm.js');
 const s=await hero();s.engineVersion=3;s.quest={title:'Collect a scale',status:'active',conditions:[{field:'wizardReagents',op:'gte',value:2}],history:[]};s.player.gold=19;
 const r=upgradeAdaptive(s,snap(),max);assert.equal(r.state.player.gold,19);assert.equal(r.state.engineVersion,4);assert(r.state.recentQuests.at(-1).goalIds.includes('dragon-scale'));assert(!opportunities(r.state).some(o=>o.id==='dragon-scale'));
});

test('unreachable repair assignment is excluded before the AI sees it',async()=>{
 const s=await hero();s.world=geography({...s.world,wood:0,roadDamage:8});
 const before=structuredClone(s.world);
 const scene=await adaptiveScene(s,{event:'arrival'},undefined,async messages=>{
  const p=JSON.parse(messages[1].content);
  assert(!p.opportunities.some(o=>o.id==='road-surface'));
  assert(p.opportunities.some(o=>o.id==='rift'));
  assert(p.pressures.some(x=>x.fields.includes('roadDamage')));
  return JSON.stringify({quest:{title:'Seal the rift',premise:'Stop the unstable magic',goals:['rift']},narration:['Mara asks for help with the rift.'],choices:[proposal('travel','rift','Travel'),proposal('talk','wizard','Ask Auren')]});
 });
 assert.equal(scene.narrationSource,'ai');
 assert.deepEqual(s.world,before);
});

test('regression: witch and wizard conversation loop cannot remove the route to Ashen Hollow',async()=>{
 const s=await hero(),offer=await adaptiveScene(s,{event:'arrival'},undefined,planner(['rift'],[proposal('travel','rift','Travel'),proposal('talk','witch','Ask the witch')]));
 let r=adaptiveTransition(open(offer.token),{id:'b'},snap());
 let scene=await adaptiveScene(r.state,r.context,undefined,planner([], [proposal('talk','wizard','Ask Auren'),proposal('talk','mara','Ask Mara')],['The witch says, “I sense unstable magic.”']));
 assert(scene.action.options.some(o=>o.label==='Travel to Ashen Hollow'));
 r=adaptiveTransition(open(scene.token),{id:'a'},snap());
 scene=await adaptiveScene(r.state,r.context,undefined,planner([], [proposal('talk','witch','Ask the witch')],['Auren says, “The rift needs careful study.”']));
 const departure=scene.action.options.find(o=>o.label==='Travel to Ashen Hollow');assert(departure);
 r=adaptiveTransition(open(scene.token),{id:departure.id},snap());
 assert.equal(r.state.location,'rift');
 scene=await adaptiveScene(r.state,r.context,undefined,planner([], [proposal('act','rift','Study the runes',{method:'study'})],['You find the unstable runes.']));
 r=adaptiveTransition(open(scene.token),{id:'a'},snap(),max);
 assert.equal(r.state.quest.status,'completed');assert.equal(r.state.world.riftPressure,0);
});

test('an accepted assignment remains playable if every narrator request fails',async()=>{
 const s=await hero();q(s,['rift']);s.location='village';s.contact='wizard';
 const scene=await adaptiveScene(s,{event:'result',outcome:{message:'You approach Auren.'}},undefined,async()=>'{invalid');
 assert.equal(scene.narrationSource,'rules');
 assert.equal(scene.action.type,'choice');
 assert(scene.action.options.some(o=>o.label==='Travel to Ashen Hollow'));
 assert.equal(open(scene.token).quest.status,'active');
});

test('server-generated checks are private and the ending narrates actual rewards',async()=>{
 const s=await hero();q(s,['monsters']);s.location='woods';s.world=geography({...s.world,forestMonsters:1});s.player.xp=90;
 s.pending={type:'choice',contract:2,options:[{id:'a',proposal:proposal('act','monsters','Ambush the monster',{method:'ambush'})}]};
 const r=adaptiveTransition(s,{id:'a'},snap(s.world),sides=>sides===20?20:6);
 assert.equal(r.context.lastRoll.roll,20);assert.equal(r.context.lastRoll.damage.roll,6);
 const ending=await adaptiveScene(r.state,r.context,undefined,planner([],[],['The monster falls, and the woods are safe.']));
 assert.equal(ending.lastRoll,undefined);assert.equal(ending.playerChanges,undefined);assert.equal(ending.action.type,'end');
 assert.match(ending.narration.join(' '),/8 gold.*60 experience.*level 2/i);
 assert.equal(ending.character.level,2);
});

test('Auren still talks on provider failure and previous local contacts remain available',async()=>{
 const s=await hero();q(s,['rift']);s.pending={type:'choice',options:[{id:'a',proposal:proposal('talk','wizard','Speak with Auren')},{id:'b',proposal:proposal('talk','witch','Speak with the witch')}]};
 let r=adaptiveTransition(s,{id:'a'},snap());
 const scene=await adaptiveScene(r.state,r.context,undefined,async()=>'{invalid');
 assert.match(scene.narration.join(' '),/Auren.*“.+”/);
 assert(scene.action.options.some(o=>o.label==='Speak with The witch'));
 assert(scene.action.options.some(o=>o.label==='Travel to Ashen Hollow'));
 assert(scene.town.tavern);assert(scene.town.shop.length>0);
});

test('production Leth situation offers already available mushrooms and completes the actual trade',async()=>{
 const s=await hero();q(s,['monsters']);s.world=geography({...s.world,elfMushrooms:6,mooncaps:9,forestMonsters:2,mana:0});s.contact='elves';
 const scene=await adaptiveScene(s,{event:'result',attempt:{verb:'talk',target:'elves'}},undefined,planner([], [proposal('talk','witch','Speak with witch')],['Leth says, “Those glowing mushrooms are the way to my heart.”']));
 const offer=scene.action.options.find(o=>o.label.includes('Offer the available glowing mushrooms'));assert(offer);
 let r=adaptiveTransition(open(scene.token),{id:offer.id},snap(s.world),max);
 assert.equal(r.state.player.party[0].id,'elves');assert.equal(r.state.world.elfMushrooms,4);
});

test('tavern and shop stay in the same scene instead of starting a quest; return opens town downtime',async()=>{
 const s=await hero();q(s,['rift']);s.player.gold=20;s.player.hp=7;s.pending={type:'choice',options:[{id:'a',proposal:proposal('travel','rift','Go'),label:'Travel to Ashen Hollow'}]};
 const r=adaptiveTransition(s,{tavern:true},snap());
 const tavern=await adaptiveScene(r.state,r.context,undefined,()=>{throw Error('no AI for services')});
 assert.match(tavern.narration[0],/step into the tavern/);assert.equal(tavern.objective,'Test');assert.equal(tavern.action.options[0].id,'a');assert(tavern.town.shop);
 const buy=adaptiveTransition(open(tavern.token),{shop:'minor'},snap());assert.equal(buy.state.player.gold,17);assert.equal(buy.state.pending.type,'choice');
 s.quest.status='completed';s.location='rift';s.pending={type:'end',outcome:'Quest complete'};
 const back=adaptiveTransition(s,{id:'return'},snap(),max);assert.equal(back.context.event,'downtime');
 const town=await adaptiveScene(back.state,back.context,undefined,()=>{throw Error('no AI for downtime')});assert(town.town.tavern);assert.equal(town.action.type,'end');
 const again=adaptiveTransition(open(town.token),{id:'return'},snap());assert.equal(again.context.event,'arrival');
});

test('magic objective cannot be presented as nonexistent material collection',async()=>{
 const s=await hero();let calls=0;
 const scene=await adaptiveScene(s,{event:'arrival'},undefined,async()=>{
  calls++;return JSON.stringify({quest:{title:calls===1?'Collect the shards':'Seal the tear',premise:calls===1?'Retrieve shards from the rift.':'Stop unstable magic.',goals:['rift']},choices:[proposal('travel','rift','Travel')],narration:['Auren asks for help.']});
 });
 assert.equal(calls,2);assert.equal(open(scene.token).quest.title,'Seal the tear');
});

test('field scene preserves returning to town and a second mechanically distinct approach',async()=>{
 const s=await hero();q(s,['monsters']);s.location='woods';
 const scene=await adaptiveScene(s,{event:'result'},undefined,planner([],[
  proposal('investigate','monsters','Study the tracks'),
  proposal('act','monsters','Lure the pack out',{method:'distract'})
 ],['The pack is near.']));
 const options=open(scene.token).pending.options.map(x=>x.proposal);
 assert(options.some(x=>x.verb==='travel'&&x.target==='village'));
 assert(options.filter(x=>x.verb==='act'&&x.target==='monsters').length>=2);
});

test('narrator does not recite hypothetical options that did not survive compilation',async()=>{
 const s=await hero();q(s,['monsters']);s.location='woods';
 const scene=await adaptiveScene(s,{event:'result'},undefined,planner([],[
  proposal('act','monsters','Lure the pack out',{method:'distract'})
 ],['The claw marks lead toward a hollow. You can hear a growl.','You could sneak into the den, wedge your lantern, or charge in.']));
 assert.deepEqual(scene.narration,['The claw marks lead toward a hollow. You can hear a growl.']);
 assert(scene.action.options.some(x=>x.label==='Travel to Briarwatch'));
});

test('playtest regression: a scout gathers intel; a covert rescue is explicitly a rescue and concludes its primary goal',async()=>{
 const s=await hero();q(s,['travelers']);s.location='road';
 const scene=await adaptiveScene(s,{event:'result'},undefined,planner([],[
  proposal('investigate','travelers','Scout the raider camp'),
  proposal('act','travelers','Scout the raider camp quietly',{method:'stealth'}),
  proposal('act','travelers','Duplicate stealth choice',{method:'stealth',term:'free',capability:'hunt'}),
  proposal('talk','wizard','Ask for help')
 ],['The travelers are being held on the East Road.']));
 assert.deepEqual(scene.objectives,[{label:'Rescue the missing travelers',done:false}]);
 const scout=scene.action.options.find(x=>x.label==='Find out how the prisoners are guarded');
 const rescue=scene.action.options.filter(x=>x.label.startsWith('Sneak in and free'));
 assert.equal(rescue.length,1);
 const researched=adaptiveTransition(open(scene.token),{id:scout.id},snap(),max);
 assert.equal(researched.state.world.missingTravelers,2);assert.equal(researched.state.quest.status,'active');assert(researched.state.intel.includes('travelers'));
 const r=adaptiveTransition(open(scene.token),{id:rescue[0].id},snap(),max);
 assert.equal(r.state.world.missingTravelers,0);assert.equal(r.state.world.roadRaiders,5);assert.equal(r.state.quest.status,'completed');
 assert.match(r.context.outcome.message,/slip past the captors and free/);
});

test('new quests reject unrelated mandatory goals, saved multi-goal adventures disclose every objective',async()=>{
 const s=await hero();let calls=0;
 const scene=await adaptiveScene(s,{event:'arrival'},undefined,async()=>{
  calls++;return JSON.stringify({quest:{title:'Rescue',premise:'Mara needs the travelers back',goals:calls===1?['travelers','bandits']:['travelers']},choices:[proposal('travel','road','Go')],narration:['Mara tells you the travelers are still missing.']});
 });
 assert.equal(calls,2);assert.deepEqual(scene.objectives,[{label:'Rescue the missing travelers',done:false}]);
 q(s,['travelers','bandits']);s.world=geography({...s.world,missingTravelers:0});s.location='road';
 const old=await adaptiveScene(s,{event:'result'},undefined,planner([], [proposal('act','bandits','Attack',{method:'force'})],['The raiders remain on the road.']));
 assert.equal(old.objectives.length,2);assert(old.objectives.some(x=>x.label.includes('travelers')&&x.done));assert(old.objectives.some(x=>x.label.includes('raiders')&&!x.done));
});

test('a rope trap and mercy have actual distinct consequences; fake force label is corrected',async()=>{
 const s=await hero();q(s,['bandits']);s.location='road';
 const force=compileAction(s,proposal('act','bandits','Use planks as a trap',{method:'force'}));
 const trap=compileAction(s,proposal('act','bandits','Snare',{method:'trap'}));
 assert.match(force.label,/Attack/);assert.match(trap.label,/rope/);assert.notEqual(force.skill,trap.skill);assert(trap.risk<force.risk);
 const trapped=structuredClone(s);const tr=executeAdaptive(trapped,trap,max);
 assert.equal(trapped.world.roadRaiders,3);assert.match(tr.context.outcome.message,/rope snare/);
 const spared=executeAdaptive(s,proposal('act','bandits','Ask them to withdraw',{method:'intimidate'}),max);
 assert.equal(s.world.roadRaiders,3);assert.match(spared.context.outcome.message,/leave alive/);
});

test('failed recruitment is not narrated as a successful deal even with contradictory AI output',async()=>{
 const s=await hero();q(s,['travelers']);s.contact='guards';
 s.pending={type:'choice',contract:2,options:[{id:'a',proposal:proposal('recruit','guards','Share',{term:'share'})}]};
 const r=adaptiveTransition(s,{id:'a'},snap(),()=>1);
 assert.equal(r.state.player.party?.length||0,0);assert.equal(r.context.lastRoll.success,false);
 const scene=await adaptiveScene(r.state,r.context,undefined,planner([], [proposal('travel','road','Go')],['The guards fall in beside you. You have backup now.']));
 assert.match(scene.narration.join(' '),/refuse[s]? these terms/);assert.doesNotMatch(scene.narration.join(' '),/fall in|backup/);
 assert.equal(scene.action.type,'choice');assert.equal(scene.lastRoll,undefined);
});

test('menus stay bounded and obsolete saved misleading choices are refreshed without executing',async()=>{
 const s=await hero();q(s,['travelers']);s.location='road';
 const scene=await adaptiveScene(s,{event:'result'},undefined,planner([],[
  ...['stealth','distract','force','ransom'].map(method=>proposal('act','travelers','Try something',{method})),
  proposal('investigate','travelers','Scout'),proposal('act','bandits','Fight',{method:'force'})
 ],['The road is quiet for a moment.']));
 assert(scene.action.options.length<=6);
 s.pending={type:'choice',options:[{id:'a',proposal:proposal('act','travelers','Scout the camp',{method:'stealth'})}]};
 const refresh=adaptiveTransition(s,{id:'a'},snap(),max);
 assert.equal(refresh.state.world.missingTravelers,2);assert.equal(refresh.context.event,'result');assert.equal(refresh.context.lastRoll,undefined);
});

test('rolled narration cannot recycle sentences embedded in the previous paragraph',async()=>{
 const s=await hero();q(s,['bandits']);s.location='road';
 s.history=[{narration:['The rain has stopped, leaving the road slick and treacherous. Broken planks jut from the mud like splintered teeth. The witch watches.']}];
 const r=executeAdaptive(s,proposal('act','bandits','Trap',{method:'trap'}),max);
 const scene=await adaptiveScene(r.state,r.context,undefined,planner([], [proposal('act','bandits','Distract',{method:'distract'})], ['The rain has stopped, leaving the road slick and treacherous. Broken planks jut from the mud like splintered teeth. A raven circles overhead.']));
 assert.match(scene.narration.join(' '),/rope snare/);assert.match(scene.narration.join(' '),/raven/);assert.doesNotMatch(scene.narration.join(' '),/rain has stopped|broken planks/i);
});

test('resource adventures let the hero protect gatherers, who deliver supplies themselves',async()=>{
 const s=await hero();q(s,['mushrooms']);s.location='woods';
 const old=s.world.elfMushrooms,source=s.world.mooncaps;
 const g=compileAction(s,proposal('act','mushrooms','Escort',{method:'guard'}));
 assert.match(g.label,/Secure a path/);
 const first=executeAdaptive(s,g,max);
 assert.equal(s.quest.status,'active');assert.equal(s.world.elfMushrooms,old);assert.equal(s.world.mooncaps,source);
 assert(s.encounters.mushrooms.secured);assert.match(first.context.outcome.message,/begins?|begin gathering/);
 const finish=compileAction(s,proposal('act','mushrooms','Escort',{method:'guard'}));
 assert.match(finish.label,/Protect the witch/);
 const r=executeAdaptive(s,finish,max);
 assert.equal(s.world.elfMushrooms,old+3);
 assert.equal(s.world.mooncaps,source-3);
 assert.equal(s.cargo.length,0);assert.equal(s.quest.status,'completed');
 assert.match(r.context.outcome.message,/witch gathers glowing mushrooms.*safely back/i);
});

test('occupation requires dealing with the actual fighters, securing the entrances, and restoring access',async()=>{
 const s=await hero();s.world=geography({...s.world,control:'goblins',goblinFront:'village',goblinFrontCount:7,goblinFighters:12});q(s,['village-access']);
 const fight=proposal('act','village-access','Liberate everything',{method:'force'});
 const scout=proposal('act','village-access','Scout',{method:'stealth'});
 const opened=executeAdaptive(s,scout,max);assert.match(opened.context.outcome.message,/positions/);assert.equal(s.world.goblinFrontCount,7);assert.equal(s.world.control,'goblins');
 assert.throws(()=>compileAction(s,scout),/already know/);
 const r=executeAdaptive(s,fight,max);assert(r.context.outcome.encounter.remaining>0);assert.equal(s.world.control,'goblins');assert.equal(s.quest.status,'active');assert.equal(s.player.gold,0);
 assert.throws(()=>compileAction(s,proposal('act','village-access','Secure',{method:'guard'})),/patrols/);
 while(s.world.goblinFrontCount>0)executeAdaptive(s,fight,max);
 assert.equal(s.world.control,'goblins');assert.equal(s.world.goblinFighters,5);
 const secure=proposal('act','village-access','Secure',{method:'guard'});
 const perimeter=executeAdaptive(s,secure,max);assert.match(perimeter.context.outcome.message,/waiting/);assert.equal(s.world.control,'goblins');assert.equal(s.quest.status,'active');
 assert.match(compileAction(s,secure).label,/villagers return/);
 executeAdaptive(s,secure,max);assert.equal(s.world.control,'villagers');assert.equal(s.quest.status,'completed');assert(s.player.gold>0);
});
test('no invisible occupying fighters are spawned, and no one-click liberation even when patrols are elsewhere',async()=>{
 const s=await hero();s.world=geography({...s.world,control:'goblins',goblinFront:'camp'});q(s,['village-access']);
 assert.throws(()=>compileAction(s,proposal('act','village-access','Fight',{method:'force'})),/No occupying patrols/);
 const a=proposal('act','village-access','Scout',{method:'scout'});
 executeAdaptive(s,a,max);assert.equal(s.world.control,'goblins');assert.equal(s.world.goblinFighters,4);
 executeAdaptive(s,a,max);assert.equal(s.world.control,'villagers');assert.equal(s.world.goblinFighters,4);
});
test('repair encounter does not consume materials or pay rewards until the crew actually works',async()=>{
 const s=await hero();q(s,['road-surface']);s.location='road';const wood=s.world.wood;
 const a=proposal('act','road-surface','Guard',{method:'guard'});
 executeAdaptive(s,a,max);assert.equal(s.world.roadDamage,4);assert.equal(s.world.wood,wood);assert.equal(s.quest.status,'active');
 const fail=executeAdaptive(s,a,()=>1);assert.equal(fail.context.lastRoll.success,false);assert.equal(s.world.roadDamage,4);assert.equal(s.world.wood,wood);assert.equal(s.player.gold,0);assert(s.player.hp<s.player.maxHp);
 executeAdaptive(s,a,max);assert.equal(s.world.roadDamage,0);assert.equal(s.world.wood,wood-2);assert.equal(s.quest.status,'completed');
});
test('routine undefended repair work is excluded from heroic opportunities',async()=>{
 const s=await hero();s.world=geography({...s.world,defense:10,roadRaiders:0,roadDamage:4});
 assert(!opportunities(s).some(o=>['defenses','road-surface'].includes(o.id)));
});
test('a secured site survives serialization but is not magically secured after leaving it',async()=>{
 const s=await hero();q(s,['mushrooms']);s.location='woods';
 executeAdaptive(s,proposal('act','mushrooms','Scout',{method:'scout'}),max);
 const scene=await adaptiveScene(s,{event:'result'},undefined,planner([],[],['The witch crouches beside the grove.']));
 const saved=open(scene.token);assert(saved.encounters.mushrooms.secured);
 executeAdaptive(saved,proposal('travel','village','Go back'),max);
 assert(!saved.encounters.mushrooms.secured);
});
test('guards can actually be recruited to help free occupied Briarwatch',async()=>{
 const s=await hero();s.world=geography({...s.world,control:'goblins',goblinFront:'village',goblinFrontCount:4});q(s,['village-access']);s.contact='guards';
 const a=proposal('recruit','guards','Share',{term:'share'});executeAdaptive(s,a,max);
 assert.equal(s.player.party[0].id,'guards');
});
test('clearing the threat is a real alternate route to the gathering objective',async()=>{
 const s=await hero();s.world=geography({...s.world,forestMonsters:1});q(s,['mushrooms']);s.location='woods';
 executeAdaptive(s,proposal('act','monsters','Attack',{method:'force'}),max);assert.equal(s.world.forestMonsters,0);
 assert.equal(s.quest.status,'active');
 executeAdaptive(s,proposal('act','mushrooms','Protect',{method:'guard'}),max);assert.equal(s.quest.status,'completed');
});
test('failing an encounter at critical health cannot pay a completion reward',async()=>{
 const s=await hero();q(s,['road-surface']);s.location='road';s.player.hp=1;
 const r=executeAdaptive(s,proposal('act','road-surface','Secure',{method:'guard'}),()=>1);
 assert.equal(s.quest.status,'failed');assert.equal(s.world.roadDamage,4);assert.equal(s.player.gold,0);assert.equal(s.player.xp,0);assert.match(r.context.outcome.message,/collapse/);
});

test('scouting the captors gives useful intel to the rescue itself',async()=>{
 const s=await hero();q(s,['travelers']);s.location='road';
 const rescue=proposal('act','travelers','Rescue',{method:'stealth'}),before=compileAction(s,rescue).dc;
 executeAdaptive(s,proposal('investigate','bandits','Scout'),max);
 assert.equal(compileAction(s,rescue).dc,before-2);
});
test('a rope trap cannot replace the available heroic gathering continuation with a solo collection shortcut',async()=>{
 const s=await hero();q(s,['mushrooms']);s.location='woods';
 executeAdaptive(s,proposal('act','mushrooms','Scout',{method:'scout'}),max);
 executeAdaptive(s,proposal('act','monsters','Trap',{method:'trap'}),()=>1);
 const scene=await adaptiveScene(s,{event:'result'},undefined,planner([],[
  proposal('act','monsters','Attack',{method:'force'}),proposal('act','mushrooms','Gather',{method:'stealth'})
 ],['The witch waits beside the mushrooms.']));
 assert(scene.action.options.some(o=>/Protect the witch|Guide the gathering party back/.test(o.label)));
});
test('complete dialogue is preserved as a whole even when it contains a suggested approach',async()=>{
 const s=await hero();q(s,['rift']);s.contact='wizard';
 const line="Auren says, 'I have studied the runes. You could watch their rhythm. The tear opens in pulses.'";
 const scene=await adaptiveScene(s,{event:'result',attempt:{verb:'talk',target:'wizard'}},undefined,planner([], [proposal('travel','rift','Travel')],[line]));
 assert.equal(scene.narrationSource,'ai');assert.deepEqual(scene.narration,[line]);
});
test('rolled narrative cannot publish a fragment of a multi-sentence quote; a grounded ending can contain gratitude',async()=>{
 const s=await hero();q(s,['travelers']);s.location='road';
 const failure=executeAdaptive(s,proposal('act','travelers','Rescue',{method:'stealth'}),()=>1);
 const scene=await adaptiveScene(s,failure.context,undefined,planner([], [proposal('act','travelers','Rescue',{method:'stealth'})],["The traveler whispers, 'I can see you. Don't leave me here.'"]));
 assert.doesNotMatch(scene.narration.join(' '),/Don't leave me here/);
 const r=executeAdaptive(s,proposal('act','travelers','Rescue',{method:'stealth'}),max);
 const end=await adaptiveScene(s,r.context,undefined,planner([],[],["The traveler smiles through tears. 'Thank you.'"]));
 assert.match(end.narration.join(' '),/Thank you/);assert.match(end.narration.join(' '),/experience/);
});

test('after repeated protection failures the hero always gets the safer escort alternative, even when AI suggests combat',async()=>{
 const s=await hero();q(s,['mushrooms']);s.location='woods';
 executeAdaptive(s,proposal('act','mushrooms','Scout',{method:'scout'}),max);
 const r=executeAdaptive(s,proposal('act','mushrooms','Protect',{method:'guard'}),()=>1);
 const scene=await adaptiveScene(s,r.context,undefined,planner([],[
  proposal('act','monsters','Attack',{method:'force'}),proposal('act','monsters','Lure',{method:'distract'}),proposal('act','mushrooms','Gather',{method:'stealth'})
 ],['The witch waits beside the mushrooms.']));
 assert(scene.action.options.some(o=>o.label==='Protect the gatherers as they collect and return with glowing mushrooms'));
 assert.match(scene.narration.join(' '),/has to stop and shelter/);
 assert.equal(s.quest.status,'active');
});

const fight=async(amount=5)=>{const s=await hero();q(s,['bandits']);s.location='road';s.world.roadRaiders=amount;return s;};
const keep=[proposal('act','bandits','Fight',{method:'force'})];
test('a vivid, truthful action scene is published instead of the stock line',async()=>{
 const s=await fight(16),r=executeAdaptive(s,proposal('act','bandits','Fight',{method:'force'}),max),left=r.context.outcome.encounter.remaining;
 const line='You vault the overturned cart and bring your sword down hard. Raiders tumble aside as you press through the smoke.';
 const scene=await adaptiveScene(r.state,r.context,undefined,planner([],keep,[line]));
 const text=scene.narration.join(' ');
 assert.equal(scene.narrationSource,'ai');assert(text.includes(line));assert.doesNotMatch(text,/You strike and drive back/);
 assert(left>1);assert.match(text,/raiders remain/);assert.match(text,/lose \d+ health/);
});
test('narration that contradicts the result is rejected and the player still learns the truth',async()=>{
 for(const bad of ['You charge and the raiders scatter into the hills. The road is clear.','You swing wide and the last raider turns pale.','You press on and nine raiders remain.']){
  const s=await fight(16),r=executeAdaptive(s,proposal('act','bandits','Fight',{method:'force'}),max);
  const scene=await adaptiveScene(r.state,r.context,undefined,planner([],keep,[bad]));
  assert.equal(scene.narrationSource,'rules',bad);assert.match(scene.narration.join(' '),/You strike and drive back/);
 }
 const s=await fight(16),r=executeAdaptive(s,proposal('act','bandits','Fight',{method:'force'}),()=>1);
 const scene=await adaptiveScene(r.state,r.context,undefined,planner([],keep,['You drive back the raiders with ease.']));
 assert.equal(scene.narrationSource,'rules');assert.match(scene.narration.join(' '),/beaten back/);
});
test('a truthful refusal is allowed to use words such as join and agree',async()=>{
 const s=await hero();q(s,['travelers']);s.contact='guards';
 s.pending={type:'choice',contract:3,options:[{id:'a',proposal:proposal('recruit','guards','Share',{term:'share'})}]};
 const r=adaptiveTransition(s,{id:'a'},snap(),()=>1);
 const line='Kael listens to your offer, then spits. “We will not join you for that.”';
 const scene=await adaptiveScene(r.state,r.context,undefined,planner([],[proposal('travel','road','Go')],[line]));
 assert.equal(scene.narrationSource,'ai');assert(scene.narration.join(' ').includes(line));
});
test('the last raiders can be spared, and labels match how many are left',async()=>{
 const s=await fight(1);s.alerted=['bandits'];
 const scene=await adaptiveScene(s,{event:'result'},undefined,planner([],keep,['The last raider grips a knife.']));
 const labels=scene.action.options.map(o=>o.label);
 assert(labels.includes('Let the last raider walk away'));assert(labels.includes('Attack the last raider'));
 const r=executeAdaptive(s,proposal('act','bandits','Spare',{method:'intimidate'}),max);
 assert.match(r.context.outcome.message,/one raider abandons the fight and leaves alive/);assert.equal(s.quest.status,'completed');
});
test('danger grows with the hero and never blocks finding a quest while wounded',async()=>{
 const wound=async maxHp=>{const s=await fight(16);s.player.maxHp=maxHp;s.player.hp=maxHp;return executeAdaptive(s,proposal('act','bandits','Fight',{method:'force'}),max).context.playerChanges.healthLost;};
 assert.equal(await wound(12)*3,await wound(58));
 const s=await hero();s.player.maxHp=58;s.player.hp=1;assert.equal(opportunities(s).length>0,true);
 const scene=await adaptiveScene(s,{event:'arrival'},undefined,planner(['monsters'],[proposal('travel','woods','Go')]));assert.equal(scene.action.type,'choice');
});

test('leveling up on a victory never reads as a wound or a negative loss',async()=>{
 const s=await hero();q(s,['rift']);s.location='rift';s.world.riftPressure=5;s.player.xp=90;
 const r=executeAdaptive(s,proposal('act','rift','Force',{method:'force'}),max);
 assert.equal(s.quest.status,'completed');assert(r.context.playerChanges.levelsGained>0);
 let calls=0;const lines=['You wipe ash away, the gash on your arm stinging.','You plant your boots and drive the rune stones apart until the violet light dies.'];
 const scene=await adaptiveScene(s,r.context,undefined,async m=>planner([],[],[lines[Math.min(calls++,1)]])(m));
 const text=scene.narration.join(' ');assert.doesNotMatch(text,/lose|gash/);assert.match(text,/plant your boots/);assert.match(text,/You reach level/);
});

test('coming home is about what the hero just did, and keeps the healing visible',async()=>{
 const s=await hero();s.quest={title:'The Rift',status:'completed',goals:[],conditions:[],history:[{outcome:'The tear closes.'}]};s.location='rift';s.player.hp=5;s.pending={type:'end',canReturn:true};
 const r=adaptiveTransition(s,{id:'return'},snap(),()=>2);let seen;
 const scene=await adaptiveScene(r.state,r.context,undefined,async m=>{seen=JSON.parse(m[1].content).homecoming;return JSON.stringify({narration:['Mara meets you at the gate. “The sky is dark again, Finn. You did that.”']});});
 assert.equal(seen.title,'The Rift');assert.equal(seen.status,'completed');
 const text=scene.narration.join(' ');assert.match(text,/You did that/);assert.match(text,/You recover 2 health/);
});

test('a rejected goal tells the narrator exactly which goals exist, and the backup intro still feels like a scene',async()=>{
 const s=await hero(),seen=[];
 const scene=await adaptiveScene(s,{event:'arrival'},undefined,async m=>{const p=JSON.parse(m[1].content);seen.push(p);return JSON.stringify({quest:{title:'Nope',premise:'Nope',goals:['invented']},choices:[],narration:['Mara waves.']});});
 assert(seen[0].allowedGoalIds.includes('monsters'));assert.match(seen[1].validationFeedback,/must be exactly one of: .*monsters/);
 assert.notEqual(scene.objective,scene.objectives[0].label);assert.match(scene.narration[0],/Mara catches your eye/);
});
test('past-tense drafts get one rewrite, and an unexplained wound is always given a cause',async()=>{
 const s=await fight(16),r=executeAdaptive(s,proposal('act','bandits','Fight',{method:'force'}),max);let n=0;
 const lines=['You lunged from the brush and you scrambled over the cart.','You lunge from the brush and vault the cart, scattering crates.'];
 const scene=await adaptiveScene(r.state,r.context,undefined,async m=>planner([],keep,[lines[Math.min(n++,1)]])(m));
 const text=scene.narration.join(' ');assert.match(text,/You lunge from/);assert.match(text,/take a hit before you can pull clear, and lose \d+ health/);
});

test('a huge pack breaks in waves instead of turning into a grind',async()=>{
 const s=await hero();q(s,['monsters']);s.location='woods';s.world.forestMonsters=23;s.player.maxHp=s.player.hp=60;
 const dc=compileAction(s,proposal('act','monsters','Lure',{method:'distract'})).dc;assert(dc<=12,'dc '+dc);
 let wins=0;while(s.quest.status==='active'&&wins<9){executeAdaptive(s,proposal('act','monsters','Fight',{method:'force'}),sides=>sides===20?19:1);wins++;}
 assert.equal(s.quest.status,'completed');assert(wins>=3&&wins<=6,'wins '+wins);
});

test('a copied engine report is dropped when the narrator also wrote a scene, and winning hurts less than losing',async()=>{
 const s=await fight(16),r=executeAdaptive(s,proposal('act','bandits','Fight',{method:'force'}),max),report=r.context.outcome.message;
 const scene=await adaptiveScene(r.state,r.context,undefined,planner([],keep,[report,'You charge through the smoke, and a spear cuts your arm.']));
 assert(!scene.narration.includes(report));assert.match(scene.narration[0],/You charge/);
 assert(r.context.lastRoll.injury<=2);
});

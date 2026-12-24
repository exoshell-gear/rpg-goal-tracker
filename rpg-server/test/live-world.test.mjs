import test from 'node:test';
import assert from 'node:assert/strict';
import {liveTurn,rebaseLive} from '../lib/live-world.js';
import {beginProcedural,proceduralScene,proceduralTransition} from '../lib/procedural-living.js';
import {open} from '../lib/engine.js';
import {geography} from '../lib/adventure-rules.mjs';
process.env.DEEPINFRA_API_KEY='local-only-test';
const initial=geography({version:2,control:'villagers',farmControl:'villagers',mineControl:'villagers',woodsControl:'shared',relations:'uneasy',tension:45,weather:'clear',goblins:18,goblinFighters:10,goblinFood:7,goblinFront:'road',population:48,workers:18,craftsmen:6,warriors:8,merchants:3,mage:1,food:100,wood:36,ore:12,mana:8,gold:80,defense:12,morale:65,forestMonsters:9,roadRaiders:5,missingTravelers:2,riftPressure:5,dragonHunger:6,dragonFavor:0,roadDamage:3,farmBlight:0});
const snapshot=state=>({id:'briarwatch',caughtUp:true,tick:100,worldDay:5,worldHour:12,state});
const provider=async messages=>{const d=JSON.parse(messages[1].content);return JSON.stringify({narration:['Mara asks for your help.'],...(d.event==='arrival'?{quest:{title:'Free the travelers',premise:'Rescue the travelers held by bandits.',conditions:[{field:'missingTravelers',op:'lte',value:0}]},choices:[{id:'liberate:road:missingTravelers'},{id:'fight:road:roadRaiders'}]}:d.event==='result'?{choices:[{id:'liberate:road:missingTravelers'}]}:{})})};
const render=(s,c)=>proceduralScene(s,c,undefined,provider);
function fakeDb(){
 let world=structuredClone(initial),writes=0;const rows=new Map(),escrows=new Map();
 const query=async(sql,args=[])=>{
  const key=args[0]+':'+args[1];
  if(sql.startsWith('SELECT world.advance'))return {rows:[{snapshot:snapshot(structuredClone(world))}]};
  if(sql.startsWith('SELECT amount'))return {rows:escrows.has(args[0])?[{amount:escrows.get(args[0])}]:[]};
  if(sql.startsWith('INSERT INTO world.quest_escrows')){assert(!escrows.has(args[0]));escrows.set(args[0],args[1]);return {rows:[]}}
  if(sql.startsWith('DELETE FROM world.quest_escrows')){escrows.delete(args[0]);return {rows:[]}}
  if(sql.startsWith('SELECT transition'))return {rows:rows.has(key)?[structuredClone(rows.get(key))]:[]};
  if(sql.startsWith('INSERT INTO world.live_turns')){assert(!rows.has(key));rows.set(key,{transition:JSON.parse(args[2]),scene:null});return {rows:[]}}
  if(sql.startsWith('UPDATE world.realms')){world=JSON.parse(args[0]);writes++;return {rows:[]}}
  if(sql.startsWith('UPDATE world.live_turns')){const r=rows.get(key);r.scene??=JSON.parse(args[2]);return {rows:[{scene:structuredClone(r.scene)}]}}
  assert(['BEGIN','COMMIT','ROLLBACK'].includes(sql),sql);return {rows:[]};
 };
 return {connect:async()=>({query,release(){}}),query,get world(){return world},get writes(){return writes},changeWorld(x){world=geography({...world,...x})}};
}
test('live rescue mutates the shared world exactly once, even with different repeated dice input',async()=>{
 const db=fakeDb(),opts={db,render,random:sides=>sides};let a=await liveTurn({identity:{mode:'custom',className:'Ranger'}},undefined,opts);
 assert.equal(a.worldPreview,false);assert.equal(db.world.missingTravelers,2);
 let b=await liveTurn({existing:open(a.token),token:a.token,input:{id:a.action.options[0].id}},undefined,opts);
 assert.equal(b.action.type,'roll');assert.equal(db.writes,1);
 let c=await liveTurn({existing:open(b.token),token:b.token,input:{roll:20}},undefined,opts);
 assert.equal(c.action.type,'end');assert.equal(c.character.xp,50);assert.equal(db.world.missingTravelers,0);assert.equal(db.world.gold,72);assert.equal(db.writes,2);
 const retry=await liveTurn({existing:open(b.token),token:b.token,input:{roll:1}},undefined,opts);
 assert.deepEqual(retry,c);assert.equal(db.writes,2);
});
test('a separate adventurer cannot rescue people already freed by another player',async()=>{
 const db=fakeDb(),opts={db,render,random:sides=>sides};const a=await liveTurn({identity:{}},undefined,opts);
 const b=await liveTurn({existing:open(a.token),token:a.token,input:{id:a.action.options[0].id}},undefined,opts);
 db.changeWorld({missingTravelers:0});const c=await liveTurn({existing:open(b.token),token:b.token,input:{roll:20}},undefined,opts);
 assert.equal(c.action.type,'end');assert.equal(c.character.xp,0);assert.equal(db.writes,2);assert.equal(db.world.gold,80);
});
test('existing private saves preserve character but use current shared stocks, not retroactive changes',async()=>{
 const {state,context}=await beginProcedural({},async()=>({ok:true,json:async()=>snapshot(initial)}));
 state.player.gold=17;state.player.xp=50;const a=await render(state,context),previous=open(a.token);
 previous.world.gold=999;previous.world.missingTravelers=2;
 const next=rebaseLive(previous,{id:a.action.options[0].id},snapshot(geography({...initial,gold:45})));
 assert.equal(next.state.player.gold,17);assert.equal(next.state.player.xp,50);assert.equal(next.state.world.gold,45);assert.equal(next.state.pending.type,'roll');
});

test('paid rest commits gold to the shared treasury once even if the request is repeated',async()=>{
 const db=fakeDb(),opts={db,render,random:sides=>sides};
 const a=await liveTurn({identity:{}},undefined,opts);
 const s=open(a.token);s.player.hp=4;s.player.gold=12;s.pending.options.push({id:'rest',label:'Rest at the inn',command:'rest'});
 const b=await liveTurn({existing:s,token:a.token,input:{id:'rest'}},undefined,opts);
 assert.equal(b.character.hp,12);assert.equal(b.character.gold,8);assert.equal(db.world.gold,76);assert.equal(db.writes,2);
 const retry=await liveTurn({existing:s,token:a.token,input:{id:'rest'}},undefined,opts);assert.deepEqual(retry,b);assert.equal(db.writes,2);
});

test('escrow survives all spendable gold being spent, and independent offers cannot double-reserve',async()=>{
 const db=fakeDb(),opts={db,render,random:sides=>sides};db.changeWorld({gold:12});
 const a=await liveTurn({identity:{}},undefined,opts);
 const other=await liveTurn({identity:{}},undefined,opts);
 assert.equal(a.questReward.gold,8);assert.equal(other.questReward.gold,8);assert.equal(db.world.gold,0);
 const b=await liveTurn({existing:open(a.token),token:a.token,input:{id:a.action.options[0].id}},undefined,opts);
 const c=await liveTurn({existing:open(b.token),token:b.token,input:{roll:20}},undefined,opts);
 assert.equal(c.character.gold,8);assert.equal(db.world.gold,0);
 const returned=await liveTurn({existing:open(other.token),token:other.token,input:{id:other.action.options[0].id}},undefined,opts);
 assert.equal(returned.action.type,'end');assert.equal(returned.character.gold,0);assert.equal(db.world.gold,4);
});
test('declining refunds the reward once',async()=>{
 const db=fakeDb(),opts={db,render,random:sides=>sides};const a=await liveTurn({identity:{}},undefined,opts);assert.equal(db.world.gold,72);
 const args={existing:open(a.token),token:a.token,input:{id:a.action.options.find(o=>o.label.includes('Decline')).id}};
 const b=await liveTurn(args,undefined,opts);assert.equal(db.world.gold,80);assert.equal(b.character.gold,0);
 assert.deepEqual(await liveTurn(args,undefined,opts),b);assert.equal(db.world.gold,80);
});
test('manual roll values cannot override server RNG',async()=>{
 const db=fakeDb(),opts={db,render,random:()=>1};const a=await liveTurn({identity:{mode:'custom',className:'Warrior'}},undefined,opts);
 const b=await liveTurn({existing:open(a.token),token:a.token,input:{id:a.action.options[0].id}},undefined,opts);
 const c=await liveTurn({existing:open(b.token),token:b.token,input:{roll:20}},undefined,opts);
 assert.equal(c.lastRoll.roll,1);assert.equal(c.lastRoll.success,false);assert.equal(db.world.missingTravelers,2);
});
test('guards reserve real personnel and release on abandoning',async()=>{
 const db=fakeDb(),opts={db,render,random:s=>s};const a=await liveTurn({identity:{mode:'custom',className:'Warrior'}},undefined,opts);
 const b=await liveTurn({existing:open(a.token),token:a.token,input:{recruit:'guards'}},undefined,opts);
 const id=open(b.token).liveId;assert.equal(db.world.expeditionParties[id].guards,2);assert.deepEqual(b.character.companions,['Village guards']);
 const c=await liveTurn({existing:open(b.token),token:b.token,input:{id:b.action.options.find(x=>x.label.includes('Decline')).id}},undefined,opts);
 assert.equal(c.action.type,'end');assert.equal(db.world.expeditionParties[id],undefined);assert.deepEqual(c.character.companions,[]);
});

test('adaptive transactions generate new plans and commit recruits and dice idempotently',async()=>{
 const {adaptiveScene}=await import('../lib/adaptive-dm.js');
 const provider=async messages=>{const x=JSON.parse(messages[1].content);let choices=[];
  if(x.event==='arrival')choices=[{verb:'talk',target:'guards',label:'Find help'},{verb:'travel',target:'road',label:'Go to the road'}];
  else if(x.event==='result')choices=x.world.contact==='guards'?[{verb:'recruit',target:'guards',term:'share',label:'Offer share'},{verb:'travel',target:'road',label:'Go alone'}]:[{verb:'travel',target:'road',label:'Go'}];
  return JSON.stringify({narration:['The villagers say, “We need help.”'],...(x.event==='arrival'?{quest:{title:'Roadside rescue',premise:'Help the travelers',goals:['travelers']}}:{}),choices});
 };
 const db=fakeDb(),opts={db,adaptive:true,render:(s,c)=>adaptiveScene(s,c,undefined,provider),random:s=>s};
 let a=await liveTurn({identity:{mode:'custom',className:'Warrior'}},undefined,opts);assert.equal(a.engineVersion,4);assert.equal(db.world.gold,80);
 let b=await liveTurn({existing:open(a.token),token:a.token,input:{id:'a'}},undefined,opts);assert.equal(open(b.token).contact,'guards');
 let c=await liveTurn({existing:open(b.token),token:b.token,input:{id:'a'}},undefined,opts);assert.equal(c.action.type,'roll');
 const args={existing:open(c.token),token:c.token,input:{auto:true}};
 let d=await liveTurn(args,undefined,opts);assert.deepEqual(d.character.companions,['Village guards']);assert.equal(db.world.expeditionParties[open(d.token).liveId].guards,2);
 assert.deepEqual(await liveTurn(args,undefined,opts),d);
});

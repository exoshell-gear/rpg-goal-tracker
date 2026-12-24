import test from 'node:test';
import assert from 'node:assert/strict';
import {legalActions,validateQuest,resolveAction,geography} from '../lib/adventure-rules.mjs';
import {townAction,townServices} from '../lib/town.js';
const world=geography({loreVersion:1,control:'villagers',woodsControl:'shared',mineControl:'villagers',farmControl:'villagers',relations:'war',goblinFront:'woods',goblinFighters:10,goblinWorkers:6,goblins:18,forestMonsters:5,mooncaps:8,elfMushrooms:1,elfGold:1000,witchGold:10,herbs:2,elfAid:0,wizardReagents:1,salvage:5,apprenticeMissing:1,gold:50,shopGold:30,minorPotions:4,greaterPotions:1,shopWeapons:2,shopArmor:2,shopFood:4,food:100,ore:10,mana:5,weather:'clear'});
const player={hp:5,maxHp:12,gold:40,level:1,xp:0,skills:{might:3,wits:3,presence:3},equipment:[]};
test('mushrooms are traded for real gold and elven military aid consumes actual stock',()=>{
 const a=legalActions(world,player).find(a=>a.id==='protect:woods:elfMushrooms');assert(a);
 assert.equal(a.effect.mooncaps.after,5);assert.equal(a.effect.elfMushrooms.after,4);assert.equal(a.effect.elfGold.after,991);assert.equal(a.effect.witchGold.after,19);
 const next=geography({...world,elfMushrooms:4});const help=legalActions(next,player).find(a=>a.target==='elfAid');assert(help);assert.equal(help.effect.elfMushrooms.after,2);assert(help.effect.goblinFighters.after<10);
});
test('a missing apprentice is an actual objective and rescued by successful action',()=>{
 const q=validateQuest(world,player,{title:'Bring him home',premise:'Guide the apprentice safely home.',conditions:[{field:'apprenticeMissing',op:'lte',value:0}]});
 const r=resolveAction(world,player,q,'rescue:mine:apprenticeMissing',20);assert.equal(r.state.apprenticeMissing,0);assert.equal(r.quest.status,'completed');
});
test('shop purchase transfers gold and stock, potion use is consumed, remote purchase blocked',()=>{
 const s={world:structuredClone(world),player:structuredClone(player),location:'village',pending:{type:'choice'}};
 townAction(s,{shop:'minor'});assert.equal(s.world.minorPotions,3);assert.equal(s.world.shopGold,33);assert.equal(s.player.gold,37);
 townAction(s,{useItem:'minor'});assert.equal(s.player.hp,9);assert.equal(s.player.consumables.minor,0);
 townAction(s,{shop:'greater'});townAction(s,{useItem:'greater'});assert.equal(s.player.hp,12);
 s.location='woods';assert.equal(townServices(s).shop,null);assert.throws(()=>townAction(s,{shop:'armor'}));
});
test('shop puts a small real levy into the treasury and tavern visits rotate',()=>{
 const s={world:structuredClone(world),player:structuredClone(player),location:'village',pending:{type:'choice'}};
 townAction(s,{shop:'armor'});assert.equal(s.world.gold,52);assert.equal(s.world.shopGold,40);assert.equal(s.player.gold,28);
 const a=townAction(s,{tavern:true}).context.outcome.message,b=townAction(s,{tavern:true}).context.outcome.message;assert.notEqual(a,b);
});
test('carried potion can be used before a locked roll without replacing it',()=>{
 const s={world:structuredClone(world),player:structuredClone(player),location:'rift',pending:{type:'roll',attempt:'disrupt:rift:riftPressure',check:{rollCheck:{target:9}}}};
 s.player.consumables={minor:1};const locked=structuredClone(s.pending);
 assert.equal(townServices(s).shop,null);assert.equal(townServices(s).consumables[0].id,'minor');
 townAction(s,{useItem:'minor'});assert.equal(s.player.hp,9);assert.equal(s.player.consumables.minor,0);assert.deepEqual(s.pending,locked);
});

test('wizard has real noncombat requests even when the valley has no goblin fighters',()=>{
 const calm=geography({...world,mage:1,goblinFighters:0,forestMonsters:0,dragonFavor:8,dragonHunger:2,wizardReagents:0,salvage:1,food:100});
 const choices=legalActions(calm,player).filter(a=>a.target==='wizardReagents');
 assert(choices.some(a=>a.verb==='recover'));assert(choices.some(a=>a.verb==='request'));assert(!choices.some(a=>a.verb==='trade'));
 const q=validateQuest(calm,player,{title:'A favor for the wizard',premise:'Ask the dragon for magical materials.',conditions:[{field:'wizardReagents',op:'gte',value:2}]});
 const win=resolveAction(calm,player,q,'request:peak:wizardReagents',20);
 assert.equal(win.quest.status,'completed');assert.equal(win.state.wizardReagents,2);assert.equal(win.state.food,100);assert.equal(win.state.dragonHunger,2);assert.equal(win.state.goblinFighters,0);
});
test('a real intercepted convoy generates rescue opportunities, not another scale exchange',()=>{
 const w=geography({...world,dragonConvoyStage:'captured',dragonConvoyCaptor:'goblins',dragonCouriersMissing:2,dragonDeliveries:3,dragonHunger:7,dragonFavor:3});
 const actions=legalActions(w,player);assert(!actions.some(a=>a.verb==='trade'||a.id==='offer:peak:food'));
 const q=validateQuest(w,player,{title:'Missing couriers',premise:'Bring the couriers home',conditions:[{field:'dragonCouriersMissing',op:'lte',value:0}]});
 const r=resolveAction(w,player,q,'rescue:camp:dragonCouriersMissing',20);
 assert.equal(r.state.dragonCouriersMissing,0);assert.equal(r.state.dragonConvoyStage,'idle');
});
test('food convoy success feeds the dragon without buying a second meal',()=>{
 const w=geography({...world,dragonConvoyStage:'outbound',dragonConvoyFood:8,dragonDeliveries:3,dragonHunger:7});
 const q=validateQuest(w,player,{title:'Guard the delivery',premise:'Lead couriers to the peak',conditions:[{field:'dragonDeliveries',op:'gte',value:4}]});
 const r=resolveAction(w,player,q,'escort:woods:dragonDeliveries',20);
 assert.equal(r.state.dragonHunger,0);assert.equal(r.state.dragonDeliveries,4);assert.equal(r.state.food,w.food);assert.equal(r.state.dragonConvoyStage,'idle');
});

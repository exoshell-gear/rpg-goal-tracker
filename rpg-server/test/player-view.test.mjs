import test from 'node:test';
import assert from 'node:assert/strict';
import {playerScene,playerText} from '../lib/player-view.js';
test('new and cached scenes never expose world accounting or choice mechanics',()=>{
 const scene=playerScene({token:'save',narration:['Mara smiles. The village treasury has 0 gold left.','The goblins flee.'],worldFeedback:[{label:'Goblins: 3 in valley'},{label:'Village treasury: 0'}],questReward:{gold:0,xp:50},action:{type:'choice',options:[{id:'a',label:'Fight the goblins',target:10,risk:4,details:['Uses 2 elf mushrooms (6 available)']}]},town:{shop:[{name:'Potion',stock:12}]}});
 assert.equal(scene.token,'save');assert.deepEqual(scene.narration,['Mara smiles.','The goblins flee.']);assert.equal(scene.worldFeedback,undefined);assert.deepEqual(scene.action.options,[{id:'a',label:'Fight the goblins'}]);assert.equal(scene.questReward.gold,8);assert.equal(scene.town.shop[0].stock,1);
 assert.equal(playerText('The coffers are empty.'),'You take a moment to catch your breath.');
});
test('roll exposes personal checks, but not hidden world details',()=>{
 const scene=playerScene({narration:[],action:{type:'roll',die:20,reason:'Fight the goblins',target:10,risk:4,modifier:3,details:['3 in valley']}});
 assert.deepEqual(scene.action,{type:'roll',die:20,reason:'Fight the goblins',target:10,risk:4,modifier:3});
});

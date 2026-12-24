import {randomInt} from 'node:crypto';
// Purchases are real transfers from shop stock, not AI-authored rewards.
const GOODS=[
 {id:'ammo',stock:'shopAmmo',name:'Arrows (6)',price:2,description:'Six arrows for your bow',kind:'ammo'},
 {id:'minor',stock:'minorPotions',name:'Healing potion',price:3,description:'Heals a few wounds',kind:'consumable'},
 {id:'greater',stock:'greaterPotions',name:'Wizard’s superior potion',price:14,description:'Restores full health',kind:'consumable'},
 {id:'weapon',stock:'shopWeapons',name:'Tempered weapon',price:8,description:'+1 to direct combat checks',kind:'gear'},
 {id:'armor',stock:'shopArmor',name:'Forged armor',price:12,description:'Reduces injury from risky actions by 1 HP',kind:'gear'},
 {id:'ration',stock:'shopFood',name:'Travel ration',price:2,description:'Restores a little health',kind:'consumable'}
];
export function townServices(s){
 if(!s.world.loreVersion)return null;
 const rolling=s.pending?.type==='roll';
 const p=s.player,shop=!rolling&&s.location==='village'&&s.world.control==='villagers'&&p.hp>0;
 return {shop:shop?GOODS.filter(g=>g.id!=='ammo'||p.className==='Ranger').map(g=>({...g,stock:s.world[g.stock]||0,owned:g.kind==='gear'?p.equipment.includes(g.name):p.consumables?.[g.id]||0})):null,tavern:!rolling&&s.location==='village'&&s.world.control==='villagers',consumables:GOODS.filter(g=>g.kind==='consumable'&&(p.consumables?.[g.id]||0)>0&&p.hp<p.maxHp&&p.hp>0).map(g=>({id:g.id,name:g.name,description:g.description,owned:p.consumables[g.id]}))};
}
export function townAction(s,input,random=(sides)=>randomInt(1,sides+1)){
 const services=townServices(s);if(!services)throw Error('Finish your current roll first.');
 const p=s.player,startHp=p.hp,startGold=p.gold;
 let message,worldChanged=false;
 if(input.shop){
  const g=GOODS.find(g=>g.id===input.shop);
  if(!services.shop||!g||!s.world[g.stock]||p.gold<g.price||g.kind==='gear'&&p.equipment.includes(g.name))throw Error('This item is not available to purchase.');
  const levy=Math.floor(g.price/5);s.world[g.stock]--;s.world.shopGold+=g.price-levy;s.world.gold+=levy;p.gold-=g.price;worldChanged=true;
  if(g.kind==='gear')p.equipment.push(g.name);else if(g.kind==='ammo')p.ammo=(p.ammo||0)+6;else{p.consumables??={};p.consumables[g.id]=(p.consumables[g.id]||0)+1;}
  message='The shopkeeper takes your gold and hands you '+(g.id==='armor'?'a suit of forged armor':'a '+g.name.toLowerCase())+'.';
 }else if(input.useItem){
  const g=services.consumables.find(x=>x.id===input.useItem);if(!g)throw Error('You cannot use that item right now.');
  p.consumables[g.id]--;p.hp=g.id==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+(s.live?random(4)+(g.id==='minor'?1:0):g.id==='minor'?4:1));
  message=g.id==='greater'?'The wizard’s potion leaves you feeling completely renewed.':g.id==='minor'?'You drink the witch’s potion. Your wounds begin to heal.':'You take a bite and catch your breath.';
 }else if(input.tavern===true){
  if(!services.tavern)throw Error('The tavern is back in Briarwatch.');
  const w=s.world;
  const rumors=[
   ...(w.apprenticeMissing?['Someone near the fire is worried about Torren’s missing apprentice.']:[]),
   ...(w.elfAid?['A guard laughs about the High Elves showing up to help, still giggling as they fired their bows.']:[]),
   ...(w.elfMushrooms<2?['A barmaid jokes that the High Elves are almost out of their precious mushrooms.']:[]),
   ...(w.herbs<3?['The witch has been running short of herbs. The woods are dangerous these days.']:[]),
   ...(w.roadRaiders>0?['A merchant complains that bandits are keeping his wagons off the East Road.']:[]),
   ...(w.riftPressure>0?['A traveler says the sky above Ashen Hollow glows strangely after dark.']:[]),
   'By the fire, someone wonders how the wizard ever managed to befriend the dragon. Nobody has an answer.',
   'Ilya laughs at a joke from the other side of the room. “Even with the roads like this, we’ve got to enjoy something.”'
  ];
  const pool=rumors.filter(r=>r!==s.lastTavernRumor);const idx=(s.tavernVisits||0)%pool.length;s.tavernVisits=(s.tavernVisits||0)+1;s.lastTavernRumor=pool[idx];
  message='You step into the tavern. '+pool[idx];
 }else throw Error('Unknown town service.');
 return {state:s,context:{event:'service',outcome:{message,changes:{}},worldChanged,playerChanges:{healthLost:startHp-p.hp,goldEarned:p.gold-startGold,xpEarned:0,levelsGained:0}}};
}

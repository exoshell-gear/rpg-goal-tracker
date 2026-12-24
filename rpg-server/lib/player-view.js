// Player-facing privacy boundary. Keep world simulation and accounting server-side.
export const privateMoney=/\b(?:treasur(?:y|ies)|coffers?|village(?:'s|’s)? (?:gold|budget|finances|funds|cash reserves|gold reserves)|village (?:has|holds) (?:only )?\d+ gold|(?:can(?:not|’t|'t)|unable to) (?:afford|pay) (?:your |the |a )?(?:reward|gold)|shop(?:keeper)?(?:'s|’s)? (?:gold|purse)|(?:tax|levy) (?:goes|paid|allocated)|no gold (?:reward|to spare|was promised)|cannot (?:pay|offer) (?:a |any )?gold)\b/i;
export function playerText(text){
 if(typeof text!=='string')return '';
 if(!privateMoney.test(text))return text;
 const safe=text.replace(/into the village treasury/gi,'for the room').split(/(?<=[.!?])\s+/).filter(t=>!privateMoney.test(t)).join(' ').trim();
 return safe||'You take a moment to catch your breath.';
}
export function playerLabel(label){return typeof label==='string'?label.replace(/offer village gold for the prisoners/gi,'Offer a ransom for the prisoners').replace(/offer village food/gi,'Offer food'):label;}
export function playerScene(scene){
 const {worldFeedback,...view}=scene;const a=view.action;
 if(a?.type==='choice')view.action={type:'choice',options:(a.options||[]).map(({id,label})=>({id,label:playerLabel(label)}))};
 if(a?.type==='roll')view.action={type:'roll',die:a.die,...(a.damageDie?{damageDie:a.damageDie}:{}),reason:playerLabel(a.reason),...Object.fromEntries(['target','modifier','dc','skill','risk'].filter(k=>typeof a[k]==='number'||k==='skill'&&typeof a[k]==='string').map(k=>[k,a[k]]))};
 if(view.engineVersion>=5){const roll=view.lastRoll?.roll;return {...view,action:a,...(roll?{lastRoll:{roll}}:{lastRoll:undefined}),town:view.town?.shop?{...view.town,shop:view.town.shop.map(g=>({...g,stock:g.stock?1:0}))}:view.town,narration:(scene.narration||[]).map(playerText)};}
 if(view.engineVersion===4){delete view.lastRoll;delete view.playerChanges;if(a?.type==='roll')view.action={type:'roll'};}
 const result=view;
 if(result.questReward)result.questReward={...result.questReward,gold:8};
 if(result.lastRoll){const {die,roll,target,modifier,dc,skill,success,injury,damage}=result.lastRoll;
  result.lastRoll={die,roll,success,...Object.fromEntries(Object.entries({target,modifier,dc,skill,injury}).filter(([,v])=>v!==undefined)),...(damage?{damage:{die:damage.die,roll:damage.roll}}:{})};}
 if(result.town?.shop)result.town={...result.town,shop:result.town.shop.map(g=>({...g,stock:g.stock?1:0}))};
 return {...result,objective:playerLabel(result.objective),narration:(scene.narration||[]).map(playerText)};
}

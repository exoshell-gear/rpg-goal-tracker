// Author-only canon stored in the server's encrypted VERONIUM_PRIVATE_LORE setting.
// The GitHub Pages source is public; never put unrevealed biographies here.
function authorLore(){try{return JSON.parse(process.env.VERONIUM_PRIVATE_LORE||'{}')}catch{return {}}}
export function relevantLore(s,ctx,actions){
 const LORE=authorLore();const ids=new Set(['village']);const a=ctx.attempt;const f=new Set([...(s.quest?.conditions||[]).map(c=>c.field),...(a?[a.target]:[])]);
 if(ctx.event==='arrival'){for(const k of Object.keys(LORE))ids.add(k);}
 else{
  if(a?.at==='peak'||f.has('dragonHunger')||f.has('dragonFavor'))ids.add('dragon');
  if(a?.verb==='ward'||['mana','riftPressure','wizardReagents','greaterPotions'].some(x=>f.has(x)))ids.add('wizard');
  if(['mooncaps','elfMushrooms','elfAid'].some(x=>f.has(x))||a?.verb==='enlist'){ids.add('elves');ids.add('witch');}
  if(['herbs','minorPotions'].some(x=>f.has(x)))ids.add('witch');
  if(['ore','equipment','apprenticeMissing','shopWeapons','shopArmor'].some(x=>f.has(x)))ids.add('smith');
  if(ids.has('dragon'))ids.add('wizard');
  for(const x of actions||[])if(['mooncaps','elfMushrooms','elfAid'].includes(x.target)){ids.add('elves');ids.add('witch');}
 }
 return Object.fromEntries([...ids].filter(k=>LORE[k]).map(k=>[k,LORE[k]]));
}

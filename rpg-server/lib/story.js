// How you level up. Every level takes longer than the one before.
export const STEPS=[0,300,750,1400,2300];
const POWER=[1,2,3,5,6]; // how strong you are on each level, on the scale that the fights use
const from=n=>n<=STEPS.length?STEPS[n-1]:STEPS.at(-1)+1200*(n-STEPS.length);
export const powerAt=n=>POWER[n-1]??POWER.at(-1)+2*(n-POWER.length);
export const stageAt=xp=>{let n=1;while(xp>=from(n+1))n++;return n;};
export const progress=p=>({level:p.stage,levelXp:Math.max(0,p.xp-from(p.stage)),levelNeed:from(p.stage+1)-from(p.stage)});

// What a new hero sees, and when. The world is the same for everybody, but nobody meets all of it on the first day.
// Heroes from before the levels have seen everything already, so for them nothing is hidden.
export const STEPS=[0,750,1900,3500,5500];
const POWER=[1,3,6,8,10]; // how strong you are on each level, on the scale that the fights use
export const stage=s=>s?.player?.stage||9;
export const has=(s,n)=>stage(s)>=n;
const from=n=>n<=STEPS.length?STEPS[n-1]:STEPS.at(-1)+2600*(n-STEPS.length),power=n=>POWER[n-1]??POWER.at(-1)+2*(n-POWER.length);
export const stageAt=xp=>{let n=1;while(xp>=from(n+1))n++;return n;};
export const powerAt=power;
export const progress=p=>({level:p.stage,levelXp:Math.max(0,p.xp-from(p.stage)),levelNeed:from(p.stage+1)-from(p.stage)});
// The first level on which each quest can come up.
const FIRST={cattle:1,band:1,escort:1,patrol:1,wounded:1,family:1,siege:1,
 dragon:2,missing:2,forge:2,herbs:2,witch:2,hungry:2,refuge:2,scared:2,griffin:2,
 mine:3,digger:3,spiders:3,boy:3,mourn:3,recruits:3,hope:3,undead:3,
 carried:4,horde:4};
// The camp is not built yet, so its two quests come at the end of the third level.
export const ready=(s,id)=>{const n=stage(s),f=FIRST[id]??1;if(n>=f)return true;return f===4&&n===3&&progress(s.player).levelXp>=progress(s.player).levelNeed/2;};
// Things that people do not talk about before you can meet them.
const HIDE=[[2,/griffin|\bimps?\b|Buttercup|dragon|shadow|something white|wizard|blacksmith|smithy/i],[3,/undead|necromancer|spider|buried|stood up|\bthe dead\b|walk home|have you seen this man|dead (man|orc|warrior)/i]];
export const quiet=(s,t)=>HIDE.some(([n,re])=>!has(s,n)&&re.test(t));
// When you reach a new level, the village tells you what has changed for you.
const NEW={2:'People know your name now. The blacksmith opens his door for you, and Mara wants to hear what you see out there. Nobody tells you anymore that the hills are too dangerous.',3:'Warriors nod when they see you. They tell you about the mine, and about the old battlefield. “Do not go there at night,” one of them says. He does not say why.',4:'There is not much around here that still scares you. So now people tell you about the one who leads the orcs.'};
const FLY='It gets dark in the middle of the street, and it is not a cloud. The dragon flies over the village, and it takes a long time until she is gone. When you look around, everybody is lying on the ground. You are the only one who is still standing.';
export function chapter(s){
 const p=s.player;if(!p.stage)return '';s.told_stage??=1;if(p.stage>s.told_stage){s.told_stage=p.stage;s.flyIn=2;return NEW[p.stage]||'';}
 if(p.stage>=2&&!s.flew&&(s.flyIn=(s.flyIn??2)-1)<=0){s.flew=true;return FLY;}return '';
}

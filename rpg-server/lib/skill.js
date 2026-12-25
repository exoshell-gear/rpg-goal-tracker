// Two kinds of moments. If it is up to you, you stop the light. If it is not up to you, the dice decide.
// Hands and feet are up to you. What other people, animals, the weather and good fortune do is not.
const LUCK=new Set('boy/sp boy/bed boy/field boy/side boy/bone digger/goat carried/smoke herbs/path wizard/wood wizard/ash witch/house witch/list witch/hide witch/wolfgo hungry/fish hungry/hunt dragon/hunt griffin/meat refuge/wait iron/together cattle/stampede hope/kids recruits/drill recruits/wits spiders/thread spiders/smoke spiders/burn mine/smoke mourn/lead uncle/orc'.split(' '));
const HANDS=new Set('hope/feast wounded/hands witch/joke'.split(' '));
export const upToYou=(id,a)=>HANDS.has(id+'/'+a.id)||a.how!=='presence'&&!LUCK.has(id+'/'+a.id);
// How fast the light moves, in runs per second. Hard things are fast. Your class, your level and what you have learned slow it down.
export const speed=need=>Math.round((.5+.14*need)*100)/100;
// When it is really hard, there is only one way to do it well, and one way to do it perfectly.
export const words=need=>need>=12?['fail','fail','perfect','good','fail']:['fail','good','perfect','good','fail'];
export const HITS={perfect:20,good:12,fail:3};
// Potions. You can only carry a few of them, and a few more when you have seen more of the world.
export const slots=p=>2+Math.floor((p.level-1)/3);
export const room=p=>slots(p)-(p.items.minor||0)-(p.items.greater||0);

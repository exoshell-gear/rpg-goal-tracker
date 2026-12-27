// The dice are the normal way. The light is only for moments of timing: you jump, you grab, you cut, you let go, and it has to be right now.
const LIGHT=new Set('boy/run boy/ride boy/newh carried/pot digger/beam family/push father/hold forge/wagon horde/flood mine/beam mine/hole mine/pull missing/ambush mourn/bridge recruits/arm refuge/still siege/bridge siege/wall patrol/prison spiders/cut spiders/run spiders/run1 griffin/bite griffin/leg griffin/low stormy/bull undead/pull witch/rope witch/river witch/bees witch/pepper witch/cut witch/joke wizard/teeth hope/feast'.split(' '));
export const upToYou=(id,a)=>LIGHT.has(id+'/'+a.id)||a.id==='run'&&!id.startsWith('boy');
// How fast the light moves, in runs per second. Hard things are fast. Your class, your level and what you have learned slow it down.
export const speed=need=>Math.round((.5+.14*need)*100)/100;
// When it is really hard, there is only one way to do it well, and one way to do it perfectly.
export const words=need=>need>=12?['fail','fail','perfect','good','fail']:['fail','good','perfect','good','fail'];
export const HITS={perfect:20,good:12,fail:3};
// Potions. You can only carry a few of them, and a few more when you have seen more of the world.
export const slots=p=>2+Math.floor((p.level-1)/3);
// The wizard’s potions are small and expensive. They have their own place in your bag.
export const GREAT=2;
export const room=(p,k='minor')=>k==='greater'?GREAT-(p.items.greater||0):slots(p)-(p.items.minor||0);

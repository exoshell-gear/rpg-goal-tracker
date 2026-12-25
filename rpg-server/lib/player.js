import {character} from './engine.js';
export function newHero(input){
 const identity=character(input||{}),a=identity.attributes;
 return {identity,player:{hp:12,maxHp:12,xp:0,gold:0,level:1,equipment:identity.inventory.slice(),skills:{might:a.might,wits:Math.max(a.intellect,a.agility),presence:a.presence},className:identity.className}};
}
// Every level takes longer than the one before.
export const levelAt=xp=>Math.floor((1+Math.sqrt(1+8*xp/150))/2);
export function gainXp(p,xp){const old=p.level;p.xp+=xp;p.level=Math.max(old,levelAt(p.xp));const up=p.level-old;if(up>0){p.maxHp+=2*up;p.hp=Math.min(p.maxHp,p.hp+2*up);}return up;}

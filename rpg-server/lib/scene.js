// What the player sees: one screen with a few short lines, and what he can do there.
import {progress} from './story.js';
import {SEP} from './text.js';
import {slots} from './bag.js';
import {view} from './fight.js';
import {FOOD} from './shop.js';
export const ID='briarwatch-living',HOME='Briarwatch';
export const choice=(opts,x={})=>({type:'choice',step:true,options:opts.map(([id,label])=>({id,label})),...x});
export const ROLL={pending:{type:'card',roll:true}},FIGHT={pending:{type:'fight'}};
const names=o=>Object.entries(o||{}).filter(([,n])=>n>0).map(([k,n])=>n>1?`${k} × ${n}`:k);
// A long text is spread over several screens. You read the last one together with what you can do.
export function screen(s,text,action,x={}){
 const parts=[text].flat().filter(Boolean).join('\n').split(SEP).map(v=>v.trim()).filter(Boolean);
 if(parts.length>1){const {beats,lastRoll,...rest}=x,r=show(s,parts[0],choice([['page','Continue']]),{beats,lastRoll,place:x.place,time:x.time});s.held={parts:parts.slice(1),action,x:rest};return r;}
 return show(s,parts[0]||'',action,x);
}
export const turnPage=s=>{const {parts,action,x}=s.held;return screen(s,parts.join(SEP),action,x);};
function show(s,text,action,x={}){
 s.held=null;
 const p=s.player,goal=s.mode==='quest'||s.try?s.t?.goal||'':'';s.turn++;const all=[text].flat().filter(Boolean).join('\n'),narration=[all];s.history=[...(s.history||[]),{turn:s.turn,narration}].slice(-12);
 s.place=x.place||s.place||HOME;s.time=x.time||s.time||'Night';s.pending=x.pending||{type:'card',opts:(action.options||[]).map(o=>o.id)};
 // Between two things, there is time to drink a potion.
 const calm=action.calm&&p.hp<p.maxHp,drink=calm?[['minor','A potion'],['greater','The wizard’s potion']].filter(([k])=>p.items[k]>0).map(([id,name])=>({id,name,owned:p.items[id]})).concat(Object.keys(FOOD).filter(k=>s.things?.[k]>0).map(k=>({id:k,name:k,owned:s.things[k]}))):[];
 s.last=action.calm?{text:narration[0],action,place:s.place,time:s.time}:null;
 return {state:s,lastRoll:x.lastRoll,scene:{adventureId:ID,story:true,title:HOME,location:s.place,time:s.time,weather:'clear',line:goal,objective:goal,objectives:[],narration,
  character:{...s.identity,hp:Math.max(0,Math.round(p.hp)),maxHp:p.maxHp,gold:p.gold,potions:p.items.minor||0,great:p.items.greater||0,slots:slots(p),xp:p.xp,...progress(p),companions:[],inventory:[...(p.gear.weapon?['Better weapon, level '+p.gear.weapon]:[]),...(p.items.greater?['Potion of the wizard × '+p.items.greater]:[]),...names(s.things)],found:s.trip?[...(s.trip.gold>0?[s.trip.gold+' gold']:[]),...names(s.trip.things)]:null,deeds:s.deeds||[],people:[],trophies:[]},
  action,beats:x.beats,turn:s.turn,town:drink.length?{consumables:drink}:null,lastRoll:x.lastRoll,victory:x.victory}};
}
// A smoke bomb gets you out of a fight, but not out of a quest, and not away from a boss.
export const canFlee=s=>s.mode==='trip'&&!s.fight?.boss&&s.things?.['Smoke bomb']>0;
export const canBlow=s=>s.mode==='trip'&&s.fight?.kind==='orc'&&!s.fight.boss&&!['the wolf','the troll'].includes(s.fight.foe.name)&&(s.things?.['Orc horn']||0)+(s.trip?.things['Orc horn']||0)>0;
export const fightScreen=(s,text,x={})=>screen(s,text,{...view(s),flee:canFlee(s)?`Smoke bomb · ${s.things['Smoke bomb']} left`:null,horn:canBlow(s)?'Blow the horn':null},{...x,...FIGHT});

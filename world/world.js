import { renderGeography } from './geography-ui.mjs?v=6';
const API='https://veronium-world.vercel.app/api/world';
const $=id=>document.getElementById(id);
let current=null, offset=0,busy=false,refreshAt=0;
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const relationLabels={uneasy:'Goblin raiding threat',war:'Briarwatch under siege',peace:'Peace treaty',truce:'Truce',occupation:'Goblin occupation'};
const time=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const val=v=>v==null?'—':String(v);
const pairs=(id,items)=>$(id).replaceChildren(...items.map(([label,value,sub])=>{const e=node('div',undefined,'item'),left=node('div');left.append(node('strong',label));if(sub)left.append(node('small',sub));e.append(left,node('span',val(value),'tag'));return e}));
function render(data){
 const s=data.state; current=data;offset=Date.parse(data.serverTime)-Date.now();refreshAt=Date.now()+Math.max(15000,Date.parse(data.nextAt)-Date.parse(data.serverTime)+3500);
 $('realm').textContent=data.name;$('worldTime').textContent='World day '+data.worldDay+' · '+String(data.worldHour).padStart(2,'0')+':00 · Tick '+data.tick;
 $('phase').textContent=relationLabels[s.relations]||'Updating world systems';$('phaseBadge').className='indicator '+(s.relations==='war'?'siege':'');
 const detail={uneasy:'Goblins hunt, scavenge and raid for supplies. The guard defends the village.',war:'Both sides fight for control. Gear, numbers, morale and dice determine each clash.',peace:'A treaty is in effect. Trade and resource needs shape relations.',truce:'Fighting has stopped; both sides may recover.',occupation:'Goblins control Briarwatch and take supplies by force.'};
 $('phaseDetail').textContent=detail[s.relations]||'The simulation is updating.';
 $('lastSync').textContent='State at '+time(data.serverTime);$('tickCount').textContent=data.events.length+' recent events';
 const threats=[['Forest monsters',s.forestMonsters,'Danger to timber workers'],['Road raiders',s.roadRaiders,'Disrupt trade and aid'],['Missing travelers',s.missingTravelers,'Captives of the road raiders'],['Rift instability',s.riftPressure,'Magic can release creatures'],['Raider loot',s.raiderLoot,'Stolen gold'],['Dragon hunger',s.dragonHunger,'Influences raids and defense'],['Road damage',s.roadDamage,'Disrupts trade and relief'],['Farm blight',s.farmBlight,'Reduces food production']];
 $('threats').replaceChildren(...threats.map(([label,value,info])=>{const e=node('div',undefined,'stat');e.append(node('small',label),node('strong',val(value)),node('p',info));return e}));
 const metrics=[['Food',s.food,s.population?Math.floor(s.food/s.population)+' full days of rations':'Rations'],['Wood',s.wood,'Building materials'],['Ore',s.ore,'Metal resources'],['Equipment',s.equipment,'Weapons, armor & tools'],['Gold',s.gold,'Village treasury'],['Mana crystals',s.mana,'Magical resources']];
 $('stats').replaceChildren(...metrics.map(([label,value,info])=>{const e=node('div',undefined,'stat');e.append(node('small',label),node('strong',val(value)),node('p',info));return e}));
 pairs('population',[['Total inhabitants',s.population],['Workers',s.workers,'Food, wood & ore'],['Craftsmen',s.craftsmen],['Active warriors',s.warriors],['Injured / training',val(s.injured)+' / '+val(s.training)],['Merchants',s.merchants],['Leader / mage',val(s.leader)+' / '+val(s.mage)],['Other residents',s.other]]);
 pairs('goblins',[['Population',s.goblins],['Active fighters',s.goblinFighters],['Gatherers',s.goblinWorkers],['Craftsmen & leaders',s.goblinCraftsmen],['Injured',s.goblinInjured],['Food',s.goblinFood],['Wood / ore',val(s.goblinWood)+' / '+val(s.goblinOre)],['Gear / gold',val(s.goblinGear)+' / '+val(s.goblinGold)]]);
 const p=s.lastProduction||{};
 pairs('economy',[['Daily food consumption',s.population,'One ration per inhabitant'],['Last daily food production',p.food],['Last daily wood / ore',val(p.wood)+' / '+val(p.ore)],['Last daily crystal production',p.mana],['Last trade',s.lastTrade],['Weather',s.weather]]);
 pairs('military',[['Village defenses',s.defense],['Village morale',val(s.morale)+'%'],['Goblin readiness',val(s.readiness)+' / 100'],['Faction tension',val(s.tension)+' / 100'],['Village control',s.control],['First conflict outcome',s.outcome?.replaceAll('_',' ')||'Unresolved']]);
 pairs('locations',(s.locations||[]).map(i=>[i.name,i.status,i.type]));
 pairs('external',[['Dragon hunger',val(s.dragonHunger)+' / 12','Needs food; tribute or raids feed it'],['Dragon favor toward village',val(s.dragonFavor)+' / 10','Negative favors goblins'],['Dragon hoard',s.dragonHoard,'Gold from tribute'],['Last dragon target',s.dragonTarget],['Protective ward',val(s.ward)+' hours','Mage spends crystals to protect the village'],['Kingdom standing',val(s.kingdomStanding)+' / 100'],['Relief convoy',s.kingdomAidDue!=null?'Due at tick '+s.kingdomAidDue:'None requested']]);
 pairs('characters',[['Wild glowing mushrooms',s.mooncaps,'Moonbarrow Woods'],['High Elves mushroom supply',s.elfMushrooms],['Elven assistance',val(s.elfAid)+' hours'],['High Elves gold',s.elfGold],['Witch herbs / gold',val(s.herbs)+' / '+val(s.witchGold)],['Wizard reagents / gold',val(s.wizardReagents)+' / '+val(s.wizardGold)],['Battlefield salvage',s.salvage],['Smith gold',s.smithGold],['Apprentice',s.apprenticeMissing?'Missing':'Safe'],['Shop gold',s.shopGold],['Healing / superior potions',val(s.minorPotions)+' / '+val(s.greaterPotions)],['Weapons / armor / rations',val(s.shopWeapons)+' / '+val(s.shopArmor)+' / '+val(s.shopFood)]]);
 $('opportunities').replaceChildren(...((data.opportunities||[]).length?data.opportunities.map(q=>{const e=node('div',undefined,'opportunity');e.append(node('strong',q.title),node('p',q.reason),node('small',q.effect));return e}):[node('p','No urgent requests. The world continues to evolve.')]));
 $('events').replaceChildren(...data.events.map(i=>{const e=node('div',undefined,'event'+(['war_ended','siege_started','treaty','goblin_raid','dragon'].includes(i.kind)?' important':'')),at=node('time',time(i.at)),right=node('div');right.append(node('p',i.summary));right.append(node('small','Tick '+i.tick+(i.rolls?.village?' · Village D6: '+i.rolls.village+' · Goblins D6: '+i.rolls.goblins:'')));e.append(at,right);return e}));
 renderGeography(data); $('dashboard').hidden=false;$('error').hidden=true;
}
async function load(){if(busy)return;busy=true;$('refresh').disabled=true;try{const res=await fetch(API,{cache:'no-store'});const data=await res.json();if(!res.ok)throw Error(data.error||'Could not load the world');render(data);if(!data.caughtUp)refreshAt=Date.now()+5000;}catch(e){$('error').textContent=e.message+' You can retry; the clock never resets.';$('error').hidden=false;refreshAt=Date.now()+60000}finally{busy=false;$('refresh').disabled=false}}
async function skip(hours){
 if(busy)return;busy=true;const buttons=[...document.querySelectorAll('[data-skip]')];buttons.forEach(b=>b.disabled=true);$('skipped').textContent='Time is passing…';
 try{const res=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hours})});const data=await res.json();if(!res.ok)throw Error(data.error||'Could not skip time');render(data);$('skipped').textContent=(hours===1?'1 hour':hours===24?'1 day':hours===168?'1 week':hours+' hours')+' passed.'}
 catch(e){$('skipped').textContent=e.message}finally{busy=false;buttons.forEach(b=>b.disabled=false)}
}
document.querySelectorAll('[data-skip]').forEach(b=>b.onclick=()=>skip(Number(b.dataset.skip)));
function clock(){if(current){const remaining=Math.max(0,Math.ceil((Date.parse(current.nextAt)-Date.now()-offset)/1000));$('countdown').textContent=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'Updating…';if(!document.hidden&&Date.now()>=refreshAt)load()}}
$('refresh').onclick=load;document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});setInterval(clock,1000);load();

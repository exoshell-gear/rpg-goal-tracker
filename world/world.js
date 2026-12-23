const API='https://veronium-world.vercel.app/api/world';
const $=id=>document.getElementById(id);
let current=null, offset=0,busy=false,refreshAt=0;
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const phaseLabels={preparing:'The threat grows',siege:'Briarwatch under siege',aftermath:'After the war'};
const time=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
function render(data){
 const s=data.state;current=data;offset=Date.parse(data.serverTime)-Date.now();refreshAt=Date.now()+Math.max(15000,Date.parse(data.nextAt)-Date.parse(data.serverTime)+3500);
 $('realm').textContent=data.name;$('worldTime').textContent='World day '+data.worldDay+' · '+String(data.worldHour).padStart(2,'0')+':00 · Tick '+data.tick;
 $('phase').textContent=phaseLabels[s.phase]||s.phase;$('phaseBadge').className='indicator '+s.phase;
 $('phaseDetail').textContent=s.phase==='preparing'?'Goblin attack readiness: '+s.readiness+' / 60. The village is preparing.':s.phase==='siege'?'Both sides fight for control. Dice resolve each clash.':s.outcome==='defenders_victorious'?'The defenders held the village. Recovery is underway.':'Goblins control Briarwatch. The occupation continues.';
 $('lastSync').textContent='State at '+time(data.serverTime);$('tickCount').textContent=data.events.length+' recent events';
 const metrics=[['Population',s.population,'Villagers remaining'],['Food',s.food,'Rations in storage'],['Gold',s.gold,'Village treasury'],['Defenses',s.defense,'Fortification strength'],['Goblins',s.goblins,'Invading force strength'],['Morale',s.morale+'%','Village morale']];
 $('stats').replaceChildren(...metrics.map(([label,val,info])=>{const e=node('div',undefined,'stat');e.append(node('small',label),node('strong',String(val)),node('p',info));return e}));
 for(const [id,items] of [['locations',s.locations],['npcs',s.npcs]]){
  $(id).replaceChildren(...items.map(i=>{const e=node('div',undefined,'item'),left=node('div');left.append(node('strong',i.name),node('small',i.role||i.type));e.append(left,node('span',i.status,'tag'));return e}));
 }
 $('events').replaceChildren(...data.events.map(i=>{const e=node('div',undefined,'event'+(['war_ended','siege_started'].includes(i.kind)?' important':'')),at=node('time',time(i.at)),right=node('div');right.append(node('p',i.summary));right.append(node('small','Tick '+i.tick+(i.rolls.village?' · Village D6: '+i.rolls.village+' · Goblins D6: '+i.rolls.goblins:'')));e.append(at,right);return e}));
 $('dashboard').hidden=false;$('error').hidden=true;
}
async function load(){if(busy)return;busy=true;$('refresh').disabled=true;try{const res=await fetch(API,{cache:'no-store'});const data=await res.json();if(!res.ok)throw Error(data.error||'Could not load the world');render(data);if(!data.caughtUp)refreshAt=Date.now()+5000;}catch(e){$('error').textContent=e.message+' You can retry; the clock never resets.';$('error').hidden=false;refreshAt=Date.now()+60000}finally{busy=false;$('refresh').disabled=false}}
function clock(){if(current){const remaining=Math.max(0,Math.ceil((Date.parse(current.nextAt)-Date.now()-offset)/1000));$('countdown').textContent=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'Updating…';if(!document.hidden&&Date.now()>=refreshAt)load()}}
$('refresh').onclick=load;document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});setInterval(clock,1000);load();

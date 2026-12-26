import {renderMap} from './map.js?v=2';
const API='https://veronium-rpg-api.vercel.app/api/world',$=id=>document.getElementById(id);
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
let busy=false,next=0;
const rows=(id,list)=>$(id).replaceChildren(...list.map(([a,b,c])=>{const r=el('div',null,'item'),l=el('div');l.append(el('strong',a));if(c)l.append(el('small',c));r.append(l,el('span',String(b),'tag'));return r}));
const mood=f=>f>=70?'Happy, and guarding the farms':f>=40?'Fine, leaving people alone':f>=15?'Hungry, and eating whoever brings food':'Starving, about to attack';
const SPOTS={'near the village':[0,0],'near the farms':[0,-.35],'at the river':[-.4,.3],'at the old bridge':[.45,-.45],'in the woods':[.7,.5],'on the old battlefield':[1,0],'near the mine':[-.8,.7],'in the hills':[-.5,1],'on the mountain road':[0,1.1],'on the mountain':[0,2.8],'on the south road':[0,-1.2],'near the orc camp':[1.4,-1.4]};
const near=p=>'Right now '+Object.entries(SPOTS).map(([k,[x,y]])=>[k,Math.hypot(x-p.x,y-p.y)]).sort((a,b)=>a[1]-b[1])[0][0];
function render(d){
 const w=d.state,people=w.folk+w.farmers+w.miners+w.warriors+w.wounded+4,food=w.food/people,orcFood=w.orcs.food/Math.max(1,w.orcs.n),day=t=>Math.floor(t/24)+1;
 $('when').textContent=`Day ${day(w.tick)}, ${String(w.tick%24).padStart(2,'0')}:00, ${{clear:'clear sky',rain:'rain',storm:'storm',fog:'fog'}[w.weather]||'clear sky'}`;next=Math.max(Date.now()+15000,Date.now()+Date.parse(d.nextAt)-Date.parse(d.serverTime)+2000);
 const cards=[['Dragon',Math.round(w.dragon.full)+' / 100',mood(w.dragon.full)],['Orcs',w.orcs.n,orcFood<1?'Starving. They will attack the village':orcFood<3.2?'Hungry. They steal at night':'Fed. They stay in their camp'],['Undead',w.undead||0,(w.undead||0)>=5?'They attack at night':w.undead?'A few are walking around':'Everybody is resting. '+(w.graves||0)+' not buried yet'],['Griffins',w.griffins?.n??0,'They come by day for the cows'],['The war',(w.war??50)>=60?'Going well':(w.war??50)<=40?'Going badly':'Even',w.band&&w.help?'New orcs and new warriors are both on their way':w.band?w.band.n+' new orcs are on their way':w.help?w.help.n+' new warriors are on their way':'Nobody is on the way'],['Veterans',w.vets??0,'Warriors who have lived through a lot'],['Village',people+' people',food<1?'Almost out of food':'Food for '+Math.floor(food)+' days'],['Mine',w.mine.afraid?'Closed':'Open',w.mine.afraid?'The miners are afraid to go back':'The miners are digging'],['Warriors',w.warriors+(w.team.away?' + 3':''),`${w.wounded} in the healing house`+(w.team.away?', 3 on the way to the dragon':'')],['Mood',w.mood+' / 100',w.mood<35?'People have lost hope':w.mood<60?'People are worried':'People are doing well']];
 $('problems').replaceChildren(...cards.map(([a,b,c])=>{const e=el('div',null,'stat');e.append(el('small',a),el('strong',b),el('p',c));return e}));
 rows('people',[...(w.out||[]).map(p=>[{patrol:'Warriors on patrol',chase:'Warriors chasing orcs',attack:'Warriors going to the orc camp',team:'Warriors with the dragon’s food',help:'New warriors',hunt:'Orcs looking for food',raid:'Orcs on a raid',band:'New orcs',undead:'The undead'}[p.k],String(p.k==='team'?w.team.n:p.k==='help'?w.help?.n:p.k==='band'?w.band?.n:p.n),near(p)+(p.loot?.cows?', with '+p.loot.cows+' stolen cows':p.loot?.people?', with people from the village':'')]),['Mara’s guards',`${w.posts.walls} walls · ${w.posts.farms} farms · ${w.posts.mine} mine · ${w.posts.road} road`,'Most worried about the '+w.worry]]);
 rows('things',[['Cattle',w.cattle],['Iron',w.smith.iron],['Weapons and armor of the warriors',Math.round(w.gear)+' / 100'],['Witch’s herbs',w.witch.herbs,w.witch.near+' more near the village'],['Healers’ herbs',w.healers.herbs],['Scrap on the battlefield',w.field.scrap],['In the shop',`${w.shop.potion} potions · ${w.shop.great} wizard’s · ${w.shop.weapon} weapons · ${w.shop.armor} armor · ${w.shop.food} food`]]);
 const days=new Map();for(const e of w.events){const n=day(e.t);if(!days.has(n))days.set(n,[]);days.get(n).push(e)}
 $('events').replaceChildren(...[...days].reverse().map(([n,list])=>{const r=el('div',null,'event'),b=el('div');for(const e of list){const p=el('p',e.x,'k-'+e.k);if(e.s)p.append(el('span',' '+e.s,'secret'));b.append(p)}r.append(el('time','Day '+n),b);return r}));
 renderMap(d);$('dashboard').hidden=false;$('error').hidden=true;
}
async function call(hours,witch){
 if(busy)return;busy=true;const bs=[...document.querySelectorAll('[data-skip]')];bs.forEach(b=>b.disabled=true);if(hours)$('skipped').textContent='Time is passing…';
 try{const r=await fetch(API,hours||witch?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(witch?{witch:true}:{hours})}:{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);render(d);if(hours||witch)$('skipped').textContent=witch?'Done. Now go and play.':'Done.'}
 catch(e){$('error').textContent=e.message||'The world is not answering.';$('error').hidden=false;$('skipped').textContent='';next=Date.now()+60000}finally{busy=false;bs.forEach(b=>b.disabled=false)}
}
document.querySelectorAll('[data-skip]').forEach(b=>b.onclick=()=>call(Number(b.dataset.skip)));
$('witch').onclick=()=>call(0,true);
setInterval(()=>{if(!document.hidden&&Date.now()>=next)call()},2000);call();

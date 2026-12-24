const API='https://veronium-rpg-api.vercel.app/api/world',$=id=>document.getElementById(id);
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
let busy=false,next=0;
const rows=(id,list)=>$(id).replaceChildren(...list.map(([a,b,c])=>{const r=el('div',null,'item'),l=el('div');l.append(el('strong',a));if(c)l.append(el('small',c));r.append(l,el('span',String(b),'tag'));return r}));
const mood=f=>f>=70?'Happy, and guarding the farms':f>=40?'Fine, leaving people alone':f>=15?'Hungry, and eating whoever brings food':'Starving, about to attack';
function render(d){
 const w=d.state,people=w.folk+w.farmers+w.miners+w.warriors+w.wounded+4,food=w.food/people,orcFood=w.orcs.food/Math.max(1,w.orcs.n),day=t=>Math.floor(t/24)+1;
 $('when').textContent=`Day ${day(w.tick)}, ${String(w.tick%24).padStart(2,'0')}:00, ${{clear:'clear sky',rain:'rain',storm:'storm',fog:'fog'}[w.weather]||'clear sky'}`;next=Math.max(Date.now()+15000,Date.now()+Date.parse(d.nextAt)-Date.parse(d.serverTime)+2000);
 const cards=[['Dragon',Math.round(w.dragon.full)+' / 100',mood(w.dragon.full)],['Orcs',w.orcs.n,orcFood<1?'Starving. They will attack the village':orcFood<3.2?'Hungry. They steal at night':'Fed. They stay in their camp'],['Undead',w.undead||0,(w.undead||0)>=5?'They attack at night':w.undead?'A few are walking around':'Everybody is resting. '+(w.graves||0)+' not buried yet'],['Griffins',w.griffins?.n??0,'They come by day for the cows'],['Village',people+' people',food<1?'Almost out of food':'Food for '+Math.floor(food)+' days'],['Mine',w.mine.afraid?'Closed':'Open',w.mine.afraid?'The miners are afraid to go back':'The miners are digging'],['Warriors',w.warriors+(w.team.away?' + 3':''),`${w.wounded} in the healing house`+(w.team.away?', 3 on the way to the dragon':'')],['Mood',w.mood+' / 100',w.mood<35?'People have lost hope':w.mood<60?'People are worried':'People are doing well']];
 $('problems').replaceChildren(...cards.map(([a,b,c])=>{const e=el('div',null,'stat');e.append(el('small',a),el('strong',b),el('p',c));return e}));
 const gone=w.boy.at!=='forge',boy=gone?'Missing':'At the smithy';
 rows('people',[['Blacksmith',w.smith.hurt>0?'Hurt':gone?'Not working':w.smith.iron<2?'Out of iron':'Working'],['His boy',boy],['The wolf','With the boy','Can beat up to three orcs'],['Witch',{home:w.witch.afraid?'Afraid to go out':w.witch.wary>0?'Resting at home':'At home',woods:'Picking herbs',captive:'Taken by orcs',hiding:'Hiding from orcs',lost:'Lost in the woods',hurt:'Hurt in the woods'}[w.witch.at],w.witch.guard>0?'A warrior walks with her':''],['Wizard',w.wizard.home?'In the village':'Away selling',w.wizard.need?'Needs '+w.wizard.need:''],['High elves',w.elves.mushrooms+' mushrooms left','They are fine. They are always fine.'],['Mara’s guards',`${w.posts.walls} walls · ${w.posts.farms} farms · ${w.posts.mine} mine · ${w.posts.road} road`,'Most worried about the '+w.worry]]);
 rows('things',[['Cattle',w.cattle],['Iron',w.smith.iron],['Weapons and armor of the warriors',Math.round(w.gear)+' / 100'],['Witch’s herbs',w.witch.herbs,w.witch.near+' more near the village'],['Healers’ herbs',w.healers.herbs],['Scrap on the battlefield',w.field.scrap],['In the shop',`${w.shop.potion} potions · ${w.shop.great} wizard’s · ${w.shop.weapon} weapons · ${w.shop.armor} armor · ${w.shop.food} food`]]);
 const days=new Map();for(const e of w.events){const n=day(e.t);if(!days.has(n))days.set(n,[]);days.get(n).push(e)}
 $('events').replaceChildren(...[...days].reverse().map(([n,list])=>{const r=el('div',null,'event'),b=el('div');for(const e of list){const p=el('p',e.x,'k-'+e.k);if(e.s)p.append(el('span',' '+e.s,'secret'));b.append(p)}r.append(el('time','Day '+n),b);return r}));
 $('dashboard').hidden=false;$('error').hidden=true;
}
async function call(hours,witch){
 if(busy)return;busy=true;const bs=[...document.querySelectorAll('[data-skip]')];bs.forEach(b=>b.disabled=true);if(hours)$('skipped').textContent='Time is passing…';
 try{const r=await fetch(API,hours||witch?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(witch?{witch:true}:{hours})}:{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);render(d);if(hours||witch)$('skipped').textContent=witch?'Done. Now go and play.':'Done.'}
 catch(e){$('error').textContent=e.message||'The world is not answering.';$('error').hidden=false;$('skipped').textContent='';next=Date.now()+60000}finally{busy=false;bs.forEach(b=>b.disabled=false)}
}
document.querySelectorAll('[data-skip]').forEach(b=>b.onclick=()=>call(Number(b.dataset.skip)));
$('witch').onclick=()=>call(0,true);
setInterval(()=>{if(!document.hidden&&Date.now()>=next)call()},2000);call();

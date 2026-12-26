// The live map. Everything on it comes from the world itself: where people are, where they are going, and which quests can happen where.
const NS='http://www.w3.org/2000/svg',X=x=>172+Math.max(-1.45,Math.min(1.6,x))*112,
 // The mountain is far away, so the road up there is drawn shorter. Whoever comes from outside waits at the edge.
 Y=y=>y>1.1?112-(y-1.1)*45:112+(1.1-Math.max(-1.9,y))*126;
const $=id=>document.getElementById(id),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const svg=(t,a,p,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;p?.append(e);return e};
const LABEL={'Briarwatch':[21,-9,'start'],'The enchanted forest':[-10,16,'end'],'The farms':[-15,12,'end'],'The river':[-13,4,'end'],'The old bridge':[13,5,'start'],'The woods':[16,-8,'start'],'The battlefield':[16,-6,'start'],'The mine':[0,-17,'middle'],'The hills':[-14,-10,'middle'],'The mountain road':[14,4,'start'],'The mountain':[17,5,'start'],'The south road':[13,5,'start'],'The orc camp':[0,28,'middle'],'The old watchtower':[-10,24,'start'],'The old mine shaft':[13,-8,'start']};
const SAID={'near the village':'Briarwatch','near the farms':'The farms','at the river':'The river','at the old bridge':'The old bridge','in the woods':'The woods','on the old battlefield':'The battlefield','in the mine':'The mine','near the mine':'The mine','in the hills':'The hills','on the mountain road':'The mountain road','on the mountain':'The mountain','on the south road':'The south road','the orc camp':'The orc camp','the camp in the woods':'The orc camp','the farms':'The farms','watchtower':'The old watchtower'};
const KIND={patrol:['us','warriors on patrol'],chase:['us','warriors chasing orcs'],attack:['us','warriors on the way to attack the orc camp'],team:['us','warriors with food for the dragon'],help:['us','new warriors'],hunt:['orc','orcs looking for food'],raid:['orc','orcs on a raid'],band:['orc','new orcs'],undead:['dead','undead']};
const n1=(n,one,many)=>n+' '+(n===1?one:many),plain=p=>p.replace(/^The /,'the ');
let mode='now',picked='Briarwatch',data=null,layer=null,groups=new Map();
const size=(w,p)=>p.k==='team'?w.team.n:p.k==='help'?w.help?.n||0:p.k==='band'?w.band?.n||0:p.n;
const nearest=p=>data.map.places.map(q=>[q.name,Math.hypot(q.x-p.x,q.y-p.y)]).sort((a,b)=>a[1]-b[1])[0];
function story(w,p){
 const [side,what]=KIND[p.k]||['us','people'],n=size(w,p),to=p.path?.at(-1),at=nearest(p),one=n===1,name=n+' '+(one?what.replace(/^warriors/,'warrior').replace(/^orcs/,'orc').replace(/^new warriors/,'new warrior').replace(/^new orcs/,'new orc'):what);
 const carry=p.loot?.people?' They have people from the village with them.':p.loot?.cows?' They have '+n1(p.loot.cows,'stolen cow','stolen cows')+' with them.':p.food?' They have found food.':'';
 return {side,n,name,text:(p.back?(side==='orc'?'On the way back to the camp.':'On the way home.'):to?(p.stay?'They stay at '+plain(to)+' for a while.':'On the way to '+plain(to)+'.'):'Standing still.')+carry,to:p.back?(side==='orc'?'The orc camp':'Briarwatch'):to,at:at[0]};
}
// Who is at this place, in plain words.
function here(w,name){
 const l=[],add=(t,s='us')=>l.push([t,s]),gone=k=>(w.out||[]).filter(p=>k.includes(p.k)).reduce((n,p)=>n+p.n,0);
 if(name==='Briarwatch'){add(n1(w.folk,'villager','villagers'));add(n1(Math.max(0,w.warriors-gone(['patrol','chase','attack'])),'warrior','warriors'));if(w.wounded)add(w.wounded+' in the healing house');add(w.wizard.home?'Mara and the wizard':'Mara (the wizard is away)');add(w.boy.at==='forge'?'The blacksmith, his boy and the wolf':'The blacksmith (his boy is missing)');}
 if(name==='The enchanted forest')w.witch.at==='home'?add('The witch'):add('Nobody. The witch is out.','none');
 if(name==='The farms'){add(n1(w.farmers,'farmer','farmers'));add(n1(w.cattle,'cow','cows'));}
 if(name==='The mine'){w.mine.afraid?add('Closed. The miners are afraid.','none'):add(n1(w.miners,'miner','miners'));}
 if(name==='The woods'){add('The high elves');if(w.witch.at==='woods')add('The witch, picking herbs');if(['captive','hiding','lost','hurt'].includes(w.witch.at))add('The witch is somewhere here, and she is in trouble');}
 if(name==='The orc camp'){add(n1(Math.max(0,w.orcs.n-gone(['hunt','raid'])),'orc','orcs'),'orc');if(w.prisoners)add(n1(w.prisoners.n,'prisoner','prisoners'));}
 if(name==='The mountain')add('The dragon, '+Math.round(w.dragon.full)+' of 100 full','orc');
 if(w.spiders?.n&&(w.spiders.at||'The woods')===name)add(n1(w.spiders.n,'giant spider','giant spiders')+' in the nest','orc');
 const at=data.map.places.find(p=>p.name===name);for(const b of w.bodies||[])if(Math.hypot(b.x-at.x,b.y-at.y)<.3&&b.us+b.orc)add(n1(b.us+b.orc,'dead body','dead bodies')+', not buried','dead');
 if(name==='The battlefield'&&w.field.scrap)add(n1(w.field.scrap,'piece','pieces')+' of scrap iron','none');
 return l;
}
const count=(w,name)=>name==='Briarwatch'?w.folk+w.warriors:name==='The farms'?w.farmers:name==='The mine'?(w.mine.afraid?0:w.miners):name==='The orc camp'?w.orcs.n:name==='The mountain'?1:null;
const evil=['The orc camp','The mountain'];
function detail(){
 const w=data.state,box=$('mapInfo');box.replaceChildren();const list=(title,items,cls)=>{if(!items.length)return;box.append(el('h3',title));const ul=el('ul');for(const [t,s,small] of items){const li=el('li',t,s?'s-'+s:'');if(small)li.append(el('small',small));ul.append(li)}box.append(ul)};
 if(picked.startsWith('g')){const p=(w.out||[]).find(p=>'g'+p.id===picked);if(p){const s=story(w,p);box.append(el('h2',s.name),el('p',s.text+' Right now near '+plain(s.at)+'.'));return}picked='Briarwatch'}
 if(picked==='you'){const p=data.player;box.append(el('h2','The player'),el('p',p?`${p.place}. ${p.quest?'Quest: '+p.quest+'. ':''}Last move ${p.ago<90?'just now':p.ago<5400?Math.round(p.ago/60)+' minutes ago':Math.round(p.ago/3600)+' hours ago'}.`:'Nobody is playing.'));return}
 const Q=data.map.quests.filter(q=>q.places.includes(picked)),open=Q.filter(q=>q.open),near=(w.out||[]).filter(p=>nearest(p)[0]===picked&&size(w,p)>0);
 box.append(el('h2',picked));
 if(mode==='now'){const l=[...here(w,picked),...near.map(p=>{const s=story(w,p);return [s.name,s.side,s.text]})];l.length?list('Here right now',l):box.append(el('p','Nobody is here right now.'));
  list('Quests that are open here',open.map(q=>[q.name,'gold']));
  const said=Object.entries(SAID).filter(([,p])=>p===picked).map(([k])=>k),ev=[...w.events].reverse().filter(e=>said.some(k=>(e.x+' '+(e.s||'')).includes(k))).slice(0,4);list('What happened here',ev.map(e=>[e.x,'','Day '+(Math.floor(e.t/24)+1)]));if(!ev.length&&!l.length)box.append(el('p','Nothing has happened here lately.'))}
 else{box.append(el('p',Q.length?n1(Q.length,'quest','quests')+' can happen here.':'No quest ever comes here.'));list('Open right now',open.map(q=>[q.name,'gold']));list('Not open right now',Q.filter(q=>!q.open).map(q=>[q.name,'']))}
}
function pick(id){picked=id;document.querySelectorAll('#map .pl,#map .gr').forEach(g=>g.classList.toggle('on',g.dataset.id===id));detail()}
const tap=(g,id,label)=>{g.dataset.id=id;g.setAttribute('tabindex',0);g.setAttribute('role','button');g.setAttribute('aria-label',label);g.onclick=()=>pick(id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(id)}}};
function draw(){
 const w=data.state,m=$('map');if(!layer){for(const p of data.map.places)if(p.name!=='Briarwatch')svg('line',{x1:X(0),y1:Y(0),x2:X(p.x),y2:Y(p.y),class:'road'},m);layer={paths:svg('g',{},m),places:svg('g',{},m),groups:svg('g',{},m)}}
 layer.places.replaceChildren();layer.paths.replaceChildren();
 for(const p of data.map.places){
  const Q=data.map.quests.filter(q=>q.places.includes(p.name)),open=Q.some(q=>q.open),live=here(w,p.name).some(([,s])=>s!=='none'),c=mode==='now'?count(w,p.name):Q.length,x=X(p.x),y=Y(p.y),r=p.name==='Briarwatch'?15:c!=null&&c!==0?11:live?8:6;
  const kind=mode==='quests'?(Q.length<=1?'few':Q.length>=10?'many':'some'):!live?'none':evil.includes(p.name)?'orc':'us';
  const g=svg('g',{class:'pl k-'+kind+(picked===p.name?' on':'')},layer.places);svg('circle',{cx:x,cy:y,r:20,class:'hit'},g);svg('circle',{cx:x,cy:y,r,class:'dot'},g);
  if(c)svg('text',{x,y:y+4,class:'num'},g,c);const [dx,dy,a]=LABEL[p.name]||[14,5,'start'];svg('text',{x:x+dx,y:y+dy,'text-anchor':a,class:'name'},g,p.name.replace(/^The /,'').replace(/^./,c=>c.toUpperCase()));
  if(open)svg('circle',{cx:x+r*.8,cy:y-r*.8,r:4.5,class:'open'},g);tap(g,p.name,p.name)}
 // Groups keep their own dot, so you see them walk.
 const seen=new Set(),spots={},show=(id,side,n,x,y,label,to)=>{const key=Math.round(x*8)+'/'+Math.round(y*8),i=spots[key]=(spots[key]||0)+1,a=-1.9+i*1.25,px=X(x)+Math.cos(a)*21,py=Y(y)+Math.sin(a)*21;seen.add(id);let g=groups.get(id);
  if(!g){g=svg('g',{},layer.groups);svg('circle',{r:16,class:'hit'},g);svg('circle',{r:id==='you'?7:8.5,class:'dot'},g);svg('text',{y:3.5,class:'num'},g);groups.set(id,g)}
  g.setAttribute('class','gr k-'+side+(picked===id?' on':''));g.style.transform=`translate(${px}px,${py}px)`;g.lastChild.textContent=n;tap(g,id,label);if(to)svg('line',{x1:px,y1:py,x2:X(to.x),y2:Y(to.y),class:'way k-'+side},layer.paths)};
 if(mode==='now')for(const p of w.out||[])if(size(w,p)>0){const s=story(w,p);show('g'+p.id,s.side,s.n,p.x,p.y,s.name,data.map.places.find(q=>q.name===s.to))}
 if(data.player){const at=data.map.places.find(p=>p.name===data.player.place)||data.map.places.find(p=>p.name==='Briarwatch');show('you','you','',at.x,at.y,'The player')}
 for(const [id,g] of groups)if(!seen.has(id)){g.remove();groups.delete(id)}
 const lost=[w.griffins?.n?n1(w.griffins.n,'griffin','griffins')+' (“on the cliffs”)':'','the imps'].filter(Boolean);$('noPlace').textContent='No place on the map yet: '+lost.join(' and ')+'.';
 $('legend').replaceChildren(...(mode==='now'?[['us','Village'],['orc','Danger'],['dead','Undead'],['you','The player'],['open','Open quest'],['none','Nobody there']]:[['few','0 or 1 quest'],['some','2 to 9'],['many','10 or more'],['open','Open right now'],['you','The player']]).map(([k,t])=>{const s=el('span');s.append(el('i',null,'l-'+k),t);return s}));
 detail();
}
export function renderMap(d){if(!d.map)return;data=d;draw()}
document.querySelectorAll('[data-map]').forEach(b=>b.onclick=()=>{mode=b.dataset.map;document.querySelectorAll('[data-map]').forEach(x=>x.setAttribute('aria-pressed',x===b));if(data)draw()});

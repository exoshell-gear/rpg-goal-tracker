// The map. You watch the real world: everybody walks where they really go, on the real roads.
// What you see is always exactly one game hour old (two real minutes), because only then the world knows how that hour went.
const NS='http://www.w3.org/2000/svg',HOUR=120000,X=x=>176+Math.max(-1.6,Math.min(1.65,x))*106,
 // The mountain is far away, so the road up there is drawn shorter.
 Y=y=>y>1.1?150-(y-1.1)*50:150+(1.1-Math.max(-2,y))*118;
const $=id=>document.getElementById(id),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const svg=(t,a,p,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;p?.append(e);return e};
const LABEL={'Briarwatch':[64,24],'The enchanted forest':[-62,2],'The farms':[-38,14],'The river':[-22,-4],'The old bridge':[30,15],'The woods':[14,-31],'The battlefield':[40,-16],'The mine':[-6,-20],'The hills':[-44,-12],'The mountain road':[46,4],'The mountain':[52,-2],'The wizard’s castle':[-54,-4],'The south road':[-42,4],'The orc camp':[0,34],'The old watchtower':[8,28],'The old mine shaft':[2,20]};
const SAID={'near the village':'Briarwatch','near the farms':'The farms','at the river':'The river','at the old bridge':'The old bridge','in the woods':'The woods','on the old battlefield':'The battlefield','in the mine':'The mine','near the mine':'The mine','in the hills':'The hills','on the mountain road':'The mountain road','on the mountain':'The mountain','near the wizard’s castle':'The wizard’s castle','on the south road':'The south road','the orc camp':'The orc camp','the camp in the woods':'The orc camp','the farms':'The farms','watchtower':'The old watchtower'};
const KIND={search:['us','warriors looking for somebody'],patrol:['us','warriors'],chase:['us','warriors chasing orcs'],attack:['us','warriors on the way to attack the orc camp'],team:['us','warriors with food for the dragon'],help:['us','new warriors'],hunt:['orc','orcs looking for food'],raid:['orc','orcs on a raid'],band:['orc','new orcs'],undead:['dead','undead']};
const n1=(n,one,many)=>n+' '+(n===1?one:many),plain=p=>p.replace(/^The /,'the ');

const size=(w,p)=>p.k==='team'?w.team.n:p.k==='help'?w.help?.n||0:p.k==='band'?w.band?.n||0:p.n;
const nearest=p=>data.map.places.map(q=>[q.name,Math.hypot(q.x-p.x,q.y-p.y)]).sort((a,b)=>a[1]-b[1])[0];
function story(w,p){
 const [side,what]=KIND[p.k]||['us','people'],n=size(w,p),to=p.path?.at(-1),at=nearest(p),one=n===1,name=n+' '+(one?what.replace(/^warriors/,'warrior').replace(/^orcs/,'orc').replace(/^new warriors/,'new warrior').replace(/^new orcs/,'new orc'):what);
 const carry=p.loot?.people?' They have people from the village with them.':p.loot?.cows?' They have '+n1(p.loot.cows,'stolen cow','stolen cows')+' with them.':p.food?' They have found food.':'';
 return {side,n,name,text:(p.here?'Guarding '+plain(p.post)+'.':p.post&&!p.back?'On the way to '+plain(p.post)+', to take over from the others.':p.wait>0&&side==='orc'?'They are staying '+(p.boy?'in front of the tower, and they are waiting for the boy to come out.':'here for a while.'):p.for?(p.for==='boy'?'They are looking for the boy.':'They are looking for the warriors with the food.'):p.back?(side==='orc'?'On the way back to the camp.':'On the way home.'):to?(p.stay?'They stay at '+plain(to)+' for a while.':'On the way to '+plain(to)+'.'):'Standing still.')+carry,to:p.back?(side==='orc'?'The orc camp':'Briarwatch'):to,at:at[0]};
}
// Who is at this place, in plain words.
function here(w,name){
 const l=[],add=(t,s='us')=>l.push([t,s]),gone=k=>(w.out||[]).filter(p=>k.includes(p.k)).reduce((n,p)=>n+p.n,0);
 if(name==='Briarwatch'){add(n1(w.folk,'villager','villagers'));add(n1(Math.max(0,w.warriors-gone(['patrol','chase','attack','search'])),'warrior','warriors'));if(w.wounded)add(w.wounded+' in the healing house');}
 if(name==='The farms'){add(n1(w.farmers,'farmer','farmers'));add(n1(w.cattle,'cow','cows'));}
 if(name==='The mine'){w.mine.afraid?add('Closed. The miners are afraid.','none'):add(n1(w.miners,'miner','miners'));}
 if(name==='The orc camp'){add(n1(Math.max(0,w.orcs.n-gone(['hunt','raid'])),'orc','orcs'),'orc');if(w.prisoners)add(n1(w.prisoners.n,'prisoner','prisoners'));}
 if(w.spiders?.n&&(w.spiders.at||'The woods')===name)add(n1(w.spiders.n,'giant spider','giant spiders')+' in the nest','orc');
 const at=data.map.places.find(p=>p.name===name);for(const b of w.bodies||[])if(Math.hypot(b.x-at.x,b.y-at.y)<.3&&b.us+b.orc)add(n1(b.us+b.orc,'dead body','dead bodies')+', not buried','dead');
 if(name==='The battlefield'&&w.field.scrap)add(n1(w.field.scrap,'piece','pieces')+' of scrap iron','none');
 return l;
}
const count=(w,name)=>name==='Briarwatch'?w.folk+w.warriors:name==='The farms'?w.farmers:name==='The mine'?(w.mine.afraid?0:w.miners):name==='The orc camp'?w.orcs.n:name==='The mountain'?1:null;

const COLOR={mara:'#ffd257',smith:'#ff9d5c',boy:'#ffe7c2',witch:'#d59bff',wizard:'#6fb6ff',keeper:'#8fe0c0',healer:'#ff9fb8',sister:'#ff9fb8',elves:'#2dff77',dragon:'#ffffff'};
const TAG={mara:'Mara',smith:'Blacksmith',boy:'Boy + wolf',witch:'Witch',wizard:'Wizard',keeper:'Shopkeeper',healer:'Healer',sister:'Healer',elves:'Elves',dragon:'Dragon'};
let data=null,built=false,picked=null,at=null,fast=0,last=0,dots=new Map(),L,V,quests=false,shown='';
const the=s=>s.replace(/^The /,'the '),clock=t=>String(Math.floor(t%24)).padStart(2,'0')+':'+String(Math.floor(t%1*60)).padStart(2,'0'),day=t=>'Day '+(Math.floor(t/24)+1);
const spotName=p=>data.map.town[p]?.[2]||{north:'The north gate',south:'The south gate',east:'The east gate',west:'The west gate'}[p]||(p==='The enchanted forest'?'The house of the witch':p);
// The newest moment there is. It moves on by itself, like a clock.
const live=()=>{const start=Date.parse(data.nextAt)-HOUR-(Date.parse(data.serverTime)-data.got);return data.state.tick-1+Math.max(0,Math.min(1,(Date.now()-start)/HOUR))};
const oldest=()=>Math.max(data.state.trail[0]?.[0]||0,data.state.tick-24);
function where(me,t){
 const s=me.s.findLast(s=>s[0]<=t+1e-6)||me.s[0];if(!s)return null;
 if(!s[5]||t>=s[1]){const p=s[5]?.at(-1)||(s[2]==='v'?data.map.town[s[3]]:data.map.nodes[s[3]]);return {m:s[2],x:p[0],y:p[1],to:s[3],what:s[4],walks:false}}
 const l=s[5],d=l.slice(1).map((p,i)=>Math.hypot(p[0]-l[i][0],p[1]-l[i][1])),all=d.reduce((a,b)=>a+b,0);let left=all*Math.max(0,t-s[0])/(s[1]-s[0]),i=0;while(i<d.length-1&&left>d[i])left-=d[i++];const k=d[i]?left/d[i]:0;
 // How long it takes until they are really there, through all parts of the walk.
 let end=s[1];for(const n of me.s)if(n[0]>=end-.002&&n[5]&&n[3]===s[3]&&n[0]<end+.01)end=n[1];
 return {m:s[2],x:l[i][0]+(l[i+1][0]-l[i][0])*k,y:l[i][1]+(l[i+1][1]-l[i][1])*k,to:s[3],what:s[4],walks:true,left:end-t};
}
const walking=(id,p)=>p.walks?(id==='dragon'?'Flying to ':'On the way to ')+the(spotName(p.to))+', '+(p.left*60<1.5?'almost there':'about '+(p.left>=1?Math.floor(p.left)+' h ':'')+Math.round(p.left%1*60)+' min left'):spotName(p.to);
// ---- Drawing the land. Always the same, because the dice are always the same.
const dice=n=>()=>{n=n*16807%2147483647;return n/2147483647};
function curve(pts){let d=`M${pts[0]}`;for(let i=0;i<pts.length-1;i++){const p=pts[i-1]||pts[i],a=pts[i],b=pts[i+1],n=pts[i+2]||b;d+=`C${a[0]+(b[0]-p[0])/6},${a[1]+(b[1]-p[1])/6} ${b[0]-(n[0]-a[0])/6},${b[1]-(n[1]-a[1])/6} ${b}`}return d}
const tree=(g,x,y,s,c)=>{svg('path',{d:`M${x},${y-9*s}L${x+4.5*s},${y+1*s}H${x-4.5*s}Z`,fill:c},g);svg('path',{d:`M${x},${y+1*s}v${2.5*s}`,stroke:'#3a2c1c','stroke-width':1.3*s},g)};
const house=(g,x,y,s,roof,wall='#8d7a5c')=>{svg('rect',{x:x-5*s,y:y-4*s,width:10*s,height:7*s,fill:wall},g);svg('path',{d:`M${x-6.5*s},${y-4*s}L${x},${y-10*s}L${x+6.5*s},${y-4*s}Z`,fill:roof},g);svg('rect',{x:x-1.4*s,y:y-1*s,width:2.8*s,height:4*s,fill:'#33291c'},g)};
const peak=(g,x,y,w,h,snow)=>{svg('path',{d:`M${x-w},${y}L${x-w*.12},${y-h}L${x+w},${y}Z`,fill:'#5b6965'},g);svg('path',{d:`M${x-w*.12},${y-h}L${x+w},${y}H${x+w*.1}Z`,fill:'#3f4b49'},g);if(snow)svg('path',{d:`M${x-w*.38},${y-h*.7}L${x-w*.12},${y-h}L${x+w*.24},${y-h*.68}L${x+w*.06},${y-h*.74}L${x-w*.08},${y-h*.6}L${x-w*.2},${y-h*.74}Z`,fill:'#e6eef0'},g)};
function land(){
 const m=$('map'),R=dice(77),P=n=>[X(data.map.nodes[n][0]),Y(data.map.nodes[n][1])];svg('rect',{width:370,height:540,fill:'#1d2f22'},m);
 for(let i=0;i<34;i++)svg('ellipse',{cx:R()*370,cy:R()*540,rx:18+R()*46,ry:8+R()*20,fill:R()<.5?'#22372a':'#19291e',opacity:.7},m);
 svg('path',{d:'M262,372Q300,340 370,356V480Q330,540 270,505Q228,450 262,372Z',fill:'#2a2620',opacity:.75},m);
 const river=curve(data.map.river.map(([x,y])=>[X(x),Y(y)]));svg('path',{d:river,fill:'none',stroke:'#16374a','stroke-width':11,'stroke-linecap':'round'},m);svg('path',{d:river,fill:'none',stroke:'#2f7494','stroke-width':7,'stroke-linecap':'round'},m);
 for(const [pts,from,to] of data.map.roads){const hidden=to==='The orc camp'||/watchtower|west|shaft/.test(to);svg('path',{d:curve(pts.map(([x,y])=>[X(x),Y(y)])),class:'path'+(hidden?' faint':'')},m)}
 // mountains, far away in the north
 const [mx,my]=P('The mountain');for(const [x,y,w,h] of [[-70,20,34,38],[78,24,38,42],[-34,12,34,46],[42,14,36,50],[0,12,46,62]])peak(m,mx+x,my+y,w,h,true);
 const [rx,ry]=P('The mountain road');for(const [x,y] of [[-26,6],[24,-14],[-20,-26],[20,16]])peak(m,rx+x,ry+y,11,13);
 const [hx,hy]=P('The hills');for(const [x,y,w] of [[-28,4,20],[20,6,18],[-4,12,24]])svg('path',{d:`M${hx+x-w},${hy+y+6}Q${hx+x},${hy+y-20} ${hx+x+w},${hy+y+6}Z`,fill:'#3d5a3a',stroke:'#26392a'},m);
 const forest=(n,rx,ry,k,c,seed,leave=9)=>{const r=dice(seed),[x,y]=P(n),l=[];for(let i=0;i<k;i++){const a=r()*7,d=Math.sqrt(r());l.push([x+Math.cos(a)*rx*d,y+Math.sin(a)*ry*d])}l.sort((p,q)=>p[1]-q[1]).filter(p=>Math.hypot(p[0]-x,p[1]-y)>leave).forEach(p=>tree(m,p[0],p[1],.75+r()*.45,c[Math.floor(r()*c.length)]))};
 forest('The woods',56,40,70,['#2f6a3f','#285a37','#37784a'],5);forest('The enchanted forest',19,22,20,['#2c9a86','#247b78','#3bb79a'],9,8);
 const r=dice(31);for(let i=0;i<34;i++){const x=r()*360+5,y=130+r()*380;if(data.map.places.every(p=>Math.hypot(X(p.x)-x,Y(p.y)-y)>30))tree(m,x,y,.7,'#2b5236')}
 const [ex,ey]=P('The enchanted forest');house(m,ex,ey,.95,'#6a4a8c');
 const [fx,fy]=P('The farms');for(const [x,y,c] of [[12,-11,'#8a7a3a'],[12,3,'#5f7a37'],[-32,-13,'#6f8a3e'],[-32,-1,'#94823c']])svg('rect',{x:fx+x,y:fy+y,width:21,height:11,fill:c,stroke:'#33402a'},m);house(m,fx-1,fy-3,.9,'#8c3d2c');
 const [bx,by]=P('The battlefield');for(const [x,y,a] of [[-10,-3,20],[4,-9,-25],[13,3,10],[-3,7,-12],[-17,6,30]])svg('path',{d:'M0,-6V6M-3,-2.5H3',stroke:'#a9a698','stroke-width':1.5,transform:`translate(${bx+x},${by+y})rotate(${a})`},m);
 const [ix,iy]=P('The mine');peak(m,ix,iy+7,24,26);svg('path',{d:`M${ix-6},${iy+7}v-7a6,6 0 0 1 12,0v7Z`,fill:'#0b0a08',stroke:'#7a5a34','stroke-width':1.6},m);
 const [ox,oy]=P('The orc camp');for(const [x,y] of [[-15,1],[1,-8],[16,2],[-3,11]]){svg('path',{d:`M${ox+x-9},${oy+y+5}L${ox+x},${oy+y-10}L${ox+x+9},${oy+y+5}Z`,fill:'#6b3326',stroke:'#3b1a13'},m)}svg('circle',{cx:ox+1,cy:oy+2,r:3,fill:'#ff8a3c'},m);
 const [kx,ky]=P('The wizard’s castle');svg('path',{d:`M${kx-13},${ky+9}V${ky-4}h4v-10l4,-8l4,8v6h3v-14l4,-9l4,9v18h3V${ky+9}Z`,fill:'#5f6f9e',stroke:'#2b3352'},m);svg('circle',{cx:kx+6,cy:ky-9,r:1.8,fill:'#d59bff'},m);
 const [tx,ty]=P('The old watchtower');svg('path',{d:`M${tx-6},${ty+10}V${ty-13}h3v3h2v-3h3v3h2v-3h2V${ty+10}Z`,fill:'#7c7f77',stroke:'#3c3f3a'},m);
 const [qx,qy]=P('The old mine shaft');svg('ellipse',{cx:qx,cy:qy,rx:9,ry:5,fill:'#080706',stroke:'#6d5a3c','stroke-width':1.6},m);
 const [wx,wy]=P('The old bridge');svg('path',{d:'M-10,0H10M-7,-4V4M0,-4V4M7,-4V4',stroke:'#a8804e','stroke-width':2.4,transform:`translate(${wx},${wy})rotate(62)`},m);
 const [cx,cy]=P('Briarwatch');svg('circle',{cx,cy,r:22,fill:'#2b2a20',stroke:'#8a7350','stroke-width':2.6},m);for(const [x,y,c] of [[-9,-5,'#7a4632'],[7,-7,'#8c5a34'],[-2,3,'#6a4a8c'],[10,7,'#7a4632'],[-11,9,'#8c5a34']])house(m,cx+x,cy+y,.72,c);
 svg('rect',{id:'nightA',width:370,height:540,class:'night'},m);
 L={places:svg('g',{},m),people:svg('g',{},m)};
 for(const p of data.map.places){const x=X(p.x),y=Y(p.y),[dx,dy]=LABEL[p.name],g=svg('g',{class:'pl'},L.places);svg('circle',{cx:x,cy:y,r:22,class:'hit'},g);svg('text',{x:x+dx,y:y+dy,class:'name'+(p.name==='Briarwatch'?' big':'')},g,p.name.replace(/^The (old )?/,(a,o)=>o?'Old ':'').replace(/^./,c=>c.toUpperCase()));const b=svg('g',{class:'badge'},g);svg('circle',{cx:x+13,cy:y-13,r:8.5},b);svg('text',{x:x+13,y:y-9.5},b);tap(g,p.name,p.name)}
}
function village(){
 const m=$('town'),T=data.map.town;svg('rect',{width:370,height:300,fill:'#1d2f22'},m);
 svg('path',{d:'M0,60Q30,110 12,150T20,300',fill:'none',stroke:'#2f7494','stroke-width':12},m);svg('path',{d:'M185,12C300,8 356,70 350,140S300,282 180,284S34,230 38,150S80,16 185,12Z',fill:'#29291e',stroke:'#7d6746','stroke-width':6},m);
 const line=(a,b)=>svg('path',{d:`M${T[a].slice(0,2)}L${T[b].slice(0,2)}`,class:'street'},m);for(const [a,b] of [['north','hall'],['south','shop'],['west','hall'],['east','hall'],['hall','shop'],['hall','smithy'],['hall','healing'],['hall','yard'],['shop','wall'],['healing','shop']])line(a,b);
 for(const k of ['north','south','east','west']){const [x,y]=T[k];svg('rect',{x:x-9,y:y-9,width:18,height:18,fill:'#7d6746',stroke:'#3b3020','stroke-width':1.5},m);svg('rect',{x:x-4,y:y-3,width:8,height:12,fill:'#1a160e'},m)}
 for(const [x,y,c] of [[140,58,'#5b4a38'],[142,250,'#5b4a38'],[262,246,'#4e4636'],[70,142,'#5b4a38'],[258,138,'#4e4636'],[134,164,'#4e4636'],[302,216,'#5b4a38'],[70,242,'#4e4636']])house(m,x,y,1.3,c,'#6f634d');
 const G={};for(const [k,s,c] of [['hall',2.5,'#8c5a34'],['smithy',2.2,'#7a4632'],['shop',2.2,'#3f7a5c'],['healing',2.3,'#a04a5a']]){G[k]=svg('g',{class:'pl'},m);house(G[k],T[k][0],T[k][1]-14,s,c)}
 G.yard=svg('g',{class:'pl'},m);svg('ellipse',{cx:T.yard[0],cy:T.yard[1]-8,rx:27,ry:12,fill:'#a48f5f'},G.yard);G.wall=svg('g',{class:'pl'},m);
 for(const k in G){svg('circle',{cx:T[k][0],cy:T[k][1]-12,r:24,class:'hit'},G[k]);svg('text',{x:T[k][0],y:T[k][1]+(k==='wall'?-14:k==='yard'?-24:k==='hall'?-46:-39),class:'name'},G[k],{hall:'Village hall',smithy:'Smithy',shop:'Shop',healing:'Healing house',yard:'Training yard',wall:'Wall'}[k]);tap(G[k],'t:'+k,T[k][2])}
 svg('rect',{id:'nightB',width:370,height:300,class:'night'},m);
 for(const [k,t,dx,dy,a] of [['north','To the mountain',14,-6,'start'],['south','To the farms',14,16,'start'],['west','To the witch',-22,24,'start'],['east','To the woods',22,-15,'end']])svg('text',{x:T[k][0]+dx,y:T[k][1]+dy,class:'gate',style:'text-anchor:'+a},m,t);
 V={people:svg('g',{},m)};
}
const tap=(g,id,label)=>{g.dataset.id=id;g.setAttribute('tabindex',0);g.setAttribute('role','button');g.setAttribute('aria-label',label);g.onclick=()=>pick(id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(id)}}};
function pick(id){picked=picked===id&&id.startsWith('p:')?null:id;shown='';step()}
// One dot for a person or a group. It is made once, and then it only moves.
function dot(id,color,text,layer,r=6){
 let g=dots.get(id);if(!g){g=svg('g',{class:'who'});svg('circle',{r:17,class:'hit'},g);svg('circle',{r,fill:color,class:'body'},g);svg('text',{y:layer===V.people?18:-10,class:'tag'},g,text);dots.set(id,g);tap(g,id,text)}
 if(g.parentNode!==layer){layer.append(g);g.querySelector('.tag').setAttribute('y',layer===V.people?18:-10)}return g;
}
const GROUP={search:['us','warrior'],patrol:['us','warrior'],chase:['us','warrior'],attack:['us','warrior'],team:['us','warrior'],help:['us','warrior'],hunt:['orc','orc'],raid:['orc','orc'],band:['orc','orc'],undead:['dead','undead'],deer:['game','deer'],boar:['game','boars'],goat:['game','mountain goats']},GC={us:'#5fd6a0',orc:'#f0593e',dead:'#b9a7f2',game:'#c9a26a'};
function groupsAt(t){const T=data.state.trail,b=T.find(x=>x[0]>=t)||T.at(-1),a=T[T.indexOf(b)-1]||b,k=b[0]===a[0]?1:Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));return b[1].filter(g=>g[2]>0).map(g=>{const o=a[1].find(x=>x[0]===g[0])||g;return {id:g[0],k:g[1],n:g[2],x:o[3]+(g[3]-o[3])*k,y:o[4]+(g[4]-o[4])*k}})}
function herdsAt(t){const T=data.state.trail,b=T.find(x=>x[0]>=t)||T.at(-1),a=T[T.indexOf(b)-1]||b,k=b[0]===a[0]?1:Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));return (b[2]||[]).map(g=>{const o=(a[2]||[]).find(x=>x[0]===g[0])||g;return {id:'h'+g[0],k:g[1],n:g[2],x:o[3]+(g[3]-o[3])*k,y:o[4]+(g[4]-o[4])*k}})}
function step(){
 if(!data||!built)return;const now=performance.now(),dt=Math.min(100,now-last);last=now;const L1=live();if(fast&&at!=null){at+=dt/1000*fast;if(at>=L1){at=null;fast=0;controls()}}
 const t=at??L1,w=data.state,seen=new Set(),used={},P={};
 for(const id in data.map.who){const p=P[id]=where(w.lives[id],t);if(!p||p.to==='Other towns'&&!p.walks)continue;const key='p:'+id,g=dot(key,COLOR[id],TAG[id],p.m==='v'?V.people:L.people,id==='dragon'?7.5:6);seen.add(key);
  let x=p.m==='v'?p.x:X(p.x),y=p.m==='v'?p.y:Y(p.y);if(!p.walks){const i=used[p.m+p.to]=(used[p.m+p.to]??-1)+1;x+=p.m==='v'?[0,-52,52,-28,30][i%5]:[0,-26,26][i%3];y+=p.m==='v'?[0,2,2,24,24][i%5]:[2,10,10][i%3]}
  g.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)})`);g.classList.toggle('walks',p.walks);g.classList.toggle('on',picked===key);g.classList.toggle('dim',!!picked?.startsWith('p:')&&picked!==key)}
 for(const p of [...herdsAt(t),...groupsAt(t)]){const [side,one]=GROUP[p.k]||['us','person'],key='g:'+p.id,cell=Math.round(p.x*4)+'/'+Math.round(p.y*4),i=used[cell]=(used[cell]??-1)+1,g=dot(key,GC[side],'',L.people,side==='game'?6.5:8);seen.add(key);g.querySelector('.tag').textContent=p.n;g.classList.add('group');if(side==='game')g.classList.add('game');g.classList.toggle('on',picked===key);g.setAttribute('transform',`translate(${(X(p.x)+[0,-24,24,-12,14][i%5]).toFixed(1)},${(Y(p.y)+[13,17,17,30,32][i%5]).toFixed(1)})`)}
 if(data.player&&at==null){const q=data.map.places.find(p=>p.name===data.player.place),inside=!q||q.name==='Briarwatch',k=Object.keys(data.map.town).find(k=>data.map.town[k][2]===data.player.place)||'hall',g=dot('you','#0b0f0c','You',inside?V.people:L.people);seen.add('you');g.classList.add('you');g.setAttribute('transform',inside?`translate(${data.map.town[k][0]-48},${data.map.town[k][1]-6})`:`translate(${X(q.x)-20},${Y(q.y)-8})`)}
 for(const [id,g] of dots)if(!seen.has(id)){g.remove();dots.delete(id)}
 const m=Math.floor(t*60);if(shown!==m+'/'+picked+quests){shown=m+'/'+picked+quests;$('mapTime').textContent=(at==null?'Live. ':'')+day(t)+', '+clock(t);const h=t%24;for(const id of ['nightA','nightB'])$(id).style.opacity=h<5||h>=21?.42:h<7||h>=19?.2:0;if(document.activeElement!==$('scrub')||fast)$('scrub').value=at==null?1000:Math.round((at-oldest())/(L1-oldest())*1000);list(P,t);detail(P,t)}
}
function list(P,t){
 const rows=Object.keys(data.map.who).map(id=>{const p=P[id],b=el('button',null,'person'+(picked==='p:'+id?' on':'')),i=el('i');i.style.background=COLOR[id];const d=el('span');d.append(el('strong',data.map.who[id]),el('span',p?walking(id,p)+'. '+p.what+'.':''));b.append(i,d);b.onclick=()=>pick('p:'+id);return b});$('who').replaceChildren(...rows);
 const M=(data.state.meets||[]).filter(m=>m.t<=t+.02).slice(-14).reverse();$('meets').replaceChildren(...(M.length?M.map(m=>{const li=el('li',null,'m-'+m.k);li.append(el('time',day(m.t)+', '+clock(m.t)),el('span',m.x));return li}):[el('li','Nobody has met anybody yet.')]));
}
function detail(P,t){
 const w=data.state,box=$('mapInfo');box.replaceChildren();if(!picked){box.hidden=true;return}box.hidden=false;
 const lines=(title,items)=>{if(!items.length)return;box.append(el('h3',title));const ul=el('ul');for(const [x,s,small] of items){const li=el('li',x,s?'s-'+s:'');if(small)li.append(el('small',small));ul.append(li)}box.append(ul)};
 if(picked.startsWith('p:')){const id=picked.slice(2),p=P[id];box.append(el('h2',data.map.who[id]),el('p',walking(id,p)+'. '+p.what+'.'));
  const trips=[];for(const s of w.lives[id].s)if(s[0]<=t&&(!trips.length||trips.at(-1)[1]!==s[3]||trips.at(-1)[2]!==s[4]))trips.push([s[0],s[3],s[4]]);lines('The last day',trips.slice(-9).reverse().map(([a,to,what])=>[clock(a)+' '+spotName(to)+'. '+what+'.','us']));return}
 if(picked.startsWith('g:h')){const h=herdsAt(t).find(p=>'g:'+p.id===picked);box.append(el('h2',h?h.n+' '+({deer:'deer',boar:h.n===1?'wild boar':'wild boars',goat:h.n===1?'mountain goat':'mountain goats'}[h.k]):'They are gone'),el('p',h?'They run away from everybody. Warriors hunt them for the dragon, and orcs hunt them too.':'Somebody has eaten them.'));return}
 if(picked.startsWith('g:')){const p=(w.out||[]).find(p=>'g:'+p.id===picked);if(p){const s=story(w,p);box.append(el('h2',s.name),el('p',s.text+' Right now near '+plain(s.at)+'.'));return}box.append(el('p','They are not on the road anymore.'));return}
 if(picked==='you'){const p=data.player;box.append(el('h2','The player'),el('p',`${p.place}. ${p.quest?'Quest: '+p.quest+'. ':''}Last move ${p.ago<90?'just now':p.ago<5400?Math.round(p.ago/60)+' minutes ago':Math.round(p.ago/3600)+' hours ago'}.`));return}
 const town=picked.startsWith('t:'),k=picked.slice(2),inside=Object.keys(P).filter(id=>P[id]&&!P[id].walks&&(town?P[id].to===k:P[id].to===picked)).map(id=>[data.map.who[id],'gold',P[id].what]);
 if(town){box.append(el('h2',data.map.town[k][2]));inside.length?lines('Here',inside):box.append(el('p','Nobody we know is here.'));return}
 const Q=data.map.quests.filter(q=>q.places.includes(picked)),near=(w.out||[]).filter(p=>nearest(p)[0]===picked&&size(w,p)>0);box.append(el('h2',picked));
 if(quests){box.append(el('p',Q.length?n1(Q.length,'quest','quests')+' can happen here.':'No quest ever comes here.'));lines('Open right now',Q.filter(q=>q.open).map(q=>[q.name,'gold']));lines('Not open right now',Q.filter(q=>!q.open).map(q=>[q.name,'']));return}
 const l=[...inside,...here(w,picked),...near.map(p=>{const s=story(w,p);return [s.name,s.side,s.text]})];l.length?lines('Here',l):box.append(el('p','Nobody is here.'));lines('Quests that are open here',Q.filter(q=>q.open).map(q=>[q.name,'gold']));
 const said=Object.entries(SAID).filter(([,p])=>p===picked).map(([k])=>k);lines('What happened here',[...w.events].reverse().filter(e=>said.some(k=>(e.x+' '+(e.s||'')).includes(k))).slice(0,4).map(e=>[e.x,'',day(e.t)]));
}
function controls(){$('goLive').setAttribute('aria-pressed',at==null);$('replay').textContent=fast?'Pause':at==null?'Watch the last day':'Play'}
$('goLive').onclick=()=>{at=null;fast=0;controls();shown=''};
$('replay').onclick=()=>{if(!data?.state.trail)return;if(fast)fast=0;else{if(at==null)at=oldest();fast=.3}controls();shown=''};
$('scrub').oninput=e=>{if(!data?.state.trail)return;fast=0;const v=+e.target.value;at=v>=1000?null:oldest()+(live()-oldest())*v/1000;controls();shown=''};
$('questBtn').onclick=()=>{quests=!quests;$('questBtn').setAttribute('aria-pressed',quests);$('map').classList.toggle('quests',quests);shown=''};
export function renderMap(d){
 if(!d.map?.town||!d.state.lives)return;d.got=Date.now();data=d;if(!built){land();village();built=true;const go=()=>{if(!document.hidden)step();requestAnimationFrame(go)};last=performance.now();requestAnimationFrame(go)}
 for(const g of L.places.children){const Q=d.map.quests.filter(q=>q.places.includes(g.dataset.id)),b=g.querySelector('.badge');b.lastChild.textContent=Q.length;b.classList.toggle('open',Q.some(q=>q.open));b.classList.toggle('few',Q.length<=1)}
 shown='';
}

// The land: the roads, the river and the streets of the village. People walk on these roads, and the map draws the same ones.
import {MAP} from './spots.js';
const at=n=>[MAP[n].x,MAP[n].y];
// Corners of the roads that are not places themselves.
const BEND={fork:[.42,.06],bend:[.09,.5],ford:[-.58,.52],lane:[.05,-.78],field:[-.5,-.62],west:[-1.18,-1.3],keep:[.03,1.5]};
export const NODES={...Object.fromEntries(Object.keys(MAP).map(n=>[n,at(n)])),...BEND,'Other towns':[0,-1.9]};
export const ROADS=[['Briarwatch','bend'],['bend','The mountain road'],['The mountain road','keep'],['keep','The mountain'],['keep','The wizard’s castle'],['Briarwatch','The farms'],['The farms','lane'],['lane','The south road'],['The south road','Other towns'],
 ['Briarwatch','The enchanted forest'],['Briarwatch','The river'],['The river','ford'],['ford','The mine'],['ford','The hills'],['Briarwatch','fork'],['fork','The woods'],['The farms','The old bridge'],['The farms','field'],['field','The old mine shaft'],['The old mine shaft','west'],['west','The old watchtower'],['The old bridge','The battlefield'],['The battlefield','The orc camp']];
// It comes down from the mountain, passes between the village and the enchanted forest, and leaves under the old bridge.
export const RIVER=[[-.2,2.35],[-.28,1.7],[-.22,1.25],[-.34,.75],[-.4,.3],[-.13,.1],[-.1,-.1],[.06,-.2],[.45,-.45],[.85,-.62],[1.2,-.55],[1.7,-.75]];
// The streets. This is drawn much bigger than the land, because everything here is only a few minutes away.
export const TOWN={hall:[185,128,'The village hall'],smithy:[288,92,'The smithy'],shop:[212,214,'The shop'],healing:[98,204,'The healing house'],yard:[180,52,'The training yard'],wall:[308,170,'The village wall'],north:[238,22,''],south:[160,276,''],east:[346,132,''],west:[24,140,'']};
const GATE={bend:'north','The farms':'south','The enchanted forest':'west','The river':'west',fork:'east'};
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// The shortest way along the roads.
export function route(from,to){
 const best={[from]:0},prev={},todo=new Set([from]);
 while(todo.size){const n=[...todo].sort((a,b)=>best[a]-best[b])[0];todo.delete(n);if(n===to)break;for(const r of ROADS){const m=r[0]===n?r[1]:r[1]===n?r[0]:null;if(!m)continue;const d=best[n]+len(NODES[n],NODES[m]);if(!(d>=best[m])){best[m]=d;prev[m]=n;todo.add(m);}}}
 const l=[to];while(l[0]!==from){if(!prev[l[0]])throw Error('There is no road from '+from+' to '+to);l.unshift(prev[l[0]]);}return l;
}
export const inTown=p=>!!TOWN[p];
const STREET=1/2400,town=(a,b)=>({m:'v',pts:[TOWN[a].slice(0,2),TOWN[b].slice(0,2)],h:Math.max(.03,len(TOWN[a],TOWN[b])*STREET)});
// Real roads are never straight.
const r2=n=>Math.round(n*100)/100;
export function bow(a,b){const back=a>b,[p,q]=(back?[b,a]:[a,b]).map(n=>NODES[n]),k=[...(back?b+a:a+b)].reduce((n,c)=>(n*31+c.charCodeAt(0))%97,7)/97-.5,d=(k<0?-1:1)*(.05+Math.abs(k)*.16),l=[0,.17,.33,.5,.67,.83,1].map(t=>{const s=Math.sin(t*Math.PI)*d;return [r2(p[0]+(q[0]-p[0])*t-(q[1]-p[1])*s),r2(p[1]+(q[1]-p[1])*t+(q[0]-p[0])*s)];});return back?l.reverse():l;}
const land=l=>{const pts=[NODES[l[0]]];for(let i=1;i<l.length;i++)pts.push(...bow(l[i-1],l[i]).slice(1));return {m:'l',pts,h:pts.slice(1).reduce((s,n,i)=>s+len(pts[i],n),0)};};
// Every part of a walk: through the streets to the gate, along the road, and through the streets again.
const known={};
export function way(a,b){return known[a+'>'+b]??=(()=>{
 if(inTown(a)&&inTown(b))return [town(a,b)];
 const l=route(inTown(a)?'Briarwatch':a,inTown(b)?'Briarwatch':b),i=l.indexOf('Briarwatch'),out=[];
 if(inTown(a)){out.push(town(a,GATE[l[1]]),land(l));return out;}
 if(inTown(b)){out.push(land(l),town(GATE[l.at(-2)],b));return out;}
 return [land(l)];})();}
export const fly=(a,b)=>[{m:'l',pts:[NODES[a],NODES[b]],h:len(NODES[a],NODES[b])/9}];

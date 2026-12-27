// The map for the two of us: every place, and which quests can happen there. It reads the real quests, so it can never be wrong about them.
import {MAP} from './places.js';
import {QUESTS,offered} from './quests.js';
import {ROADS,bow,RIVER,NODES,TOWN} from './land.js';
import {WHO} from './lives.js';
import {SIGNS,nameOf} from './hub.js';
const HOME=['The village wall','The village gate','The healing house','The smithy','The shop','The village hall'];
// These quests have no fixed script, so their places are written down here.
const LIVE={undead:['The battlefield','Briarwatch'],griffin:['The farms','The mountain road'],spiders:['The woods','The mine','The river','The hills']};
const NAMES={wizard:'Bring the wizard something for his potion',exes:'Bring back what they left behind'};
const spot=t=>HOME.includes(t)?'Briarwatch':MAP[t]?t:null;
const where=(id,q)=>{const s=new Set(LIVE[id]||[]);if(q.startAt)s.add(spot(q.startAt));for(const st of Object.values(q.stages||{}))for(const a of st)if(typeof a.at==='string')s.add(spot(a.at));s.delete(null);return [...s];};
const PLACES=Object.entries(MAP).map(([name,p])=>({name,x:p.x,y:p.y}));
export function atlas(w){
 const s={recent:[],met:[],mem:{},player:{mushrooms:0,items:{},level:9},wins:9};
 return {places:PLACES,roads:ROADS.map(([a,b])=>[bow(a,b),a,b]),river:RIVER,nodes:NODES,town:TOWN,who:Object.fromEntries(Object.entries(WHO).map(([k,v])=>[k,v[0]])),quests:Object.entries(QUESTS).filter(([id])=>offered(id)).map(([id,q])=>{let open=false;try{open=!!q.when(w,s);}catch{}return {id,name:SIGNS[id]?nameOf(w,id):NAMES[id]||q.title&&typeof q.title==='string'&&q.title||id,open,places:where(id,q)};})};
}

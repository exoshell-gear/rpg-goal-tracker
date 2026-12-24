// Where everyone is. A pure view of the shared world state.
import {PLACES} from './names.js';
const n=(s,k)=>Number(s[k]||0);
const coords={village:[2,2],farm:[1,3],woods:[1,1],mine:[3,1],road:[4,2],camp:[4,0],peak:[0,0],rift:[0,2]};
const control={village:'control',farm:'farmControl',mine:'mineControl',woods:'woodsControl'};
const links=[['village','farm'],['village','woods'],['village','mine'],['village','road'],['woods','peak'],['woods','rift'],['woods','farm'],['mine','camp'],['mine','road'],['camp','road'],['rift','farm']];
export function geography(input){
 const s={roadDamage:0,farmBlight:0,goblinFront:'camp',...input};if(!PLACES[s.goblinFront])s.goblinFront='camp';
 const front=s.goblinFront==='camp'?0:Math.max(0,Math.min(n(s,'goblinFighters'),s.goblinFrontCount??Math.ceil(n(s,'goblinFighters')/2)));
 s.goblinFrontCount=front;
 s.map={nodes:Object.keys(PLACES).map(id=>({id,name:id==='camp'?'Goblin camp':PLACES[id],x:coords[id][0],y:coords[id][1],control:control[id]?s[control[id]]:id==='camp'?'goblins':id==='peak'?'dragon':id==='road'&&s.relations==='war'?'contested':'shared'})),links,
  units:[{faction:'village guard',at:'village',count:n(s,'warriors')},{faction:'goblin fighters',at:'camp',count:n(s,'goblinFighters')-front},{faction:'goblin fighters',at:s.goblinFront,count:front},{faction:'monsters',at:'woods',count:n(s,'forestMonsters')},{faction:'raiders',at:'road',count:n(s,'roadRaiders')},{faction:'dragon',at:'peak',count:1}],
  roadBlocked:n(s,'roadDamage')>=4||n(s,'roadRaiders')>=6||s.relations==='war'||s.control==='goblins'};
 return s;
}

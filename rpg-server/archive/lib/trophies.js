// Things you can only win from a boss. They are never sold or lost, they do not make you stronger, and nobody is told what is missing.
import {dayOf} from './sim.js';
export function trophy(s,w,id,name,text){s.trophies??=[];if(s.trophies.some(t=>t.id===id))return false;const h=s.player.hp;s.trophies.push({id,name,text:`${text} It was day ${dayOf(w.tick)}, and you had ${h} health left.`});return true;}

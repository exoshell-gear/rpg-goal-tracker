// The dragon flies over the village about once a day. Nothing happens, and that is bad enough.
import {has} from './story.js';
const FED=['A shadow moves over the whole street, from one end to the other. Everybody looks at the ground until it is gone.','All of the dogs stop barking at the same time. Then the dragon flies over the village. She is bigger than you thought.','The dragon flies over the village. A mother puts her hand over the mouth of her child. Nobody speaks until the dragon is back on her mountain.','You hear wings. One beat, then nothing for a long time, and then the next one. Every door in the street closes.','Something white moves above the clouds. The guard on the wall does not breathe until it is gone. “She was not hungry today,” he says.'];
const HUNGRY=['The dragon flies over the village, very low. The wind from her wings throws a cart against a wall. She is looking for something.','The dragon flies one circle above the farms, and then another one. All of the cows lie down in the grass. “She is choosing,” says a farmer.','The dragon lands on the wall of the village, and the wall holds. She looks at the people in the street, one after the other. Then she flies away.'];
export function overhead(s,w){
 if(!has(s,2)||s.player.stage&&!s.flew||(s.turn||0)<12||w.weather==='fog'||w.tick-(s.sky??-99)<20||Math.random()>.7)return '';s.sky=w.tick;
 const l=w.dragon.full<40?HUNGRY:FED;s.skyN=(s.skyN??Math.floor(Math.random()*8))+1;return l[s.skyN%l.length];
}

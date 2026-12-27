// The village shows what is really wrong in the world. You see it, and you choose who to talk to.
import {quiet} from './story.js';
export const SIGNS={
 prints:['Somebody was at the wall last night.','Look at the footprints'],
 map:['An orc has dropped a map.','Look at the map'],
 drums:['There are drums in the woods.','Ask about the drums'],
 feather:['A very big feather is lying on a roof.','Look at the feather'],
 halforc:['Two warriors have found half an orc.','Ask about the half orc'],
 cliff:['There is a nest on the cliff.','Ask about the nest'],
 grave:['There is an empty grave.','Ask about the grave'],
 knock:['Somebody knocks at a door every night.','Ask about the knocking'],
 light:['There is a light on the battlefield.','Ask about the light'],
 lines:['It has become very quiet in the orc camp.','Ask about the quiet orcs'],
 alone:['A guard has come back alone.','Talk to the guard'],
 siege:['People are running home, because the orcs are getting ready to attack.','Ask about the attack'],
 carried:['Orcs have carried people away from the village.','Ask about the people the orcs took',/people/],
 witch:w=>w.witch.afraid&&w.witch.at==='home'?['There are almost no healing potions left in the shop.','Ask about the potions']:['The witch did not come home from the woods.','Ask about the witch',/The witch went/],
 boy:['The blacksmith is standing at his door, and he is looking down the road.','Ask what the blacksmith is waiting for'],
 dragon:['Nobody has fed the dragon, and she is looking at the village.','Ask about the dragon'],
 mourn:['An angry crowd is getting ready to walk up the mountain.','Ask about the angry crowd'],
 hungry:['The shelves in the shop are almost empty.','Ask about the food',/hunger/],
 mine:['The miners are standing in the street, and nobody is working in the mine.','Talk to the miners',/the mine/],
 digger:['One of the miners has not come home.','Ask about the missing miner',/a miner/],
 cattle:['Orcs have robbed the farms.','Ask about the robbed farms',/robbed the farms/],
 stormy:['The storm has broken a fence, and the cows are gone.','Ask about the lost cows',/storm/],
 griffin:['A griffin has taken a cow.','Ask about the griffins',/griffin/i],
 spiders:w=>w.spiders?.at==='The mine'?['Giant spiders are living in the mine, and nobody can work there.','Ask about the spiders in the mine',/spiders/]:['Giant spiders have come to the farms.','Ask about the spiders',/spiders/],
 undead:['The undead are walking home to the village.','Ask about the undead',/dead|undead/],
 missing:['A few warriors went up the mountain, and they did not come back.','Ask about the missing warriors'],
 wounded:['The healing house is full of wounded warriors.','Ask about the wounded warriors'],
 forge:['The fire of the blacksmith is out.','Talk to the blacksmith',/out of iron/],
 band:['New orcs are on the road to the camp in the woods.','Ask about the new orcs',/Drums/],
 escort:['New warriors are on their way here, but the road is not safe.','Ask about the new warriors',/messenger/],
 family:['A family is on its way to the village, but the road is not safe.','Ask about the family'],
 horde:['The orc camp in the woods has never been this big.','Ask about the orc camp',/reached the camp/],
 recruits:['There are only a few warriors left on the wall.','Ask about the warriors'],
 hope:['People walk past each other, and nobody says a word.','Ask what is wrong'],
 herbs:['The witch has almost no herbs left.','Talk to the witch'],
 iron:['The blacksmith’s boy is whispering with his wolf.','Talk to the blacksmith’s boy'],
 father:['The blacksmith’s boy is sitting behind the smithy, all alone.','Sit down with the blacksmith’s boy'],
 scared:['Somebody is standing behind the village hall, all alone.','See who is behind the village hall'],
 uncle:['The boy is standing alone on the wall.','Talk to the boy on the wall'],
 refuge:['A light is burning in the cellar of the shop.','See who is in the cellar'],
 patrol:['Nobody knows what the orcs in the woods are planning.','Ask about the orcs']
};
// What the quests are called in the village. You see what it is about before you say yes.
const NAMES={prints:'Footprints under the wall',map:'An orc dropped a map',drums:'The drums are getting closer',feather:'A feather as long as your arm',halforc:'Something ate half an orc',cliff:'There is a nest on the cliff',grave:'There is an empty grave',knock:'Somebody knocks at night',light:'There is a light on the battlefield',lines:'The orcs have stopped fighting each other',alone:'A guard came back alone',
 cattle:'Orcs robbed the farms',band:'New orcs are on the road',escort:'New warriors need a safe way here',patrol:'The orcs are planning something',wounded:'The healers need help',family:'A family is alone on the road',siege:'The orcs are coming tonight',
 griffin:'A griffin is taking the cows',dragon:'The dragon is hungry',missing:'They never came back from the mountain',forge:'The blacksmith has no iron',herbs:'The witch is out of herbs',witch:w=>w.witch.afraid&&w.witch.at==='home'?'The witch is afraid to go out':'The witch did not come home',hungry:'There is bread for one more day',refuge:'A light is burning under the shop',scared:'Somebody is hiding behind the village hall',
 undead:'The undead are walking home',mine:'Nobody dares to go into the mine',digger:'A miner did not come home',spiders:w=>w.spiders?.at==='The mine'?'Giant spiders live in the mine':'Giant spiders came to the farms',boy:'The blacksmith’s boy is gone',mourn:'They want to kill the dragon',recruits:'Almost nobody is left to guard the wall',hope:'Nobody laughs here anymore',
 carried:'Orcs took people from the village',horde:'The orc camp is bigger than ever'};
export const nameOf=(w,id)=>typeof NAMES[id]==='function'?NAMES[id](w):NAMES[id];
export const sign=(w,id)=>typeof SIGNS[id]==='function'?SIGNS[id](w):SIGNS[id];
// The person you are visiting tells you about their own problem.
export const THEIRS={smith:['forge','boy'],witch:['herbs'],healer:['wounded'],mara:['siege','carried','recruits','hope','horde'],shop:['hungry'],wolf:['iron','father'],wizard:['dragon','mourn']};
// What happened in the world since you last looked, in the words of the world itself. Your own work is not news to you.
export function news(s,w,ids){
 const since=s.newsAt??w.tick;s.newsAt=w.tick;if((s.turn||0)<8)return '';
 const known=ids.map(id=>sign(w,id)[2]).filter(Boolean);
 const l=w.events.filter(e=>e.t>since&&!quiet(s,e.x)&&!/stranger/i.test(e.x)&&!known.some(re=>re.test(e.x))&&!(/undead|stood up/.test(e.x)&&e.t<=(s.sawDead??-1))); // you were there yourself, so it is not news
 const e=[...l].reverse().find(e=>e.k==='bad')||[...l].reverse().find(e=>e.k==='good');return e?e.x:'';
}

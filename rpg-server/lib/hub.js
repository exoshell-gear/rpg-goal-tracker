// The village shows what is really wrong in the world. You see it, and you choose who to talk to.
export const SIGNS={
 siege:['People are running home, because the orcs are getting ready to attack.','Ask about the attack'],
 carried:['Orcs have carried people away from the village.','Ask about the people the orcs took',/people/],
 witch:w=>w.witch.afraid&&w.witch.at==='home'?['There are almost no healing potions left in the shop.','Ask about the potions']:['The witch did not come home from the woods.','Ask about the witch',/The witch went/],
 boy:['The blacksmith is standing at his door, and he is looking down the road.','Ask what the blacksmith is waiting for'],
 dragon:['Nobody has fed the dragon, and she is looking at the village.','Ask about the dragon'],
 mourn:['An angry crowd is getting ready to walk up the mountain.','Ask about the angry crowd'],
 hungry:['The shelves in the shop are almost empty.','Ask about the food',/hunger/],
 mine:['The miners are standing in the street, and nobody is working in the mine.','Talk to the miners',/the mine/],
 digger:['One of the miners has not come home.','Ask about the missing miner',/a miner/],
 cattle:['Orcs have robbed the farms.','Ask about the stolen cows',/robbed the farms/],
 stormy:['The storm has broken a fence, and the cows are gone.','Ask about the lost cows',/storm/],
 griffin:['A griffin has taken a cow.','Ask about the griffins',/griffin/i],
 spiders:w=>w.spiders?.at==='The mine'?['Giant spiders are living in the mine, and nobody can work there.','Ask about the spiders in the mine',/spiders/]:['Giant spiders have taken a cow.','Ask about the spiders',/spiders/],
 undead:['The dead are walking home to the village.','Ask about the undead',/dead|undead/],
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
 patrol:['Nobody knows what the orcs in the woods are planning.','Ask about the orcs']
};
export const sign=(w,id)=>typeof SIGNS[id]==='function'?SIGNS[id](w):SIGNS[id];
// The person you are visiting tells you about their own problem.
export const THEIRS={smith:['forge','boy'],witch:['herbs'],healer:['wounded'],mara:['siege','carried','recruits','hope','horde'],shop:['hungry'],wolf:['iron','father'],wizard:['dragon','mourn']};
// What happened in the world since you last looked, in the words of the world itself. Your own work is not news to you.
export function news(s,w,ids){
 const since=s.newsAt??w.tick;s.newsAt=w.tick;if((s.turn||0)<8)return '';
 const known=ids.map(id=>sign(w,id)[2]).filter(Boolean);
 const l=w.events.filter(e=>e.t>since&&!/stranger/i.test(e.x)&&!known.some(re=>re.test(e.x)));
 const e=[...l].reverse().find(e=>e.k==='bad')||[...l].reverse().find(e=>e.k==='good');return e?e.x:'';
}

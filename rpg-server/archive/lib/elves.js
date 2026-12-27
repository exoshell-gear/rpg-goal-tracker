// The high elves have worked out that the world is not real. They are calm and smart, they are right about everything, and nobody believes them.
// Mostly they talk about the world, sometimes about each other, and one time in five about the player.
export const about=(w,s)=>(s.elfTalks||0)%5===2;
const said=s=>{s.elfTalks=(s.elfTalks||0)+1;},line=(ok,text)=>[ok,text,said],yes=()=>true;
export const LINES=[
 line(about,'Two high elves are sitting under a tree and looking at you. “What if this one is just an NPC?” one of them whispers. “What is an NPC?” asks the other one. “Somebody who is not real. He walks around, and he always says the same three things.” They both look at you for a long time.'),
 line((w,s)=>about(w,s)&&(s.turn||0)>40,'They are writing something down, and they look at you while they do it. “He never says anything first,” one of them reads out. “He never sits down unless somebody tells him to. I am not saying that he is not real. I am saying that we should check.”'),
 line((w,s)=>about(w,s)&&(s.turn||0)>80,'“You have died before, and you always wake up in the healing house,” one of them says to you. “Other people die once. Have you never asked anybody why?”'),
 line(w=>w.elves.mushrooms<=0,'They have no glowing mushrooms left, and they are very quiet. “Without them, everything looks real to me, just like it does to you,” one of them says. “I do not know how you live like that.”'),
 line(w=>w.tick%24<6||w.tick%24>20,'They are looking at the stars. “I have drawn them every night for ten years,” one of them says, and he shows you his book. “They never move. Somebody painted a sky for us, and he thought that nobody would check.”'),
 line(yes,'“What if we are inside a game?” one of them asks you. “What if this whole world is not real, and somebody out there is playing it right now?” He says it very calmly, as if he were talking about the weather.'),
 line(w=>w.dragon.full<60,'“The dragon gets hungry. We feed her. She gets hungry again,” one of them says. “Who would build a world like that? Somebody who needs it to keep going.”'),
 line(yes,'“Ask the oldest man in the village who built the first house,” one of them says. “He does not know. Nobody does. The village was just there one morning, and everybody had a name and a job.”'),
 line(yes,'“If this world is a game, then somebody can turn it off,” one of them says. You ask him if he is afraid of that. “No,” he says. “But we try to stay interesting.”'),
 line(yes,'You ask them why they eat the mushrooms all day. “People think that the mushrooms make us see things,” one of them says. “They do not. They make us stop pretending.”'),
 line(yes,'Two of them do not agree about something. “If nothing is real, why does it hurt when I fall?” asks one of them. “Because it was made well,” says the other one. The first one thinks about that, and then he nods.'),
 line(yes,'“Everybody here has one job and one problem,” one of them says. “The blacksmith needs iron. The witch needs herbs. Real people have more problems than that.”'),
 line(yes,'“They asked me what is behind the mountain,” one of them tells you. “I said that there is nothing. Nobody has made that part yet. They laughed at me, but not one of them has ever gone there to look.”'),
 line(yes,'“If somebody made this world, then somebody also made our sad days,” one of them says. Nobody speaks for a while. “I would like to ask him about the old blacksmith,” says another one.')
];
// What you see of them when you were not looking for them.
export const PASSING=[
 'Two high elves are sitting on the village wall. “Did you feel that?” one of them asks you. “Half of the day is gone, and nobody can say what they did. Ask them.” You try to remember it yourself, and you cannot.',
 '“What if none of this is real?” a high elf asks the shopkeeper. “Do you want to buy something?” asks the shopkeeper. The elf looks at you. “You see?” he says. “He always says that.”',
 'A high elf is standing in front of the notice board. “There is always a problem,” he says to you. “Never none, and never too many. A real world would not count so well.”',
 'A high elf is telling a farmer that the whole world is a game that somebody else is playing. The farmer nods and goes on working. “They eat mushrooms all day,” he tells you later.'];

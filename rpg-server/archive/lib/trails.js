// Small quests that lead to the big thing of each level. They come one after the other, and each of them only once.
import {log,mood} from './sim.js';
import {stage} from './story.js';
const P=(id,label,how,tier,at,go,win,lose,next,o={})=>({id,label,how,tier,at,go,win,lose,...(next===undefined?{}:{next}),...o});
const PATH={1:['prints','map','drums'],2:['feather','halforc','cliff'],3:['grave','knock','light'],4:['lines','alone']};
const WHERE=Object.fromEntries(Object.entries(PATH).flatMap(([n,l])=>l.map((id,i)=>[id,[Number(n),i]])));
const did=(s,id)=>!!s?.trail?.[id];
const open_=(w,s,id)=>{if(!s?.player?.stage)return false;const [n,i]=WHERE[id];return stage(s)===n&&!did(s,id)&&(i===0?(s.wins||0)>=(n===1?1:0):did(s,PATH[n][i-1])&&w.tick-s.trail[PATH[n][i-1]]>=5);};
// When you have done all of them, the big thing really comes.
export const big=(s,n)=>!!s?.player?.stage&&stage(s)===n&&!s.big?.[n]&&PATH[n].every(id=>did(s,id));
export const bigDone=(s,n)=>{if(s?.player?.stage)(s.big??={})[n]=true;};
const Q=(id,o)=>({who:null,noChase:true,weight:()=>7.8,when:(w,s)=>open_(w,s,id),still:()=>true,...o,done:(w,s,c)=>{(s.trail??={})[id]=w.tick;mood(w,2);o.done?.(w,s,c);}});
export const TRAILS={
 // ---- 1. The orcs are getting ready.
 prints:Q('prints',{title:'Footprints under the wall',goal:'Find out who was at the wall',gold:15,xp:60,before:'somebody was here',after:'he was counting',
  open:()=>['A guard waves you over to the wall. “I was here all night, and I did not see anybody,” he says. He points at the ground. There are footprints in the mud, and they are twice as long as yours. “So who was this?”'],
  stages:[[
   P('follow','Follow the footprints','wits',0,'The woods','The footprints go straight into the woods. Whoever it was, he did not care if somebody finds them.','They end behind a big tree. From here, you can see the whole wall and every guard on it. An orc has sat here for a long time, and he has eaten three chickens.','You look at the ground for so long that you walk into a branch. It hits you right in the face.',1),
   P('wait','Wait for him below the wall','wits',1,'The village wall','When it is dark, you sit down below the wall, and you do not move.','An orc comes out of the woods. He counts the guards with his fingers. When he has no more fingers, he starts again. You follow him back to his hiding place.','You fall asleep. When you wake up, there is a new footprint, right next to your head.',1,{harm:0})
  ],[
   P('fight','Attack him at his hiding place','might',0,'The woods','You hide behind the tree where he always sits. After an hour, he comes back with another chicken.','He has a stick in his belt with a lot of lines cut into it. One line for every guard on the wall.','He sees your foot behind the tree, and he hits you.'),
   P('shout','Shout at him like an orc','presence',1,'The woods','“Did you count them?” you shout from behind the tree, as deep as you can.','“Not many!” he shouts back. “The boss will be happy!” Then he hears what he has just said. He sees you, and he runs.','“You do not sound like an orc,” he says. He throws the chicken at you, and then a stone. The stone hits you.')
  ]],
  done:w=>log(w,'info','A stranger found the place where an orc was watching the village.'),
  end:'You tell the guard about it. He is quiet for a moment. “He counted us,” he says. “You only count people when you are planning something.”',over:'The footprints are gone.'}),
 map:Q('map',{title:'An orc dropped a map',goal:'Find out what the map is for',gold:20,xp:70,before:'a red circle',after:'three roads, one night',
  open:()=>['A hunter runs into the village, and he is holding a piece of leather. “An orc dropped this when he saw me,” he says. “I think it is a map. I do not like the red circle.” The red circle is around this village.'],
  stages:[[
   P('path','Follow one of the lines on the map','wits',0,'The woods','There are three red lines on the map, and all of them start in the woods. You take the first one.','The line is a real path. The bushes are cut, and the stones are out of the way. It is wide enough for a lot of feet.','You hold the map the wrong way around. You only notice it when you are standing in a swamp.',1,{harm:0}),
   P('owner','Find the orc who lost it','might',1,'The woods','He is looking for his map. You can hear him swear from far away.','You sit on him until he talks. “All three roads,” he says. “All on the same night.” You let him go, and you find the first road right behind him.','He finds you first. “My map!” he shouts, and he hits you with both hands.',1)
  ],[
   P('trees','Close the path with trees','might',0,'The woods','You take an axe, and you start with the biggest tree.','Three trees are lying across the path now. It will not stop them, but it will make them late.','The first tree falls, but not where you wanted it to. A branch hits your shoulder.'),
   P('draw','Draw a new map and leave it there','wits',1,'The woods','You draw the same map again, with one small change. On yours, the red circle is around the swamp.','You leave it on the path. A few minutes later, an orc picks it up, looks around, and puts it under his shirt.','You are still drawing when an orc looks over your shoulder. He hits you.')
  ]],
  done:w=>{w.wall=Math.min(100,(w.wall||0)+10);log(w,'info','A stranger found out that the orcs have made three roads to the village.');},
  end:'The hunter looks at the three red lines for a long time. “They have never used more than one road,” he says. “Somebody is telling them what to do.”',over:'The map is gone.'}),
 drums:Q('drums',{title:'The drums are getting closer',goal:'Find out what the drums mean',gold:25,xp:80,before:'closer every night',after:'they have stopped',
  open:()=>['The cups on the table are moving. People are standing in the street, and nobody talks. Then you hear it too. There are drums in the woods. “Every night they are a little closer,” says an old man.'],
  stages:[[
   P('count','Go out and count the drums','wits',0,'The woods','When it is dark, you walk toward the sound until you can feel it in your teeth.','There are five drums, and each of them is as big as a cart. Around them, orcs are sharpening everything that they have.','The drums stop. That is worse. A spear flies out of the dark and cuts your arm.',1),
   P('tree','Climb a tree and look for their fires','might',0,'The woods','When it is dark, you find the highest tree, and you climb until the branches are thin.','You see their fires. They are in a line, and the line points at the village. Between the fires, you count five drums as big as carts.','A branch breaks, and you fall on your back.',1)
  ],[
   P('cut','Cut the drums open while they sleep','wits',1,'The woods','Most of the orcs are sleeping next to their drums. You take out your knife.','You cut four of them. In the fifth one, an orc is sleeping, so you let that one be.','A cut drum makes a very loud sound. The orcs wake up, and one of them hits you before you are gone.'),
   P('fight','Attack the orcs at the biggest drum','might',1,'The woods','Two orcs are sitting on the biggest drum and eating a ham.','You kick the drum down the hill. It rolls for a long time, and it makes a sound on every stone.','They see you, and one of them hits you with the ham. It has a big bone in it.'),
   P('answer','Drum back','presence',2,'The woods','You find an empty barrel and two sticks. You play what they play, but louder.','The drums stop. When they start again, they are farther away. They think that you have an army.','They answer with arrows. One of them hits the barrel, and one of them hits you.')
  ]],
  done:(w)=>log(w,'info','A stranger went out to the drums in the woods. After that, they stopped.'),
  end:'It is quiet now, but nobody goes to bed. “They have stopped,” says the old man. “That means that they are ready.”',over:'The drums have stopped.'}),
 // ---- 2. Something with wings.
 feather:Q('feather',{title:'A feather as long as your arm',goal:'Find out what has lost this feather',gold:20,xp:80,before:'a very big chicken',after:'it comes from the cliffs',
  open:()=>['Children are standing in front of a house and pointing at the roof. A feather is lying up there, and it is as long as your arm. “I want to know what kind of chicken that was,” says the man who lives there.'],
  stages:[[
   P('roof','Climb up and look at the roof','might',0,'Briarwatch','You climb onto the roof. The children count how many times you slip.','There are four deep cuts in the wood, and you can put your whole hand into them. Something has landed here, and it was heavy. Then it flew away toward the hills.','You slip once too often, and you fall on your back in front of the children. They clap.',1),
   P('old','Show the feather to an old hunter','presence',0,'Briarwatch','You put the feather on the table in front of him.','He pushes his chair back. “I saw one when I was a child,” he says. “It took our donkey. It came from the hills.”','“That is a goose,” says the hunter. He does not look at it, and he does not look at you either.',1,{harm:0})
  ],[
   P('hills','Look for more feathers in the hills','wits',0,'The hills','You walk with your head down, from one bush to the next.','You find another feather, and then another one. The last one is lying at the bottom of a cliff. High above you something moves, and small stones fall down.','You look at the ground, so you do not see the edge. You slide down on your back over sharp stones.'),
   P('ham','Put a ham on the roof and wait','wits',1,'Briarwatch','You put a ham on the roof and hide under a cart.','A shadow falls on the street. Then the ham is gone, and so is a part of the roof. You see where it flies. It flies to the cliffs in the hills.','A cat takes the ham. When you try to get it back, she scratches your hand.')
  ]],
  end:'The man hangs the feather over his door. He does not sleep under that roof anymore.',over:'The wind has taken the feather.'}),
 halforc:Q('halforc',{title:'Something ate half an orc',goal:'Find out what killed the orc',gold:25,xp:90,before:'half an orc',after:'it has wings',
  open:()=>['Two warriors come back from the hills, and their faces are white. “We found an orc,” says one of them. “Half of him.” The other one sits down. “Orcs do not do that,” he says. “And we do not do that either.”'],
  stages:[[
   P('look','Look at the orc','wits',0,'The hills','They have put a coat over him. You lift it up.','No sword did this. There are no footprints around him, not even his own. Something has dropped him from very high. Behind a rock, two other orcs are hiding, and they are staring at the sky.','You look at him for a bit too long. Then you have to sit behind a rock for a while.',1,{harm:0}),
   P('track','Follow the other orcs','wits',1,'The hills','He was not alone. The tracks of his friends go down the hill, and they were running.','You find two of them behind a rock. They are holding hands and staring at the sky.','You find them, and they are so afraid that they hit everything that moves. You moved.',1)
  ],[
   P('ask','Ask the orcs what they saw','presence',1,'The hills','You put your weapon on the ground and point at the sky.','“Wings,” says one of them. “It took him while he was talking,” says the other one. “He never finished his story.” They ask you if they can stay behind the rock.','“Shh!” says one of them, and he hits you so that you are quiet.'),
   P('fight','Fight the orcs','might',1,'The hills','They are afraid of the sky. You give them something else to be afraid of.','Even now, one of them is still looking up.','They hit you, and they look at the sky while they do it.'),
   P('stay','Stay until it comes back','wits',1,'The hills','You lie down between two rocks and wait.','You hear wings. Then you see claws, and a beak that could break a door. It takes what is left of the orc, and it flies to the cliffs.','You hear wings, but it has seen you first. A claw cuts through your coat and into your shoulder.')
  ]],
  end:'“Wings,” says the warrior. He looks at the sky, and then he goes inside. From now on, everybody in the village walks close to the walls.',over:'Somebody has taken the other half.'}),
 cliff:Q('cliff',{title:'There is a nest on the cliff',goal:'Climb up to the nest while it is empty',gold:25,xp:100,before:'nobody knows what it is',after:'a griffin',
  open:()=>['An old hunter draws a cross on the table with his finger. “It sleeps there, on the cliff,” he says. “In the morning it flies away. If somebody climbed up then, we would know what it is.” He looks at his wooden leg. “I would do it myself,” he says.'],
  stages:[[
   P('climb','Climb straight up','might',1,'The hills','You wait until something big flies away. Then you put your hands on the cold rock.','You pull yourself over the edge. You are lying in a nest that is as big as a house.','A stone breaks off under your foot. You slide half of the way down again.',1),
   P('goat','Take the goat path','wits',0,'The hills','There is a goat path, and it is as wide as one foot. The goats watch you.','You do not look down, not even once. Then you are standing in a nest that is as big as a house.','The path is only for goats. One of them tells you so with its horns.',1)
  ],[
   P('nest','Look through the nest','wits',0,'The hills','You start to look through the nest.','You climb down much faster than you came up.','',undefined,{sure:true}),
   P('one','Take one feather and leave','wits',0,'The hills','You take one feather, and you do not touch anything else.','You climb down again, and you do not look back.','',undefined,{sure:true})
  ]],
  done:(w)=>{const g=w.griffins??={n:4,cow:-999};g.n=Math.max(4,g.n);g.cow=w.tick;log(w,'info','A stranger climbed up to a nest on the cliffs. It is the nest of a griffin.');},
  end:'You tell the hunter what you saw up there. “A griffin,” he says, and he looks at his wooden leg. “They do not leave when they have found food. And this one has found our farms.”',over:'It is back in its nest.'}),
 // ---- 3. The dead do not stay where they are.
 grave:Q('grave',{title:'There is an empty grave',goal:'Find the man who should be in the grave',gold:25,xp:100,before:'an open grave',after:'closed again',
  open:()=>['A woman with flowers in her hand stops you. “I wanted to visit my husband,” she says. “His grave is open. Nobody dug him out. The dirt is on the outside.” She holds the flowers very tightly. “Please find him.”'],
  stages:[[
   P('look','Look at the grave','wits',0,'Briarwatch','You kneel down in the wet grass and look into the hole.','There are scratches on the inside of the wood. Next to the grave there are footprints, and they go to the old battlefield.','You lean over too far, and you fall into the hole. It takes you a very long time to get out.',1),
   P('ask','Ask who was awake last night','presence',0,'Briarwatch','You knock on every door in the street.','“He walked past my window,” says an old man. “I said good evening. He did not. He was on his way to the battlefield.”','“Nobody was awake,” people say, and they say it much too fast.',1,{harm:0})
  ],[
   P('flowers','Tell him about the flowers','presence',1,'The battlefield','One of the undead is standing between the old swords. It is her husband. You tell him that she came with flowers.','He turns his head and listens. Then he lies down in the grass, and this time he does not get up again.','He does not understand you. He puts his cold hands around your neck, and it hurts.'),
   P('fight','Fight him','might',1,'The battlefield','One of the undead is standing between the old swords, and he is holding one of them. It is her husband.','You carry him home. He is much lighter than a man should be.','He is faster than a dead man should be, and he hits you.')
  ]],
  done:w=>log(w,'good','A stranger brought a dead man back to his grave.'),
  end:'The woman puts the flowers on the grave. Then she puts a very big stone on top of it. “Only to be safe,” she says.',over:'The grave is closed again.'}),
 knock:Q('knock',{title:'Somebody knocks at night',goal:'Find out who knocks at the door',gold:25,xp:105,before:'three knocks',after:'he came home',
  open:()=>['It is late when a man grabs your arm. “Somebody knocks at my door every night,” he says. “He always knocks three times. My father did that.” He lets go of your arm. “My father died in the war,” he says. “Please stay with me tonight.”'],
  stages:[[
   P('door','Open the door when he knocks','might',1,'Briarwatch','When it is dark, somebody knocks three times. You open the door before you can think about it.','An old warrior is standing there, and there is dirt in his beard. He is one of the undead. He looks past you, at the chair next to the fire.','You open the door, and he falls on you. He is very cold and very heavy.',1),
   P('window','Watch the street from the window','wits',0,'Briarwatch','When it is dark, you put out the lamp and sit down behind the window.','Somebody comes down the street. He stops at every house and looks at the door. Here, he knocks. It is an old warrior, and he is one of the undead.','You watch the street, so you do not hear the back door. A cold hand scratches your neck.',1)
  ],[
   P('chair','Let him sit down in his chair','presence',1,'Briarwatch','You step to the side, and you hold the door open for him.','He sits down and holds his hands to the fire. His son puts a cup in front of him. When it gets light, he is only a dead man in a chair, and he looks happy.','He sits down. Then he sees you in his house, and he does not know who you are. He throws the table at you.'),
   P('lamp','Lead him away with a lamp','wits',0,'The battlefield','You walk in front of him with a lamp. He follows the light, very slowly.','You put the lamp down on the old battlefield, where he died. He sits down next to it.','The wind blows out the lamp. In the dark somebody takes your arm, and he does not let go. It hurts.'),
   P('fight','Fight him in the street','might',1,'Briarwatch','You push him back into the street, and his son closes the door.','It is quiet again. After a while, his son opens the door. “Was it him?” he asks. You nod.','He is an old warrior, and he has not forgotten how to fight. He hits you.')
  ]],
  done:w=>log(w,'good','A stranger spent a night in a house where a dead man was knocking.'),
  end:'The man sits in front of his house for a long time. “He remembered the way,” he says. “What if all of them remember the way?”',over:'Nobody knocks anymore.'}),
 light:Q('light',{title:'There is a light on the battlefield',goal:'Find out what the light is',gold:30,xp:115,before:'a small light',after:'the ground is moving',
  open:()=>['It is late, and all of the guards are looking in the same direction. On the old battlefield there is a small light. It moves, it stops, and it moves again. “It stops where the dead are,” says one of them. “Nobody should be out there.”'],
  stages:[[
   P('dark','Follow the light in the dark','wits',1,'The battlefield','When it is dark, you walk toward the light, and you do not take a lamp with you.','When you are close, the light goes out. A lamp is standing in the grass, and it is still warm. Nobody is here. Then the ground next to it moves.','You only look at the light. So you fall over a sword, and it cuts your leg.',1),
   P('spots','Look at the places where it stopped','wits',0,'The battlefield','When it is dark, you walk around the light, and you look at the ground behind it.','There is a small candle at every place. You count forty of them. Then the ground under the first one moves.','You step into a hole that was not there yesterday, and you hurt your foot.',1)
  ],[
   P('out','Put out all of the candles','might',0,'The battlefield','You run from one candle to the next, and you step on them.','The ground stops moving, almost everywhere.','A hand comes out of the ground and holds your foot. You fall on your face.'),
   P('fight','Fight whoever comes out','might',1,'The battlefield','Two of them are already standing. They are undead, and they are looking at the village.','They lie down again. But this was only one corner of the field.','They are slow, but there are two of them. One of them hits you from behind.'),
   P('warn','Run back and warn the guards','wits',0,'The village gate','You turn around and run.','You are faster than the dead. The guards pull you inside and close the gate.','It is dark, and the field is full of holes. You fall into one of them.')
  ]],
  done:(w)=>{w.undead=Math.max(w.undead||0,9);log(w,'bad','A stranger saw candles on the old battlefield. The ground under them was moving.');},
  end:'From the wall, you can see that the small lights are back, and there are more of them now. “How many people are lying out there?” you ask. The guard does not want to say it.',over:'The light is gone.'}),
 // ---- 4. Somebody is leading the orcs.
 lines:Q('lines',{title:'The orcs have stopped fighting each other',goal:'Find out who gives orders to the orcs',gold:30,xp:120,before:'very quiet orcs',after:'an army',
  open:()=>['A scout comes back from the orc camp. “They do not fight anymore,” he says. “Nobody shouts, and nobody steals. They are standing in lines.” He drinks a whole cup of water. “Somebody in there scares them. I want to know who.”'],
  stages:[[
   P('watch','Watch them from a tree','wits',1,'The woods','You find a tree from which you can see the whole camp.','An orc drops a bowl. Everybody stops. A very big orc walks through the lines, picks up the bowl, and gives it back to him. The orc is so afraid that he drops it again.','A guard looks up. Since when do orcs have guards? His spear hits your leg.',1),
   P('catch','Catch one of the orcs','might',1,'The woods','You wait next to the path until one of them walks alone.','“We are not allowed to talk to you,” he says. “We are not allowed to do anything anymore.” It sounds as if he wants you to do something about it.','They never walk alone anymore. The second one hits you from behind.',1)
  ],[
   P('stone','Make them fight each other again','presence',1,'The woods','You throw a stone at the first orc in the line, and you hide.','He turns around and hits the orc behind him. A minute later, all of them are fighting. Then somebody shouts one word, and it stops.','Nobody moves. Then all of them turn their heads and look at your bush. The next stone hits you.'),
   P('fight','Attack the guards','might',2,'The woods','Three of them are standing at the path, and they are even standing straight.','They fought like soldiers. That is new.','They do not run at you one after the other, like they used to. All of them hit you at the same time.')
  ]],
  done:w=>log(w,'bad','A stranger watched the orc camp. Somebody is giving orders there.'),
  end:'“One of them says something, and all of them do it?” asks the scout. He sits down. “Then it is not a camp anymore,” he says. “Then it is an army.”',over:'The orcs are fighting each other again.'}),
 alone:Q('alone',{title:'A guard came back alone',goal:'Find out what happened to the others',gold:35,xp:130,before:'he does not talk',after:'they want Mara',
  start:(w,s)=>{if(!s.aloneLost){s.aloneLost=true;w.warriors=Math.max(8,w.warriors-4);}},
  open:()=>['A warrior is sitting in front of the healing house with a blanket around him. Five of them went out, and only he came back. He says the same thing again and again. “They did not want us. They asked where she is.”'],
  stages:[[
   P('sit','Sit with him until he talks','presence',1,'Briarwatch','You sit down next to him, and you do not ask anything.','It takes a very long time. “They had a map,” he says. “Her road was on it. The road that Mara takes every month.”','“They asked where she is,” he says. He does not say anything else today.',1,{harm:0}),
   P('place','Find the place where it happened','wits',0,'The south road','You walk down the south road until you find the first helmet.','Four helmets are lying next to the road, in one line. Somebody has cut marks into a tree, one for every day. One of the days has a circle around it. It is the day when Mara takes this road.','You find the place, and somebody is still there. A stone hits you on the head.',1)
  ],[
   P('trap','Look for their trap on the south road','wits',1,'The south road','You walk very slowly, and you try every step with a stick.','There are ropes in the trees, and there is a deep hole under the leaves. You cut the ropes and fill the hole. Now they have to think of something else.','You find the hole. You find it with both feet.'),
   P('fight','Attack the orcs who watch the road','might',2,'The south road','Three orcs are lying in the grass next to the road. They are waiting for somebody.','One of them has a drawing of a woman in his pocket. It is a bad drawing, but you know who it is.','They have waited a long time for somebody to hit, and now they hit you.'),
   P('tell','Tell Mara about it','presence',0,'Briarwatch','You find Mara in front of her map, and you tell her everything.','“They want me?” she asks. She laughs, but she holds on to the table. “I still have to go,” she says. “Nobody else can ask for help for us.”','“Not now,” says Mara. She does not look at you, and her hands are shaking.',undefined,{harm:0})
  ]],
  done:w=>log(w,'bad','Orcs were waiting for Mara on the south road. A stranger found out about it.'),
  end:'The guard has fallen asleep. Mara puts another blanket on him. She looks at the south road for a while, and then she goes back to her map.',over:'The guard does not remember anything anymore.'})
};
export const TRAIL_FIGHTS={'prints/1/fight':{kind:'orc',n:1},'drums/1/fight':{kind:'orc',n:2},'halforc/1/fight':{kind:'orc',n:2},'grave/1/fight':{kind:'undead',n:1,name:'her husband',sub:null},'knock/1/fight':{kind:'undead',n:1,name:'the old warrior',sub:null},'light/1/fight':{kind:'undead',n:2},'lines/1/fight':{kind:'orc',n:3},'alone/1/fight':{kind:'orc',n:3}};

// Every place on the map. This file needs nothing else, so everything can use it.
const P=(x,y,how,see)=>({x,y,how,see});
export const MAP={
 'Briarwatch':P(0,0,'the road back to the village','you walk through the gate of Briarwatch'),
 'The enchanted forest':P(-.2,0,'the small bridge that leads to the enchanted forest','the trees move aside and let you in'),
 'The farms':P(0,-.35,'the path down to the farms','you can smell the cows'),
 'The river':P(-.4,.3,'the path down to the river','you can hear the water'),
 'The old bridge':P(.45,-.45,'the path to the old bridge','the old bridge is right in front of you'),
 'The woods':P(.7,.5,'the path into the woods','there are trees on every side of you'),
 'The battlefield':P(.95,-.85,'the road over the old bridge, toward the orc camp','you can see the old battlefield, with broken swords in the grass'),
 'The mine':P(-.8,.7,'the road up to the mine','you can see the dark entrance of the mine'),
 'The hills':P(-.5,1,'the narrow path into the hills','you are standing high up, and you can see the whole land'),
 'The mountain road':P(0,1.1,'the north road, toward the mountain','the road gets steep, and there are rocks on both sides'),
 'The wizard’s castle':P(-.32,1.75,'the narrow road to the castle of the wizard','you can see the tower of the castle, and a purple light is burning in it'),
 'The mountain':P(0,2.8,'the north road, all the way up the mountain','you are so high up that Briarwatch looks like a toy'),
 'The south road':P(0,-1.2,'the south road, which goes to the other towns','there is nothing around you but the road and the wind'),
 'The orc camp':P(1.4,-1.4,'a hidden path to the orc camp','you can smell smoke, and you can hear orcs'),
 'The old watchtower':P(-1.2,-1.6,'the old path to the watchtower','you can see the old tower'),
 'The old mine shaft':P(-1,-1,'the path across the empty fields','you see a hole in the ground')
};

// The words on the screen have to agree with the clock and with the weather on the same screen.
import {partOf} from './places.js';
const NIGHT=w=>partOf(w)==='Night',DAY=w=>['Morning','Afternoon'].includes(partOf(w));
const RULES=[
 [w=>w.weather!=='clear'&&!DAY(w),/They are looking at the stars\./,'They are looking up, but there are no stars tonight.'],
 [w=>w.tick%24>=20||w.tick%24<5||w.weather!=='clear',/ out on the south road, and you can see very far\./,' out on the south road.'],
 [DAY,/There is a line of torches on the hills\. A scout counts them twice\./,'There is a cloud of dust on the south road. A scout has counted the orcs twice.'],
 [DAY,/From the wall you can see torches in the woods, a long line of them\./,'From the wall you can see orcs between the trees, a long line of them.'],
 [DAY,/There is a boy on the wall tonight/,'There is a boy on the wall today'],
 [DAY,/look at the dark woods/,'look at the woods'],
 [DAY,/ It is almost dark now\./,' It will be dark soon.'],
 [DAY,/But it is dark now, and neither of you can see the path\./,'But the fog is so thick now that neither of you can see the path.'],
 [DAY,/They are looking at the stars\. “They only make the ones that you can see from here,”/,'They are looking at the clouds. “They only make the ones that you can see from here,”'],
 [DAY,/running out of the dark/,'running out of the woods'],
 [w=>partOf(w)==='Morning',/Before dark, you reach the village\./,'A few hours later, you reach the village.'],
 [NIGHT,/Before dark, you reach the village\./,'Late at night, you reach the village.'],
 [NIGHT,/They are looking at clouds\./,'They are looking at the stars.'],
 [NIGHT,/laughing at a cloud/,'laughing at the moon'],
 [NIGHT,/The clouds go by\./,'The stars are very bright.'],
 [NIGHT,/with the miners at lunch/,'with the miners at their fire'],
 [NIGHT,/before sunset/,'in the middle of the night'],
 [NIGHT,/By the time you are back, the sun is going down\./,'By the time you are back, it is the middle of the night.'],
 [NIGHT,/asleep in the sun in front of the door\. Children are using it as a pillow\./,'asleep next to the fire inside. The boy is using it as a pillow.'],
 [NIGHT,/The hammer of the blacksmith rings through the village/,'The village is quiet'],
 [NIGHT,/Three people are already waiting behind you\./,'A guard is already waiting behind you with the next question.'],
 [w=>partOf(w)!=='Evening',/You walk home in the evening sun\./,'You walk home together.'],
 [w=>NIGHT(w)&&true,/The shopkeeper is sweeping in front of his door, and he nods when he sees you\./,'The shopkeeper checks his lock for the third time, and he nods when he sees you.']
];
export const fit=(w,text)=>{for(const [ok,re,to] of RULES)if(re.test(text)&&ok(w))text=text.replace(re,to);return text;};

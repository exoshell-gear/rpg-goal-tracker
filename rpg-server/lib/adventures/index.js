import trollInTheWoods from './troll-in-the-woods.js';
const adventures=new Map([[trollInTheWoods.id,trollInTheWoods]]);
export const adventureIds=[...adventures.keys()];
export function adventureFor(id){
  if(id===undefined||id===null||id==='')return null;
  const adventure=adventures.get(id);
  if(!adventure)throw Error('This adventure is unavailable.');
  return adventure;
}

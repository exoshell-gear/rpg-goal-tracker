// The dragon. You cannot win this fight.
export const HIGH=8; // from this level on, you stay on your feet long enough to understand how small you are
// The fight. She has a hundred health, and you will see three of it.
export const dragonFight=s=>({v:3,n:1,kind:'orc',boss:'dragon',L:s.player.level,side:0,friends:[],dead:0,i:0,left:0,tough:0,turn:0,foe:{name:'the dragon',hp:100,max:100},intro:s.dragon?.fought?'“You again,” says the dragon. She does not stand up.':'The dragon looks at your weapon, and then she looks at you. She does not stand up.'});
export function dragonRound(s,f,m,potion,r,say){
 const p=s.player,high=p.level>=HIGH;
 if(potion){const k=p.items.minor>0?'minor':'greater';if(!(p.items[k]>0))throw Error('You do not have that.');p.items[k]--;p.hp=k==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+8);say('You drink a potion!');say('You feel better.');}
 else if(!m)throw Error('You cannot do that right now.');
 else if(m.guard){say(`You use ${m.label}!`);say('She watches you do it.');}
 else{const n=high?1+r(2):r(3);f.foe.hp-=n;say(`You use ${m.label}!`);say('You hit her with everything you have.',{hit:true});say(f.turn?'It feels like hitting the mountain.':'She looks at the place where you hit her. Then she looks at you again.');}
 // It sounds harmless. That is the scary part.
 const [name,did]=[['Little Sneeze','sneezed'],['Little Sneeze','sneezed'],['Yawn','yawned'],['Hiccup','hiccuped']][r(4)-1];
 if(high&&!f.turn){f.turn=1;say(`The dragon uses ${name}!`);p.hp=Math.max(1,Math.round(p.maxHp*.07));say('You cannot see anything. You cannot hear anything. You are lying forty steps away.',{shake:true});say('“Oh,” says the dragon. “You are still there.”');return null;}
 s.sneeze=did;say(`The dragon uses ${name}!`);p.hp=0;say('You do not even see it coming.',{shake:true});return 'lost';
}

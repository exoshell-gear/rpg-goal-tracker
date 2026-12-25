// Where a quest leads to a real fight. How many you have to beat yourself, and who is fighting next to you.
const the=(name,n,many=true)=>[{k:'pal',name,n,many}];
export const BATTLES={
 'boy/tower/both':{kind:'orc',n:5,share:3,friends:the('the wolf',7,false)},
 'witch/captive/fight':{kind:'orc',n:2},'witch/hiding/fight':{kind:'orc',n:3},'witch/afraid/show':{kind:'orc',n:3},
 'missing/1/fight':{kind:'orc',n:3},'cattle/1/fight':{kind:'orc',n:3},'herbs/1/watch':{kind:'orc',n:2},'iron/1/fight':{kind:'orc',n:2},
 'wizard/0/orc':{kind:'orc',n:1},'patrol/0/prison':{kind:'orc',n:1},'carried/1/storm':{kind:'orc',n:3},
 'siege/1/wall':{kind:'orc',n:4,friends:the('the warriors',5)},'escort/0/front':{kind:'orc',n:4,friends:the('the new warriors',4)},
 'spiders/1/fight':{kind:'spider',n:6},'griffin/1/fight':{kind:'griffin',n:1},
 'undead/1/cut':{kind:'undead',n:3}
};
// The player has just fought this fight, so the story does not tell it a second time.
const OLD=[[/^It is over quickly\. /,''],[/The orcs see one of you.*?over quickly\./,'The new warriors look at you as if you had done this a hundred times.'],[/It is a hard fight, but he loses it, and he does/,'He does'],[/The wolf takes three of them at once, and you take the others\. /,''],[/, before it is even over\./,'.'],[/The first one falls before he sees you, and the second one right after\. /,''],[/You are faster than they are, and the witch hits/,'The witch hits'],[/It is the longest fight of your life\. /,''],[/Three orcs go down, and the rest run into the woods\. /,''],[/Two of them stay and fight\. The rest decide/,'The rest of the orcs decide'],[/Two orcs try their luck\. It is the last thing they do\. She/,'She']];
export const after=t=>OLD.reduce((x,[a,b])=>x.replace(a,b),t);

// Companions are leased from the shared world, not conjured by narration.
const roster=[
 {id:'guards',name:'Village guards',skills:['might','wits'],guards:2,desc:'Ask two guards to accompany you.'},
 {id:'wizard',name:'Auren',skills:['wits'],stock:'mana',cost:2,desc:'Ask the wizard to come with you.'},
 {id:'elves',name:'Leth and the High Elves',skills:['wits','might'],stock:'elfMushrooms',cost:2,desc:'Ask the elves to lend their bows.'},
 {id:'witch',name:'The witch',skills:['presence','wits'],stock:'herbs',cost:2,desc:'Ask the witch to accompany you.'}
];
const leases=s=>Object.values(s.world.expeditionParties||{}).filter(l=>l.expires>(s.snapshotTick||0));
const key=s=>s.liveId||'local';
export function partyOptions(s,actions=[]){
 if(s.location!=='village'||s.pending?.type==='roll'||s.quest?.status!=='active'||(s.world.control!=='villagers'&&!s.quest.goals?.some(g=>g.kind==='occupation'&&g.at==='village'))||(s.player.party?.length||0)>=2)return [];
 const held=leases(s),used=new Set(held.flatMap(l=>l.members||[])),guardCount=held.reduce((n,l)=>n+(l.guards||0),0);
 return roster.filter(r=>!s.player.party?.some(p=>p.id===r.id)&&(!actions.length||actions.some(a=>r.skills.includes(a.skill)))&&(r.id==='guards'?s.world.warriors-guardCount-(s.world.dragonConvoyGuards||0)>=3:!used.has(r.id))&&(!r.stock||s.world[r.stock]>=r.cost)&&(r.id!=='wizard'||s.world.mage>0)&&(r.id!=='elves'||!s.world.elfAid)&&(r.id!=='witch'||!s.quest.conditions.some(c=>['herbs','elfMushrooms'].includes(c.field)))).map(({id,name,desc})=>({id,name,desc}));
}
export function recruit(s,id,actions){
 if(!partyOptions(s,actions).some(x=>x.id===id))throw Error('That companion is unavailable right now.');
 const r=roster.find(x=>x.id===id);s.player.party??=[];s.player.party.push({id:r.id,name:r.name,skills:r.skills});
 if(r.stock)s.world[r.stock]-=r.cost;
 renewParty(s);return r.name+(id==='guards'||id==='elves'?' agree':' agrees')+' to come with you.';
}
export function renewParty(s){
 if(!s.player.party?.length)return false;
 s.world.expeditionParties??={};s.world.expeditionParties[key(s)]={members:s.player.party.map(x=>x.id),guards:s.player.party.some(x=>x.id==='guards')?2:0,expires:(s.snapshotTick||0)+6};return true;
}
export function syncParty(s){
 if(!s.player.party?.length)return false;
 const l=s.world.expeditionParties?.[key(s)];
 if(!l||l.expires<=(s.snapshotTick||0)){s.player.party=[];return true;}return false;
}
export function releaseParty(s,id=key(s)){
 const had=!!s.world.expeditionParties?.[id];if(had)delete s.world.expeditionParties[id];if(id===key(s))s.player.party=[];return had;
}

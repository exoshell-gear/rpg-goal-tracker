// One turn against the one shared world. The world and the turn are saved together or not at all.
import {begin,turn,tell} from './story.js';
import {open} from './engine.js';
import {createHash,randomUUID} from 'node:crypto';
import {playerScene} from './player-view.js';
import {loadCanon} from './canon.js';
let pool;
async function database(){
 if(!process.env.WORLD_DATABASE_URL)throw Error('The live world is not configured.');
 if(!pool){const {default:pg}=await import('pg');pool=new pg.Pool({connectionString:process.env.WORLD_DATABASE_URL,max:2,connectionTimeoutMillis:8000,idleTimeoutMillis:5000});}
 return pool;
}
const sessionId=(existing,token)=>existing?.liveId||(existing?createHash('sha256').update(token).digest('hex'):randomUUID());
export async function liveTurn({existing,token,input={},identity,replaceToken},onNarration,{db,random,provider,onRoll}={}){
 const p=db||await database(),id=sessionId(existing,token),number=existing?.turn??0;
 await loadCanon(p);
 const client=await p.connect();let record;
 try{
  await client.query('BEGIN');
  // Same lock order as the background clock; no AI call is made while the world is locked.
  const snap=(await client.query("SELECT world.advance('briarwatch') AS snapshot")).rows[0].snapshot;
  if(!snap.caughtUp){await client.query('COMMIT');throw Error('The world is catching up. Try again shortly.');}
  record=(await client.query('SELECT transition,scene FROM world.live_turns WHERE session_id=$1 AND turn=$2',[id,number])).rows[0];
  if(!record){
   let changed=false;
   // Gold set aside by the retired quest system goes back where it came from.
   const release=async key=>{const held=(await client.query('SELECT amount FROM world.quest_escrows WHERE session_id=$1',[key])).rows[0]?.amount;if(held===undefined)return;await client.query('DELETE FROM world.quest_escrows WHERE session_id=$1',[key]);snap.state.gold+=held;changed=true;};
   if(!existing&&replaceToken){const old=open(replaceToken);if(old.liveId&&old.kind==='living-preview'){await release(old.liveId);if(snap.state.expeditionParties?.[old.liveId]){delete snap.state.expeditionParties[old.liveId];changed=true;}}}
   if(existing)await release(id);
   const result=existing?turn(existing,input,snap,random):begin(identity,snap);
   result.state.liveId=id;result.state.live=true;
   if(changed||result.context.worldChanged)await client.query("UPDATE world.realms SET state=world.geography(world.adventure_locations($1::jsonb)) WHERE id='briarwatch'",[JSON.stringify(result.state.world)]);
   await client.query('INSERT INTO world.live_turns(session_id,turn,transition) VALUES($1,$2,$3)',[id,number,JSON.stringify(result)]);
   record={transition:result,scene:null};
  }
  await client.query('COMMIT');
 }catch(err){await client.query('ROLLBACK').catch(()=>{});throw err;}finally{client.release()}
 const roll=record.transition.context?.lastRoll?.roll;if(roll)onRoll?.(roll);
 let scene=record.scene;
 if(!scene){
  const {state,context}=structuredClone(record.transition),candidate=await tell(state,context,undefined,provider);
  // Concurrent retries may tell it differently: publish exactly one version.
  scene=(await p.query('UPDATE world.live_turns SET scene=coalesce(scene,$3::jsonb) WHERE session_id=$1 AND turn=$2 RETURNING scene',[id,number,JSON.stringify(candidate)])).rows[0].scene;
 }
 scene=playerScene(scene);scene.narration.forEach((text,i)=>onNarration?.(text,i));
 return scene;
}

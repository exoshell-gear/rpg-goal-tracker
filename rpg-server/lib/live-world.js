import {adaptiveScene,adaptiveTransition,beginAdaptive,upgradeAdaptive} from './adaptive-dm.js';
import {syncParty,renewParty,releaseParty} from './party.js';
import {open} from './engine.js';
import {createHash,randomUUID} from 'node:crypto';
import {beginProcedural,migrateProcedural,proceduralTransition,proceduralScene} from './procedural-living.js';
import {playerScene} from './player-view.js';
import {achieved,geography,legalActions,conditionHints} from './adventure-rules.mjs';

let pool;
// One-time move of the character canon into the world database, where the simulation can use it.
async function shareCanon(p){
 try{const lore=process.env.VERONIUM_PRIVATE_LORE;if(lore)await p.query('INSERT INTO world.canon(id,body) SELECT key,value FROM jsonb_each($1::jsonb) ON CONFLICT(id) DO NOTHING',[lore]);}
 catch(e){console.warn('Canon import',e.code||e.name);}
}
async function database(){
 if(!process.env.WORLD_DATABASE_URL)throw Error('The live world is not configured.');
 if(!pool){const {default:pg}=await import('pg');pool=new pg.Pool({connectionString:process.env.WORLD_DATABASE_URL,max:2,connectionTimeoutMillis:8000,idleTimeoutMillis:5000});await shareCanon(pool);}
 return pool;
}
const sessionId=(existing,token)=>existing?.liveId|| (existing?createHash('sha256').update(token).digest('hex'):randomUUID());
export function rebaseLive(existing,input,snapshot,random){
 const s=structuredClone(existing);
 // Replace private snapshot with current authoritative state. Never replay past test rewards/effects.
 s.world=geography(snapshot.state);s.snapshotTick=snapshot.tick;s.worldDay=snapshot.worldDay;s.worldHour=snapshot.worldHour;s.nextWorldAt=snapshot.nextAt;
 if(!s.procedural)return migrateProcedural(s);
 if(syncParty(s)&&s.pending?.type==='roll'){s.location=s.pending.origin||'village';s.pending=null;return {state:s,context:{event:'result',outcome:{message:'Your companions have returned to their duties. Choose a new approach.',changes:{}}}};}
 const active=s.quest?.status==='active'&&s.pending.type!=='end';
 if(active&&achieved(s.world,s.quest)){
  s.quest.status='resolved';s.location='village';s.pending={type:'end',outcome:'The world resolved the objective',canReturn:true};
  return {state:s,context:{event:'end',outcome:{message:'Events in the world have already resolved this objective. You return to Mara.',changes:{}}}};
 }
 if(active){
  const id=s.pending.type==='roll'?s.pending.attempt:s.pending.options?.find(o=>o.id===input.id&&o.command==='attempt')?.value;
  const from=s.pending.type==='roll'?s.pending.origin:s.location;
  if(id&&!legalActions(s.world,s.player,from).some(a=>a.id===id)){
   s.location=from||'village';s.pending=null;
   return {state:s,context:{event:'result',outcome:{message:'The situation has changed while you were away. That approach is no longer available. Choose what to do next.',changes:{}}}};
  }
 }
 return proceduralTransition(s,input,random);
}
export async function liveTurn({existing,token,input={},identity,replaceToken},onNarration,{db,render,random,adaptive}={}){
 const useAdaptive=adaptive??(!render||existing?.engineVersion===4);
 const p=db||await database(),id=sessionId(existing,token),turn=existing?.turn??0;
 const client=await p.connect();let record;
 try{
  await client.query('BEGIN');
  // Same lock order as the background clock; no AI call is performed during the transaction.
  const snap=(await client.query("SELECT world.advance('briarwatch') AS snapshot")).rows[0].snapshot;
  if(!snap.caughtUp){await client.query('COMMIT');throw Error('Briarwatch is catching up. Try again shortly.');}
  record=(await client.query('SELECT transition,scene FROM world.live_turns WHERE session_id=$1 AND turn=$2',[id,turn])).rows[0];
  if(!record){
   let changed=false;
   const getEscrow=async key=>(await client.query('SELECT amount FROM world.quest_escrows WHERE session_id=$1',[key])).rows[0]?.amount;
   const release=async(key,amount,world)=>{if(amount===undefined)return;await client.query('DELETE FROM world.quest_escrows WHERE session_id=$1',[key]);world.gold+=amount;changed=true;};
   if(!existing&&replaceToken){const old=open(replaceToken);if(old.liveId&&old.kind==='living-preview'){await release(old.liveId,await getEscrow(old.liveId),snap.state);if(snap.state.expeditionParties?.[old.liveId]){delete snap.state.expeditionParties[old.liveId];changed=true;}}}
   let held=await getEscrow(id);
   const upgrade=useAdaptive&&existing&&existing.engineVersion!==4&&(!existing.procedural||existing.location==='village'||existing.pending?.type==='end');
   const nextAdaptive=useAdaptive&&(!existing||existing.engineVersion===4||upgrade);
   if(!nextAdaptive&&existing?.quest?.status==='active'&&existing.pending?.type!=='end'){
    existing=structuredClone(existing);
    if(held===undefined&&!existing.quest.rewardReserved){
     held=Math.min(8,snap.state.gold);snap.state.gold-=held;changed=true;
     await client.query('INSERT INTO world.quest_escrows(session_id,amount) VALUES($1,$2)',[id,held]);
    }
    // A retired save whose reservation was released cannot collect a second payment.
    if(held===undefined)throw Error('This adventure is no longer active. Resume your latest save.');
    existing.quest.reward=8;existing.quest.rewardReserved=true;
   }
   if(upgrade&&held!==undefined){await release(id,held,snap.state);held=undefined;}
   const result=nextAdaptive?(existing?(upgrade?upgradeAdaptive(existing,snap,random):adaptiveTransition(existing,input,snap,random)):await beginAdaptive(identity,snap)):(existing?rebaseLive(existing,input,snap,random):await beginProcedural(identity,async()=>({ok:true,json:async()=>snap})));
   result.state.worldEvents=(snap.events||[]).slice(0,12);
   result.state.liveId=id;result.state.live=true;
   if(result.state.quest?.status!=='active'){if(releaseParty(result.state))changed=true;}else if(renewParty(result.state))changed=true;
   if(!nextAdaptive&&result.context.event==='arrival'){
    await release(id,held,result.state.world);
    const w=result.state.world,amount=Math.min(8,w.gold);
    w.gold-=amount;
    if(conditionHints(w,legalActions(w,result.state.player)).length){
     held=amount;await client.query('INSERT INTO world.quest_escrows(session_id,amount) VALUES($1,$2)',[id,held]);changed=true;
    }else{w.gold+=amount;held=0;}
    result.state.rewardEscrow=8;
   }else if(!nextAdaptive&&result.state.quest?.status!=='active'){
    if(result.state.quest?.status==='completed'&&held!==undefined)await client.query('DELETE FROM world.quest_escrows WHERE session_id=$1',[id]);
    else await release(id,held,result.state.world);
   }
   // World mutations and idempotency record are committed together.
   if(changed||(existing?.pending?.type==='roll'&&result.context.outcome?.dice)||result.context.worldChanged){
    await client.query("UPDATE world.realms SET state=world.geography(world.adventure_locations($1::jsonb)) WHERE id='briarwatch'",[JSON.stringify(result.state.world)]);
   }
   await client.query('INSERT INTO world.live_turns(session_id,turn,transition) VALUES($1,$2,$3)',[id,turn,JSON.stringify(result)]);
   record={transition:result,scene:null};
  }
  await client.query('COMMIT');
 }catch(err){await client.query('ROLLBACK').catch(()=>{});throw err;}finally{client.release()}
 let scene=record.scene;
 if(!scene){
  const {state,context}=structuredClone(record.transition);
  const candidate=await (render||(state.engineVersion===4?adaptiveScene:proceduralScene))(state,context);
  // Concurrent retry narrations may differ: publish exactly one response and its sealed next token.
  scene=(await p.query('UPDATE world.live_turns SET scene=coalesce(scene,$3::jsonb) WHERE session_id=$1 AND turn=$2 RETURNING scene',[id,turn,JSON.stringify(candidate)])).rows[0].scene;
 }
 scene=playerScene(scene);scene.narration.forEach((text,i)=>onNarration?.(text,i));
 return scene;
}

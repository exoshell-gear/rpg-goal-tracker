import {createHash,randomUUID} from 'node:crypto';
import {beginProcedural,migrateProcedural,proceduralTransition,proceduralScene} from './procedural-living.js';
import {achieved,geography,legalActions} from './adventure-rules.mjs';

let pool;
async function database(){
 if(!process.env.WORLD_DATABASE_URL)throw Error('The live world is not configured.');
 if(!pool){const {default:pg}=await import('pg');pool=new pg.Pool({connectionString:process.env.WORLD_DATABASE_URL,max:2,connectionTimeoutMillis:8000,idleTimeoutMillis:5000});}
 return pool;
}
const sessionId=(existing,token)=>existing?.liveId|| (existing?createHash('sha256').update(token).digest('hex'):randomUUID());
export function rebaseLive(existing,input,snapshot){
 const s=structuredClone(existing);
 // Replace private snapshot with current authoritative state. Never replay past test rewards/effects.
 s.world=geography(snapshot.state);s.snapshotTick=snapshot.tick;s.worldDay=snapshot.worldDay;s.worldHour=snapshot.worldHour;s.nextWorldAt=snapshot.nextAt;
 if(!s.procedural)return migrateProcedural(s);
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
 return proceduralTransition(s,input);
}
export async function liveTurn({existing,token,input={},identity},onNarration,{db,render=proceduralScene}={}){
 const p=db||await database(),id=sessionId(existing,token),turn=existing?.turn??0;
 const client=await p.connect();let record;
 try{
  await client.query('BEGIN');
  // Same lock order as the background clock; no AI call is performed during the transaction.
  const snap=(await client.query("SELECT world.advance('briarwatch') AS snapshot")).rows[0].snapshot;
  if(!snap.caughtUp){await client.query('COMMIT');throw Error('Briarwatch is catching up. Try again shortly.');}
  record=(await client.query('SELECT transition,scene FROM world.live_turns WHERE session_id=$1 AND turn=$2',[id,turn])).rows[0];
  if(!record){
   const result=existing?rebaseLive(existing,input,snap):await beginProcedural(identity,async()=>({ok:true,json:async()=>snap}));
   result.state.liveId=id;result.state.live=true;
   // World mutations and idempotency record are committed together. Choices alone cannot alter resources.
   if((existing?.pending?.type==='roll'&&result.context.outcome?.dice)||result.context.worldChanged){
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
  const candidate=await render(state,context);
  // Concurrent retry narrations may differ: publish exactly one response and its sealed next token.
  scene=(await p.query('UPDATE world.live_turns SET scene=coalesce(scene,$3::jsonb) WHERE session_id=$1 AND turn=$2 RETURNING scene',[id,turn,JSON.stringify(candidate)])).rows[0].scene;
 }
 scene.narration.forEach((text,i)=>onNarration?.(text,i));
 return scene;
}

// Trusted backend adapter; do not expose as a public route before authentication.
// The caller must derive playerId from an authenticated identity, never request JSON.
import { newPlayer, actions as legacyActions, resolve as legacyResolve } from './quest-engine.mjs';
import {signals,legalActions,validateQuest,resolveAction} from './adventure-rules.mjs';
const response=(state,record,tick)=>({state,player:record.player,quest:record.quest,version:Number(record.version),tick,signals:signals(state),actions:record.quest?.rulesVersion===3?legalActions(state,record.player,record.quest.location||'village'):record.quest?legacyActions(state,record.player,record.quest):legalActions(state,record.player,'village')});
export async function questCommand(pool, {realmId='briarwatch',playerId,version,command,proposal,actionId,roll,requestId}){
 if(typeof playerId!=='string'||!playerId||playerId.length>128)throw Error('Authenticated player required');
 if(!['view','start','act','rest'].includes(command))throw Error('Unknown command');
 if(command!=='view'&&(!Number.isSafeInteger(version)||typeof requestId!=='string'||!requestId||requestId.length>128))throw Error('Version and unique request ID required');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  // advance() locks the realm; all writers use the same order: realm then player.
  const snap=(await c.query('SELECT world.advance($1) AS snapshot',[realmId])).rows[0].snapshot;
  if(!snap.caughtUp)throw Error('World is catching up; retry shortly');
  await c.query('INSERT INTO world.quest_players(realm_id,player_id,player) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[realmId,playerId,newPlayer()]);
  const rec=(await c.query('SELECT * FROM world.quest_players WHERE realm_id=$1 AND player_id=$2 FOR UPDATE',[realmId,playerId])).rows[0];
  if(command==='view'){await c.query('COMMIT');return response(snap.state,rec,snap.tick)}
  const old=(await c.query('SELECT response FROM world.quest_commands WHERE realm_id=$1 AND player_id=$2 AND request_id=$3',[realmId,playerId,requestId])).rows[0];
  if(old){await c.query('COMMIT');return old.response}
  if(Number(rec.version)!==version)throw Error('State changed; reload before acting');
  let state=snap.state,player=rec.player,quest=rec.quest,outcome=null;
  if(command==='start'){
   if(quest?.status==='active')throw Error('Finish or abandon your active quest first');
   quest={...validateQuest(state,player,proposal),location:'village'};
  }else if(command==='rest'){
   if(quest?.status==='active')throw Error('Finish or abandon your active quest first');
   // Rest is a deliberate prototype rule: no XP, gold or world resources granted.
   player={...player,hp:player.maxHp};
  }else{
   if(!quest)throw Error('No quest');
   const result=quest.rulesVersion===3?resolveAction(state,player,quest,actionId,roll,quest.location||'village'):legacyResolve(state,player,quest,actionId,roll);
   if(quest.rulesVersion===3)result.quest.location=result.location;
   ({state,player,quest,outcome}=result);
   await c.query('UPDATE world.realms SET state=$2 WHERE id=$1',[realmId,state]);
   await c.query('INSERT INTO world.quest_events(realm_id,player_id,tick,action_id,outcome) VALUES($1,$2,$3,$4,$5)',[realmId,playerId,snap.tick,actionId,outcome]);
  }
  const next={player,quest,version:version+1};
  await c.query('UPDATE world.quest_players SET player=$3,quest=$4,version=$5 WHERE realm_id=$1 AND player_id=$2',[realmId,playerId,player,quest,next.version]);
  const result={...response(state,next,snap.tick),outcome};
  await c.query('INSERT INTO world.quest_commands(realm_id,player_id,request_id,response) VALUES($1,$2,$3,$4)',[realmId,playerId,requestId,result]);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}

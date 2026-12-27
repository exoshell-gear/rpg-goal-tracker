// The saves, kept in Postgres. The old living world is not connected to the game anymore.
import {createHash,randomUUID} from 'node:crypto';
import {begin,turn,sealed} from './play.js';
let pool;
async function database(){if(!process.env.WORLD_DATABASE_URL)throw Error('The game is not connected.');if(!pool){const {default:pg}=await import('pg');pool=new pg.Pool({connectionString:process.env.WORLD_DATABASE_URL,max:4,connectionTimeoutMillis:8000,idleTimeoutMillis:5000});}return pool;}
export async function playTurn({existing,token,input={},identity},{db,random}={}){
 const id=existing?.liveId||(existing?createHash('sha256').update(token).digest('hex'):randomUUID()),number=existing?.turn??0,c=await (db||await database()).connect();
 try{
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[id]);
  // Pressing twice, or a lost connection, can never roll twice.
  const old=(await c.query('SELECT scene FROM world.live_turns WHERE session_id=$1 AND turn=$2',[id,number])).rows[0]?.scene;if(old){await c.query('COMMIT');return old;}
  const r=existing?turn(existing,input,random):begin(identity);r.state.liveId=id;const scene=sealed(r);
  await c.query('INSERT INTO world.live_turns(session_id,turn,transition,scene) VALUES($1,$2,$3,$4) ON CONFLICT(session_id,turn) DO UPDATE SET scene=excluded.scene',[id,number,'{}',JSON.stringify(scene)]);
  await c.query('COMMIT');return scene;
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}
}

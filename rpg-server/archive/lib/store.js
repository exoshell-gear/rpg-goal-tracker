// The one shared world, kept in Postgres. It catches up with real time whenever anyone looks at it.
import {createHash,randomUUID} from 'node:crypto';
import {newWorld,pass,log,HOUR_MS,VERSION} from './sim.js';
import {begin,turn,sealed} from './play.js';
import {QUESTS} from './quests.js';
import {atlas} from './atlas.js';
// A new world lives for five weeks before anybody plays in it, and it opens at a moment when at least two real problems are going on.
export const troubles=w=>{const s={recent:[],met:[],mem:{},player:{mushrooms:0,items:{}}};return Object.entries(QUESTS).filter(([id,q])=>!['patrol','wizard','family','herbs'].includes(id)&&q.when(w,s)).map(([id])=>id);};
export function grownWorld(seed){const w=pass(newWorld(seed),35*24-6);for(let i=0;i<14*24&&troubles(w).length<2;i++)pass(w,1);return w;}
let pool;
async function database(){if(!process.env.WORLD_DATABASE_URL)throw Error('The world is not connected.');if(!pool){const {default:pg}=await import('pg');pool=new pg.Pool({connectionString:process.env.WORLD_DATABASE_URL,max:2,connectionTimeoutMillis:8000,idleTimeoutMillis:5000});}return pool;}
// Runs one piece of work on the world while nobody else can touch it.
async function withWorld(db,work){
 const c=await (db||await database()).connect();
 try{
  await c.query('BEGIN');
  let row=(await c.query("SELECT state,epoch,skipped,clock_timestamp() AS now FROM world.living WHERE id='briarwatch' FOR UPDATE")).rows[0];
  if(!row){const w=grownWorld();await c.query("INSERT INTO world.living(id,state,skipped) VALUES('briarwatch',$1,$2) ON CONFLICT DO NOTHING",[JSON.stringify(w),w.tick]);row=(await c.query("SELECT state,epoch,skipped,clock_timestamp() AS now FROM world.living WHERE id='briarwatch' FOR UPDATE")).rows[0];}
  const w=row.state;let real=Math.floor((new Date(row.now)-new Date(row.epoch))/HOUR_MS);if(w.clock!==2){w.clock=2;row.skipped=w.tick-real;} // the clock runs faster now, but the world does not jump
  const due=real+row.skipped;if(w.tick<due)pass(w,due-w.tick);
  const out=await work(c,w,{nextAt:new Date(new Date(row.epoch).getTime()+(real+1)*HOUR_MS).toISOString(),serverTime:new Date(row.now).toISOString()});
  // Anything that made time pass faster than real time is remembered as skipped hours.
  await c.query("UPDATE world.living SET state=$1,skipped=$2,updated_at=clock_timestamp() WHERE id='briarwatch'",[JSON.stringify(w),w.tick-real]);
  await c.query('COMMIT');return out;
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}
}
export const readWorld=(hours=0,db,trouble)=>withWorld(db,async(c,w,clock)=>{if(hours)pass(w,hours);
 if(trouble){const x=w.witch,all=['captive','hiding','lost','hurt'].filter(t=>t!==x.last);x.at=x.last=all[Math.floor(Math.random()*all.length)];x.since=w.tick;x.afraid=false;x.count=(x.count||0)+1;w.weather=x.at==='lost'?'storm':w.weather;log(w,'bad','The witch went into the woods for herbs and did not come home.');w.events.at(-1).s='We did this with the test button.';}
 // Where the player is right now, for the map.
 const p=(await c.query("SELECT scene->>'location' AS place,scene->>'objective' AS quest,scene->'action'->>'type' AS doing,extract(epoch FROM clock_timestamp()-created_at)::int AS ago FROM world.live_turns ORDER BY created_at DESC LIMIT 1")).rows[0]||null;
 return {...clock,version:VERSION,state:w,map:atlas(w),player:p};});
export function playTurn({existing,token,input={},identity,old},{db,random}={}){
 const id=existing?.liveId||(existing?createHash('sha256').update(token).digest('hex'):randomUUID()),number=existing?.turn??0;
 return withWorld(db,async(c,w)=>{
  // Pressing twice, or a lost connection, can never roll twice.
  const old=(await c.query('SELECT scene FROM world.live_turns WHERE session_id=$1 AND turn=$2',[id,number])).rows[0]?.scene;if(old)return old;
  // The quests from before the journal had a list are not forgotten.
  if(existing&&existing.deeds===undefined)existing.deeds=(await c.query("SELECT DISTINCT ON (scene->'victory'->>'title') scene->'victory'->>'title' AS title,scene->'victory'->>'goal' AS goal FROM world.live_turns WHERE session_id=$1 AND scene->'victory' IS NOT NULL AND scene->'victory'->>'title' IS NOT NULL LIMIT 40",[id])).rows.map(d=>({title:d.title,goal:d.goal}));
  const r=existing?turn(existing,input,w,random):begin(identity,w,old?.trophies);r.state.liveId=id;const scene=sealed(r);
  await c.query('INSERT INTO world.live_turns(session_id,turn,transition,scene) VALUES($1,$2,$3,$4) ON CONFLICT(session_id,turn) DO UPDATE SET scene=excluded.scene',[id,number,'{}',JSON.stringify(scene)]);
  return scene;
 });
}

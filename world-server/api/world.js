import pg from 'pg';
import {attachDatabasePool} from '@vercel/functions';
let pool;
function db(){
 if(!process.env.DATABASE_URL)throw new Error('Database not configured');
 if(!pool){pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:8000,idleTimeoutMillis:5000});attachDatabasePool(pool)}
 return pool;
}
export default async function handler(req,res){
 const origin=req.headers.origin;
 if(['https://veronium.com','https://www.veronium.com'].includes(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin')}
 res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
 // A request can only catch up to database time, never advance into the future.
 if(req.method==='OPTIONS')return res.status(204).end();
 if(req.method!=='GET')return res.status(405).json({error:'GET only'});
 try{
  const {rows}=await db().query("SELECT world.advance('briarwatch') AS world");
  const snapshot=rows[0].world;
  res.setHeader('Cache-Control','public, max-age=15, s-maxage=30, stale-while-revalidate=15');
  return res.status(200).json(snapshot);
 }catch(err){console.error('World tick failed',err.code||err.name);res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'The world is temporarily unavailable. Its timeline is preserved.'})}
}

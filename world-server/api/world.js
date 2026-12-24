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
 res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
 // GET only catches up to real time. POST {hours} is the development time skip (1-168 world hours).
 if(req.method==='OPTIONS')return res.status(204).end();
 if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'GET or POST only'});
 let hours=0;
 if(req.method==='POST'){
  if(!['https://veronium.com','https://www.veronium.com'].includes(origin))return res.status(403).json({error:'Not allowed'});
  hours=Number(req.body?.hours);if(!Number.isInteger(hours)||hours<1||hours>168)return res.status(400).json({error:'Skip between 1 and 168 hours.'});
 }
 try{
  const {rows}=await db().query(hours?"SELECT world.skip('briarwatch',$1) AS world":"SELECT world.advance('briarwatch') AS world",hours?[hours]:[]);
  const snapshot=rows[0].world;
  res.setHeader('Cache-Control',hours?'no-store':'public, max-age=5, s-maxage=5');
  return res.status(200).json(snapshot);
 }catch(err){console.error('World tick failed',err.code||err.name);res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'The world is temporarily unavailable. Its timeline is preserved.'})}
}

import test from 'node:test';import assert from 'node:assert/strict';
import {grownWorld} from '../lib/store.js';import {pass} from '../lib/sim.js';import {WHO,where} from '../lib/lives.js';
test('everybody walks through their day without holes or jumps',()=>{
 const w=grownWorld(77);let walked={};
 for(let d=0;d<20;d++){pass(w,24);for(const id in WHO){const s=w.lives[id].s;assert.ok(s.at(-1)[1]>=w.tick-1e-3,id);
  for(let i=1;i<s.length;i++)assert.ok(Math.abs(s[i][0]-s[i-1][1])<.003,id+' has a hole');if(s.some(x=>x[5]))walked[id]=1;
  let p=null;for(let t=Math.max(s[0][0],w.tick-23);t<w.tick;t+=.02){const q=where(w.lives[id],t);assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y));if(p&&p.m===q.m&&p.m==='l'&&id!=='dragon')assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<.05,id+' jumps');p=q;}}}
 for(const id of ['mara','smith','boy','witch','wizard','sister','dragon'])assert.ok(walked[id],id+' never left');
});
test('the walks of the people do not change what happens in the world',()=>{
 const a=grownWorld(5),b=structuredClone(a);delete b.lives;delete b.meets;delete b.trail;pass(a,200);pass(b,200);
 for(const w of [a,b])for(const k of ['lives','meets','trail'])delete w[k];assert.deepEqual(a,b);
});

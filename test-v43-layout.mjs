import assert from 'node:assert/strict';
import {MAPS,LANDMARKS,CACHES,SHORTCUTS,CAMPS,NPCS,QUESTS,EXPLORE_VERSION} from './exploration.mjs';
import {ORIGINAL_WIDTHS,ZONES} from './world.mjs';
import {motionTick,resetMotion,motionInput} from './motion.mjs';
assert.equal(EXPLORE_VERSION,7);
let total=0,steps=0;
for(const [z,m] of MAPS.entries()){
 assert.equal(m.width,ZONES[z].width); assert.equal(m.originalWidth,ORIGINAL_WIDTHS[z]);
 assert.equal(m.climbers.length,m.platforms.length-1);total+=m.climbers.length;
 const seen=new Set([0]);let prevEnd=0;
 for(const r of m.routes){
  const platforms=r.feet.map(id=>m.platforms[id]);
  const left=Math.min(...platforms.map(f=>f[0])),right=Math.max(...platforms.map(f=>f[1]));
  assert.ok(left-prevEnd>=130,'ground clearance '+z);prevEnd=right;
  let prior=0,priorX=null;
  for(const id of r.feet){
   const c=m.climbers.find(c=>c.topId===id),f=m.platforms[id],b=m.platforms[prior];
   assert.equal(c.bottomId,prior);assert.ok(seen.has(prior));seen.add(id);
   assert.ok(f[1]-f[0]>=500,'wide platform');assert.ok(c.x>=Math.max(f[0],b[0])+30&&c.x<=Math.min(f[1],b[1])-30);
   if(priorX!==null)assert.ok(Math.abs(c.x-priorX)>=280,'separate climb exits');
   prior=id;priorX=c.x;steps++;
  }
 }
 assert.equal(seen.size,m.platforms.length);
}
assert.equal(total,187);assert.equal(steps,total);
assert.equal(LANDMARKS.length,31);assert.equal(CACHES.length,20);assert.equal(QUESTS.length,74);
for(const l of [...LANDMARKS,...CACHES]){
 const f=MAPS[l.zone].platforms[l.foot];assert.ok(f&&l.x>=f[0]&&l.x<=f[1]&&l.y===f[2],l.name);
}
for(const p of SHORTCUTS){const f=MAPS[p.zone].platforms[p.foot];assert.ok(p.highX>=f[0]&&p.highX<=f[1]&&p.y===f[2]);}
for(const c of CAMPS){assert.ok(NPCS.some(n=>n.zone===c.zone&&n.name===c.keeper&&n.x===c.x));}
const m=MAPS[11],c=m.climbers[0],p={x:c.x,y:c.bottom,foot:c.bottomId,climb:-1,climbLock:0,vy:0,dir:1};resetMotion(p);
motionTick(p,m,0,-1,true);assert.equal(p.climb,0);
for(let i=0;i<4;i++)motionTick(p,m,1,0,true);assert.equal(p.climb,0,'brief sideways press should not detach');
motionTick(p,m,1,-1,true);assert.equal(p.climbSideTicks,0);
for(let i=0;i<6;i++)motionTick(p,m,1,0,true);assert.equal(p.climb,-1,'intentional sideways exit');
assert.ok(p.climbLock>0);
console.log('PASS: all 16 map widths retained, 187 spacious connected paths, >=280px successive climb separation, 31 landmarks/20 caches and all quest IDs, deliberate climb exit debounce.');

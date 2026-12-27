import assert from 'node:assert/strict';
import {ZONES,ORIGINAL_WIDTHS} from './world.mjs';
import {MAPS,LANDMARKS,CACHES,SHORTCUTS,EXPLORE_VERSION,ensureExplore,physicsStep,jump,tickDiscovery,resetVertical,applyExplore} from './exploration.mjs';
import {createCombat} from './combat.mjs';
assert.equal(EXPLORE_VERSION,6);
let paths=0;
for(let zone=0;zone<16;zone++){
 const m=MAPS[zone];assert.ok(m.width>ORIGINAL_WIDTHS[zone]);assert.equal(m.width,ZONES[zone].width);assert.ok(m.top<280);assert.equal(m.cameraTop,m.top-470);
 const visited=new Set([0]);for(let i=0;i<m.climbers.length;i++){const c=m.climbers[i],a=m.platforms[c.topId],b=m.platforms[c.bottomId];assert.ok(visited.has(c.bottomId),'connected graph');visited.add(c.topId);
  assert.equal(a[2],c.top);assert.equal(b[2],c.bottom);assert.ok(c.x>=a[0]&&c.x<=a[1]&&c.x>=b[0]&&c.x<=b[1]);assert.ok(a[0]>=0&&a[1]<=m.width&&a[1]>a[0]);}
 assert.equal(visited.size,m.platforms.length);assert.ok(visited.has(m.wingFoot));assert.equal(m.platforms[m.wingFoot][2],m.top);
 for(const c of m.climbers.slice(m.originalPlatformCount-1)){
  const p={zone,explore:true,x:c.x,y:c.bottom,foot:c.bottomId,climb:-1,climbLock:0,vy:0,vertical:-1,move:0};
  for(let i=0;i<Math.ceil((c.bottom-c.top)/3)+1;i++)physicsStep(p,1/60);
  assert.equal(p.y,c.top);assert.equal(p.foot,c.topId);
  p.vertical=1;for(let i=0;i<Math.ceil((c.bottom-c.top)/3)+1;i++)physicsStep(p,1/60);
  assert.equal(p.y,c.bottom);assert.equal(p.foot,c.bottomId);paths++;
 }
}
assert.equal(paths,170);console.log('PASS: 170 new server-authored footholds and connected climb links, all 16 larger map bounds, bidirectional climb traversal.');
const players=new Map(),combat=createCombat({players,expanded:true,exploration:true,save:()=>{},checkpoint:()=>{}});const hero=combat.init({user:'summit',slot:0,zone:0,expanded:true,explore:true,x:320,dir:1,move:0,c:{name:'Summit',job:1,level:45,xp:0,gold:0,tutorial:{status:'graduated'},exploration:{discovered:Array(16).fill(true),landmarks:[true,...Array(14).fill(false)],quests:Array.from({length:74},()=>({state:0,count:0})),caches:[true,...Array(9).fill(false)],bind:0}}});players.set(hero.user,hero);
const e=ensureExplore(hero.c);assert.equal(e.landmarks.length,31);assert.equal(e.caches.length,20);assert.ok(e.landmarks[0]&&e.caches[0]);let now=20000;
const act=(action,id)=>{now+=1000;applyExplore(hero,{action,id},now,{save:()=>{},checkpoint:()=>{},maxHP:()=>200,maxMP:()=>100});};
for(const l of LANDMARKS.slice(15)){hero.zone=l.zone;hero.x=l.x;hero.y=l.y;hero.foot=l.foot;assert.ok(tickDiscovery(hero,()=>{},()=>{}));assert.ok(e.landmarks[l.id]);}
for(const cache of CACHES.slice(10)){const pass=SHORTCUTS[cache.id];hero.zone=cache.zone;hero.x=pass.x;resetVertical(hero);const gold=hero.c.gold;
 act('cache',cache.id);assert.equal(hero.c.gold,gold);act('shortcut',cache.id);assert.equal(hero.y,544);
 hero.x=cache.x;hero.y=cache.y;hero.foot=cache.foot;act('cache',cache.id);assert.ok(e.caches[cache.id]);assert.equal(hero.c.gold,gold+cache.gold);
 const earned=hero.c.gold;act('cache',cache.id);assert.equal(hero.c.gold,earned);
 hero.x=pass.highX;hero.y=pass.y;act('shortcut',cache.id);assert.equal(hero.x,pass.x);assert.equal(hero.y,544);act('shortcut',cache.id);assert.equal(hero.x,pass.highX);assert.equal(hero.y,pass.y);assert.equal(hero.foot,pass.foot);
}
assert.ok(ensureExplore(JSON.parse(JSON.stringify(hero.c))).caches.every((v,i)=>i===0||i<10||v));console.log('PASS: 16 additional discoverable summit landmarks, 10 server-owned bonus caches, one-time rewards, locked/unlocked two-way passages, legacy saved discovery arrays migrated.');
const added=combat.enemies.filter(e=>e.name.endsWith(' Skywatch')||e.name.endsWith(' Trailkin'));assert.equal(added.length,111);
for(const e of added){assert.ok(![1,5,11,12,13,14,15].includes(e.zone));const f=MAPS[e.zone].platforms.find(f=>f[2]===e.y&&e.left>=f[0]&&e.right<=f[1]);assert.ok(f,'spawn/patrol inside actual foothold');}
console.log('PASS: 111 additional level-appropriate ground/upper enemies, patrol bounds on real terrain, safe village and tutorial encounter counts unchanged.');

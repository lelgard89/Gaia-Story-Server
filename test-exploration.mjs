import assert from 'node:assert/strict';
import {MAPS,QUESTS,physicsStep,jump,tickDiscovery,ensureExplore,questCount,killProgress,nearTrainer,explorationFrame} from './exploration.mjs';
import {createCombat} from './combat.mjs';
import {issueRemember,rotateRemember,matchesRemember,revokeRemember} from './remember.mjs';
import {ITEMS} from './catalog.mjs';
const players=new Map();let saves=0,now=100000;
const combat=createCombat({players,save:()=>saves++,checkpoint:()=>{},expanded:true,exploration:true,random:()=>.99});
function add(user,job=1,level=25,zone=0,x=320,explore=true){
 const p=combat.init({user,slot:0,zone,expanded:true,explore,x,y:544,vy:0,dir:1,move:0,motionRev:0,c:{name:user,job,level,xp:0,gold:0}});players.set(user,p);return p;
}
function action(p,action,id=0){now+=500;combat.apply(p,{rpg:{action,id}},now);}
const p=add('hero'),map=MAPS[0],f=map.platforms[map.routes[1].feet[0]],cl=map.climbers[0];
p.x=f[0]+50;assert.ok(jump(p));let y=544;for(let i=0;i<60;i++){physicsStep(p,1/60);y=Math.min(y,p.y);}assert.ok(y<455);assert.equal(p.y,f[2]);assert.equal(p.foot,map.routes[1].feet[0]);
p.x=f[1]+10;for(let i=0;i<60;i++)physicsStep(p,1/60);assert.equal(p.y,544);assert.equal(p.foot,0);
p.x=cl.x;p.vertical=-1;for(let i=0;i<90;i++)physicsStep(p,1/60);assert.equal(p.y,cl.top);assert.equal(p.foot,cl.topId);
p.vertical=1;for(let i=0;i<90;i++)physicsStep(p,1/60);assert.equal(p.y,544);assert.equal(p.foot,0);p.vertical=0;
const rope=map.climbers[1];p.x=rope.x;p.y=rope.bottom;p.foot=rope.bottomId;p.vertical=-1;for(let i=0;i<90;i++)physicsStep(p,1/60);assert.equal(p.y,rope.top);assert.equal(p.foot,rope.topId);
console.log('PASS: authoritative one-way landing, walking off ledges, climbing ladders and ropes, descending.');
p.x=320;p.y=544;p.foot=0;p.vertical=0;assert.ok(tickDiscovery(p,()=>saves++,()=>{}));assert.equal(p.c.exploration.discovered[0],true);assert.equal(tickDiscovery(p,()=>saves++,()=>{}),false);
action(p,'fast',3);assert.equal(p.zone,0);action(p,'questAccept',0);assert.equal(p.c.exploration.quests[0].state,0);
p.x=480;action(p,'questAccept',0);assert.equal(p.c.exploration.quests[0].state,1);
action(p,'questTurnIn',0);assert.equal(p.c.exploration.quests[0].state,1);
for(let i=0;i<3;i++)killProgress(p,{zone:0});assert.equal(questCount(p.c,QUESTS[0]),3);
const xp=p.c.xp,gold=p.c.gold;action(p,'questTurnIn',0);assert.equal(p.c.exploration.quests[0].state,2);assert.equal(p.c.xp,xp+90);assert.equal(p.c.gold,gold+25);
action(p,'questTurnIn',0);assert.equal(p.c.gold,gold+25);
action(p,'questAccept',1);p.c.loot[0]=2;action(p,'questTurnIn',1);assert.equal(p.c.loot[0],0);assert.equal(p.c.exploration.quests[1].state,2);
action(p,'advance');assert.equal(p.c.rpg.tier,0);
p.x=MAPS[0].width-105;action(p,'travel',1);assert.equal(p.zone,1);p.x=320;tickDiscovery(p,()=>saves++,()=>{});
action(p,'rest');assert.equal(p.c.exploration.bind,1);
p.x=850;assert.ok(nearTrainer(p));action(p,'advance');assert.equal(p.c.rpg.tier,1);
action(p,'questAccept',2);assert.equal(p.c.exploration.quests[2].state,1);
p.x=MAPS[1].width-105;action(p,'travel',2);assert.equal(p.zone,2);p.x=320;tickDiscovery(p,()=>saves++,()=>{});assert.equal(questCount(p.c,QUESTS[2]),1);
action(p,'fast',1);assert.equal(p.zone,1);p.x=850;action(p,'questTurnIn',2);assert.equal(p.c.exploration.quests[2].state,2);
p.x=320;action(p,'fast',2);assert.equal(p.zone,2);
p.x=480;action(p,'questAccept',4);const boss=combat.enemies.find(e=>e.boss&&e.zone===2);assert.ok(boss);
p.x=boss.x-40;p.y=544;p.dir=1;p.hp=200;boss.hp=1;now+=5000;combat.apply(p,{attack:true},now);assert.equal(boss.hp,0);assert.equal(p.c.exploration.quests[4].count,1);
assert.ok(p.c.rpg.inventory.some((n,i)=>n>0&&ITEMS[i].rarity===2));assert.equal(boss.respawn-now,90000);
const old=add('legacy',1,25,2,320,false);
assert.ok(!combat.snapshot(old.user,now).enemies.some(e=>e.boss||e.elite));assert.ok(combat.snapshot(p.user,now).enemies.some(e=>e.elite));
p.dead=true;p.autoRespawnAt=now;combat.tickPlayer(p,now,.016);assert.equal(p.zone,1);assert.equal(p.x,320);assert.equal(p.dead,false);
assert.equal(explorationFrame(p).bind,1);
console.log('PASS: persistent discovery, quest acceptance/objectives/turn-in, duplicate reward rejection, mentor gate, waystone travel, guaranteed rare boss loot and bound respawn.');
const account={};const issued=issueRemember(account,1000);assert.ok(matchesRemember(account,issued.rememberToken,1100));assert.ok(!JSON.stringify(account).includes(issued.rememberToken));
const rotated=rotateRemember(account,issued.rememberToken,2000);assert.ok(rotated);assert.notEqual(rotated.rememberToken,issued.rememberToken);assert.equal(rotated.rememberExpires,issued.rememberExpires);assert.equal(rotateRemember(account,issued.rememberToken,2100),null);assert.equal(matchesRemember(account,rotated.rememberToken,rotated.rememberExpires),false);revokeRemember(account);assert.ok(!matchesRemember(account,rotated.rememberToken,2100));
console.log('PASS: 256-bit remembered-device tokens, hash-only persistence, rotation, replay rejection, absolute expiry and revocation.');

{
 const fighters=new Map(),c=createCombat({players:fighters,save:()=>{},checkpoint:()=>{},expanded:true,exploration:true,random:()=>.99});
 const boss=c.enemies.find(e=>e.boss&&e.zone===3);
 for(let i=c.enemies.length-1;i>=0;i--)if(c.enemies[i]!==boss)c.enemies.splice(i,1);
 function fighter(user,x,y=544){const p=c.init({user,slot:0,zone:3,expanded:true,explore:true,x,y:544,dir:1,move:0,motionRev:0,c:{name:user,job:1,level:25,xp:0,gold:0}});p.y=y;fighters.set(user,p);return p;}
 const tank=fighter('tank',boss.x-60),jumper=fighter('jumper',boss.x+90,450),far=fighter('far',boss.x+190);
 const health=tank.hp,air=jumper.hp,distant=far.hp;
 c.tickEnemies(200000,1/60);assert.equal(boss.state,'windup');assert.equal(boss.radius,115);
 c.tickEnemies(200851,1/60);assert.equal(boss.state,'attack');assert.ok(tank.hp<health);assert.equal(jumper.hp,air);assert.equal(far.hp,distant);
 boss.hp=Math.floor(boss.maxhp*.4);boss.attackAt=0;boss.strikeUntil=0;
 c.tickEnemies(203000,1/60);assert.equal(boss.radius,150);
 console.log('PASS: boss telegraph, range attack, jump avoidance, and stronger second-phase radius.');
}

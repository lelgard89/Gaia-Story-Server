import assert from 'node:assert/strict';
import {createCombat,REGIONAL_SPECIES} from './combat.mjs';
import {ZONES,portalList} from './progression.mjs';
import {MAPS,NPCS,QUESTS,LANDMARKS,ensureExplore,explorationFrame,physicsStep,jump,tutorialMotion,tickDiscovery,killProgress,questCount,resetVertical} from './exploration.mjs';

assert.equal(ZONES.length,16);assert.equal(QUESTS.length,74);assert.equal(NPCS.length,42);
assert.deepEqual(ZONES.slice(5,11).map(z=>z.spawns.length),[15,25,30,35,40,45]);
assert.ok(ZONES.slice(5,11).every((z,i)=>new Set(REGIONAL_SPECIES[i]).size===3));
for(const [i,map] of MAPS.entries()){
 assert.equal(map.width,ZONES[i].width);
 for(const c of map.climbers){
  assert.equal(map.platforms[c.topId][2],c.top);assert.equal(map.platforms[c.bottomId][2],c.bottom);
  for(const id of [c.topId,c.bottomId])assert.ok(c.x>=map.platforms[id][0]&&c.x<=map.platforms[id][1]);
 }
}
const old={level:8,exploration:{bind:1,discovered:[true,true,false,false,false],quests:Array.from({length:9},(_,i)=>({state:i===0?2:0,count:i===0?3:0}))}};
const migrated=ensureExplore(old);assert.equal(old.tutorial.status,'legacy');assert.equal(migrated.quests[0].state,2);assert.equal(migrated.quests.length,74);assert.equal(migrated.discovered.length,16);assert.equal(migrated.bind,1);assert.equal(migrated.discovered[1],true);
const players=new Map();let now=100000,saves=0;
const combat=createCombat({players,save:()=>saves++,checkpoint:()=>{},expanded:true,exploration:true,random:()=>.99});
const add=(user,zone=5,active=true)=>{const p=combat.init({user,slot:0,zone,expanded:true,explore:true,x:320,dir:1,move:0,interest:true,motionRev:0,c:{name:user,job:1,level:1,xp:0,gold:0,tutorial:{status:active?'active':'legacy'}}});players.set(user,p);return p;};
function where(p,x,zone=p.zone){p.zone=zone;p.x=x;resetVertical(p);}
function act(p,action,id=0){now+=500;combat.apply(p,{rpg:{action,id}},now);}
const t=add('student');assert.equal(t.c.exploration.bind,5);assert.equal(explorationFrame(t).tutorial,'active');
act(t,'travel',0);assert.equal(t.zone,5);act(t,'fast',0);assert.equal(t.zone,5);
where(t,760);act(t,'questAccept',10);assert.equal(t.c.exploration.quests[10].state,0);
where(t,480);act(t,'questAccept',9);assert.equal(t.c.exploration.quests[9].state,1);
act(t,'questTurnIn',9);assert.equal(t.c.exploration.quests[9].state,1);
for(let n=0;n<31;n++){t.x+=5;physicsStep(t,1/60);tutorialMotion(t,5,false,null,()=>saves++,()=>{});}
assert.ok(t.c.exploration.quests[9].flags&1);
assert.ok(jump(t));tutorialMotion(t,0,true,null,()=>saves++,()=>{});
for(let n=0;n<65;n++)physicsStep(t,1/60);
const ladder=MAPS[5].climbers[0],rope=MAPS[5].climbers[1];
for(const c of [ladder,rope]){
 t.x=c.x;t.y=c.bottom;t.foot=c.bottomId;t.vertical=-1;t.vy=0;t.climb=-1;t.climbLock=0;
 for(let n=0;n<60;n++){const before=t.climb>=0?MAPS[5].climbers[t.climb]:null;physicsStep(t,1/60);tutorialMotion(t,0,false,before,()=>saves++,()=>{});}
 assert.equal(t.foot,c.topId);
}
assert.equal(t.c.exploration.quests[9].count,4);
const persisted=JSON.parse(JSON.stringify(t.c));assert.equal(ensureExplore(persisted).quests[9].flags,15);
where(t,480);act(t,'questTurnIn',9);assert.equal(t.c.exploration.quests[9].state,2);
where(t,760);act(t,'questAccept',10);
const training=combat.enemies.filter(e=>e.zone===5);
for(const e of training.slice(0,3)){where(t,e.x-40);t.dir=1;e.hp=1;now+=1000;combat.apply(t,{attack:true},now);assert.equal(e.hp,0);}
assert.equal(t.c.exploration.quests[10].count,3);
where(t,760);act(t,'questTurnIn',10);act(t,'questAccept',11);
for(const e of training.slice(0,2)){where(t,e.x);now+=1000;combat.apply(t,{pickup:true},now);}
assert.equal(t.c.exploration.quests[11].count,2);
where(t,760);act(t,'questTurnIn',11);where(t,1040);act(t,'questAccept',12);act(t,'equip',30);assert.equal(t.c.exploration.quests[12].count,1);act(t,'questTurnIn',12);
act(t,'questAccept',13);now+=1000;combat.apply(t,{skill:0},now);assert.equal(t.c.exploration.quests[13].count,1);act(t,'questTurnIn',13);
where(t,1320);act(t,'questAccept',14);const gold=t.c.gold,health=t.c.rpg.inventory[80];act(t,'questTurnIn',14);assert.equal(t.zone,0);assert.equal(t.c.tutorial.status,'graduated');assert.equal(t.c.gold,gold+40);assert.equal(t.c.rpg.inventory[80],health+3);assert.equal(t.c.exploration.bind,0);
where(t,1320,5);act(t,'questTurnIn',14);assert.equal(t.c.gold,gold+40);
const skip=add('skip');where(skip,1000);act(skip,'tutorialSkip',6);assert.equal(skip.zone,5);where(skip,480);act(skip,'tutorialSkip',6);assert.equal(skip.zone,0);assert.equal(skip.c.tutorial.status,'skipped');assert.equal(skip.c.gold,0);
const death=add('death');death.dead=true;death.autoRespawnAt=now;combat.tickPlayer(death,now,.016);assert.equal(death.zone,5);assert.equal(death.x,320);
console.log('PASS: complete six-quest academy, authentic traversal flags, combat and pickup counts, equip and cast events, graduation and reward idempotence, guarded skip, persistence, tutorial respawn.');
const hero=add('hero',1,false);hero.c.level=30;hero.x=3200;act(hero,'travel',6);assert.equal(hero.zone,6);assert.equal(hero.x,240);
where(hero,105);act(hero,'travel',1);assert.equal(hero.zone,1);assert.equal(hero.x,3335);
where(hero,3200);hero.c.level=1;act(hero,'travel',6);assert.equal(hero.zone,1);hero.c.level=30;act(hero,'travel',6);assert.equal(hero.zone,6);
where(hero,480);act(hero,'questAccept',15);for(let i=0;i<6;i++)killProgress(hero,{zone:6});act(hero,'questTurnIn',15);act(hero,'questAccept',16);
const l=LANDMARKS[0];where(hero,l.x);hero.y=l.y;assert.ok(tickDiscovery(hero,()=>saves++,()=>{}));assert.equal(questCount(hero.c,QUESTS[16]),1);where(hero,480);act(hero,'questTurnIn',16);assert.equal(hero.c.exploration.quests[16].state,2);
where(hero,480,0);hero.c.exploration.quests[0].state=2;act(hero,'questAccept',25);for(let i=0;i<5;i++)killProgress(hero,{zone:0});act(hero,'questTurnIn',25);const before=hero.c.gold;act(hero,'questAccept',25);act(hero,'questTurnIn',25);assert.equal(hero.c.gold,before);hero.c.exploration.dailyDate='2000-01-01';assert.equal(ensureExplore(hero.c).quests[25].state,0);
where(hero,850,1);act(hero,'questAccept',26);act(hero,'train',0);assert.equal(hero.c.exploration.quests[26].count,1);act(hero,'questTurnIn',26);assert.equal(hero.c.exploration.quests[26].state,2);
where(hero,240,10);const view=combat.snapshot(hero.user,now);assert.ok(view.enemies.length>0&&view.enemies.length<ZONES[10].spawns.length);assert.ok(view.enemies.every(e=>Math.abs(e.x-hero.x)<=1700));
assert.ok(saves>15);console.log('PASS: retained migration, branch portal/level checks, hidden landmark, daily reset, class quest, and nearby enemy snapshot culling.');

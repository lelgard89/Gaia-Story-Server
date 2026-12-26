import assert from 'node:assert/strict';
import {createCombat} from './combat.mjs';
import {MAPS,NPCS,QUESTS,LANDMARKS,CAMPS,ensureExplore,physicsStep,questCount,killProgress,tickDiscovery,resetVertical} from './exploration.mjs';
import {ZONES} from './world.mjs';
import {ensureProgress,derive,talentPoints,advancementLevel,rpgFrame,TALENTS} from './progression.mjs';
const players=new Map(),combat=createCombat({players,save:()=>{},checkpoint:()=>{},expanded:true,exploration:true,random:()=>.99});
let now=100000;
const add=(user,job,level,zone=1,extra={})=>{const p=combat.init({user,slot:0,zone,expanded:true,explore:true,interest:true,x:850,dir:1,move:0,motionRev:0,c:{name:user,job,level,xp:0,gold:0,...extra}});players.set(user,p);return p;};
const act=(p,action,id=0)=>combat.apply(p,{rpg:{action,id}},now+=500);
const p=add('new',0,1,5,{classPath:'v26',tutorial:{status:'active',autoGuide:true}});
assert.equal(ensureExplore(p.c).quests[9].state,1);assert.equal(p.c.job,0);
assert.equal(talentPoints(p.c),0);act(p,'talent',0);assert.equal(p.c.rpg.talents[0],0);
p.c.level=19;p.zone=1;p.x=850;
act(p,'class',1);assert.equal(p.c.job,0);
act(p,'advance');assert.equal(p.c.rpg.tier,0);
p.c.level=20;act(p,'class',1);assert.equal(p.c.job,0,'active tutorial must block class even at level 20');
p.c.tutorial.status='graduated';p.x=480;act(p,'class',1);assert.equal(p.c.job,0,'mentor distance gate');
p.x=850;
const base=derive(p.c);
act(p,'talent',1);assert.equal(p.c.rpg.talents[1],0,'dependency gate');
act(p,'talent',0);assert.equal(p.c.rpg.talents[0],1);assert.equal(derive(p.c).atk,base.atk+2);
act(p,'talent',1);assert.equal(derive(p.c).atk,base.atk+5);
act(p,'talent',4);assert.equal(derive(p.c).hp,base.hp+10);
act(p,'talent',5);assert.equal(derive(p.c).armor,base.armor+2);
act(p,'talent',5);assert.equal(talentPoints(p.c),0);
act(p,'talent',6);assert.equal(p.c.rpg.talents[6],0,'point budget');
const talents=[...p.c.rpg.talents];act(p,'class',3);assert.equal(p.c.job,3);assert.equal(p.c.rpg.tier,0);assert.deepEqual(p.c.rpg.talents,talents);
assert.equal(advancementLevel(p.c),30);p.c.level=29;act(p,'advance');assert.equal(p.c.rpg.tier,0);
p.c.level=30;act(p,'advance');assert.equal(p.c.rpg.tier,1);assert.equal(p.c.rpg.ranks[4],1);
p.c.level=49;act(p,'advance');assert.equal(p.c.rpg.tier,1);p.c.level=50;act(p,'advance');assert.equal(p.c.rpg.tier,2);assert.equal(p.c.rpg.ranks[5],1);
act(p,'class',4);assert.equal(p.c.job,3,'cannot switch a permanent class');
act(p,'talent',0);act(p,'talent',0);act(p,'talent',0);assert.equal(p.c.rpg.talents[0],3,'talent cap');
const saved=JSON.parse(JSON.stringify(p.c)),savedTalents=JSON.stringify(saved.rpg.talents);ensureProgress(saved);
assert.equal(JSON.stringify(saved.rpg.talents),savedTalents);assert.deepEqual(rpgFrame({c:saved}).talents,saved.rpg.talents);
const old=add('existing',2,10);delete old.c.rpg.talents;const prior=JSON.parse(JSON.stringify(old.c.rpg));ensureProgress(old.c);assert.deepEqual(old.c.rpg.talents,Array(TALENTS.length).fill(0));assert.deepEqual(old.c.rpg.gear,prior.gear);
assert.equal(advancementLevel(old.c),10);act(old,'advance');assert.equal(old.c.rpg.tier,1);
console.log('PASS: automatic academy enrollment, mandatory Wanderer until graduated and level 20, mentor gate, permanent class, talent prerequisites/points/ranks/stats/persistence, v26 advancement and existing-class migration.');
assert.equal(CAMPS.length,10);assert.equal(QUESTS.length,74);assert.equal(LANDMARKS.length,15);
for(const [zone,m] of MAPS.entries()){
 if(zone>=11)continue;
 assert.ok(m.platforms.length>m.basePlatformCount,'each map adds a route');
 const start=m.basePlatformCount,added=m.climbers.slice(start-1);
 for(const c of added){
  const q={explore:true,zone,x:c.x,y:c.bottom,foot:c.bottomId,vy:0,climb:-1,climbLock:0,move:0,vertical:-1};
  for(let i=0;i<90;i++)physicsStep(q,1/60);
  assert.equal(q.foot,c.topId,'new route reachable in '+ZONES[zone].name);
  assert.equal(q.y,c.top);
 }
}
const hero=add('explorer',1,50);
for(const camp of CAMPS){
 const npc=NPCS.find(n=>n.zone===camp.zone&&n.name===camp.keeper),l=LANDMARKS[camp.landmark],q=QUESTS.find(q=>q.npc===npc.id&&q.kind==='landmark'),next=QUESTS[q.id+1];
 hero.zone=camp.zone;hero.x=npc.x;resetVertical(hero);act(hero,'questAccept',q.id);assert.equal(hero.c.exploration.quests[q.id].state,1);
 hero.x=l.x;hero.y=l.y;assert.ok(tickDiscovery(hero,()=>{},()=>{}));assert.equal(questCount(hero.c,q),1);
 hero.x=npc.x;resetVertical(hero);act(hero,'questTurnIn',q.id);assert.equal(hero.c.exploration.quests[q.id].state,2);
 act(hero,'questAccept',next.id);assert.equal(hero.c.exploration.quests[next.id].state,1);
 if(next.kind==='kill')for(let i=0;i<next.need;i++)killProgress(hero,{zone:camp.zone});
 else hero.c.exploration.discovered[2]=true;
 assert.equal(questCount(hero.c,next),next.need);act(hero,'questTurnIn',next.id);assert.equal(hero.c.exploration.quests[next.id].state,2);
 if(next.daily){const gold=hero.c.gold;act(hero,'questTurnIn',next.id);assert.equal(hero.c.gold,gold);}
}
hero.c.exploration.dailyDate='2000-01-01';ensureExplore(hero.c);
for(const q of QUESTS.filter(q=>q.daily))assert.equal(hero.c.exploration.quests[q.id].state,0);
assert.equal(combat.enemies.filter(e=>!e.dummy).length,384);
console.log('PASS: every new platform route is climbable, all ten camp discoveries and associated quests complete, daily resets and no double rewards; 384 server-owned enemies and bosses.');

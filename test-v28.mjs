import assert from 'node:assert/strict';
import {createCombat} from './combat.mjs';
import {ensureProgress,displayTitle,talentPoints,unlocked,portalList} from './progression.mjs';
import {MAPS,ACADEMY,QUESTS,ensureExplore,explorationFrame,physicsStep,jump,tutorialMotion,resetVertical,respawnPoint} from './exploration.mjs';
const players=new Map(),combat=createCombat({players,save(){},checkpoint(){},expanded:true,exploration:true,random:()=>.99});let now=100000;
const create=(name)=>{const c={name,job:0,origin:'v28',classPath:'v26',level:1,xp:0,gold:0,tutorial:{status:'active',journey:28,stage:1,autoGuide:true}};ensureProgress(c);const p=combat.init({user:name,c,slot:0,zone:11,expanded:true,explore:true,x:320,dir:1,move:0,motionRev:0});players.set(name,p);return p;};
const p=create('student'),state=()=>ensureExplore(p.c);
function act(action,id){combat.apply(p,{rpg:{action,id}},now+=500);}
function where(x){p.x=x;resetVertical(p);p.dir=1;p.move=0;}
function finish(id){where(480);act('questTurnIn',id);assert.equal(state().quests[id].state,2,'quest '+id);}
function kill(e){where(e.x-40);while(e.hp>0){combat.apply(p,{attack:true},now+=600);}assert.equal(e.hp,0);}
function stage(n){assert.equal(p.c.level,n);assert.equal(p.zone,10+n);assert.equal(p.c.tutorial.stage,n);assert.equal(state().bind,p.zone);assert.equal(respawnPoint(p).zone,p.zone);assert.equal(explorationFrame(p).academyStage,n);assert.equal(p.c.xp,0);assert.deepEqual(portalList(p.zone),[]);const c=JSON.parse(JSON.stringify(p.c));assert.equal(ensureExplore(c).bind,p.zone);assert.equal(c.tutorial.stage,n);}
assert.equal(p.hp,100);assert.equal(p.mp,30);assert.equal(p.c.gold,0);assert.equal(displayTitle(p.c),'');assert.equal(p.c.rpg.inventory.reduce((a,b)=>a+b,0),2);assert.equal(p.c.rpg.gear.filter(x=>x>=0).length,2);assert.deepEqual(p.c.rpg.ranks,[0,0,0,0,0,0]);assert.equal(talentPoints(p.c),0);assert.equal(unlocked(p.c,0),false);
stage(1);act('train',0);assert.equal(p.c.rpg.ranks[0],0);act('travel',0);act('fast',12);assert.equal(p.zone,11);where(480);act('questTurnIn',66);assert.equal(p.zone,11);act('questTurnIn',73);assert.equal(p.zone,11);
for(let i=0;i<31;i++){p.x+=5;physicsStep(p,1/60);tutorialMotion(p,5,false,null,()=>{},()=>{});}
assert.ok(jump(p));tutorialMotion(p,0,true,null,()=>{},()=>{});
for(const cl of MAPS[11].climbers.slice(0,2)){
 p.x=cl.x;p.y=cl.bottom;p.foot=cl.bottomId;p.vertical=-1;p.vy=0;p.climb=-1;p.climbLock=0;
 for(let i=0;i<60;i++){const c=p.climb>=0?MAPS[11].climbers[p.climb]:null;physicsStep(p,1/60);tutorialMotion(p,0,false,c,()=>{},()=>{});}
 assert.equal(p.foot,cl.topId);
}
assert.equal(state().quests[66].count,4);finish(66);stage(2);assert.equal(p.c.rpg.ranks[0],1);
const training=combat.enemies.filter(e=>e.zone===12);
for(const e of training.slice(0,3))kill(e);assert.equal(p.c.xp,0);assert.equal(p.c.level,2);
finish(67);where(480);combat.apply(p,{skill:0},now+=2000);assert.equal(state().quests[68].count,0);
where(training[3].x-40);combat.apply(p,{skill:0},now+=2000);assert.equal(state().quests[68].count,1);finish(68);stage(3);assert.equal(p.c.rpg.inventory[30],1);
where(800);const money=p.c.gold;act('buy',80);assert.equal(p.c.gold,money-12);act('buy',30);assert.equal(p.c.gold,money-12);
where(480);act('equip',30);assert.equal(state().quests[69].count,1);finish(69);stage(4);assert.equal(p.c.rpg.gear[0],30);
const meadow=combat.enemies.filter(e=>e.zone===14);for(const e of meadow.slice(0,3))kill(e);finish(70);
for(const e of meadow.slice(0,2)){where(e.x);combat.apply(p,{pickup:true},now+=600);}
assert.equal(state().quests[71].count,2);finish(71);const before=p.c.rpg.inventory[80],material=p.c.loot[0];finish(72);stage(5);assert.equal(p.c.rpg.inventory[80],before+2);assert.equal(p.c.loot[0],material-2);
const boss=combat.enemies.find(e=>e.zone===15&&e.boss);assert.ok(boss);kill(boss);finish(73);assert.equal(p.zone,0);assert.equal(p.c.level,5);assert.equal(p.c.tutorial.status,'graduated');assert.equal(p.c.rpg.titleId,1);assert.equal(displayTitle(p.c),'Sanctuary Graduate');assert.deepEqual(p.c.rpg.ranks.slice(0,4),[1,1,1,1]);assert.equal(state().bind,0);const g=p.c.gold;act('questTurnIn',73);assert.equal(p.c.gold,g);act('fast',11);assert.equal(p.zone,0);
const skip=create('skip');skip.x=480;combat.apply(skip,{rpg:{action:'tutorialSkip',id:6}},now+=700);assert.equal(skip.zone,0);assert.equal(skip.c.level,1);assert.equal(skip.c.gold,0);assert.equal(skip.c.rpg.inventory[80],2);
const old={name:'Old',job:1,level:20,xp:2,gold:12,tutorial:{status:'active',autoGuide:true}};ensureProgress(old);const oldGear=JSON.stringify(old.rpg);ensureExplore(old);assert.equal(old.exploration.bind,5);assert.equal(JSON.stringify(old.rpg),oldGear);assert.equal(old.exploration.quests[9].state,1);assert.equal(old.exploration.quests[66].state,0);
console.log('PASS: all five separate academy maps; fresh 100 HP/30 MP, zero gold, two tonics, basic gear/ranks/title; genuine walk/jump/climb, attack/cast/loot/equip/merchant/craft/boss progression, exact stage levels, anti-bypass, skip, graduation, persisted stages, legacy save compatibility.');

import assert from 'node:assert/strict';
import {ensureProgress,skillRank,unlocked,rankCap,points,rpgFrame,applyRpg,syncStarterSkills,SKILL_RULES_VERSION} from './progression.mjs';
import {createCombat} from './combat.mjs';
const players=new Map(),combat=createCombat({players,save(){},checkpoint(){},expanded:true,exploration:true,random:()=>.99});
function hero(name,job,level,extra={}){
 const c={name,job,level,origin:'v28',classPath:'v26',xp:0,gold:1000,tutorial:{status:'graduated'},...extra};
 ensureProgress(c);
 const p=combat.init({user:name,c,expanded:true,explore:true,zone:1,x:850,y:544,dir:1,move:0,motionRev:0});players.set(name,p);return p;
}
let now=100000;const act=(p,action,id)=>combat.apply(p,{rpg:{action,id}},now+=1000);
const novice=hero('New',0,1);const c=novice.c;
assert.deepEqual(c.rpg.ranks,[0,0,0,0,0,0]);assert.deepEqual(rpgFrame(novice).skillUnlockLevels,[2,-1,4,-1,-1,-1,-1]);assert.equal(SKILL_RULES_VERSION,3);
c.level=2;syncStarterSkills(c);assert.equal(skillRank(c,0),1);assert.equal(rankCap(c,0),1);act(novice,'train',0);assert.equal(skillRank(c,0),1);assert.equal(unlocked(c,2),false);
c.level=4;syncStarterSkills(c);assert.deepEqual(c.rpg.ranks,[1,0,1,0,0,0]);
for(const id of [1,3,4,5,6]){
 c.rpg.ranks[id]=5; // malicious/incompatible stale ranks must not authorize a cast.
 assert.equal(skillRank(c,id),0);assert.equal(unlocked(c,id),false);
 novice.mp=100;const oldMP=novice.mp;combat.apply(novice,{skill:id},now+=10000);assert.equal(novice.mp,oldMP);assert.notEqual(novice.attackSkill,id);
 act(novice,'train',id);assert.equal(skillRank(c,id),0);
}
c.level=6;act(novice,'train',0);assert.equal(skillRank(c,0),2);assert.equal(rankCap(c,0),2);
c.level=19;act(novice,'class',2);assert.equal(c.job,0);
const old=hero('ExistingWanderer',0,19);old.c.rpg.ranks=[3,4,2,5,2,1];
const original=old.c.rpg.gear.slice();ensureProgress(old.c);
assert.deepEqual(old.c.rpg.ranks.slice(0,6),[3,0,2,0,0,0]);assert.equal(points(old.c),15);assert.deepEqual(old.c.rpg.gear,original);
const saved=JSON.parse(JSON.stringify(old.c));ensureProgress(saved);assert.deepEqual(saved.rpg.ranks,old.c.rpg.ranks);
c.level=20;act(novice,'class',2);assert.equal(c.job,2);assert.deepEqual(c.rpg.ranks.slice(0,6),[1,1,0,0,0,0]);
assert.equal(skillRank(c,2),0);c.level=22;assert.equal(skillRank(c,2),1);assert.equal(skillRank(c,3),0);c.level=25;assert.equal(skillRank(c,3),1);
c.level=30;act(novice,'advance',0);assert.equal(skillRank(c,4),1);c.level=50;act(novice,'advance',0);assert.equal(skillRank(c,5),1);
const classed=hero('ExistingClass',3,20);classed.c.rpg.ranks=[4,3,2,1,0,0];ensureProgress(classed.c);assert.deepEqual(classed.c.rpg.ranks,[4,3,2,1,0,0]);
console.log('PASS: strict Wanderer unlocks and rank limits, rejection of forged removed abilities, refunded removed investments, permanent class gate, 20/22/25 skill progression, advancement, existing-class preservation and idempotent persistence.');

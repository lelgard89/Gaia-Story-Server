import assert from 'node:assert/strict';
import {ITEMS} from './catalog.mjs';
import {rewardCandidates,weightedReward,modernLoot,ensureProgress,usable,addReward} from './progression.mjs';
import {createCombat} from './combat.mjs';
const char=(job,level,extras={})=>{const c={name:'Tester',job,level,xp:0,gold:0,origin:'v28',tutorial:{status:'graduated'},...extras};ensureProgress(c);return c;};
let cases=0;
for(let job=0;job<=5;job++)for(const level of [5,10,20,25,49,50,90,150,200]){
 const c=char(job,level);assert.equal(modernLoot(c),true);
 for(const enemy of [1,5,10,25,50,90,150,200]){
  const pool=rewardCandidates(c,{level:enemy});assert.ok(pool.length>0);
  for(const {d,i,weight} of pool){assert.ok(usable(c,i));assert.ok(d.lv<=Math.min(level,enemy+5));assert.ok(weight>0);}
  for(let roll=0;roll<100;roll++){const p=weightedReward(pool,()=>roll/100);assert.ok(pool.includes(p));}
  cases++;
 }
}
const c=char(1,25),pool=rewardCandidates(c,{level:25});
const highest=pool.filter(o=>o.d.lv===25).reduce((a,o)=>a+o.weight,0);
const lower=pool.filter(o=>o.d.lv<25).reduce((a,o)=>a+o.weight,0);assert.ok(highest>lower*2);
const choice=weightedReward(pool,()=>.5);c.rpg.inventory[choice.i]=99;assert.ok(!rewardCandidates(c,{level:25}).some(o=>o.i===choice.i));
assert.equal(modernLoot(char(0,2,{tutorial:{status:'active',journey:28}})),false);
assert.equal(modernLoot(char(1,25,{origin:'legacy'})),false);
const m=char(1,25);const old=m.rpg.inventory.reduce((n,x)=>n+x,0);assert.ok(addReward({c:m},{level:25},()=>.1));assert.equal(m.rpg.inventory.reduce((n,x)=>n+x,0),old+1);
console.log('PASS: '+cases+' class/player/enemy level combinations, weighted appropriate-tier upgrades, compatible equipment only, full-stack exclusion, existing probabilities and legacy/academy protection.');
{
 const players=new Map(),combat=createCombat({players,save(){},checkpoint(){},random:()=>.99});
 const add=(name,x)=>{const p=combat.init({user:name,slot:0,c:{name,job:0,level:1,xp:0,gold:0},x,y:544,dir:1,move:0,vy:0});players.set(name,p);return p;};
 const a=add('a',760),b=add('b',780),e=combat.enemies[0],now=100000;
 // Only one monster is active for this deterministic fixture.
 for(let i=combat.enemies.length-1;i>=1;i--)combat.enemies.splice(i,1);
 combat.tickEnemies(now,1/60);assert.equal(e.state,'windup');assert.equal(e.target,'a:0');
 const f=combat.snapshot('a',now);assert.equal(f.enemies[0].windupIn,320);assert.equal(f.enemies[0].windupDuration,320);
 b.dir=-1;combat.apply(b,{attack:true},now+100);assert.equal(e.target,'a:0');assert.equal(e.windupUntil,now+320);
 a.x=1300;const hp=b.hp;combat.tickEnemies(now+321,1/60);assert.equal(a.hp,100);assert.equal(b.hp,hp);
 assert.ok(combat.snapshot('b',now+321).events.some(x=>x.kind==='monsterAttack'));
 console.log('PASS: authoritative windup timer, no retarget on a second attacker, dodging a telegraphed attack does not transfer damage to another player.');
}

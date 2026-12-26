import assert from 'node:assert/strict';
import {SKILLS,rankedSkill,createCombat} from './combat.mjs';
import {SPECIALIZATIONS} from './mastery.mjs';
import {ensureProgress,rankCap,skillRank,nextRankLevel,points,rpgFrame,SKILL_RULES_VERSION} from './progression.mjs';
const players=new Map();
const combat=createCombat({players,save(){},checkpoint(){},expanded:true,exploration:true,random:()=>.99});
let clock=100000,checks=0,casts=0;
function hero(job,level,extra={}){
 const name='Hero'+players.size,c={name,job,level,origin:'v28',classPath:'v26',xp:0,gold:500,tutorial:{status:'graduated'},...extra};
 ensureProgress(c);
 const p=combat.init({user:name,slot:0,c,expanded:true,explore:true,zone:1,x:850,y:544,dir:1,move:0,motionRev:0});
 players.set(name,p);return p;
}
function act(p,action,id){combat.apply(p,{rpg:{action,id}},clock+=1000);}
assert.equal(SKILL_RULES_VERSION,3);
for(let job=1;job<=5;job++){
 const p=hero(0,20),c=p.c;
 // Class choice is still authoritative and only available with the mentor.
 act(p,'class',job);assert.equal(c.job,job);
 assert.deepEqual(c.rpg.ranks,[1,1,0,0,0,0]);
 for(const [id,lv] of [20,20,22,25,30,50].entries()){
  const q=hero(0,20),a=q.c;act(q,'class',job);
  if(id>=4){a.level=30;act(q,'advance',0);if(id===5){a.level=50;act(q,'advance',0);}}
  a.level=lv;assert.equal(skillRank(a,id),1);
  for(let rank=1;rank<=5;rank++){
   const gate=lv+(rank-1)*4;
   a.level=gate;assert.equal(rankCap(a,id),rank);
   const before=points(a);act(q,'train',id);
   assert.equal(skillRank(a,id),rank,'Cannot buy a rank before its milestone');
   assert.equal(points(a),before);
   assert.equal(nextRankLevel(a,id),rank===5?-1:gate+4);
   assert.equal(rpgFrame(q).skillNextLevels[id],rank===5?-1:gate+4);
   if(rank<5){
    a.level=gate+4;assert.equal(rankCap(a,id),rank+1);
    act(q,'train',id);assert.equal(skillRank(a,id),rank+1);
    assert.equal(points(a),a.level-1-rank);
   }
   checks++;
  }
  const saved=JSON.parse(JSON.stringify(a));ensureProgress(saved);assert.deepEqual(saved.rpg.ranks,a.rpg.ranks);
 }
}
const legacy=hero(1,20,{origin:'legacy',classPath:'legacy'});legacy.c.rpg.ranks=[5,4,3,2,0,0];
const old=JSON.parse(JSON.stringify(legacy.c));ensureProgress(old);assert.deepEqual(old.rpg.ranks,legacy.c.rpg.ranks);assert.equal(rankCap(old,0),5);assert.equal(rankCap(old,1),4);assert.equal(points(old),9);
act(legacy,'train',1);assert.equal(legacy.c.rpg.ranks[1],4);
const novice=hero(0,1);assert.equal(skillRank(novice.c,0),0);assert.equal(nextRankLevel(novice.c,0),2);novice.c.level=6;act(novice,'train',0);assert.equal(skillRank(novice.c,0),2);
for(const id of [1,3,4,5,6])assert.equal(skillRank(novice.c,id),0);
const academy=hero(0,15,{tutorial:{status:'active',journey:28,stage:1}});assert.equal(skillRank(academy.c,0),0);act(academy,'class',1);assert.equal(academy.c.job,0);

// Exact effect scaling. Verify all catalogue entries, not just four examples.
for(const list of SKILLS)for(const d of list){
 assert.deepEqual(rankedSkill(d,1),d);
 for(let n=1;n<=5;n++){
  const s=rankedSkill(d,n);
  assert.equal(s.power,Math.round(d.power*(1+(n-1)*.12)));
  for(const k of ['duration','ward','slow'])if(d[k])assert.equal(s[k],Math.round(d[k]*(1+(n-1)*.08)));
  if(d.poison)assert.equal(s.poison,Math.round(d.poison*(1+(n-1)*.12)));
  for(const k of ['cost','cd','range','targets','hits','combo','finisher'])assert.equal(s[k],d[k]);
 }
}
for(const {skill} of SPECIALIZATIONS)for(let r=0;r<=3;r++){
 assert.equal(rankedSkill(skill,1,r).power,Math.round(skill.power*(1+r*.15)));
 for(const k of ['cost','cd','range','ward','slow','poison'])assert.equal(rankedSkill(skill,1,r)[k],skill[k]);
}
// Verify server-side casts use the actual scaled effects, including zero-power
// support skills. The realm never accepts effect durations from a client.
for(const [job,id] of [[1,3],[3,3],[5,2],[1,2],[2,1],[2,3],[4,2],[5,1],[0,2]]){
 const p=hero(job,66);p.zone=0;p.x=720;p.y=544;p.c.rpg.ranks[id]=5;
 p.mp=100;p.hp=1;p.combo=4;
 const d=SKILLS[job][id],s=rankedSkill(d,5);
 const e=combat.enemies.find(e=>e.zone===0);
 e.x=730;e.y=544;e.hp=e.maxhp=100000;e.state='idle';e.poison=[];
 clock+=10000;
 combat.apply(p,{skill:id,power:999999,ward:9999999},clock);
 assert.equal(p.attackSkill,id);
 assert.equal(p.skillAt[id],clock+d.cd);
 if(d.kind==='buff')assert.equal(p.buffUntil,clock+s.duration);
 if(d.kind==='ward')assert.equal(p.wardUntil,clock+s.duration);
 if(d.ward)assert.equal(p.wardUntil,clock+s.ward);
 if(d.slow)assert.equal(e.slowUntil,clock+s.slow);
 if(d.poison)assert.equal(e.poison[0].power,s.poison);
 if(d.kind==='heal')assert.equal(p.hp,1+s.power);
 if(d.kind==='mana')assert.equal(p.mp,100-d.cost+s.power);
 casts++;
}
console.log('PASS: '+checks+' rank milestone cases across 5 classes and 30 class skills; no early training, exact points, grandfathered ranks, persistence, Wanderer/academy restrictions. All 36 skill and 15 signature profiles verified, '+casts+' authoritative scaled-effect casts.');

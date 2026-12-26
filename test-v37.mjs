import assert from 'node:assert/strict';
import {SKILL_RULES_VERSION,CLASS_TALENTS,RESOURCE_PROFILES,resourceProfile,ensureProgress,derive,points,talentPoints,rankCap,rpgFrame,validCommand} from './progression.mjs';
import {signature,specPoints} from './mastery.mjs';
import {createCombat,experienceMultiplier,SKILLS} from './combat.mjs';
import {ensureExplore,QUESTS} from './exploration.mjs';
const players=new Map(),combat=createCombat({players,save(){},checkpoint(){},expanded:true,exploration:true,random:()=>.99});
let clock=100000,passed=0;
function hero(job,level,extra={}){
 const name='Hero'+players.size,c={name,job,level,xp:0,gold:500,origin:'v28',classPath:'v26',tutorial:{status:'graduated'},...extra};
 ensureProgress(c);const p=combat.init({user:name,slot:0,c,expanded:true,explore:true,zone:1,x:850,y:544,dir:1,move:0,motionRev:0});
 players.set(name,p);return p;
}
function act(p,action,id=0){combat.apply(p,{rpg:{action,id}},clock+=1000);}
assert.equal(SKILL_RULES_VERSION,3);
for(let job=1;job<=5;job++){
 const p=hero(0,20),c=p.c;act(p,'class',job);assert.equal(c.job,job);
 assert.deepEqual(c.rpg.classTalents,[0,0,0,0]);
 const before=derive(c),tp=talentPoints(c);
 act(p,'talent',9);assert.equal(c.rpg.classTalents[1],0);assert.equal(talentPoints(c),tp);
 act(p,'talent',8);assert.equal(c.rpg.classTalents[0],1);
 assert.equal(talentPoints(c),tp-1);
 const t=CLASS_TALENTS[job][0];assert.ok(Math.abs(derive(c)[t.stat]-(before[t.stat]+t.bonus))<1e-8);
 act(p,'talent',9);assert.equal(c.rpg.classTalents[1],0);
 c.level=28;act(p,'talent',9);assert.equal(c.rpg.classTalents[1],1);
 act(p,'talent',11);assert.equal(c.rpg.classTalents[3],0);
 act(p,'talent',10);act(p,'talent',11);assert.equal(c.rpg.classTalents[3],1);
 act(p,'talent',0);assert.equal(c.rpg.talents[0],1);assert.equal(talentPoints(c),0);
 act(p,'talent',8);assert.equal(c.rpg.classTalents[0],1);
 act(p,'talent',12);assert.equal(c.rpg.classTalents.length,4);
 const saved=JSON.parse(JSON.stringify(c));ensureProgress(saved);assert.deepEqual(saved.rpg.classTalents,c.rpg.classTalents);
 const frame=rpgFrame(p);assert.deepEqual(frame.classTalents,[1,1,1,1]);assert.deepEqual(frame.resourceProfile,RESOURCE_PROFILES[job]);
 // The resource behavior is not just a label: compare tick and basic hit.
 const profile=resourceProfile(c);p.mp=0;combat.tickPlayer(p,clock,1);assert.equal(p.mp,profile.regen);
 p.x=2280-30;p.y=544;p.dir=1;p.mp=0;combat.apply(p,{attack:true},clock+=1000);
 assert.equal(p.mp,profile.basic);assert.equal(p.practiceBasic,1);
 const ranks=c.rpg.classTalents.slice();act(p,'resetTalents');assert.deepEqual(c.rpg.classTalents,ranks);
 p.x=850;p.lastCombatAt=clock;act(p,'resetTalents');assert.deepEqual(c.rpg.classTalents,ranks);
 clock+=6000;act(p,'resetTalents');assert.deepEqual(c.rpg.classTalents,[0,0,0,0]);assert.equal(c.rpg.talents.reduce((sum,v)=>sum+v,0),0);assert.equal(talentPoints(c),5);
 passed++;
}
const legacy=hero(1,20,{origin:'legacy',classPath:'legacy'});assert.deepEqual(resourceProfile(legacy.c),RESOURCE_PROFILES[0]);
legacy.c.rpg.ranks=[5,4,3,2,0,0];const ranks=legacy.c.rpg.ranks.slice();act(legacy,'resetSkills');assert.deepEqual(legacy.c.rpg.ranks,ranks);
legacy.c.level=40;act(legacy,'resetSkills');assert.deepEqual(legacy.c.rpg.ranks,[1,1,1,1,0,0]);assert.equal(points(legacy.c),39);
const w=hero(0,19),rp=w.c.rpg;act(w,'talent',8);assert.deepEqual(rp.classTalents,[0,0,0,0]);
rp.ranks[0]=2;rp.ranks[2]=2;const b=points(w.c);act(w,'resetSkills');assert.equal(points(w.c),b+2);
const p=hero(1,50);act(p,'spec',0);assert.ok(signature(p.c));act(p,'specTrain',0);act(p,'specTrain',1);const oldSpec=p.c.rpg.spec,oldPP=specPoints(p.c);act(p,'resetSpec');assert.equal(p.c.rpg.spec,oldSpec);assert.deepEqual(p.c.rpg.specRanks,[0,0,0]);assert.equal(specPoints(p.c),oldPP+2);
assert.equal(validCommand({action:'resetSkills',id:0}),true);assert.equal(validCommand({action:'resetSpec',id:-1}),false);
const old=hero(2,45);delete old.c.rpg.classTalents;ensureProgress(old.c);assert.deepEqual(old.c.rpg.classTalents,[0,0,0,0]);
console.log('PASS: '+passed+' class branches with shared talent budgets, exact stat bonuses, prerequisites, level gates, persistence, all five real class resource profiles and mentor-only refunds. Protected grandfathered ranks and permanent specialization.');
// Practice targets are safe and never advance the academy spell lesson.
const student=hero(0,2,{tutorial:{status:'active',journey:28,stage:2,autoGuide:true}});
student.zone=12;student.x=980;student.y=544;student.dir=1;const q=ensureExplore(student.c);q.quests[68].state=1;
const before={xp:student.c.xp,gold:student.c.gold,level:student.c.level,loot:JSON.stringify(student.c.loot),quest:q.quests[68].count};
const dummy=combat.enemies.find(e=>e.dummy&&e.zone===12);assert.ok(dummy);const hp=dummy.hp;
for(let i=0;i<3;i++)combat.apply(student,{attack:true},clock+=1000);
student.mp=100;combat.apply(student,{skill:0},clock+=3000);
assert.equal(student.practiceBasic,3);assert.equal(student.practiceSkill,1);assert.equal(dummy.hp,hp);assert.equal(dummy.ledger.size,0);assert.equal(dummy.poison.length,0);
assert.equal(student.c.xp,before.xp);assert.equal(student.c.gold,before.gold);assert.equal(student.c.level,before.level);assert.equal(JSON.stringify(student.c.loot),before.loot);assert.equal(q.quests[68].count,before.quest);
const pHP=student.hp;combat.tickEnemies(clock+=8000,1/60);assert.equal(student.hp,pHP);assert.equal(dummy.x,dummy.home);
let f=combat.snapshot(student.user,clock);assert.ok(f.enemies.find(e=>e.dummy));assert.equal(f.combat.practiceBasic,3);assert.equal(f.combat.practiceSkill,1);
act(student,'resetSkills');assert.equal(student.c.tutorial.stage,2);
const real=combat.enemies.find(e=>e.zone===12&&!e.dummy);student.x=real.x-40;student.mp=100;combat.apply(student,{skill:0},clock+=5000);assert.ok(q.quests[68].count>=1,'real lesson still advances');
console.log('PASS: optional safe targets, three basic and one skill counter, true attack feedback, no XP/gold/loot/level or lesson-credit farming, real academy creature still progresses lesson.');
// Early-game XP changes are bounded and only apply to close-level modern Wanderers.
for(let lv=5;lv<20;lv++){
 const n=hero(0,lv);
 assert.equal(experienceMultiplier(n,{level:lv}),lv<15?1.50:1.40);
 assert.equal(experienceMultiplier(n,{level:lv-6}),1.25);
 assert.equal(experienceMultiplier(n,{level:lv+6}),1.25);
}
assert.equal(experienceMultiplier(hero(0,4),{level:4}),1.25);
assert.equal(experienceMultiplier(hero(0,20),{level:20}),1);
assert.equal(experienceMultiplier(hero(0,10,{origin:'legacy'}),{level:10}),1.25);
const leveling=hero(0,10);leveling.zone=7;const foe=combat.enemies.find(e=>e.zone===7);leveling.x=foe.x-30;leveling.y=foe.y;foe.hp=1;
combat.apply(leveling,{attack:true},clock+=1000);assert.equal(leveling.c.xp,Math.floor((25+(foe.level-1)*4)*1.50));
const buff=hero(1,50);buff.c.rpg.ranks[3]=5;buff.mp=100;combat.apply(buff,{skill:3},clock+=1000);f=combat.snapshot(buff.user,clock);assert.equal(f.combat.buffIn,10560);
const shield=hero(5,50);shield.c.rpg.ranks[2]=5;shield.mp=100;combat.apply(shield,{skill:2},clock+=1000);f=combat.snapshot(shield.user,clock);assert.equal(f.combat.wardIn,3300);
const mage=hero(2,40);mage.zone=0;mage.x=720;mage.y=544;mage.mp=100;mage.c.rpg.ranks[1]=5;
const foe2=combat.enemies.find(e=>e.zone===0);foe2.x=730;foe2.hp=100000;combat.apply(mage,{skill:1},clock+=1000);
f=combat.snapshot(mage.user,clock);assert.equal(f.enemies.find(e=>e.id===foe2.id).slowIn,3960);
console.log('PASS: 15-level XP pacing range and an actual kill reward; ranked buff, ward and enemy slow durations exposed in authenticated combat snapshots.');

import assert from 'node:assert/strict';
import {createCombat} from './combat.mjs';
import {SPECIALIZATIONS,PLAYER_TITLES,titleUnlocked,specPoints,signature} from './mastery.mjs';
import {derive,displayTitle,activeSets,ensureProgress,rpgFrame} from './progression.mjs';
import {MAPS,NPCS,QUESTS,CACHES,SHORTCUTS,SMITH_ID,ensureExplore,questCount,killProgress,physicsStep,resetVertical,jump} from './exploration.mjs';
import {ITEMS} from './catalog.mjs';
const players=new Map(),combat=createCombat({players,save(){},checkpoint(){},expanded:true,exploration:true,random:()=>.99});let now=100000;
const add=(name,job=1,level=30,zone=1)=>{const p=combat.init({user:name,slot:0,expanded:true,explore:true,zone,x:850,dir:1,move:0,motionRev:0,c:{name,job,level,xp:0,gold:5000,tutorial:{status:'graduated'},classPath:'v26'}});players.set(name,p);return p;};
const act=(p,action,id=0)=>combat.apply(p,{rpg:{action,id}},now+=500);
assert.equal(SPECIALIZATIONS.length,15);
for(const spec of SPECIALIZATIONS){
 const p=add('spec'+spec.id,spec.job,29);
 act(p,'spec',spec.id);assert.equal(p.c.rpg.spec,-1);
 p.c.level=30;p.x=480;act(p,'spec',spec.id);assert.equal(p.c.rpg.spec,-1);
 p.x=850;act(p,'spec',(spec.id+3)%15);assert.equal(p.c.rpg.spec,-1);
 act(p,'spec',spec.id);assert.equal(p.c.rpg.spec,spec.id);assert.equal(signature(p.c).name,spec.skill.name);
 assert.equal(displayTitle(p.c),spec.name);assert.equal(specPoints(p.c),1);
 act(p,'specTrain',1);assert.equal(p.c.rpg.specRanks[1],0);
 const stats=derive(p.c);act(p,'specTrain',0);assert.equal(p.c.rpg.specRanks[0],1);
 assert.ok(Math.abs(derive(p.c)[spec.nodes[0].stat]-stats[spec.nodes[0].stat]-spec.nodes[0].bonus)<1e-9);
 assert.equal(specPoints(p.c),0);p.c.level=40;act(p,'specTrain',1);act(p,'specTrain',2);assert.equal(p.c.rpg.specRanks[2],1);
 act(p,'spec',(spec.id+1)%15);assert.equal(p.c.rpg.spec,spec.id);
 p.zone=0;p.x=720;p.y=544;p.mp=1000;p.hp=5;now+=10000;combat.apply(p,{skill:6},now);
 assert.ok(combat.snapshot(p.user,now).events.some(e=>e.actor===p.user&&e.kind==='skill'&&e.skill===6&&e.text===spec.skill.name));
 assert.ok(combat.snapshot(p.user,now).combat.cooldowns[6]>0);
 const save=JSON.parse(JSON.stringify(p.c));ensureProgress(save);assert.equal(save.rpg.spec,spec.id);assert.equal(save.rpg.specRanks[2],1);
 players.delete(p.user);
}
console.log('PASS: all 15 specialization selections, level/mentor/class gate, 45 specialization nodes, prerequisites, 15 actual signature casts, stat bonuses and persistence.');
const gear=add('gear',2,30);const r=gear.c.rpg;
for(const id of [31,41,46,56,61,76])r.gear[ITEMS[id].slot]=id;
assert.equal(activeSets(gear.c)[0].count,6);assert.equal(activeSets(gear.c)[0].name,'Verdant');
const armor=derive(gear.c).armor,old=r.gear[0];r.gear[0]=-1;assert.equal(activeSets(gear.c)[0].count,5);r.gear[0]=old;assert.equal(derive(gear.c).armor,armor);
gear.c.loot[2]=20;gear.x=850;act(gear,'reinforce',3);assert.equal(r.reinforce[3],0);
gear.x=NPCS[SMITH_ID].x;const gold=gear.c.gold,atk=derive(gear.c).atk;
act(gear,'reinforce',3);assert.equal(r.reinforce[3],1);assert.equal(gear.c.gold,gold-60);assert.equal(gear.c.loot[2],18);assert.equal(derive(gear.c).atk,atk+2);
act(gear,'title',2);assert.equal(r.titleId,0);act(gear,'title',1);assert.equal(displayTitle(gear.c),'Sanctuary Graduate');
gear.c.customTitle='Silver Warden';assert.equal(displayTitle(gear.c),'Silver Warden');act(gear,'title',0);assert.equal(r.titleId,1);delete gear.c.customTitle;
console.log('PASS: rarity-linked equipment sets, NPC-gated atomic reinforcement, eligible titles, custom-title precedence.');
assert.equal(QUESTS.length,74);assert.equal(NPCS.length,42);assert.equal(CACHES.length,20);assert.equal(SHORTCUTS.length,20);
const adventurer=add('chronicle',1,40);const e=ensureExplore(adventurer.c);let prior=-1;
for(const cache of CACHES.filter(c=>QUESTS.some(q=>q.kind==="cache"&&q.cache===c.id))){
 const q=QUESTS.find(q=>q.kind==='cache'&&q.cache===cache.id),npc=NPCS[q.npc],pass=SHORTCUTS[cache.id];
 adventurer.zone=cache.zone;adventurer.x=npc.x;resetVertical(adventurer);
 assert.equal(q.requires,prior);act(adventurer,'questAccept',q.id);assert.equal(e.quests[q.id].state,1);
 const g=adventurer.c.gold;act(adventurer,'cache',cache.id);assert.equal(e.caches[cache.id],false);assert.equal(adventurer.c.gold,g);
 adventurer.x=pass.x;act(adventurer,'shortcut',cache.id);assert.equal(adventurer.y,544);
 adventurer.x=cache.x;adventurer.y=cache.y;adventurer.foot=cache.foot;act(adventurer,'cache',cache.id);assert.equal(e.caches[cache.id],true);assert.equal(adventurer.c.gold,g+cache.gold);
 const earned=adventurer.c.gold;act(adventurer,'cache',cache.id);assert.equal(adventurer.c.gold,earned);assert.equal(questCount(adventurer.c,q),1);
 adventurer.x=pass.highX;adventurer.y=pass.y;act(adventurer,'shortcut',cache.id);assert.equal(adventurer.x,pass.x);assert.equal(adventurer.y,544);
 act(adventurer,'shortcut',cache.id);assert.equal(adventurer.x,pass.highX);assert.equal(adventurer.foot,pass.foot);
 adventurer.x=npc.x;resetVertical(adventurer);act(adventurer,'questTurnIn',q.id);assert.equal(e.quests[q.id].state,2);prior=q.id;
 const hunt=QUESTS.find(r=>r.kind==='rare'&&r.zone===cache.zone);
 if(hunt){act(adventurer,'questAccept',hunt.id);killProgress(adventurer,{zone:cache.zone,rare:false});assert.equal(questCount(adventurer.c,hunt),0);killProgress(adventurer,{zone:cache.zone,rare:true});assert.equal(questCount(adventurer.c,hunt),1);act(adventurer,'questTurnIn',hunt.id);assert.equal(e.quests[hunt.id].state,2);}
}
assert.ok(titleUnlocked(adventurer.c,3));assert.equal(rpgFrame(adventurer).titles[3],true);
for(const [zone,m] of MAPS.entries()){
 const cl=m.climbers[0],p={zone,explore:true,x:cl.x-30,y:cl.bottom,foot:cl.bottomId,vy:0,climb:-1,climbLock:0,vertical:-1,move:1};
 physicsStep(p,1/60);assert.equal(p.climb,0);assert.equal(p.x,cl.x);
 for(let i=0;i<12;i++)physicsStep(p,1/60);assert.equal(p.x,cl.x);assert.equal(p.climb,0);
 p.move=0;p.vertical=0;const y=p.y;physicsStep(p,1/60);assert.equal(p.y,y);assert.equal(p.climb,0);
 p.vertical=-1;assert.ok(jump(p));assert.equal(p.climb,-1);
}
const rare=combat.enemies.filter(x=>x.rare);assert.equal(rare.length,9);assert.equal(combat.enemies.filter(e=>!e.dummy).length,409);
assert.equal(new Set(rare.map(e=>e.name)).size,9);
const caster=rare.find(e=>e.pattern==='caster');const target=add('castertest',1,30,caster.zone);target.x=caster.x-100;target.y=544;
now+=10000;combat.tickEnemies(now,1/60);assert.equal(caster.state,'windup');assert.equal(caster.radius,155);
const hp=target.hp;target.x=caster.x-175;combat.tickEnemies(now+800,1/60);assert.equal(target.hp,hp); // Dodge the telegraph.
target.x=caster.x-100;combat.tickEnemies(now+3500,1/60);assert.equal(caster.state,'windup');combat.tickEnemies(now+4400,1/60);assert.ok(target.hp<hp);
console.log('PASS: ten Chronicle chapters and caches, nine guarded rare hunts, one-time rewards, bidirectional unlocked passages, ladder docking/hold/jump, 409 enemy encounters and dodgeable rare attack patterns.');

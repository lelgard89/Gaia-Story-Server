import assert from 'node:assert/strict';
import {createCombat,SKILLS,MATERIALS} from './combat.mjs';
const start=100000;
function fixture(){
 const players=new Map();let saves=0;
 const combat=createCombat({players,save:()=>saves++,checkpoint:()=>{},random:()=>.99});
 function add(user,job=0,x=720,slot=0,level=1){const p=combat.init({user,slot,c:{name:user,job,level,xp:0,gold:0},x,y:544,dir:1,move:0,vy:0,motionRev:0,attackAt:0,attackUntil:0});players.set(user,p);return p;}
 return {players,combat,add,saves:()=>saves};
}
let enabled=0;
for(let job=0;job<6;job++)for(let id=0;id<4;id++){
 const f=fixture(),p=f.add('hero',job),ally=f.add('ally',0,730);p.hp=50;ally.hp=55;p.mp=75;p.combo=3;
 const def=SKILLS[job][id],before=f.combat.enemies[0].hp;
 f.combat.apply(p,{skill:id},start);
 assert.equal(p.attackSkill,id,def.name);assert.equal(p.skillAt[id],start+def.cd);
 assert.ok(f.combat.snapshot('hero',start).events.some(e=>e.kind==='skill'&&e.skill===id));
 if(['damage','hybrid'].includes(def.kind))assert.ok(f.combat.enemies[0].hp<before,def.name);
 if(def.kind==='heal')assert.ok(p.hp>50,def.name);
 if(def.kind==='hybrid')assert.ok(ally.hp>55,def.name);
 if(def.kind==='ward'||def.ward)assert.ok(p.wardUntil>start,def.name);
 if(def.kind==='buff')assert.ok(p.buffUntil>start,def.name);
 if(def.kind==='mana')assert.ok(p.mp>75,def.name);
 if(def.finisher)assert.equal(p.combo,0);
 if(def.combo)assert.equal(p.combo,4);
 if(def.poison){assert.equal(f.combat.enemies[0].poison.length,1);const hp=f.combat.enemies[0].hp;f.combat.tickEnemies(start+1001,1/60);assert.ok(f.combat.enemies[0].hp<hp);}
 if(def.slow)assert.ok(f.combat.enemies[0].slowUntil>start);
 const mp=p.mp,hp=f.combat.enemies[0].hp;f.combat.apply(p,{skill:id},start+300);
 assert.equal(p.mp,mp,def.name);assert.equal(f.combat.enemies[0].hp,hp,def.name);
 enabled++;
}
console.log('PASS: '+enabled+' abilities across all six classes, cooldowns, damage, heals, wards, buffs, poison, slow and combo.');
{
 const f=fixture(),a=f.add('a',1),b=f.add('b',0,730),outsider=f.add('outsider',2,750);a.c.xp=99;
 f.combat.apply(a,{attack:true},start);f.combat.apply(b,{attack:true},start);f.combat.apply(a,{attack:true},start+600);
 assert.equal(f.combat.enemies[0].hp,0);assert.ok(a.c.gold>0&&b.c.gold>0);assert.ok(a.c.level>1);assert.equal(outsider.c.gold,0);
 const ad=f.combat.snapshot('a',start+600).drops,bd=f.combat.snapshot('b',start+600).drops;
 assert.equal(ad.length,2);assert.equal(ad.filter(d=>d.mine).length,1);assert.equal(bd.filter(d=>d.mine).length,1);
 f.combat.apply(outsider,{pickup:true},start+700);assert.equal(outsider.c.loot[0],0);
 // Same account, different character slot cannot steal original character's drop.
 const alternate=f.add('a',1,750,1);f.combat.apply(alternate,{pickup:true},start+700);assert.equal(alternate.c.loot[0],0);
 f.players.set('a',a);f.combat.apply(a,{pickup:true},start+1000);assert.equal(a.c.loot[0],1);
 f.combat.apply(b,{pickup:true},start+1000);assert.equal(b.c.loot[0],1);
 assert.equal(f.combat.snapshot('a',start+1000).drops.length,0);assert.ok(f.saves()>=3);
 f.combat.apply(a,{pickup:true},start+1600);assert.equal(a.c.loot[0],1);
 console.log('PASS: contribution rewards, level-up, personal loot, wrong-account/wrong-character rejection, persisted collection and no duplicate pickup.');
}
{
 const f=fixture(),p=f.add('hero',0,760);p.hp=3;
 f.combat.tickEnemies(start,1/60);assert.equal(f.combat.enemies[0].state,'windup');assert.equal(p.hp,3);
 f.combat.tickEnemies(start+321,1/60);assert.equal(p.dead,true);assert.equal(p.hp,0);
 assert.equal(f.combat.tickPlayer(p,start+500,.016),false);f.combat.apply(p,{respawn:true,attack:true},start+1000);assert.equal(p.dead,true);
 f.combat.apply(p,{respawn:true},start+3400);assert.equal(p.dead,false);assert.equal(p.x,320);assert.equal(p.hp,100);
 p.mp=10;p.hp=70;f.combat.tickPlayer(p,start+10000,1);assert.ok(p.mp>10&&p.hp>70);
 console.log('PASS: monster windup, defeat, blocked early respawn, authoritative respawn, HP and mana regeneration.');
}
{
 const f=fixture(),p=f.add('runner',0,760);
 f.combat.tickEnemies(start,1/60);p.x=1200;
 f.combat.tickEnemies(start+400,1/60);assert.equal(p.hp,100);
 const e=f.combat.enemies[0];e.x=1100;e.hp=7;e.state='chase';f.combat.tickEnemies(start+450,.1);assert.equal(e.state,'return');
 for(let i=0;i<200;i++)f.combat.tickEnemies(start+500+i*100,.1);
 assert.equal(e.x,e.home);assert.equal(e.hp,e.maxhp);
 assert.equal(f.combat.validate({skill:4}),false);assert.equal(f.combat.validate({skill:'1'}),false);assert.equal(f.combat.validate({pickup:'true'}),false);
 assert.equal(f.combat.validate({skill:0,pickup:true,respawn:false}),true);
 console.log('PASS: enemy dodge, leash and return-to-spawn reset, invalid commands rejected.');
}

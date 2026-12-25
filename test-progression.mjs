import assert from 'node:assert/strict';
import {createCombat,SKILLS} from './combat.mjs';
import {ZONES,derive,points,ensureProgress,visibleGear,addReward,zoneOf} from './progression.mjs';
const players=new Map();let saves=0;
const combat=createCombat({players,save:()=>saves++,checkpoint:()=>{},expanded:true,random:()=>.99});
function add(user,job,level=25,zone=0,x=720){const p=combat.init({user,slot:0,zone,expanded:true,x,y:544,vy:0,dir:1,move:0,motionRev:0,c:{name:user,job,level,xp:0,gold:1000}});players.set(user,p);return p;}
let now=100000;
const action=(p,a,id=0)=>{now+=300;combat.apply(p,{rpg:{action:a,id}},now);};
for(let j=0;j<6;j++){
 const p=add('job'+j,j);assert.equal(p.c.rpg.gear[3]>=0,true);assert.equal(p.c.rpg.inventory[30],1);
 const initialHP=p.hp;action(p,'equip',30);assert.equal(p.c.rpg.gear[0],30);assert.equal(p.c.rpg.inventory[30],0);assert.ok(derive(p.c).hp>0);
 assert.equal(combat.playerFrame(p,now).maxhp,100+(p.c.level-1)*3+derive(p.c).hp);
 action(p,'equip',31);assert.equal(p.c.rpg.gear[0],30); // Cannot equip an unowned item.
 action(p,'unequip',0);assert.equal(p.c.rpg.inventory[30],1);assert.equal(p.c.rpg.gear[0],-1);
 p.hp=initialHP-50;action(p,'use',80);assert.equal(p.c.rpg.inventory[80],4);assert.equal(p.hp,initialHP-15);
 action(p,'train',0);assert.equal(p.c.rpg.ranks[0],2);assert.equal(points(p.c),23);
 if(j===0){action(p,'advance');assert.equal(p.c.rpg.tier,0); // Restricted Wanderers cannot bypass class choice, including legacy ranks.
  p.c.rpg.tier=2;p.c.rpg.ranks[4]=1;p.c.rpg.ranks[5]=1;
 }else{action(p,'advance');assert.equal(p.c.rpg.tier,1);assert.equal(p.c.rpg.ranks[4],1);
 action(p,'advance');assert.equal(p.c.rpg.tier,2);assert.equal(p.c.rpg.ranks[5],1);}
 for(const id of [4,5]){now+=10000;p.mp=200;p.combo=5;p.hp=100;for(const e of combat.enemies){if(e.zone===0){e.hp=e.maxhp;e.state='idle';}}combat.apply(p,{skill:id},now);if(j===0){assert.notEqual(p.attackSkill,id);assert.equal(p.c.rpg.ranks[id],0);}else{assert.equal(p.attackSkill,id,SKILLS[j][id].name);assert.ok(combat.snapshot(p.user,now).events.some(e=>e.kind==='skill'&&e.skill===id));}}
}
const novice=add('novice',0,1);
action(novice,'advance');assert.equal(novice.c.rpg.tier,0);
action(novice,'train',0);assert.equal(novice.c.rpg.ranks[0],0);
now+=1000;combat.apply(novice,{skill:4},now);assert.equal(novice.attackSkill,-1);novice.c.level=19;action(novice,'class',2);assert.equal(novice.c.job,0);novice.c.level=20;
action(novice,'class',2);assert.equal(novice.c.job,2);assert.equal(novice.c.rpg.inventory[0],1);assert.equal(novice.c.rpg.gear[3],6);
action(novice,'class',1);assert.equal(novice.c.job,2);
action(novice,'travel',1);assert.equal(novice.zone,0);
novice.x=ZONES[0].width-105;action(novice,'travel',3);assert.equal(novice.zone,0);
action(novice,'travel',1);assert.equal(novice.zone,1);assert.equal(novice.x,240);assert.equal(novice.motionRev,1);assert.equal(combat.snapshot(novice.user,now).enemies.length,0);
novice.x=480;const gold=novice.c.gold;action(novice,'buy',80);assert.equal(novice.c.rpg.inventory[80],6);assert.equal(novice.c.gold,gold-12);
action(novice,'sell',80);assert.equal(novice.c.rpg.inventory[80],5);assert.equal(novice.c.gold,gold-8);
novice.x=ZONES[1].width-105;action(novice,'travel',2);assert.equal(novice.zone,2);assert.equal(combat.snapshot(novice.user,now).enemies.length,ZONES[2].spawns.length);
assert.ok(combat.snapshot('job0',now).enemies.every(e=>e.id<=7));
const same=add('same',1,1,2,novice.x),other=add('other',5,1,0,novice.x);novice.x=720;novice.dir=1;
const first= combat.enemies.find(e=>e.zone===0), second=combat.enemies.find(e=>e.zone===2);const hp=first.hp;now+=1000;combat.apply(novice,{attack:true},now);assert.equal(first.hp,hp);assert.ok(second.hp<second.maxhp);
const reward=addReward(novice,second,()=>.1);assert.ok(reward);
assert.ok(saves>20);
console.log('PASS: 12 advancement abilities, rank points, class selection, level and ownership checks, gear stats, potions, merchant economy, portal topology and zone combat isolation.');

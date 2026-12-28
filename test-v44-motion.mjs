import assert from 'node:assert/strict';
import {MAPS} from './exploration.mjs';
import {resetMotion,motionTick,motionInput} from './motion.mjs';
const ground=MAPS[0];
function spawn(map=ground,x=320,foot=0){
 const s={x,y:map.platforms[foot][2],foot,climb:-1,climbLock:0,vy:0,dir:1,motionVersion:3};resetMotion(s);return s;
}
function tick(s,m=0,v=0,hold=true,map=ground){return motionTick(s,map,m,v,hold);}
function press(s,vertical=0,hold=true){motionInput(s,{jump:true,vertical,holdJump:hold});}
const s=spawn();tick(s,1);assert.ok(s.vx>0&&s.vx<310);for(let i=0;i<12;i++)tick(s,1);assert.equal(s.vx,310);const x=s.x;tick(s,0);assert.ok(s.x>x&&s.vx<310);for(let i=0;i<8;i++)tick(s,0);assert.equal(s.vx,0);
for(let i=0;i<12;i++)tick(s,-1);assert.equal(s.vx,-310);assert.equal(s.dir,-1);
console.log('PASS: acceleration, brake to exact stop, reverse direction, same top speed.');
function jump(held){const p=spawn();press(p,0,held);let highest=544,landed=false,count=0;for(let i=0;i<90;i++){const c=tick(p,0,0,held);if(c===1)count++;highest=Math.min(highest,p.y);if(c===2){landed=true;break;}}assert.ok(landed);assert.equal(count,1);assert.equal(p.y,544);return 544-highest;}
const tall=jump(true),short=jump(false);assert.ok(tall>115&&tall<145);assert.ok(short>25&&short<85);assert.ok(tall>short*1.6);
console.log('PASS: short/full jump, different heights, stable landing and one launch per press.');
const ledge=ground.platforms[1],coyote=spawn(ground,ledge[1]-1,1);
coyote.vx=310;tick(coyote,1);assert.equal(coyote.foot,-1);press(coyote);assert.equal(tick(coyote,1),1);assert.ok(coyote.vy<0);
const late=spawn(ground,ledge[1]-1,1);late.vx=310;tick(late,1);for(let i=0;i<10;i++)tick(late,1);press(late);assert.notEqual(tick(late,1),1);
console.log('PASS: coyote jump during grace period, denied after grace, no double jump.');
const buffered=spawn();press(buffered);let seen=false;
for(let i=0;i<100;i++){tick(buffered,0);if(buffered.vy>0&&buffered.y>510){press(buffered);break;}}
for(let i=0;i<15;i++){const cue=tick(buffered,0);if(cue===1){seen=true;break;}}assert.ok(seen);assert.ok(buffered.vy<0);
console.log('PASS: early descending jump queued and automatically launches after valid landing.');
const drop=spawn(ground,(ledge[0]+ledge[1])/2,1);press(drop,1);assert.equal(tick(drop,0,1),4);assert.ok(drop.y>ledge[2]);for(let i=0;i<100&&drop.foot<0;i++)tick(drop,0,0);assert.notEqual(drop.foot,1);assert.ok(drop.foot>=0);
console.log('PASS: down/jump drops through current platform only, lower floor catches player.');
let climbs=0;
for(const map of MAPS){
 for(const [i,cl] of map.climbers.entries())for(const dir of [-1,1]){
  const p=spawn(map,cl.x,dir<0?cl.bottomId:cl.topId);
  // Other fixtures can intersect; exact physical center should choose the target.
  const goal=dir<0?cl.topId:cl.bottomId;
  for(let n=0;n<260;n++){tick(p,0,dir,true,map);if(p.foot===goal)break;}
  assert.equal(p.foot,goal,'climb '+map.width+' #'+i+' dir '+dir);
  assert.equal(p.y,map.platforms[goal][2]);assert.equal(p.vx,0);assert.equal(p.climb,-1);climbs++;
 }
}
console.log('PASS: '+climbs+' ladder/rope upward/downward endpoint traversals across all 16 maps.');
const cl=ground.climbers[0];const rope=spawn(ground,cl.x,cl.bottomId);
tick(rope,0,-1);assert.equal(rope.climb,0);const y=rope.y;for(let i=0;i<10;i++)tick(rope,0,0);assert.equal(rope.y,y);
press(rope);assert.equal(tick(rope,1,0),1);assert.equal(rope.climb,-1);assert.ok(rope.x>cl.x&&rope.vy<0);
const mid=spawn(ground,cl.x-14);mid.y=(cl.top+cl.bottom)/2;mid.foot=-1;mid.vy=100;assert.equal(tick(mid,0,-1),3);assert.equal(mid.x,cl.x);assert.equal(mid.vy,0);
console.log('PASS: pause on ladder, directional leap, mid-air grab with deliberate W/S, regrab lock.');
// Airborne down cannot queue an automatic second drop after landing.
const falling=spawn(ground,(ledge[0]+ledge[1])/2,1);falling.foot=-1;falling.y=ledge[2]-8;falling.vy=300;falling.coyote=0;press(falling,1,false);assert.equal(falling.dropIntent,false);
let dropped=false;for(let i=0;i<35;i++)if(tick(falling,0,0,false)===4)dropped=true;assert.equal(dropped,false);
const lock=spawn(ground,cl.x,cl.bottomId);tick(lock,0,-1);assert.equal(lock.climb,0);press(lock);tick(lock,1,-1);for(let i=0;i<12;i++){tick(lock,1,-1);assert.equal(lock.climb,-1);}assert.ok(lock.x>cl.x+30);
console.log('PASS: airborne down intent does not drop next platform; jump-off regrab lock.');
import {createCombat} from './combat.mjs';
const players=new Map(),combat=createCombat({players,save:()=>{},checkpoint:()=>{},random:()=>.99});
const hero=combat.init({user:'buffer',slot:0,c:{name:'Buffer',job:1,level:25,xp:0,gold:0},x:720,y:544,dir:1,move:0,vy:0,motionRev:0,attackAt:0,attackUntil:0,last:100000,motionVersion:3});
players.set(hero.user,hero);const enemy=combat.enemies[0];enemy.hp=enemy.maxhp=9999;
combat.apply(hero,{attack:true},100000);const after=enemy.hp;
combat.apply(hero,{attack:true},100280);assert.ok(hero.basicQueuedUntil>100500);
combat.tickPlayer(hero,100500,1/60);assert.ok(enemy.hp<after);const hp=enemy.hp;
combat.tickPlayer(hero,100516,1/60);assert.equal(enemy.hp,hp);
hero.last=100800;combat.apply(hero,{attack:true},100800);hero.climb=0;combat.tickPlayer(hero,101000,1/60);assert.equal(enemy.hp,hp);assert.equal(hero.basicQueuedUntil,0);
combat.apply(hero,{attack:true},101050);assert.equal(enemy.hp,hp);
hero.climb=-1;hero.actionAt=101200;hero.last=101050;hero.mp=100;
combat.apply(hero,{skill:0},101050);assert.ok(hero.skillQueuedUntil>101200);combat.tickPlayer(hero,101200,1/60);assert.equal(hero.skillQueuedUntil,0);assert.ok(hero.skillAt[0]>101200);
hero.actionAt=102000;hero.skillAt[0]=0;hero.last=101900;combat.apply(hero,{skill:0},101900);assert.ok(hero.skillQueuedUntil>102000);hero.motionRev++;combat.tickPlayer(hero,102000,1/60);assert.equal(hero.skillQueuedUntil,0);assert.equal(hero.skillAt[0],0);
console.log('PASS: 240 ms basic buffer, 220 ms ability buffer, single dispatch, climbing and motion revision cancellation.');

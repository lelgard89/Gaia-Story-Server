import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {WebSocket} from 'ws';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),data=mkdtempSync(path.join(os.tmpdir(),'gaia-world-wire-')),base='http://127.0.0.1:18791';
const accounts={},pw='temporary-world-pass';
for(const [user,job,world,x] of [['tester1',1,'Crystal Glade',6695],['tester2',2,'Lumenbrook Village',480],['outsider',0,'Crystal Glade',700]]){
 const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(pw,salt,64).toString('hex');
 accounts[user]={salt,hash,characters:[{name:user,job,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:25,xp:0,gold:1000,position:{world,x,dir:1},loot:[1,2,3,4,5,6,7]}]};
}
writeFileSync(path.join(data,'world.json'),JSON.stringify({accounts,usedInvites:['old-invitation-hash']}));
const srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18791',GAIA_DATA:data},stdio:['ignore','ignore','inherit']});
let ws;const frames=[];
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
async function wait(pred,timeout=2500){const start=Date.now();while(Date.now()-start<timeout){const i=frames.findIndex(pred);if(i>=0)return frames.splice(i,1)[0];await sleep(10);}throw Error('WebSocket frame timeout');}
const packet=(seq,extra={})=>({seq,move:0,jump:false,attack:false,skill:-1,pickup:false,respawn:false,chat:'',...extra});
try{
 for(let i=0;i<90;i++){try{if((await fetch(base+'/health')).ok)break;}catch{}await sleep(50);}
 const h=await(await fetch(base+'/health')).json();assert.equal(h.worldVersion,5);assert.equal(h.combatVersion,2);
 const [a,b,o]=await Promise.all(['tester1','tester2','outsider'].map(user=>post('/login',{user,password:pw})));assert.ok(a.ok&&b.ok&&o.ok);
 let j=await post('/join',{slot:0,worldVersion:5,explorationVersion:7},a.token);assert.equal(j.zone,0);assert.equal(j.rpg.inventory[30],1);assert.deepEqual(j.combat.bag,[1,2,3,4,5,6,7]);
 const old=await post('/join',{slot:0},b.token);assert.equal(old.status,409);
 j=await post('/join',{slot:0,worldVersion:5,explorationVersion:7},b.token);assert.equal(j.zone,1);assert.equal(j.zoneWidth,11200);assert.equal(j.enemies.length,0);assert.equal(j.players.length,1);
 await post('/join',{slot:0,worldVersion:5,explorationVersion:7},o.token);
 ws=new WebSocket('ws://127.0.0.1:18791/realm');ws.on('message',d=>frames.push(JSON.parse(d.toString())));await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej);});
 ws.send(JSON.stringify({type:'auth',protocol:1,worldVersion:5,explorationVersion:7,token:a.token,slot:0}));await wait(f=>f.type==='welcome');
 const send=(seq,action,id)=>ws.send(JSON.stringify({type:'input',protocol:1,...packet(seq,{rpg:{action,id}})}));
 send(1,'equip',30);await wait(f=>f.type==='ack'&&f.seq===1);let frame=await wait(f=>f.type==='snapshot'&&f.rpg.gear[0]===30);assert.equal(frame.rpg.inventory[30],0);assert.ok(frame.players.find(p=>p.id==='tester1').gear[0]===30);
 await sleep(230);send(2,'travel',1);await wait(f=>f.type==='ack'&&f.seq===2);frame=await wait(f=>f.type==='snapshot'&&f.zone===1);assert.equal(frame.zoneWidth,11200);assert.equal(frame.enemies.length,0);assert.ok(frame.players.some(p=>p.id==='tester2'));assert.ok(!frame.players.some(p=>p.id==='outsider'));assert.ok(frame.players.find(p=>p.id==='tester1').gear[0]===30);
 let n=await post('/pulse',packet(1,{rpg:{action:'buy',id:80}}),b.token);assert.equal(n.rpg.inventory[80],6);assert.equal(n.players.find(p=>p.id==='tester2').gold,988);
 // v25 advancement is instructor-gated. Move authoritatively from the entrance to Kael.
 const move=(seq,d)=>ws.send(JSON.stringify({type:'input',protocol:1,...packet(seq,{move:d})}));
 move(3,1);await wait(f=>f.type==='ack'&&f.seq===3);await sleep(850);move(4,1);await wait(f=>f.type==='ack'&&f.seq===4);await sleep(850);move(5,0);await wait(f=>f.type==='ack'&&f.seq===5);
 await wait(f=>f.type==='snapshot'&&f.players.some(p=>p.id==='tester1'&&p.x>=700&&p.x<=1000));
 send(6,'advance',0);await wait(f=>f.type==='ack'&&f.seq===6);frame=await wait(f=>f.type==='snapshot'&&f.rpg.tier===1);assert.equal(frame.rpg.ranks[4],1);
 await sleep(230);send(7,'train',4);await wait(f=>f.type==='ack'&&f.seq===7);frame=await wait(f=>f.type==='snapshot'&&f.rpg.ranks[4]===2);assert.equal(frame.rpg.points,23);
 const saved=JSON.parse(readFileSync(path.join(data,'world.json'),'utf8'));const c=saved.accounts.tester1.characters[0];assert.equal(c.position.world,'Lumenbrook Village');assert.equal(c.rpg.ranks[4],2);assert.equal(c.rpg.gear[0],30);assert.deepEqual(saved.usedInvites,['old-invitation-hash']);
 ws.terminate();await post('/leave',{},a.token);j=await post('/join',{slot:0,worldVersion:5,explorationVersion:7},a.token);assert.equal(j.zone,1);assert.equal(j.rpg.gear[0],30);assert.equal(j.rpg.ranks[4],2);
 console.log('PASS: live HTTP / WebSocket expanded realm protocol, gear replication, portal transfer and roster filtering, merchant, advancement/training, existing save migration and rejoin persistence.');
}finally{if(ws)ws.terminate();const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;rmSync(data,{recursive:true,force:true});}

import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {WebSocket} from 'ws';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),data=mkdtempSync(path.join(os.tmpdir(),'gaia-combat-wire-')),base='http://127.0.0.1:18790';
const accounts={},pw='temporary-combat-pass';
for(const [user,job,x] of [['tester1',1,720],['tester2',0,730],['outsider',2,750]]){
 const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(pw,salt,64).toString('hex');
 accounts[user]={salt,hash,characters:[{name:user,job,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:1,xp:0,gold:0,position:{world:'Crystal Glade',x,dir:1}}]};
}
writeFileSync(path.join(data,'world.json'),JSON.stringify({accounts,usedInvites:['old-invitation-hash']}));
const srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18790',GAIA_DATA:data},stdio:['ignore','ignore','inherit']});
let ws;const frames=[];
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
async function wait(pred,timeout=2000){const start=Date.now();while(Date.now()-start<timeout){const i=frames.findIndex(pred);if(i>=0)return frames.splice(i,1)[0];await sleep(10);}throw Error('WebSocket frame timeout');}
const packet=(seq,extra={})=>({seq,move:0,jump:false,attack:false,skill:-1,pickup:false,respawn:false,chat:'',...extra});
try{
 for(let i=0;i<90;i++){try{if((await fetch(base+'/health')).ok)break;}catch{}await sleep(50);}
 const h=await(await fetch(base+'/health')).json();assert.equal(h.combatVersion,2);
 const [a,b,o]=await Promise.all(['tester1','tester2','outsider'].map(user=>post('/login',{user,password:pw})));assert.ok(a.ok&&b.ok&&o.ok);
 for(const p of [a,b,o]){const joined=await post('/join',{slot:0},p.token);assert.ok(joined.ok);assert.equal(joined.combatVersion,2);assert.equal(joined.combat.bag.length,7);}
 ws=new WebSocket('ws://127.0.0.1:18790/realm');ws.on('message',d=>frames.push(JSON.parse(d.toString())));await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej);});
 ws.send(JSON.stringify({type:'auth',protocol:1,token:a.token,slot:0}));await wait(f=>f.type==='welcome');
 const p1=await post('/pulse',packet(1,{attack:true}),b.token);assert.ok(p1.ok);assert.ok(p1.enemies[0].hp<50);assert.ok(p1.events.some(e=>e.kind==='hit'||e.kind==='crit'));
 ws.send(JSON.stringify({type:'input',protocol:1,...packet(1,{skill:0,gold:999999,mp:9999,damage:99999})}));
 await wait(f=>f.type==='ack'&&f.seq===1);
 const cast=await wait(f=>f.type==='snapshot'&&f.players.some(p=>p.id==='tester1'&&p.ack===1));assert.ok(cast.combat.cooldowns[0]>0);assert.ok(cast.combat.mp<100);
 assert.ok(cast.events.some(e=>e.kind==='skill'&&e.actor==='tester1'));
 assert.equal(cast.players.find(p=>p.id==='tester1').gold<100,true);
 if(!cast.drops.length){await sleep(540);const p2=await post('/pulse',packet(2,{attack:true}),b.token);assert.ok(p2.ok);}
 const rewards=await wait(f=>f.type==='snapshot'&&f.drops.some(d=>d.mine));assert.ok(rewards.players.find(p=>p.id==='tester1').gold>0);assert.ok(rewards.players.find(p=>p.id==='tester2').gold>0);
 assert.ok(rewards.drops.some(d=>!d.mine));
 const theft=await post('/pulse',packet(1,{pickup:true,lootId:rewards.drops[0].id}),o.token);assert.ok(theft.ok);assert.equal(theft.combat.bag.reduce((a,b)=>a+b,0),0);
 ws.send(JSON.stringify({type:'input',protocol:1,...packet(2,{pickup:true})}));await wait(f=>f.type==='ack'&&f.seq===2);
 const bag=await wait(f=>f.type==='snapshot'&&f.combat.bag.some(x=>x>0));assert.equal(bag.combat.bag.reduce((a,b)=>a+b,0),1);
 const loot=await post('/pulse',packet(3,{pickup:true}),b.token);assert.ok(loot.ok);assert.equal(loot.combat.bag.reduce((a,b)=>a+b,0),1);
 const saved=JSON.parse(readFileSync(path.join(data,'world.json'),'utf8'));
 assert.equal(saved.accounts.tester1.characters[0].loot.reduce((a,b)=>a+b,0),1);assert.equal(saved.accounts.tester2.characters[0].loot.reduce((a,b)=>a+b,0),1);
 assert.deepEqual(saved.usedInvites,['old-invitation-hash']);assert.equal(saved.accounts.tester1.characters[0].level,1);
 const invalid=await post('/pulse',packet(4,{skill:99}),b.token);assert.equal(invalid.status,400);
 ws.send(JSON.stringify({type:'input',protocol:1,...packet(3,{skill:99})}));await wait(f=>f.type==='error'&&f.code==='input');
 console.log('PASS: real HTTP and WebSocket combat commands, cooldowns/resources, shared rewards, private material collection, forged input rejection and legacy world data preservation.');
}finally{if(ws)ws.terminate();const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;rmSync(data,{recursive:true,force:true});}

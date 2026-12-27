import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {WebSocket} from 'ws';
const data=mkdtempSync(path.join(os.tmpdir(),'gaia-v25-wire-')),port=18795,base='http://127.0.0.1:'+port,pw='temporary-v25-test';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(pw,salt,64).toString('hex');
writeFileSync(path.join(data,'world.json'),JSON.stringify({accounts:{tester:{salt,hash,characters:[{name:'Existing',job:1,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:10,xp:42,gold:543,position:{world:'Lumenbrook Village',x:480,dir:1},exploration:{discovered:[true,true,false,false,false],bind:1,quests:Array.from({length:9},(_,i)=>({state:i===0?2:0,count:i===0?3:0}))}}]}},usedInvites:['retained']}));
let srv,ws;
async function start(){srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:String(port),GAIA_DATA:data},stdio:['ignore','ignore','inherit']});for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await sleep(50)}throw Error('startup failed');}
async function stop(){if(ws){ws.terminate();ws=undefined;}if(srv){const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;srv=undefined;}}
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
const version={worldVersion:5,explorationVersion:7};
const frames=[];
async function wait(pred,timeout=4000){const start=Date.now();while(Date.now()-start<timeout){const i=frames.findIndex(pred);if(i>=0)return frames.splice(i,1)[0];await sleep(10);}throw Error('frame timeout');}
try{
 await start();
 let h=await(await fetch(base+'/health')).json();assert.equal(h.worldVersion,5);assert.equal(h.explorationVersion,7);
 let login=await post('/login',{user:'tester',password:pw,remember:true});assert.ok(login.ok);
 const token=login.token;
 assert.equal((await post('/join',{slot:0,worldVersion:1,explorationVersion:1},token)).status,409);assert.equal((await post('/join',{slot:0,worldVersion:5,explorationVersion:5},token)).status,409);
 let j=await post('/join',{slot:0,...version},token);assert.equal(j.zone,1);assert.equal(j.players[0].gold,543);assert.equal(j.exploration.quests[0].state,2);assert.equal(j.exploration.discovered.length,16);assert.equal(j.exploration.tutorial,'legacy');assert.equal(j.zoneWidth,11200);
 j=await post('/pulse',{seq:1,move:0,vertical:0,jump:false,attack:false,skill:-1,pickup:false,rpg:{action:'talent',id:0}},token);assert.equal(j.rpg.talents[0],1);assert.equal(j.rpg.talentPoints,1);
 await post('/leave',{},token);
 let c=await post('/create',{worldVersion:5,name:'Academy',job:1,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0]},token);assert.ok(c.ok);assert.equal(c.characters.length,2);assert.equal(c.characters[1].job,0);
 j=await post('/join',{slot:1,...version},token);assert.equal(j.zone,11);assert.equal(j.exploration.tutorial,'active');assert.equal(j.players[0].x,320);assert.equal(j.exploration.bind,11);assert.equal(j.exploration.quests[66].state,1);assert.equal(j.players[0].job,0);
 ws=new WebSocket('ws://127.0.0.1:'+port+'/realm');ws.on('message',d=>frames.push(JSON.parse(d.toString())));await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej);});
 ws.send(JSON.stringify({type:'auth',protocol:1,...version,slot:1,token}));await wait(f=>f.type==='welcome'&&f.zone===11);
 let seq=0;async function send(fields={}){let n=++seq;ws.send(JSON.stringify({type:'input',protocol:1,seq:n,move:0,vertical:0,jump:false,attack:false,skill:-1,pickup:false,respawn:false,...fields}));return wait(f=>f.type==='ack'&&f.seq===n);}
 await send({rpg:{action:'questAccept',id:67}});let frame=await wait(f=>f.type==='snapshot'&&f.rpg.message.includes('Speak to'));assert.equal(frame.exploration.quests[67].state,0);
 await send({move:1});await sleep(520);await send();await wait(f=>f.type==='snapshot'&&f.players[0].x>=440&&f.players[0].x<540);
 await wait(f=>f.type==='snapshot'&&f.exploration.quests[66].state===1);
 await send({move:1});await sleep(560);await send();await wait(f=>f.type==='snapshot'&&(f.exploration.tutorialFlags&1)!==0);
 const ack=await send({jump:true});assert.ok(ack.jumped);await wait(f=>f.type==='snapshot'&&(f.exploration.tutorialFlags&3)===3);
 await sleep(850);await send({move:-1});await sleep(530);await send();await wait(f=>f.type==='snapshot'&&Math.abs(f.players[0].x-480)<=120);
 // Disconnect after real movement; quest flags survive server restart.
 await post('/leave',{},token);await stop();await start();
 login=await post('/remember',{user:'tester',rememberToken:login.rememberToken});assert.ok(login.ok);
 j=await post('/join',{slot:1,...version},login.token);assert.equal(j.zone,11);assert.equal(j.exploration.tutorialFlags&3,3);assert.equal(j.exploration.quests[66].state,1);
 await sleep(50);j=await post('/pulse',{seq:1,move:0,vertical:0,jump:false,attack:false,skill:-1,pickup:false,rpg:{action:'tutorialSkip',id:6}},login.token);
 assert.equal(j.zone,0);assert.equal(j.exploration.tutorial,'skipped');assert.equal(j.exploration.bind,0);assert.equal(j.players[0].gold,0);
 await post('/leave',{},login.token);j=await post('/join',{slot:1,...version},login.token);assert.equal(j.zone,0);
 const disk=JSON.parse(readFileSync(path.join(data,'world.json'),'utf8'));assert.equal(disk.accounts.tester.characters[0].gold,543);assert.equal(disk.accounts.tester.characters[0].rpg.talents[0],1);assert.equal(disk.accounts.tester.characters[1].tutorial.status,'skipped');assert.deepEqual(disk.usedInvites,['retained']);
 console.log('PASS: real HTTP/WS v26 creation, server talent persistence and academy spawn, compatibility gate, authoritative walk/jump, progress survives restart, remembered sign-in, skip transfer and legacy save preservation.');
}finally{await stop();rmSync(data,{recursive:true,force:true});}

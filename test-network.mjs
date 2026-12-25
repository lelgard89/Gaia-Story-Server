import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const data=mkdtempSync(path.join(os.tmpdir(),'gaia-net-')),base='http://127.0.0.1:18788';
const srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18788',GAIA_DATA:data,GAIA_INVITES:'network-test-key-031'},stdio:['ignore','ignore','inherit']});
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return await r.json();}
try{
 for(let i=0;i<100;i++){try{const r=await fetch(base+'/health');if(r.ok)break;}catch{}await sleep(40);}
 const health=await(await fetch(base+'/health')).json();assert.equal(health.tickRate,60);assert.equal(health.protocol,1);
 const a=await post('/register',{user:'NetTester',password:'test-password-123',invite:'network-test-key-031'});assert.ok(a.ok);
 assert.ok((await post('/create',{name:'Runner',job:1,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0]},a.token)).ok);
 let r=await post('/join',{slot:0,worldVersion:4,explorationVersion:4},a.token);assert.equal(r.players[0].x,320);assert.equal(r.network,3);
 const pulse=(n,move=0,jump=false)=>post('/pulse',{seq:n,move,jump,attack:false,chat:'',x:2000,y:0,gold:1000},a.token);
 r=await pulse(1,1);assert.equal(r.players[0].ack,1);assert.equal(r.players[0].move,1);
 await sleep(670);r=await pulse(2,1);
 assert.ok(r.players[0].x>500&&r.players[0].x<575,JSON.stringify(r.players[0])); // movement must not stop after old 350 ms threshold
 assert.equal(r.players[0].gold,0);
 await sleep(100);r=await pulse(3,0,true);assert.equal(r.players[0].vy,-510);assert.equal(r.players[0].ack,3);
 await sleep(130);r=await pulse(4,0);assert.ok(r.players[0].y<500);assert.ok(r.players[0].vy<0);
 await sleep(700);r=await pulse(5,0);assert.equal(r.players[0].y,544);assert.equal(r.players[0].vy,0);
 await sleep(90);r=await pulse(6,-1);
 await sleep(1300);r=await pulse(7,0);assert.ok(r.players[0].x>=30&&r.players[0].x<=2570);
 console.log('PASS: 60-Hz server, protocol compatibility, authoritative acknowledgements/velocity, movement under 670-ms packet gap, jump arc and bounded input timeout.');
}finally{const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;rmSync(data,{recursive:true,force:true});}

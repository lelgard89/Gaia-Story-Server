import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {WebSocket} from 'ws';import {ensureProgress} from './progression.mjs';import {ensureExplore} from './exploration.mjs';
const dir=mkdtempSync(path.join(os.tmpdir(),'gaia-v28-wire-')),port=18801,base='http://127.0.0.1:'+port,pw='temporary-wire-password';
const c={name:'Student',origin:'v28',classPath:'v26',job:0,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:1,xp:0,gold:0,tutorial:{status:'active',journey:28,stage:1},position:{world:'Dawnpetal Arrival',x:480,dir:1}};
ensureProgress(c);const e=ensureExplore(c);e.quests[66]={state:1,count:4,flags:15,distance:150};
const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(pw,salt,64).toString('hex');
writeFileSync(path.join(dir,'world.json'),JSON.stringify({accounts:{student:{salt,hash,characters:[c]}},usedInvites:[]}));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let srv,ws;
async function start(){srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:String(port),GAIA_DATA:dir},stdio:['ignore','ignore','inherit']});for(let n=0;n<100;n++){try{if((await fetch(base+'/health')).ok)return;}catch{}await sleep(30);}throw Error('startup failed');}
async function stop(){if(ws){ws.terminate();ws=null;}if(srv){const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;srv=null;}}
async function post(route,b,token=''){const x=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:x.status,...await x.json()};}
const version={worldVersion:5,explorationVersion:5};
try{
 await start();const h=await(await fetch(base+'/health')).json();assert.equal(h.regions,16);assert.equal(h.release,'0.0.37');assert.equal(h.skillRulesVersion,3);
 const a=await post('/login',{user:'student',password:pw});assert.ok(a.ok);
 assert.equal((await post('/join',{slot:0,worldVersion:4,explorationVersion:4},a.token)).status,409);
 const before=await post('/join',{slot:0,...version},a.token);assert.equal(before.zone,11);assert.equal(before.exploration.academyStage,1);
 const frames=[];ws=new WebSocket('ws://127.0.0.1:'+port+'/realm');ws.on('message',raw=>frames.push(JSON.parse(raw)));await new Promise(r=>ws.once('open',r));
 async function wait(pred){for(let i=0;i<180;i++){const n=frames.findIndex(pred);if(n>=0)return frames.splice(n,1)[0];await sleep(20);}throw Error('frame missing');}
 ws.send(JSON.stringify({type:'auth',protocol:1,token:a.token,slot:0,...version}));await wait(f=>f.type==='welcome'&&f.zone===11);
 ws.send(JSON.stringify({type:'input',protocol:1,seq:1,move:0,vertical:0,jump:false,attack:false,skill:-1,rpg:{action:'questTurnIn',id:66}}));
 const next=await wait(f=>f.type==='snapshot'&&f.zone===12&&f.exploration?.academyStage===2);assert.equal(next.players[0].level,2);assert.equal(next.rpg.ranks[0],1);assert.equal(next.exploration.quests[67].state,1);assert.equal(next.exploration.bind,12);
 await stop();await start();const b=await post('/login',{user:'student',password:pw});const joined=await post('/join',{slot:0,...version},b.token);assert.equal(joined.zone,12);assert.equal(joined.players[0].level,2);assert.equal(joined.rpg.ranks[0],1);assert.equal(joined.exploration.quests[66].state,2);assert.equal(joined.exploration.quests[67].state,1);assert.equal(joined.players[0].x,320);
 const disk=JSON.parse(readFileSync(path.join(dir,'world.json'),'utf8'));assert.equal(disk.accounts.student.characters[0].tutorial.stage,2);
 console.log('PASS: actual HTTP/WS version gate, level-1 lesson transfer to distinct level-2 map, fresh skill unlock and auto objective, authoritative save and restart rejoin in correct stage.');
}finally{await stop();rmSync(dir,{recursive:true,force:true});}

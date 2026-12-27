import {MAPS} from './exploration.mjs';
import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {WebSocket} from 'ws';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),data=mkdtempSync(path.join(os.tmpdir(),'gaia-explore-wire-')),base='http://127.0.0.1:18792';
const accounts={},pw='temporary-explore-pass';
for(const [user,x] of [['climber',MAPS[0].climbers[0].x],['quester',480]]){
 const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(pw,salt,64).toString('hex');
 accounts[user]={salt,hash,characters:[{name:user,job:1,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:25,xp:0,gold:20,position:{world:'Crystal Glade',x,dir:1},loot:[2,0,0,0,0,0,0]}]};
}
writeFileSync(path.join(data,'world.json'),JSON.stringify({accounts,usedInvites:['keep-existing-hash']}));
let srv,ws;const frames=[];
async function start(){srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18792',GAIA_DATA:data},stdio:['ignore','ignore','inherit']});for(let i=0;i<90;i++){try{if((await fetch(base+'/health')).ok)return;}catch{}await sleep(50);}throw Error('Server startup failed');}
async function stop(){if(!srv)return;const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;srv=null;}
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
async function wait(pred,timeout=3500){const start=Date.now();while(Date.now()-start<timeout){const i=frames.findIndex(pred);if(i>=0)return frames.splice(i,1)[0];await sleep(10);}throw Error('WebSocket frame timeout');}
const packet=(seq,extra={})=>({seq,move:0,vertical:0,jump:false,attack:false,skill:-1,pickup:false,respawn:false,chat:'',...extra});
try{
 await start();const h=await(await fetch(base+'/health')).json();assert.equal(h.explorationVersion,7);assert.equal(h.rememberLogin,true);
 const cred=await post('/login',{user:'climber',password:pw,remember:true});assert.ok(cred.ok);assert.equal(cred.rememberToken.length,64);
 const disk=readFileSync(path.join(data,'world.json'),'utf8');assert.ok(!disk.includes(cred.rememberToken)&&!disk.includes(pw));
 await stop();await start();
 const a=await post('/remember',{user:'climber',rememberToken:cred.rememberToken});assert.ok(a.ok);assert.notEqual(a.rememberToken,cred.rememberToken);assert.equal(a.rememberExpires,cred.rememberExpires);
 assert.equal((await post('/remember',{user:'climber',rememberToken:cred.rememberToken})).status,401);
 const b=await post('/login',{user:'quester',password:pw});assert.ok(b.ok&&!b.rememberToken);
 const j=await post('/join',{slot:0,worldVersion:5,explorationVersion:7},a.token);assert.equal(j.explorationVersion,7);assert.ok(j.exploration);assert.equal(j.players[0].foot,0);
 ws=new WebSocket('ws://127.0.0.1:18792/realm');ws.on('message',d=>frames.push(JSON.parse(d.toString())));await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej);});
 ws.send(JSON.stringify({type:'auth',protocol:1,worldVersion:5,explorationVersion:7,token:a.token,slot:0}));await wait(f=>f.type==='welcome');
 const send=(seq,fields)=>ws.send(JSON.stringify({type:'input',protocol:1,...packet(seq,fields)}));
 send(1,{vertical:-1});await wait(f=>f.type==='ack'&&f.seq===1);
 let frame=await wait(f=>f.type==='snapshot'&&f.players.some(p=>p.id==='climber'&&p.foot===1&&p.y===MAPS[0].platforms[1][2]));
 assert.equal(frame.players.find(p=>p.id==='climber').grounded,true);
 send(2,{vertical:0});await wait(f=>f.type==='ack'&&f.seq===2);send(3,{jump:true});await wait(f=>f.type==='ack'&&f.seq===3&&f.jumped);
 frame=await wait(f=>f.type==='snapshot'&&f.players.some(p=>p.id==='climber'&&p.y<MAPS[0].platforms[1][2]-30));
 assert.ok(frame.players.find(p=>p.id==='climber').vy<0);
 send(4,{vertical:999});await wait(f=>f.type==='error'&&f.code==='input');
 await post('/join',{slot:0,worldVersion:5,explorationVersion:7},b.token);
 let r=await post('/pulse',packet(1,{rpg:{action:'questAccept',id:1}}),b.token);assert.equal(r.exploration.quests[1].state,1);assert.equal(r.exploration.quests[1].count,2);
 await sleep(230);r=await post('/pulse',packet(2,{rpg:{action:'questTurnIn',id:1}}),b.token);assert.equal(r.exploration.quests[1].state,2);assert.equal(r.combat.bag[0],0);assert.equal(r.players.find(p=>p.id==='quester').gold,50);
 await sleep(230);r=await post('/pulse',packet(3,{rpg:{action:'questTurnIn',id:1}}),b.token);assert.equal(r.players.find(p=>p.id==='quester').gold,50);
 await post('/leave',{},b.token);r=await post('/join',{slot:0,worldVersion:5,explorationVersion:7},b.token);assert.equal(r.exploration.quests[1].state,2);
 const login=await post('/login',{user:'quester',password:pw,remember:true});assert.ok(login.rememberToken);
 assert.ok((await post('/forget',{user:'quester',rememberToken:login.rememberToken})).ok);assert.equal((await post('/remember',{user:'quester',rememberToken:login.rememberToken})).status,401);
 ws.terminate();await post('/logout',{},a.token);
 assert.equal((await post('/remember',{user:'climber',rememberToken:a.rememberToken})).status,401);
 const second=await post('/login',{user:'quester',password:pw,remember:true});assert.ok(second.rememberToken);assert.ok((await post('/login',{user:'quester',password:pw})).ok);assert.equal((await post('/remember',{user:'quester',rememberToken:second.rememberToken})).status,401);
 const saved=JSON.parse(readFileSync(path.join(data,'world.json'),'utf8'));assert.deepEqual(saved.usedInvites,['keep-existing-hash']);assert.equal(saved.accounts.quester.characters[0].exploration.quests[1].state,2);
 console.log('PASS: actual local HTTP and WebSocket traversal, authoritative vertical input validation, quest persistence, remembered login across server restart, token rotation/replay rejection, forget and logout revocation.');
}finally{if(ws)ws.terminate();await stop();rmSync(data,{recursive:true,force:true});}

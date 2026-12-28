import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import crypto from 'node:crypto';import {spawn} from 'node:child_process';import WebSocket from 'ws';import {MAPS} from './exploration.mjs';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gaia-v44-wire-')),base='http://127.0.0.1:18844',pw='temporary-test-only',sleep=ms=>new Promise(r=>setTimeout(r,ms)),accounts={};
for(const [name,x,foot] of [['Mover',320,0],['Dropper',1080,1]]){
 const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(pw,salt,64).toString('hex');
 accounts[name.toLowerCase()]={salt,hash,characters:[{name,job:1,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:25,xp:0,gold:0,position:{world:'Crystal Glade',x,dir:1,foot,layoutVersion:7},tutorial:{status:'graduated'}}]};
}
fs.writeFileSync(path.join(tmp,'world.json'),JSON.stringify({accounts,usedInvites:[]}));
const srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18844',GAIA_DATA:tmp},stdio:['ignore','ignore','inherit']});
async function post(route,b,token){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
const version={worldVersion:5,explorationVersion:7,motionVersion:3};
let ws;
try{
 let h;for(let i=0;i<100;i++){try{h=await (await fetch(base+'/health')).json();if(h.ok)break;}catch{}await sleep(50);}
 assert.equal(h.motionVersion,3);assert.equal(h.release,'0.0.45');
 const token=(await post('/login',{user:'Mover',password:pw})).token;assert.ok(token);
 const j=await post('/join',{slot:0,...version},token);assert.equal(j.motionVersion,3);assert.equal(j.players.find(p=>p.id===j.self).vx,0);
 const invalid=await post('/pulse',{seq:1,move:0,vertical:0,jump:false,holdJump:'fake',attack:false},token);assert.equal(invalid.status,400);
 ws=new WebSocket(base.replace('http','ws')+'/realm');await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej);});
 let latest,frames=[];ws.on('message',raw=>{const b=JSON.parse(raw);if(b.players){latest=b;frames.push(b.players.find(p=>p.id===b.self));}});
 ws.send(JSON.stringify({type:'auth',protocol:1,token,slot:0,...version}));
 for(let i=0;i<60&&!latest;i++)await sleep(30);
 assert.equal(latest.motionVersion,3);
 let seq=1;
 const send=(m=0,v=0,jump=false,holdJump=false)=>ws.send(JSON.stringify({type:'input',protocol:1,seq:seq++,move:m,vertical:v,jump,holdJump,attack:false,skill:-1,pickup:false,respawn:false,chat:''}));
 send(1);await sleep(240);send(1);await sleep(90);assert.ok(frames.some(p=>p.vx>0&&p.vx<310));assert.ok(frames.some(p=>p.vx===310));
 send();await sleep(210);assert.equal(frames.at(-1).vx,0);
 async function hop(hold){
  frames=[];send(0,0,true,hold);
  for(let i=0;i<8;i++){await sleep(105);send(0,0,false,hold);}
  await sleep(170);assert.ok(frames.some(p=>!p.grounded));assert.equal(frames.at(-1).foot,0);return 544-Math.min(...frames.map(p=>p.y));
 }
 const short=await hop(false),full=await hop(true);assert.ok(full>short+35,[short,full]);assert.ok(full>85);
 ws.close();await sleep(100);
 const d=(await post('/login',{user:'Dropper',password:pw})).token;
 const dj=await post('/join',{slot:0,...version},d);assert.equal(dj.players.find(p=>p.id===dj.self).foot,1);
 let pulse=await post('/pulse',{seq:1,move:0,vertical:1,jump:true,holdJump:false,attack:false},d);assert.ok(pulse.ok);
 await sleep(120);pulse=await post('/pulse',{seq:2,move:0,vertical:0,jump:false,holdJump:false,attack:false},d);
 assert.ok(pulse.players.find(p=>p.id===pulse.self).y>MAPS[0].platforms[1][2]);await sleep(650);
 pulse=await post('/pulse',{seq:3,move:0,vertical:0,jump:false,holdJump:false,attack:false},d);assert.equal(pulse.players.find(p=>p.id===pulse.self).foot,0);
 await post('/leave',{},d);const old=await post('/join',{slot:0,worldVersion:5,explorationVersion:6},d);assert.equal(old.status,409);
 console.log('PASS: real v44 HTTP/WS negotiation, release, input validation, acceleration/stop, short vs held jump, upper-ledge drop and v42 client rejection.');
}finally{ws?.terminate();const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;fs.rmSync(tmp,{recursive:true,force:true});}

import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {MAPS} from './exploration.mjs';import {ZONES} from './world.mjs';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gaia-v40-wire-')),base='http://127.0.0.1:18799',pw='temporary-v40-test-pass',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const m=MAPS[0],cl=m.climbers.find(c=>c.topId===m.wingFoot),f=m.platforms[cl.bottomId],accounts={};
for(const [user,x,foot] of [['Summit',cl.x,cl.bottomId],['OldSave',700,undefined],['InvalidFoot',700,m.wingFoot],['OldLayout',cl.x,cl.bottomId]]){
 const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(pw,salt,64).toString('hex');
 accounts[user.toLowerCase()]={salt,hash,characters:[{name:user,job:1,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:25,xp:0,gold:1000,position:{world:ZONES[0].name,x,dir:1,...(user==="OldLayout"?{}:{layoutVersion:7}),...(foot===undefined?{}:{foot})},tutorial:{status:'graduated'}}]};
}
fs.writeFileSync(path.join(tmp,'world.json'),JSON.stringify({accounts,usedInvites:[]}));
const srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18799',GAIA_DATA:tmp},stdio:['ignore','ignore','inherit']});
async function post(route,b,token){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
const version={worldVersion:5,explorationVersion:7},mine=b=>b.players.find(p=>p.id===b.self);
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)break;}catch{}await sleep(50);}
 const h=await (await fetch(base+'/health')).json();assert.equal(h.release,'0.0.44');assert.equal(h.explorationVersion,7);
 const token=(await post('/login',{user:'Summit',password:pw})).token;assert.ok(token);
 assert.equal((await post('/join',{slot:0,worldVersion:5,explorationVersion:5},token)).status,409);
 let r=await post('/join',{slot:0,...version},token);assert.ok(r.ok);assert.equal(mine(r).foot,cl.bottomId);assert.equal(mine(r).y,f[2]);assert.equal(r.zoneWidth,m.width);
 for(let i=1;i<=12;i++){r=await post('/pulse',{seq:i,move:0,vertical:i===12?0:-1,jump:false,attack:false,skill:-1,pickup:false,respawn:false,chat:''},token);await sleep(150);}
 r=await post('/pulse',{seq:13,move:0,vertical:0,jump:false,attack:false,skill:-1,pickup:false,respawn:false,chat:''},token);assert.equal(mine(r).foot,m.wingFoot);assert.equal(mine(r).y,m.platforms[m.wingFoot][2]);
 await post('/leave',{},token);r=await post('/join',{slot:0,...version},token);assert.equal(mine(r).foot,m.wingFoot);assert.equal(mine(r).y,m.platforms[m.wingFoot][2]);
 for(const name of ['OldSave','InvalidFoot','OldLayout']){const t=(await post('/login',{user:name,password:pw})).token;assert.ok(t);const j=await post('/join',{slot:0,...version},t);assert.equal(mine(j).foot,0);assert.equal(mine(j).y,544);}
 console.log('PASS: real HTTP v40 version gate, negative-Y ladder ascent, validated summit foothold persisted on rejoin, legacy/invalid footholds safely restore to ground.');
}finally{const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;fs.rmSync(tmp,{recursive:true,force:true});}

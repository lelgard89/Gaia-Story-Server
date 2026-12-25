import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const data=mkdtempSync(path.join(os.tmpdir(),'gaia-foundation-')),base='http://127.0.0.1:18789',wsUrl='ws://127.0.0.1:18789/realm';
let srv;const openSockets=new Set();
async function start(extra={}){
 srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18789',GAIA_DATA:data,GAIA_INVITES:'foundation-test-key-a,foundation-test-key-b',...extra},stdio:['ignore','pipe','inherit']});
 for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)return;}catch{}await sleep(40);}throw Error('Server did not start');
}
async function stop(){if(!srv||srv.exitCode!==null)return;const finished=new Promise(r=>srv.once('exit',r));srv.kill();await finished;}
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
async function connect(token,slot=0){
 const ws=new WebSocket(wsUrl);openSockets.add(ws);
 const frames=[];ws.on('message',b=>frames.push(JSON.parse(b.toString())));ws.on('close',()=>openSockets.delete(ws));
 await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej);});
 ws.send(JSON.stringify({protocol:1,type:'auth',token,slot,worldVersion:5,explorationVersion:5}));
 const peer={ws,frames,send(input){ws.send(JSON.stringify({protocol:1,type:'input',...input}));}};
 return peer;
}
async function wait(peer,pred,timeout=1800){
 const start=Date.now();
 while(Date.now()-start<timeout){const i=peer.frames.findIndex(pred);if(i>=0)return peer.frames.splice(i,1)[0];await sleep(10);}
 throw Error('Timed out. Recent frames: '+JSON.stringify(peer.frames.slice(-2)));
}
const look=[0,0,0,0,0,0],extra=[0,0,0,0,0,0,0],pw='test-password-123';
const mine=(s,id='tester1')=>s.players.find(p=>p.id===id);
const input=(seq,move=0,jump=false,attack=false,chat='')=>({seq,move,jump,attack,chat,x:99999,y:0,gold:9999});
try{
 await start();
 let h=await(await fetch(base+'/health')).json();assert.equal(h.network,3);assert.equal(h.websocket,true);assert.equal(h.tickRate,60);assert.equal(h.snapshotRate,15);assert.equal(h.maintenance,false);
 const invalid=await connect('invalid');await wait(invalid,f=>f.type==='error'&&f.code==='session_expired');
 console.log('PASS: health advertises WebSockets; unauthenticated socket rejected.');
 const a=await post('/register',{user:'Tester1',password:pw,invite:'foundation-test-key-a'}),b=await post('/register',{user:'Tester2',password:pw,invite:'foundation-test-key-b'});
 assert.ok(a.ok&&b.ok);assert.ok(a.websocket);
 assert.ok((await post('/create',{name:'Aster',job:1,look,extra},a.token)).ok);
 assert.ok((await post('/create',{name:'Briar',job:2,look,extra},b.token)).ok);
 assert.ok((await post('/join',{slot:0,worldVersion:5,explorationVersion:5},a.token)).ok);
 assert.ok((await post('/join',{slot:0,worldVersion:5,explorationVersion:5},b.token)).ok);
 const p=await connect(a.token),q=await connect(b.token);
 const w=await wait(p,f=>f.type==='welcome');assert.equal(w.players.length,2);assert.equal(mine(w).name,'Aster');assert.equal(w.resumed,false);
 await wait(q,f=>f.type==='welcome');
 const compact=await wait(p,f=>f.type==='snapshot');assert.equal(compact.compact,true);assert.ok(!Object.hasOwn(mine(compact),'name'));assert.ok(!Object.hasOwn(compact,'chat'));
 console.log('PASS: two authenticated clients; full welcome and compact streaming snapshots.');
 p.send(input(1,1,false,false,'Hello Gaia'));await wait(p,f=>f.type==='ack'&&f.seq===1);
 // Input and snapshots are independent; the second client sees movement + chat.
 await wait(q,f=>f.type==='snapshot'&&f.chat?.some(c=>c.text==='Hello Gaia'));
 await sleep(450);
 const moved=await wait(q,f=>f.type==='snapshot'&&mine(f).x>400);
 assert.equal(mine(moved).gold,0);
 p.send(input(2,0,true));const ack=await wait(p,f=>f.type==='ack'&&f.seq===2);assert.equal(ack.jumped,true);
 const airborne=await wait(p,f=>f.type==='snapshot'&&mine(f).y<520);assert.ok(mine(airborne).y<520&&mine(airborne).x<550);
 p.send(input(2,1));await wait(p,f=>f.type==='error'&&f.code==='stale');p.send({...input(3),move:99});await wait(p,f=>f.type==='error'&&f.code==='input');
 console.log('PASS: authoritative movement/jump, rejected replay/forged input.');
 // Reconnect a dropped connection with same token and active character; HTTP can resume too.
 p.ws.terminate();await sleep(100);
 const resumed=await connect(a.token);const w2=await wait(resumed,f=>f.type==='welcome');
 assert.equal(w2.resumed,false);assert.ok(mine(w2).x>400);
 resumed.send(input(4,-1));await wait(resumed,f=>f.type==='ack'&&f.seq===4);
 await sleep(180);resumed.ws.terminate();await sleep(60);
 const fallback=await post('/resume',{slot:0,worldVersion:5,explorationVersion:5},a.token);assert.ok(fallback.ok);assert.equal(fallback.resumed,false);
 const httpPulse=await post('/pulse',input(5,0),a.token);assert.ok(httpPulse.ok);assert.ok(mine(httpPulse).x>350);
 const savedX=mine(httpPulse).x;
 console.log('PASS: dropped socket reconnects at same position; HTTPS fallback resumes the active character.');
 const r=await connect(a.token);await wait(r,f=>f.type==='welcome');
 const duplicate=await post('/login',{user:'Tester1',password:pw});assert.ok(duplicate.ok);await wait(r,f=>f.type==='error'&&f.code==='session_expired');
 assert.equal((await post('/pulse',input(6),a.token)).status,401);
 const again=await post('/join',{slot:0,worldVersion:5,explorationVersion:5},duplicate.token);assert.ok(again.ok);assert.ok(Math.abs(mine(again).x-savedX)<10);
 const newer=await connect(duplicate.token);await wait(newer,f=>f.type==='welcome');
 newer.send(input(1,1));await wait(newer,f=>f.type==='ack'&&f.seq===1);await sleep(390);
 newer.send(input(2,0));await wait(newer,f=>f.type==='ack'&&f.seq===2);
 const at=await wait(newer,f=>f.type==='snapshot'&&mine(f).ack===2);
 const beforeRestart=mine(at).x;
 console.log('PASS: duplicate login revokes the old session, and saved position restores on rejoin.');
 // While connected, checkpoint position without needing a logout.
 const periodStart=Date.now();
 while(Date.now()-periodStart<5300){newer.send(input(3+Math.floor((Date.now()-periodStart)/250),0));await sleep(250);}
 const stored=JSON.parse(readFileSync(path.join(data,'world.json'),'utf8'));
 assert.ok(Math.abs(stored.accounts.tester1.characters[0].position.x-beforeRestart)<10);
 assert.ok(!JSON.stringify(stored).includes(pw)&&!JSON.stringify(stored).includes(duplicate.token));
 console.log('PASS: periodic authoritative position persistence; no plaintext password or session token in database.');
 const stopPromise=stop();await wait(newer,f=>f.type==='maintenance');await stopPromise;
 await start();assert.equal((await post('/resume',{slot:0,worldVersion:5,explorationVersion:5},duplicate.token)).status,401);
 const fresh=await post('/login',{user:'Tester1',password:pw});const restored=await post('/join',{slot:0,worldVersion:5,explorationVersion:5},fresh.token);
 assert.ok(Math.abs(mine(restored).x-beforeRestart)<10);assert.equal(mine(restored).y,544);
 console.log('PASS: graceful restart notice and saved position across restart; expired in-memory session requires sign-in.');
 await stop();await start({GAIA_MAINTENANCE:'true',GAIA_MAINTENANCE_MESSAGE:'Scheduled realm work'});
 h=await(await fetch(base+'/health')).json();assert.equal(h.maintenance,true);assert.equal(h.maintenanceMessage,'Scheduled realm work');assert.equal((await post('/login',{user:'Tester1',password:pw})).status,503);
 console.log('PASS: maintenance status and blocked logins.');
}finally{for(const ws of openSockets)ws.terminate();await stop();rmSync(data,{recursive:true,force:true});}

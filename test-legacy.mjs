import {spawn} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const base='http://127.0.0.1:18787',data=mkdtempSync(path.join(os.tmpdir(),'gaia-test-'));
let srv;
async function start(){
 srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18787',GAIA_DATA:data,GAIA_INVITES:'integration-key-alpha-1,integration-key-alpha-2'},stdio:['ignore','pipe','inherit']});
 for(let i=0;i<80;i++){try{if((await fetch(base+'/health')).ok)return;}catch{}await sleep(50);}throw Error('Server did not start');
}
async function stop(){if(!srv||srv.exitCode!==null)return;const finished=new Promise(r=>srv.once('exit',r));srv.kill();await finished;}
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
const look=[0,0,0,0,0,0],extra=[0,0,0,0,0,0,0],pw='test-password-123';
try{
 await start();
 assert.equal((await post('/join',{slot:0,worldVersion:5,explorationVersion:5})).status,401);
 assert.equal((await post('/register',{user:'Tester1',password:pw,invite:'invalid'})).ok,false);
 const a=await post('/register',{user:'Tester1',password:pw,invite:'integration-key-alpha-1'});assert.ok(a.ok);
 assert.equal((await post('/register',{user:'Other1',password:pw,invite:'integration-key-alpha-1'})).ok,false);
 const b=await post('/register',{user:'Tester2',password:pw,invite:'integration-key-alpha-2'});assert.ok(b.ok);
 assert.equal((await post('/login',{user:'Tester1',password:'wrong-password'})).ok,false);
 assert.equal((await post('/create',{name:'Aster',job:99,look,extra},a.token)).ok,false);
 assert.ok((await post('/create',{name:'Aster',job:1,look,extra},a.token)).ok);
 assert.equal((await post('/create',{name:'Aster',job:2,look,extra},b.token)).ok,false);
 assert.ok((await post('/create',{name:'Briar',job:2,look,extra},b.token)).ok);
 assert.equal((await post('/join',{slot:0},a.token)).status,409);
 assert.ok((await post('/join',{slot:0,worldVersion:5,explorationVersion:5},a.token)).ok);
 const joined=await post('/join',{slot:0,worldVersion:5,explorationVersion:5},b.token);assert.equal(joined.players.length,2);assert.equal(joined.zone,11);
 // Exercise confirmed tutorial skip via real movement and server validation before the old glade checks.
 for(const token of [a.token,b.token])await post('/pulse',{seq:1,move:1,jump:false,attack:false},token);
 await sleep(520);
 for(const token of [a.token,b.token]){const skipped=await post('/pulse',{seq:2,move:0,jump:false,attack:false,rpg:{action:'tutorialSkip',id:6}},token);assert.equal(skipped.zone,0);}
 await sleep(60);
 
 console.log('PASS: invitations, authentication, character validation, shared world');
 let seq=2,seqB=2,latest;
 const pulse=(token,n,move=0,attack=false,chat='',jump=false)=>post('/pulse',{seq:n,move,jump,attack,chat,x:99999,gold:9999},token);
 for(let i=0;i<15;i++){latest=await pulse(a.token,++seq,1,false,i===0?'Hello Briar':'');await sleep(120);}
 const me=latest.players.find(p=>p.id==='tester1');assert.ok(me.x>650&&me.x<1000);assert.ok(me.gold===0);assert.ok(latest.chat.some(c=>c.text==='Hello Briar'));
 const other=await pulse(b.token,++seqB);assert.ok(other.players.find(p=>p.id==='tester1').x>650);assert.ok(other.chat.some(c=>c.text==='Hello Briar'));console.log('PASS: synchronized server movement, chat, ignored forged position and currency');
 await sleep(120);
 for(let i=0;i<27;i++){latest=await pulse(a.token,++seq,0,true);if(latest.players.find(p=>p.id==='tester1').gold>0)break;await sleep(120);}
 assert.ok(latest.players.find(p=>p.id==='tester1').gold>0);assert.ok(latest.players.find(p=>p.id==='tester1').xp>=25);
 console.log('PASS: server-controlled combat, XP and gold');
 assert.ok((await post('/leave',{},a.token)).ok);assert.ok((await post('/logout',{},b.token)).ok);assert.equal((await post('/join',{slot:0,worldVersion:5,explorationVersion:5},b.token)).status,401);
 const stored=readFileSync(path.join(data,'world.json'),'utf8');assert.ok(!stored.includes(pw));assert.ok(JSON.parse(stored).accounts.tester1.characters[0].gold>0);
 await stop();await start();const again=await post('/login',{user:'tester1',password:pw});assert.ok(again.ok);assert.ok(again.characters[0].gold>0);
 console.log('PASS: logout invalidation, password hashing and restart persistence');
} finally {await stop();rmSync(data,{recursive:true,force:true});}

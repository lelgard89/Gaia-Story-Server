import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {WebSocket} from 'ws';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),data=mkdtempSync(path.join(os.tmpdir(),'gaia-admin-test-')),port=18797,base='http://127.0.0.1:'+port;
const key=crypto.randomBytes(32).toString('hex'),pw='temporary-owner-test-1',newPW='different-test-password-2',look=[0,0,0,0,0,0],extra=[0,0,0,0,0,0,0];
const accounts={};for(const [user,name] of [['staff','Aster'],['ordinary','Briar']]){const salt=crypto.randomBytes(16).toString('hex');accounts[user]={salt,hash:crypto.scryptSync(pw,salt,64).toString('hex'),characters:[{name,job:1,level:30,gold:111,xp:0,look,extra,position:{world:'Lumenbrook Village',x:850,dir:1}}]};}
writeFileSync(path.join(data,'world.json'),JSON.stringify({accounts,usedInvites:[]}));
let srv,ws;async function start(envKey=key){srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,GAIA_DATA:data,HOST:'127.0.0.1',PORT:String(port),GAIA_ADMIN_KEY:envKey},stdio:['ignore','ignore','inherit']});for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)return;}catch{}await sleep(40);}throw Error('Server did not start');}
async function stop(){if(ws){ws.terminate();ws=null;}if(srv&&srv.exitCode===null){const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;}}
async function post(route,b,token=''){const r=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});return {status:r.status,...await r.json()};}
const admin=(b,k=key)=>post('/admin/api',b,k),version={worldVersion:5,explorationVersion:5},join=token=>post('/join',{slot:0,...version},token);
const login=(user,password=pw,remember=false)=>post('/login',{user,password,remember},'');
const packet=(seq,chat,more={})=>({seq,move:0,jump:false,attack:false,skill:-1,chat,...more});
try{
 await start('');
 assert.equal((await fetch(base+'/admin')).status,404);await stop();await start();
 const page=await fetch(base+'/admin');assert.equal(page.status,200);assert.ok((await page.text()).includes('Owner access'));assert.ok(page.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
 const a=await login('staff',pw,true),b=await login('ordinary',pw,true);assert.ok(a.ok&&b.ok);
 assert.equal((await admin({action:'list'},a.token)).status,401);
 assert.equal((await admin({action:'list'},'wrong')).status,401);
 const list=await admin({action:'list'});assert.equal(list.total,2);assert.ok(!JSON.stringify(list).includes('hash')&&!JSON.stringify(list).includes('salt')&&!JSON.stringify(list).includes(a.rememberToken));
 let j=await join(a.token);assert.equal(j.players[0].gm,false);
 await join(b.token);
 let p=await post('/pulse',packet(1,'/announce forged',{gm:true,role:'gm'}),a.token);assert.ok(p.rpg.message.includes('Only a Game Master'));assert.ok(!p.chat.some(c=>c.text.includes('forged')));
 const changed=await admin({action:'account',user:'staff',username:'staff',role:'gm',disabled:false});assert.ok(changed.ok);
 assert.equal((await post('/pulse',packet(2,'hello'),a.token)).status,401);assert.equal((await post('/remember',{user:'staff',rememberToken:a.rememberToken})).status,401);
 let g=await login('staff',pw,true);assert.equal((await join(g.token)).players.find(x=>x.id==='staff').gm,true);
 // Real socket welcome carries privileged display role; ordinary token cannot grant itself role.
 ws=new WebSocket('ws://127.0.0.1:'+port+'/realm');const welcome=new Promise((resolve,reject)=>{ws.on('error',reject);ws.on('message',raw=>{let f=JSON.parse(raw);if(f.type==='welcome')resolve(f);});});
 await new Promise(resolve=>ws.on('open',resolve));ws.send(JSON.stringify({type:'auth',protocol:1,token:g.token,slot:0,...version}));assert.equal((await welcome).players.find(x=>x.id==='staff').gm,true);ws.terminate();ws=null;await sleep(70);
 p=await post('/pulse',packet(1,'/announce Realm hello'),g.token);assert.ok(p.chat.some(c=>c.gm===true&&c.text==='[Realm] Realm hello'));
 await sleep(1250);p=await post('/pulse',packet(2,'/mute Briar'),g.token);assert.ok(p.rpg.message.includes('mute applied'));
 p=await post('/pulse',packet(1,'This should not appear'),b.token);assert.ok(p.rpg.message.includes('muted'));assert.ok(!p.chat.some(c=>c.text.includes('should not appear')));
 await sleep(1250);await post('/pulse',packet(3,'/unmute Briar'),g.token);
 await sleep(100);p=await post('/pulse',packet(2,'Unmuted'),b.token);assert.ok(p.chat.some(c=>c.text==='Unmuted'&&!c.gm));
 assert.equal((await admin({action:'character',user:'ordinary',slot:0,name:'Briar',level:31,xp:5,gold:550,customTitle:'<GM>'})).status,400);
 let edit=await admin({action:'character',user:'ordinary',slot:0,name:'BriarNew',level:31,xp:5,gold:550,customTitle:'Silver Warden'});assert.ok(edit.ok);assert.equal(edit.account.characters[0].gold,550);
 assert.equal((await post('/pulse',packet(3,'old'),b.token)).status,401);
 assert.ok((await admin({action:'account',user:'ordinary',username:'renamed',role:'player',disabled:false})).ok);
 assert.equal((await login('ordinary')).status,401);let q=await login('renamed',pw,true);assert.ok(q.ok);
 j=await join(q.token);const c=j.players.find(p=>p.id==='renamed');assert.equal(c.name,'BriarNew');assert.equal(c.displayTitle,'Silver Warden');assert.equal(c.gm,false);assert.equal(c.level,31);assert.equal(c.gold,550);
 assert.ok((await admin({action:'resetPassword',user:'renamed',password:newPW})).ok);assert.equal((await login('renamed')).status,401);assert.equal((await post('/remember',{user:'renamed',rememberToken:q.rememberToken})).status,401);
 q=await login('renamed',newPW,true);assert.ok(q.ok);assert.ok((await admin({action:'account',user:'renamed',username:'renamed',role:'player',disabled:true})).ok);assert.equal((await login('renamed',newPW)).status,403);
 assert.ok((await admin({action:'account',user:'renamed',username:'renamed',role:'player',disabled:false})).ok);
 q=await login('renamed',newPW);assert.ok(q.ok);await join(q.token);await sleep(1250);
 p=await post('/pulse',packet(4,'/kick BriarNew'),g.token);assert.ok(p.rpg.message.includes('kick applied'));assert.equal((await post('/pulse',packet(1,'old'),q.token)).status,401);
 await stop();await start();const disk=JSON.parse(readFileSync(path.join(data,'world.json'),'utf8'));assert.equal(disk.accounts.staff.role,'gm');assert.equal(disk.accounts.renamed.characters[0].customTitle,'Silver Warden');assert.ok(disk.adminAudit.length>=8);assert.ok(!JSON.stringify(disk).includes(newPW)&&!JSON.stringify(disk).includes(key));
 console.log('PASS: admin disabled without key; key-only authorization; redacted accounts; no forged GM rights; live HTTP/WS staff badge; announce, mute, unmute, kick; account rename, disable, password reset, character edits, audit, token revocation and restart persistence.');
}finally{await stop();rmSync(data,{recursive:true,force:true});}

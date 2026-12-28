import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomBytes} from 'node:crypto';import assert from 'node:assert/strict';
import {ensureProgress} from './progression.mjs';import {ensureExplore} from './exploration.mjs';import {recordCompanionKill} from './companion-telemetry.mjs';
const tmp=mkdtempSync(join(tmpdir(),'gaia-57-wire-')),id=randomBytes(32).toString('hex'),secret=randomBytes(32).toString('hex'),port=18957,base='http://127.0.0.1:'+port,c={name:'Hero',job:1,level:25,xp:200,origin:'v28',tutorial:{status:'graduated'}};
ensureProgress(c);ensureExplore(c);recordCompanionKill(c,{name:'Dew Slime',zone:0});
const world=join(tmp,'world.json');writeFileSync(world,JSON.stringify({accounts:{alice:{websiteLinkId:id,characters:[c],salt:'test',hash:'test'}},usedInvites:[]}));
let srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',GAIA_DATA:tmp,GAME_BRIDGE_TOKEN:secret},stdio:['ignore','ignore','inherit']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(route,b={},status=200,token=secret){const r=await fetch(base+route,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(b)}),data=await r.json();assert.equal(r.status,status,route+' '+JSON.stringify(data));return data}
try{
 let health;for(let i=0;i<100;i++){try{health=await (await fetch(base+'/health')).json();if(health.ok)break}catch{}await sleep(50)}
 assert.equal(health.release,'0.0.45');assert.equal(health.websiteIntegration,3);assert.equal(health.websiteCompanion,57);
 await request('/website-companion57',{link_id:id},401,'ee'.repeat(32));assert.equal((await request('/website-companion57',{link_id:id})).characters[0].kills.total,1);
 assert.equal((await request('/website-catalog57')).quests.length,74);
 await request('/website-privacy',{link_id:id,character:'Hero',public:true,equipment:false});await request('/website-season-privacy57',{link_id:id,character:'Hero',public:true});
 assert.equal((await request('/website-season57')).rows[0].kills,1);
 const saved=JSON.parse(readFileSync(world,'utf8'));assert.equal(saved.accounts.alice.characters[0].companionTelemetry.total,1);assert.equal(saved.accounts.alice.characters[0].companionSeasonPublic,true);
 console.log('PASS local v44 HTTP server, compatible health, bridge authorization, live catalog, storage persistence and monthly rank.');
}finally{if(srv.exitCode===null){const done=new Promise(r=>srv.once('exit',r));srv.kill('SIGTERM');await done}rmSync(tmp,{force:true,recursive:true})}

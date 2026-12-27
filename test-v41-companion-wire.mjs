import {spawn} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {MAPS} from './exploration.mjs';import {ZONES} from './world.mjs';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'gaia-v41-')),base='http://127.0.0.1:18801',password='temporary-test-only',secret=crypto.randomBytes(32).toString('hex');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const m=MAPS[0],f=m.platforms[m.wingFoot];
const accounts={};
for(const [user,name] of [['alice','SummitHero'],['bob','OtherHero']]){
 const salt=crypto.randomBytes(16).toString('hex'),hash=crypto.scryptSync(password,salt,64).toString('hex');
 accounts[user]={salt,hash,characters:[{name,job:1,look:[0,0,0,0,0,0],extra:[0,0,0,0,0,0,0],level:25,xp:0,gold:101234,position:{world:ZONES[0].name,x:Math.round((f[0]+f[1])/2),dir:1,foot:m.wingFoot,layoutVersion:7},tutorial:{status:'graduated'}}]};
}
fs.writeFileSync(path.join(temp,'world.json'),JSON.stringify({accounts,usedInvites:[]}));
const srv=spawn(process.execPath,[new URL('./server.mjs',import.meta.url).pathname],{env:{...process.env,HOST:'127.0.0.1',PORT:'18801',GAIA_DATA:temp,GAME_BRIDGE_TOKEN:secret,GAIA_PUBLIC_CHARACTERS:'SummitHero',GAIA_PUBLIC_EQUIPMENT:'SummitHero'},stdio:['ignore','ignore','inherit']});
const originalFetch=globalThis.fetch;
async function call(route,b={},token,status=200){const r=await originalFetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({protocol:1,...b})});const d=await r.json();assert.equal(r.status,status,route+' '+JSON.stringify(d));return d;}
try{
 let h;for(let i=0;i<100;i++){try{h=await (await originalFetch(base+'/health')).json();if(h.ok)break;}catch{}await sleep(50);}
 assert.equal(h.release,'0.0.43');assert.equal(h.explorationVersion,7);assert.equal(h.mapExpansionVersion,2);assert.equal(h.websiteIntegration,1);assert.equal(h.websiteBridgeConfigured,true);assert.ok(!JSON.stringify(h).includes(secret));
 const token=(await call('/login',{user:'alice',password})).token;assert.match(token,/^[a-f0-9]{64}$/);
 const bob=(await call('/login',{user:'bob',password})).token;
 await call('/join',{slot:0,worldVersion:5,explorationVersion:5},token,409);
 const j=await call('/join',{slot:0,worldVersion:5,explorationVersion:7},token);assert.equal(j.zoneWidth,m.width);assert.equal(j.players.find(p=>p.id===j.self).foot,m.wingFoot);
 await call('/website-code',{},null,401);await call('/website-metrics',{},token,401);
 const code=(await call('/website-code',{},token)).code;assert.match(code,/^[a-f0-9]{32}$/);
 const other=(await call('/website-code',{},bob)).code;
 await call('/website-code',{},token,429);
 await call('/website-claim',{code},token,401);
 const id=(await call('/website-claim',{code},secret)).link_id;
 await call('/website-claim',{code},secret,410);
 const linked=await call('/website-character',{link_id:id},secret);assert.equal(linked.release,'0.0.43');assert.equal(linked.characters[0].name,'SummitHero');assert.equal(linked.characters[0].online,true);assert.equal(linked.characters[0].level,25);assert.equal(linked.characters[0].gear.length,12);
 assert.ok(!JSON.stringify(linked).includes('101234'));assert.ok(!JSON.stringify(linked).includes('alice'));assert.ok(!JSON.stringify(linked).includes('OtherHero'));assert.ok(!JSON.stringify(linked).includes('position'));
 const metrics=await call('/website-metrics',{},secret);assert.equal(metrics.release,'0.0.43');assert.equal(metrics.population,1);assert.equal(metrics.classes[1],1);
 const pub=await originalFetch(base+'/website-public',{headers:{Authorization:'Bearer '+secret}});assert.equal(pub.status,200);assert.deepEqual((await pub.json()).characters.map(c=>c.name),['SummitHero']);
 await call('/website-character',{link_id:id},bob,401);
 await call('/website-revoke',{},token);await call('/website-character',{link_id:id},secret,404);
 const otherId=(await call('/website-claim',{code:other},secret)).link_id;assert.notEqual(id,otherId);assert.equal((await call('/website-character',{link_id:otherId},secret)).characters[0].name,'OtherHero');
 console.log('PASS: v42 real realm health, v40 expanded summit join, old geometry rejected, authenticated link codes, replay protection, private profiles, metrics, public opt-in, revocation and account isolation.');
 // Optional Website 4.0 end-to-end verification, with its actual API and local D1 fixture.
 if(process.env.GAIA_WEBSITE_DIR){
  const web=path.resolve(process.env.GAIA_WEBSITE_DIR);
  const {fixture}=await import(new URL('file://'+web+'/tests/fixture.mjs'));
  const {DB,sqlite}=fixture();
  const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(web+'/functions/api/[[route]].js')).toString('base64'));
  const env={DB,AUTH_PEPPER:'ab'.repeat(32),GAME_BRIDGE_TOKEN:secret};
  const tokens={};for(const [n,name,role] of [[1,'AliceWeb','player'],[2,'BobWeb','player'],[3,'AdminWeb','admin']]){
   const t=n.toString(16).repeat(64);tokens[name]=t;
   sqlite.prepare('INSERT INTO users(id,username,email,password_hash,role) VALUES (?,?,?,?,?)').run(n,name,name+'@example.invalid','test hash',role);
   sqlite.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (?,?,?)').run(crypto.createHash('sha256').update(t).digest('hex'),n,new Date(Date.now()+86400000).toISOString());
  }
  globalThis.fetch=(url,opts)=>{const u=new URL(url);assert.equal(u.origin,'https://gaia-story-server-production.up.railway.app');return originalFetch(base+u.pathname+u.search,opts);};
  const origin='https://test.pages.dev';
  async function webcall(route,user,b,status=200){
   const r=await onRequest({request:new Request(origin+'/api/integration/'+route,{method:b===undefined?'GET':'POST',headers:{'CF-Connecting-IP':'192.0.2.'+(Object.keys(tokens).indexOf(user)+1),Cookie:'__Host-gaia='+tokens[user],...(b===undefined?{}:{Origin:origin,'Content-Type':'application/json'})},body:b===undefined?undefined:JSON.stringify(b)}),env});
   const d=await r.json();assert.equal(r.status,status,route+' '+JSON.stringify(d));return d;
  }
  await sleep(10100);const fresh=(await call('/website-code',{},token)).code;
  const feed=await webcall('feed','AliceWeb');assert.ok(Array.isArray(feed.news));
  await webcall('link','AliceWeb',{code:fresh});
  const webprofile=await webcall('characters','AliceWeb');assert.equal(webprofile.characters[0].name,'SummitHero');assert.equal(webprofile.characters[0].level,25);
  await webcall('characters','BobWeb',undefined,409);await webcall('link','BobWeb',{code:fresh},410);
  const sample=await webcall('sample','AdminWeb',{});assert.equal(sample.state,'online');assert.equal(sample.details.population,1);
  await call('/website-revoke',{},token);await webcall('characters','AliceWeb',undefined,409);
  console.log('PASS: unmodified Website 4.0 API + actual v42 realm: feed, website claim, armory, account isolation, admin metrics and game-side revocation.');
 }
}finally{globalThis.fetch=originalFetch;const done=new Promise(r=>srv.once('exit',r));srv.kill();await done;fs.rmSync(temp,{recursive:true,force:true});}

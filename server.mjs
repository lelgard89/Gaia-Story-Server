import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(crypto.scrypt);
const DATA = path.resolve(process.env.GAIA_DATA || './data');
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const LIMIT = 25;
const PROTOCOL = 1;
const GROUND = 544, WIDTH = 2600;
const dbFile = path.join(DATA, 'world.json');
fs.mkdirSync(DATA,{recursive:true,mode:0o700});
const db = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile,'utf8')) : {accounts:{},usedInvites:[]};
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
db.accounts=Object.assign(Object.create(null),db.accounts);
const inviteHashes = new Set((process.env.GAIA_INVITES || '').split(',').filter(s=>s.length>=16).map(sha));
const sessions = new Map(), players = new Map(), authLimits = new Map(), chats = [];
const enemies = Array.from({length:7},(_,i)=>({id:i+1,x:760+i*260,home:760+i*260,hp:50,maxhp:50,respawn:0,hitAt:0,dir:1}));
let chatSeq=0, dirty=false, hashing=0;
const safe = s => typeof s==='string' && /^[A-Za-z0-9_]{3,16}$/.test(s) && !['__proto__','constructor','prototype'].includes(s.toLowerCase());
async function passwordHash(password,salt){if(hashing>=4)throw Error('Busy');hashing++;try{return await scrypt(password,salt,64);}finally{hashing--;}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function save(){const temp=dbFile+'.tmp';fs.writeFileSync(temp,JSON.stringify(db),{mode:0o600});fs.renameSync(temp,dbFile);dirty=false;}
function envelope(c){return {name:c.name,job:c.job,look:c.look,extra:c.extra,level:c.level,xp:c.xp,gold:c.gold};}
function result(res,body,code=200){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));}
const deny=(res,message,code=400)=>result(res,{ok:false,message},code);
function remove(user){players.delete(user);}
function tokenFor(user){for(const [k,v] of sessions)if(v.user===user)sessions.delete(k);remove(user);const token=crypto.randomBytes(32).toString('hex');sessions.set(sha(token),{user,expires:Date.now()+12*3600000});return token;}
function authenticate(req){const a=req.headers.authorization||'';if(!/^Bearer [a-f0-9]{64}$/.test(a))return null;const key=sha(a.slice(7));const s=sessions.get(key);if(!s||s.expires<Date.now()){sessions.delete(key);return null;}return {...s,key};}
function rateAuth(req,user){const now=Date.now();const keys=['ip:'+req.socket.remoteAddress,'user:'+user];for(const k of keys){const r=authLimits.get(k);if(r&&r.until>now&&r.count>= (k.startsWith('ip:')?30:8))return false;}for(const k of keys){let r=authLimits.get(k);if(!r||r.until<=now)r={count:0,until:now+60000};r.count++;authLimits.set(k,r);}return true;}
async function body(req){let n=0,parts=[];for await(const chunk of req){n+=chunk.length;if(n>8192)throw Error('Request too large');parts.push(chunk);}const b=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!b||typeof b!=='object'||Array.isArray(b))throw Error('Invalid body');return b;}
function validArray(v,limits){return Array.isArray(v)&&v.length===limits.length&&v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=limits[i]);}
function snapshot(user){return {ok:true,protocol:PROTOCOL,self:user,players:[...players.values()].map(p=>({id:p.user,...envelope(p.c),x:Math.round(p.x),y:Math.round(p.y),dir:p.dir,moving:p.move!==0,attack:p.attackUntil>Date.now(),hp:p.hp,maxhp:100})),enemies:enemies.filter(e=>e.hp>0).map(e=>({id:e.id,x:Math.round(e.x),hp:e.hp,maxhp:e.maxhp,dir:e.dir})),chat:chats.slice(-12),population:players.size,capacity:LIMIT};}
function enter(user,c){return {user,c,x:320,y:GROUND,vy:0,dir:1,move:0,hp:100,last:Date.now(),lastPoll:0,attackUntil:0,attackAt:0,chatAt:0,lastSeq:-1};}
const server=http.createServer(async(req,res)=>{
 try{
  if(req.url==='/health'&&req.method==='GET')return result(res,{ok:true,protocol:PROTOCOL,world:'Crystal Glade',population:players.size,capacity:LIMIT});
  if(req.method!=='POST')return deny(res,'Unknown route',404);
  const b=await body(req);
  if(b.protocol!==PROTOCOL)return deny(res,'Version mismatch. Update Gaia Story.',409);
  if(req.url==='/register'||req.url==='/login'){
   if(!safe(b.user)||typeof b.password!=='string'||b.password.length<8||b.password.length>72)return deny(res,'Username: 3-16 letters/numbers/underscore. Password: 8-72 characters.');
   const user=b.user.toLowerCase();
   if(!rateAuth(req,user))return deny(res,'Too many attempts. Wait one minute.',429);
   if(req.url==='/register'){
    const invite=typeof b.invite==='string'?sha(b.invite):'';
    if(!inviteHashes.has(invite)||db.usedInvites.includes(invite))return deny(res,'Invalid or already used invitation.',403);
    if(Object.hasOwn(db.accounts,user))return deny(res,'Username unavailable.',409);
    const salt=crypto.randomBytes(16).toString('hex'), hash=(await passwordHash(b.password,salt)).toString('hex');
    // Recheck after async hashing, before consuming the key.
    if(db.usedInvites.includes(invite)||Object.hasOwn(db.accounts,user))return deny(res,'Username or invitation unavailable.',409);
    db.accounts[user]={salt,hash,characters:[]};db.usedInvites.push(invite);save();
   }else{
    const a=Object.hasOwn(db.accounts,user)?db.accounts[user]:null;
    const hash=await passwordHash(b.password,a?.salt||'f'.repeat(32));
    if(!a||!crypto.timingSafeEqual(hash,Buffer.from(a.hash,'hex')))return deny(res,'Invalid username or password.',401);
   }
   return result(res,{ok:true,token:tokenFor(user),characters:db.accounts[user].characters.map(envelope),world:'Crystal Glade',capacity:LIMIT,population:players.size});
  }
  const s=authenticate(req);if(!s)return deny(res,'Session expired. Sign in again.',401);
  const a=db.accounts[s.user];
  if(req.url==='/logout'){remove(s.user);sessions.delete(s.key);return result(res,{ok:true});}
  if(req.url==='/create'){
   if(a.characters.length>=3)return deny(res,'All online character slots are used.');
   if(!safe(b.name)||!Number.isInteger(b.job)||b.job<0||b.job>5||!validArray(b.look,[3,23,11,15,3,3])||!validArray(b.extra,[3,5,11,7,11,19,15]))return deny(res,'Invalid character name or appearance.');
   if(Object.values(db.accounts).some(ac=>ac.characters.some(c=>c.name.toLowerCase()===b.name.toLowerCase())))return deny(res,'Character name already taken.',409);
   a.characters.push({name:b.name,job:b.job,look:b.look,extra:b.extra,level:1,xp:0,gold:0});save();
   return result(res,{ok:true,characters:a.characters.map(envelope)});
  }
  if(req.url==='/join'){
   if(!Number.isInteger(b.slot)||!a.characters[b.slot])return deny(res,'Choose an online character.');
   if(!players.has(s.user)&&players.size>=LIMIT)return deny(res,'World full.',503);
   players.set(s.user,enter(s.user,a.characters[b.slot]));return result(res,snapshot(s.user));
  }
  if(req.url==='/leave'){remove(s.user);return result(res,{ok:true,characters:a.characters.map(envelope)});}
  if(req.url==='/pulse'){
   const p=players.get(s.user);if(!p)return deny(res,'Disconnected. Return to character selection.',409);
   const now=Date.now();if(now-p.lastPoll<65)return deny(res,'Slow down.',429);p.lastPoll=now;
   if(!Number.isSafeInteger(b.seq)||b.seq<=p.lastSeq)return deny(res,'Stale input.',409);
   if(![-1,0,1].includes(b.move)||![true,false,0,1].includes(b.jump)||![true,false,0,1].includes(b.attack))return deny(res,'Invalid input');
   p.last=now;p.lastSeq=b.seq;p.move=b.move;if(p.move)p.dir=p.move;
   if(b.jump&&p.y>=GROUND&&p.vy===0)p.vy=-510;
   if(b.attack&&now>=p.attackAt){
    p.attackAt=now+500;p.attackUntil=now+260;
    const target=enemies.filter(e=>e.hp>0&&Math.abs(e.x-p.x)<=120&&p.y>GROUND-90&&((e.x-p.x)*p.dir>=-20)).sort((x,y)=>Math.abs(x.x-p.x)-Math.abs(y.x-p.x))[0];
    if(target){target.hp=Math.max(0,target.hp-(18+Math.min(12,p.c.level-1)*2));if(!target.hp){target.respawn=now+6000;p.c.xp+=25;p.c.gold+=5;while(p.c.xp>=p.c.level*100&&p.c.level<200){p.c.xp-=p.c.level*100;p.c.level++;}save();}}
   }
   if(typeof b.chat==='string'&&now>=p.chatAt){
    const msg=b.chat.replace(/[^\x20-\x7e]/g,'').trim().slice(0,100);
    if(msg){p.chatAt=now+1200;chats.push({id:++chatSeq,name:p.c.name,text:msg});if(chats.length>40)chats.shift();}
   }
   return result(res,snapshot(s.user));
  }
  return deny(res,'Unknown route',404);
 }catch(e){if(!res.headersSent)deny(res,'Invalid request or server error.',400);else res.end();console.error('Request failed:',e.name);}
});
server.requestTimeout=10000;server.headersTimeout=5000;server.maxConnections=128;
let last=Date.now();
setInterval(()=>{
 const now=Date.now(),dt=Math.min(.1,(now-last)/1000);last=now;
 for(const [id,p] of players){
  if(now-p.last>12000){remove(id);continue;}
  if(now-p.last>350)p.move=0;
  p.x=clamp(p.x+p.move*310*dt,30,WIDTH-30);
  if(p.y<GROUND||p.vy<0){p.vy+=1300*dt;p.y+=p.vy*dt;if(p.y>=GROUND){p.y=GROUND;p.vy=0;}}
 }
 for(const e of enemies){
  if(e.hp===0){if(now>=e.respawn){e.hp=e.maxhp;e.x=e.home;}continue;}
  const p=[...players.values()].filter(p=>Math.abs(p.x-e.home)<230&&Math.abs(p.y-GROUND)<100).sort((a,b)=>Math.abs(a.x-e.x)-Math.abs(b.x-e.x))[0];
  const dest=p?p.x:e.home,delta=dest-e.x;if(Math.abs(delta)>30){e.dir=Math.sign(delta);e.x+=clamp(delta,-65*dt,65*dt);}
  if(p&&Math.abs(p.x-e.x)<55&&now>=e.hitAt){e.hitAt=now+900;p.hp-=8;if(p.hp<=0){p.hp=100;p.x=320;p.y=GROUND;p.vy=0;p.move=0;}}
 }
 for(const [k,s] of sessions)if(s.expires<now){sessions.delete(k);remove(s.user);}
 for(const [k,r] of authLimits)if(r.until<now)authLimits.delete(k);
 if(dirty)save();
},50).unref();
server.listen(PORT,HOST,()=>console.log('Gaia Online Alpha listening at http://'+HOST+':'+PORT));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{if(dirty)save();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),2000).unref();});

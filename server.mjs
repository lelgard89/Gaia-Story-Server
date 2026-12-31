import {createPlayer60} from './website-player60.mjs';
import {createFashionService} from './fashion.mjs';
import {openStore} from './persistence.mjs';
import {MOTION_VERSION,resetMotion,motionInput,motionTick,motionTickV2,motionFrame} from "./motion.mjs";
import {createWebsiteIntegration} from './website-integration.mjs';
import {websitePublic} from './website-bridge.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { WebSocketServer, WebSocket } from 'ws';
import { createAdmin } from './admin.mjs';
import { createCombat } from './combat.mjs';
import {EXPLORE_VERSION,MAPS,explorationFrame,physicsStep,jump,respawnPoint,tickDiscovery,tutorialActive,tutorialMotion,mapFor,academyZone} from './exploration.mjs';
import {issueRemember,rotateRemember,revokeRemember,matchesRemember,validRemember} from './remember.mjs';
import {ZONES,WORLD_VERSION,SKILL_RULES_VERSION,zoneOf,widthOf,visibleGear,classTitle,displayTitle,portalList,rpgFrame,ensureProgress} from './progression.mjs';

const scrypt = promisify(crypto.scrypt);

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const LIMIT = 25, PROTOCOL = 1, NETWORK = 3;
const GROUND = 544, WIDTH = 2600, TICK_HZ = 60, MOVE_SPEED = 310, GRAVITY = 1300;
const SNAPSHOT_HZ = 15, INPUT_TIMEOUT = 1100, PLAYER_TIMEOUT = 12000;
const SESSION_TTL = 12*3600000, MAX_PEERS = LIMIT*2+12;
const MAINTENANCE = /^(1|true|yes)$/i.test(process.env.GAIA_MAINTENANCE || '');
const MAINTENANCE_MESSAGE = String(process.env.GAIA_MAINTENANCE_MESSAGE || 'Gaia realm is temporarily under maintenance. Please try again later.').replace(/[^\x20-\x7e]/g,'').slice(0,150);
const store = openStore();
const db = store.db;
db.accounts=Object.assign(Object.create(null),db.accounts);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const inviteHashes = new Set((process.env.GAIA_INVITES || '').split(',').filter(s=>s.length>=16).map(sha));
const sessions = new Map(), players = new Map(), authLimits = new Map(), chats = [], peers = new Map();
const combatSystem = createCombat({players,save,checkpoint,GROUND,WIDTH,expanded:true,exploration:true});
let chatSeq=0, dirty=false, hashing=0, closing=false, maintenance=MAINTENANCE, lastSave=Date.now(),lastCheckpoint=Date.now();
const safe = s => typeof s==='string' && /^[A-Za-z0-9_]{3,16}$/.test(s) && !['__proto__','constructor','prototype'].includes(s.toLowerCase());
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const error=(message,status=400)=>({ok:false,message,status});
const sendJson=(res,body,code=200)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
const deny=(res,message,code=400)=>sendJson(res,{ok:false,message},code);
function save(){
 store.save();
 dirty=false;lastSave=Date.now();
}
function checkpoint(p){
 const rest=p.dead?respawnPoint(p):null;
 const x=rest?rest.x:Math.round(clamp(p.x,30,widthOf(p)-30)*10)/10,dir=p.dead?1:(p.dir===-1?-1:1);
 const old=p.c.position,zone=rest?rest.zone:zoneOf(p),world=ZONES[zone].name;
 const f=!rest&&p.explore&&Number.isInteger(p.foot)&&p.foot>0?MAPS[zone].platforms[p.foot]:null;
 const foot=f&&x>=f[0]&&x<=f[1]&&Math.abs(p.y-f[2])<1?p.foot:0;
 if(!old||old.world!==world||old.x!==x||old.dir!==dir||(old.foot??0)!==foot||old.layoutVersion!==EXPLORE_VERSION){
  // Save only validated server-authored footholds; never resume in an old jump/rope.
  p.c.position={world,x,dir,layoutVersion:EXPLORE_VERSION,...(foot>0?{foot}:{})};dirty=true;
 }
}
function checkpointAll(){for(const p of players.values())checkpoint(p);}
function envelope(c,account,full=false){return {gm:account?.role==='gm',name:c.name,job:c.job,look:c.look,extra:c.extra,level:c.level,xp:c.xp,gold:c.gold,gear:full?visibleGear(c):visibleGear(c).map(id=>id>=84?-1:id),...(full?{fashion: Object.fromEntries(Object.entries(c.fashion45||{}).filter(([slot,id])=>account?.fashion45?.owned?.includes(id)))}:{}),title:classTitle(c),displayTitle:displayTitle(c),tier:c.rpg?.tier||0};}
function sendWS(ws,value){
 if(ws.readyState!==WebSocket.OPEN)return false;
 if(ws.bufferedAmount>256*1024){ws.terminate();return false;}
 try{ws.send(JSON.stringify(value),{binary:false},err=>{if(err)ws.terminate();});return true;}catch{ws.terminate();return false;}
}
function closePeer(user,code=1000,message='World left'){
 const ws=peers.get(user);if(!ws)return;
 peers.delete(user); // stale close callbacks must not affect a replacement socket.
 if(code===4001)sendWS(ws,{type:'error',ok:false,message:'Session expired. Sign in again.',code:'session_expired'});
 try{ws.close(code,message);}catch{ws.terminate();}
}
function remove(user,code=1000,reason='World left'){
 const p=players.get(user);if(p){checkpoint(p);players.delete(user);}
 closePeer(user,code,reason);
}
function tokenFor(user){
 for(const [k,v] of sessions)if(v.user===user)sessions.delete(k);
 remove(user,4001,'Signed in elsewhere');
 if(dirty)save();
 const token=crypto.randomBytes(32).toString('hex');sessions.set(sha(token),{user,expires:Date.now()+SESSION_TTL});return token;
}
function sessionForKey(key){
 const s=sessions.get(key);
 if(!s)return null;
 if(s.expires<=Date.now()||db.accounts[s.user]?.disabled===true){sessions.delete(key);remove(s.user,4001,'Session expired');return null;}
 return {...s,key};
}
function sessionForToken(token){return typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)?sessionForKey(sha(token)):null;}
function authenticate(req){const a=req.headers.authorization||'';return /^Bearer [a-f0-9]{64}$/.test(a)?sessionForToken(a.slice(7)):null;}
function rateAuth(req,user){
 const now=Date.now(),keys=['ip:'+req.socket.remoteAddress,'user:'+user];
 for(const k of keys){const r=authLimits.get(k);if(r&&r.until>now&&r.count>=(k.startsWith('ip:')?30:8))return false;}
 if(authLimits.size>=4096&&!authLimits.has(keys[1]))return false;
 for(const k of keys){let r=authLimits.get(k);if(!r||r.until<=now)r={count:0,until:now+60000};r.count++;authLimits.set(k,r);}return true;
}
async function passwordHash(password,salt){if(hashing>=4)throw Error('Busy');hashing++;try{return await scrypt(password,salt,64);}finally{hashing--;}}
async function body(req){
 let n=0,parts=[];for await(const chunk of req){n+=chunk.length;if(n>8192)throw Error('Request too large');parts.push(chunk);}
 const b=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!b||typeof b!=='object'||Array.isArray(b))throw Error('Invalid body');return b;
}
const validArray=(v,limits)=>Array.isArray(v)&&v.length===limits.length&&v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=limits[i]);
function health(){
 return {ok:true,release:'0.0.45',itemVersion:1,persistenceVersion:1,storageMode:store.mode,polishVersion:3,motionVersion:MOTION_VERSION,mapExpansionVersion:2,websiteIntegration:3,websiteCompanion:57,websitePlayer:60,websiteBridgeConfigured:/^[a-f0-9]{64}$/.test(process.env.GAME_BRIDGE_TOKEN||""),skillRulesVersion:SKILL_RULES_VERSION,regions:ZONES.length,protocol:PROTOCOL,network:NETWORK,combatVersion:2,worldVersion:WORLD_VERSION,explorationVersion:EXPLORE_VERSION,rememberLogin:true,websocket:true,tickRate:TICK_HZ,snapshotRate:SNAPSHOT_HZ,world:'Crystal Glade',
  population:players.size,capacity:LIMIT,connections:peers.size,maintenance:maintenance||closing,
  maintenanceMessage:maintenance||closing?(closing?'Realm restarting. Please reconnect shortly.':MAINTENANCE_MESSAGE):'',uptimeSeconds:Math.floor(process.uptime())};
}
function rosterFrame(p,now){
 return {id:p.user,...envelope(p.c,db.accounts[p.user],true),
   x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10,dir:p.dir,moving:p.motionVersion>=2?Math.abs(p.vx)>15&&p.climb<0:p.move!==0&&!(p.climb>=0&&p.vertical),move:p.climb>=0&&p.vertical?0:p.move,
   vy:Math.round(p.vy*10)/10,ack:p.lastSeq,motionRev:p.motionRev,foot:p.foot??0,climb:p.climb??-1,vertical:p.vertical||0,grounded:(p.explore?p.foot>=0:p.y>=GROUND&&p.vy===0),
   ...(p.motionVersion>=2?motionFrame(p):{}),...combatSystem.playerFrame(p,now)};
}
function snapshot(user,shared=null){
 const now=shared?.now??Date.now(),self=players.get(user),zone=zoneOf(self),map=ZONES[zone];
 return {ok:true,protocol:PROTOCOL,network:NETWORK,motionVersion:self?.motionVersion||0,tickRate:TICK_HZ,serverTime:now,worldVersion:WORLD_VERSION,explorationVersion:self?.explore?EXPLORE_VERSION:0,exploration:self?explorationFrame(self):null,zone,zoneName:map.name,zoneWidth:self?widthOf(self):map.width,portals:self?.expanded?portalList(zone):[],rpg:self&&self.c.rpg&&self.expanded?{...rpgFrame(self),...(self.itemVersion===1?{fashion: fashion.frame(user,self.c)}:{})}:null,
  self:user,players:(shared?shared.rosters[zone]:[...players.values()].filter(p=>zoneOf(p)===zone).map(p=>rosterFrame(p,now))).map(p=>self?.itemVersion===1?{...p}:{...p,gear:p.gear.map(id=>id>=84?-1:id),fashion:undefined}),
  ...combatSystem.snapshot(user,now),
  chat:chats.filter(c=>c.zone===zone||c.zone===-1).slice(-12),population:players.size,capacity:LIMIT};
}
function enter(user,c,slot,expanded,explore,motionVersion,itemVersion){
 const pos=c.position,zone=expanded?(tutorialActive(c)?academyZone(c):Math.max(0,ZONES.findIndex(z=>z.name===pos?.world))):0,valid=pos&&pos.world===ZONES[zone].name&&Number.isFinite(pos.x);
 const p=combatSystem.init({user,c,slot,zone,expanded,explore,interest:explore,x:valid?clamp(pos.x,30,(expanded?ZONES[zone].width:2600)-30):320,y:GROUND,vy:0,dir:valid&&pos.dir===-1?-1:1,move:0,hp:100,last:Date.now(),lastPoll:0,attackUntil:0,attackAt:0,chatAt:0,lastSeq:-1,motionRev:0});
 const f=explore&&valid&&pos.layoutVersion===EXPLORE_VERSION&&Number.isInteger(pos.foot)&&pos.foot>0?MAPS[zone].platforms[pos.foot]:null;
 if(f&&p.x>=f[0]&&p.x<=f[1]){p.foot=pos.foot;p.y=f[2];}
 p.itemVersion=itemVersion===1?1:0;if(p.itemVersion)fashion.ensure(user);p.motionVersion=explore&&(motionVersion===2||motionVersion===MOTION_VERSION)?motionVersion:0;resetMotion(p);
 if(expanded)checkpoint(p);
 return p;
}
function ensurePlayer(user,slot,resume,expanded=false,explore=false,motionVersion=0,itemVersion=0){
 if(maintenance||closing)return error(closing?'Realm restarting. Please reconnect shortly.':MAINTENANCE_MESSAGE,503);
 const a=db.accounts[user];
 if(!Number.isInteger(slot)||!a?.characters[slot])return error('Choose an online character.');
 const p=players.get(user);
 if(!expanded&&(a.characters[slot].tutorial?.status&&a.characters[slot].tutorial.status!=="legacy"||a.characters[slot].position?.x>2570||(p&&zoneOf(p)!==0)||ZONES.findIndex(z=>z.name===a.characters[slot].position?.world)>0))return error('Update to Gaia Story v0.0.28 to enter this region.',409);
 if(resume&&p){
  if(p.itemVersion!==(itemVersion===1?1:0)||p.expanded!==expanded||p.explore!==explore||p.motionVersion!==(explore&&(motionVersion===2||motionVersion===MOTION_VERSION)?motionVersion:0))return error("Client version changed. Leave the realm and rejoin.",409);
  if(p.slot!==slot)return error('Another character is already active. Return to character selection.',409);
  p.last=Date.now();return {ok:true,player:p,resumed:false};
 }
 if(!p&&players.size>=LIMIT)return error('World full.',503);
 if(p){remove(user);if(dirty)save();}
 const newPlayer=enter(user,a.characters[slot],slot,expanded,explore&&expanded,motionVersion,itemVersion);players.set(user,newPlayer);if(expanded)save();
 return {ok:true,player:newPlayer,resumed:true};
}
function applyPulse(p,b,isWS=false){
 const now=Date.now();
 if(maintenance||closing)return error(closing?'Realm restarting. Please reconnect shortly.':MAINTENANCE_MESSAGE,503);
 if(!Number.isSafeInteger(b.seq)||b.seq<0||b.seq<=p.lastSeq)return error('Stale input.',409);
 if(![-1,0,1].includes(b.move)||![true,false,0,1].includes(b.jump)||![true,false,0,1].includes(b.attack)||!(b.vertical===undefined||[-1,0,1].includes(b.vertical))||!(b.holdJump===undefined||[true,false,0,1].includes(b.holdJump))||!combatSystem.validate(b))return error('Invalid input');
 if(!isWS&&now-p.lastPoll<30)return error('Slow down.',429);
 if(!isWS)p.lastPoll=now;
 p.last=now;p.lastSeq=b.seq;p.move=p.dead?0:b.move;p.vertical=p.dead||!p.explore?0:(b.vertical||0);if(p.move)p.dir=p.move;
 let jumped=false;
 if(p.motionVersion>=2)motionInput(p,b);
 else {jumped=!!(b.jump&&jump(p));if(jumped)tutorialMotion(p,0,true,null,save,checkpoint);}
 if(['cosBuy','cosEquip','cosClear'].includes(b.rpg?.action)){
  if(p.itemVersion===1&&now>=(p.fashionAt||0)&&!p.dead){p.fashionAt=now+400;const result=fashion.command(p.user,{action:{cosBuy:'buy',cosEquip:'equip',cosClear:'clear'}[b.rpg.action],id:b.rpg.id,slot:p.slot});p.rpgMessage=result.message;p.rpgMessageSeq=(p.rpgMessageSeq||0)+1;}
  combatSystem.apply(p,{...b,rpg:null},now);
 }else combatSystem.apply(p,b,now);
 if(typeof b.chat==='string'&&now>=p.chatAt){
  const msg=b.chat.replace(/[^\x20-\x7e]/g,'').trim().slice(0,100),account=db.accounts[p.user],gm=account?.role==='gm';
  const tell=text=>{p.rpgMessage=text;p.rpgMessageSeq=(p.rpgMessageSeq||0)+1;};
  const publish=(text,zone)=>{chats.push({id:++chatSeq,zone,name:p.c.name,gm,text});if(chats.length>40)chats.shift();};
  if(msg){p.chatAt=now+1200;
   if(msg.startsWith('/')){
    const [cmd,...words]=msg.slice(1).split(/ +/),arg=words.join(' ');
    if(!gm)tell('Only a Game Master may use moderation commands.');
    else if(cmd==='announce'&&arg)publish('[Realm] '+arg,-1);
    else if(['kick','mute','unmute'].includes(cmd)&&arg){
     const target=[...players.values()].find(q=>q.c.name.toLowerCase()===arg.toLowerCase());
     if(!target||target.user===p.user||db.accounts[target.user]?.role==='gm')tell('Choose an online non-GM character.');
     else {
      const a=db.accounts[target.user];db.adminAudit??=[];
      db.adminAudit.push({at:new Date(now).toISOString(),action:'gm '+cmd,user:target.user,detail:{actor:p.user,character:target.c.name}});if(db.adminAudit.length>500)db.adminAudit.splice(0,db.adminAudit.length-500);
      if(cmd==='kick'){for(const [k,v] of sessions)if(v.user===target.user)sessions.delete(k);remove(target.user,4001,'Removed by a Game Master');}
      else a.mutedUntil=cmd==='mute'?now+15*60000:0;
      save();tell(cmd+' applied to '+target.c.name);
     }
    }else tell('GM commands: /announce message, /kick Character, /mute Character, /unmute Character');
   }else if((account?.mutedUntil||0)>now)tell('You are temporarily muted.');
   else publish(msg,zoneOf(p));
  }
 }
 return {ok:true,jumped};
}
function adminDisconnect(user){for(const [k,v] of sessions)if(v.user===user)sessions.delete(k);remove(user,4001,'Account updated by administration');}
const admin=createAdmin({db,save,checkpointAll,disconnect:adminDisconnect,passwordHash,revokeRemember,safe});
const fashion=createFashionService({db,save});
const player60=createPlayer60({db,players,save,store,health,checkpointAll});
const websiteIntegration=createWebsiteIntegration({db,players,save,body,authenticate,health,fashion,player60});
const server=http.createServer(async(req,res)=>{
 try{
  req.url=new URL(req.url,'http://localhost').pathname;
  if(req.url==='/website-public'&&req.method==='GET')return websitePublic(req,res,db);
  if(await websiteIntegration(req,res))return;
  if(req.url==='/health'&&req.method==='GET')return sendJson(res,health());
  if(await admin(req,res,body))return;
  if(req.method!=='POST')return deny(res,'Unknown route',404);
  const b=await body(req);
  if(b.protocol!==PROTOCOL)return deny(res,'Version mismatch. Update Gaia Story.',409);
  if(req.url==='/remember'||req.url==='/forget'){
   if(!safe(b.user)||!validRemember(b.rememberToken))return deny(res,'Saved login is invalid. Sign in with your password.',401);
   const user=b.user.toLowerCase();
   if(!rateAuth(req,user))return deny(res,'Too many attempts. Wait one minute.',429);
   const a=db.accounts[user];
   if(req.url==='/forget'){if(matchesRemember(a,b.rememberToken)){revokeRemember(a);save();}return sendJson(res,{ok:true});}
   if(maintenance||closing)return deny(res,'Realm under maintenance.',503);
   if(a?.disabled===true)return deny(res,'Account disabled.',403);
   const rotated=rotateRemember(a,b.rememberToken);
   if(!rotated)return deny(res,'Saved login expired or revoked. Sign in again.',401);
   const token=tokenFor(user);save();
   return sendJson(res,{ok:true,token,characters:a.characters.map(c=>envelope(c,a,b.itemVersion===1)),...health(),...rotated});
  }
  if(req.url==='/register'||req.url==='/login'){
   if(maintenance||closing)return deny(res,closing?'Realm restarting. Please reconnect shortly.':MAINTENANCE_MESSAGE,503);
   if(!safe(b.user)||typeof b.password!=='string'||b.password.length<8||b.password.length>72)return deny(res,'Username: 3-16 letters/numbers/underscore. Password: 8-72 characters.');
   const user=b.user.toLowerCase();
   if(!rateAuth(req,user))return deny(res,'Too many attempts. Wait one minute.',429);
   if(req.url==='/register'){
    const invite=typeof b.invite==='string'?sha(b.invite):'';
    if(!inviteHashes.has(invite)||db.usedInvites.includes(invite))return deny(res,'Invalid or already used invitation.',403);
    if(Object.hasOwn(db.accounts,user))return deny(res,'Username unavailable.',409);
    const salt=crypto.randomBytes(16).toString('hex'),hash=(await passwordHash(b.password,salt)).toString('hex');
    if(closing)return deny(res,'Realm restarting.',503);
    if(db.usedInvites.includes(invite)||Object.hasOwn(db.accounts,user))return deny(res,'Username or invitation unavailable.',409);
    db.accounts[user]={salt,hash,characters:[]};db.usedInvites.push(invite);save();
   }else{
    const a=Object.hasOwn(db.accounts,user)?db.accounts[user]:null;
    const hash=await passwordHash(b.password,a?.salt||'f'.repeat(32));
    if(!a||!crypto.timingSafeEqual(hash,Buffer.from(a.hash,'hex')))return deny(res,'Invalid username or password.',401);
    if(closing)return deny(res,'Realm restarting.',503);
    if(a.disabled===true)return deny(res,'Account disabled.',403);
   }
   const a=db.accounts[user],token=tokenFor(user);
   // Password login replaces/revokes the previous remembered device. Opt in explicitly.
   const revoked=revokeRemember(a),remember=b.remember===true?issueRemember(a):{};
   if(revoked||b.remember===true)save();
   return sendJson(res,{ok:true,token,characters:a.characters.map(c=>envelope(c,a,b.itemVersion===1)),...health(),...remember});
  }
  const s=authenticate(req);if(!s)return deny(res,'Session expired. Sign in again.',401);
  const a=db.accounts[s.user];
  if(req.url==='/fashion45'){if(maintenance||closing)return deny(res,'Realm unavailable.',503);return sendJson(res,fashion.command(s.user,b));}
  if(req.url==='/logout'){remove(s.user);sessions.delete(s.key);const revoked=revokeRemember(a);if(dirty||revoked)save();return sendJson(res,{ok:true});}
  if(req.url==='/leave'){remove(s.user);if(dirty)save();return sendJson(res,{ok:true,characters:a.characters.map(c=>envelope(c,a,b.itemVersion===1))});}
  if(req.url==='/create'){
   if(b.worldVersion!==undefined&&b.worldVersion!==WORLD_VERSION)return deny(res,'Update Gaia Story to v0.0.28.',409);
   if(maintenance||closing)return deny(res,'Realm under maintenance.',503);
   if(a.characters.length>=3)return deny(res,'All online character slots are used.');
   if(!safe(b.name)||!Number.isInteger(b.job)||b.job<0||b.job>5||!validArray(b.look,[3,23,11,15,3,3])||!validArray(b.extra,[3,5,11,7,11,19,15]))return deny(res,'Invalid character name or appearance.');
   if(Object.values(db.accounts).some(ac=>ac.characters.some(c=>c.name.toLowerCase()===b.name.toLowerCase())))return deny(res,'Character name already taken.',409);
   const look=[...b.look],extra=[...b.extra];look[4]=0;look[5]=0;extra[4]=0;extra[5]=0;
   const c={name:b.name,job:0,classPath:"v26",origin:"v28",look,extra,level:1,xp:0,gold:0,tutorial:{status:"active",journey:28,stage:1,autoGuide:true},position:{world:ZONES[11].name,x:320,dir:1}};
   ensureProgress(c);a.characters.push(c);save();
   return sendJson(res,{ok:true,characters:a.characters.map(c=>envelope(c,a,b.itemVersion===1))});
  }
  if(req.url==='/join'||req.url==='/resume'){
   if((b.worldVersion!==undefined||b.explorationVersion!==undefined)&&(b.worldVersion!==WORLD_VERSION||b.explorationVersion!==EXPLORE_VERSION))return deny(res,'Update both Gaia Story and the Railway realm to v0.0.45.',409);
   const entry=ensurePlayer(s.user,b.slot,req.url==='/resume',b.worldVersion===WORLD_VERSION,b.explorationVersion===EXPLORE_VERSION,b.motionVersion,b.itemVersion);if(!entry.ok)return deny(res,entry.message,entry.status);
   return sendJson(res,{...snapshot(s.user),resumed:entry.resumed,websocket:true});
  }
  if(req.url==='/pulse'){
   const p=players.get(s.user);if(!p)return deny(res,'Disconnected. Return to character selection.',409);
   const r=applyPulse(p,b);if(!r.ok)return deny(res,r.message,r.status);
   return sendJson(res,snapshot(s.user));
  }
  return deny(res,'Unknown route',404);
 }catch(e){if(!res.headersSent)deny(res,'Invalid request or server error.',400);else res.end();console.error('Request failed:',e.name);}
});
server.requestTimeout=10000;server.headersTimeout=5000;server.maxConnections=128;

// Standard RFC 6455 WebSocket implementation via the pinned ws dependency.
// Railway public HTTPS terminates TLS; upgrade traffic uses the same service/port.
const wss=new WebSocketServer({noServer:true,maxPayload:8192,perMessageDeflate:false});
function sendSnapshot(ws,welcome=false,resumed=false,shared=null){
 if(ws.readyState!==WebSocket.OPEN)return;
 if(ws.bufferedAmount>96*1024){if(ws.bufferedAmount>256*1024)ws.terminate();return;}
 const s=snapshot(ws.user,shared),known=new Map();
 // Stream changing state only; initial appearance or a changed avatar is sent in full.
 for(const p of s.players){
  const sig=JSON.stringify([p.name,p.job,p.look,p.extra,p.gear,p.fashion]);known.set(p.id,sig);
  if(!welcome&&ws.zone===s.zone&&ws.known.get(p.id)===sig){delete p.name;delete p.job;delete p.look;delete p.extra;delete p.gear;}
 }
 if(!welcome&&ws.zone===s.zone&&ws.chatSeq===chatSeq)delete s.chat;
 if(!welcome&&ws.zone===s.zone&&ws.combatEventSeq===s.combatEventSeq)delete s.events;
 if(sendWS(ws,{...s,type:welcome?'welcome':'snapshot',compact:!welcome,...(welcome?{resumed}:{} )})){
  ws.known=known;ws.zone=s.zone;ws.chatSeq=chatSeq;ws.combatEventSeq=s.combatEventSeq;
 }
}
server.on('upgrade',(req,socket,head)=>{
 if(!['/realm','/'].includes(req.url)||closing||maintenance||wss.clients.size>=MAX_PEERS){
  socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');socket.destroy();return;
 }
 // Game clients use a bearer token in the first encrypted message, not the URL.
 // No cookies or ambient browser authentication are used: every socket must
 // authenticate with an explicit session token before receiving state.
 wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
});
wss.on('connection',ws=>{
 ws.user=null;ws.key=null;ws.known=new Map();ws.chatSeq=-1;ws.combatEventSeq=-1;ws.alive=true;ws.tokens=12;ws.rateAt=Date.now();ws.bad=0;
 const authTimer=setTimeout(()=>{if(!ws.user)ws.close(4003,'Authentication required');},5000);authTimer.unref();
 ws.on('pong',()=>{ws.alive=true;});
 ws.on('error',()=>{});
 ws.on('close',()=>{
  clearTimeout(authTimer);
  if(ws.user&&peers.get(ws.user)===ws){
   peers.delete(ws.user);
   const p=players.get(ws.user);if(p){p.move=0;p.vertical=0;p.jumpHeld=false;p.jumpBuffer=0;checkpoint(p);}
  }
 });
 ws.on('message',data=>{
  try{
   const now=Date.now();ws.tokens=Math.min(12,ws.tokens+(now-ws.rateAt)*.04);ws.rateAt=now;
   if(ws.tokens<1){if(++ws.bad>4)ws.close(1008,'Rate limit');return;}ws.tokens--;ws.bad=0;ws.alive=true;
   const b=JSON.parse(data.toString('utf8'));
   if(!b||typeof b!=='object'||Array.isArray(b)||b.protocol!==PROTOCOL){ws.close(1008,'Invalid protocol');return;}
   if(!ws.user){
    if(b.type!=='auth'){ws.close(4003,'Authentication required');return;}
    const session=sessionForToken(b.token);
    if(!session){sendWS(ws,{type:'error',ok:false,code:'session_expired',message:'Session expired. Sign in again.'});ws.close(4001,'Session expired');return;}
    if((b.worldVersion!==undefined||b.explorationVersion!==undefined)&&(b.worldVersion!==WORLD_VERSION||b.explorationVersion!==EXPLORE_VERSION)){sendWS(ws,{type:'error',ok:false,code:'join_failed',message:'Update to Gaia Story v0.0.45.'});ws.close(4003,'Update required');return;}
    const entry=ensurePlayer(session.user,b.slot,true,b.worldVersion===WORLD_VERSION,b.explorationVersion===EXPLORE_VERSION,b.motionVersion,b.itemVersion);
    if(!entry.ok){sendWS(ws,{type:'error',ok:false,code:'join_failed',message:entry.message});ws.close(4003,'Cannot join');return;}
    closePeer(session.user,1000,'Connection replaced');ws.user=session.user;ws.key=session.key;peers.set(ws.user,ws);clearTimeout(authTimer);
    sendSnapshot(ws,true,entry.resumed);return;
   }
   const session=sessionForKey(ws.key);
   if(!session||session.user!==ws.user||peers.get(ws.user)!==ws){ws.close(4001,'Session expired');return;}
   const p=players.get(ws.user);if(!p){sendWS(ws,{type:'error',ok:false,code:'disconnected',message:'Disconnected. Reconnecting...'});ws.close(4003,'Disconnected');return;}
   if(b.type!=='input'){ws.close(1008,'Invalid message type');return;}
   const r=applyPulse(p,b,true);
   if(!r.ok){sendWS(ws,{type:'error',ok:false,code:r.status===409?'stale':'input',message:r.message,ack:p.lastSeq});return;}
   // Small immediate acknowledgement measures RTT; independent snapshots carry world state.
   sendWS(ws,{type:'ack',seq:b.seq,jumped:r.jumped,serverTime:now});
  }catch{ws.close(1007,'Invalid message');}
 });
});

const STEP=1/TICK_HZ;let last=performance.now(),accum=0;
function simulate(now,dt){
 for(const [id,p] of players){
  if(now-p.last>PLAYER_TIMEOUT){remove(id,4003,'Input timeout');continue;}
  if(now-p.last>INPUT_TIMEOUT){p.move=0;p.vertical=0;p.jumpHeld=false;p.jumpBuffer=0;}
  if(!combatSystem.tickPlayer(p,now,dt))continue;
  const oldX=p.x,climber=p.climb>=0?mapFor(p).climbers[p.climb]:null;
  let jumped=false;
  if(p.motionVersion>=2){jumped=(p.motionVersion===3?motionTick:motionTickV2)(p,mapFor(p),p.move,p.vertical,p.jumpHeld)===1;}
  else {p.x=clamp(p.x+(p.climb>=0&&p.vertical?0:p.move)*MOVE_SPEED*dt,30,widthOf(p)-30);physicsStep(p,dt);}
  tutorialMotion(p,p.x-oldX,jumped,climber,save,checkpoint);tickDiscovery(p,save,checkpoint);
 }
 combatSystem.tickEnemies(now,dt);
}
setInterval(()=>{
 if(closing)return;
 const mono=performance.now(),now=Date.now();accum+=Math.min(.15,Math.max(0,(mono-last)/1000));last=mono;
 let ran=0;while(accum>=STEP&&ran<9){simulate(now,STEP);accum-=STEP;ran++;}if(ran===9)accum=Math.min(accum,STEP);
},16).unref();
setInterval(()=>{
 if(closing)return;
 const shared={now:Date.now(),rosters:ZONES.map(()=>[])};
 for(const p of players.values())shared.rosters[zoneOf(p)].push(rosterFrame(p,shared.now));
 for(const ws of peers.values())sendSnapshot(ws,false,false,shared);
},1000/SNAPSHOT_HZ).unref();
setInterval(()=>{
 if(closing)return;
 const now=Date.now();
 for(const [k,s] of sessions)if(s.expires<=now){sessions.delete(k);remove(s.user,4001,'Session expired');}
 for(const [k,r] of authLimits)if(r.until<=now)authLimits.delete(k);
 if(now-lastCheckpoint>=5000){lastCheckpoint=now;checkpointAll();if(dirty)save();}
},1000).unref();
setInterval(()=>{
 if(closing)return;
 for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue;}ws.alive=false;try{ws.ping();}catch{ws.terminate();}}
},10000).unref();
setInterval(()=>console.log('Gaia realm:',JSON.stringify({population:players.size,connections:peers.size,capacity:LIMIT,uptimeSeconds:Math.floor(process.uptime())})),60000).unref();
setInterval(()=>{try{checkpointAll();if(dirty)save();store.backup();}catch(e){console.error("Backup failed:",e.message);}},3600000).unref();
server.listen(PORT,HOST,()=>console.log('Gaia Story Alpha v0.0.45 Itemization, Fashion & Cosmetic Shop (network 3 / 60 Hz / 15 Hz WebSocket) listening at http://'+HOST+':'+PORT+(maintenance?' [MAINTENANCE]':'')));
function shutdown(){
 if(closing)return;closing=true;checkpointAll();if(dirty)save();
 for(const ws of wss.clients){sendWS(ws,{type:'maintenance',message:'Realm restarting. Please reconnect shortly.'});try{ws.close(1012,'Realm restarting');}catch{ws.terminate();}}
 server.close(()=>process.exit(0));
 setTimeout(()=>{for(const ws of wss.clients)ws.terminate();process.exit(0);},2000).unref();
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,shutdown);

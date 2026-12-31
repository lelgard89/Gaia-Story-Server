import {fashion59Bridge} from './website-fashion59.mjs';
/** Gaia Story read-only companion integration. Website authentication is independent.
 * Link codes are one-use, 5-minute, 128-bit, held only in memory as SHA-256.
 * Persist only a revocable random opaque identifier on the game account.
 */
import crypto from 'node:crypto';
import {derive,visibleGear,talentPoints,displayTitle} from './progression.mjs';
import {titleUnlocked,specPoints} from './mastery.mjs';
import {ITEMS} from './catalog.mjs';
import {QUESTS,LANDMARKS,CACHES,questCount} from './exploration.mjs';
import {ZONES} from './world.mjs';
import {PLAYER_TITLES} from './mastery.mjs';
import {readCompanionKills,periods} from './companion-telemetry.mjs';
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const clampInt=(x,a,b)=>int(x,a,b)?x:a;
const ranks=(v,n,max)=>Array.from({length:n},(_,i)=>clampInt(v?.[i],0,max));
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
export function createWebsiteIntegration({db,players,save,body,authenticate,health,fashion,player60,env=process.env,clock=Date.now}){
 const codes=new Map(),recent=new Map(),ids=new Map();
 for(const [user,a] of Object.entries(db.accounts))if(hex(a.websiteLinkId,64)){if(ids.has(a.websiteLinkId))ids.set(a.websiteLinkId,null);else ids.set(a.websiteLinkId,user);}
 const secret=()=>hex(env.GAME_BRIDGE_TOKEN,64);
 const authorized=req=>secret()&&typeof req.headers.authorization==='string'&&/^Bearer [a-f0-9]{64}$/.test(req.headers.authorization)&&crypto.timingSafeEqual(Buffer.from(req.headers.authorization.slice(7),'hex'),Buffer.from(env.GAME_BRIDGE_TOKEN,'hex'));
 function prune(){const now=clock();for(const [k,v] of codes)if(v.expires<=now)codes.delete(k);for(const [k,v] of recent)if(v<=now)recent.delete(k);}
 function clearCodes(user){for(const [k,v] of codes)if(v.user===user)codes.delete(k);}
 function accountFor(id){
  // GM account renames move the record to a new key; reconcile the cached index.
  let user=ids.get(id),a=user&&db.accounts[user];
  if(!a||a.websiteLinkId!==id){
   const matches=Object.entries(db.accounts).filter(([,account])=>account.websiteLinkId===id);
   if(matches.length!==1){if(matches.length>1)ids.set(id,null);else ids.delete(id);return null;}
   [user,a]=matches[0];ids.set(id,user);
  }
  return a.disabled!==true?{a,user}:null;
 }
 function issue(user){
  prune();if(recent.has(user)||codes.size>=5000)return {status:429,message:'Please wait before requesting another code.'};
  recent.set(user,clock()+10000);
  const a=db.accounts[user];if(!a||a.disabled===true)return {status:403,message:'Account disabled.'};
  if(!hex(a.websiteLinkId,64)||accountFor(a.websiteLinkId)?.user!==user){a.websiteLinkId=crypto.randomBytes(32).toString('hex');ids.set(a.websiteLinkId,user);save();}
  clearCodes(user);
  const code=crypto.randomBytes(16).toString('hex');codes.set(digest(code),{user,id:a.websiteLinkId,expires:clock()+300000});
  return {status:200,code,expires_in:300};
 }
 function profile(c,p){
  const stats=derive(c),gear=visibleGear(c),titles=[];for(let i=1;i<=8;i++)if(titleUnlocked(c,i))titles.push(i);
  const quests=QUESTS.map(q=>{const v=c.exploration?.quests?.[q.id];return {id:q.id,state:clampInt(v?.state,0,2),count:clampInt(v?.count,0,100000)};});
  return {name:c.name,job:c.job,level:c.level,xp:clampInt(c.xp,0,2147483647),title:String(displayTitle(c)||'').slice(0,32),online:!!p,origin:c.origin==='v28'?'new':'legacy',
   spec:clampInt(c.rpg?.spec,-1,14),gear:gear.map(x=>clampInt(x,-1,83)),reinforce:ranks(c.rpg?.reinforce,12,100),general:ranks(c.rpg?.talents,8,3),classRanks:ranks(c.rpg?.classTalents,4,3),special:ranks(c.rpg?.specRanks,3,3),skills:ranks(c.rpg?.ranks,6,5),talentPoints:talentPoints(c),specPoints:specPoints(c),
   stats:Object.fromEntries(['atk','armor','hp','mp','crit'].map(k=>[k,Number.isFinite(stats[k])?stats[k]:0])),titles,quests};
 }
 return async function handle(req,res){
  if(!['/website-code','/website-revoke','/website-claim','/website-character','/website-metrics','/website-services','/website-mail-deliver','/website-inbox','/website-mail-delete','/website-privacy','/website-companion57','/website-catalog57','/website-season57','/website-season-privacy57','/website-fashion45','/website-fashion59-catalog','/website-fashion59-account','/website-fashion59-purchase','/website-player60','/website-market60','/website-admin60'].includes(req.url))return false;
  if(req.method!=='POST'){json(res,405,{ok:false,message:'Method not allowed.'});return true;}
  if(!secret()){json(res,503,{ok:false,message:'Companion integration is not configured.'});return true;}
  if(['/website-code','/website-revoke','/website-inbox','/website-mail-delete'].includes(req.url)){
   const s=authenticate(req);if(!s){json(res,401,{ok:false,message:'Session expired. Sign in again.'});return true;}
   const b=await body(req);if(b.protocol!==1){json(res,409,{ok:false,message:'Version mismatch.'});return true;}
   if(req.url==='/website-inbox'||req.url==='/website-mail-delete'){
    const a=db.accounts[s.user];if(req.url==='/website-mail-delete'){
     if(!hex(b.id,64)){json(res,400,{ok:false,message:'Invalid mail ID.'});return true;}
     const old=a.websiteMail||[];const next=old.filter(m=>m.id!==b.id);if(next.length!==old.length){a.websiteMail=next;try{save();}catch(e){a.websiteMail=old;throw e;}}
    }
    json(res,200,{ok:true,mail:(a.websiteMail||[]).slice().reverse().slice(0,30)});return true;
   }
   if(req.url==='/website-code'){const {status,...data}=issue(s.user);json(res,status,{ok:status===200,...data});return true;}
   const a=db.accounts[s.user];clearCodes(s.user);if(a.websiteLinkId){ids.delete(a.websiteLinkId);delete a.websiteLinkId;save();}
   json(res,200,{ok:true});return true;
  }
  if(!authorized(req)){json(res,401,{ok:false,message:'Bridge authentication required.'});return true;}
  const b=await body(req);prune();
  if(['/website-player60','/website-market60','/website-admin60'].includes(req.url)){if(!player60){json(res,503,{ok:false,message:'Website 6.0 bridge unavailable.'});return true;}return player60({req,res,b,json,accountFor});}
  if(req.url.startsWith('/website-fashion59-'))return fashion59Bridge({fashion,health,accountFor,body,json,req,res,b});
  if(req.url==='/website-fashion45'){
   if(health().maintenance&&b.action!=='view'){json(res,503,{ok:false,message:'Realm maintenance.'});return true;}
   const pair=hex(b.link_id,64)&&accountFor(b.link_id);if(!pair||!fashion){json(res,404,{ok:false,message:'Game link unavailable.'});return true;}
   const result=fashion.command(pair.user,b,{admin:b.websiteAdmin===true});json(res,200,result);return true;
  }
  if(req.url==='/website-catalog57'){
   json(res,200,{ok:true,protocol:57,release:health().release,items:ITEMS.slice(0,84).map((x,id)=>({id,name:x.label,rarity:x.rarity,level:x.lv,slot:x.slot,category:x.cat})),quests:QUESTS.map(q=>({id:q.id,name:q.name,zone:q.zone??-1,need:q.need,min:q.min,requires:q.requires??-1,daily:!!q.daily})),zones:ZONES.map((z,id)=>({id,name:z.name,min:z.min})),landmarks:LANDMARKS.map((l,id)=>({id,name:l.name,zone:l.zone})),caches:CACHES.map((x,id)=>({id,name:x.name||'Hidden cache '+(id+1),zone:x.zone})),titles:PLAYER_TITLES.map((x,id)=>({id,name:x.name}))});return true;
  }
  if(req.url==='/website-season57'){
   const rows=[],seen=new Set(),duplicates=new Set();
   for(const a of Object.values(db.accounts)){
    if(a.disabled===true)continue;
    for(const c of a.characters||[]){
     if(!/^[A-Za-z0-9_]{3,16}$/.test(c.name)||!int(c.level,1,200)||!int(c.job,0,5))continue;
     const key=c.name.toLowerCase();if(seen.has(key))duplicates.add(key);seen.add(key);
     if(c.websiteVisibility?.public!==true||c.companionSeasonPublic!==true)continue;
     const k=readCompanionKills(c,clock());if(k.seasonKills>0)rows.push({name:c.name,job:c.job,level:c.level,kills:k.seasonKills});
    }
   }
   json(res,200,{ok:true,season:periods(clock()).season,rows:rows.filter(x=>!duplicates.has(x.name.toLowerCase())).sort((a,b)=>b.kills-a.kills||a.name.localeCompare(b.name)).slice(0,100)});return true;
  }
  if(req.url==='/website-companion57'||req.url==='/website-season-privacy57'){
   const pair=hex(b.link_id,64)&&accountFor(b.link_id);
   if(!pair){json(res,404,{ok:false,message:'Game link unavailable.'});return true;}
   const chars=pair.a.characters.slice(0,3).filter(c=>c&&/^[A-Za-z0-9_]{3,16}$/.test(c.name)&&int(c.level,1,200)&&int(c.job,0,5));
   if(req.url==='/website-season-privacy57'){
    const c=chars.find(x=>x.name===b.character);
    if(!c||typeof b.public!=='boolean'||(b.public&&c.websiteVisibility?.public!==true)){json(res,400,{ok:false,message:'Enable public character visibility first.'});return true;}
    const old=c.companionSeasonPublic;c.companionSeasonPublic=b.public;
    try{save();}catch(e){if(old===undefined)delete c.companionSeasonPublic;else c.companionSeasonPublic=old;throw e;}
    json(res,200,{ok:true});return true;
   }
   const p=players.get(pair.user);
   const characters=chars.map(c=>{
    const row=profile(c,p?.c===c?p:null),e=c.exploration||{},today=periods(clock()).day;
    const quests=QUESTS.map(q=>{
     const v=e.quests?.[q.id],state=q.daily&&e.dailyDate!==today?0:clampInt(v?.state,0,2);
     let count=0;if(state===2)count=q.need;else if(state===1&&v){try{count=clampInt(questCount(c,q,e),0,100000)}catch{count=clampInt(v.count,0,100000)}}
     return {id:q.id,state,count};
    });
    const owned=(a,n)=>Array.from({length:n},(_,i)=>i).filter(i=>a?.[i]===true);
    return {...row,quests,inventory:Object.entries(c.rpg?.inventory||{}).filter(([id,n])=>Number(id)<84&&ITEMS[Number(id)]&&int(n,1,1000000)).map(([id,count])=>({id:Number(id),count})).slice(0,1000),
     zones:owned(e.discovered,ZONES.length),landmarks:owned(e.landmarks,LANDMARKS.length),caches:owned(e.caches,CACHES.length),kills:readCompanionKills(c,clock()),public:c.websiteVisibility?.public===true,seasonPublic:c.websiteVisibility?.public===true&&c.companionSeasonPublic===true};
   });
   json(res,200,{ok:true,protocol:57,release:health().release,characters});return true;
  }
  if(req.url==='/website-claim'){
   if(!hex(b.code,32)){json(res,400,{ok:false,message:'Invalid or expired link code.'});return true;}
   const key=digest(b.code),v=codes.get(key);codes.delete(key);
   if(!v||!accountFor(v.id)){json(res,410,{ok:false,message:'Invalid or expired link code.'});return true;}
   json(res,200,{ok:true,link_id:v.id});return true;
  }
  if(req.url==='/website-privacy'){
   const pair=hex(b.link_id,64)&&accountFor(b.link_id);
   if(!pair){json(res,404,{ok:false,message:'Game link unavailable.'});return true;}
   const chars=pair.a.characters.slice(0,3).filter(c=>c&&/^[A-Za-z0-9_]{3,16}$/.test(c.name));
   if(b.character!==undefined){
    const c=chars.find(c=>c.name===b.character);
    if(!c||typeof b.public!=='boolean'||typeof b.equipment!=='boolean'||(b.equipment&&!b.public)){json(res,400,{ok:false,message:'Invalid character or visibility.'});return true;}
    const old=c.websiteVisibility,oldSeason=c.companionSeasonPublic;c.websiteVisibility={public:b.public,equipment:b.equipment};if(!b.public)c.companionSeasonPublic=false;
    try{save();}catch(e){if(old===undefined)delete c.websiteVisibility;else c.websiteVisibility=old;if(oldSeason===undefined)delete c.companionSeasonPublic;else c.companionSeasonPublic=oldSeason;throw e;}
   }
   const allowed=(key,c)=>String(env[key]||'').split(',').map(n=>n.trim().toLowerCase()).slice(0,200).includes(c.name.toLowerCase());
   json(res,200,{ok:true,characters:chars.map(c=>{const v=c.websiteVisibility;const pub=typeof v?.public==='boolean'?v.public:allowed('GAIA_PUBLIC_CHARACTERS',c);return {name:c.name,public:pub,equipment:pub&&(typeof v?.equipment==='boolean'?v.equipment:allowed('GAIA_PUBLIC_EQUIPMENT',c))};})});return true;
  }
  if(req.url==='/website-services'||req.url==='/website-mail-deliver'){
   const pair=hex(b.link_id,64)&&accountFor(b.link_id);
   if(!pair){json(res,404,{ok:false,message:'Game link unavailable.'});return true;}
   const a=pair.a;
   if(req.url==='/website-mail-deliver'){
    if(!hex(b.id,64)||typeof b.sender!=='string'||! /^[A-Za-z0-9_]{3,24}$/.test(b.sender)||typeof b.text!=='string'||!b.text.trim()||b.text.length>400){json(res,400,{ok:false,message:'Invalid mail.'});return true;}
    a.websiteMail=Array.isArray(a.websiteMail)?a.websiteMail:[];
    if(a.websiteMail.some(m=>m.id===b.id)){json(res,200,{ok:true});return true;}
    if(a.websiteMail.length>=30){json(res,409,{ok:false,message:'Mailbox full.'});return true;}
    a.websiteMail.push({id:b.id,sender:b.sender,text:b.text.replace(/\s+/g,' ').trim(),received:new Date(clock()).toISOString()});
    try{save();}catch(e){a.websiteMail.pop();throw e;}
    json(res,200,{ok:true});return true;
   }
   const characters=a.characters.slice(0,3).filter(c=>c&&/^[A-Za-z0-9_]{3,16}$/.test(c.name)&&int(c.level,1,200)&&int(c.job,0,5)).map(c=>{
    const p=players.get(pair.user), row=profile(c,p?.c===c?p:null);
    const inventory=Object.entries(c.rpg?.inventory||{}).filter(([id,n])=>Number(id)<84&&ITEMS[Number(id)]&&int(n,1,1000000)).map(([id,count])=>({id:Number(id),count})).slice(0,1000);
    return {...row,inventory};
   });
   json(res,200,{ok:true,release:health().release,characters,mail:(a.websiteMail||[]).slice().reverse().slice(0,30)});return true;
  }
  if(req.url==='/website-character'){
   const pair=hex(b.link_id,64)&&accountFor(b.link_id);
   if(!pair){json(res,404,{ok:false,message:'Game link revoked or unavailable.'});return true;}
   const p=players.get(pair.user);
   const characters=pair.a.characters.slice(0,3).filter(c=>c&&/^[A-Za-z0-9_]{3,16}$/.test(c.name)&&int(c.level,1,200)&&int(c.job,0,5)).map(c=>profile(c,p?.c===c?p:null));
   json(res,200,{ok:true,release:health().release,characters});return true;
  }
  const classes=Array(6).fill(0),levels=[0,0,0,0,0];for(const p of players.values()){if(int(p.c.job,0,5))classes[p.c.job]++;levels[Math.min(4,Math.floor((p.c.level-1)/10))]++;}
  // No account names, world positions, credentials or player identifiers.
  const h=health();json(res,200,{ok:true,release:h.release,population:h.population,capacity:h.capacity,uptimeSeconds:h.uptimeSeconds,maintenance:h.maintenance,classes,levels,regions:h.regions,protocol:h.protocol,network:h.network,skillRulesVersion:h.skillRulesVersion});return true;
 };
}

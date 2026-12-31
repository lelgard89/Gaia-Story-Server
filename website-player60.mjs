// Website 6.0 private player data, offline escrow marketplace and recovery console.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {ITEMS} from './catalog.mjs';
import {derive,usable,displayTitle,visibleGear,addItem,ensureProgress,CLASS_NAMES,TALENTS,CLASS_TALENTS,points} from './progression.mjs';
import {QUESTS,LANDMARKS,CACHES,ensureExplore,questCount} from './exploration.mjs';
import {ZONES} from './world.mjs';
import {MATERIALS} from './combat.mjs';
import {PLAYER_TITLES,titleUnlocked,SPECIALIZATIONS} from './mastery.mjs';
import {readCompanionKills} from './companion-telemetry.mjs';
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const safe=s=>typeof s==='string'&&/^[a-z0-9_]{3,16}$/.test(s)&&!['__proto__','prototype','constructor'].includes(s);
const eq=(a,b)=>hex(a,64)&&hex(b,64)&&crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const safeItem=id=>int(id,0,ITEMS.length-1)&&ITEMS[id]&&!ITEMS[id].reserved&&ITEMS[id].cat!==2;
const cap=id=>ITEMS[id].cat===0?99:999;
const num=(x,max=2147483647)=>int(x,0,max)?x:0;
const date=()=>new Date().toISOString();
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const copy=x=>structuredClone(x);
const slots=c=>(Array.isArray(c.rpg?.gear)?c.rpg.gear:[]).slice(0,12).map(id=>safeItem(id)?id:-1);
const inventory=c=>Object.entries(c.rpg?.inventory||{}).flatMap(([id,n])=>safeItem(+id)&&int(n,1,999)?[{id:+id,count:n}]:[]);
const ids=(arr,check)=>[...new Set((Array.isArray(arr)?arr:[]).filter(check))];
const owned=a=>ids(a.fashion45?.owned,id=>int(id,0,ITEMS.length-1)&&ITEMS[id]?.cat===2);
const charView=(c,i,a,online)=>{
 // derive's legacy initialization normalizes a clone; never mutate during reads.
 const d=copy(c);ensureProgress(d);ensureExplore(d);const stats=derive(d);
 return {slot:i,name:c.name,job:c.job,className:CLASS_NAMES[c.job]||'Unknown',level:num(c.level,200),xp:num(c.xp),gold:num(c.gold,1000000000),title:displayTitle(d),world:c.position?.world||'',online,gear:slots(d),inventory:inventory(d),look:d.look||[],extra:d.extra||[],stats:{atk:stats.atk,armor:stats.armor,hp:stats.hp,mp:stats.mp,crit:stats.crit},reinforce:d.rpg.reinforce||[],collection:ids(d.rpg.collection,safeItem),locks:ids(d.rpg.itemLocks,safeItem),favorites:ids(d.rpg.favorites,safeItem),materials:MATERIALS.map((name,i)=>({name,count:num(c.loot?.[i],9999)})),build:{tier:d.rpg.tier||0,skillPoints:points(d),skillRanks:d.rpg.ranks||[],talents:TALENTS.map((t,i)=>({name:t.name,rank:d.rpg.talents?.[i]||0})),classTalents:(CLASS_TALENTS[d.job]||[]).map((t,i)=>({name:t.name,rank:d.rpg.classTalents?.[i]||0})),specialization:SPECIALIZATIONS[d.rpg.spec]?.name||null,specRanks:d.rpg.specRanks||[]},tutorial:d.tutorial?.status||'legacy',fashion:Object.fromEntries(Object.entries(c.fashion45||{}).filter(([s,id])=>owned(a).includes(id)&&ITEMS[id]?.cosmeticSlot===s)),quests:QUESTS.map(q=>({id:q.id,state:num(d.exploration?.quests?.[q.id]?.state,2),count:num(questCount(d,q,d.exploration)),daily:!!q.daily})),zones:(d.exploration?.discovered||[]).flatMap((v,i)=>v?[i]:[]),landmarks:(d.exploration?.landmarks||[]).flatMap((v,i)=>v?[i]:[]),caches:(d.exploration?.caches||[]).flatMap((v,i)=>v?[i]:[]),achievements:PLAYER_TITLES.flatMap((t,i)=>i&&titleUnlocked(d,i)?[i]:[]),activity:readCompanionKills(d),upgrades:inventory(d).filter(x=>ITEMS[x.id].cat===0&&usable(d,x.id)&&ITEMS[x.id].lv<=(c.level||1)).map(x=>{let eqid=slots(d)[ITEMS[x.id].slot],old=ITEMS[eqid],n=ITEMS[x.id];return{id:x.id,slot:n.slot,equipped:eqid,attack:(n.atk||0)-(old?.atk||0),armor:(n.armor||0)-(old?.armor||0),hp:(n.hp||0)-(old?.hp||0)};}).filter(x=>x.attack>0||x.armor>0||x.hp>0).slice(0,40)};
};
function safeView(user,a,players,includeUser=false){
 const ownedIds=owned(a);return {...(includeUser?{user,role:a.role==='gm'?'gm':'player',disabled:a.disabled===true,linked:hex(a.websiteLinkId,64)}:{}),characters:(a.characters||[]).slice(0,3).map((c,i)=>charView(c,i,a,players.has(user)&&players.get(user).c===c)),cosmetics:ownedIds,crystals:a.fashion45?num(a.fashion45.balance,1000000000):null,capabilities:{mounts:false,pets:false,crafting:false},catalog:{equipment:ITEMS.filter(x=>!x.reserved&&x.cat===0).length,cosmetics:ITEMS.filter(x=>x.cat===2).length,discoverable:ITEMS.filter(x=>!x.reserved&&x.id>=100&&x.cat!==2).length,quests:QUESTS.length,zones:ZONES.length,landmarks:LANDMARKS.length,caches:CACHES.length,titles:PLAYER_TITLES.length-1}};
}
export function createPlayer60({db,players,save,store,health,env=process.env,checkpointAll=()=>{}}){
 function account(user){const a=safe(user)&&Object.hasOwn(db.accounts,user)&&db.accounts[user];if(!a)throw fail('Realm account not found.',404);return a}
 function selected(a,slot){if(!int(slot,0,2)||!a.characters?.[slot])throw fail('Select a valid character.');return a.characters[slot]}
 function requireOffline(user){if(players.has(user))throw fail('Log out of the game before changing inventory or gold.',409)}
 function market(){return db.market60||{revision:0,rows:[]}}
 function publishRow(r){return {id:r.id,item_id:r.item_id,quantity:r.quantity,price:r.price,seller:r.sellerCharacter,state:r.state,created_at:r.created_at,closed_at:r.closed_at??null};}
 function transaction(users,fn){
  const before=users.map(u=>[u,copy(account(u))]),oldM=db.market60===undefined?undefined:copy(db.market60),oldA=db.webAdmin60Audit===undefined?undefined:copy(db.webAdmin60Audit);
  try{const result=fn();save();return result;}catch(e){for(const [u,a] of before)db.accounts[u]=a;if(oldM===undefined)delete db.market60;else db.market60=oldM;if(oldA===undefined)delete db.webAdmin60Audit;else db.webAdmin60Audit=oldA;throw e;}
 }
 function audit(b,action,details){db.webAdmin60Audit??=[];db.webAdmin60Audit.push({at:date(),actor:b.actor,action,details});if(db.webAdmin60Audit.length>1000)db.webAdmin60Audit.splice(0,db.webAdmin60Audit.length-1000);}
 function adminAuth(b){if(!eq(b.recovery_token,env.GAIA_RECOVERY_TOKEN)||typeof b.actor!=='string'||!int(b.actor_id,1,2147483647)||b.actor.length>80)throw fail('Recovery integration is disabled or unauthorized.',403)}
 function canWrite(){if(env.GAIA_WEB_ADMIN_WRITES!=='1')throw fail('Realm edits disabled: enable GAIA_WEB_ADMIN_WRITES on Railway.',403);if(!health().maintenance||players.size)throw fail('Enable maintenance mode and disconnect all players before editing or restoring.',409);}
 function backupDir(){if(!store?.dir)throw fail('Backup storage unavailable.',503);return path.join(store.dir,'backups')}
 const validName=n=>typeof n==='string'&&/^world-\d{4}-\d\d-\d\dT[\d-]+Z\.json$/.test(n);
 function getBackup(name){if(!validName(name))throw fail('Invalid backup name.');const f=path.join(backupDir(),name);if(!fs.existsSync(f))throw fail('Backup unavailable.',404);const st=fs.lstatSync(f);if(!st.isFile()||st.size>32*1024*1024)throw fail('Backup too large or invalid.',409);const raw=fs.readFileSync(f);let value;try{value=JSON.parse(raw)}catch{throw fail('Invalid backup.',409)}if(!value.accounts||typeof value.accounts!=='object'||Array.isArray(value.accounts)||!Array.isArray(value.usedInvites))throw fail('Backup validation failed.',409);return {raw,value,sha256:hash(raw)};}
 function newBackup(){checkpointAll();save();const name=store.backup();if(!validName(name))throw fail('Backup failed.',503);return {name,...getBackup(name)}}
 function snapshots(){return fs.readdirSync(backupDir()).filter(validName).sort().reverse().slice(0,48).map(name=>({name,bytes:fs.statSync(path.join(backupDir(),name)).size}));}
 function marketRead(link,b){
  const m=market(),q=typeof b.query==='string'?b.query.toLowerCase().slice(0,80):'',offset=int(b.offset,0,100000)?b.offset:0,filter=r=>r.state==='open'&&(!q||ITEMS[r.item_id]?.label.toLowerCase().includes(q)||r.sellerCharacter.toLowerCase().includes(q));
  const rows=m.rows.filter(filter).slice().reverse(),mine=link?m.rows.filter(r=>r.seller===link.user||r.buyer===link.user).slice(-100).reverse().map(r=>({...publishRow(r),mine:r.seller===link.user,bought:r.buyer===link.user})):[],sold=m.rows.filter(r=>r.state==='sold').slice(-200).reverse().map(publishRow);
  return {rows:rows.slice(offset,offset+60).map(publishRow),total:rows.length,mine,sold,enabled:env.GAIA_MARKET60==='1'&&!health().maintenance,mode:'fixed-price',offlineRequired:true};
 }
 function marketWrite(link,b){
  if(env.GAIA_MARKET60!=='1'||health().maintenance)throw fail('Marketplace trading is disabled.',503);
  if(!link)throw fail('Link a game account first.',403);const {user,a}=link;requireOffline(user);
  if(!hex(b.request_id,32))throw fail('Invalid request ID.');
  let m=market(),prior=m.rows.find(r=>r.createKey===b.request_id&&r.seller===user||r.closeKey===b.request_id&&(r.buyer===user||r.seller===user));if(prior){
   const matches=b.action==='list'&&prior.createKey===b.request_id&&prior.seller===user&&prior.sellerSlot===b.slot&&prior.item_id===b.item_id&&prior.quantity===b.quantity&&prior.price===b.price||
    b.action==='cancel'&&prior.closeKey===b.request_id&&prior.state==='cancelled'&&prior.seller===user&&prior.id===b.id||
    b.action==='buy'&&prior.closeKey===b.request_id&&prior.state==='sold'&&prior.buyer===user&&prior.id===b.id&&prior.buyerSlot===b.slot&&prior.price===b.expected_price;
   if(!matches)throw fail('Request ID was already used for a different transaction.',409);return {listing:publishRow(prior),replay:true};
  }
  if(b.action==='list'){
   const c=selected(a,b.slot),id=b.item_id,n=b.quantity,price=b.price;
   if(!safeItem(id)||!int(n,1,99)||!int(price,1,100000000)||m.rows.filter(r=>r.seller===user&&r.state==='open').length>=15||m.rows.length>=10000)throw fail('Invalid listing, listing limit reached, or market full.');
   if(c.rpg?.itemLocks?.includes(id)||c.rpg?.sockets?.[id]!==undefined||!int(c.rpg?.inventory?.[id],n,999))throw fail('Only available, unlocked, unsocketed inventory may be listed.',409);
   return transaction([user],()=>{db.market60??={revision:0,rows:[]};c.rpg.inventory[id]-=n;const row={id:crypto.randomBytes(16).toString('hex'),createKey:b.request_id,item_id:id,quantity:n,price,seller:user,sellerSlot:b.slot,sellerCharacter:c.name,state:'open',created_at:date()};db.market60.rows.push(row);db.market60.revision++;return {listing:publishRow(row)};});
  }
  if(!hex(b.id,32))throw fail('Invalid listing ID.');const row=m.rows.find(r=>r.id===b.id);if(!row||row.state!=='open')throw fail('Listing is no longer open.',409);
  if(b.action==='cancel'){
   if(row.seller!==user)throw fail('Listing not found.',404);const c=selected(a,row.sellerSlot);if(c.name!==row.sellerCharacter||num(c.rpg?.inventory?.[row.item_id],999)+row.quantity>cap(row.item_id))throw fail('Seller inventory is full or character changed.',409);
   return transaction([user],()=>{if(!addItem(c,row.item_id,row.quantity))throw fail('Inventory full.',409);row.state='cancelled';row.closed_at=date();row.closeKey=b.request_id;db.market60.revision++;return {listing:publishRow(row)};});
  }
  if(b.action==='buy'){
   if(row.seller===user||b.expected_price!==row.price)throw fail('Cannot buy own listing or price changed.',409);const seller=account(row.seller);if(seller.disabled)throw fail('Seller is unavailable.',409);requireOffline(row.seller);const sc=selected(seller,row.sellerSlot),bc=selected(a,b.slot);
   if(sc.name!==row.sellerCharacter||!int(bc.gold,row.price,1000000000)||!int(sc.gold,0,1000000000-row.price)||num(bc.rpg?.inventory?.[row.item_id],999)+row.quantity>cap(row.item_id))throw fail('Gold, character or inventory requirement not met.',409);
   return transaction([user,row.seller],()=>{if(!addItem(bc,row.item_id,row.quantity))throw fail('Inventory full.',409);bc.gold-=row.price;sc.gold+=row.price;row.state='sold';row.buyer=user;row.buyerSlot=b.slot;row.closed_at=date();row.closeKey=b.request_id;db.market60.revision++;return {listing:publishRow(row)};});
  }
  throw fail('Unknown market action.',404);
 }
 function admin(b){
  adminAuth(b);
  if(b.action==='list'){let search=typeof b.query==='string'?b.query.toLowerCase().slice(0,60):'',offset=int(b.offset,0,100000)?b.offset:0,rows=Object.entries(db.accounts).filter(([u,a])=>u.includes(search)||a.characters.some(c=>c.name.toLowerCase().includes(search))).sort(([a],[b])=>a.localeCompare(b));return {total:rows.length,accounts:rows.slice(offset,offset+50).map(([u,a])=>({user:u,role:a.role==='gm'?'gm':'player',disabled:a.disabled===true,online:players.has(u),linked:hex(a.websiteLinkId,64),characters:a.characters.map(c=>({name:c.name,level:c.level,job:c.job}))})),maintenance:health().maintenance,writes:env.GAIA_WEB_ADMIN_WRITES==='1',encryptedExport:hex(env.GAIA_BACKUP_ENCRYPTION_KEY,64)};}
  if(b.action==='detail')return {account:safeView(b.user,account(b.user),players,true)};
  if(b.action==='backups')return {backups:snapshots(),audit:(db.webAdmin60Audit||[]).slice(-50).reverse()};
  if(b.action==='verify'){const x=getBackup(b.backup);return {name:b.backup,sha256:x.sha256,accounts:Object.keys(x.value.accounts).length,bytes:x.raw.length};}
  if(b.action==='backup'){let x=newBackup();return {name:x.name,sha256:x.sha256,bytes:x.raw.length};}
  if(b.action==='encrypted-export'){
   if(!hex(env.GAIA_BACKUP_ENCRYPTION_KEY,64))throw fail('Encrypted export is not configured.',503);const x=getBackup(b.backup);if(x.raw.length>4*1024*1024)throw fail('Backup exceeds online export size limit. Use offline server export.',409);
   const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',Buffer.from(env.GAIA_BACKUP_ENCRYPTION_KEY,'hex'),iv),encrypted=Buffer.concat([cipher.update(x.raw),cipher.final()]);
   return {format:'gaia-world-encrypted-v1',name:b.backup,iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data:encrypted.toString('base64'),sha256:x.sha256};
  }
  canWrite();if(typeof b.reason!=='string'||b.reason.trim().length<5||b.reason.length>200)throw fail('Provide a reason (5–200 characters).');
  const a=account(b.user);requireOffline(b.user);
  if(b.action==='restore'){
   const x=getBackup(b.backup),old=x.value.accounts[b.user];if(!old||!Array.isArray(old.characters)||old.characters.length>3)throw fail('Account not found in backup.',404);
   if((x.value.market60?.revision||0)!==(market().revision||0)||market().rows.some(r=>r.state==='open'&&r.seller===b.user))throw fail('Marketplace changed since this backup, or account has escrow. Restore manually offline with reconciliation.',409);
   const names=new Set(Object.entries(db.accounts).filter(([u])=>u!==b.user).flatMap(([,v])=>v.characters.map(c=>c.name.toLowerCase())));if(old.characters.some(c=>typeof c.name!=='string'||names.has(c.name.toLowerCase())))throw fail('Character name conflict.',409);
   if(b.confirm!==b.user)throw fail('Enter the exact account name to confirm.');const checkpoint=newBackup().name;
   return transaction([b.user],()=>{a.characters=copy(old.characters);if(old.fashion45)a.fashion45=copy(old.fashion45);else delete a.fashion45;a.websiteMail=copy(old.websiteMail||[]);audit(b,'restore',{user:b.user,backup:b.backup,checkpoint,reason:b.reason});return {checkpoint,account:safeView(b.user,a,players,true)};});
  }
  if(b.action==='edit'){
   if(market().rows.some(r=>r.state==='open'&&r.seller===b.user))throw fail('Cancel this account’s escrow listings before editing.',409);
   const c=selected(a,b.slot);if(b.confirm!==b.user||!int(b.gold,0,1000000000)||!int(b.level,1,200)||!int(b.xp,0,b.level*100-1))throw fail('Invalid progression or confirmation.');
   const checkpoint=newBackup().name;return transaction([b.user],()=>{const previous={level:c.level,xp:c.xp,gold:c.gold};c.level=b.level;c.xp=b.xp;c.gold=b.gold;ensureProgress(c);audit(b,'edit',{user:b.user,slot:b.slot,before:previous,after:{level:b.level,xp:b.xp,gold:b.gold},reason:b.reason,checkpoint});return {checkpoint,account:safeView(b.user,a,players,true)};});
  }
  if(b.action==='inventory'||b.action==='cosmetic'){
   if(market().rows.some(r=>r.state==='open'&&r.seller===b.user))throw fail('Cancel escrow listings before editing.',409);if(b.confirm!==b.user)throw fail('Exact account confirmation required.');
   const c=b.action==='inventory'?selected(a,b.slot):null,id=b.item_id;
   if(c&&(!safeItem(id)||!int(b.count,0,cap(id))))throw fail('Invalid item or count.');if(!c&&(!int(id,0,ITEMS.length-1)||ITEMS[id].cat!==2||typeof b.owned!=='boolean'))throw fail('Invalid cosmetic edit.');
   const checkpoint=newBackup().name;return transaction([b.user],()=>{if(c){ensureProgress(c);const before=c.rpg.inventory[id];c.rpg.inventory[id]=b.count;if(id>=100&&b.count>0&&!c.rpg.collection.includes(id))c.rpg.collection.push(id);audit(b,'inventory',{user:b.user,slot:b.slot,id,before,after:b.count,reason:b.reason,checkpoint});}else{a.fashion45??={balance:0,owned:[],history:[]};const set=new Set(owned(a));if(b.owned)set.add(id);else{set.delete(id);for(const c of a.characters)for(const s of Object.keys(c.fashion45||{}))if(c.fashion45[s]===id)delete c.fashion45[s];}a.fashion45.owned=[...set];audit(b,'cosmetic',{user:b.user,id,owned:b.owned,reason:b.reason,checkpoint});}return {checkpoint,account:safeView(b.user,a,players,true)};});
  }
  throw fail('Unknown administration action.',404);
 }
 return async function handle({req,res,b,json,accountFor}){
  try{const link=hex(b.link_id,64)?accountFor(b.link_id):null;let data;
   if(req.url==='/website-player60'){if(!link)throw fail('Game link unavailable.',404);data=safeView(link.user,link.a,players);}
   else if(req.url==='/website-market60'){data=b.action==='browse'?marketRead(link,b):marketWrite(link,b);}
   else if(req.url==='/website-admin60')data=admin(b);
   else return false;
   json(res,200,{ok:true,protocol:60,...data});
  }catch(e){json(res,e.status||500,{ok:false,message:e.status?e.message:'Realm operation failed.'});}return true;
 };
}

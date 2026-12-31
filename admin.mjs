import crypto from 'node:crypto';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const html=fs.readFileSync(fileURLToPath(new URL('./admin.html',import.meta.url)),'utf8');
const js=fs.readFileSync(fileURLToPath(new URL('./admin.js',import.meta.url)),'utf8');
const digest=s=>crypto.createHash('sha256').update(s).digest();
export function createAdmin({db,save,checkpointAll,disconnect,passwordHash,revokeRemember,safe,secret=process.env.GAIA_ADMIN_KEY||''}){
 const enabled=secret.length>=32,expected=digest(secret),failures=new Map();let busy=false;
 const plainTitle=s=>typeof s==='string'&&s.length<=28&&/^[A-Za-z0-9 _'\-]*$/.test(s)&&!/\b(?:gm|admin|moderator|staff|game master)\b/i.test(s);
 const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 const publicAccount=(user,a)=>({user,role:a.role==='gm'?'gm':'player',disabled:a.disabled===true,mutedUntil:a.mutedUntil||0,characters:a.characters.map((c,slot)=>({slot,name:c.name,level:c.level,xp:c.xp,gold:c.gold,job:c.job,customTitle:c.customTitle||'',world:c.position?.world||'',tutorial:c.tutorial?.status||'legacy'}))});
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
 const send=(res,status,value)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
 const invalid=(res,message,status=400)=>send(res,status,{ok:false,message});
 const audit=(action,user,detail)=>{db.adminAudit??=[];db.adminAudit.push({at:new Date().toISOString(),action,user,detail});if(db.adminAudit.length>500)db.adminAudit.splice(0,db.adminAudit.length-500);};
 return async function handle(req,res,readBody){
  if(!['/admin','/admin.js','/admin/api'].includes(req.url))return false;
  if(!enabled){invalid(res,'Realm administration is disabled. Set a strong GAIA_ADMIN_KEY (at least 32 characters).',404);return true;}
  if(req.method==='GET'&&req.url!=='/admin/api'){
   res.writeHead(200,{...headers,'Content-Type':req.url==='/admin'?'text/html; charset=utf-8':'text/javascript; charset=utf-8'});res.end(req.url==='/admin'?html:js);return true;
  }
  if(req.method!=='POST'||req.url!=='/admin/api'){invalid(res,'Unknown route',404);return true;}
  const now=Date.now(),ip=req.socket.remoteAddress||'unknown';
  for(const [k,v] of failures)if(v.until<=now)failures.delete(k);
  const f=failures.get(ip);
  if(f&&f.count>=8){invalid(res,'Too many failed attempts. Try again in one minute.',429);return true;}
  const auth=req.headers.authorization||'',key=auth.startsWith('Bearer ')?auth.slice(7):'';
  if(!key||key.length>512||!crypto.timingSafeEqual(digest(key),expected)){
   if(f)f.count++;else if(failures.size<4096)failures.set(ip,{count:1,until:now+60000});
   invalid(res,'Administration key required.',401);return true;
  }
  // This key is independent of player / GM accounts. No player token grants access.
  failures.delete(ip);
  const b=await readBody(req);
  if(b.action==='list'){
   const q=typeof b.query==='string'?b.query.toLowerCase().slice(0,48):'',page=integer(b.page,0,100000)?b.page:0;
   const users=Object.keys(db.accounts).sort().filter(u=>u.includes(q)||db.accounts[u].characters.some(c=>c.name.toLowerCase().includes(q)));
   return send(res,200,{ok:true,total:users.length,accounts:users.slice(page*40,page*40+40).map(u=>publicAccount(u,db.accounts[u])),audit:(db.adminAudit||[]).slice(-20).reverse()}),true;
  }
  if(busy){invalid(res,'Another edit is saving; retry.',409);return true;}
  if(!safe(b.user)||!Object.hasOwn(db.accounts,b.user.toLowerCase())){invalid(res,'Account not found.',404);return true;}
  const user=b.user.toLowerCase(),a=db.accounts[user];
  busy=true;
  try{
   if(b.action==='account'){
    if(!['player','gm'].includes(b.role)||typeof b.disabled!=='boolean'||!safe(b.username)){invalid(res,'Invalid username, role or status.');return true;}
    const next=b.username.toLowerCase();
    if(next!==user&&db.market60?.rows.some(r=>r.state==='open'&&r.seller===user)){invalid(res,'Cancel active market listings before renaming the account.',409);return true;}
    if(next!==user&&Object.hasOwn(db.accounts,next)){invalid(res,'Username already taken.',409);return true;}
    checkpointAll();disconnect(user);revokeRemember(a);
    const before={role:a.role||'player',disabled:!!a.disabled};a.role=b.role;a.disabled=b.disabled;if(b.clearMute===true)a.mutedUntil=0;
    if(next!==user){delete db.accounts[user];db.accounts[next]=a;}
    audit('account',user,{before,username:next,role:a.role,disabled:a.disabled,clearMute:b.clearMute===true});save();
    send(res,200,{ok:true,account:publicAccount(next,a)});return true;
   }
   if(b.action==='resetPassword'){
    if(typeof b.password!=='string'||b.password.length<12||b.password.length>72){invalid(res,'Use a new password with 12–72 characters.');return true;}
    const salt=crypto.randomBytes(16).toString('hex'),hash=(await passwordHash(b.password,salt)).toString('hex');
    checkpointAll();disconnect(user);revokeRemember(a);a.salt=salt;a.hash=hash;
    audit('password reset',user,{revokedSessions:true});save();send(res,200,{ok:true});return true;
   }
   if(b.action==='character'){
    if(!integer(b.slot,0,2)||!a.characters[b.slot]||!safe(b.name)||!integer(b.level,1,200)||!integer(b.xp,0,b.level*100-1)||!integer(b.gold,0,1000000000)||!plainTitle(b.customTitle)){
     invalid(res,'Invalid character name, level, XP, gold or title. Titles cannot imitate staff.');return true;
    }
    const c=a.characters[b.slot];if(db.market60?.rows.some(r=>r.state==='open'&&r.seller===user)){invalid(res,'Cancel active market listings before editing this character.',409);return true;}if(Object.values(db.accounts).some(ac=>ac.characters.some(q=>q!==c&&q.name.toLowerCase()===b.name.toLowerCase()))){invalid(res,'Character name already taken.',409);return true;}
    checkpointAll();disconnect(user);revokeRemember(a);
    const before={name:c.name,level:c.level,xp:c.xp,gold:c.gold,customTitle:c.customTitle||''};
    c.name=b.name;c.level=b.level;c.xp=b.xp;c.gold=b.gold;c.customTitle=b.customTitle.trim();
    audit('character edit',user,{slot:b.slot,before,after:{name:c.name,level:c.level,xp:c.xp,gold:c.gold,customTitle:c.customTitle}});save();
    send(res,200,{ok:true,account:publicAccount(user,a)});return true;
   }
   invalid(res,'Unknown management action.');return true;
  }finally{busy=false;}
 };
}

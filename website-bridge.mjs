/** Read-only website bridge for Gaia Story realm 0.0.42.
 * Separate high-entropy secret, server-side only. Explicit character allowlist.
 * No player/account names other than opted-in character names, logins, tokens,
 * emails, IPs, positions, private inventory, currency, private messages or account IDs.
 */
import {timingSafeEqual} from 'node:crypto';
import {titleUnlocked} from './mastery.mjs';
import {visibleGear} from './progression.mjs';
const validSecret=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validName=s=>typeof s==='string'&&/^[A-Za-z0-9_]{3,16}$/.test(s);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const respond=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
export function websitePublic(req,res,db,env=process.env){
 if(req.method!=='GET')return respond(res,405,{ok:false});
 const secret=env.GAME_BRIDGE_TOKEN,header=req.headers.authorization;
 if(!validSecret(secret))return respond(res,503,{ok:false,message:'Website bridge is not configured'});
 if(typeof header!=='string'||!/^Bearer [a-f0-9]{64}$/.test(header)||!timingSafeEqual(Buffer.from(header.slice(7),'hex'),Buffer.from(secret,'hex')))return respond(res,401,{ok:false});
 const equipment=new Set(String(env.GAIA_PUBLIC_EQUIPMENT||'').split(',').map(n=>n.trim()).filter(validName).map(n=>n.toLowerCase()).slice(0,200));
 const names=new Set(String(env.GAIA_PUBLIC_CHARACTERS||'').split(',').map(n=>n.trim()).filter(validName).map(n=>n.toLowerCase()).slice(0,200));
 const characters=[];
 {
  for(const account of Object.values(db.accounts||{})){
   if(!account||account.disabled===true||!Array.isArray(account.characters))continue;
   for(const c of account.characters){
    if(!c||!validName(c.name)||!(typeof c.websiteVisibility?.public==='boolean'?c.websiteVisibility.public:names.has(c.name.toLowerCase()))||!integer(c.job,0,5)||!integer(c.level,1,200)||!integer(c.xp,0,2147483647))continue;
    const completed=Array.isArray(c.exploration?.quests)?c.exploration.quests.filter(q=>q?.state===2).length:0;
    const titles=[];for(let i=1;i<=8;i++)if(titleUnlocked(c,i))titles.push(i);
    const spec=integer(c.rpg?.spec,0,14)&&Math.floor(c.rpg.spec/3)+1===c.job&&c.level>=30?c.rpg.spec:-1;
    const profile={name:c.name,job:c.job,level:c.level,xp:c.xp,quests:Math.min(100000,completed),spec,titles};
    // Equipment is a distinct explicit opt-in. No inventory, currency or owner data.
    if((typeof c.websiteVisibility?.equipment==='boolean'?c.websiteVisibility.equipment:equipment.has(c.name.toLowerCase()))&&Array.isArray(c.rpg?.gear)&&c.rpg.gear.length===12){const gear=visibleGear(c);if(gear.length===12&&gear.every(id=>integer(id,-1,999)))profile.gear=[...gear];}
    characters.push(profile);
   }
  }
 }
 const unique=new Map();for(const c of characters){const k=c.name.toLowerCase();if(!unique.has(k))unique.set(k,c);else unique.set(k,null);}
 const rows=[...unique.values()].filter(Boolean).sort((a,b)=>b.level-a.level||b.xp-a.xp||a.name.localeCompare(b.name)).slice(0,200);
 return respond(res,200,{ok:true,characters:rows});
}

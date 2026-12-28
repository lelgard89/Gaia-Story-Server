// Server-only Alpha crystal wallet and cosmetic ownership. No payment processor.
import {ITEMS} from './catalog.mjs';
const cosmetics=ITEMS.filter(d=>d.cat===2);
const isCos=id=>Number.isInteger(id)&&ITEMS[id]?.cat===2;
const newWallet=()=>({balance:1500,owned:[],history:[]});
const cleanLook=(a,c)=>Object.fromEntries(Object.entries(c?.fashion45||{}).filter(([slot,id])=>isCos(id)&&ITEMS[id].cosmeticSlot===slot&&a?.fashion45?.owned?.includes(id)));
const fail=message=>({ok:false,message});
const week=now=>Math.floor(now/(7*86400000));
export function createFashionService({db,save,clock=Date.now}){
 const lookup=user=>Object.hasOwn(db.accounts,user)&&db.accounts[user]?.disabled!==true?db.accounts[user]:null;
 const offer=d=>{
  const override=db.fashion45Products?.[d.id];return {id:d.id,price:override?.price??d.price,available:override?.enabled??(d.rotation===0||d.rotation===1+week(clock())%4)};
 };
 const offers=()=>cosmetics.map(offer).filter(x=>x.available).map(x=>[x.id,x.price]);
 function ensure(user){const a=lookup(user);if(!a)return null;if(!a.fashion45){a.fashion45=newWallet();try{save()}catch(e){delete a.fashion45;throw e}}return a.fashion45;}
 function frame(user,c){const a=lookup(user),v=a?.fashion45;return v?{balance:v.balance,owned:v.owned,equipped:cleanLook(a,c),offers:offers(),rotationEnds:(week(clock())+1)*7*86400000}:null;}
 function history(w,entry){w.history.push({at:new Date(clock()).toISOString(),...entry});if(w.history.length>200)w.history.splice(0,w.history.length-200);}
 function command(user,b,{admin=false}={}){
  const a=lookup(user);if(!a)return fail('Account unavailable.');
  if(b.action==='adminList'){if(!admin)return fail('Permission denied.');return {ok:true,products:cosmetics.map(offer)}}
  if(b.action==='configure'){
   if(!admin||!isCos(b.id)||!Number.isInteger(b.price)||b.price<0||b.price>10000||typeof b.enabled!=='boolean')return fail('Invalid admin change.');
   const old=db.fashion45Products;db.fashion45Products={...old,[b.id]:{price:b.price,enabled:b.enabled}};
   try{save()}catch(e){if(old===undefined)delete db.fashion45Products;else db.fashion45Products=old;throw e}
   return {ok:true,message:'Offer updated.'};
  }
  const w=ensure(user),c=Number.isInteger(b.slot)?a.characters[b.slot]:a.characters.find(c=>c.name===b.character);
  if(b.action==='view')return {ok:true,...frame(user,c),characters:a.characters.map((c,slot)=>({name:c.name,slot,equipped:cleanLook(a,c),gear:c.rpg?.gear||[],collection:c.rpg?.collection||[],inventory:Object.entries(c.rpg?.inventory||[]).filter(([id,n])=>Number(id)>=100&&n>0).map(([id,count])=>[Number(id),count])})),history:[...w.history].reverse(),products:admin?cosmetics.map(offer):undefined};
  if(!isCos(b.id))return fail('Cosmetic item required. Equipment cannot be purchased with crystals.');
  const d=ITEMS[b.id];
  if(b.action==='equip'||b.action==='clear'){
   if(!c)return fail('Choose your own character.');
   if(b.action==='equip'&&!w.owned.includes(b.id))return fail('Unlock this appearance first.');
   const old=c.fashion45;const next=cleanLook(a,c);
   if(b.action==='equip')next[d.cosmeticSlot]=b.id;else if(next[d.cosmeticSlot]===b.id)delete next[d.cosmeticSlot];else return fail('This appearance is not equipped.');
   c.fashion45=next;try{save()}catch(e){if(old===undefined)delete c.fashion45;else c.fashion45=old;throw e}
   return {ok:true,message:b.action==='equip'?'Appearance equipped.':'Appearance removed.'};
  }
  if(b.action!=='buy'&&b.action!=='gift')return fail('Unknown cosmetic action.');
  const web=b.action==='buy'&&b.websitePurchase===true;
  if(web){
   if(typeof b.request_id!=='string'||!/^[a-f0-9]{32}$/.test(b.request_id)||!Number.isInteger(b.expected_price)||b.expected_price<0||b.expected_price>10000)return fail('Invalid website purchase.');
   const prior=w.history.find(h=>h.request_id===b.request_id);
   if(prior)return prior.action==='buy'&&prior.id===b.id&&prior.price===b.expected_price&&w.owned.includes(b.id)?{ok:true,message:'Already confirmed.'}:fail('Purchase key conflict.');
  }
  const o=offer(d);if(!o.available)return fail('Not in the current rotation.');
  if(web&&o.price!==b.expected_price)return fail('Price changed.');
  let recipient=a,receiver=user;
  if(b.action==='gift'){
   if(typeof b.recipient!=='string'||! /^[A-Za-z0-9_]{3,16}$/.test(b.recipient))return fail('Enter a recipient character name.');
   const found=Object.entries(db.accounts).filter(([u,a])=>a.disabled!==true&&a.characters.some(c=>c.name.toLowerCase()===b.recipient.toLowerCase()));
   if(found.length!==1||found[0][0]===user)return fail('Choose another existing character.');
   [receiver,recipient]=found[0];
  }
  if((recipient.fashion45?.owned||[]).includes(b.id))return fail('Appearance already owned.');
  if(w.balance<o.price)return fail('Not enough Alpha test crystals.');
  const oldSender=structuredClone(w),oldReceiver=recipient===a?null:recipient.fashion45?structuredClone(recipient.fashion45):undefined;
  const rw=recipient===a?w:(recipient.fashion45??=newWallet());
  w.balance-=o.price;rw.owned.push(b.id);
  history(w,{action:b.action,id:b.id,price:o.price,...(web?{request_id:b.request_id}:{}),...(recipient===a?{}:{recipient:b.recipient})});
  if(recipient!==a)history(rw,{action:'received',id:b.id,price:0});
  try{save()}catch(e){a.fashion45=oldSender;if(recipient!==a){if(oldReceiver===undefined)delete recipient.fashion45;else recipient.fashion45=oldReceiver}throw e}
  return {ok:true,message:b.action==='gift'?'Gift delivered.':'Appearance permanently unlocked.'};
 }
 return {ensure,frame,command,publicOffers:offers,publicLook:(user,c)=>cleanLook(lookup(user),c)};
}

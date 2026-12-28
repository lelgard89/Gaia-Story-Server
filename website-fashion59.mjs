// Server-authoritative adapter for the original Gaia Story Alpha v0.0.45 fashion service.
import {ITEMS} from './catalog.mjs';
const CURRENCY='alpha_test';
const slots=['outfit','hair','hairColor','expression','emote','nameplate','victory','hat','mask','shoes','weapon','back','aura'];
const liveItem=(x,id,offers)=>({
 id,name:x.label,rarity:x.rarity,level:x.lv,slot:x.cat===2?12+slots.indexOf(x.cosmeticSlot):x.slot,category:x.cat,
 cosmetic:x.cat===2,price:x.cat===2&&offers.has(id)?offers.get(id):null,
 set:x.theme&&x.cat===0?x.theme:'',collection:x.theme||'',featured:x.cat===2&&x.rotation>0&&offers.has(id)
});
export const fashionReference=()=>ITEMS.flatMap((x,id)=>x.reserved?[]:[{...liveItem(x,id,new Map()),w:x.w,group:x.group||'',kind:x.kind||'',source:x.source||'',cosmeticSlot:x.cosmeticSlot||'',atk:x.atk,armor:x.armor,hp:x.hp,mp:x.mp,rotation:x.rotation??null}]);
const account=d=>({ok:true,protocol:59,currency:CURRENCY,balance:d.balance,owned:d.owned,history:d.history.map(h=>({request_id:h.request_id||null,item_id:h.id,price:h.price,at:h.at,action:h.action})),rotationEnds:d.rotationEnds,characters:(d.characters||[]).slice(0,3).map(c=>({name:c.name,gear:(Array.isArray(c.gear)?c.gear:[]).slice(0,12),cosmetics:Object.values(c.equipped||{}).filter(id=>d.owned.includes(id))}))});
export function fashion59Bridge({fashion,health,accountFor,body,json,req,res,b}){
 const h=health();
 if(req.url==='/website-fashion59-catalog'){
  if(!fashion?.publicOffers){json(res,503,{ok:false});return true;}
  const offers=new Map(fashion.publicOffers());
  json(res,200,{ok:true,protocol:59,release:h.release,currency:CURRENCY,shopAvailable:!h.maintenance,items:ITEMS.flatMap((x,id)=>x.reserved?[]:[liveItem(x,id,offers)])});return true;
 }
 const pair=typeof b.link_id==='string'&&/^[a-f0-9]{64}$/.test(b.link_id)&&accountFor(b.link_id);
 if(!pair||!fashion?.publicOffers){json(res,404,{ok:false});return true;}
 if(req.url==='/website-fashion59-account'){
  const d=fashion.command(pair.user,{action:'view'});if(!d.ok){json(res,409,{ok:false});return true;}json(res,200,account(d));return true;
 }
 if(req.url==='/website-fashion59-purchase'){
  if(h.maintenance||typeof b.request_id!=='string'||! /^[a-f0-9]{32}$/.test(b.request_id)||!Number.isSafeInteger(b.item_id)||ITEMS[b.item_id]?.cat!==2||!Number.isSafeInteger(b.expected_price)||b.expected_price<0||b.expected_price>10000){json(res,409,{ok:false});return true;}
  const d=fashion.command(pair.user,{action:'buy',id:b.item_id,websitePurchase:true,expected_price:b.expected_price,request_id:b.request_id});
  if(!d.ok){json(res,409,{ok:false});return true;}
  const a=account(fashion.command(pair.user,{action:'view'}));json(res,200,{ok:true,request_id:b.request_id,item_id:b.item_id,price:b.expected_price,account:a});return true;
 }
 return false;
}

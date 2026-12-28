import assert from 'node:assert/strict';
import {recordCompanionKill,readCompanionKills,periods} from './companion-telemetry.mjs';
import {createWebsiteIntegration} from './website-integration.mjs';
import {ensureProgress} from './progression.mjs';
import {ensureExplore,killProgress} from './exploration.mjs';
let t=Date.parse('2026-12-28T12:00:00Z'),checks=0;
const own={name:'Hero',job:1,level:25,xp:200,origin:'v28',tutorial:{status:'graduated'},gold:12345},other={name:'Rival',job:1,level:30,xp:15,origin:'v28',tutorial:{status:'graduated'}};
for(const c of [own,other]){ensureProgress(c);ensureExplore(c);}
own.rpg.inventory[0]=2;own.exploration.discovered[0]=true;
recordCompanionKill(own,{name:'Dew Slime',zone:0},t);recordCompanionKill(own,{name:'Dew Slime',zone:0},t);
assert.equal(readCompanionKills(own,t).total,2);assert.equal(readCompanionKills(own,t).dayKills,2);assert.equal(readCompanionKills(own,t).byMonster[0].count,2);assert.equal(periods(t).week,'2026-12-28');
assert.equal(readCompanionKills(own,t+86400000).dayKills,0);assert.equal(readCompanionKills(own,t+86400000).weekKills,2);assert.equal(readCompanionKills(own,t+7*86400000).weekKills,0);assert.equal(readCompanionKills(own,t+7*86400000).seasonKills,0);
killProgress({c:other,explore:false},{name:'Dew Slime',zone:0});assert.equal(other.companionTelemetry.total,1);
const secret='ab'.repeat(32),id='11'.repeat(32),otherID='22'.repeat(32),db={accounts:{alice:{websiteLinkId:id,characters:[own],hash:'sensitive'},bob:{websiteLinkId:otherID,characters:[other]}}};
let saves=0;const h=createWebsiteIntegration({db,players:new Map(),save:()=>saves++,body:async req=>req.body,authenticate:()=>null,health:()=>({release:'0.0.44'}),env:{GAME_BRIDGE_TOKEN:secret},clock:()=>t});
async function call(url,b={},expected=200,token=secret){let code,d;assert.equal(await h({url,method:'POST',headers:{authorization:'Bearer '+token},body:b},{writeHead(s){code=s},end(v){d=JSON.parse(v)}}),true);assert.equal(code,expected,JSON.stringify(d));checks++;return d}
await call('/website-companion57',{link_id:id},401,'ff'.repeat(32));
await call('/website-companion57',{link_id:'ff'.repeat(32)},404);
const d=await call('/website-companion57',{link_id:id});assert.equal(d.characters.length,1);assert.equal(d.characters[0].name,'Hero');assert.deepEqual(d.characters[0].inventory.find(v=>v.id===0),{id:0,count:2});assert.deepEqual(d.characters[0].zones,[0]);assert.equal(d.characters[0].kills.total,2);assert.ok(!JSON.stringify(d).includes('sensitive'));assert.ok(!JSON.stringify(d).includes('Rival'));assert.ok(!JSON.stringify(d).includes(id));assert.ok(!('gold' in d.characters[0]));
const catalog=await call('/website-catalog57');assert.equal(catalog.items.length,84);assert.equal(catalog.quests.length,74);assert.ok(catalog.quests.every(q=>Number.isInteger(q.zone)));
assert.equal((await call('/website-season57')).rows.length,0);
await call('/website-season-privacy57',{link_id:id,character:'Rival',public:true},400);
await call('/website-season-privacy57',{link_id:id,character:'Hero',public:true},400);
await call('/website-privacy',{link_id:id,character:'Hero',public:true,equipment:false});
await call('/website-season-privacy57',{link_id:id,character:'Hero',public:true});
const season=await call('/website-season57');assert.deepEqual(season.rows,[{name:'Hero',job:1,level:25,kills:2}]);assert.ok(!JSON.stringify(season).includes('byMonster'));
await call('/website-privacy',{link_id:id,character:'Hero',public:false,equipment:false});assert.equal((await call('/website-season57')).rows.length,0);assert.equal(own.companionSeasonPublic,false);assert.equal(saves,3);
const persisted=JSON.parse(JSON.stringify(own));assert.deepEqual(readCompanionKills(persisted,t),readCompanionKills(own,t));
console.log('PASS '+checks+' companion realm requests, period rollover, authoritative kill hook, privacy, serialized persistence.');

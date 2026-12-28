import assert from 'node:assert/strict';
import {createWebsiteIntegration} from './website-integration.mjs';
import {websitePublic} from './website-bridge.mjs';
import {ensureProgress} from './progression.mjs';
const hero={name:'Hero',job:1,level:22,xp:1,origin:'v28',exploration:{quests:[]}},other={name:'OtherHero',job:1,level:22,xp:1,origin:'v28',exploration:{quests:[]}};
ensureProgress(hero);ensureProgress(other);
const link='ab'.repeat(32),secret='cd'.repeat(32),env={GAME_BRIDGE_TOKEN:secret,GAIA_PUBLIC_CHARACTERS:'Hero',GAIA_PUBLIC_EQUIPMENT:'Hero'},db={accounts:{one:{websiteLinkId:link,characters:[hero]},two:{websiteLinkId:'ef'.repeat(32),characters:[other]}}};let saves=0;
const h=createWebsiteIntegration({db,players:new Map(),save(){saves++},body:r=>Promise.resolve(r.body),authenticate:()=>null,health:()=>({release:'0.0.43'}),env});
async function request(body,status=200,token=secret){let code,data;assert.equal(await h({url:'/website-privacy',method:'POST',headers:{authorization:'Bearer '+token},body},{writeHead(s){code=s},end(v){data=JSON.parse(v)}}),true);assert.equal(code,status);return data}
function directory(){let code,data;websitePublic({method:'GET',headers:{authorization:'Bearer '+secret}},{writeHead(s){code=s},end(v){data=JSON.parse(v)}},db,env);assert.equal(code,200);return data.characters}
assert.equal(directory()[0].name,'Hero');assert.ok(Array.isArray(directory()[0].gear));assert.equal((await request({link_id:link})).characters[0].public,true);
await request({link_id:link,character:'OtherHero',public:true,equipment:false},400);await request({link_id:link,character:'Hero',public:false,equipment:true},400);await request({link_id:link},401,'ff'.repeat(32));
await request({link_id:link,character:'Hero',public:false,equipment:false});assert.equal(directory().length,0);
await request({link_id:link,character:'Hero',public:true,equipment:false});assert.equal(directory()[0].gear,undefined);
await request({link_id:link,character:'Hero',public:true,equipment:true});assert.equal(directory()[0].gear.length,12);assert.equal(saves,3);
db.accounts.one.disabled=true;await request({link_id:link},404);assert.equal(directory().length,0);assert.equal(other.websiteVisibility,undefined);
console.log('PASS realm owner-only privacy, legacy opt-ins, distinct gear consent, opt-out, disabled accounts, no mutation of other users.');

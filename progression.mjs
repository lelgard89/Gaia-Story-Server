import {SPECIALIZATIONS,PLAYER_TITLES,titleUnlocked,specPoints,signature,earnedTitle,SET_NAMES} from './mastery.mjs';
import {ITEMS} from './catalog.mjs';
import {nearTrainer,resetVertical,questAction,tutorialActive,freshAcademy} from './exploration.mjs';
import {ZONES,LINKS,TUTORIAL_ZONE,isStarterZone} from './world.mjs';
export {ZONES};
export const WORLD_VERSION=5;
export const SKILL_RULES_VERSION=3;
export const RANK_LEVEL_STEP=4;
export const WANDERER_UNLOCKS=[2,-1,4,-1,-1,-1];
export const CLASS_UNLOCKS=[20,20,22,25];
const ruleLevel=c=>freshAcademy(c)?Math.min(c.level,c.tutorial.stage||1):c.level;
export const CLASS_NAMES=['Wanderer','Warrior','Mage','Ranger','Rogue','Cleric'];
export const TITLES=[['Wayfarer','Starbound Vagabond'],['Iron Vanguard','Dawn Sentinel'],['Starweaver','Astral Sage'],['Wildwood Scout','Moonshot Warden'],['Nightblade','Eclipse Stalker'],['Dawnward','Celestial Keeper']];
export const TALENTS=[
 {name:'Trailblazer',desc:'Attack +2 per rank',stat:'atk',bonus:2,pre:-1,lv:4},
 {name:'Keen Edge',desc:'Attack +3 per rank',stat:'atk',bonus:3,pre:0,lv:8},
 {name:'Focused Mind',desc:'Maximum MP +8 per rank',stat:'mp',bonus:8,pre:1,lv:12},
 {name:'Dawn Strike',desc:'Attack +5 per rank',stat:'atk',bonus:5,pre:2,lv:20},
 {name:'Sturdy Steps',desc:'Maximum HP +10 per rank',stat:'hp',bonus:10,pre:-1,lv:4},
 {name:'Iron Resolve',desc:'Armor +2 per rank',stat:'armor',bonus:2,pre:4,lv:8},
 {name:'Vital Bloom',desc:'Maximum HP +16 per rank',stat:'hp',bonus:16,pre:5,lv:12},
 {name:'Guardian Spirit',desc:'Armor +4 per rank',stat:'armor',bonus:4,pre:6,lv:20}
];
// Two class-specific branches: root at Lv20 and a connected follow-up
// at Lv28. Uses the same existing talent-point budget.
const classNode=(name,stat,bonus,pre,lv,desc)=>({name,stat,bonus,pre,lv,desc});
export const CLASS_TALENTS=[
 [],
 [classNode('Steelheart','armor',3,-1,20,'Armor +3 per rank'),classNode('Unbroken','hp',18,0,28,'Maximum HP +18 per rank'),classNode('Battle Rhythm','atk',4,-1,20,'Attack +4 per rank'),classNode('Overpower','crit',.02,2,28,'Critical chance +2 pp per rank')],
 [classNode('Arcane Reservoir','mp',14,-1,20,'Maximum MP +14 per rank'),classNode('Star Channel','atk',5,0,28,'Attack +5 per rank'),classNode('Elemental Focus','crit',.025,-1,20,'Critical chance +2.5 pp per rank'),classNode('Mageguard','armor',3,2,28,'Armor +3 per rank')],
 [classNode('True Aim','crit',.025,-1,20,'Critical chance +2.5 pp per rank'),classNode('Farshot','atk',5,0,28,'Attack +5 per rank'),classNode('Trail Walker','mp',12,-1,20,'Maximum Focus +12 per rank'),classNode('Wild Guard','hp',18,2,28,'Maximum HP +18 per rank')],
 [classNode('Quick Hands','mp',12,-1,20,'Maximum Energy +12 per rank'),classNode('Shadow Edge','atk',5,0,28,'Attack +5 per rank'),classNode('Keen Blade','crit',.025,-1,20,'Critical chance +2.5 pp per rank'),classNode('Silent Guard','armor',3,2,28,'Armor +3 per rank')],
 [classNode('Radiant Vessel','mp',14,-1,20,'Maximum MP +14 per rank'),classNode('Holy Bulwark','armor',4,0,28,'Armor +4 per rank'),classNode('Life Thread','hp',18,-1,20,'Maximum HP +18 per rank'),classNode('Dawnlight','atk',4,2,28,'Attack +4 per rank')]
];
// Resource pacing applies only to milestone-path permanent classes. It
// deliberately preserves veteran legacy paths and every Wanderer.
export const RESOURCE_PROFILES=[
 {regen:7,basic:3,hurt:0}, {regen:5,basic:7,hurt:3}, {regen:9,basic:2,hurt:0},
 {regen:6,basic:6,hurt:0}, {regen:10,basic:3,hurt:0}, {regen:8,basic:3,hurt:0}
];
export const resourceProfile=c=>RESOURCE_PROFILES[c.rpg?.skillTrack===1?c.job:0]||RESOURCE_PROFILES[0];
export const talentPoints=c=>Math.max(0,(c.origin==="v28"?Math.max(0,1+Math.floor((c.level-10)/4)):Math.floor(c.level/4))-(c.rpg?.talents||[]).reduce((n,v)=>n+v,0)-(c.rpg?.classTalents||[]).reduce((n,v)=>n+v,0));
const talentReady=(c,id)=>!!TALENTS[id]&&c.level>=TALENTS[id].lv&&(TALENTS[id].pre<0||c.rpg.talents[TALENTS[id].pre]>=1);
export const advancementLevel=c=>(c.classPath==='v26'?[30,50]:[10,25])[c.rpg?.tier||0]??0;
const weapons=[[0,1,2],[1,5],[2],[3],[4],[2,5]],starter=[0,24,6,12,18,6];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const zoneOf=p=>Number.isInteger(p?.zone)&&ZONES[p.zone]?p.zone:0;
export const widthOf=p=>p?.expanded===false?2600:ZONES[zoneOf(p)].width;
export const displayTitle=c=>c.origin==="v28"&&c.rpg?.titleId===0&&(freshAcademy(c)||c.level<5)&&!c.customTitle?"":earnedTitle(c,classTitle(c));
export const classTitle=c=>c.rpg?.tier?TITLES[c.job][c.rpg.tier-1]:CLASS_NAMES[c.job];
export function usable(c,id,slot=ITEMS[id]?.slot){
 const d=ITEMS[id];return !!d&&d.cat===0&&(slot===d.slot||(slot===11&&d.slot===9))&&c.level>=d.lv&&(d.cls<0||c.job===d.cls)&&(d.w<0||weapons[c.job]?.includes(d.w));
}
export function ensureProgress(c){
 if(c.rpg){
  c.rpg.talents??=Array(TALENTS.length).fill(0);c.rpg.classTalents??=[0,0,0,0];c.rpg.spec??=-1;c.rpg.specRanks??=[0,0,0];c.rpg.reinforce??=Array(12).fill(0);c.rpg.titleId??=0;
  while(c.rpg.inventory.length<ITEMS.length)c.rpg.inventory.push(0);c.rpg.itemLocks??=[];c.rpg.favorites??=[];c.rpg.sockets??={};c.rpg.collection??=[];syncStarterSkills(c);return c.rpg;
 }
 const inventory=Array(ITEMS.length).fill(0),gear=Array(12).fill(-1);
 gear[3]=starter[c.job];gear[4]=45;
 if(c.origin==='v28'){inventory[80]=2;}
 else {inventory[30]=1;inventory[65]=1;inventory[75]=1;inventory[80]=5;inventory[82]=5;}
 c.rpg={inventory,gear,tier:0,ranks:c.job===0?[0,0,0,0,0,0]:[1,1,1,1,0,0],talents:Array(TALENTS.length).fill(0),classTalents:[0,0,0,0],spec:-1,specRanks:[0,0,0],reinforce:Array(12).fill(0),titleId:0};
 while(c.rpg.inventory.length<ITEMS.length)c.rpg.inventory.push(0);c.rpg.itemLocks??=[];c.rpg.favorites??=[];c.rpg.sockets??={};c.rpg.collection??=[];syncStarterSkills(c);return c.rpg;
}
// Idempotent migration: only the allowed Wanderer ranks survive. Their
// removed rank investment automatically returns to the existing point budget.
// Previously classed characters keep every acquired rank. New class choices
// use milestone unlocks for the third/fourth ability.
export function syncStarterSkills(c){
 const r=c.rpg;if(!r)return;
 if(!Array.isArray(r.ranks))r.ranks=[0,0,0,0,0,0];
 if(r.ranks.length>6)r.ranks.length=6;
 if(c.job===0){
  const lv=ruleLevel(c);
  for(let i=0;i<6;i++){
   const unlock=WANDERER_UNLOCKS[i];
   if(unlock<0){r.ranks[i]=0;continue;}
   if(lv>=unlock)r.ranks[i]=Math.max(1,r.ranks[i]||0);
   else r.ranks[i]=0;
  }
 }else if(r.skillTrack===1){
  for(let i=0;i<4;i++)if(c.level>=CLASS_UNLOCKS[i])r.ranks[i]=Math.max(1,r.ranks[i]||0);
 }
}
export function skillUnlockLevels(c){
 if(c.job===0)return [...WANDERER_UNLOCKS, -1];
 const base=c.rpg?.skillTrack===1?CLASS_UNLOCKS:[20,20,20,20];
 const tiers=c.classPath==='v26'?[30,50]:[10,25];
 return [...base,...tiers,30];
}
export function rankCap(c,id){
 if(!c.rpg||!Number.isInteger(id)||id<0||id>=6||!skillRank(c,id))return 0;
 const unlock=skillUnlockLevels(c)[id],level=c.job===0?ruleLevel(c):c.level;
 // Acquired ranks are grandfathered. Only new training is level-gated.
 return Math.max(c.rpg.ranks[id]||1,clamp(1+Math.floor((level-unlock)/RANK_LEVEL_STEP),1,5));
}
// Level needed for the next rank, including an unlearned first rank.
export function nextRankLevel(c,id){
 const unlock=skillUnlockLevels(c)[id];
 if(!Number.isInteger(unlock)||unlock<0)return -1;
 const rank=skillRank(c,id);
 if(id===6)return rank? -1:unlock;
 return rank>=5?-1:unlock+rank*RANK_LEVEL_STEP;
}
export function activeSets(c){
 const counts=Array(7).fill(0);if(!c.rpg)return [];
 for(const slot of [0,2,4,6,7,10]){const id=c.rpg.gear[slot];if(usable(c,id,slot))counts[ITEMS[id].rarity]++;}
 return counts.map((count,id)=>({id,name:SET_NAMES[id]??"Celestial Regalia",count})).filter(s=>s.id>=1&&s.count>=3);
}
export function derive(c){
 const stats={atk:0,armor:0,hp:0,mp:0,crit:0};if(!c.rpg)return stats;
 for(const [slot,id] of c.rpg.gear.entries())if(usable(c,id,slot)){const d=ITEMS[id];stats.atk+=d.atk;stats.armor+=d.armor;stats.hp+=d.hp;stats.mp+=d.mp;
 const rank=c.rpg.reinforce?.[slot]||0; if(slot===3)stats.atk+=rank*2;else {stats.armor+=rank;stats.hp+=rank*3;}
 }
 for(const [id,rank] of (c.rpg.talents||[]).entries()){const t=TALENTS[id];if(t)stats[t.stat]+=rank*t.bonus;}
 for(const [id,rank] of (c.rpg.classTalents||[]).entries()){const t=CLASS_TALENTS[c.job]?.[id];if(t)stats[t.stat]+=rank*t.bonus;}
 for(const set of activeSets(c)){stats.armor+=set.id*2;stats.hp+=set.id*12;if(set.count>=5){stats.atk+=set.id*3;stats.mp+=set.id*8;}}
 const named={};const socketed=new Set();
 for(const [slot,id] of c.rpg.gear.entries())if(usable(c,id,slot)){const d=ITEMS[id];if(d.set)named[d.set]=(named[d.set]||0)+1;const gem=ITEMS[c.rpg.sockets?.[id]];if(gem?.gem&&!socketed.has(id)){stats[gem.gemStat]+=gem.gemPower;socketed.add(id);}}
 for(const n of Object.values(named)){if(n>=3){stats.armor+=3;stats.hp+=15;}if(n>=5){stats.atk+=3;stats.mp+=12;}}
 if(signature(c))for(const [i,n] of SPECIALIZATIONS[c.rpg.spec].nodes.entries())if(n.stat!=='power')stats[n.stat]+=(c.rpg.specRanks[i]||0)*n.bonus;
 return stats;
}
export const points=c=>{syncStarterSkills(c);return Math.max(0,c.level-1-((c.rpg?.ranks||[]).reduce((n,v)=>n+Math.max(0,v-1),0)));};
export function skillRank(c,id){
 if(!Number.isInteger(id)||id<0||id>6)return 0;
 if(!c.rpg)return id<4?1:0; // original non-expanded protocol
 syncStarterSkills(c);
 if(id===6)return Number(c.job!==0&&!!signature(c));
 if(c.job===0)return WANDERER_UNLOCKS[id]>=0?c.rpg.ranks[id]||0:0;
 if(id>=4&&c.rpg.tier<id-3)return 0;
 return c.rpg.ranks[id]||0;
}
export function unlocked(c,id){return !!c.rpg&&skillRank(c,id)>0;}
export const visibleGear=c=>c.rpg?c.rpg.gear.map((id,slot)=>usable(c,id,slot)?id:-1):Array(12).fill(-1);
export function price(id){const d=ITEMS[id];return !d?0:d.cat===1?(d.goldPrice??[12,50,12,50][id-80]):25+d.lv*5+d.rarity*20;}
export const validCommand=cmd=>cmd===undefined||cmd===null||(typeof cmd==='object'&&!Array.isArray(cmd)&&['none','questAccept','questTurnIn','fast','rest','tutorialSkip','equip','unequip','use','train','talent','resetSkills','resetTalents','resetSpec','spec','specTrain','title','reinforce','cache','shortcut','advance','class','travel','buy','sell','favorite','lock','socket','cosBuy','cosEquip','cosClear'].includes(cmd.action)&&Number.isInteger(cmd.id)&&cmd.id>=0&&cmd.id<( ['equip','use','buy','sell','favorite','lock','socket','cosBuy','cosEquip','cosClear'].includes(cmd.action)?ITEMS.length:84));
export function addItem(c,id,amount=1){const d=ITEMS[id];if(!c.rpg||!Number.isInteger(id)||!d||d.cat===2||d.reserved||!Number.isInteger(amount)||amount<1)return false;const r=ensureProgress(c),bag=r.inventory,cap=d.cat===0?99:999;if((bag[id]||0)+amount>cap)return false;bag[id]=(bag[id]||0)+amount;if(id>=100&&!r.collection.includes(id))r.collection.push(id);return true;}
// Preserve economy probabilities and item IDs; modern graduated characters
// receive gear matched to the lower of their level and the monster tier.
export function rewardCandidates(c,e,rarity=-1,expanded=false){
 const cap=Math.min(200,c.level,Math.max(1,e.level+5));
 const choices=ITEMS.map((d,i)=>({d,i})).filter(({d,i})=>(expanded||i<84)&&d.cat===0&&d.lv<=cap&&usable(c,i)&&c.rpg.inventory[i]<99&&(rarity<0||d.rarity===rarity));
 if(!choices.length)return [];
 const highest=Math.max(...choices.map(({d})=>d.lv));
 return choices.map(({d,i})=>{
  const equipped=c.rpg.gear[d.slot],old=ITEMS[equipped],upgrade=!old||d.lv>old.lv||(d.slot===9&&c.rpg.gear[11]<0);
  const owned=c.rpg.inventory[i]>0||c.rpg.gear.includes(i);
  return {d,i,weight:(d.lv===highest?6:1)*(upgrade?3:1)*(owned?1:2)*(expanded&&d.region===e.zone?4:1)};
 });
}
export function weightedReward(choices,random){
 const total=choices.reduce((n,o)=>n+o.weight,0);if(!total)return null;
 let u=Math.max(0,Math.min(.999999999,random()))*total;
 for(const o of choices){u-=o.weight;if(u<0)return o;}
 return choices.at(-1);
}
export const modernLoot=c=>c.origin==='v28'&&!freshAcademy(c);
export function addReward(p,e,random){
 if(!p.c.rpg)return '';
 const c=p.c,roll=random();let id=-1;
 if(roll<.3){
  const levelCap=Math.min(200,Math.max(c.level,e.level));
  const eligible=ITEMS.map((d,i)=>({d,i})).filter(({d,i})=>(p.itemVersion===1||i<84)&&d.cat===0&&d.lv<=levelCap&&usable({...c,level:levelCap},i));
  if(modernLoot(c)){const pick=weightedReward(rewardCandidates(c,{...e,zone:zoneOf(p)},-1,p.itemVersion===1),random);if(pick)id=pick.i;}
  else if(eligible.length)id=eligible[Math.min(eligible.length-1,Math.floor(random()*eligible.length))].i;
 }else if(roll<.55){const pot=ITEMS.filter(d=>d.cat===1&&d.id>=100&&d.region===zoneOf(p));id=p.itemVersion===1&&pot.length&&random()<.5?pot[Math.floor(random()*pot.length)].id:random()<.5?80:82;}
 else if(p.itemVersion===1&&roll<.76){const choices=ITEMS.filter(d=>d.cat===(roll<.73?3:4)&&d.region===zoneOf(p));if(choices.length)id=choices[Math.floor(random()*choices.length)].id;}
 return id>=0&&addItem(c,id)?ITEMS[id].label:'';
}
export function rpgFrame(p){
 const c=p.c,r=c.rpg;if(!r)return null;syncStarterSkills(c);
 return {inventory:p.itemVersion===1?r.inventory:r.inventory.slice(0,84),gear:p.itemVersion===1?r.gear:r.gear.map(id=>id>=84?-1:id),...(p.itemVersion===1?{itemLocks:r.itemLocks,favorites:r.favorites,sockets:r.sockets,collection:r.collection}:{}),ranks:r.ranks,tier:r.tier,points:points(c),skillRulesVersion:SKILL_RULES_VERSION,skillUnlockLevels:skillUnlockLevels(c),skillCaps:Array.from({length:6},(_,i)=>rankCap(c,i)),skillNextLevels:Array.from({length:7},(_,i)=>nextRankLevel(c,i)),rankLevelStep:RANK_LEVEL_STEP,talents:r.talents,classTalents:r.classTalents??[0,0,0,0],resourceProfile:resourceProfile(c),talentPoints:talentPoints(c),talentStart:c.origin==="v28"?10:4,spec:r.spec??-1,specRanks:r.specRanks??[0,0,0],specPoints:specPoints(c),titleId:r.titleId??0,customTitle:c.customTitle||"",titles:PLAYER_TITLES.map((_,i)=>titleUnlocked(c,i)),reinforce:r.reinforce??Array(12).fill(0),sets:activeSets(c),classLevel:20,advanceLevel:advancementLevel(c),stats:p.stats||derive(c),title:classTitle(c),message:p.rpgMessage||'',messageSeq:p.rpgMessageSeq||0};
}
export function portalList(zone){
 const z=ZONES[zone],a=[];
 if(isStarterZone(zone))return [];
 if(zone===TUTORIAL_ZONE)return [{to:0,x:z.width-105,label:'Crystal Glade (graduate first)',min:1}];
 for(const [left,right] of LINKS){
  if(zone===right)a.push({to:left,x:105,label:ZONES[left].name,min:ZONES[left].min});
  if(zone===left)a.push({to:right,x:left===1&&right===6?3200:z.width-105,label:ZONES[right].name,min:ZONES[right].min});
 }
 return a;
}
export function applyRpg(p,cmd,now,{save,checkpoint,maxHP,maxMP}){
 if(!cmd||!p.expanded||!p.c.rpg)return false;
 const c=p.c,r=c.rpg,id=cmd.id,action=cmd.action,d=ITEMS[id];
 const tell=t=>{p.rpgMessage=t;p.rpgMessageSeq=(p.rpgMessageSeq||0)+1;};
 const reject=t=>{tell(t);return false;};
 if((id>=84||['favorite','lock','socket'].includes(action))&&p.itemVersion!==1)return reject('Update to Alpha 0.0.45.');
 if(p.dead)return reject('Respawn before using this menu.');
 if(now<(p.rpgActionAt||0))return false;p.rpgActionAt=now+160;
 const commit=t=>{p.stats=derive(c);p.hp=Math.min(p.hp,maxHP(p));p.mp=Math.min(p.mp,maxMP(p));tell(t);checkpoint(p);save();return true;};
 if(action==='favorite'||action==='lock'){
  if(!d||d.reserved||d.cat===2||!(r.inventory[id]>0||r.gear.includes(id)))return reject('Item not owned.');
  const list=action==='lock'?r.itemLocks:r.favorites,idx=list.indexOf(id);if(idx<0)list.push(id);else list.splice(idx,1);return commit(idx<0?'Marked '+d.label:'Mark removed.');
 }
 if(action==='socket'){
  if(!d||d.cat!==0||!r.gear.includes(id)||r.sockets[id]!==undefined)return reject('Equip an unsocketed item.');
  const gem=ITEMS.find(x=>x.gem&&r.inventory[x.id]>0&&!r.itemLocks.includes(x.id));
  if(!gem)return reject('Find an unlocked gem through gameplay first.');
  r.inventory[gem.id]--;r.sockets[id]=gem.id;return commit('Socketed '+gem.label+' into '+d.label);
 }
 if(action==='equip'){
  if(!d||!usable(c,id)||r.inventory[id]<1)return reject('Item unavailable, wrong class or level too low.');
  const slot=d.slot===9&&r.gear[9]>=0&&r.gear[11]<0?11:d.slot,old=r.gear[slot];
  if(old===id)return reject('Already equipped.');
  if(old>=0&&r.inventory[old]>=99)return reject('Inventory stack full.');
  r.inventory[id]--;if(old>=0)r.inventory[old]++;r.gear[slot]=id;if(!freshAcademy(c)||id===30)questAction(p,"equip");return commit('Equipped '+d.label);
 }
 if(action==='unequip'){
  if(id>=12||r.gear[id]<0)return reject('Empty equipment slot.');
  const old=r.gear[id];if(!addItem(c,old))return reject('Inventory stack full.');
  r.gear[id]=-1;return commit('Unequipped '+ITEMS[old].label);
 }
 if(action==='use'){
  if(!d||d.cat!==1||r.inventory[id]<1)return reject('Potion unavailable.');
  if(now<(p.potionAt||0))return reject('Potion cooling down.');
  if((!d.heal||p.hp>=maxHP(p))&&(!d.mana||p.mp>=maxMP(p)))return reject('Already full.');
  r.inventory[id]--;p.hp=Math.min(maxHP(p),p.hp+d.heal);p.mp=Math.min(maxMP(p),p.mp+d.mana);p.potionAt=now+2500;return commit('Used '+d.label);
 }
 if(action==='train'){
  if(id>=6||!unlocked(c,id))return reject('Learn this ability through level or class progression.');
  if(points(c)<=0)return reject('No available skill points.');
  if(r.ranks[id]>=rankCap(c,id))return reject(r.ranks[id]>=5?'Maximum skill rank reached.':'Next skill rank unlocks at level '+nextRankLevel(c,id)+'.');
  r.ranks[id]++;questAction(p,"train");return commit('Skill trained to rank '+r.ranks[id]);
 }
 if(action==='talent'){
  if(id>=TALENTS.length){
   const idx=id-TALENTS.length,t=CLASS_TALENTS[c.job]?.[idx];
   if(!t||c.job===0||tutorialActive(c)||c.level<t.lv||(t.pre>=0&&r.classTalents[t.pre]<1))return reject('Meet the class talent level and prerequisite.');
   if(r.classTalents[idx]>=3||talentPoints(c)<=0)return reject('No talent points or maximum rank.');
   r.classTalents[idx]++;return commit('Class talent learned: '+t.name+' rank '+r.classTalents[idx]);
  }
  if(!talentReady(c,id))return reject('Reach the required level and train the previous talent.');
  if(r.talents[id]>=3||talentPoints(c)<=0)return reject('No talent points or maximum rank.');
  r.talents[id]++;return commit('Talent learned: '+TALENTS[id].name+' rank '+r.talents[id]);
 }
 if(['resetSkills','resetTalents','resetSpec'].includes(action)){
  if(id!==0||tutorialActive(c)||!nearTrainer(p)||now-(p.lastCombatAt||0)<5000)return reject('Visit Kael out of combat after graduation to reset points.');
  if(action==='resetSkills'){
   // Refund only if every existing rank can be earned again at this level.
   // A grandfathered rank must never be permanently lost on reset.
   const levels=skillUnlockLevels(c);
   for(let i=0;i<6;i++)if(r.ranks[i]>1&&r.ranks[i]>clamp(1+Math.floor((ruleLevel(c)-levels[i])/RANK_LEVEL_STEP),1,5))return reject('Legacy ranks protected. Gain the required rank levels before resetting skills.');
   const refunded=r.ranks.reduce((n,v)=>n+Math.max(0,v-1),0);
   if(!refunded)return reject('No skill points invested.');
   r.ranks=r.ranks.map(v=>v>0?1:0);return commit('Returned '+refunded+' skill points.');
  }
  if(action==='resetTalents'){
   const refunded=r.talents.reduce((n,v)=>n+v,0)+r.classTalents.reduce((n,v)=>n+v,0);
   if(!refunded)return reject('No talent points invested.');
   r.talents.fill(0);r.classTalents.fill(0);return commit('Returned '+refunded+' talent points.');
  }
  if(!signature(c))return reject('Choose a specialization first.');
  const refunded=r.specRanks.reduce((n,v)=>n+v,0);
  if(!refunded)return reject('No specialization points invested.');
  r.specRanks.fill(0);return commit('Returned '+refunded+' specialization points. Your specialization stays selected.');
 }
 if(action==='spec'){
  if(c.job===0||c.level<30||tutorialActive(c)||!nearTrainer(p))return reject('Reach level 30 and visit Kael in Lumenbrook.');
  if(r.spec>=0||SPECIALIZATIONS[id]?.job!==c.job)return reject('Choose one specialization from your class.');
  r.spec=id;r.specRanks=[0,0,0];questAction(p,'specialize');return commit('Specialization chosen: '+SPECIALIZATIONS[id].name);
 }
 if(action==='specTrain'){
  if(!signature(c)||id>=3)return reject('Choose a specialization first.');
  const n=SPECIALIZATIONS[r.spec].nodes[id];if(r.specRanks[id]>=3||specPoints(c)<1||(n.pre>=0&&r.specRanks[n.pre]<1))return reject('Requires talent points and prerequisite.');
  r.specRanks[id]++;return commit('Specialization talent learned: '+n.name);
 }
 if(action==='title'){
  if(freshAcademy(c))return reject("Titles unlock at graduation.");
  if(!titleUnlocked(c,id))return reject('Complete the title requirement first.');
  if(c.customTitle)return reject('An owner-assigned title is active.');
  r.titleId=id;return commit('Title selected: '+PLAYER_TITLES[id].name);
 }
 if(action==='reinforce'){
  if(p.zone!==1||Math.abs(p.x-1150)>140||Math.abs(p.y-544)>35)return reject('Visit smith Runa in Lumenbrook.');
  if(id>=12||!usable(c,r.gear[id],id))return reject('Equip an eligible item first.');
  const rank=r.reinforce[id],gold=60*(rank+1),material=2*(rank+1);
  if(rank>=5||c.gold<gold||(c.loot?.[2]||0)<material)return reject('Need gold and Bark Chips, or already maximum rank.');
  c.gold-=gold;c.loot[2]-=material;r.reinforce[id]++;return commit('Equipment slot reinforced to +'+r.reinforce[id]);
 }
 if(action==='advance'){
  if(c.job===0)return reject('Choose a permanent class at level 20 before advancing.');
  if(p.explore&&!nearTrainer(p))return reject('Visit Kael, the class mentor in Lumenbrook.');
  if(r.tier>=2)return reject('Highest advancement reached.');
  if(c.level<advancementLevel(c))return reject('Reach level '+advancementLevel(c)+' first.');
  r.tier++;r.ranks[r.tier+3]=1;return commit('Advanced to '+classTitle(c)+'!');
 }
 if(action==='class'){
  if(p.explore&&!nearTrainer(p))return reject('Visit Kael, the class mentor in Lumenbrook.');
  if(c.job!==0||c.level<20||id<1||id>5||tutorialActive(c))return reject('Graduate and reach level 20 as a Wanderer to choose a class.');
  // Keep prior items, transfer incompatible equipped weapon to bag before replacing.
  const old=r.gear[3];if(old>=0&&!addItem(c,old))return reject('Weapon inventory full.');
  c.job=id;c.classPath='v26';r.tier=0;r.skillTrack=1;r.ranks=[1,1,0,0,0,0];syncStarterSkills(c);r.gear[3]=starter[id];p.skillAt.fill(0);p.combo=0;
  return commit('Class chosen: '+CLASS_NAMES[id]);
 }
 if(action==='travel'){
  if(tutorialActive(c))return reject('Finish the sanctuary lessons or ask Guide Mira to skip.');
  const portal=portalList(zoneOf(p)).find(q=>q.to===id);
  if(!portal||Math.abs(p.x-portal.x)>110||Math.abs(p.y-544)>65)return reject('Stand near the linked portal.');
  if(c.level<portal.min)return reject('Requires level '+portal.min);
  const old=zoneOf(p),arrival=portalList(id).find(q=>q.to===old);p.zone=id;p.x=arrival?(arrival.x<ZONES[id].width/2?arrival.x+135:arrival.x-135):240;resetVertical(p);p.move=0;p.dir=arrival&&arrival.x>ZONES[id].width/2?-1:1;p.motionRev++;p.attackUntil=0;p.attackSkill=-1;
  return commit('Entered '+ZONES[id].name);
 }
 if(action==='buy'||action==='sell'){
  const academyShop=freshAcademy(c)&&zoneOf(p)===13&&Math.abs(p.x-800)<=165;
  if((!academyShop&&(zoneOf(p)!==1||Math.abs(p.x-480)>165))||Math.abs(p.y-544)>65)return reject('Stand beside a merchant.');
  if(academyShop&&(!d||d.cat!==1||id!==80&&id!==82))return reject('Mallow trades basic tonics only.');
  if(!d||d.reserved||d.cat===2)return reject('Unknown merchant item.');
  const cost=price(id);
  if(action==='buy'){
   if(d.lv>c.level||!(d.cat===1||usable(c,id)))return reject('Not available for your class or level.');
   if(c.gold<cost)return reject('Not enough gold.');
   if(!addItem(c,id))return reject('Inventory stack full.');
   c.gold-=cost;return commit('Purchased '+d.label);
  }
  if(r.inventory[id]<1)return reject('Nothing to sell.');if(r.itemLocks?.includes(id)||r.sockets?.[id]!==undefined)return reject('Item is locked or socketed.');
  r.inventory[id]--;c.gold+=Math.floor(cost/3);return commit('Sold '+d.label);
 }
 return false;
}

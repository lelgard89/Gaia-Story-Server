import {ITEMS} from './catalog.mjs';
import {nearTrainer,resetVertical} from './exploration.mjs';
export const WORLD_VERSION=1;
export const ZONES=[
 {name:'Crystal Glade',width:2600,terrain:2,min:1,spawns:[760,1020,1280,1540,1800,2060,2320]},
 {name:'Lumenbrook Village',width:6400,terrain:1,min:1,spawns:[]},
 {name:'Springleaf Reach',width:8500,terrain:0,min:1,spawns:[750,1120,1500,1910,2340,2800,3300,3760,4210,4630,5150,5700,6240,6810,7390,7870]},
 {name:'Moonwillow Forest',width:7600,terrain:2,min:5,spawns:[760,1140,1550,1960,2440,2880,3380,3900,4440,4940,5470,6010,6540,7060]},
 {name:'The Hollow',width:6200,terrain:3,min:10,spawns:[740,1150,1540,1940,2400,2860,3300,3750,4250,4740,5200,5650]}
];
export const CLASS_NAMES=['Wanderer','Warrior','Mage','Ranger','Rogue','Cleric'];
export const TITLES=[['Wayfarer','Starbound Vagabond'],['Iron Vanguard','Dawn Sentinel'],['Starweaver','Astral Sage'],['Wildwood Scout','Moonshot Warden'],['Nightblade','Eclipse Stalker'],['Dawnward','Celestial Keeper']];
const weapons=[[0,1,2],[1,5],[2],[3],[4],[2,5]],starter=[0,24,6,12,18,6];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const zoneOf=p=>Number.isInteger(p?.zone)&&ZONES[p.zone]?p.zone:0;
export const widthOf=p=>ZONES[zoneOf(p)].width;
export const classTitle=c=>c.rpg?.tier?TITLES[c.job][c.rpg.tier-1]:CLASS_NAMES[c.job];
export function usable(c,id,slot=ITEMS[id]?.slot){
 const d=ITEMS[id];return !!d&&d.cat===0&&(slot===d.slot||(slot===11&&d.slot===9))&&c.level>=d.lv&&(d.cls<0||c.job===d.cls)&&(d.w<0||weapons[c.job]?.includes(d.w));
}
export function ensureProgress(c){
 if(c.rpg)return c.rpg;
 const inventory=Array(ITEMS.length).fill(0),gear=Array(12).fill(-1);
 gear[3]=starter[c.job];gear[4]=45;
 inventory[30]=1;inventory[65]=1;inventory[75]=1;inventory[80]=5;inventory[82]=5;
 return c.rpg={inventory,gear,tier:0,ranks:[1,1,1,1,0,0]};
}
export function derive(c){
 const stats={atk:0,armor:0,hp:0,mp:0};if(!c.rpg)return stats;
 for(const [slot,id] of c.rpg.gear.entries())if(usable(c,id,slot)){const d=ITEMS[id];stats.atk+=d.atk;stats.armor+=d.armor;stats.hp+=d.hp;stats.mp+=d.mp;}
 return stats;
}
export const points=c=>Math.max(0,c.level-1-((c.rpg?.ranks||[]).reduce((n,v)=>n+Math.max(0,v-1),0)));
export function unlocked(c,id){return !!c.rpg&&Number.isInteger(id)&&id>=0&&id<6&&(id<4||c.rpg.tier>=id-3);}
export function skillRank(c,id){return c.rpg?c.rpg.ranks[id]||0:id<4?1:0;}
export const visibleGear=c=>c.rpg?c.rpg.gear.map((id,slot)=>usable(c,id,slot)?id:-1):Array(12).fill(-1);
export function price(id){const d=ITEMS[id];return !d?0:d.cat===1?[12,50,12,50][id-80]:25+d.lv*5+d.rarity*20;}
export const validCommand=cmd=>cmd===undefined||cmd===null||(typeof cmd==='object'&&!Array.isArray(cmd)&&['none','questAccept','questTurnIn','fast','rest','equip','unequip','use','train','advance','class','travel','buy','sell'].includes(cmd.action)&&Number.isInteger(cmd.id)&&cmd.id>=0&&cmd.id<=83);
export function addItem(c,id,amount=1){if(!c.rpg||!ITEMS[id])return false;const bag=c.rpg.inventory,cap=ITEMS[id].cat===0?99:999; if(bag[id]+amount>cap)return false;bag[id]+=amount;return true;}
export function addReward(p,e,random){
 if(!p.c.rpg)return '';
 const c=p.c,roll=random();let id=-1;
 if(roll<.3){
  const levelCap=Math.min(25,Math.max(c.level,e.level));
  const eligible=ITEMS.map((d,i)=>({d,i})).filter(({d,i})=>d.cat===0&&d.lv<=levelCap&&usable({...c,level:levelCap},i));
  if(eligible.length)id=eligible[Math.min(eligible.length-1,Math.floor(random()*eligible.length))].i;
 }else if(roll<.55)id=random()<.5?80:82;
 return id>=0&&addItem(c,id)?ITEMS[id].label:'';
}
export function rpgFrame(p){
 const c=p.c,r=c.rpg;if(!r)return null;
 return {inventory:r.inventory,gear:r.gear,ranks:r.ranks,tier:r.tier,points:points(c),stats:p.stats||derive(c),title:classTitle(c),message:p.rpgMessage||'',messageSeq:p.rpgMessageSeq||0};
}
export function portalList(zone){
 const z=ZONES[zone],a=[];
 if(zone>0)a.push({to:zone-1,x:105,label:ZONES[zone-1].name,min:ZONES[zone-1].min});
 if(zone<ZONES.length-1)a.push({to:zone+1,x:z.width-105,label:ZONES[zone+1].name,min:ZONES[zone+1].min});
 return a;
}
export function applyRpg(p,cmd,now,{save,checkpoint,maxHP,maxMP}){
 if(!cmd||!p.expanded||!p.c.rpg)return false;
 const c=p.c,r=c.rpg,id=cmd.id,action=cmd.action,d=ITEMS[id];
 const tell=t=>{p.rpgMessage=t;p.rpgMessageSeq=(p.rpgMessageSeq||0)+1;};
 const reject=t=>{tell(t);return false;};
 if(p.dead)return reject('Respawn before using this menu.');
 if(now<(p.rpgActionAt||0))return false;p.rpgActionAt=now+160;
 const commit=t=>{p.stats=derive(c);p.hp=Math.min(p.hp,maxHP(p));p.mp=Math.min(p.mp,maxMP(p));tell(t);checkpoint(p);save();return true;};
 if(action==='equip'){
  if(!d||!usable(c,id)||r.inventory[id]<1)return reject('Item unavailable, wrong class or level too low.');
  const slot=d.slot===9&&r.gear[9]>=0&&r.gear[11]<0?11:d.slot,old=r.gear[slot];
  if(old===id)return reject('Already equipped.');
  if(old>=0&&r.inventory[old]>=99)return reject('Inventory stack full.');
  r.inventory[id]--;if(old>=0)r.inventory[old]++;r.gear[slot]=id;return commit('Equipped '+d.label);
 }
 if(action==='unequip'){
  if(id>=12||r.gear[id]<0)return reject('Empty equipment slot.');
  const old=r.gear[id];if(!addItem(c,old))return reject('Inventory stack full.');
  r.gear[id]=-1;return commit('Unequipped '+ITEMS[old].label);
 }
 if(action==='use'){
  if(!d||d.cat!==1||r.inventory[id]<1)return reject('Potion unavailable.');
  if(now<(p.potionAt||0))return reject('Potion cooling down.');
  if(d.heal&&p.hp>=maxHP(p)||d.mana&&p.mp>=maxMP(p))return reject('Already full.');
  r.inventory[id]--;p.hp=Math.min(maxHP(p),p.hp+d.heal);p.mp=Math.min(maxMP(p),p.mp+d.mana);p.potionAt=now+2500;return commit('Used '+d.label);
 }
 if(action==='train'){
  if(!unlocked(c,id))return reject('Advance your class to unlock this ability.');
  if(r.ranks[id]>=5||points(c)<=0)return reject('No available skill points or maximum rank.');
  r.ranks[id]++;return commit('Skill trained to rank '+r.ranks[id]);
 }
 if(action==='advance'){
  if(p.explore&&!nearTrainer(p))return reject('Visit Kael, the class mentor in Lumenbrook.');
  if(r.tier>=2)return reject('Highest advancement reached.');
  if(c.level<[10,25][r.tier])return reject('Reach level '+[10,25][r.tier]+' first.');
  r.tier++;r.ranks[r.tier+3]=1;return commit('Advanced to '+classTitle(c)+'!');
 }
 if(action==='class'){
  if(p.explore&&!nearTrainer(p))return reject('Visit Kael, the class mentor in Lumenbrook.');
  if(c.job!==0||c.level<5||r.tier!==0||id<1||id>5)return reject('Only unadvanced level 5+ Wanderers can choose a class.');
  // Keep prior items, transfer incompatible equipped weapon to bag before replacing.
  const old=r.gear[3];if(old>=0&&!addItem(c,old))return reject('Weapon inventory full.');
  c.job=id;r.ranks=[1,1,1,1,0,0];r.gear[3]=starter[id];p.skillAt.fill(0);p.combo=0;
  return commit('Class chosen: '+CLASS_NAMES[id]);
 }
 if(action==='travel'){
  const portal=portalList(zoneOf(p)).find(q=>q.to===id);
  if(!portal||Math.abs(p.x-portal.x)>110||Math.abs(p.y-544)>65)return reject('Stand near the linked portal.');
  if(c.level<portal.min)return reject('Requires level '+portal.min);
  const old=zoneOf(p);p.zone=id;p.x=id>old?240:ZONES[id].width-240;resetVertical(p);p.move=0;p.dir=id>old?1:-1;p.motionRev++;p.attackUntil=0;p.attackSkill=-1;
  return commit('Entered '+ZONES[id].name);
 }
 if(action==='buy'||action==='sell'){
  if(zoneOf(p)!==1||Math.abs(p.x-480)>165||Math.abs(p.y-544)>65)return reject('Visit the Lumenbrook merchant.');
  if(!d)return reject('Unknown merchant item.');
  const cost=price(id);
  if(action==='buy'){
   if(d.lv>c.level||!(d.cat===1||usable(c,id)))return reject('Not available for your class or level.');
   if(c.gold<cost)return reject('Not enough gold.');
   if(!addItem(c,id))return reject('Inventory stack full.');
   c.gold-=cost;return commit('Purchased '+d.label);
  }
  if(r.inventory[id]<1)return reject('Nothing to sell.');
  r.inventory[id]--;c.gold+=Math.floor(cost/3);return commit('Sold '+d.label);
 }
 return false;
}

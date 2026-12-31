/** Authoritative online combat. The client never supplies damage, loot, HP, mana or position. */
import {signature} from './mastery.mjs';
import {MAPS,BOSSES,initExplore,resetVertical,killProgress,applyExplore,respawnPoint,questAction,freshAcademy} from './exploration.mjs';
import {ITEMS} from './catalog.mjs';
import {ZONES,zoneOf,derive,ensureProgress,skillRank,unlocked,addReward,addItem,usable,applyRpg,validCommand,syncStarterSkills,resourceProfile,rewardCandidates,weightedReward,modernLoot} from './progression.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const skill=(name,cost,cd,power,range,kind,desc,extra={})=>({name,cost,cd,power,range,kind,desc,...extra});
// Keep the original class order and ability names used by the client.
export const SKILLS=[
 [skill('Crescent Strike',8,1650,30,145,'damage','Wide forward strike',{targets:2}),skill('Arc Bolt',6,1150,26,300,'damage','Long-range arcane bolt'),skill('Mend',12,5000,30,0,'heal','Restore your health'),skill('Spirit Ward',10,6000,0,0,'ward','Reduce damage for 2 seconds',{duration:2000})],
 [skill('Power Slash',20,1250,38,145,'damage','Heavy forward strike'),skill('Whirlwind',35,2500,30,145,'damage','Strike nearby foes on both sides',{area:true,targets:4}),skill('Shield Bash',25,3000,25,125,'damage','Strike and protect yourself',{ward:2200}),skill('Battle Cry',10,4000,0,0,'buff','Increase damage for 8 seconds',{duration:8000})],
 [skill('Ember Bolt',8,1150,33,320,'damage','Piercing fire bolt',{targets:2}),skill('Frost Nova',12,2650,28,155,'damage','Area damage and slow',{area:true,targets:4,slow:3000}),skill('Arc Burst',14,2100,43,355,'damage','Powerful piercing arc',{targets:3}),skill('Mana Surge',0,7000,28,0,'mana','Restore mana and gain a brief ward',{ward:1800})],
 [skill('Piercing Shot',20,1250,34,410,'damage','Pierce up to three enemies',{targets:3}),skill('Arrow Volley',30,2500,36,340,'damage','Strike up to three foes',{targets:3}),skill('Quickshot',12,800,24,340,'damage','Fast ranged strike'),skill('Eagle Eye',20,4000,0,0,'buff','Increase damage for 8 seconds',{duration:8000})],
 [skill('Twin Strike',20,1100,32,125,'damage','Two strikes and a combo point',{hits:2,combo:1}),skill('Shadow Step',25,2500,27,175,'damage','Evasive extended strike',{ward:1300}),skill('Venom Blade',22,2800,23,120,'damage','Strike and poison for 3 seconds',{poison:6}),skill('Eviscerate',30,1580,25,125,'damage','Consume combo points for bonus damage',{finisher:true})],
 [skill('Radiant Bolt',7,1150,27,300,'damage','Piercing holy bolt',{targets:2}),skill('Mend',12,4000,38,160,'heal','Heal yourself and nearby allies',{allies:true}),skill('Holy Shield',10,5000,0,0,'ward','Reduce damage for 2.5 seconds',{duration:2500}),skill('Divine Light',16,6000,28,155,'hybrid','Heal allies and strike nearby foes',{area:true,targets:4,allies:true})]
];
const ADVANCED=[
 [skill('Starfall Sweep',20,3200,52,165,'damage','Strike surrounding foes',{area:true,targets:4}),skill('Wayfarer Light',28,6500,58,180,'hybrid','Restore allies and strike foes',{area:true,allies:true,targets:4})],
 [skill('Vanguard Charge',32,3600,58,185,'damage','Broad strike with protection',{area:true,targets:4,ward:1800}),skill('Dawn Breaker',42,6500,90,200,'damage','Powerful area strike',{area:true,targets:5})],
 [skill('Starweave',18,3800,57,430,'damage','Piercing starlight',{targets:4,slow:2200}),skill('Astral Storm',28,6500,86,240,'damage','Arcane storm around caster',{area:true,targets:5})],
 [skill('Wildwood Rain',26,3600,52,475,'damage','Rain arrows across nearby foes',{targets:4}),skill('Moonshot',38,6200,95,490,'damage','Piercing lunar arrow',{targets:4})],
 [skill('Nightfall',22,3500,54,180,'damage','Sweep nearby foes and poison',{area:true,targets:4,poison:9,combo:1}),skill('Eclipse Blade',36,6200,78,185,'damage','Consume combo for a finishing blow',{finisher:true,targets:2})],
 [skill('Dawn Chorus',20,3800,48,210,'hybrid','Heal allies and damage foes',{allies:true,area:true,targets:4}),skill('Celestial Halo',32,6500,78,230,'hybrid','Powerful radiant area heal and attack',{allies:true,area:true,targets:5,ward:2300})]
];
for(let i=0;i<SKILLS.length;i++)SKILLS[i].push(...ADVANCED[i]);
// Shared authoritative rank profile. Rank 1 is unchanged; higher ranks
// improve power, secondary damage and timed utility without changing cost/CD.
export function rankedSkill(def,rank,signatureRank=0){
 const n=Math.max(0,Math.min(5,rank)-1),s={...def,power:Math.round(def.power*(1+n*.12+signatureRank*.15))};
 for(const key of ['duration','ward','slow'])if(def[key])s[key]=Math.round(def[key]*(1+n*.08));
 if(def.poison)s.poison=Math.round(def.poison*(1+n*.12));
 return s;
}
export const MATERIALS=['Moss Pearl','Petal Dust','Bark Chip','Amber Wing','Mist Fur','Night Shard','Crystal Seed'];
const SPECIES=[
 ['Mossling',1,50,5,64,165,0],['Sporecap',3,55,6,62,175,1],['Dewflutter',2,50,5,82,180,3],
 ['Petal Pup',4,60,7,82,185,1],['Thornhare',5,70,8,94,190,4],['Barkling',6,82,9,64,205,2],['Moon Moth',7,75,9,84,205,6]
];
// Regional variants use original Gaia sprites; names, behavior and tint differ.
export const REGIONAL_SPECIES=[
 ['Dawnpetal Sprout','Dawnpetal Flutter','Dawnpetal Cub'],
 ['Fern Hopper','Canopy Prowler','Briar Wisp'],
 ['Buttoncap','Glowspore','Morel Guardian'],
 ['Opal Skitter','Quartzwing','Prism Golem'],
 ['Relic Hound','Dustwing','Stone Sentinel'],
 ['Gloomcap','Night Prowler','Umbral Moth']
];
const BASIC_RANGE=[120,125,280,365,115,270];
// Bonus for modern Wanderers fighting level-appropriate enemies after
// graduation. Preserve all existing XP thresholds, old and low-level rewards.
export function experienceMultiplier(p,e){
 const c=p.c,prior=p.explore&&c.job===0&&c.level<20?1.25:1;
 if(!p.explore||c.origin!=='v28'||c.job!==0||c.level<5||c.level>=20||freshAcademy(c))return prior;
 return e.level>=c.level-5&&e.level<=c.level+5?(c.level<15?1.50:1.40):prior;
}
export function createCombat({players,save,checkpoint,GROUND=544,WIDTH=2600,random=Math.random,expanded=false,exploration=false}){
 const key=p=>p.user+':'+p.slot;
 const enemies=[];
 for(const [zone,map] of (expanded?ZONES:ZONES.slice(0,1)).entries()){
  for(const [i,x] of map.spawns.entries()){
   if(zone>=11)continue;
   const regional=zone>=5,variant=i%3,species=regional?[[0,2,3],[4,5,2],[1,3,5],[0,2,5],[4,6,5],[1,4,6]][zone-5][variant]:i%SPECIES.length,d=SPECIES[species],boost=[0,0,1,6,12][zone]??0;
   const lvl=regional?map.min+variant:d[1]+boost,hp=zone===5?30+variant*7:regional?45+lvl*9:d[2]+boost*8;
   enemies.push({id:enemies.length+1,zone,species,name:regional?REGIONAL_SPECIES[zone-5][variant]:d[0],level:lvl,maxhp:hp,hp,damage:zone===5?3+variant:regional?4+lvl:d[3]+boost,speed:d[4],aggro:zone===5?110:d[5],material:regional?[[0,1,3],[0,2,4],[1,2,3],[3,5,6],[2,5,6],[4,5,6]][zone-5][variant]:d[6],regional,pattern:regional&&zone!==5?['lunger','caster','bulwark'][variant]:'melee',variant:regional?zone*3+variant:0,exploreOnly:regional||(zone===0&&x>=2600),x,home:x,y:GROUND,dir:1,state:'idle',target:null,windupUntil:0,strikeUntil:0,attackAt:0,hitUntil:0,slowUntil:0,respawn:0,ledger:new Map(),poison:[]});
  }
 }
 if(exploration){
  for(const [zone,map] of MAPS.entries()){
   if(zone===1||zone===5||zone>=11)continue;
   for(const route of map.routes.filter(r=>!r.wing)){
    const i=route.feet[(zone+route.feet[0])%route.feet.length],f=map.platforms[i],x=(f[0]+f[1])/2,level=[2,0,3,9,15][zone]??ZONES[zone].min+3,hp=zone===0?55:60+level*7;
    enemies.push({id:enemies.length+1,zone,species:2,name:['Canopy Dewflutter','Village Watcher','Reach Amberwing','Moonwillow Wisp','Prism Cavewing','','Fern Guardian','Spore Lookout','Quartz Guardian','Relic Keeper','Gloom Watcher'][zone],level,maxhp:hp,hp,damage:zone===0?5:6+level,speed:76,aggro:155,material:3,x,home:x,y:f[2],left:f[0]+12,right:f[1]-12,exploreOnly:true,elite:zone!==0,dir:1,state:'idle',target:null,windupUntil:0,strikeUntil:0,attackAt:0,hitUntil:0,slowUntil:0,respawn:0,ledger:new Map(),poison:[]});
   }
  }
  for(const b of BOSSES)enemies.push({id:enemies.length+1,...b,home:b.x, y:GROUND,maxhp:b.hp,speed:95,aggro:235,material:6,boss:true,exploreOnly:true,elite:true,dir:1,state:'idle',target:null,windupUntil:0,strikeUntil:0,attackAt:0,hitUntil:0,slowUntil:0,respawn:0,ledger:new Map(),poison:[]});
  const rareNames=['Dewthorn Monarch','','Windscar Stag','Silvermoon Prowler','Echo Prism Keeper','','Ancient Fern Sentinel','Crowncap Elder','Opal Colossus','Sunstone Watcher','Nightsong Ravager'];
  for(const zone of [0,2,3,4,6,7,8,9,10]){
   const m=ZONES[zone],level=m.min+4,x=MAPS[zone].originalWidth-510,pattern=['lunger','caster','bulwark'][zone%3],hp=110+level*13;
   enemies.push({id:enemies.length+1,zone,species:(zone+2)%7,name:rareNames[zone],level,hp,maxhp:hp,damage:8+level,home:x,x,y:GROUND,speed:pattern==='lunger'?112:70,aggro:240,material:6,rare:true,elite:true,pattern,exploreOnly:true,dir:1,state:'idle',target:null,windupUntil:0,strikeUntil:0,attackAt:0,hitUntil:0,slowUntil:0,respawn:0,ledger:new Map(),poison:[]});
  }
 }
 // Append new academy enemies after all original enemy IDs.
 if(expanded&&exploration){
  const names={12:['Training Sprout','Practice Flutter','Lantern Dummy'],14:['Petal Sprout','Pearl Hopper','Meadow Fawn'],15:['Cave Sprout','Lantern Wisp','Crystal Pup']};
  for(const zone of [12,14,15]){
   const map=ZONES[zone];
   for(const [i,x] of map.spawns.entries()){
    const variant=i%3,hp=zone===12?24+variant*4:zone===14?39+variant*5:52+variant*5;
    enemies.push({id:enemies.length+1,zone,species:[0,2,3][variant],name:names[zone][variant],level:map.min,maxhp:hp,hp,damage:zone===12?2:zone===14?4:5,speed:zone===12?42:60,aggro:zone===12?95:125,material:0,regional:true,variant:zone*3+variant,pattern:'melee',exploreOnly:true,home:x,x,y:GROUND,dir:1,state:'idle',target:null,windupUntil:0,strikeUntil:0,attackAt:0,hitUntil:0,slowUntil:0,respawn:0,ledger:new Map(),poison:[]});
   }
  }
  enemies.push({id:enemies.length+1,zone:15,species:6,name:'Hollow Lantern',level:5,hp:150,maxhp:150,damage:9,home:3050,x:3050,y:GROUND,speed:60,aggro:170,material:0,boss:true,elite:true,pattern:'bulwark',exploreOnly:true,dir:1,state:'idle',target:null,windupUntil:0,strikeUntil:0,attackAt:0,hitUntil:0,slowUntil:0,respawn:0,ledger:new Map(),poison:[]});
 }
 // Practice targets have stable appended IDs; never enter the reward loop.
 if(expanded&&exploration)for(const [zone,x] of [[12,1020],[1,2280]])enemies.push({
  id:enemies.length+1,zone,x,home:x,y:GROUND,name:'Practice Target',species:0,level:0,dummy:true,exploreOnly:true,pattern:'practice',hp:100,maxhp:100,damage:0,speed:0,aggro:0,dir:1,state:'practice',hitUntil:0,slowUntil:0,ledger:new Map(),poison:[]
 });
 // v40: new encounters in the expanded public wings. Peaceful maps and
 // all five academy routes retain their original low-pressure encounter counts.
 if(expanded&&exploration)for(const [zone,map] of MAPS.entries()){
  if(zone===1||zone===5||zone>=11)continue;
  const level=Math.max(2,ZONES[zone].min+1),hp=52+level*8;
  const speciesNames=['Blossom','Village','Sunmeadow','Moonlit','Prism','Sanctuary','Canopy','Crowncap','Sapphire','Sunstone','Nightsong'];
  const spawn=(x,y,left,right,high)=>enemies.push({id:enemies.length+1,zone,species:high?2:0,name:speciesNames[zone]+(high?' Skywatch':' Trailkin'),level,maxhp:hp,hp,damage:4+level,speed:58,aggro:144,material:zone%7,x,home:x,y,left,right,exploreOnly:true,elite:false,dir:1,state:'idle',target:null,windupUntil:0,strikeUntil:0,attackAt:0,hitUntil:0,slowUntil:0,respawn:0,ledger:new Map(),poison:[]});
  for(let x=map.originalWidth+440;x<map.width-400;x+=560)spawn(x,GROUND,Math.max(map.originalWidth+100,x-220),Math.min(map.width-230,x+220),false);
  for(let i=map.originalPlatformCount+1;i<map.platforms.length;i+=2){
   const f=map.platforms[i];spawn(Math.round((f[0]+f[1])/2),f[2],f[0]+20,f[1]-20,true);
  }
 }
 let eventSeq=0,dropSeq=0;const events=[],drops=[];
 const maxHP=p=>(p.c.origin==="v28"&&p.c.level===1?97:100)+Math.min(199,Math.max(0,p.c.level-1))*3+(p.stats?.hp||0);
 const maxMP=p=>(p.c.origin==="v28"?Math.min(100,30+(p.c.level-1)*5):100)+Math.min(199,Math.max(0,p.c.level-1))*2+(p.stats?.mp||0);
 function bag(p){
  if(!Array.isArray(p.c.loot))p.c.loot=MATERIALS.map(()=>0);
  for(let i=0;i<MATERIALS.length;i++)if(!Number.isSafeInteger(p.c.loot[i])||p.c.loot[i]<0)p.c.loot[i]=0;
  return p.c.loot;
 }
 function event(kind,x,y,amount=0,extra={}){
  const e={id:++eventSeq,zone:currentZone,kind,x:Math.round(x),y:Math.round(y),amount,at:currentNow,...extra};
  events.push(e);if(events.length>120)events.shift();return e;
 }
 let currentNow=Date.now(),currentZone=0;
 function notice(p,text,now){
  if(now<(p.noticeAt||0))return;
  p.noticeAt=now+500;event('notice',p.x,p.y,0,{text,owner:key(p)});
 }
 function init(p){
  p.zone=zoneOf(p);if(p.expanded)ensureProgress(p.c);p.stats=derive(p.c);initExplore(p);
  Object.assign(p,{hp:maxHP(p),mp:maxMP(p),skillAt:[0,0,0,0,0,0,0],actionAt:0,attackSkill:-1,lastCombatAt:0,wardUntil:0,buffUntil:0,combo:0,dead:false,respawnAt:0,autoRespawnAt:0,noticeAt:0,pickupAt:0,practiceBasic:0,practiceSkill:0});
  bag(p);return p;
 }
 const alive=p=>p&&!p.dead&&p.hp>0;
 function respawn(p,now){
  const point=respawnPoint(p);p.zone=point.zone;p.x=point.x;resetVertical(p);currentZone=zoneOf(p);p.dir=1;p.move=0;p.hp=maxHP(p);p.mp=maxMP(p);p.dead=false;
  p.respawnAt=0;p.autoRespawnAt=0;p.wardUntil=now+2500;p.buffUntil=0;p.combo=0;p.motionRev++;
  p.attackUntil=0;p.attackAt=now+250;p.actionAt=now+250;p.attackSkill=-1;
  checkpoint(p);save();event('respawn',p.x,p.y,0,{actor:p.user});
 }
 function damagePlayer(p,amount,now,e){
  if(!alive(p))return;
  const dealt=Math.min(p.hp,Math.max(1,Math.round(Math.max(1,amount-(p.stats?.armor||0)*.45)*(p.wardUntil>now?.35:1))));
  p.hp-=dealt;p.lastCombatAt=now;p.mp=Math.min(maxMP(p),p.mp+resourceProfile(p.c).hurt);event('hurt',p.x,p.y,Math.round(dealt),{actor:p.user,enemy:e.id});
  if(p.hp<=0){
   p.hp=0;p.dead=true;p.respawnAt=now+3000;p.autoRespawnAt=now+8000;p.move=0;resetVertical(p);
   p.motionRev++;p.attackUntil=0;p.combo=0;p.buffUntil=0;p.wardUntil=0;
   checkpoint(p);save();event('death',p.x,p.y,0,{actor:p.user,owner:key(p),text:'Defeated'});
  }
 }
 function addDrop(p,e,now){
  // Drops are private to a specific account AND character slot. They expire, never become public.
  const own=drops.filter(d=>d.owner===key(p));
  if(drops.length>=175||own.length>=8){
   const inventory=bag(p);
   if(inventory[e.material]<9999){inventory[e.material]++;questAction(p,"pickup");event('pickup',p.x,p.y,1,{owner:key(p),text:MATERIALS[e.material],material:e.material});}
   else notice(p,'Material stack full',now);
   return;
  }
  drops.push({id:++dropSeq,zone:zoneOf(p),owner:key(p),x:e.x,y:e.y,material:e.material,amount:1,expires:now+45000});
 }
 function reward(e,now){
  const eligible=[...e.ledger.values()].map(d=>({d,p:players.get(d.user)})).filter(({d,p})=>p&&zoneOf(p)===e.zone&&p.slot===d.slot&&d.at>=now-30000&&Math.abs(p.x-e.x)<=600&&(!e.exploreOnly||p.explore));
  const total=eligible.reduce((s,q)=>s+q.d.damage,0);
  for(const {d,p} of eligible){
   if(freshAcademy(p.c)){
    // Stage completion, not farming, awards the next level.
    p.c.gold+=1;event('gold',p.x,p.y,1,{owner:key(p)});killProgress(p,e);addDrop(p,e,now);checkpoint(p);continue;
   }
   const xp=Math.max(1,Math.floor((25+(e.level-1)*4)*(e.boss?5:e.rare?3:e.elite?2:1)*experienceMultiplier(p,e)*d.damage/Math.max(1,total)));
   const gold=Math.max(1,Math.floor((5+Math.floor((e.level-1)/2))*(e.boss?6:e.rare?4:e.elite?2:1)*d.damage/Math.max(1,total)));
   p.c.xp+=xp;p.c.gold+=gold;
   event('xp',p.x,p.y,xp,{owner:key(p)});event('gold',p.x,p.y,gold,{owner:key(p)});
   const old=p.c.level;
   while(p.c.level<200&&p.c.xp>=p.c.level*100){p.c.xp-=p.c.level*100;p.c.level++;}
   if(p.c.level>old){
    syncStarterSkills(p.c);
    if(alive(p)){p.hp=maxHP(p);p.mp=maxMP(p);}
    event('level',p.x,p.y,p.c.level,{actor:p.user,owner:key(p),text:'Level up!'});
   }
   killProgress(p,e);addDrop(p,e,now);
   let item=addReward(p,e,random);
   if((e.boss||e.rare)&&p.c.rpg){
    const rare=ITEMS.map((d,i)=>({d,i})).filter(({d,i})=>(p.itemVersion===1||i<84)&&d.cat===0&&(e.boss?d.rarity===2:d.rarity>=1&&d.rarity<=Math.max(1,Math.floor(p.c.level/20)))&&usable({...p.c,level:e.boss?Math.max(25,p.c.level):p.c.level},i));
    const pool=modernLoot(p.c)?rewardCandidates(p.c,{...e,zone:zoneOf(p)},-1,p.itemVersion===1):null;
    const local=pool?.filter(({d})=>d.id>=100&&d.region===zoneOf(p)&&d.rarity>=1);const quality=local?.length?local:pool?.filter(({d})=>d.rarity>=1);
    const prize=pool?weightedReward(quality.length?quality:pool,random):rare[Math.min(rare.length-1,Math.floor(random()*rare.length))];
    if(prize&&addItem(p.c,prize.i)){event('pickup',p.x,p.y,1,{owner:key(p),text:prize.d.label});}
   }
   if(item)event('pickup',p.x,p.y,1,{owner:key(p),text:item});checkpoint(p);
  }
  if(eligible.length)save();
  e.ledger.clear();e.poison=[];e.state='dead';e.target=null;e.windupUntil=0;e.respawn=now+(e.zone===15&&e.boss?12000:e.boss?90000:e.rare?60000:e.elite?15000:6000);
 }
 function hit(p,e,base,now,critical=true){
  if(!alive(p)||e.hp<=0)return 0;
  const crit=critical&&random()<Math.min(.6,.12+(p.stats?.crit||0)),scale=1+Math.min(199,Math.max(0,p.c.level-1))*.045;
  const raw=Math.max(1,Math.round((base+(p.stats?.atk||0)*.55)*scale*(p.buffUntil>now?1.25:1)*(crit?1.5:1)));
  if(e.dummy){e.hitUntil=now+180;p.lastCombatAt=now;event(crit?'crit':'hit',e.x,e.y-38,raw,{actor:p.user,enemy:e.id,practice:true});return raw;}
  const amount=Math.min(e.hp,raw);
  e.hp-=amount;e.hitUntil=now+180;if(e.windupUntil===0&&e.target!==key(p)&&(!e.boss||!e.target)){e.windupUntil=0;e.target=key(p);}p.lastCombatAt=now;
  const k=key(p),old=e.ledger.get(k);
  e.ledger.set(k,{user:p.user,slot:p.slot,damage:(old?.damage||0)+amount,at:now});
  event(crit?'crit':'hit',e.x,e.y-38,amount,{actor:p.user,enemy:e.id});
  if(e.hp<=0)reward(e,now);return amount;
 }
 function targets(p,s){
  return enemies.filter(e=>e.zone===zoneOf(p)&&(!e.exploreOnly||p.explore)&&Math.abs(e.y-p.y)<=96&&e.hp>0&&e.state!=='return'&&Math.abs(e.x-p.x)<=s.range&&(s.area||(e.x-p.x)*p.dir>=-24))
   .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x)).slice(0,s.targets||1);
 }
 function heal(p,s,now){
  const recipients=s.allies?[...players.values()].filter(q=>zoneOf(q)===zoneOf(p)&&alive(q)&&Math.abs(q.x-p.x)<=s.range&&Math.abs(q.y-p.y)<=100):[p];
  for(const q of recipients){
   const amount=Math.min(maxHP(q)-q.hp,s.power);if(amount<=0)continue;
   q.hp+=amount;event('heal',q.x,q.y,Math.round(amount),{actor:p.user,target:q.user});
  }
 }
 function cast(p,id,now){
  if(p.motionVersion===3&&p.climb>=0){notice(p,"Dismount the ladder or rope to attack",now);return;}
  const def=id===6?signature(p.c):SKILLS[p.c.job]?.[id],rank=skillRank(p.c,id);if(!def||!rank||(p.c.rpg&&!unlocked(p.c,id))){notice(p,'Ability is locked',now);return;}
  const s=rankedSkill(def,rank,id===6?(p.c.rpg?.specRanks[2]||0):0);
  if(now<p.actionAt||now<p.skillAt[id]){notice(p,'Ability is cooling down',now);return;}
  if(p.mp<s.cost){notice(p,'Not enough resource',now);return;}
  if(s.finisher&&p.combo<1){notice(p,'Build a combo point first',now);return;}
  const victims=s.kind==='damage'||s.kind==='hybrid'?targets(p,s):[];
  const onlyPractice=victims.length>0&&victims.every(e=>e.dummy);
  if(!onlyPractice&&!freshAcademy(p.c)&&questAction(p,"cast")){checkpoint(p);save();}
  p.mp-=s.cost;p.skillAt[id]=now+s.cd;p.actionAt=now+300;p.attackUntil=now+320;p.attackSkill=id;p.lastCombatAt=now;
  event('skill',p.x,p.y,0,{actor:p.user,skill:id,text:s.name,dir:p.dir,range:s.range,job:p.c.job,style:s.kind});
  if(s.ward)p.wardUntil=Math.max(p.wardUntil,now+s.ward);
  if(s.kind==='ward')p.wardUntil=Math.max(p.wardUntil,now+s.duration);
  if(s.kind==='buff')p.buffUntil=Math.max(p.buffUntil,now+s.duration);
  if(s.kind==='mana'){const gain=Math.min(maxMP(p)-p.mp,s.power);p.mp+=gain;if(gain>0)event('mana',p.x,p.y,Math.round(gain),{owner:key(p)});}
  if(s.kind==='heal'||s.kind==='hybrid')heal(p,s,now);
  if(s.kind==='damage'||s.kind==='hybrid'){
   const extra=s.finisher?p.combo*12:0;
   if(victims.some(e=>e.dummy))p.practiceSkill=Math.min(9999,p.practiceSkill+1);
   if(freshAcademy(p.c)&&id===0&&victims.some(e=>!e.dummy)&&questAction(p,'cast')){checkpoint(p);save();}if(s.finisher)p.combo=0;
   if(!victims.length&&s.kind!=='hybrid')notice(p,'No target in range',now);
   for(const e of victims){
    let total=0;
    for(let i=0;i<(s.hits||1)&&e.hp>0;i++)total+=hit(p,e,(s.power+extra)/(s.hits||1),now);
    if(total>0&&s.combo)p.combo=Math.min(5,p.combo+s.combo);
    if(e.dummy)continue;
    if(e.hp>0&&s.slow)e.slowUntil=Math.max(e.slowUntil,now+s.slow);
    if(e.hp>0&&s.poison){
     // Refresh the same source poison; never allow unbounded stacking.
     e.poison=e.poison.filter(t=>t.owner!==key(p));
     e.poison.push({owner:key(p),user:p.user,slot:p.slot,remaining:3,power:s.poison,next:now+1000});
    }
   }
  }
 }
 function basic(p,now){
  if(now<p.actionAt||now<p.attackAt||(p.motionVersion===3&&p.climb>=0))return;
  p.attackAt=now+500;p.actionAt=now+300;p.attackUntil=now+260;p.attackSkill=-1;p.lastCombatAt=now;
  const e=targets(p,{range:BASIC_RANGE[p.c.job]||120})[0];
  if(p.motionVersion===3){event("basic",p.x,p.y,0,{actor:p.user,dir:p.dir,job:p.c.job,range:BASIC_RANGE[p.c.job]||120});if(!e)event("miss",p.x,p.y-65,0,{owner:key(p),text:"Out of range"});}
  if(e){hit(p,e,18,now);if(e.dummy)p.practiceBasic=Math.min(9999,p.practiceBasic+1);p.mp=Math.min(maxMP(p),p.mp+resourceProfile(p.c).basic);if(p.c.job===4)p.combo=Math.min(5,p.combo+1);}
 }
 function pickup(p,now){
  if(now<p.pickupAt)return;p.pickupAt=now+300;
  let i=-1,nearest=91;
  for(let j=0;j<drops.length;j++){const d=drops[j],dist=Math.abs(d.x-p.x);if(d.zone===zoneOf(p)&&d.owner===key(p)&&d.expires>now&&dist<nearest&&Math.abs(p.y-(d.y??GROUND))<=80){i=j;nearest=dist;}}
  if(i<0){notice(p,'No personal loot nearby',now);return;}
  const d=drops[i],inventory=bag(p);
  if(inventory[d.material]>=9999){notice(p,'Material stack full',now);return;}
  inventory[d.material]+=d.amount;questAction(p,"pickup",d.amount);drops.splice(i,1);checkpoint(p);save();
  event('pickup',p.x,p.y,d.amount,{owner:key(p),text:MATERIALS[d.material],material:d.material});
 }
 function validate(b){
  return (b.skill===undefined||(Number.isInteger(b.skill)&&b.skill>=-1&&b.skill<(expanded?7:4)))&&
   (b.pickup===undefined||[true,false,0,1].includes(b.pickup))&&
   (b.respawn===undefined||[true,false,0,1].includes(b.respawn))&&validCommand(b.rpg);
 }
 function apply(p,b,now){
  currentNow=now;currentZone=zoneOf(p);
  if(p.dead){if(b.respawn&&now>=p.respawnAt)respawn(p,now);return;}
  if(b.rpg&&b.rpg.action!=='none'&&p.expanded){if(applyExplore(p,b.rpg,now,{save,checkpoint,maxHP,maxMP}))return;applyRpg(p,b.rpg,now,{save,checkpoint,maxHP,maxMP});if(b.rpg.action==='travel'||b.rpg.action==='class')return;}
  if(b.skill!==undefined&&b.skill>=0){
   p.basicQueuedUntil=0;p.skillQueuedUntil=0;
   if(p.motionVersion===3&&p.climb<0){
    const wait=Math.max(p.actionAt,p.skillAt[b.skill]||0)-now;
    if(wait>0&&wait<=220){p.skillQueuedId=b.skill;p.skillQueuedUntil=now+245;p.skillQueuedRev=p.motionRev;}
    else cast(p,b.skill,now);
   }else cast(p,b.skill,now);
  }
  else if(b.attack){
   if(p.motionVersion===3){p.skillQueuedUntil=0;if(p.climb>=0){p.basicQueuedUntil=0;return;}}
   const buffer=p.motionVersion===3?240:160;
   if(p.motionVersion>=2&&Math.max(p.actionAt,p.attackAt)>now&&Math.max(p.actionAt,p.attackAt)-now<=buffer){p.basicQueuedUntil=now+(p.motionVersion===3?265:165);p.basicQueuedRev=p.motionRev;}
   else {p.basicQueuedUntil=0;basic(p,now);}
  }
  if(b.pickup)pickup(p,now);
 }
 function tickPlayer(p,now,dt){
  currentNow=now;currentZone=zoneOf(p);
  if(p.dead){
   if(now>=p.autoRespawnAt)respawn(p,now);else{p.move=0;return false;}
  }
  if(p.motionVersion===3&&p.skillQueuedUntil){
   if(now>p.skillQueuedUntil||p.skillQueuedRev!==p.motionRev||now-p.last>1100||p.dead||p.climb>=0)p.skillQueuedUntil=0;
   else if(now>=p.actionAt&&now>=p.skillAt[p.skillQueuedId]){const id=p.skillQueuedId;p.skillQueuedUntil=0;cast(p,id,now);}
  }
  if(p.motionVersion>=2&&p.basicQueuedUntil){
   if(now>p.basicQueuedUntil||p.basicQueuedRev!==p.motionRev||now-p.last>1100||p.dead||(p.motionVersion===3&&p.climb>=0))p.basicQueuedUntil=0;
   else if(now>=p.actionAt&&now>=p.attackAt){p.basicQueuedUntil=0;basic(p,now);}
  }
  p.mp=Math.min(maxMP(p),p.mp+dt*resourceProfile(p.c).regen);
  if(now-p.lastCombatAt>=5000)p.hp=Math.min(maxHP(p),p.hp+dt*3);
  return true;
 }
 function returnHome(e,dt){
  e.state='return';e.target=null;e.windupUntil=0;e.strikeUntil=0;e.poison=[];e.ledger.clear();
  const dx=e.home-e.x;if(Math.abs(dx)<4){e.x=e.home;e.hp=e.maxhp;e.state='idle';return;}
  e.dir=Math.sign(dx);e.x+=clamp(dx,-e.speed*1.5*dt,e.speed*1.5*dt);
 }
 function tickEnemies(now,dt){
  currentNow=now;
  for(let i=drops.length-1;i>=0;i--)if(drops[i].expires<=now)drops.splice(i,1);
  // Bound the contribution ledger when participants have left or damage is old.
  const playersByZone=ZONES.map(()=>[]);for(const p of players.values())if(alive(p))playersByZone[zoneOf(p)].push(p);
  for(const e of enemies){
   if(e.dummy)continue;
   currentZone=e.zone;
   if(e.hp<=0){if(now>=e.respawn){e.hp=e.maxhp;e.x=e.home;e.state='idle';e.target=null;e.attackAt=0;e.strikeUntil=0;e.hitUntil=0;e.slowUntil=0;}continue;}
   for(const [k,d] of e.ledger)if(now-d.at>30000||!players.has(d.user))e.ledger.delete(k);
   if(e.state==='return'){returnHome(e,dt);continue;}
   for(const poison of [...e.poison]){
    if(now<poison.next)continue;
    const p=players.get(poison.user);
    if(alive(p)&&zoneOf(p)===e.zone&&p.slot===poison.slot&&Math.abs(p.x-e.x)<=600&&e.hp>0){hit(p,e,poison.power,now,false);poison.remaining--;poison.next=now+1000;}else poison.remaining=0;
   }
   e.poison=e.poison.filter(t=>t.remaining>0);
   if(e.hp<=0)continue;
   const near=playersByZone[e.zone].filter(p=>alive(p)&&(!e.exploreOnly||p.explore)&&Math.abs(p.x-e.home)<=(e.boss?400:340)&&Math.abs(p.y-e.y)<110);
   let p=near.find(q=>key(q)===e.target);
   if(e.windupUntil>0){
    // Finish this attack's warning at its original position, even when
    // the target evades. Never retarget a different player mid-warning.
    if(now<e.windupUntil){e.state='windup';continue;}
    const victim=p;
    e.windupUntil=0;e.state='attack';e.attackAt=now+(e.boss?(e.hp<e.maxhp*.5?1100:1800):e.pattern==="caster"?1500:e.pattern==="bulwark"?1350:1050);e.strikeUntil=now+180;
    if(e.boss){for(const q of near)if(Math.abs(q.x-e.x)<=e.radius&&Math.abs(q.y-e.y)<65)damagePlayer(q,e.damage,now,e);}
    else if(victim&&Math.abs(victim.x-e.x)<=(e.radius||68)&&Math.abs(victim.y-e.y)<70)damagePlayer(victim,e.damage,now,e);
    event('monsterAttack',e.x,e.y,0,{enemy:e.id,dir:e.dir});continue;
   }
   if(!p)p=near.filter(q=>Math.abs(q.x-e.x)<=e.aggro).sort((a,b)=>Math.abs(a.x-e.x)-Math.abs(b.x-e.x))[0];
   if(!p&&e.regional&&e.ledger.size===0&&(e.state==='idle'||e.state==='patrol')){
    e.state='patrol';if(e.x>=e.home+45)e.dir=-1;if(e.x<=e.home-45)e.dir=1;e.x+=e.dir*e.speed*.28*dt;continue;
   }
   if(Math.abs(e.x-e.home)>(e.boss?390:310)||!p){
    if(Math.abs(e.x-e.home)>4||e.ledger.size)returnHome(e,dt);else {e.state='idle';e.target=null;e.windupUntil=0;}
    continue;
   }
   if(e.target!==key(p)){e.windupUntil=0;e.target=key(p);}
   const dx=p.x-e.x;if(Math.abs(dx)>3)e.dir=Math.sign(dx);
   if(now<e.strikeUntil){e.state='attack';continue;}
   if(Math.abs(dx)<=(e.boss?100:e.pattern==="caster"?120:e.pattern==="lunger"?65:50)){
    e.state='idle';
    if(now>=e.attackAt&&Math.abs(p.y-e.y)<70){e.radius=e.boss?(e.hp<e.maxhp*.5?150:115):e.pattern==="caster"?155:e.pattern==="lunger"?95:e.pattern==="bulwark"?85:68;e.windupDuration=e.boss?850:e.pattern==="caster"?750:e.pattern==="bulwark"?620:e.pattern==="lunger"?430:320;e.windupUntil=now+e.windupDuration;e.state='windup';}
   }else{
    e.state='chase';const speed=e.speed*(e.slowUntil>now?.55:1);e.x=clamp(e.x+clamp(dx,-speed*dt,speed*dt),e.left??30,e.right??(ZONES[e.zone].width-30));
   }
  }
 }
 function playerFrame(p,now){
  return {hp:Math.ceil(p.hp),maxhp:maxHP(p),dead:p.dead,attack:p.attackUntil>now,attackSkill:p.attackSkill,ward:p.wardUntil>now,buff:p.buffUntil>now};
 }
 function snapshot(user,now){
  const p=players.get(user),owner=p?key(p):'';
  const combat=p?{actionIn:Math.max(0,p.actionAt-now),basicIn:Math.max(0,p.attackAt-now),mp:Math.floor(p.mp),maxmp:maxMP(p),cooldowns:p.skillAt.map(t=>Math.max(0,t-now)),combo:p.combo,wardIn:Math.max(0,p.wardUntil-now),buffIn:Math.max(0,p.buffUntil-now),practiceBasic:p.practiceBasic,practiceSkill:p.practiceSkill,
   respawnIn:Math.max(0,p.respawnAt-now),autoRespawnIn:Math.max(0,p.autoRespawnAt-now),bag:bag(p).slice(0,MATERIALS.length)}:null;
  return {combatVersion:2,combat,combatEventSeq:eventSeq,
   events:events.filter(e=>now-e.at<=3500&&(e.zone===zoneOf(p)&&(e.owner?e.owner===owner:!!p&&Math.abs(e.x-p.x)<=850))).slice(-30).map(({owner,...e})=>e),
   drops:drops.filter(d=>d.zone===zoneOf(p)&&d.expires>now&&!!p&&(p.explore||d.y===GROUND)&&Math.abs(d.x-p.x)<=1000).sort((a,b)=>Number(b.owner===owner)-Number(a.owner===owner)||Math.abs(a.x-p.x)-Math.abs(b.x-p.x)).slice(0,48).map(d=>({id:d.id,x:Math.round(d.x),y:d.y??GROUND,material:d.material,amount:d.amount,mine:d.owner===owner,expiresIn:d.expires-now})),
   enemies:enemies.filter(e=>e.zone===zoneOf(p)&&e.hp>0&&(!e.exploreOnly||p?.explore)&&(!p?.interest||e.boss||Math.abs(e.x-p.x)<=1700)).map(e=>({id:e.id,x:Math.round(e.x*10)/10,y:e.y??GROUND,dummy:!!e.dummy,windupIn:Math.max(0,e.windupUntil-now),windupDuration:e.windupDuration||0,slowIn:Math.max(0,e.slowUntil-now),poisonIn:e.poison.reduce((m,t)=>Math.max(m,t.next-now+Math.max(0,t.remaining-1)*1000),0),boss:!!e.boss,elite:!!e.elite,rare:!!e.rare,pattern:e.pattern||"melee",poisoned:e.poison.length>0,radius:e.radius||68,hp:e.hp,maxhp:e.maxhp,dir:e.dir,species:e.species,variant:e.variant||0,name:e.name,level:e.level,state:e.state,hit:e.hitUntil>now,slow:e.slowUntil>now}))};
 }
 return {enemies,init,validate,apply,tickPlayer,tickEnemies,playerFrame,snapshot,respawn};
}

// Original Gaia Story traversal geometry and server-owned exploration state.
// All coordinates are world-space feet positions. Platforms are one-way.
export const EXPLORE_VERSION=1;
export const MAP_NAMES=['Crystal Glade','Lumenbrook Village','Springleaf Reach','Moonwillow Forest','The Hollow'];
const WIDTHS=[2600,6400,8500,7600,6200];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const MAPS=WIDTHS.map((width,zone)=>{
 const platforms=[[0,width,544]],climbers=[];
 // Small groups, staggered heights, and unobstructed entrances/rest/NPC areas.
 for(let x=zone===0?930:1320;x+560<width-250;x+=1150){
  const a=platforms.length;platforms.push([x,x+310,460],[x+170,x+480,365],[x+335,x+585,280]);
  climbers.push({x:x+100,top:460,bottom:544,topId:a,bottomId:0,kind:0},
   {x:x+230,top:365,bottom:460,topId:a+1,bottomId:a,kind:1},
   {x:x+408,top:280,bottom:365,topId:a+2,bottomId:a+1,kind:0});
 }
 return {platforms,climbers,stone:320,rest:zone<=1,width};
});
export const NPCS=[
 {id:0,zone:0,x:480,name:'Aster',title:'Wayfarer guide',sprite:0,text:'Welcome to Gaia. The ledges above these trails lead to hidden reaches. Use W/S on ladders or ropes. Help protect the glade.'},
 {id:1,zone:1,x:480,name:'Bram',title:'Provisions merchant',sprite:1,text:'Lumenbrook is a safe haven. I buy spare equipment and sell supplies. Visit the waystone to bind your return point.'},
 {id:2,zone:1,x:850,name:'Kael',title:'Class mentor',sprite:3,text:'Strength comes from practice. At level 5 a Wanderer may choose a class; at levels 10 and 25 I can guide your advancement.'},
 {id:3,zone:2,x:480,name:'Rowan',title:'Reach scout',sprite:5,text:'The highland trails are crowded with creatures. Climb carefully and return with news.'},
 {id:4,zone:3,x:480,name:'Sable',title:'Moonwillow ranger',sprite:6,text:'A restless guardian patrols the deep forest. Keep clear of its glowing attack zone.'},
 {id:5,zone:4,x:480,name:'Orin',title:'Crystal researcher',sprite:7,text:'The Hollow hides a powerful crystal sentinel. Gather allies and study its attacks.'}
];
export const QUESTS=[
 {id:0,npc:0,min:1,name:'First Steps',desc:'Defeat 3 monsters in Crystal Glade.',kind:'kill',zone:0,need:3,xp:90,gold:25},
 {id:1,npc:0,min:1,name:'Pearls of the Glade',desc:'Collect 2 Moss Pearls and bring them back.',kind:'collect',material:0,need:2,xp:85,gold:30},
 {id:2,npc:2,min:1,name:'The Road East',desc:'Discover the Springleaf Reach waystone.',kind:'visit',zone:2,need:1,xp:100,gold:35},
 {id:3,npc:3,min:1,name:'Highland Patrol',desc:'Defeat 6 monsters in Springleaf Reach.',kind:'kill',zone:2,need:6,xp:180,gold:60},
 {id:4,npc:3,min:3,name:'The Thorn Regent',desc:'Help defeat the Thorn Regent in Springleaf Reach.',kind:'boss',zone:2,need:1,xp:350,gold:100},
 {id:5,npc:4,min:5,name:'Moonlit Watch',desc:'Defeat 8 monsters in Moonwillow Forest.',kind:'kill',zone:3,need:8,xp:350,gold:110},
 {id:6,npc:4,min:5,name:'Willowheart',desc:'Help defeat Willowheart in Moonwillow Forest.',kind:'boss',zone:3,need:1,xp:550,gold:170},
 {id:7,npc:5,min:10,name:'Prism Expedition',desc:'Defeat 10 monsters in The Hollow.',kind:'kill',zone:4,need:10,xp:600,gold:175},
 {id:8,npc:5,min:10,name:'The Prism Sentinel',desc:'Help defeat the Prism Sentinel in The Hollow.',kind:'boss',zone:4,need:1,xp:900,gold:280}
];
export const BOSSES=[
 {zone:2,x:7150,species:4,name:'Thorn Regent',level:7,hp:390,damage:18},
 {zone:3,x:6250,species:5,name:'Willowheart',level:12,hp:650,damage:26},
 {zone:4,x:5150,species:6,name:'Prism Sentinel',level:18,hp:950,damage:35}
];
export const zoneIndex=p=>MAPS[p.zone]?p.zone:0;
export const mapFor=p=>MAPS[zoneIndex(p)];
export function ensureExplore(c){
 if(!c.exploration)c.exploration={discovered:[false,false,false,false,false],quests:QUESTS.map(()=>({state:0,count:0})),bind:0};
 return c.exploration;
}
export function resetVertical(p){p.foot=0;p.climb=-1;p.climbLock=0;p.vertical=0;p.vy=0;p.y=544;}
export function initExplore(p){if(p.explore)ensureExplore(p.c);resetVertical(p);}
export function jump(p){
 if(p.dead)return false;
 if(p.explore?(p.foot>=0||p.climb>=0):(p.y>=544&&p.vy===0)){p.vy=-510;p.foot=-1;p.climb=-1;p.climbLock=12;return true;}
 return false;
}
export function physicsStep(p,dt){
 const map=mapFor(p);
 if(!p.explore){if(p.y<544||p.vy<0){p.vy+=1300*dt;p.y+=p.vy*dt;if(p.y>=544){p.y=544;p.vy=0;}}return;}
 p.climbLock=Math.max(0,(p.climbLock||0)-1);
 if(p.climb>=0&&p.move!==0){p.climb=-1;p.foot=-1;p.climbLock=8;}
 if(p.climb<0&&p.vertical&&p.move===0&&!p.climbLock){
  const idx=map.climbers.findIndex(c=>Math.abs(c.x-p.x)<=28&&p.y>=c.top-3&&p.y<=c.bottom+3&&((p.vertical<0&&p.y>c.top+1)||(p.vertical>0&&p.y<c.bottom-1)));
  if(idx>=0){p.climb=idx;p.foot=-1;}
 }
 if(p.climb>=0){
  const c=map.climbers[p.climb];
  if(Math.abs(p.x-c.x)>36){p.climb=-1;p.foot=-1;}
  else {
   // Do not snap X; holding W/S only moves vertically.
   p.vy=0;p.y=clamp(p.y+p.vertical*155*dt,c.top,c.bottom);
   if(p.y<=c.top+0.01&&p.vertical<0){p.y=c.top;p.foot=c.topId;p.climb=-1;}
   else if(p.y>=c.bottom-0.01&&p.vertical>0){p.y=c.bottom;p.foot=c.bottomId;p.climb=-1;}
   return;
  }
 }
 if(p.foot>=0){
  const f=map.platforms[p.foot];
  if(f&&p.x>=f[0]&&p.x<=f[1]&&p.vy>=0){p.y=f[2];p.vy=0;return;}
  p.foot=-1;
 }
 const before=p.y;p.vy=Math.min(650,p.vy+1300*dt);p.y+=p.vy*dt;
 if(p.vy>=0){
  let best=-1,bestY=Infinity;
  for(let i=0;i<map.platforms.length;i++){const f=map.platforms[i];if(p.x>=f[0]&&p.x<=f[1]&&before<=f[2]+.001&&p.y>=f[2]&&f[2]<bestY){best=i;bestY=f[2];}}
  if(best>=0){p.y=bestY;p.vy=0;p.foot=best;}
  else if(p.y>=544){p.y=544;p.vy=0;p.foot=0;}
 }
}
export const atGround=p=>Math.abs(p.y-544)<=35;
export const near=(p,x,r=115)=>atGround(p)&&Math.abs(p.x-x)<=r;
export const nearTrainer=p=>p.zone===1&&near(p,850,150);
export function nearStone(p){return near(p,mapFor(p).stone,105);}
export function notice(p,text){p.rpgMessage=text;p.rpgMessageSeq=(p.rpgMessageSeq||0)+1;}
export function tickDiscovery(p,save,checkpoint){
 if(!p.explore||p.dead||!nearStone(p))return false;
 const e=ensureExplore(p.c),zone=zoneIndex(p);
 if(e.discovered[zone])return false;
 e.discovered[zone]=true;notice(p,'Discovered '+MAP_NAMES[zone]+' waystone');checkpoint(p);save();return true;
}
export function questCount(c,q){
 const e=ensureExplore(c),state=e.quests[q.id];
 if(q.kind==='collect')return Math.min(q.need,c.loot?.[q.material]||0);
 if(q.kind==='visit')return e.discovered[q.zone]?1:0;
 return Math.min(q.need,state.count);
}
export function killProgress(p,e){
 if(!p.explore)return;
 const progress=ensureExplore(p.c);
 for(const q of QUESTS){const entry=progress.quests[q.id];if(entry.state===1&&q.zone===e.zone&&(q.kind==='kill'||q.kind==='boss'&&e.boss))entry.count=Math.min(q.need,entry.count+1);}
}
export function addXP(c,amount){const old=c.level;c.xp+=amount;while(c.level<200&&c.xp>=100*c.level){c.xp-=100*c.level;c.level++;}return c.level>old;}
export function explorationFrame(p){
 if(!p.explore)return null;
 const e=ensureExplore(p.c);
 return {discovered:e.discovered,bind:e.bind,quests:QUESTS.map(q=>({state:e.quests[q.id].state,count:questCount(p.c,q)})),nearStone:nearStone(p),nearTrainer:nearTrainer(p)};
}
export const explorationActions=new Set(['questAccept','questTurnIn','fast','rest']);
export function applyExplore(p,cmd,now,{save,checkpoint,maxHP,maxMP}){
 if(!explorationActions.has(cmd.action))return false;
 if(!p.explore||p.dead)return true;
 if(now<(p.rpgActionAt||0))return true;p.rpgActionAt=now+180;
 const c=p.c,e=ensureExplore(c),current=zoneIndex(p);
 const reject=t=>{notice(p,t);return true;};
 const commit=t=>{notice(p,t);checkpoint(p);save();return true;};
 if(cmd.action==='fast'||cmd.action==='rest'){
  if(!nearStone(p))return reject('Stand beside the waystone.');
  if(now-p.lastCombatAt<5000)return reject('Wait until you are out of combat.');
  if(cmd.action==='rest'){
   if(!MAPS[current].rest)return reject('Rest and bind at Crystal Glade or Lumenbrook.');
   e.bind=current;p.hp=maxHP(p);p.mp=maxMP(p);return commit('Restored and bound to '+MAP_NAMES[current]);
  }
  const id=cmd.id;
  if(!MAPS[id]||!e.discovered[id]||!e.discovered[current])return reject('Discover that waystone first.');
  if(id===current)return reject('You are already here.');
  p.zone=id;p.x=MAPS[id].stone;resetVertical(p);p.move=0;p.motionRev++;p.attackUntil=0;p.attackSkill=-1;p.wardUntil=now+1200;
  return commit('Travelled to '+MAP_NAMES[id]);
 }
 const q=QUESTS[cmd.id];if(!q)return reject('Unknown quest.');
 const npc=NPCS[q.npc],row=e.quests[q.id];
 if(npc.zone!==current||!near(p,npc.x,135))return reject('Speak to '+npc.name+' to continue.');
 if(cmd.action==='questAccept'){
  if(row.state!==0||c.level<q.min)return reject('Quest unavailable.');
  row.state=1;row.count=0;return commit('Accepted: '+q.name);
 }
 if(row.state!==1||questCount(c,q)<q.need)return reject('Quest objectives are not complete.');
 if(q.kind==='collect')c.loot[q.material]-=q.need;
 row.state=2;const levelUp=addXP(c,q.xp);c.gold+=q.gold;
 if(levelUp){p.hp=maxHP(p);p.mp=maxMP(p);}
 return commit('Completed: '+q.name+'  +'+q.xp+' XP  +'+q.gold+' gold');
}
export function respawnPoint(p){
 const z=p.explore?ensureExplore(p.c).bind:zoneIndex(p);
 const zone=MAPS[z]&&(!p.explore||MAPS[z].rest)?z:0;
 return {zone,x:320};
}

import {recordCompanionKill} from './companion-telemetry.mjs';
import {resetMotion} from "./motion.mjs";
// Original Gaia Story traversal geometry and server-owned exploration state.
// All coordinates are world-space feet positions. Platforms are one-way.
import {ZONES,MAP_NAMES,TUTORIAL_ZONE,STARTER_ZONES,isStarterZone,ORIGINAL_WIDTHS} from "./world.mjs";
export {MAP_NAMES};
export const EXPLORE_VERSION=7;
import {redesignMaps} from "./layout.mjs";
const WIDTHS=ORIGINAL_WIDTHS;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const MAPS=WIDTHS.map((width,zone)=>{
 const platforms=[[0,width,544]],climbers=[];
 if(isStarterZone(zone)){
  // Distinct hand-authored, short/clear learning routes.
  const routes=[
   [[930,1240,460],[1100,1440,365],[1265,1515,280]],
   [[1020,1320,460],[1190,1510,365],[1355,1605,280],[2170,2480,470],[2340,2680,385],[2505,2755,300]],
   [[1250,1570,460],[1430,1800,365],[1600,1880,280]],
   [[840,1180,460],[1010,1400,365],[1180,1480,280],[1930,2280,470],[2110,2490,385],[2280,2580,300],[3110,3430,460],[3280,3620,365],[3445,3695,280]],
   [[850,1210,460],[1030,1370,365],[1200,1450,280],[1840,2190,470],[2020,2360,385],[2185,2470,300]]
  ][zone-11];
  for(let i=0;i<routes.length;i+=3){
   const a=platforms.length,[f,g,h]=routes.slice(i,i+3);
   platforms.push(f,g,h);
   climbers.push({x:f[0]+100,top:f[2],bottom:544,topId:a,bottomId:0,kind:0},{x:g[0]+60,top:g[2],bottom:f[2],topId:a+1,bottomId:a,kind:1},{x:h[0]+70,top:h[2],bottom:g[2],topId:a+2,bottomId:a+1,kind:0});
  }
  return {platforms,climbers,basePlatformCount:platforms.length,stone:320,rest:true,width};
 }
 // Small groups, staggered heights, and unobstructed entrances/rest/NPC areas.
 for(let x=zone===0||zone===5?930:1320;x+585<width-250;x+=1150){
  const a=platforms.length,wide=(zone>=5||x>2600)&&((a+zone)%2===0);
  platforms.push([x,x+(wide?380:310),460],[x+170,x+(wide?560:480),365],[x+335,x+585,280]);
  climbers.push({x:x+100,top:460,bottom:544,topId:a,bottomId:0,kind:0},
   {x:x+230,top:365,bottom:460,topId:a+1,bottomId:a,kind:1},
   {x:x+408,top:280,bottom:365,topId:a+2,bottomId:a+1,kind:0});
 }
 // Additional side routes fill a gap between the original platform clusters.
 // Append only: old platform IDs and discovery coordinates stay unchanged.
 const basePlatformCount=platforms.length;
 const start=zone===0||zone===5?930:1320;
 const gaps=zone===5?[start+1150]:width>=9000?[start,start+3450]:[start];
 for(const x of gaps){
  if(x+1080>=width-110)continue;
  const a=platforms.length;
  platforms.push([x+650,x+845,470],[x+735,x+945,385],[x+815,x+1080,300]);
  climbers.push({x:x+700,top:470,bottom:544,topId:a,bottomId:0,kind:0},
   {x:x+790,top:385,bottom:470,topId:a+1,bottomId:a,kind:1},
   {x:x+885,top:300,bottom:385,topId:a+2,bottomId:a+1,kind:0});
 }
 return {platforms,climbers,basePlatformCount,stone:320,rest:zone<=1||zone===TUTORIAL_ZONE,width};
});
export const NPCS=[
 {id:0,zone:0,x:480,name:'Aster',title:'Wayfarer guide',sprite:0,text:'Welcome to Gaia. The ledges above these trails lead to hidden reaches. Use W/S on ladders or ropes. Help protect the glade.'},
 {id:1,zone:1,x:480,name:'Bram',title:'Provisions merchant',sprite:1,text:'Lumenbrook is a safe haven. I buy spare equipment and sell supplies. Visit the waystone to bind your return point.'},
 {id:2,zone:1,x:850,name:'Kael',title:'Class mentor',sprite:3,text:'Strength comes from practice. At level 20 a Wanderer may choose a permanent class. New class paths advance at levels 30 and 50. I can also help you train abilities.'},
 {id:3,zone:2,x:480,name:'Rowan',title:'Reach scout',sprite:5,text:'The highland trails are crowded with creatures. Climb carefully and return with news.'},
 {id:4,zone:3,x:480,name:'Sable',title:'Moonwillow ranger',sprite:6,text:'A restless guardian patrols the deep forest. Keep clear of its glowing attack zone.'},
 {id:5,zone:4,x:480,name:'Orin',title:'Crystal researcher',sprite:7,text:'The Hollow hides a powerful crystal sentinel. Gather allies and study its attacks.'},
 {"id":6,"zone":5,"x":480,"name":"Mira","title":"Sanctuary guide","sprite":0,"text":"Welcome, Wanderer! Follow the lesson checklist, then return to me. After graduation you will remain a Wanderer until level 20."},
 {"id":7,"zone":5,"x":760,"name":"Tarin","title":"Field instructor","sprite":5,"text":"Use Z to attack and E beside your personal loot. The practice creatures are east of the academy."},
 {"id":8,"zone":5,"x":1040,"name":"Liora","title":"Equipment mentor","sprite":3,"text":"Press I, select a spare gear item and equip it. Press 1 to cast your first ability; the skill book is K."},
 {"id":9,"zone":5,"x":1320,"name":"Eryn","title":"Departure keeper","sprite":7,"text":"Complete the academy lessons and speak to me. I will send you to Crystal Glade."},
 {"id":10,"zone":6,"x":480,"name":"Fenn","title":"Greenleaf keeper","sprite":0,"text":"The upper canopy hides an old spring. Follow the platforms to discover it."},
 {"id":11,"zone":7,"x":480,"name":"Nessa","title":"Mycologist","sprite":1,"text":"The hollow is full of curious fungi. Help keep the path safe and search for the amber shelf."},
 {"id":12,"zone":8,"x":480,"name":"Cyril","title":"Gem prospector","sprite":7,"text":"The caverns hold ancient crystals. Watch for bright ledges and hostile sentries."},
 {"id":13,"zone":9,"x":480,"name":"Veya","title":"Ruin archivist","sprite":6,"text":"The ruined terraces contain a forgotten altar. Recover its location and secure the route."},
 {"id":14,"zone":10,"x":480,"name":"Iris","title":"Shadowwood warden","sprite":5,"text":"The deepest forest is dangerous. Seek the hidden moon shrine and return safely."}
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
 {id:8,npc:5,min:10,name:'The Prism Sentinel',desc:'Help defeat the Prism Sentinel in The Hollow.',kind:'boss',zone:4,need:1,xp:900,gold:280},
 {"id":9,"npc":6,"min":1,"name":"Trail Basics","desc":"Walk 150 px, jump, climb a ladder and climb a rope. Return to Mira.","kind":"tutorial","zone":5,"need":4,"xp":50,"gold":15,"category":"Tutorial","requires":-1},
 {"id":10,"npc":7,"min":1,"name":"Practice Field","desc":"Defeat 3 practice creatures east of the academy.","kind":"kill","zone":5,"need":3,"xp":90,"gold":20,"category":"Tutorial","requires":9},
 {"id":11,"npc":7,"min":1,"name":"Gather Supplies","desc":"Collect 2 personal material drops using E.","kind":"action","zone":5,"need":2,"xp":60,"gold":15,"category":"Tutorial","requires":10,"event":"pickup"},
 {"id":12,"npc":8,"min":1,"name":"Dress for Adventure","desc":"Open I and equip a spare item from your inventory.","kind":"action","zone":5,"need":1,"xp":60,"gold":15,"category":"Tutorial","requires":11,"event":"equip"},
 {"id":13,"npc":8,"min":1,"name":"Power Within","desc":"Use an ability (1-4). Press K to view your skill book.","kind":"action","zone":5,"need":1,"xp":60,"gold":15,"category":"Tutorial","requires":12,"event":"cast"},
 {"id":14,"npc":9,"min":1,"name":"Beyond the Sanctuary","desc":"Speak to Eryn to graduate. Your journey as a Wanderer continues until level 20.","kind":"talk","zone":5,"need":1,"xp":100,"gold":40,"category":"Tutorial","requires":13,"graduate":true},
 {"id":15,"npc":10,"min":5,"name":"Greenleaf Patrol","desc":"Defeat 6 creatures in Greenleaf Forest.","kind":"kill","zone":6,"need":6,"xp":250,"gold":75,"category":"Main","requires":-1},
 {"id":16,"npc":10,"min":5,"name":"Canopy Spring","desc":"Climb to the hidden Canopy Spring and return to the local guide.","kind":"landmark","zone":6,"need":1,"xp":130,"gold":60,"category":"Side","requires":15,"landmark":0},
 {"id":17,"npc":11,"min":10,"name":"Shroom Trail","desc":"Defeat 8 creatures in Mushroom Hollow.","kind":"kill","zone":7,"need":8,"xp":400,"gold":115,"category":"Main","requires":15},
 {"id":18,"npc":11,"min":10,"name":"Amber Shelf","desc":"Climb to the hidden Amber Shelf and return to the local guide.","kind":"landmark","zone":7,"need":1,"xp":230,"gold":90,"category":"Side","requires":17,"landmark":1},
 {"id":19,"npc":12,"min":15,"name":"Cavern Watch","desc":"Defeat 10 creatures in Crystal Caverns.","kind":"kill","zone":8,"need":10,"xp":550,"gold":155,"category":"Main","requires":17},
 {"id":20,"npc":12,"min":15,"name":"Sapphire Gallery","desc":"Climb to the hidden Sapphire Gallery and return to the local guide.","kind":"landmark","zone":8,"need":1,"xp":330,"gold":120,"category":"Side","requires":19,"landmark":2},
 {"id":21,"npc":13,"min":20,"name":"Ruins Recon","desc":"Defeat 12 creatures in Ancient Ruins.","kind":"kill","zone":9,"need":12,"xp":700,"gold":195,"category":"Main","requires":19},
 {"id":22,"npc":13,"min":20,"name":"Forgotten Altar","desc":"Climb to the hidden Forgotten Altar and return to the local guide.","kind":"landmark","zone":9,"need":1,"xp":430,"gold":150,"category":"Side","requires":21,"landmark":3},
 {"id":23,"npc":14,"min":25,"name":"Shadow Watch","desc":"Defeat 14 creatures in Shadowwood.","kind":"kill","zone":10,"need":14,"xp":850,"gold":235,"category":"Main","requires":21},
 {"id":24,"npc":14,"min":25,"name":"Moon Shrine","desc":"Climb to the hidden Moon Shrine and return to the local guide.","kind":"landmark","zone":10,"need":1,"xp":530,"gold":180,"category":"Side","requires":23,"landmark":4},
 {"id":25,"npc":0,"min":1,"name":"Daily Glade Patrol","desc":"Defeat 5 creatures in Crystal Glade. Resets each UTC day.","kind":"kill","zone":0,"need":5,"xp":130,"gold":45,"category":"Daily","requires":0,"daily":true},
 {"id":26,"npc":2,"min":1,"name":"Path of Mastery","desc":"Spend a skill point in the skill book. Return to Kael.","kind":"action","zone":1,"need":1,"xp":130,"gold":40,"category":"Class","requires":-1,"event":"train"}
];
for(const q of QUESTS){q.requires??=-1;q.category??=q.kind==="boss"?"Main":"Side";}
export const LANDMARKS=["Canopy Spring", "Amber Shelf", "Sapphire Gallery", "Forgotten Altar", "Moon Shrine"].map((name,i)=>{const zone=i+6,f=MAPS[zone].platforms[MAPS[zone].basePlatformCount-4];return {id:i,zone,name,x:(f[0]+f[1])/2,y:f[2]};});
// Original regional points of interest, each with a field contact and two activities.
export const CAMPS=[
 {zone:0,name:'Dewdrop Overlook',keeper:'Pip',title:'Trail botanist',patrol:'Glade Trail Survey',tint:0},
 {zone:1,name:'Lantern Courtyard',keeper:'Elowen',title:'Village courier',patrol:'Across the Reach',tint:1},
 {zone:2,name:'Windbell Ridge',keeper:'Maren',title:'Ridge scout',patrol:'Highland Sweep',tint:2},
 {zone:3,name:'Silverleaf Bower',keeper:'Lune',title:'Herbalist',patrol:'Bower Watch',tint:3},
 {zone:4,name:'Echo Prism',keeper:'Tova',title:'Crystal surveyor',patrol:'Prism Route',tint:4},
 {zone:6,name:'Fern Lantern',keeper:'Briar',title:'Canopy ranger',patrol:'Fern Patrol',tint:2},
 {zone:7,name:'Glowcap Terrace',keeper:'Pella',title:'Spore collector',patrol:'Spore Watch',tint:5},
 {zone:8,name:'Opal Observatory',keeper:'Soren',title:'Cavern explorer',patrol:'Opal Defense',tint:4},
 {zone:9,name:'Sunstone Terrace',keeper:'Arden',title:'Relic historian',patrol:'Relic Custodian',tint:1},
 {zone:10,name:'Duskmoth Lookout',keeper:'Nyra',title:'Twilight scout',patrol:'Twilight Sweep',tint:3}
].map(c=>{
 const map=MAPS[c.zone],f=map.platforms[map.basePlatformCount+2];
 const l={id:LANDMARKS.length,zone:c.zone,name:c.name,x:(f[0]+f[1])/2,y:f[2]};LANDMARKS.push(l);
 const npc={id:NPCS.length,zone:c.zone,x:Math.round(l.x-300),name:c.keeper,title:c.title,sprite:(c.zone+2)%8,text:'Explore '+c.name+' on the nearby side route. Follow the ladder and rope to the upper ledge, then report back here.'};NPCS.push(npc);
 const min=ZONES[c.zone].min, id=QUESTS.length, need=c.zone===1?1:5+Math.floor(min/5);
 QUESTS.push({id,npc:npc.id,min,name:'Discover '+c.name,desc:'Reach the upper ledge of '+c.name+' and return to '+npc.name+'.',kind:'landmark',zone:c.zone,landmark:l.id,need:1,xp:120+min*20,gold:40+min*4,category:'Side',requires:-1});
 QUESTS.push({id:id+1,npc:npc.id,min,name:c.patrol,desc:c.zone===1?'Discover the Springleaf Reach waystone and report back.':'Defeat '+need+' creatures in '+ZONES[c.zone].name+' to keep this route open. Repeatable daily.',kind:c.zone===1?'visit':'kill',zone:c.zone===1?2:c.zone,need,xp:180+min*36,gold:55+min*6,category:c.zone===1?'Side':'Daily',requires:id,...(c.zone===1?{}:{daily:true})});
 return {...c,x:npc.x,landmark:l.id};
});
// The Lantern Chronicle: a connected ten-chapter adventure spanning the original world.
NPCS.push({id:NPCS.length,zone:1,x:1150,name:'Runa',title:'Equipment smith',sprite:3,text:'Bring Bark Chips and gold to reinforce your equipped slots. Reinforcement stays on the slot when you change items.'});
export const SMITH_ID=NPCS.length-1;
const stories=[
 [0,'A Light in the Glade','Tess','A missing courier left a lantern seal on a high branch. Find the first cache and recover the trail.'],
 [1,'Letters at Lantern Hall','Oriel','The courier passed through Lumenbrook. Search the rooftop lookout for the second seal.'],
 [2,'Across the Wind','Niko','A scattered expedition journal points to the upper terraces of Springleaf Reach.'],
 [3,'Moonlit Echoes','Yara','The forest holds a silver seal hidden by the wandering wardens.'],
 [6,'Songs of the Canopy','Wren','Follow the green lanterns to a hidden cache high among the ferns.'],
 [4,'The Silent Prism','Petra','A forgotten research party left a prism key above the cavern trail.'],
 [7,'The Spore Lantern','Nim','Trace the glowcap trail and retrieve the seal from its highest shelf.'],
 [8,'Crystal Resonance','Ivo','An old crystal marker pulses above the deepest passage.'],
 [9,'The Lost Archive','Ayla','Find the last tablet among the ruined upper terraces.'],
 [10,'The Dawnward Oath','Vale','Recover the final lantern seal and complete the Chronicle.']
];
export const CACHES=[];export const SHORTCUTS=[];
let previous=-1;
for(const [zone,name,keeper,desc] of stories){
 const m=MAPS[zone],foot=m.platforms.length-1,f=m.platforms[foot],x=f[1]-35,y=f[2],nearX=Math.max(130,f[0]-120);
 const cache={id:CACHES.length,zone,name:name+' Cache',x,y,foot,gold:50+ZONES[zone].min*5,xp:100+ZONES[zone].min*12,material:zone%7};
 CACHES.push(cache);
 SHORTCUTS.push({id:cache.id,zone,cache:cache.id,x:nearX,highX:x-55,y,foot,name:'Hidden lantern passage'});
 const npc={id:NPCS.length,zone,x:zone===1?1540:690,name:keeper,title:'Chronicle keeper',sprite:(zone+4)%8,text:desc+' The lantern cache is on an elevated side path. Find it and report back.'};NPCS.push(npc);
 const id=QUESTS.length,min=ZONES[zone].min;
 QUESTS.push({id,npc:npc.id,min,name,desc:'Open the hidden lantern cache in '+MAP_NAMES[zone]+', then report to '+keeper+'.',kind:'cache',zone,cache:cache.id,need:1,xp:260+min*34,gold:85+min*8,category:'Main',requires:previous});previous=id;
 if(zone!==1)QUESTS.push({id:QUESTS.length,npc:npc.id,min,name:'Rare Hunt: '+MAP_NAMES[zone],desc:'Defeat the regional rare guardian, then report to '+keeper+'.',kind:'rare',zone,need:1,xp:270+min*35,gold:100+min*8,category:'Side',requires:id});
}
// All life-cycle records are append-only. Older characters retain the six
// original academy quests; v28 characters use these new chapter IDs.
export const ACADEMY=[
 {zone:11,level:1,title:'Arrival',mentor:'Mira',quest:66,final:66},
 {zone:12,level:2,title:'Training',mentor:'Tarin',quest:67,final:68},
 {zone:13,level:3,title:'Equipment',mentor:'Liora',quest:69,final:69},
 {zone:14,level:4,title:'Fieldcraft',mentor:'Pip',quest:70,final:72},
 {zone:15,level:5,title:'Graduation',mentor:'Eryn',quest:73,final:73}
];
const academyNpcs=[
 ['Mira','Arrival guide',0,480,'Welcome, Wanderer. Walk, jump, climb the ladder at x1030 and the rope at x1160; then return here.'],
 ['Tarin','Training instructor',5,480,'Use Z to attack the training creatures ahead. Your first ability arrives after the arrival lesson. Learn to use 1.'],
 ['Liora','Equipment mentor',3,480,'Your first upgrade is in your bag. Press I, select the Trail Hood and equip it.'],
 ['Pip','Fieldcraft guide',0,480,'Fight the meadow creatures, collect two Moss Pearls with E, and bring them back. I will show you how to make restorative tonics.'],
 ['Eryn','Graduation keeper',7,480,'Defeat the Hollow Lantern at the eastern end of the cavern. Move away when its attack area glows. Return here to graduate.']
];
for(let i=0;i<ACADEMY.length;i++){const a=ACADEMY[i],[name,title,sprite,x,text]=academyNpcs[i];a.npc=NPCS.length;NPCS.push({id:a.npc,zone:a.zone,x,name,title,sprite,text});}
export const ACADEMY_MERCHANT=NPCS.length;
NPCS.push({id:ACADEMY_MERCHANT,zone:13,x:800,name:'Mallow',title:'Beginner provisions',sprite:1,text:'I sell health and mana tonics for the road. Earn gold in training, and spend only what you need.'});
const lessons=[
 [0,'First Footsteps','Walk 150 px, jump, climb a ladder and climb a rope. Return to Mira.','tutorial',4,0,0,true],
 [1,'Practice Makes Progress','Defeat 3 training creatures using Z in the eastern practice yard.','kill',3,0,8,false],
 [1,'A Spark Within','Cast Crescent Strike (1) successfully near a creature.','action',1,0,12,true,'cast'],
 [2,'Dress for the Road','Equip the Trail Hood from your inventory (I).','action',1,0,10,true,'equip'],
 [3,'Meadow Patrol','Defeat 3 meadow creatures.','kill',3,0,8,false],
 [3,'Gathering Practice','Collect two personal material drops using E.','action',2,0,4,false,'pickup'],
 [3,'Fieldcrafted Tonic','Bring 2 Moss Pearls to Pip to craft two Rose Tonics.','collect',2,0,0,true],
 [4,'The Hollow Lantern','Defeat the cavern guardian and return to Eryn.','boss',1,0,25,true]
];
for(const [stage,name,desc,kind,need,xp,gold,advance,event] of lessons){
 const a=ACADEMY[stage],id=QUESTS.length;
 QUESTS.push({id,npc:a.npc,zone:a.zone,min:a.level,name,desc,kind,need,xp,gold,category:'Tutorial',requires:id===66?-1:id-1,academy:stage+1,advance,...(event?{event}:{}),...(kind==='collect'?{material:0}:{}),...(stage===4?{graduate:true}:{})});
}
export function freshAcademy(c){return c.tutorial?.status==='active'&&c.tutorial?.journey===28;}
export function academyStage(c){return ACADEMY[Math.max(0,Math.min(4,(c.tutorial?.stage||1)-1))];}
export const academyZone=c=>freshAcademy(c)?academyStage(c).zone:TUTORIAL_ZONE;
export const academyQuest=c=>freshAcademy(c)?66:9;
export const BOSSES=[
 {zone:2,x:7150,species:4,name:'Thorn Regent',level:7,hp:390,damage:18},
 {zone:3,x:6250,species:5,name:'Willowheart',level:12,hp:650,damage:26},
 {zone:4,x:5150,species:6,name:'Prism Sentinel',level:18,hp:950,damage:35}
];
// v40: append new climbable terraces only after all old quest/landmark/cache
// coordinates have been authored. Old IDs and footholds are unchanged.
export const WING_NAMES=['Blossom Crown','Bellflower Heights','Sunmeadow Bluffs','Moonlit Boughs','Prism Spire','Sanctuary Lookout','Emerald Canopy','Crowncap Summit','Sapphire Ascents','Sunstone Ramparts','Nightsong Overlook','Arrival Vista','Lantern Watch','Willow Terrace','Petal Skywalk','Whispering Rise'];
const WING_STEPS=[8,7,10,10,11,6,10,10,11,11,12,4,5,5,6,6];
function addTerraces(map,baseId,start,levels,zone,lo,hi,wing){
 let prior=baseId,x=start,dir=1;
 for(let n=0;n<levels;n++){
  const prev=map.platforms[prior],span=wing?(n===levels-1?620:400+(zone*43+n*71)%180):300+(zone*29+n*53)%120;
  // Zig-zag between broad ledges, with ample overlap for each physical climb.
  if(n>0||!wing){
   const shift=105+(zone*13+n*29)%95;
   if(x+dir*shift<lo||x+dir*shift+span>hi)dir=-dir;
   x=Math.max(lo,Math.min(hi-span,x+dir*shift));
   x=Math.max(prev[0]-span+126,Math.min(prev[1]-126,x));
   x=Math.max(lo,Math.min(hi-span,x));
  }
  const y=prev[2]-(wing?102+(zone*17+n*11)%36:88+(zone*9+n*17)%31),id=map.platforms.length;
  const left=Math.max(prev[0],x),right=Math.min(prev[1],x+span);
  if(right-left<90)throw Error('Unconnected v40 terrace '+zone+' '+n);
  let cx=Math.round(left+(right-left)*(.35+((zone+n)%3)*.15));
  // Never immediately grab the next ladder just by holding W on a ledge.
  const incoming=map.climbers.find(c=>c.topId===prior);
  if(incoming&&Math.abs(cx-incoming.x)<46){const a=left+12,b=right-12;cx=Math.round(Math.abs(a-incoming.x)>Math.abs(b-incoming.x)?a:b);}
  map.platforms.push([x,x+span,y]);map.climbers.push({x:cx,top:y,bottom:prev[2],topId:id,bottomId:prior,kind:(zone+n)%3===1?1:0});
  prior=id;
 }
 return prior;
}
for(const [z,m] of MAPS.entries()){
 const old=m.width,newWidth=ZONES[z].width;
 m.originalWidth=old;m.originalPlatformCount=m.platforms.length;
 m.width=newWidth;m.platforms[0][1]=newWidth;
 // Keep the entire starter lesson area intact. Extra terraces are optional.
 const summit=addTerraces(m,0,old+90,WING_STEPS[z],z,old+80,newWidth-140,true);
 m.wingFoot=summit;m.wingStart=old;m.wingName=WING_NAMES[z];
 // A second skyline route branches from an existing high platform for explorers.
 if(z<11&&z!==5){
  const index=m.platforms.slice(1,m.originalPlatformCount).findIndex(f=>f[2]===280)+1;
  if(index>0)addTerraces(m,index,m.platforms[index][0],3+(z%3),z,Math.max(60,m.platforms[index][0]-350),Math.min(old-140,m.platforms[index][1]+900),false);
 }
 const f=m.platforms[summit],a=Math.round(f[0]+(f[1]-f[0])*.42);
 m.top=Math.min(...m.platforms.map(p=>p[2]));m.cameraTop=m.top-470;
 LANDMARKS.push({id:LANDMARKS.length,zone:z,name:WING_NAMES[z],x:a,y:f[2],foot:summit});
 if(z<11&&z!==5){
  const x=f[1]-55,cache={id:CACHES.length,zone:z,name:WING_NAMES[z]+' Cache',x,y:f[2],foot:summit,gold:60+ZONES[z].min*4,xp:120+ZONES[z].min*10,material:z%7};
  CACHES.push(cache);SHORTCUTS.push({id:cache.id,zone:z,cache:cache.id,x:old+110,highX:x-65,y:f[2],foot:summit,name:WING_NAMES[z]+' return passage'});
 }
}
redesignMaps(MAPS,LANDMARKS,CACHES,SHORTCUTS,CAMPS,NPCS);
export const zoneIndex=p=>MAPS[p.zone]?p.zone:0;
export const mapFor=p=>MAPS[zoneIndex(p)];
export function tutorialActive(c){return c.tutorial?.status==='active';}
export function ensureExplore(c){
 const e=c.exploration??={discovered:[],quests:[],bind:tutorialActive(c)?academyZone(c):0,landmarks:[]};
 e.discovered??=[];e.quests??=[];e.landmarks??=[];e.caches??=[];
 while(e.caches.length<CACHES.length)e.caches.push(false);
 while(e.discovered.length<MAPS.length)e.discovered.push(false);
 while(e.quests.length<QUESTS.length)e.quests.push({state:0,count:0});
 while(e.landmarks.length<LANDMARKS.length)e.landmarks.push(false);
 if(!MAPS[e.bind]?.rest)e.bind=0;
 // Old characters never have tutorial progress reset or get moved to the sanctuary.
 c.tutorial??={status:'legacy'};
 if(freshAcademy(c)){
  const a=academyStage(c);e.bind=a.zone;
  const q=QUESTS.slice(a.quest,a.final+1).find(q=>e.quests[q.id].state!==2);
  if(q&&e.quests[q.id].state===0)e.quests[q.id]={state:1,count:0,flags:0,distance:0};
 }else if(c.tutorial.status==='active'&&c.tutorial.autoGuide===true&&e.quests[9].state===0){
  e.quests[9]={state:1,count:0,flags:0,distance:0};
 }
 const today=new Date().toISOString().slice(0,10);
 if(e.dailyDate!==today){for(const q of QUESTS)if(q.daily)e.quests[q.id]={state:0,count:0};e.dailyDate=today;}
 return e;
}
export function available(c,q,e=ensureExplore(c)){
 return (c.level>=q.min||freshAcademy(c)&&q.academy===academyStage(c).level)&&(q.requires<0||e.quests[q.requires].state===2)&&(q.category!=='Tutorial'||(tutorialActive(c)&&(freshAcademy(c)?q.academy===academyStage(c).level:!q.academy)));
}
export function questAction(p,event,amount=1){
 if(!p.explore)return false;
 const e=ensureExplore(p.c);let changed=false;
 for(const q of QUESTS){const row=e.quests[q.id];
  if(q.kind==='action'&&q.event===event&&row.state===1&&(q.category!=='Tutorial'||p.zone===q.zone)&&row.count<q.need){row.count=Math.min(q.need,row.count+amount);changed=true;}
 }
 return changed;
}
export function tutorialFlag(p,bit){
 if(!p.explore||p.zone!==academyZone(p.c)||!tutorialActive(p.c))return false;
 const row=ensureExplore(p.c).quests[academyQuest(p.c)];if(row.state!==1||(row.flags||0)&bit)return false;
 row.flags=(row.flags||0)|bit;row.count++;return true;
}
export function tutorialMotion(p,dx,jumped,climber,save,checkpoint){
 if(!p.explore||p.zone!==academyZone(p.c)||!tutorialActive(p.c)||p.dead)return;
 const row=ensureExplore(p.c).quests[academyQuest(p.c)];if(row.state!==1)return;
 let changed=false;
 if(Math.abs(dx)>0&&p.foot===0&&!(row.flags&1)){row.distance=Math.min(150,(row.distance||0)+Math.abs(dx));if(row.distance>=150)changed=tutorialFlag(p,1)||changed;}
 if(jumped)changed=tutorialFlag(p,2)||changed;
 if(climber&&p.foot===climber.topId)changed=tutorialFlag(p,climber.kind===0?4:8)||changed;
 if(changed){checkpoint(p);save();}
}
export function resetVertical(p){p.foot=0;p.climb=-1;p.climbLock=0;p.vertical=0;p.vy=0;p.y=544;resetMotion(p);}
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
 if(p.climb>=0&&p.move!==0&&!p.vertical){p.climb=-1;p.foot=-1;p.climbLock=8;}
 if(p.climb<0&&p.vertical&&!p.climbLock){
  let idx=-1,dist=39;
  for(let i=0;i<map.climbers.length;i++){const c=map.climbers[i],dx=Math.abs(c.x-p.x);
   if(dx<dist&&p.y>=c.top-5&&p.y<=c.bottom+5&&((p.vertical<0&&p.y>c.top+1)||(p.vertical>0&&p.y<c.bottom-1))){idx=i;dist=dx;}
  }
  if(idx>=0){p.climb=idx;p.foot=-1;p.x=map.climbers[idx].x;p.vy=0;}
 }
 if(p.climb>=0){
  const c=map.climbers[p.climb];
  p.x=c.x;p.vy=0;p.y=clamp(p.y+p.vertical*180*dt,c.top,c.bottom);
  if(p.y<=c.top+0.01&&p.vertical<0){p.y=c.top;p.foot=c.topId;p.climb=-1;}
  else if(p.y>=c.bottom-0.01&&p.vertical>0){p.y=c.bottom;p.foot=c.bottomId;p.climb=-1;}
  return;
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
 if(!p.explore||p.dead)return false;
 const e=ensureExplore(p.c),zone=zoneIndex(p);
 if(nearStone(p)&&!e.discovered[zone]){e.discovered[zone]=true;notice(p,'Discovered '+MAP_NAMES[zone]+' waystone');checkpoint(p);save();return true;}
 for(const l of LANDMARKS)if(l.zone===zone&&!e.landmarks[l.id]&&Math.abs(p.x-l.x)<65&&Math.abs(p.y-l.y)<22){e.landmarks[l.id]=true;notice(p,'Discovered '+l.name);checkpoint(p);save();return true;}
 return false;
}
export function questCount(c,q,e=ensureExplore(c)){
 const state=e.quests[q.id];
 if(q.kind==='collect')return Math.min(q.need,c.loot?.[q.material]||0);
 if(q.kind==='cache')return e.caches[q.cache]?1:0;
 if(q.kind==='visit')return e.discovered[q.zone]?1:0;
 if(q.kind==='landmark')return e.landmarks[q.landmark]?1:0;
 if(q.kind==='talk')return state.state>0?1:0;
 return Math.min(q.need,state.count);
}
export function killProgress(p,e){
 recordCompanionKill(p.c,e);
 if(!p.explore)return;
 const progress=ensureExplore(p.c);
 for(const q of QUESTS){const entry=progress.quests[q.id];if(entry.state===1&&q.zone===e.zone&&(q.kind==='kill'||q.kind==='boss'&&e.boss||q.kind==='rare'&&e.rare))entry.count=Math.min(q.need,entry.count+1);}
}
export function addXP(c,amount){const old=c.level;c.xp+=amount;while(c.level<200&&c.xp>=100*c.level){c.xp-=100*c.level;c.level++;}return c.level>old;}
export function explorationFrame(p){
 if(!p.explore)return null;
 const e=ensureExplore(p.c);
 return {discovered:e.discovered,landmarks:e.landmarks,caches:e.caches,bind:e.bind,tutorial:p.c.tutorial.status,tutorialFlags:e.quests[academyQuest(p.c)].flags||0,academyStage:freshAcademy(p.c)?academyStage(p.c).level:0,academyQuest:freshAcademy(p.c)?QUESTS.slice(academyStage(p.c).quest,academyStage(p.c).final+1).find(q=>e.quests[q.id].state!==2)?.id??-1:-1,quests:QUESTS.map(q=>({state:e.quests[q.id].state,count:questCount(p.c,q,e),available:available(p.c,q,e)})),nearStone:nearStone(p),nearTrainer:nearTrainer(p)};
}
export const explorationActions=new Set(['questAccept','questTurnIn','fast','rest','tutorialSkip','cache','shortcut']);
export function applyExplore(p,cmd,now,{save,checkpoint,maxHP,maxMP}){
 if(!explorationActions.has(cmd.action))return false;
 if(!p.explore||p.dead)return true;
 if(now<(p.rpgActionAt||0))return true;p.rpgActionAt=now+180;
 const c=p.c,e=ensureExplore(c),current=zoneIndex(p);
 const reject=t=>{notice(p,t);return true;};
 const commit=t=>{notice(p,t);checkpoint(p);save();return true;};
 const depart=status=>{c.tutorial.status=status;e.bind=0;p.zone=0;p.x=320;resetVertical(p);p.dir=1;p.move=0;p.motionRev++;p.attackUntil=0;p.attackSkill=-1;p.wardUntil=now+2000;};
 if(cmd.action==='cache'||cmd.action==='shortcut'){
  const cache=CACHES[cmd.id],pass=SHORTCUTS[cmd.id];
  if(!cache||cache.zone!==current||tutorialActive(c))return reject('Find the hidden cache in this region.');
  if(cmd.action==='cache'){
   if(e.caches[cmd.id])return reject('Cache already opened.');
   if(Math.abs(p.x-cache.x)>78||Math.abs(p.y-cache.y)>38)return reject('Reach the treasure cache first.');
   e.caches[cmd.id]=true;c.gold+=cache.gold;const levelUp=addXP(c,cache.xp);
   c.loot??=Array(7).fill(0);c.loot[cache.material]=Math.min(9999,(c.loot[cache.material]||0)+3);
   if(levelUp){p.hp=maxHP(p);p.mp=maxMP(p);}
   return commit('Cache opened! +'+cache.xp+' XP, +'+cache.gold+' gold. Lantern passage unlocked.');
  }
  if(!e.caches[cmd.id])return reject('Discover the corresponding cache first.');
  if(now-p.lastCombatAt<3000)return reject('Wait until out of combat.');
  const low=near(p,pass.x,80),high=Math.abs(p.x-pass.highX)<=80&&Math.abs(p.y-pass.y)<=35;
  if(!low&&!high)return reject('Stand by the unlocked lantern passage.');
  p.x=low?pass.highX:pass.x;resetVertical(p);if(low){p.y=pass.y;p.foot=pass.foot;}
  p.move=0;p.motionRev++;p.attackUntil=0;return commit('Used the hidden lantern passage.');
 }
 if(cmd.action==='tutorialSkip'){
  if(!tutorialActive(c)||current!==academyZone(c)||!near(p,NPCS[freshAcademy(c)?academyStage(c).npc:6].x,135))return reject('Speak to Guide Mira to skip the tutorial.');
  for(const q of QUESTS)if(q.category==='Tutorial'&&e.quests[q.id].state===1)e.quests[q.id]={state:0,count:0};
  depart('skipped');return commit('Academy skipped. Welcome to Crystal Glade.');
 }
 if(cmd.action==='fast'||cmd.action==='rest'){
  if(!nearStone(p))return reject('Stand beside the waystone.');
  if(now-p.lastCombatAt<5000)return reject('Wait until you are out of combat.');
  if(cmd.action==='rest'){
   if(!MAPS[current].rest)return reject('Rest and bind at Crystal Glade, Lumenbrook or the sanctuary.');
   e.bind=current;p.hp=maxHP(p);p.mp=maxMP(p);return commit('Restored and bound to '+MAP_NAMES[current]);
  }
  const id=cmd.id;
  if(tutorialActive(c)||id===TUTORIAL_ZONE||isStarterZone(id))return reject('The sanctuary is only for new adventurers.');
  if(!MAPS[id]||!e.discovered[id]||!e.discovered[current])return reject('Discover that waystone first.');
  if(id===current)return reject('You are already here.');
  p.zone=id;p.x=MAPS[id].stone;resetVertical(p);p.move=0;p.motionRev++;p.attackUntil=0;p.attackSkill=-1;p.wardUntil=now+1200;
  return commit('Travelled to '+MAP_NAMES[id]);
 }
 const q=QUESTS[cmd.id];if(!q)return reject('Unknown quest.');
 const npc=NPCS[q.npc],row=e.quests[q.id];
 if(npc.zone!==current||!near(p,npc.x,135))return reject('Speak to '+npc.name+' to continue.');
 if(cmd.action==='questAccept'){
  if(row.state!==0||!available(c,q,e))return reject('Quest unavailable: complete its prerequisite or reach the required level.');
  row.state=1;row.count=0;row.flags=0;if(q.kind==='tutorial')row.distance=0;return commit('Accepted: '+q.name);
 }
 if(row.state!==1||!available(c,q,e)||questCount(c,q)<q.need)return reject('Quest objectives are not complete.');
 if(q.kind==='collect')c.loot[q.material]-=q.need;
 row.state=2;
 if(q.academy&&freshAcademy(c)){
  const a=academyStage(c),r=c.rpg;
  c.gold+=q.gold;
  if(q.id===68&&r)r.inventory[30]=Math.min(99,r.inventory[30]+1);
  if(q.id===72&&r)r.inventory[80]=Math.min(999,r.inventory[80]+2);
  if(q.advance){
   if(q.graduate){
    c.level=Math.max(5,c.level);
    if(r){r.inventory[80]=Math.min(999,r.inventory[80]+2);r.inventory[82]=Math.min(999,r.inventory[82]+2);r.inventory[75]=Math.min(99,r.inventory[75]+1);r.titleId=1;}
    depart('graduated');return commit('Graduated at level 5! Wanderer training complete. Welcome to Crystal Glade.');
   }
   c.tutorial.stage=a.level+1;c.level=Math.max(c.level,a.level+1);c.xp=0;
   if(r&&c.job===0){if(a.level===1)r.ranks[0]=Math.max(1,r.ranks[0]);if(a.level===3)r.ranks[2]=Math.max(1,r.ranks[2]);}
   const next=academyStage(c);e.bind=next.zone;e.discovered[next.zone]=true;p.zone=next.zone;p.x=320;resetVertical(p);p.dir=1;p.move=0;p.motionRev++;p.attackUntil=0;p.attackSkill=-1;p.wardUntil=now+2000;p.hp=maxHP(p);p.mp=maxMP(p);
   ensureExplore(c);return commit('Level '+c.level+'! '+MAP_NAMES[next.zone]+' unlocked.');
  }
  ensureExplore(c);return commit(q.id===72?'Crafted Rose Tonics!':'Completed: '+q.name+' — next lesson started.');
 }
 const levelUp=addXP(c,q.xp);c.gold+=q.gold;
 if(levelUp){p.hp=maxHP(p);p.mp=maxMP(p);}
 if(q.graduate){const bag=c.rpg?.inventory;if(bag){bag[80]=Math.min(999,bag[80]+3);bag[82]=Math.min(999,bag[82]+3);}depart('graduated');return commit('Graduated! +3 health and mana tonics. Welcome to Crystal Glade.');}
 return commit('Completed: '+q.name+'  +'+q.xp+' XP  +'+q.gold+' gold');
}
export function respawnPoint(p){
 const z=tutorialActive(p.c)?academyZone(p.c):p.explore?ensureExplore(p.c).bind:zoneIndex(p);
 const zone=MAPS[z]&&(!p.explore||MAPS[z].rest)?z:0;
 return {zone,x:320};
}

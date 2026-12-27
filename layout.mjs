// v43: spacious, deliberately routed terrain. Every high shelf has a physical
// climb; stable quest IDs are remapped onto the new geometry by exploration.mjs.
export function redesignMaps(maps,landmarks,caches,shortcuts,camps,npcs){
 const profiles=[
  [2,700,435,146,2,5],[3,820,430,118,2,4],[4,820,485,170,3,6],
  [4,900,480,150,2,6],[3,810,490,185,3,6],[2,700,400,110,2,3],
  [4,880,510,165,3,6],[5,830,470,150,2,6],[5,920,520,180,3,6],
  [6,930,500,175,3,6],[6,940,520,190,3,7],
  [1,680,390,106,2,2],[1,720,390,115,2,3],[1,700,390,110,2,2],
  [1,800,430,120,2,3],[1,760,420,140,2,3]
 ];
 for(const [z,m] of maps.entries()){
  const [count,span,shift,rise,depth,wingDepth]=profiles[z];
  const p=[[0,m.width,544]],c=[],routes=[];
  const add=(left,right,y,prior,x,kind)=>{
   const id=p.length,below=p[prior];
   if(x<Math.max(left,below[0])+30||x>Math.min(right,below[1])-30)throw Error('Unsafe climb '+z+' '+id);
   p.push([left,right,y]);c.push({x,top:y,bottom:below[2],topId:id,bottomId:prior,kind});return id;
  };
  for(let i=0;i<count;i++){
   const start=z===11?930:z===5&&i===0?930:Math.round((z>=11?1100:980)+i*(m.originalWidth-(z>=11?1100:980)-span-shift-160)/Math.max(1,count-1));
   const tiers=(z<11&&depth===3&&i%2===0)?3:2;
   const firstRise=(z===11||z===5)&&i===0?96:(i%3===1?90:rise);
   const x=z===11||z===5&&i===0?1030:start+115;
   let foot=add(start,start+span,544-firstRise,0,x,0);
   const ids=[foot];
   // Alternating steps create broad resting platforms rather than stairs.
   let left=start+shift,top=p[foot][2]-(z===11||z===5&&i===0?112:rise+((z+i)%3)*12);
   foot=add(left,left+span,top,foot,left+65,1);ids.push(foot);
   if(tiers===3){const l=start+100;foot=add(l,l+span,top-rise,foot,Math.min(l+span,left+span)-55,0);ids.push(foot);}
   routes.push({feet:ids,entrance:x,wing:false});
  }
  m.originalPlatformCount=p.length;m.basePlatformCount=p.length;
  const start=m.originalWidth+130,available=m.width-start-120;
  const w=Math.min(1080,Math.round(available*.67)),s=Math.min(640,available-w-35,w-240);
  let left=start,prior=0,entrance=start+150,previousX=entrance;
  const ids=[];
  for(let i=0;i<wingDepth;i++){
   // Two distant anchor columns, alternating sides for unmistakable paths.
   left=start+(i%2?s:0);
   const y=p[prior][2]-(i===0?(z>=11?100:Math.max(125,rise)):z>=11?140:rise+25+(i%3)*12);
   const low=Math.max(p[prior][0],left)+40,high=Math.min(p[prior][1],left+w)-40;
   const x=i===0?entrance:Math.abs(low-previousX)>Math.abs(high-previousX)?low:high;
   prior=add(left,left+w,y,prior,x,(i+z)%3===1?1:0);previousX=x;ids.push(prior);
  }
  routes.push({feet:ids,entrance,wing:true});
  Object.assign(m,{platforms:p,climbers:c,routes,wingFoot:prior,top:Math.min(...p.map(f=>f[2]))});m.cameraTop=m.top-470;
  const place=(record,foot,fraction)=>{const f=p[foot];Object.assign(record,{foot,x:Math.round(f[0]+(f[1]-f[0])*fraction),y:f[2]});};
  for(const l of landmarks.filter(l=>l.zone===z)){
   const r=l.id>=15?routes.at(-1):l.id<5?routes[count-1]:routes[0];
   place(l,r.feet.at(-1),l.id>=15?.30:l.id<5?.70:.32);
  }
  for(const cache of caches.filter(c=>c.zone===z)){
   const wing=cache.id>=10,r=wing?routes.at(-1):routes[count-1],foot=r.feet.at(-1);
   place(cache,foot,.86);
   const shortcut=shortcuts[cache.id];Object.assign(shortcut,{x:r.entrance-100,highX:cache.x-105,y:cache.y,foot});
  }
  const camp=camps.find(c=>c.zone===z);
  if(camp){const npc=npcs.find(n=>n.zone===z&&n.name===camp.keeper&&n.title===camp.title);camp.x=routes[0].entrance+350;if(npc)npc.x=camp.x;}
 }
 const arrival=npcs.find(n=>n.zone===11&&n.name==='Mira');arrival.text='Welcome, Wanderer. Walk and jump, climb the ladder at x1030, then walk along the wide terrace to the rope at x1385. Return here after both climbs.';
}

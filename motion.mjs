// Versioned 60 Hz motion kernel: mirrored verbatim in native client.
export const MOTION_VERSION=1;
const max=Math.max,min=Math.min,abs=Math.abs,array_length=a=>a.length,clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
export function resetMotion(p){
 Object.assign(p,{vx:0,coyote:6,jumpBuffer:0,jumpHeld:false,dropIntent:false,jumpTicks:0,jumpCut:false,landSpeed:0,basicQueuedUntil:0});
}
export function motionInput(p,b){
 p.jumpHeld=b.holdJump===undefined?!!b.jump:!!b.holdJump;
 if(b.jump&&!p.dead){p.jumpBuffer=9;p.dropIntent=b.vertical===1;}
}
export function motionFrame(p){return {vx:Math.round(p.vx*10)/10,coyote:p.coyote,jumpBuffer:p.jumpBuffer,jumpHeld:p.jumpHeld,dropIntent:p.dropIntent,jumpTicks:p.jumpTicks,jumpCut:p.jumpCut,climbLock:p.climbLock};}
export function motionTick(s,map,m,vertical,held) {
 var h=1/60;
 var cue=0;
 s.climbLock=max(0,s.climbLock-1);
 if(s.foot>=0)s.coyote=6;
 else s.coyote=max(0,s.coyote-1);
 if(s.jumpBuffer>0){
  if(s.dropIntent&&s.foot>0){
   s.y+=3;s.foot=-1;s.climb=-1;s.climbLock=12;s.coyote=0;s.jumpBuffer=0;
   s.vy=90;s.jumpCut=false;cue=4;
  }else if(s.foot>=0||s.climb>=0||s.coyote>0){
   if(s.climb>=0){s.vx=m!=0?m*230:s.dir*185;s.climbLock=16;}
   else s.climbLock=9;
   s.vy=-545;s.foot=-1;s.climb=-1;s.coyote=0;s.jumpBuffer=0;s.jumpCut=true;s.jumpTicks=0;
   cue=1;
  }else s.jumpBuffer--;
 }
 if(s.climb>=0&&m!=0&&vertical==0){
  s.climb=-1;s.foot=-1;s.climbLock=12;s.vx=m*145;s.vy=30;s.coyote=0;
 }
 if(s.climb<0&&vertical!=0&&s.climbLock==0&&cue==0){
  var idx=-1,dist=36;
  for(var i=0;i<array_length(map.climbers);i++){
   var c=map.climbers[i],d=abs(c.x-s.x);
   if(d<dist&&s.y>=c.top-5&&s.y<=c.bottom+5&&((vertical<0&&s.y>c.top+1)||(vertical>0&&s.y<c.bottom-1))){idx=i;dist=d;}
  }
  if(idx>=0){s.climb=idx;s.foot=-1;s.x=map.climbers[idx].x;s.vx=0;s.vy=0;s.coyote=0;s.jumpBuffer=0;s.jumpCut=false;cue=3;}
 }
 if(s.climb>=0){
  var c=map.climbers[s.climb];
  s.x=c.x;s.vx=0;s.vy=0;
  s.y=clamp(s.y+vertical*(c.kind==0?222:198)*h,c.top,c.bottom);
  if(s.y<=c.top+.01&&vertical<0){s.y=c.top;s.foot=c.topId;s.climb=-1;s.climbLock=9;s.coyote=6;}
  else if(s.y>=c.bottom-.01&&vertical>0){s.y=c.bottom;s.foot=c.bottomId;s.climb=-1;s.climbLock=9;s.coyote=6;}
  return cue;
 }
 if(m!=0)s.dir=m;
 var accel=s.foot>=0?(m==0?3200:2550):(m==0?1250:1800);
 var target=m*310;
 s.vx=s.vx+clamp(target-s.vx,-accel*h,accel*h);
 s.x=clamp(s.x+s.vx*h,30,map.width-30);
 if((s.x<=30&&s.vx<0)||(s.x>=map.width-30&&s.vx>0))s.vx=0;
 if(s.foot>=0){
  var f=map.platforms[s.foot];
  if(s.x>=f[0]&&s.x<=f[1]&&s.vy>=0){s.y=f[2];s.vy=0;s.jumpCut=false;return cue;}
  s.foot=-1;s.coyote=6;
 }
 if(s.jumpCut){
  s.jumpTicks++;
  if(!held&&s.jumpTicks>=3&&s.vy<-235){s.vy=-235;s.jumpCut=false;}
  if(s.vy>=0)s.jumpCut=false;
 }
 var before=s.y;
 s.vy=min(710,s.vy+(s.vy<0?1380:1560)*h);
 s.y+=s.vy*h;
 if(s.vy>=0){
  var best=-1,bestY=100000;
  for(var i=0;i<array_length(map.platforms);i++){
   var f=map.platforms[i];
   if(s.x>=f[0]&&s.x<=f[1]&&before<=f[2]+.001&&s.y>=f[2]&&f[2]<bestY){best=i;bestY=f[2];}
  }
  if(best>=0||s.y>=544){
   s.landSpeed=s.vy;s.foot=best>=0?best:0;s.y=best>=0?bestY:544;s.vy=0;s.coyote=6;s.jumpCut=false;
   if(cue==0)cue=2;
  }
 }
 return cue;
}

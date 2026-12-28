// Persisted, bounded telemetry. Counts server-awarded kill credits, not client claims.
const MAX=2147483647;
const add=n=>Math.min(MAX,(Number.isSafeInteger(n)&&n>=0?n:0)+1);
export function periods(now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10),d=new Date(day+'T00:00:00Z');
 d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
 return {day,week:d.toISOString().slice(0,10),season:day.slice(0,7)};
}
export function recordCompanionKill(c,e,now=Date.now()){
 const {day,week,season}=periods(now);
 const t=c.companionTelemetry??={started:new Date(now).toISOString(),total:0,byMonster:[],day,dayKills:0,week,weekKills:0,season,seasonKills:0};
 if(t.day!==day){t.day=day;t.dayKills=0;}
 if(t.week!==week){t.week=week;t.weekKills=0;}
 if(t.season!==season){t.season=season;t.seasonKills=0;}
 t.total=add(t.total);t.dayKills=add(t.dayKills);t.weekKills=add(t.weekKills);t.seasonKills=add(t.seasonKills);
 const name=typeof e.name==='string'?e.name.slice(0,80):'Unknown monster',zone=Number.isInteger(e.zone)?e.zone:-1;
 const match=t.byMonster.find(x=>x.name===name&&x.zone===zone);
 if(match)match.count=add(match.count);else if(t.byMonster.length<256)t.byMonster.push({name,zone,count:1});
}
export function readCompanionKills(c,now=Date.now()){
 const {day,week,season}=periods(now),t=c.companionTelemetry;
 return {started:t?.started??null,total:t?.total??0,day,dayKills:t?.day===day?t.dayKills:0,week,weekKills:t?.week===week?t.weekKills:0,season,seasonKills:t?.season===season?t.seasonKills:0,byMonster:t?.byMonster??[]};
}

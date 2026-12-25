// All original online class specializations. Data is also embedded in the GM client.
const sig=(name,cost,cd,power,range,kind,desc,extra={})=>({name,cost,cd,power,range,kind,desc,...extra});
const make=(job,name,desc,skill,focus,guard)=>({job,name,desc,skill,nodes:[
 {name:focus[0],stat:focus[1],bonus:focus[2],desc:focus[3],pre:-1},
 {name:guard[0],stat:guard[1],bonus:guard[2],desc:guard[3],pre:0},
 {name:'Signature mastery',stat:'power',bonus:15,desc:'Signature ability power +15% per rank',pre:0}
]});
export const SPECIALIZATIONS=[
 make(1,'Berserker','Aggressive melee and sustained cleaving.',sig('Rift Cleave',38,6500,105,180,'damage','Heavy cleave and blood ward',{area:true,targets:3,ward:1000}),['Rending Edge','atk',4,'Attack +4'],['Blood Resolve','hp',18,'HP +18']),
 make(1,'Guardian','Protection and close-range control.',sig('Bastion Slam',30,6500,75,160,'damage','Protect yourself and slow nearby foes',{area:true,targets:4,ward:4000,slow:3000}),['Bulwark','armor',4,'Armor +4'],['Steadfast','hp',22,'HP +22']),
 make(1,'Blade Master','Precision attacks and rapid sweeping strikes.',sig('Petal Blade',35,5000,93,205,'damage','Two swift area strikes',{area:true,targets:3,hits:2}),['Blade Focus','atk',4,'Attack +4'],['Duelist','crit',.025,'Critical chance +2.5%']),
 make(2,'Pyromancer','Focused fire and lingering damage.',sig('Cinder Spiral',24,6500,88,400,'damage','Piercing flame with lingering burn',{targets:4,poison:15}),['Emberheart','atk',4,'Attack +4'],['Hot Streak','crit',.025,'Critical chance +2.5%']),
 make(2,'Frostweaver','Control enemies with slowing frost.',sig('Winter Bloom',25,6000,78,220,'damage','Freeze-like slowing field',{area:true,targets:5,slow:5000}),['Deep Winter','mp',16,'MP +16'],['Ice Barrier','armor',3,'Armor +3']),
 make(2,'Arcanist','Sustained mana and powerful ranged arcana.',sig('Arcane Comet',28,6500,115,480,'damage','Long range arcane impact',{targets:3}),['Arcane Study','mp',20,'MP +20'],['Astral Focus','atk',4,'Attack +4']),
 make(3,'Marksman','Long-range precision and piercing arrows.',sig('Sunward Arrow',36,5500,116,560,'damage','Precise piercing sun arrow',{targets:4}),['True Aim','crit',.03,'Critical chance +3%'],['Bowcraft','atk',4,'Attack +4']),
 make(3,'Beastmaster','Wildwood survival and defensive attacks.',sig('Wild Call',32,6200,88,200,'damage','Wild strike with protective ward',{area:true,targets:4,ward:3500}),['Wild Bond','hp',22,'HP +22'],['Thicket Guard','armor',3,'Armor +3']),
 make(3,'Windstalker','Fast, sweeping ranged pressure.',sig('Gale Volley',33,5000,91,490,'damage','Flurry of slowing arrows',{targets:4,slow:2800}),['Gale Force','atk',3,'Attack +3'],['Wind Focus','mp',16,'MP +16']),
 make(4,'Assassin','High critical strikes and poison.',sig('Midnight Fang',35,5500,100,165,'damage','Two strikes and poison',{hits:2,poison:14,combo:1}),['Lethal Aim','crit',.03,'Critical chance +3%'],['Night Venom','atk',4,'Attack +4']),
 make(4,'Shadowblade','Evasive melee and wide strikes.',sig('Shade Dance',32,6000,87,210,'damage','Area strikes and temporary ward',{area:true,targets:4,ward:2800}),['Shadow Armor','armor',3,'Armor +3'],['Quiet Edge','atk',4,'Attack +4']),
 make(4,'Trickster','Control and clever combo attacks.',sig('Mirror Feint',29,5000,85,195,'damage','Slow enemies and build combo',{area:true,targets:3,slow:3500,combo:2}),['Quick Wit','mp',18,'MP +18'],['Lucky Step','crit',.025,'Critical chance +2.5%']),
 make(5,'Templar','Durable holy frontline support.',sig('Sanctuary Seal',24,6500,78,210,'hybrid','Heal allies and shield yourself',{area:true,targets:4,allies:true,ward:3000}),['Sacred Armor','armor',4,'Armor +4'],['Vigilance','hp',20,'HP +20']),
 make(5,'Lifeweaver','Powerful group restoration.',sig('Life Bloom',30,6500,120,260,'heal','Restore nearby allies',{allies:true}),['Lifebloom','mp',20,'MP +20'],['Vigor','hp',24,'HP +24']),
 make(5,'Oracle','Holy magic and long-range utility.',sig('Aurora Ray',27,6000,101,425,'damage','Piercing holy ray',{targets:4,slow:2600}),['Foresight','crit',.025,'Critical chance +2.5%'],['Divination','mp',18,'MP +18'])
].map((v,id)=>({...v,id}));
export const PLAYER_TITLES=[
 {name:'Class title',desc:'Show your current class or specialization',kind:'always',need:0},
 {name:'Sanctuary Graduate',desc:'Graduate from Dawnpetal Sanctuary',kind:'graduate',need:1},
 {name:'Trailblazer',desc:'Discover 5 waystones',kind:'waystones',need:5},
 {name:'Lantern Seeker',desc:'Open 3 hidden treasure caches',kind:'caches',need:3},
 {name:'Realm Adventurer',desc:'Complete 15 quests',kind:'quests',need:15},
 {name:'Wanderer Ascendant',desc:'Reach level 20',kind:'level',need:20},
 {name:'Guardian of Gaia',desc:'Complete 35 quests',kind:'quests',need:35},
 {name:'Master of the Path',desc:'Choose a specialization',kind:'spec',need:1},
 {name:'Starbound Explorer',desc:'Discover 10 landmarks',kind:'landmarks',need:10}
];
export function titleUnlocked(c,i){
 const t=PLAYER_TITLES[i];if(!t)return false;const e=c.exploration||{};
 switch(t.kind){case'always':return true;case'graduate':return c.tutorial?.status==='graduated';case'waystones':return (e.discovered||[]).filter(Boolean).length>=t.need;case'caches':return (e.caches||[]).filter(Boolean).length>=t.need;case'quests':return (e.quests||[]).filter(q=>q.state===2).length>=t.need;case'level':return c.level>=t.need;case'landmarks':return(e.landmarks||[]).filter(Boolean).length>=t.need;case'spec':return c.rpg?.spec>=0;}
 return false;
}
export const specPoints=c=>c.level>=30?Math.max(0,1+Math.floor((c.level-30)/5)-(c.rpg?.specRanks||[]).reduce((a,b)=>a+b,0)):0;
export const signature=c=>{const s=SPECIALIZATIONS[c.rpg?.spec];return c.level>=30&&s?.job===c.job?s.skill:null;};
export const earnedTitle=(c,fallback)=>c.customTitle||((c.rpg?.titleId>0&&titleUnlocked(c,c.rpg.titleId))?PLAYER_TITLES[c.rpg.titleId].name:(signature(c)?SPECIALIZATIONS[c.rpg.spec].name:fallback));
export const SET_NAMES=['Trail','Verdant','Azure','Astral','Solar','Eclipse'];

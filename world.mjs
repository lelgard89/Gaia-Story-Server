// Authored Gaia Story v25 world data. Region IDs 0-4 are immutable.
export const ZONES=[{"name":"Crystal Glade","width":4200,"terrain":2,"min":1,"spawns":[760,1020,1280,1540,1800,2060,2320,2720,3020,3320,3620]},{"name":"Lumenbrook Village","width":8200,"terrain":1,"min":1,"spawns":[]},{"name":"Springleaf Reach","width":10800,"terrain":0,"min":1,"spawns":[750,1120,1500,1910,2340,2800,3300,3760,4210,4630,5150,5700,6240,6810,7390,7870,8620,8920,9220,9520,9820,10120,10420]},{"name":"Moonwillow Forest","width":9800,"terrain":2,"min":5,"spawns":[760,1140,1550,1960,2440,2880,3380,3900,4440,4940,5470,6010,6540,7060,7720,8020,8320,8620,8920,9220]},{"name":"The Hollow","width":8600,"terrain":3,"min":10,"spawns":[740,1150,1540,1940,2400,2860,3300,3750,4250,4740,5200,5650,6320,6620,6920,7220,7520,7820,8120]},{"name":"Dawnpetal Sanctuary","width":6200,"terrain":0,"min":1,"spawns":[1700,1996,2293,2589,2886,3182,3479,3775,4071,4368,4664,4961,5257,5554,5850]},{"name":"Greenleaf Forest","width":9800,"terrain":2,"min":5,"spawns":[850,1208,1567,1925,2283,2642,3000,3358,3717,4075,4433,4792,5150,5508,5867,6225,6583,6942,7300,7658,8017,8375,8733,9092,9450]},{"name":"Mushroom Hollow","width":11500,"terrain":0,"min":10,"spawns":[850,1205,1560,1916,2271,2626,2981,3336,3691,4047,4402,4757,5112,5467,5822,6178,6533,6888,7243,7598,7953,8309,8664,9019,9374,9729,10084,10440,10795,11150]},{"name":"Crystal Caverns","width":13200,"terrain":3,"min":15,"spawns":[850,1203,1556,1909,2262,2615,2968,3321,3674,4026,4379,4732,5085,5438,5791,6144,6497,6850,7203,7556,7909,8262,8615,8968,9321,9674,10026,10379,10732,11085,11438,11791,12144,12497,12850]},{"name":"Ancient Ruins","width":14800,"terrain":1,"min":20,"spawns":[850,1199,1547,1896,2245,2594,2942,3291,3640,3988,4337,4686,5035,5383,5732,6081,6429,6778,7127,7476,7824,8173,8522,8871,9219,9568,9917,10265,10614,10963,11312,11660,12009,12358,12706,13055,13404,13753,14101,14450]},{"name":"Shadowwood","width":16500,"terrain":2,"min":25,"spawns":[850,1198,1545,1893,2241,2589,2936,3284,3632,3980,4327,4675,5023,5370,5718,6066,6414,6761,7109,7457,7805,8152,8500,8848,9195,9543,9891,10239,10586,10934,11282,11630,11977,12325,12673,13020,13368,13716,14064,14411,14759,15107,15455,15802,16150]}];
// Preserve original IDs 0–10 (including the legacy sanctuary at 5).
export const STARTER_ZONES=[11,12,13,14,15];
ZONES.push(
 {name:'Dawnpetal Arrival',width:2600,terrain:1,min:1,spawns:[],academy:1},
 {name:'Lantern Training Grounds',width:3400,terrain:0,min:2,spawns:[1500,1830,2170,2500,2830],academy:2},
 {name:'Willowbrook Workshop',width:2800,terrain:2,min:3,spawns:[],academy:3},
 {name:'Petalwood Meadows',width:4200,terrain:0,min:4,spawns:[1250,1520,1810,2150,2440,2780,3130,3510,3830],academy:4},
 {name:'Whispering Cavern',width:3500,terrain:3,min:5,spawns:[1320,1710,2100,2490],academy:5}
);
// v40: preserve original region geometry and saved coordinates; open new wings.
export const ORIGINAL_WIDTHS=ZONES.map(z=>z.width);
const WING_WIDTHS=[2600,3000,3600,3400,3200,2400,3400,3800,4000,4200,4800,1400,1800,1600,2000,1800];
for(const [i,z] of ZONES.entries())z.width+=WING_WIDTHS[i];
export const isStarterZone=z=>STARTER_ZONES.includes(z);
export const TUTORIAL_ZONE=5;
export const MAP_NAMES=ZONES.map(z=>z.name);
export const LINKS=[[0,1],[1,2],[2,3],[3,4],[1,6],[6,7],[7,8],[8,9],[9,10]];

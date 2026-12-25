import {ZONES} from './world.mjs';import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {MAPS,QUESTS,NPCS,LANDMARKS,CAMPS,CACHES,SHORTCUTS,SMITH_ID,ACADEMY,physicsStep,jump} from './exploration.mjs';
import {SPECIALIZATIONS,PLAYER_TITLES} from './mastery.mjs';
import {TALENTS,ensureProgress,rpgFrame,TITLES,CLASS_NAMES} from './progression.mjs';import {ITEMS} from './catalog.mjs';import {SKILLS} from './combat.mjs';
const src=fs.readFileSync((process.env.GAIA_CLIENT_DIR||'../game')+'/objects/obj_gaia/Create_0.gml','utf8');
for(const [key,val] of Object.entries({online_academy:ACADEMY,online_zone_names:ZONES.map(z=>z.name),online_zone_sizes:ZONES.map(z=>z.width),online_zone_min:ZONES.map(z=>z.min),online_zone_terrain:ZONES.map(z=>z.terrain),online_explore_maps:MAPS,online_npc_defs:NPCS,online_quest_defs:QUESTS,online_landmarks:LANDMARKS,online_camps:CAMPS,online_talent_defs:TALENTS,online_spec_defs:SPECIALIZATIONS,online_title_defs:PLAYER_TITLES,online_caches:CACHES,online_shortcuts:SHORTCUTS})){
 const literal=src.match(new RegExp('^ '+key+'=(.*);$','m'))[1];assert.deepEqual(JSON.parse(JSON.stringify(vm.runInNewContext(literal))),val,key);
}
console.log('PASS: client and server share identical region dimensions, collision geometry, NPCs, quest definitions and landmarks.');
function extract(name){const a=src.indexOf(name+'=function('),b=src.indexOf('\n};',a);assert.ok(a>=0&&b>a,name);return src.slice(a,b+3).replace(/\bmod\b/g,'%');}
const labels=[],ini=new Map(),requests=[],no=()=>{};let clicked=null;
const c=vm.createContext({online_explore_maps:MAPS,online_npc_defs:NPCS,online_quest_defs:QUESTS,online_academy:ACADEMY,online_zone_names:ZONES.map(z=>z.name),online_zone_terrain:ZONES.map(z=>z.terrain),online_zone_sizes:ZONES.map(z=>z.width),online_zone_min:ZONES.map(z=>z.min),online_zone_colors:ZONES.map(()=>0),online_landmarks:LANDMARKS,online_camps:CAMPS,online_talent_defs:TALENTS,online_spec_defs:SPECIALIZATIONS,online_title_defs:PLAYER_TITLES,online_caches:CACHES,online_shortcuts:SHORTCUTS,online_smith_id:SMITH_ID,online_focus_map:true,online_atlas_detail:false,online_spec_selection:0,online_spec_node:0,online_spec_confirm:false,online_title_selected:0,online_err_x:0,online_combat_cooldown:()=>0,string_width:s=>s.length*8,world_far:[0,0,0,0],world_near:[0,0,0,0],world_atlases:[0,0,0,0],world_tile:no,online_low_graphics:()=>false,hash_at:()=>.5,online_anim_clock:0,online_zone:0,online_zone_width:2600,online_camera:0,online_px:1030,online_py:544,online_pvy:0,online_jump_active:false,online_jump_pending:false,online_jump_guard:false,online_jump_server_grounded:true,online_net_stale:false,online_combat_dead:false,current_time:10000,online_rpg_self:{level:25},online_rpg_enabled:true,online_rpg_panel:4,online_req:-1,online_user:'hero',online_pass:'pass-not-saved',online_auth_mode:0,realm_remember_ready:true,online_combat_notice:no,online_tutorial_interact:()=>false,online_portal_near:()=>-1,online_rpg_action:(action,id)=>requests.push({action,id}),online_request:(route,body)=>{requests.push({route,body});return true;},online_clear_focus:no,
 round:Math.round,power:Math.pow,ord:s=>s.charCodeAt(0),keyboard_check_pressed:()=>false,mouse_check_button_pressed:()=>clicked!==null,mb_left:1,online_typing:false,online_leave:false,online_rpg_sort:0,online_rpg_page:0,online_rpg_tab:0,online_rpg_selected:-1,online_rpg_gear:-1,online_rpg_skill:0,online_skill_tab:0,online_talent_selected:0,online_class_selected:1,online_class_confirm:false,online_combat_job:0,online_skill_table:SKILLS,online_titles:TITLES,class_names:CLASS_NAMES,class_resources:['Mana','Rage','Mana','Focus','Energy','Mana'],class_desc:['Wanderer','Warrior','Mage','Ranger','Rogue','Cleric'],class_colors:[1,2,3,4,5,6],class_weapon_ok:()=>true,item_defs:ITEMS,online_material_names:['Moss Pearl','Petal Dust','Bark Chip','Amber Wing','Mist Fur','Night Shard','Crystal Seed'],rarity_names:['Common','Uncommon','Rare','Epic','Legendary'],rarity_colors:[1,2,3,4,5],slot_names:Array.from({length:12},(_,i)=>'Slot '+i),online_combat_data:{bag:[1,2,3,4,5,6,7]},online_render_avatar:no,inv_icon:no,online_combat_assign:(slot,id)=>requests.push({slot,id}),spr_class_skill_icons:1,spr_combat_skill_icons:1,string_copy:(s,start,n)=>s.slice(start-1,start-1+n),variable_struct_exists:(s,k)=>s!=null&&Object.hasOwn(s,k),is_struct:s=>s&&typeof s==='object'&&!Array.isArray(s),is_string:s=>typeof s==='string',is_undefined:s=>s===undefined,array_length:a=>a.length,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),max:Math.max,min:Math.min,abs:Math.abs,floor:Math.floor,lerp:(a,b,t)=>a+(b-a)*t,string:String,string_length:s=>s.length,string_lower:s=>s.toLowerCase(),
 ceil:Math.ceil,array_push:(a,x)=>a.push(x),draw_sprite_stretched_ext:no,draw_set_halign:no,draw_set_valign:no,draw_text_transformed:no,draw_circle:no,draw_rectangle:no,draw_line:no,draw_set_alpha:no,fa_center:0,fa_left:0,fa_top:0,online_players:[],online_enemies:[],online_portals:[],online_self:"hero",spr_world_house_0:0,spr_world_house_1:0,spr_world_willow:0,oval:no,spr_world_lamp:0,spr_world_crystal:0,spr_world_rock:0,spr_world_bush:0,spr_world_vine:0,spr_polish_flora:0,rect:no,rgb:(...a)=>a,menu_label:(...a)=>labels.push(a[2]),front_button:no,front_hit:(x,y,w,h)=>clicked!==null&&clicked[0]>=x&&clicked[0]<x+w&&clicked[1]>=y&&clicked[1]<y+h,draw_set_color:no,draw_text_ext:no,draw_sprite_ext:no,online_combat_notice:no,spr_npc_people:1,c_white:0,
 ini_open:no,ini_close:no,ini_read_string:(s,k,d)=>ini.get(s+':'+k)??d,ini_read_real:(s,k,d)=>ini.get(s+':'+k)??d,ini_write_string:(s,k,v)=>ini.set(s+':'+k,v),ini_write_real:(s,k,v)=>ini.set(s+':'+k,v)});
for(const n of ['online_explore_reset','online_explore_snapshot','online_explore_snap','online_explore_confirm','online_explore_launch','online_explore_vertical_step','online_explore_near_npc','online_cache_near','online_shortcut_near','online_explore_interact','online_quest_list','online_quest_page_reset','online_region_click','online_local_map_draw','online_region_grid','online_explore_controls','online_panel_header','online_section','online_card','online_starter_stage','online_tutorial_lesson','online_tutorial_target','online_tutorial_hud','online_explore_draw_panel','online_explore_draw_world','online_explore_minimap','online_saved_load','online_saved_write','online_saved_accept','online_saved_clear','online_saved_signin','online_saved_forget','online_signout','online_rpg_rank','online_rpg_unlocked','online_rpg_price','online_rpg_list','online_rpg_toggle','online_rpg_controls','online_spec_ready','online_reinforce_ready','online_talent_ready','online_skill_icon','online_rpg_draw'])vm.runInContext(extract(n),c);
function reset(x,y=544,foot=0){c.online_explore_reset();c.online_explore_enabled=true;c.online_zone=0;c.online_px=x;c.online_py=y;c.online_pvy=0;c.online_foot=foot;c.online_jump_active=false;c.online_jump_pending=false;c.online_jump_guard=false;c.online_jump_server_grounded=true;}
for(let zone=0;zone<MAPS.length;zone++){const cl=MAPS[zone].climbers[0];
for(const fps of [10,15,20,30,60,120]){
 reset(cl.x);c.online_zone=zone;const p={explore:true,zone,x:cl.x,y:544,vy:0,foot:0,climb:-1,vertical:-1,move:0};
 c.online_vertical=-1;
 for(let i=0;i<60;i++)physicsStep(p,1/60);
 for(let i=0;i<fps;i++)c.online_explore_vertical_step(1/fps,c.online_px,0);
 assert.equal(c.online_py,p.y, 'climb '+fps);assert.equal(c.online_foot,1);
 c.online_vertical=1;p.vertical=1;for(let i=0;i<60;i++)physicsStep(p,1/60);for(let i=0;i<fps;i++)c.online_explore_vertical_step(1/fps,c.online_px,0);assert.equal(c.online_py,p.y);assert.equal(c.online_foot,0);
 reset(MAPS[zone].platforms[1][0]+50);c.online_zone=zone;
 assert.equal(c.online_explore_launch(),true);
 const q={explore:true,zone,x:c.online_px,y:544,vy:0,foot:0,climb:-1,vertical:0,move:0};assert.equal(jump(q),true);
 for(let i=0;i<60;i++)physicsStep(q,1/60);for(let i=0;i<fps;i++)c.online_explore_vertical_step(1/fps,c.online_px,0);assert.equal(c.online_py,q.y,'jump landing '+fps);assert.equal(c.online_foot,q.foot);
}
}
console.log('PASS: all 16 regions: client/server vertical motion parity at 10–120 FPS, ladder up/down and platform jump landing.');
c.online_explore_reset();c.online_zone=0;
const data={discovered:ZONES.map((_,i)=>i===0),landmarks:LANDMARKS.map(()=>false),caches:CACHES.map(()=>false),tutorial:"legacy",tutorialFlags:0,bind:0,quests:QUESTS.map((q,i)=>({state:i===0?1:0,count:i===0?1:0,available:q.category!=="Tutorial"})),nearStone:true,nearTrainer:false};
c.online_explore_snapshot({explorationVersion:5,exploration:data});assert.equal(c.online_quest_track,0);
for(const panel of [4,5,6]){c.online_rpg_panel=panel;c.online_npc_selected=0;c.online_explore_draw_panel();}
assert.ok(labels.includes('Quest Journal')&&labels.includes('First Steps')&&labels.includes('Waystone Network')&&labels.includes('Shadowwood'));
for(let zone=0;zone<ZONES.length;zone++){c.online_zone=zone;c.online_zone_width=ZONES[zone].width;c.online_camera=0;c.online_explore_draw_world();c.online_explore_minimap();}
for(const camp of CAMPS){c.online_zone=camp.zone;c.online_zone_width=ZONES[camp.zone].width;c.online_camera=camp.x-600;c.online_explore_draw_world();}c.online_camera=0;
c.online_zone=0;c.online_zone_width=ZONES[0].width;c.online_quest_category=3;c.online_quest_filter=0;assert.ok(c.online_quest_list().every(i=>QUESTS[i].category==='Side'));c.online_quest_category=0;
c.online_quest_page=2;c.online_rpg_panel=4;c.online_explore_draw_panel();assert.ok(c.online_quest_selected>=0);
c.online_zone=5;c.online_zone_width=ZONES[5].width;c.online_explore_data.tutorial='active';c.online_explore_data.quests[9].state=1;c.online_explore_minimap();assert.ok(labels.some(l=>l.includes('SANCTUARY')));
c.online_zone=0;
c.online_px=480;c.online_py=544;c.online_explore_interact();assert.equal(c.online_rpg_panel,5);assert.equal(c.online_npc_selected,0);
c.online_px=320;c.online_explore_interact();assert.equal(c.online_rpg_panel,6);
c.online_saved_load();assert.equal(c.online_save_login,false);c.online_save_login=true;c.online_auto_login=true;
const token='a'.repeat(64);c.online_saved_accept({rememberToken:token});assert.equal(ini.get('Login:DeviceToken'),token);assert.equal(ini.get('Login:Username'),'hero');assert.ok(![...ini.values()].includes('pass-not-saved'));
c.online_saved_load();assert.equal(c.online_auto_login,true);assert.equal(c.online_saved_signin(),true);assert.equal(requests.at(-1).route,'/remember');assert.equal(requests.at(-1).body.rememberToken,token);assert.equal(c.online_pass,'');
c.online_saved_forget();assert.equal(requests.at(-1).route,'/forget');assert.equal(ini.get('Login:DeviceToken'),'');assert.equal(c.online_auto_login,false);
assert.ok(src.includes('explorationVersion:5')&&src.includes('vertical:online_vertical')&&src.includes('remember:online_save_login&&realm_remember_ready'));
console.log('PASS: quest journal, NPC dialogue, waystone interaction, saved token persistence, opt-in auto login and forget request. No password written to local INI.');

// Render each redesigned panel and verify actual pointer actions match visible cards.
const hero={name:'Hero',job:0,level:19,gold:1000};ensureProgress(hero);
c.online_rpg_self=hero;c.online_rpg_data=rpgFrame({c:hero});c.online_explore_data.tutorial='legacy';c.online_explore_data.nearTrainer=true;c.online_zone=1;c.online_px=850;
c.online_rpg_panel=1;c.online_rpg_draw();
function click(x,y){clicked=[x,y];c.online_rpg_controls();clicked=null;}
click(365,281);assert.equal(c.online_rpg_skill,1);click(900,438);assert.deepEqual(requests.at(-1),{action:'train',id:1});
click(340,234);assert.equal(c.online_skill_tab,1);c.online_rpg_draw();click(150,310);click(900,510);assert.deepEqual(requests.at(-1),{action:'talent',id:0});
click(520,234);assert.equal(c.online_skill_tab,2);c.online_rpg_draw();click(390,300);assert.equal(c.online_class_selected,2);
let n=requests.length;click(900,510);assert.equal(requests.length,n);hero.level=20;c.online_rpg_data=rpgFrame({c:hero});
click(900,510);assert.equal(c.online_class_confirm,true);assert.equal(requests.length,n);
click(900,510);assert.deepEqual(requests.at(-1),{action:'class',id:2});
c.online_rpg_panel=2;c.online_rpg_tab=0;c.online_rpg_draw();click(145,280);assert.equal(c.online_rpg_selected,30);c.online_rpg_draw();click(690,480);assert.deepEqual(requests.at(-1),{action:'equip',id:30});
click(850,273+3*43+12);assert.equal(c.online_rpg_gear,3);c.online_rpg_draw();click(690,480);assert.deepEqual(requests.at(-1),{action:'unequip',id:3});
click(260,236);assert.equal(c.online_rpg_tab,1);click(145,280);c.online_rpg_draw();click(690,480);assert.deepEqual(requests.at(-1),{action:'use',id:80});
click(360,236);assert.equal(c.online_rpg_tab,2);c.online_rpg_draw();assert.ok(labels.includes('Moss Pearl'));
click(480,236);assert.equal(c.online_rpg_tab,3);c.online_px=480;click(145,280);c.online_rpg_draw();click(690,480);assert.equal(requests.at(-1).action,'buy');
c.online_zone=5;c.online_explore_data.tutorial='active';c.online_explore_data.quests[9]={state:1,count:2};c.online_explore_data.tutorialFlags=3;c.online_tutorial_hud();assert.equal(c.online_tutorial_target(),1030);assert.ok(labels.some(x=>x.includes('Ladder')));
c.online_explore_data.tutorialFlags=7;assert.equal(c.online_tutorial_target(),1160);
console.log('PASS: abilities, talent nodes, level-20 class confirmation, inventory grid, equipped slots, potions, materials, merchant and guided tutorial controls.');

// Diagonal ladder docking from 25 px off center, holding up+right, pausing, then stepping off.
for(let zone=0;zone<MAPS.length;zone++){
 const cl=MAPS[zone].climbers[0];reset(cl.x-25);c.online_zone=zone;c.online_vertical=-1;
 const q={explore:true,zone,x:cl.x-25,y:544,vy:0,foot:0,climb:-1,vertical:-1,move:1};
 for(let i=0;i<15;i++){if(q.climb<0)q.x+=310/60;physicsStep(q,1/60);const before=c.online_px;if(c.online_climb<0)c.online_px+=310/60;c.online_explore_vertical_step(1/60,before,1);}
 assert.equal(c.online_px,q.x);assert.equal(c.online_py,q.y);assert.equal(c.online_climb,q.climb);
 if(q.climb>=0){c.online_vertical=0;q.vertical=0;q.move=0;physicsStep(q,1/60);c.online_explore_vertical_step(1/60,c.online_px,0);assert.equal(c.online_py,q.y);}
}
c.online_explore_snapshot({explorationVersion:5,exploration:data});hero.job=1;hero.level=30;hero.tutorial={status:'graduated'};hero.rpg.spec=-1;c.online_rpg_data=rpgFrame({c:hero});c.online_zone=1;c.online_px=850;c.online_py=544;c.online_rpg_panel=1;c.online_explore_data.nearTrainer=true;
click(620,234);assert.equal(c.online_skill_tab,3);c.online_rpg_draw();click(385,290);assert.equal(c.online_spec_selection,1);
let before=requests.length;click(900,515);assert.equal(requests.length,before);click(900,515);assert.deepEqual(requests.at(-1),{action:'spec',id:1});
hero.rpg.spec=1;c.online_rpg_data=rpgFrame({c:hero});c.online_rpg_draw();click(156,410);click(900,515);assert.deepEqual(requests.at(-1),{action:'specTrain',id:0});
click(765,234);assert.equal(c.online_skill_tab,4);c.online_rpg_draw();click(380,280);click(900,515);assert.deepEqual(requests.at(-1),{action:'title',id:1});
c.online_rpg_panel=2;c.online_rpg_tab=0;c.online_px=1150;c.online_py=544;click(850,273+3*43+12);c.online_rpg_draw();click(690,524);assert.deepEqual(requests.at(-1),{action:'reinforce',id:3});
const cache=CACHES[0];c.online_zone=cache.zone;c.online_px=cache.x;c.online_py=cache.y;c.online_explore_data.caches[cache.id]=false;c.online_explore_interact();assert.deepEqual(requests.at(-1),{action:'cache',id:cache.id});c.online_explore_data.caches[cache.id]=true;const pass=SHORTCUTS[cache.id];c.online_px=pass.highX;c.online_py=pass.y;c.online_explore_interact();assert.deepEqual(requests.at(-1),{action:'shortcut',id:pass.id});
console.log('PASS: diagonal ladder docking, all specialization/title selection controls, smith reinforcement and hidden cache/passage interactions.');

c.online_zone=0;c.online_zone_width=ZONES[0].width;c.online_rpg_panel=3;c.online_atlas_detail=false;click(970,530);assert.equal(c.online_atlas_detail,true);c.online_rpg_draw();assert.ok(labels.some(x=>x.includes('Local map')));click(970,530);assert.equal(c.online_atlas_detail,false);
console.log('PASS: full local map panel, current region toggle and readable legend.');
// Exercise all new stage HUDs, minimap, atlas, props and dialogue.
for(const a of ACADEMY){
 c.online_zone=a.zone;c.online_zone_width=ZONES[a.zone].width;c.online_camera=0;c.online_px=480;c.online_py=544;
 c.online_explore_data.tutorial='active';c.online_explore_data.academyStage=a.level;c.online_explore_data.academyQuest=a.quest;
 c.online_explore_data.quests[a.quest]={state:1,count:0,available:true};c.online_explore_data.tutorialFlags=0;
 c.online_quest_track=a.quest;c.online_tutorial_hud();c.online_explore_minimap();c.online_explore_draw_world();
 c.online_rpg_panel=3;c.online_atlas_detail=false;c.online_rpg_draw();
 c.online_npc_selected=a.npc;c.online_rpg_panel=5;c.online_explore_draw_panel();
 assert.equal(c.online_tutorial_lesson(),a.quest);
}
assert.ok(labels.some(x=>x.includes('WANDERER JOURNEY  5/5')));assert.ok(labels.some(x=>x.includes('Whispering Cavern')));
console.log('PASS: all five starter-region HUDs, guiding arrows, world-map cards, local layouts, mentor dialogues, progressive lessons.');

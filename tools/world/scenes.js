// How big the scenes go on the map (build_scenes.py passes it to the studio): every compact scene ×compact, every wide
// one ×wide, and people and animals in them bigger still, in place, so they read on a phone.
export const SIZE = {compact:1.12, wide:1.35, person:1.5, animal:1.5};
// How people and animals behave on the map (iteration 6): each has acts — pieces of its clips — and the map plays them
// in a random order, each for a while (src/app/map.js); a roamer (roam: {area: [x0, z0, x1, z1]}) also walks there
// between acts. act: [name, [[clip, from, to], …], weight, [min s, max s]] ([0, 0]: once; from = to: a still frame). The farm
// animals' Idle is only a slow sway, too small to see, so they stand on one frame; sheep, pigs and the pug have no walk clip, so they hop from spot to spot (walk.hop);
// the cow and the horse walk (roam.walk: {clip:'WalkSlow'}). Wild animals have no clips and stand still.
export const ACT = (name, clips, w = 1, span = [0, 0]) => [name, clips.map(c => typeof c === 'string' ? [c, 0, 1] : c), w, span];
export const LIVE = {person:{fps:10, walk:{clip:'Walking_A'}},
  animal:{fps:8, acts:[ACT('stand', [['Idle', 0, 0]], 3, [3, 8]), ACT('hop', ['Jump'], 1)], walk:{clip:'Jump', hop:true}}};
// Mini-scene library, stage 1 (medieval village). Rendered by studio.html; tools/world/build_scenes.py turns the
// compact ones (MAP_SCENES) into map sprites. World unit = 1 CSS px of the phone map.
// x → right on screen, z → down on screen (toward the viewer, foreshortened ×0.49). y = up.
const A = '/assets-src/';
const HEX = A + 'hex/Assets/gltf/', HB = (c, n) => `${HEX}buildings/${c}/building_${n}_${c}.gltf`, HP = n => `${HEX}decoration/props/${n}.gltf`, HN = n => `${HEX}decoration/nature/${n}.gltf`;
const KF = n => `${A}k_fantasy-town-kit_2.0/Models/GLB format/${n}.glb`, KN = n => `${A}k_nature-kit/Models/GLTF format/${n}.glb`, KW = n => `${A}k_watercraft-pack/Models/GLB format/${n}.glb`;
const FO = n => `${A}forest/KayKit_Forest_Nature_Pack_1.0_FREE/Assets/gltf/${n}_Color1.gltf`, RES = n => `${A}res/KayKit_ResourceBits_1.0_FREE/Assets/gltf/${n}.gltf`;
const SNM = n => `${A}snm/glTF/${n}.gltf`, FP = n => `${A}fpm/Exports/glTF/${n}.gltf`;
// colour fitting to the map (picked on a test sheet next to KayKit, iteration 2): Craftpix props are muted and dark,
// haystacks go golden like the KayKit roofs, wood goes lighter and warmer; Ultimate Nature wheat is near black without it
const HAY = {h:.01, s:1.5, l:1.3}, WOOD = {s:1.35, l:1.2}, WHEAT = {h:.01, s:1.7, l:2};
const CPM = n => ({src:`${A}mprops/Fbx/${n}.fbx`, tex:`${A}mprops/tex.png`, adj:n.startsWith('Haystack') ? HAY : WOOD}), CPS = n => ({src:`${A}shrubs/fbx/_${n}.fbx`, tex:`${A}shrubs/texture/Ekfs_bush_map.png`});
// Quaternius farm animals are dark next to KayKit: a small lift, the near-black horse a strong one (chestnut)
const FARM_ADJ = {s:1.2, l:1.12}, HORSE_ADJ = {h:.02, s:1.6, l:2.6};
const FARM = n => ({src:`${A}farm/FBX/${n}.fbx`, matte:true, anim:{clip:'Idle', t:.1}, adj:n === 'Horse' ? HORSE_ADJ : FARM_ADJ, kind:'animal'}), WILD = n => ({src:`${A}wild/fbx/unity/${n}.fbx`, tex:`${A}wild/texture/wild_animals_map.png`, kind:'animal'});
// Farm Animals v1.1 (a .blend from the owner, exported by tools/world/blend2gltf.py): the coop, hens and ducks; vertex
// colours, no rig: the studio makes their clips itself by moving the whole bird (anim.proc 'bird' in studio.html)
const BIRD = {anim:{proc:'bird', clip:'Idle'}, live:{acts:[ACT('stand', [['Idle', 0, 0]], 2, [1, 4]), ACT('peck', ['Peck'], 4, [1, 3]), ACT('look', ['Look'], 2), ACT('hop', ['Jump'], 0)], walk:{clip:'Waddle', hop:true}}};
const FA = n => ({src:`${A}farmanimals/gltf/${n}.gltf`, matte:true}), HEN = o => ({...FA('ChickenBrown'), ...BIRD, kind:'animal', h:10, ...o}), DUCK = o => ({...FA('DuckWhite'), ...BIRD, kind:'animal', h:9, ...o});
const UNP = n => ({src:`${A}unp/FBX/${n}.fbx`, matte:true, ...(n === 'Wheat' ? {adj:WHEAT} : {})});
const CH = n => `${A}adv/KayKit_Adventurers_2.0_FREE/Characters/gltf/${n}.glb`, AN = f => `${A}anim/KayKit_Character_Animations_1.1/Animations/gltf/Rig_Medium/Rig_Medium_${f}.glb`;
const AXE = `${A}adv/KayKit_Adventurers_2.0_FREE/Assets/gltf/axe_1handed.gltf`, STAFF = `${A}adv/KayKit_Adventurers_2.0_FREE/Assets/gltf/staff.gltf`;
// villagers: KayKit Adventurers with the hero gear hidden, a work pose from KayKit Character Animations and their
// clothes recoloured to plain village colours (cloth: hue ranges of the hero's atlas → new hue, see studio.html)
const BLUE = [195, 225], TEAL = [145, 185], PURPLE = [225, 265], MAGENTA = [315, 345], STEEL = [195, 215];
const C = {
  shepherd:[{from:BLUE, to:{h:95, s:.6}}],                                   // Ranger's blue scarf → olive green
  merchant:[{from:BLUE, to:{h:2, s:1.1}}],                                   // → a red cape
  farmer:  [{from:TEAL, to:{h:36, s:.6, l:1.7}}],                            // Rogue's green tunic → ochre
  woman:   [{from:PURPLE, to:{h:355, s:2.2, l:1.35}}, {from:MAGENTA, to:{h:42, s:.9, l:1.4}}],   // rose dress, mustard apron
  feeder:  [{from:PURPLE, to:{h:95, s:1.5, l:1.35}}, {from:MAGENTA, to:{h:30, s:.5, l:1.7}}],   // green dress, beige apron
  walker:  [{from:PURPLE, to:{h:212, s:2.2, l:1.45}}, {from:MAGENTA, to:{h:30, s:.5, l:1.7}}],   // blue dress, beige apron
  miller:  [{from:STEEL, to:{h:40, s:.4, l:1.8}}],                           // Barbarian's grey-blue → floury beige
  woodcut: [{from:STEEL, to:{h:4, s:2.4, l:1.1}}],                           // → a red shirt
};
export const P = {   // anim.more: other clip files its acts and its walk come from
  woman:   (o = {}) => ({src:CH('Mage'), hide:['hat','cape'], cloth:C.woman, anim:{file:AN('General'), more:[AN('Simulation'), AN('MovementBasic')], clip:'Interact', t:.3},
             live:{acts:[ACT('pick', ['PickUp'], 2), ACT('work', ['Interact'], 2, [2, 4]), ACT('idle', ['Idle_A'], 2, [2, 5]), ACT('wave', [['Waving', 0, .6]], 0)]}, h:22, ...o}),   // picks things up, works, rests
  womanWalk:(o = {}) => ({src:CH('Mage'), hide:['hat','cape'], cloth:C.walker, anim:{file:AN('MovementBasic'), more:[AN('General'), AN('Simulation')], clip:'Walking_A', t:.3},
             live:{acts:[ACT('idle', ['Idle_A'], 3, [2, 5]), ACT('look', ['Interact'], 1), ACT('wave', ['Waving'], 1)]}, h:22, ...o}),   // strolls about the square
  feeder:  (o = {}) => ({src:CH('Mage'), hide:['hat','cape'], cloth:C.feeder, anim:{file:AN('General'), more:[AN('Simulation'), AN('MovementBasic')], clip:'Throw', t:.4},
             live:{acts:[ACT('throw', ['Throw'], 3, [1.4, 4.2]), ACT('scoop', ['PickUp'], 1), ACT('idle', ['Idle_B'], 1, [2, 4]), ACT('wave', [['Waving', 0, .6]], 0)]}, h:22, ...o}),   // scatters grain, scoops more
  man:     (o = {}) => ({src:CH('Ranger'), hide:['cape','quiver'], anim:{file:AN('General'), clip:'Idle_A', t:.2}, h:22, ...o}),
  merchant:(o = {}) => ({src:CH('Ranger'), hide:['quiver'], cloth:C.merchant, anim:{file:AN('Simulation'), more:[AN('General')], clip:'Cheering', t:0},
             live:{acts:[ACT('call', ['Cheering'], 2), ACT('wave', ['Waving'], 2), ACT('idle', ['Idle_A'], 2, [2, 5]), ACT('goods', ['Interact'], 1, [1.3, 2.6])]}, h:22, ...o}),   // calls buyers, sorts goods
  farmer:  (o = {}) => ({src:CH('Rogue'), hide:['cape'], cloth:C.farmer, anim:{file:AN('Tools'), more:[AN('Simulation'), AN('General'), AN('MovementBasic')], clip:'Digging', t:.35},
             live:{acts:[ACT('dig', ['Digging'], 3, [3, 7]), ACT('pick', ['PickUp'], 1), ACT('idle', ['Idle_A'], 1, [2, 4]), ACT('wave', [['Waving', 0, .6]], 0)]}, h:21, ...o}),
  youth:   (o = {}) => ({src:CH('Rogue'), hide:['cape'], cloth:C.farmer, anim:{file:AN('Simulation'), clip:'Waving', t:.3}, h:20, ...o}),
  sitter:  (o = {}) => ({src:CH('Rogue'), hide:['cape'], cloth:C.farmer, anim:{file:AN('Simulation'), clip:'Sit_Chair_Idle', t:.4}, h:17, ...o}),
  miller:  (o = {}) => ({src:CH('Barbarian'), hide:['bearhat'], cloth:C.miller, anim:{file:AN('General'), more:[AN('Simulation'), AN('MovementBasic')], clip:'PickUp', t:0},
             live:{acts:[ACT('lift', ['PickUp'], 3, [1.3, 4]), ACT('idle', ['Idle_A'], 1, [2, 4]), ACT('use', ['Use_Item'], 1), ACT('wave', [['Waving', 0, .6]], 0)]}, h:22, ...o}),   // carries sacks about
  woodcut: (o = {}) => ({src:CH('Barbarian'), hide:['bearhat'], cloth:C.woodcut, anim:{file:AN('Tools'), more:[AN('Simulation'), AN('General')], clip:'Chopping', t:.35},
             live:{acts:[ACT('chop', ['Chopping'], 3, [3, 8]), ACT('idle', ['Idle_A'], 1, [2, 4]), ACT('pick', ['PickUp'], 1), ACT('wave', [['Waving', 0, .6]], 0)]}, attach:[{bone:'handslotr', src:AXE}], h:22, ...o}),
  fisher:  (o = {}) => ({src:CH('Ranger'), hide:['cape','quiver'], anim:{file:AN('Tools'), more:[AN('Simulation')], clip:'Fishing_Cast', t:0},
             live:{acts:[ACT('wait', ['Fishing_Idle'], 3, [3, 9]), ACT('bite', ['Fishing_Bite', 'Fishing_Reeling'], 1), ACT('catch', ['Fishing_Catch', 'Fishing_Cast'], 1), ACT('wave', [['Waving', 0, .6]], 0)]},
             attach:[{bone:'handslotr', proc:'rod'}], h:22, ...o}),   // waits, a bite, reels in, casts again
  shepherd:(o = {}) => ({src:CH('Ranger'), hide:['cape','quiver'], cloth:C.shepherd, anim:{file:AN('Simulation'), more:[AN('General'), AN('MovementBasic')], clip:'Waving', t:0},
             live:{acts:[ACT('wave', ['Waving'], 1), ACT('idle', ['Idle_A'], 3, [2, 5])]}, attach:[{bone:'handslotr', src:STAFF}], h:22, ...o}),   // watches the flock, waves to the player
  guard:   (o = {}) => ({src:CH('Knight'), anim:{file:AN('General'), clip:'Idle_A', t:.2}, h:22, ...o}),
};
for (const k in P){ const f = P[k]; P[k] = o => ({...f(o), kind:'person'}); }   // kinds: a render can leave people or animals out
const PATH = {color:0xEFD9A0, edge:0xCFAA6E};
// Lots (src/app/world.js, LOTS): a scene of a lot is built in three steps, each a picture of its own, <name>_1 … _3.
// Items and decals say from which step they stand (default 1); the last step has them all.
const from = (step, ...items) => items.flat().map(it => ({...it, step}));
// a straight run of fence posts/rails from (x0,z0) to (x1,z1)
function fence(x0, z0, x1, z1, src = KF('fence'), seg = 16, rot0 = 90){
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / seg)), ang = Math.atan2(-(z1 - z0), x1 - x0) * 180 / Math.PI, out = [];
  for (let i = 0; i < n; i++){ const t = (i + .5) / n; out.push({src, w:L / n + .6, x:x0 + (x1 - x0) * t, z:z0 + (z1 - z0) * t, rotY:ang + rot0}); }
  return out;
}
const grid = (x0, z0, nx, nz, dx, dz, f) => { const o = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) o.push(f(x0 + i * dx + (j % 2) * dx * .5, z0 + j * dz, i, j)); return o; };
const VEG = {adj:{s:1.25, l:1.35}};   // Kenney Nature Kit is dark teal: lift it to the map's light
// a wheat field: stalks close together, each turned its own way, so it reads as a field and not as single sticks
const wheat = (x0, z0, w, d, h = 14) => grid(x0, z0, Math.round(w / 7), Math.round(d / 6), 7, 6, (x, z, i, j) => ({...UNP('Wheat'), h:h - ((i * 7 + j * 3) % 4), x, z, rotY:(i * 47 + j * 83) % 360}));
export const SCENES = [
 {name:'sc_yard_a', title:'Жилой двор · A', items:[
   {src:HB('red', 'home_A'), h:78, x:0, z:0},
   {src:HB('blue', 'well'), h:30, x:70, z:-5},
   ...fence(-82, 62, -14, 62), ...fence(18, 62, 82, 62), ...fence(-82, -28, -82, 62),
   {...CPM('Bench'), h:6, x:-48, z:32},
   {src:SNM('Flower_3_Group'), h:11, x:-30, z:50}, {src:SNM('Flower_4_Group'), h:12, x:36, z:50}, {src:SNM('Flower_3_Group'), h:10, x:-66, z:50},
   {src:HP('barrel'), h:11, x:44, z:12},
   P.woman({x:56, z:32, rotY:-25, roam:{area:[24, 18, 88, 58]}}),
   {...FARM('Pug'), h:9, x:-56, z:8, rotY:60, roam:{area:[-78, -20, -28, 44], step:10}},
   {src:FO('Tree_1_A'), h:82, x:-104, z:-34}, {src:FO('Bush_2_A'), h:18, x:94, z:46}, {src:FO('Bush_1_A'), h:16, x:-98, z:52},
 ], decals:[{type:'path', pts:[[2, 18], [4, 50], [14, 80], [34, 112]], w:12, ...PATH, taper:false}]},
 {name:'sc_yard_b', title:'Жилой двор · B (огород)', items:[
   {src:HB('blue', 'home_B'), h:84, x:-30, z:-6},
   ...grid(36, 4, 4, 3, 13, 13, (x, z) => ({src:KN('crop_carrot'), h:8, x, z, ...VEG})),
   {src:KN('crop_pumpkin'), h:7, x:92, z:30, ...VEG}, {src:KN('crop_pumpkin'), h:6, x:100, z:14, ...VEG},
   ...fence(22, -14, 110, -14), ...fence(110, -14, 110, 56),
   P.farmer({x:60, z:58, rotY:-30}),
   {...CPM('Haystack_03'), h:16, x:-86, z:24}, {...CPM('Bucket'), h:6, x:20, z:54},
   {src:FP('FarmCrate_Carrot'), h:7, x:6, z:40},
   {src:FO('Tree_2_A'), h:86, x:-98, z:-44}, {src:SNM('Flower_4_Group'), h:11, x:-60, z:48},
 ], decals:[{type:'soil', x:66, z:20, w:76, d:48, rows:3, color:0x9A6A3E, rowColor:0x6E4526, r:5}, {type:'path', pts:[[-30, 16], [-24, 50], [-10, 84]], w:12, ...PATH}]},
 {name:'sc_mill_a', title:'Мельница и поле', items:[
   {src:HB('yellow', 'windmill'), h:104, x:20, z:-10}, {src:HP('sack'), h:9, x:56, z:40},
   P.miller({x:34, z:52, rotY:-20, roam:{area:[14, 40, 64, 66]}}),
   ...from(2, wheat(-134, -2, 84, 62, 16), fence(-142, -12, -142, 66, KF('fence')), fence(-142, 66, -46, 66, KF('fence')),
     {src:HP('sack'), h:9, x:66, z:46}, {src:HP('sack'), h:8, x:60, z:30}),
   ...from(3, {src:KF('cart'), w:30, x:92, z:28, rotY:-30}, {...FARM('Horse'), h:20, x:122, z:8, rotY:-30, roam:{area:[100, -22, 128, 20], walk:{clip:'WalkSlow'}}}, {src:HP('barrel'), h:11, x:82, z:50},
     {src:FO('Bush_2_A'), h:16, x:-30, z:72}, {src:SNM('Flower_3_Group'), h:12, x:-20, z:18}, {src:SNM('Flower_4_Group'), h:12, x:-24, z:40}, {src:SNM('Flower_3_Group'), h:11, x:108, z:52}),
 ], decals:[{type:'soil', x:-94, z:28, w:96, d:72, color:0xC89A52, r:8, step:2}]},
 {name:'sc_farm_a', title:'Ферма', items:[   // its house stands where the mill does: both are the same lot
   {src:HB('yellow', 'home_A'), h:78, x:22, z:-12},
   ...fence(-126, 16, -46, 16, KF('fence')), ...fence(-46, 16, -46, 70, KF('fence')), ...fence(-126, 70, -46, 70, KF('fence')), ...fence(-126, 16, -126, 70, KF('fence')),
   {...FARM('Pig'), h:14, x:-98, z:40, rotY:-40, roam:{area:[-118, 24, -54, 64]}}, P.farmer({x:58, z:48, rotY:-30}),
   ...from(2, {...FARM('Pig'), h:14, x:-70, z:52, rotY:50, roam:{area:[-118, 24, -54, 64]}}, {...CPM('Trough'), w:20, x:-86, z:26}, {...CPM('Haystack_01'), h:22, x:-74, z:-18}, {src:HP('wheelbarrow'), h:13, x:86, z:36, rotY:20}),
   ...from(3, {...FARM('Pig'), h:11, x:-110, z:54, rotY:20, roam:{area:[-118, 24, -54, 64]}}, {...CPM('Haystack_03'), h:18, x:-48, z:-8}, {...CPM('Haystack_02'), h:20, x:-100, z:-8},
     {src:FP('FarmCrate_Apple'), h:7, x:-14, z:34}, {src:FP('Barrel_Apples'), h:11, x:-26, z:22}, {src:FO('Tree_3_A'), h:80, x:100, z:-34},
     {src:SNM('Flower_3_Group'), h:12, x:-8, z:52}, {src:SNM('Flower_4_Group'), h:12, x:104, z:50}),
 ], decals:[{type:'pad', x:-86, z:43, w:78, d:54, color:0xB58A55, r:8, th:.6}]},
 {name:'sc_pasture_a', title:'Пастбище за оградой', items:[
   ...fence(-90, -30, 90, -30, KF('fence')), ...fence(90, -30, 90, 60, KF('fence')), ...fence(-90, 60, 90, 60, KF('fence')), ...fence(-90, -30, -90, 60, KF('fence')),
   ...[[-50, 0, -40], [-20, 22, 40]].map(([x, z, rotY]) => ({...FARM('Sheep'), h:15, x, z, rotY, roam:{area:[-80, -22, 80, 52]}})),
   P.shepherd({x:-110, z:20, rotY:40}),
   ...from(2, {...FARM('Sheep'), h:15, x:20, z:-6, rotY:150, roam:{area:[-80, -22, 80, 52]}}, {...CPM('Trough'), w:22, x:-62, z:40}, {...CPM('Haystack_01'), h:22, x:112, z:16}),
   ...from(3, {...FARM('Cow'), h:20, x:50, z:30, rotY:-40, roam:{area:[-80, -22, 80, 52], walk:{clip:'WalkSlow'}}}, {src:FO('Tree_3_A'), h:84, x:108, z:-46}, {src:FO('Bush_1_A'), h:16, x:-108, z:66},
     {...CPM('Haystack_03'), h:16, x:116, z:40}, {src:SNM('Flower_3_Group'), h:12, x:-70, z:72}, {src:SNM('Flower_4_Group'), h:12, x:44, z:72}, {src:SNM('Flower_3_Group'), h:11, x:98, z:66}),
 ]},
 {name:'sc_square_a', title:'Деревенская площадь', items:[
   {src:HB('red', 'tavern'), h:86, x:-70, z:-40}, {src:HB('blue', 'home_B'), h:80, x:60, z:-50},
   {src:KF('fountain-round-detail'), w:40, x:0, z:20, adj:{s:.7, l:1.1}},
   {src:KF('stall-red'), h:28, x:-66, z:40, rotY:20}, {src:KF('stall-green'), h:28, x:72, z:30, rotY:-20},
   {src:HP('crate_long_A'), h:6, x:-46, z:60}, {src:HP('barrel'), h:10, x:-92, z:54}, {src:HP('crate_A_small'), h:8, x:96, z:50},
   P.merchant({x:-60, z:62, rotY:-10}), P.womanWalk({x:34, z:66, rotY:-60, roam:{area:[-40, 50, 92, 78]}}),   // the square is the one scene with two people; she strolls about it
   {src:KF('lantern'), h:26, x:-28, z:-8}, {src:KF('lantern'), h:26, x:36, z:-10},
 ], decals:[{type:'pad', x:0, z:16, w:220, d:110, color:0xE3CFA0, r:30, th:.5}]},
 {name:'sc_lumber_a', title:'Лесная мастерская', items:[
   {src:HB('red', 'lumbermill'), h:84, x:-20, z:-24},
   {src:RES('Wood_Log_Stack'), h:16, x:46, z:6}, {src:RES('Wood_Log_Stack'), h:14, x:64, z:24, rotY:30}, {src:RES('Wood_Planks_Stack_Medium'), h:10, x:-64, z:30},
   {src:KN('stump_round'), h:8, x:20, z:44, ...VEG}, P.woodcut({x:34, z:46, rotY:-60}),
   {src:HP('wheelbarrow'), h:13, x:-30, z:48, rotY:-30}, {src:RES('Wood_Log_A'), h:6, x:4, z:58, rotY:20},
   {src:FO('Tree_4_A'), h:80, x:100, z:-40}, {src:FO('Tree_4_B'), h:72, x:-96, z:-50}, {src:HN('tree_single_B'), h:56, x:112, z:20},
 ], decals:[{type:'pad', x:6, z:30, w:150, d:60, color:0xC9A06A, r:20, th:.5}]},
 {name:'sc_fish_a', title:'Рыбацкий уголок', river:true, items:[
   ...[0, 1, 2, 3, 4].map(i => ({src:KF('planks'), w:24, x:4, z:20 + i * 12, rotY:0})),
   ...[[-8, 44], [16, 44], [-8, 74], [16, 74]].map(([x, z]) => ({src:KF('poles'), h:9, x, z, y:-5})),
   P.fisher({x:10, z:70, rotY:-45}),
   {src:FP('Bucket_Wooden_1'), h:6, x:-4, z:58}, {src:HP('crate_A_small'), h:7, x:-14, z:14},
   {src:KW('boat-row-small'), w:34, x:-36, z:80, rotY:30, y:-1},
   {src:HN('waterplant_C'), h:12, x:48, z:44}, {src:HN('waterplant_B'), h:10, x:-46, z:46},
   {src:FO('Rock_1_A'), h:9, x:-52, z:24}, {src:FO('Bush_1_A'), h:15, x:-64, z:0}, {src:FO('Tree_1_B'), h:72, x:54, z:-24},
 ]},
 {name:'sc_coop_a', title:'Курятник', items:[   // the same lot as the pasture
   {...FA('CoopBldg'), h:52, x:-48, z:-22, rotY:-120},
   ...fence(-8, -8, 88, -8, KF('fence')), ...fence(88, -8, 88, 56, KF('fence')), ...fence(-8, 56, 88, 56, KF('fence')), ...fence(-8, 24, -8, 56, KF('fence')),
   ...[[20, 16, -60], [44, 34, 30], [64, 12, 200]].map(([x, z, rotY]) => HEN({x, z, rotY, roam:{area:[2, 0, 80, 48], step:9}})),
   P.feeder({x:-24, z:26, rotY:70}),
   ...from(2, [[74, 38, -120], [34, 4, 90]].map(([x, z, rotY]) => HEN({x, z, rotY, roam:{area:[2, 0, 80, 48], step:9}})), {...CPM('Trough'), w:18, x:58, z:26}, {src:HP('sack'), h:9, x:-34, z:46}, {...CPM('Haystack_03'), h:18, x:-96, z:-12}),
   ...from(3, DUCK({x:-84, z:26, rotY:40, roam:{area:[-104, 14, -56, 52], step:9}}), DUCK({x:-68, z:40, rotY:80, roam:{area:[-104, 14, -56, 52], step:9}}), {...CPM('Bucket'), h:6, x:-20, z:52},
     {src:FO('Tree_2_A'), h:80, x:110, z:-40}, {src:FO('Bush_1_A'), h:15, x:-112, z:56}, {src:SNM('Flower_3_Group'), h:12, x:-52, z:66}, {src:SNM('Flower_4_Group'), h:12, x:40, z:68}, {src:SNM('Flower_3_Group'), h:11, x:102, z:52}),
 ], decals:[{type:'pad', x:40, z:24, w:98, d:66, color:0xB58A55, r:8, th:.6}]},
 {name:'sc_nature_a', title:'Лесная поляна', items:[
   {src:FO('Tree_1_A'), h:86, x:-60, z:-30}, {src:FO('Tree_2_B'), h:80, x:10, z:-46}, {src:FO('Tree_3_A'), h:78, x:76, z:-20},
   {src:FO('Bush_1_A'), h:16, x:-96, z:20}, {src:FO('Bush_4_A'), h:14, x:96, z:36},
   {...WILD('deer_2'), h:22, x:-6, z:20, rotY:-40}, {...WILD('rabbit'), h:8, x:44, z:46, rotY:40},
   {src:SNM('Flower_3_Group'), h:10, x:-40, z:44}, {src:SNM('Flower_4_Group'), h:11, x:24, z:60}, {src:SNM('Mushroom_Common'), h:7, x:-72, z:6},
   {src:FO('Rock_1_A'), h:10, x:60, z:12},
 ]},
 {name:'sc_nature_b', title:'Опушка с лисой', items:[
   {src:FO('Tree_4_A'), h:80, x:-50, z:-30}, {src:HN('tree_single_B'), h:58, x:30, z:-40},
   {src:KN('stump_round'), h:8, x:-10, z:20, ...VEG}, {...WILD('fox'), h:9, x:24, z:30, rotY:-30}, {...WILD('hedhog'), h:6, x:-40, z:40, rotY:-30},
   {src:SNM('Bush_Common_Flowers'), h:16, x:60, z:10}, {src:SNM('Mushroom_Laetiporus'), h:6, x:-30, z:10}, {src:SNM('Flower_4_Group'), h:10, x:6, z:52},
 ]},
];
// Compact versions for the phone map (≈160×130 CSS px): same assets, fewer pieces. Paths to the road are drawn
// by the map itself, so a scene only says where its door is (door: [x, z]).
const W8 = (x, z, nx, nz) => wheat(x - 4, z - 4, nx * 13, nz * 12);
export const MAP_SCENES = [
 {name:'m_pasture', door:[0, 40], items:[
   ...fence(-58, -22, 58, -22), ...fence(58, -22, 58, 34), ...fence(-58, 34, 58, 34), ...fence(-58, -22, -58, 34),
   ...[[-30, -2, -40], [-6, 18, 40]].map(([x, z, rotY]) => ({...FARM('Sheep'), h:14, x, z, rotY, roam:{area:[-46, -6, 46, 26]}})),
   P.shepherd({x:-74, z:16, rotY:40}),
   ...from(2, {...FARM('Sheep'), h:14, x:18, z:-8, rotY:150, roam:{area:[-46, -6, 46, 26]}}, {...CPM('Trough'), w:18, x:-38, z:24}, {...CPM('Haystack_01'), h:20, x:76, z:-6}),
   ...from(3, {...FARM('Cow'), h:19, x:40, z:18, rotY:-40, roam:{area:[-46, -6, 46, 22], walk:{clip:'WalkSlow'}}}, {...CPM('Haystack_03'), h:15, x:84, z:12},
     {src:SNM('Flower_3_Group'), h:12, x:-50, z:44}, {src:SNM('Flower_4_Group'), h:12, x:34, z:44}, {src:SNM('Flower_3_Group'), h:11, x:70, z:32}, {src:FO('Bush_1_A'), h:14, x:-76, z:-14})]},
 {name:'m_coop', door:[0, 40], items:[
   {...FA('CoopBldg'), h:46, x:-44, z:-8, rotY:-120},
   ...fence(-6, -14, 60, -14, KF('fence')), ...fence(60, -14, 60, 34, KF('fence')), ...fence(-6, 34, 60, 34, KF('fence')), ...fence(-6, 14, -6, 34, KF('fence')),
   ...[[14, 4, -60], [38, 18, 30]].map(([x, z, rotY]) => HEN({x, z, rotY, roam:{area:[2, -6, 52, 26], step:8}})),
   P.feeder({x:-20, z:24, rotY:70}),
   ...from(2, [[46, -2, 200], [22, 22, 100]].map(([x, z, rotY]) => HEN({x, z, rotY, roam:{area:[2, -6, 52, 26], step:8}})), {...CPM('Trough'), w:16, x:30, z:8}, {src:HP('sack'), h:9, x:-34, z:34}, {...CPM('Haystack_01'), h:19, x:78, z:-6}),
   ...from(3, DUCK({x:-70, z:26, rotY:40}), DUCK({x:-58, z:36, rotY:80}), {...CPM('Bucket'), h:6, x:-16, z:40}, {...CPM('Haystack_03'), h:15, x:84, z:12},
     {src:SNM('Flower_3_Group'), h:12, x:-46, z:46}, {src:SNM('Flower_4_Group'), h:12, x:34, z:44}, {src:SNM('Flower_3_Group'), h:11, x:70, z:32}, {src:FO('Bush_1_A'), h:14, x:-78, z:2})],
   decals:[{type:'pad', x:27, z:10, w:68, d:50, color:0xB58A55, r:6, th:.6}]},
 {name:'m_mill', door:[4, 20], items:[
   {src:HB('yellow', 'windmill'), h:100, x:0, z:-6}, {src:HP('sack'), h:9, x:38, z:28},
   P.miller({x:16, z:46, rotY:-20}),
   ...from(2, W8(-112, 4, 5, 4), {src:HP('sack'), h:8, x:48, z:36}),
   ...from(3, {src:HP('barrel'), h:10, x:30, z:42}, {src:KF('cart'), w:26, x:56, z:12, rotY:-30}, {src:SNM('Flower_3_Group'), h:12, x:-40, z:44}, {src:SNM('Flower_4_Group'), h:12, x:-40, z:12}, {src:SNM('Flower_3_Group'), h:11, x:58, z:48})],
   decals:[{type:'soil', x:-86, z:22, w:76, d:58, color:0xC89A52, r:8, step:2}]},
 {name:'m_farm', door:[4, 20], items:[
   {src:HB('yellow', 'home_A'), h:76, x:0, z:-6},
   ...fence(-116, -2, -56, -2, KF('fence')), ...fence(-56, -2, -56, 44, KF('fence')), ...fence(-116, 44, -56, 44, KF('fence')), ...fence(-116, -2, -116, 44, KF('fence')),
   {...FARM('Pig'), h:13, x:-92, z:18, rotY:-40, roam:{area:[-108, 6, -64, 38]}}, P.farmer({x:26, z:42, rotY:-30}),
   ...from(2, {...FARM('Pig'), h:13, x:-74, z:28, rotY:50, roam:{area:[-108, 6, -64, 38]}}, {...CPM('Trough'), w:16, x:-88, z:6}, {src:HP('wheelbarrow'), h:12, x:50, z:22, rotY:20}, {...CPM('Haystack_01'), h:19, x:-62, z:-20}),
   ...from(3, {src:FP('FarmCrate_Apple'), h:7, x:-28, z:36}, {src:FP('Barrel_Apples'), h:11, x:-36, z:24}, {...CPM('Haystack_03'), h:15, x:-84, z:-20},
     {src:SNM('Flower_3_Group'), h:12, x:-14, z:48}, {src:SNM('Flower_4_Group'), h:12, x:44, z:48}, {src:SNM('Flower_3_Group'), h:11, x:58, z:40})],
   decals:[{type:'pad', x:-86, z:21, w:62, d:48, color:0xB58A55, r:7, th:.6}]},
 {name:'m_fish', door:[4, 10], wet:[[4, 66], [-36, 84]], items:[
   ...[0, 1, 2, 3, 4].map(i => ({src:KF('planks'), w:24, x:4, z:20 + i * 12, rotY:0})),
   ...[[-8, 44], [16, 44], [-8, 74], [16, 74]].map(([x, z]) => ({src:KF('poles'), h:9, x, z, y:-5})),
   P.fisher({x:10, z:70, rotY:-45}), {src:FP('Bucket_Wooden_1'), h:6, x:-4, z:58}, {src:HP('crate_A_small'), h:7, x:-14, z:14},
   {src:KW('boat-row-small'), w:34, x:-36, z:84, rotY:30, y:-1}, {src:HN('waterplant_C'), h:12, x:40, z:40}, {src:FO('Bush_1_A'), h:15, x:-40, z:4}]},
 {name:'m_square', door:[-20, 6], items:[
   {src:HB('red', 'tavern'), h:84, x:-20, z:-24}, {src:KF('fountain-round-detail'), w:32, x:36, z:30, adj:{s:.7, l:1.1}},
   {src:KF('stall-red'), h:26, x:-56, z:38, rotY:20}, {src:HP('crate_long_A'), h:6, x:-36, z:56}, {src:HP('barrel'), h:10, x:58, z:-2},
   P.merchant({x:-50, z:56, rotY:-10}), {src:KF('lantern'), h:24, x:14, z:2}],
   decals:[{type:'pad', x:-2, z:30, w:150, d:84, color:0xE3CFA0, r:26, th:.5}]},
 {name:'m_yard_a', door:[2, 20], items:[
   {src:HB('red', 'home_A'), h:76, x:0, z:0}, {src:HB('blue', 'well'), h:28, x:50, z:-6},
   ...fence(-60, -24, -60, 48), ...fence(-60, 48, -16, 48),
   {...CPM('Bench'), h:6, x:-38, z:28}, {src:SNM('Flower_3_Group'), h:11, x:-26, z:40}, {src:SNM('Flower_4_Group'), h:12, x:30, z:44}, {src:HP('barrel'), h:10, x:36, z:10},
   P.woman({x:48, z:30, rotY:-25, roam:{area:[22, 16, 72, 56]}}), {...FARM('Pug'), h:9, x:-12, z:40, rotY:60, roam:{area:[-46, 28, 46, 58], step:10}}]},
 {name:'m_yard_b', door:[0, 22], items:[
   {src:HB('blue', 'home_B'), h:80, x:0, z:0},
   ...grid(36, -40, 3, 3, 13, 11, (x, z) => ({src:KN('crop_carrot'), h:8, x, z, ...VEG})),
   P.farmer({x:58, z:4, rotY:-40}), {src:FP('FarmCrate_Carrot'), h:7, x:34, z:16}, {...CPM('Bucket'), h:6, x:-26, z:30}, {src:SNM('Flower_4_Group'), h:11, x:-34, z:18}],
   decals:[{type:'soil', x:50, z:-28, w:46, d:38, rows:3, color:0x9A6A3E, rowColor:0x6E4526, r:5}]},
 {name:'m_lumber', door:[-4, 14], items:[
   {src:HB('red', 'lumbermill'), h:82, x:-10, z:-18},
   {src:RES('Wood_Log_Stack'), h:15, x:44, z:6}, {src:RES('Wood_Log_Stack'), h:13, x:58, z:24, rotY:30},
   {src:KN('stump_round'), h:8, x:14, z:42, ...VEG}, P.woodcut({x:28, z:44, rotY:-60}),
   {src:HP('wheelbarrow'), h:12, x:-38, z:38, rotY:-30}, {src:RES('Wood_Log_A'), h:6, x:-6, z:56, rotY:20}],
   decals:[{type:'pad', x:6, z:30, w:120, d:52, color:0xC9A06A, r:18, th:.5}]},
];
// Wide versions for maps 600 px and wider (the map picks <name>_wide there): the full scenes above, without their
// drawn paths (the map draws the path to the road from the door). glade and edge exist only wide: on a phone
// there is no room, and the map's own trees already make the quiet stretches between scenes.
const WIDE = {
  pasture:['sc_pasture_a', [0, 60]], coop:['sc_coop_a', [0, 60]], mill:['sc_mill_a', [22, 22]], farm:['sc_farm_a', [22, 22]], fish:['sc_fish_a', [4, 10], [[4, 66], [-36, 80]]],
  yard_a:['sc_yard_a', [2, 18]], square:['sc_square_a', [0, 70]], yard_b:['sc_yard_b', [-30, 16]], lumber:['sc_lumber_a', [-14, 4]],
  glade:['sc_nature_a'], edge:['sc_nature_b'],
};
for (const [k, [src, door, wet]] of Object.entries(WIDE)){
  const S = SCENES.find(s => s.name === src);
  MAP_SCENES.push({name:'w_' + k, door, wet, items:S.items, decals:(S.decals || []).filter(d => d.type !== 'path')});
}
// Before a lot is built, those who want to live there camp on it: a tent, planks for the building and the people, waiting (no work yet).
const waits = {live:{acts:[ACT('idle', ['Idle_A'], 4, [2, 5]), ACT('wave', [['Waving', 0, .6]], 1)]}};
const waiting = (who, o) => { const p = P[who](o); return {...p, anim:{...p.anim, more:[...new Set([AN('General'), AN('Simulation'), ...(p.anim.more || [])])].filter(f => f !== p.anim.file)}, attach:undefined, ...waits}; };
for (const [name, a, b] of [['camp_pen', 'shepherd', 'feeder'], ['camp_field', 'miller', 'farmer']]) for (const k of ['m_', 'w_'])
  MAP_SCENES.push({name:k + name, door:null, items:[
    {src:HP('tent'), h:36, x:0, z:-14, rotY:0}, {src:RES('Wood_Planks_Stack_Medium'), h:9, x:2, z:22, rotY:12}, {src:HP('crate_A_small'), h:8, x:30, z:-6}, {src:HP('sack'), h:8, x:-30, z:-4},
    waiting(a, {x:-30, z:22, rotY:28}), waiting(b, {x:34, z:24, rotY:-20})]});
// The steps of a lot's scenes become scenes of their own.
const STEPPED = ['pasture', 'coop', 'mill', 'farm'];
for (const S of MAP_SCENES.filter(s => STEPPED.includes(s.name.slice(2)))){
  const upTo = (L, n) => (L || []).filter(q => (q.step || 1) <= n);
  MAP_SCENES.splice(MAP_SCENES.indexOf(S), 1, ...[1, 2, 3].map(n => ({...S, name:`${S.name}_${n}`, items:upTo(S.items, n), decals:upTo(S.decals, n)})));
}
// Moving bits of the KayKit buildings (iteration 5), added to every item of that model: spin — a flat part the map
// turns (node name, its axle in the node's own axes), smoke — chimney tops in the model's own units (found from the
// meshes: the highest small column of home_A and home_B; tavern and lumbermill have no chimney).
const BFX = {windmill:{spin:{node:'fan', axis:[0, 0, 1]}}, home_A:{smoke:[[0, .95, -.35]]}, home_B:{smoke:[[.14, 1.3, -.42]]}};
for (const S of [...SCENES, ...MAP_SCENES]) for (const it of S.items){
  const m = /building_(\w+?)_(red|blue|yellow|green)\.gltf$/.exec(it.src || ''); if (m && BFX[m[1]]) Object.assign(it, BFX[m[1]]);
}

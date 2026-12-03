/* «Под клетками» — regions of the map: which mini-scenes stand along which levels.
   A scene is a pre-rendered sprite (tools/world/scenes.js → build_scenes.py → src/app/scene-data.js). Here a region
   only lists its scenes in order, each with the global levels it belongs beside; the map finds the room itself
   (src/app/map.js, placeScenes): clear of the road, the river and the level buttons, then a path from the door to
   the road. Chapters without a region keep the old single buildings. */
export const REGIONS = [
  // Chapter 1, the village, from the edge of the fields up to the forest of chapter 2
  {chapter:0, scenes:[
    {name:'pasture', levels:[1, 2]},
    {name:'mill', levels:[3, 4]},
    {name:'fish', levels:[5, 6], at:'bank'},   // a pier: its wet points stand in the river
    {name:'yard_a', levels:[6, 7]},
    {name:'square', levels:[8, 9]},
    {name:'yard_b', levels:[10, 11]},
    {name:'lumber', levels:[12, 13]},
  ]},
];

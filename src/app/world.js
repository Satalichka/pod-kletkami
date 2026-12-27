/* «Под клетками» — regions of the map: which mini-scenes stand along which levels, the lots the player builds on, the letters.
   A scene is a pre-rendered sprite (tools/world/scenes.js → build_scenes.py → src/app/scene-data.js). Here a region
   only lists its scenes in order, each with the global levels it belongs beside; the map finds the room itself
   (src/app/map.js, placeScenes): clear of the road, the river and the level buttons, then a path from the door to
   the road. On maps 600 px and wider a scene uses its fuller <name>_wide version when there is one.
   Chapters without a region keep the old single buildings. */
export const REGIONS = [
  // Chapter 1, the village, from the edge of the fields up to the forest of chapter 2
  {chapter:0, scenes:[
    {lot:'pen', levels:[1, 2]},
    {lot:'field', levels:[3, 4]},
    {name:'fish', levels:[5, 6], at:'bank'},   // a pier: its wet points stand in the river
    {name:'yard_a', levels:[6, 7]},
    {name:'square', levels:[8, 9]},
    {name:'yard_b', levels:[10, 11]},
    {name:'lumber', levels:[12, 13]},
    // only on wide maps (600 px and up), placed after the rest: two quiet stretches of nature
    {name:'glade', levels:[4, 6], minW:600},
    {name:'edge', levels:[9, 11], minW:600},
  ]},
];
/* Lots (META.md, 3): places the player builds on. Under a blot until its level (after: a level of chapter 1) is done;
   then those who would live there camp on it (camp, a scene) and the player picks one of the variants. A variant is a
   scene in three steps (<scene>_1 … _3). who and says: its people — before (at the camp), then after each step; a phrase
   is at most 12 words and tells only what the step really adds. The room a lot takes on the map fits every variant and step. */
export const LOTS = {
  pen:{after:1, camp:'camp_pen', variants:{
    sheep:{scene:'pasture', name:'Овцы', place:'Пастбище', who:'Тимоша', says:['Мне бы луг для овец…', 'Овцы уже гуляют. Спасибо!', 'Сено есть, овцы довольны.', 'Теперь и корова пришла!']},
    hens:{scene:'coop', name:'Куры', place:'Курятник', who:'Дуня', says:['А мне дворик для кур!', 'Куры на месте. Будут яйца!', 'Несушек стало больше!', 'Даже утки прибежали!']},
  }},
  field:{after:3, camp:'camp_field', variants:{
    mill:{scene:'mill', name:'Мельница', place:'Мельница', who:'Прохор', says:['Ветер тут хороший. Мельницу бы!', 'Крылья крутятся! Будет мука.', 'Пшеница поднялась!', 'Телега готова, повезём муку!']},
    farm:{scene:'farm', name:'Ферма', place:'Ферма', who:'Федя', says:['А я бы завёл ферму…', 'Поросёнок уже осмотрелся.', 'Вдвоём поросятам веселее!', 'Яблок на всю деревню!']},
  }},
};
export const LOT_STEPS = 3;
// The artist's letters, on the back of a chapter's twelve pictures (screens.js, openChapterDone): up to 35 words each.
export const LETTERS = {
  0:'Сегодня нарисовала утро. Пастух ворчит, что мало облаков. Завтра добавлю. И ещё: в чернильнице кто-то шевелится.',
};

import re
f = 'pod-kletkami.html'
s = open(f, encoding='utf-8').read()

def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:90], s.count(a))
    s = s.replace(a, b)

def cut(a, b, keep_b=True):
    """remove from marker a up to marker b (b kept)"""
    global s
    i = s.index(a); j = s.index(b, i)
    s = s[:i] + (s[j:] if keep_b else s[j + len(b):])

def drop_line(sub):
    """remove every whole line that contains sub"""
    global s
    lines = s.split('\n'); n0 = len(lines)
    lines = [l for l in lines if sub not in l]
    assert len(lines) < n0, sub
    s = '\n'.join(lines)

# ---------------------------------------------------------------- 1. rules that change what a number means: gone
cut('// Chapter rules. A "cross" number', 'function computeAdj(){')
rep('function computeAdj(){ for (let i = 0; i < G.N; i++){ let n = 0; for (const y of G.nb[i]) n += G.mine[y]; G.adj[i] = n; } }',
    'function computeAdj(){ for (let i = 0; i < G.N; i++){ let n = 0; for (const y of NB[i]) n += G.mine[y]; G.adj[i] = n; } }')
rep('const {N, M, cols, rows, adj, nb, leaf} = G, k = new Int8Array(N);', 'const {N, M, cols, rows, adj} = G, nb = NB, k = new Int8Array(N);')
rep("if (k[i] !== 1 || !adj[i] || leaf[i]) continue;", "if (k[i] !== 1 || !adj[i]) continue;")
rep('const {N, cols, rows, nb, leaf} = G, k = new Int8Array(N);', 'const {N, cols, rows} = G, nb = NB, k = new Int8Array(N);')
rep("if (k[i] !== 1 || !G.adj[i] || leaf[i]) continue;", "if (k[i] !== 1 || !G.adj[i]) continue;")
rep("pickCross(first); computeAdj(); pickLeaves(safe);", "computeAdj();")
rep("best = {mine:G.mine.slice(), cross:G.cross.slice(), leaf:G.leaf.slice()};", "best = G.mine.slice();")
rep("if (best){ G.mine.set(best.mine); setCross(best.cross); computeAdj(); G.leaf.set(best.leaf); G.adv = bestAdv; return true; }",
    "if (best){ G.mine.set(best); computeAdj(); G.adv = bestAdv; return true; }")
rep("       leaf:new Uint8Array(N), cross:new Uint8Array(N), nb:null, given:new Set(),", "       given:new Set(),")
rep("buildNeighbors(cfg.rows, cfg.cols); G.nb = NB;", "buildNeighbors(cfg.rows, cfg.cols);")
rep("""  const leaf = s === 1 && G.leaf[i], num = s === 1 && G.adj[i] > 0 && !leaf;
  el.classList.toggle('num', num);
  el.classList.toggle('leaf', !!leaf);
  el.classList.toggle('cross', num && !!G.cross[i]);
""", """  el.classList.toggle('num', s === 1 && G.adj[i] > 0);
""")
rep("""  if (leaf) el.innerHTML = `<span class="ic">${I.leaf}</span>`;
  else if (s === 1)""", "  if (s === 1)")
rep("if (G.leaf[i] || G.tut) return;", "if (G.tut) return;")
rep("if (G.st[i] !== 1 || !G.adj[i] || G.leaf[i]) continue;", "if (G.st[i] !== 1 || !G.adj[i]) continue;", n=s.count("if (G.st[i] !== 1 || !G.adj[i] || G.leaf[i]) continue;"))
s = s.replace('G.nb[', 'NB[')
drop_line('.cell.open.cross{')
drop_line('.cell.leaf .ic{')
drop_line('I.leaf = `')
drop_line('<linearGradient id="gLeaf"')
# daily: always classic rules
cut("const RULE_TEXT = {", "/* Boosters before a level.")
rep("const DAILY_RULES = ['', 'leaves', 'cross'];\n", "")
drop_line("function dailyRule(dk){")
rep("const dow = (dateOf(dk).getDay() + 6) % 7, rule = dailyRule(dk);", "const dow = (dateOf(dk).getDay() + 6) % 7;")
rep("free:1, hearts:dow <= 1 ? 3 : 2, leaves:rule === 'leaves' ? .055 : 0, cross:rule === 'cross' ? .14 : 0};", "free:1, hearts:dow <= 1 ? 3 : 2};")
rep("""      <div class="cupbox"><small>Кубки месяца</small><div class="cups">${cupsHTML}</div></div>
      <div class="rule"><b class="drule"></b><span class="dtext"></span></div>`,""", """      <div class="cupbox"><small>Кубки месяца</small><div class="cups">${cupsHTML}</div></div>`,""")
rep("""    sel = dk; const rule = dailyRule(dk), st = +daily[dk] || 0;
    p.querySelectorAll('.day').forEach(b => b.classList.toggle('sel', b.dataset.d === dk));
    p.querySelector('.drule').textContent = `${dk === today ? 'Сегодня' : dayTitle(dk)}: ${RULE_NAME[rule].toLowerCase()}`;
    p.querySelector('.dtext').textContent = rule ? RULE_TEXT[rule] : 'Классическое поле без сюрпризов. Чем ближе к воскресенью, тем сложнее.';
""", """    sel = dk; const st = +daily[dk] || 0;
    p.querySelectorAll('.day').forEach(b => b.classList.toggle('sel', b.dataset.d === dk));
""")
rep("""  '1-1':'Листья. Некоторые цифры прикрыты листом, их не видно. Опирайтесь на соседние цифры. Жизней теперь две.',
""", "")
rep(""",
  '2-1':'Цифры-крестики. Цифра с крестиком считает кляксы только в четырёх клетках: сверху, снизу, слева и справа.'""", "")
rep("'0-4':'Колец больше нет: момент, когда можно открыть соседей, замечайте сами. Перед уровнем можно взять бонусы, а за победы подряд они бесплатные.'",
    "'0-4':'Колец больше нет: когда вокруг цифры отмечены все кляксы, замечайте сами.'")
rep("'0-6':'Первый сложный уровень. Одной цифры здесь не хватит: если у двойки и единицы общие клетки, вторая клякса двойки там, куда единица не смотрит.'",
    "'0-6':'Одной цифры здесь мало. Сравнивайте соседние цифры: у них общие клетки.'")
rep("'0-8':'Цифры больше не гаснут, бесплатная подсказка одна. Под клетками всё чаще прячутся монетки.'", "'0-8':'Цифры больше не гаснут.'")
rep("'1-7':'Бесплатных подсказок больше нет. Их можно купить за монеты.'", "'2-1':'Бесплатных подсказок больше нет.'")

# ---------------------------------------------------------------- 2. one difficulty curve across chapters, continuous numbering
rep("""  [[11,13],[11,13],[11,14],[12,14],[12,14],[12,15],[12,15],[13,15],[13,16],[13,16],[13,16],[13,17]],
  [[13,16],[14,16],[14,16],[14,17],[14,17],[15,17],[15,18],[15,18],[15,18],[16,18],[16,19],[16,20]]""",
"""  [[12,13],[12,14],[12,14],[12,14],[12,15],[12,15],[13,15],[13,15],[13,16],[13,16],[13,16],[13,17]],
  [[13,17],[14,17],[14,17],[14,17],[14,17],[15,17],[15,18],[15,18],[15,18],[16,18],[16,19],[16,20]]""")
a = s.index('function levelCfg(ch, lvl){'); b = s.index('// On small screens shrink the board', a)
s = s[:a] + """// Level number across the whole map: chapter 2 starts at 13, chapter 3 at 25.
const gnum = (ch, lvl) => ch * LEVELS + lvl;
// One difficulty curve over all 36 levels: a new chapter continues where the last one ended, it never resets.
// Base density and the number of required deductions only grow; hard levels add a spike on top.
function levelCfg(ch, lvl){
  const g = gnum(ch, lvl), [cols, rows] = SIZES[ch][lvl - 1], tier = TIERS[ch][lvl] || 0;
  const dens = (g <= LEVELS ? .12 + .045 * (g - 1) / (LEVELS - 1) : .165 + .05 * (g - LEVELS) / (LEVELS * 2)) + tier * .012;
  const c = {cols, rows, tier, mines:Math.round(cols * rows * dens), maxAdv:99, rings:false, fade:false};
  if (g <= LEVELS){
    c.minAdv = g <= 5 ? 0 : g <= 9 ? 1 : 2; c.maxAdv = g <= 3 ? 0 : 99;
    c.rings = g <= 3; c.fade = g <= 7; c.free = g <= 3 ? 3 : g <= 7 ? 2 : 1; c.hearts = 3;
  } else { c.minAdv = 3 + Math.round((g - LEVELS - 1) / (LEVELS * 2 - 1) * 7); c.free = g <= LEVELS + 6 ? 1 : 0; c.hearts = 2; }
  c.minAdv += tier * 2;
  fitToScreen(c, dens);
  c.reward = 20 + [0, 10, 25][tier];
  return c;
}
""" + s[b:]
rep("title:`Уровень ${lvl}`, fresh:!isDone(ch, lvl), boost});", "title:`Уровень ${gnum(ch, lvl)}`, fresh:!isDone(ch, lvl), boost});")
rep("`Сначала пройдите уровень ${lvl - 1}`", "`Сначала пройдите уровень ${gnum(ch, lvl) - 1}`")
rep("title:`Уровень ${lvl}`, tier:cfg.tier, sub:tierSub(cfg.tier),", "title:`Уровень ${gnum(ch, lvl)}`, tier:cfg.tier, sub:tierSub(cfg.tier),")
rep("`<span class=\"num\">${l}</span>`", "`<span class=\"num\">${gnum(ch, l)}</span>`")
rep("cta.textContent = `Уровень ${cur.lvl}`;", "cta.textContent = `Уровень ${gnum(cur.ch, cur.lvl)}`;")
rep("`<div class=\"gpic empty\"><span>${l}</span></div>`", "`<div class=\"gpic empty\"><span>${gnum(tab, l)}</span></div>`")
rep("title: isDay ? `Картина дня` : `Уровень ${src.lvl}`,", "title: isDay ? `Картина дня` : `Уровень ${gnum(src.ch, src.lvl)}`,")

# ---------------------------------------------------------------- 3. hard-level label lives on the plate, not across the title band
rep("<div class=\"ptitle\"><b>${title}</b>${sub ? `<span class=\"tier\">${sub}</span>` : ''}</div>\n    <div class=\"pinner\">${html ? `<div class=\"pbody\">${html}</div>` : ''}",
    "<div class=\"ptitle\"><b>${title}</b></div>\n    <div class=\"pinner\">${sub ? `<span class=\"tier\">${sub}</span>` : ''}${html ? `<div class=\"pbody\">${html}</div>` : ''}")

# ---------------------------------------------------------------- 4. streak: a picture, not a sentence
a = s.index('// Streak meter: three steps'); b = s.index('function openLevel(ch, lvl){')
s = s[:a] + """// Streak meter: a flame and three booster icons; each win in a row lights the next one, a lit booster is free.
function streakHTML(fresh = -1){
  const steps = STREAK_STEPS.map((n, k) => `<span class="sstep${streak >= n ? ' on' : ''}${k === fresh ? ' new' : ''}">${boostIcon(BOOSTERS[k].id)}</span>`).join('<i></i>');
  return `<div class="streak${streak ? ' hot' : ''}" aria-label="Победы подряд: ${streak}">${I.flame}<b>${streak}</b><span class="ssteps">${steps}</span></div>`;
}
""" + s[b:]
rep("<span class=\"bp\">${free.includes(b.id) ? 'Бесплатно' : `${coinIc}${b.price}`}</span>", "<span class=\"bp\">${free.includes(b.id) ? I.flame : `${coinIc}${b.price}`}</span>")
rep("""</button>`).join('')}</div>
        <p class="bdesc">Бонусы помогают на старте уровня</p></div>` : ''}`,""", """</button>`).join('')}</div></div>` : ''}`,""")
rep("const play = p.querySelector('.pactions .btn.primary'), desc = p.querySelector('.bdesc');", "const play = p.querySelector('.pactions .btn.primary');")
rep("""    if (free.includes(b.id)){ desc.textContent = `${b.desc}. Бесплатно за победы подряд`; return; }
    if (!picked.has(b.id) && el.classList.contains('poor')){ desc.textContent = `Не хватает монет на «${b.name}»`; sNudge(); return; }
    sClick(); picked.has(b.id) ? picked.delete(b.id) : picked.add(b.id);
    desc.textContent = picked.has(b.id) ? b.desc : 'Бонусы помогают на старте уровня';
""", """    if (free.includes(b.id)) return;
    if (!picked.has(b.id) && el.classList.contains('poor')){ sNudge(); el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); return; }
    sClick(); picked.has(b.id) ? picked.delete(b.id) : picked.add(b.id);
""")

# ---------------------------------------------------------------- 5. win popup: one way forward, no replay/home icons, no streak sentence
rep("""  const toMap = iconBtn(I.map, 'На карту', () => { closePopup(true); showMap(); });
  const p = openPopup({""", "  const p = openPopup({")
rep("""      <div class="wells"><span class="well big" id="rewardBox">${I.coin}<span id="rewardN">+0</span></span>${G.flyFound ? `<span class="well big flyw">${I.fly}<span>+${G.flyFound}</span></span>` : ''}</div>
      ${!isDaily && G.fresh && streak ? `<p class="bnote">${I.flame}Серия побед: ${streak}${streak <= STREAK_STEPS.length ? `. Бонус «${BOOSTERS[streak - 1].name}» теперь бесплатный` : ''}</p>` : ''}""",
"""      <div class="wells"><span class="well big" id="rewardBox">${I.coin}<span id="rewardN">+0</span></span></div>
      ${!isDaily && G.fresh && streak ? streakHTML(streak <= STREAK_STEPS.length ? streak - 1 : -1) : ''}""")
rep("""           : nx ? {label:'Дальше', onClick:() => goNext(nx)} : {label:'На карту', onClick:() => { closePopup(true); showMap(); }},
    icons:[iconBtn(I.replay, 'Сыграть ещё раз', restartCurrent), ...(nx || isDaily ? [toMap] : [])]
  });""", """           : nx ? {label:'Дальше', onClick:() => goNext(nx)} : {label:'На карту', onClick:() => { closePopup(true); showMap(); }}
  });""")
# chapter finale: same, one button
rep("""    primary:{label:'В галерею', onClick:() => { closePopup(true); showMap(); openGallery(ch); }},
    icons:[nx ? iconBtn(I.map, 'Дальше по карте', () => goNext(nx)) : iconBtn(I.map, 'На карту', () => { closePopup(true); showMap(); })]
  });""", """    primary:{label:'Дальше', onClick:() => nx ? goNext(nx) : (closePopup(true), showMap())}
  });""")
rep("""      <p>Все ${LEVELS} картин главы теперь в галерее.${albumInfo(ch).ready.length ? ' Там ждёт награда за полный альбом!' : ''}</p>`,""", """`,""")
rep("""<div class="mt f${Math.min(3, starsOf(ch, k + 1))}" style""", """<div class="mt" style""")

# ---------------------------------------------------------------- 6. chest: a surprise. Closed chest, "Open", then the rewards appear
a = s.index('function openChest(){'); b = s.index('function setSound(on){')
s = s[:a] + """function openChest(){
  const fill = chestFill();
  if (!chestReady()){
    openPopup({
      title:'Сундук',
      html:`<div class="hero chest-closed">${I.chest}</div>
        <div class="bar gold"><i style="width:${fill / CHEST_SIZE * 100}%"></i><span>${I.star}${fill} / ${CHEST_SIZE}</span></div>`,
      primary:{label:'Играть', onClick:() => { closePopup(true); const f = frontier(); openLevel(f.ch, f.lvl); }}
    });
    return;
  }
  const p = openPopup({
    title:'Сундук', closable:false,
    html:`<div class="hero chest-ready">${I.chest}</div><div class="wells loot" hidden><span class="well big" id="chestCoins">${I.coin}+${CHEST_REWARD.coins}</span><span class="well big">${I.bulb}+${CHEST_REWARD.hints}</span></div>`,
    primary:{label:'Открыть', onClick:() => {
      const btn = p.querySelector('.pactions .btn.primary');
      if (btn.dataset.done){ closePopup(true); renderChest(); return; }
      btn.dataset.done = '1'; btn.disabled = true;
      chestsOpened++; hintInv += CHEST_REWARD.hints; saveEco();
      const hero = p.querySelector('.hero'); hero.classList.remove('chest-ready'); hero.classList.add('opening'); musicDuck(2);
      setTimeout(() => {
        p.querySelector('.loot').hidden = false; confettiAt(hero, 90); sWin();
        addCoins(CHEST_REWARD.coins, $('#chestCoins'));
        btn.textContent = 'Забрать'; btn.disabled = false;
      }, reduceMotion ? 0 : 650);
    }}
  });
}
""" + s[b:]

# ---------------------------------------------------------------- 7. gallery frames by stars: gone (stars already say it)
rep("const FRAME_NAMES = ['', 'деревянная', 'серебряная', 'золотая'];\n", "")
rep("{id:'gold', coins:150, hints:2, label:'Все 12 в золотых рамах'}", "{id:'gold', coins:150, hints:2, label:'Все 12 на три звезды'}")
s = s.replace('<button class="gpic f${Math.min(3, daily[dk])}" data-d=', '<button class="gpic" data-d=')
rep('<button class="gpic f${Math.min(3, st)}" data-l=', '<button class="gpic" data-l=')
rep("<span class=\"frm f${r.id === 'all' ? 1 : 3}\"></span>", "<span class=\"frm\">${r.id === 'all' ? I.frame : I.star}</span>")
rep("<p class=\"glegend\">Рамка: 1${I.star} дерево · 2${I.star} серебро · 3${I.star} золото</p>", "")
rep("const isDay = !!src.dk, st = isDay ? +daily[src.dk] : starsOf(src.ch, src.lvl), f = Math.min(3, st);", "const isDay = !!src.dk, st = isDay ? +daily[src.dk] : starsOf(src.ch, src.lvl);")
rep("""html:`${starsRow(st, 'sm')}<div class="preview f${f}"><canvas></canvas></div>
      <p class="pname">«${isDay ? dayTitle(src.dk) : levelName(src.ch, src.lvl)}»</p>
      <p>${f === 3 ? 'Золотая рамка: картина собрана без единой ошибки.' : `Рамка ${FRAME_NAMES[f]}. Пройдите уровень без ошибок, чтобы получить золотую.`}</p>`,""",
"""html:`${starsRow(st, 'sm')}<div class="preview"><canvas></canvas></div>
      <p class="pname">«${isDay ? dayTitle(src.dk) : levelName(src.ch, src.lvl)}»</p>`,""")
for sub in ['.gpic.f2{', '.gpic.f3{', '.arow .frm::after{', '.arow .frm.f3{', '.preview.f2{', '.preview.f3{', '.mosaic .mt.f2{', '.mosaic .mt.f3{', '.glegend{', '.glegend svg{']:
    drop_line(sub)
rep(".arow .frm{width:26px;height:30px;border-radius:4px;flex:0 0 auto;background:linear-gradient(160deg,#D69862,#8E5431);box-shadow:inset 0 0 0 4px rgba(255,255,255,.0), inset 0 0 0 5px rgba(0,0,0,.08)}",
    ".arow .frm{width:30px;height:30px;flex:0 0 auto;display:grid;place-items:center}.arow .frm svg{width:28px;height:28px}")

# ---------------------------------------------------------------- 8. weekend butterflies: gone
a = s.index('/* =========================================================\n   Weekend event'); b = s.index('function renderSide(){')
s = s[:a] + s[b:]
rep("""function renderSide(){
  const w = evSync();
  $('#galleryBtn').innerHTML = I.frame + (albumClaimable() ? '<span class="dot"></span>' : '');
  $('#eventBtn').innerHTML = I.fly + (w.active && !ev.n ? '<span class="dot"></span>' : '');
  $('#eventLb').textContent = w.active ? fmtLeft(w.end - Date.now()) : 'Суббота';
  $('#eventBtn').classList.toggle('soon', !w.active);
}""", """function renderSide(){ $('#galleryBtn').innerHTML = I.frame + (albumClaimable() ? '<span class="dot"></span>' : ''); }""")
drop_line('id="eventBtn"')
drop_line('id="evHud"')
drop_line("let ev = store.get('pk7-event'")
drop_line("let evForce = store.get(")
rep(" store.set('pk7-albums', albums); store.set('pk7-event', ev); };", " store.set('pk7-albums', albums); };")
rep("coinCells:new Set(), coinsFound:0, streakBefore:null, ev:evSync().active, flyCells:new Set(), flyFound:0};", "coinCells:new Set(), coinsFound:0, streakBefore:null};")
drop_line("if (G.ev) for (let k = Math.max(3")
drop_line("if (G.flyCells.has(i)){")
rep("renderCoins(); renderEvHud();", "renderCoins();")
drop_line('<button data-dev="event">')
drop_line("p.querySelector('[data-dev=\"event\"]')")
rep("albums = {}; ev = null; store.set(", "albums = {}; store.set(")
rep("openGallery, openEvent, setStreak", "openGallery, setStreak")
drop_line("$('#eventBtn').addEventListener(")
drop_line("I.fly = `")
drop_line('<linearGradient id="gFlyU"')
drop_line('<linearGradient id="gFlyL"')
for sub in ['#eventBtn.soon svg{', '.evtime{', '.evtime svg{', '.track{display:grid', '.tm{display:flex', '.tm .tn{', '.tm .tn svg{', '.tm .rw{', '.tm .ts{', '.tm .ts svg{', '.tm.got{', '.tm.got .ts{', '.tm.next{', '.flyw svg,.dwell.ev svg{', '.g-row2:has(#evHud']:
    drop_line(sub)
rep("/* ---------- P2: side buttons, gallery, frames, weekend event ---------- */", "/* ---------- P2: side buttons, gallery ---------- */")
drop_line(".bnote svg{")
drop_line(".bnote{")
drop_line(".bdesc{")

# ---------------------------------------------------------------- 9. self-check: every bonus and number obeys the classic rule
rep("window.__pk = { get G(){ return G; },", """// Debug: the board must follow the classic rule everywhere. Returns a list of problems (empty = fine).
function checkBoard(){
  const bad = [];
  for (let i = 0; i < G.N; i++){
    let n = 0; for (const y of NB[i]) n += G.mine[y];
    if (!G.mine[i] && G.adj[i] !== n) bad.push(`number at ${i} shows ${G.adj[i]}, real ${n}`);
  }
  for (const k of G.given) if (!G.mine[k]) bad.push(`bonus flag ${k} is not on a blot`);
  if (G.started && solve(G.first) < 0) bad.push('board needs a guess');
  return bad;
}
window.__pk = { checkBoard, begin:i => { if (!G.started) begin(i); }, get G(){ return G; },""")

open(f, 'w', encoding='utf-8').write(s)
print('ok')

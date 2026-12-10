// 컴퓨터 화면 (2026-12-06, 형: 컴퓨터 전용으로 · 내꺼 먼저 시험 · 스팀용처럼 판매용으로).
// The frame around the game (js/display-host.js) marks this page's <html> with .pc when it is drawn for a computer.
// Here: the keyboard (also keys pressed in the frame before the game was clicked, handed over as CW.pcKey), the mouse
// pointer on things that can be pressed, no browser right-click menu over the game, and a small key on each menu tab.
// Nothing here runs on a phone: every key and mouse rule asks for .pc first.
//
// (PC판 4단계, 2026-12-06) keys by where they sit on the keyboard (e.code), so they work with the Korean input on too
// (e.key is then 'ㅂ' for Q); every key but Esc can be changed in 설정 › 단축키 (kept in 'cw-pc-keys'):
//   1~7  menu tabs (전투·훈련·스킬·장비·뽑기·던전·더보기), the same tab again goes back to 전투 (the number pad too)
//   Tab 지도 · V 이벤트 · P 펫 · J 미션 · C 도감 · I 가방 · M 우편함 · N 공지 · Z 방치 (the key that opened it closes it)
//   Q W E  skill preset 1·2·3     Space  보스 도전 (when its button is showing)     F11  전체 화면     F1  단축키 표
//   Esc  close a box, else the window over the game, else the open menu (fixed)
// and the mouse: a short description over the skills, the menu tabs and the side buttons (no waiting for the browser's
// own); right click on a skill card puts it in the first free slot (or takes it out), on a slot of the skill menu takes
// it out, on a piece of gear · a rune · a sigil equips it; a skill card dragged onto a slot goes there (a slot dragged
// onto another swaps them); the mouse wheel turns rows that only go sideways (the skill tier chips …).
(function (root) {
  var CW = root.CW = root.CW || {};
  var de = document.documentElement;
  var TABS = ['battle', 'up', 'skill', 'gear', 'gacha', 'dungeon', 'more'];
  function on() { return de.classList.contains('pc'); }
  function shown(el) { return !!(el && !el.hidden && el.offsetParent !== null && !el.disabled); }
  function typing(t) { return !!(t && t.closest && t.closest('input,textarea,select,[contenteditable=""],[contenteditable=true]')); }
  function press(el) { if (shown(el)) { el.click(); return true; } return false; }
  function game() { return root.GAME && root.GAME.ui && root.GAME.G ? root.GAME : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ---------- (PC판 5단계, 2026-12-07) pictures drawn again for the computer's wide screen ----------
  // art/pc/<name>.webp, 2560×1440 (docs/PC판-가로배경-GPT-그림-문구.md; tools/pc-art.py makes them from the drawings
  // and writes the two lists below). bg: region backdrops, used on the PC stage instead of the phone's upright picture
  // cut to its middle (js/scene.js showBackdrop). css: pictures the page takes as var(--nb-<name>) (the entry screen),
  // w = there is a winter one too (art/pc/w-<name>.webp). A phone asks only for a battle one, on its side on the wide arena (js/scene.js pcPic, 2026-12-10).
  /*PC_ART*/CW.PC_ART = { bg: {'bg-castle': 1, 'bg-desert': 1, 'bg-flower': 1, 'bg-galaxy': 1, 'bg-ice': 1, 'bg-lake': 1, 'bg-moon': 1, 'bg-mushroom': 1, 'bg-sky1': 1, 'bg-sky10': 1, 'bg-sky2': 1, 'bg-sky3': 1, 'bg-sky4': 1, 'bg-sky5': 1, 'bg-sky6': 1, 'bg-sky7': 1, 'bg-sky8': 1, 'bg-sky9': 1, 'bg-temple': 1, 'bg-tower-big': 1, 'bg-tower-boss': 1, 'bg-tower-curse': 1, 'bg-tower-elite': 1, 'bg-tower-normal': 1, 'bg-volcano': 1, 'bg-winter-boss': 1}, css: {'ui-up-bg': 'w'} };/*/PC_ART*/
  (function () {
    var css = CW.PC_ART.css, rules = [];
    Object.keys(css).forEach(function (n) {
      rules.push('html.pc.pc:not(.tw){--nb-' + n + ':url(art/pc/' + n + '.webp)}');   // (2026-12-10) winter keeps its own snowy picture until there is a wide one
      if (css[n] === 'w') rules.push('html.pc.pc.tw{--nb-' + n + ':url(art/pc/w-' + n + '.webp)}');   // over js/winter-css.js html.tw
    });
    if (!rules.length) return;
    var st = document.createElement('style'); st.id = 'pcArt'; st.textContent = rules.join('\n'); document.head.appendChild(st);
  })();

  // ---------- the keys ----------
  // group: where the row stands in the key table; tab / win / run: what the key does (see key() for when it may)
  function quick(q) { return function () { return press(document.querySelector('#quick [data-quick="' + q + '"]')); }; }
  var ACTS = [];
  TABS.forEach(function (t, i) { ACTS.push({ id: 'tab' + (i + 1), group: '메뉴', name: ['전투', '훈련', '스킬', '장비', '뽑기', '던전', '더보기'][i], def: 'Digit' + (i + 1), tab: t }); });
  [['map', '지도', 'Tab'], ['event', '이벤트', 'KeyV'], ['pet', '펫', 'KeyP'], ['goals', '미션', 'KeyJ'], ['dex', '도감', 'KeyC'], ['chest', '가방', 'KeyI'],
    ['mail', '우편함', 'KeyM'], ['notice', '공지', 'KeyN'], ['idle', '방치', 'KeyZ']].forEach(function (o) {
    ACTS.push({ id: o[0], group: '바로가기', name: o[1], def: o[2], win: true, run: o[0] === 'map' ? function () { return press(document.getElementById('placeBtn')); } : quick(o[0]) });
  });
  [0, 1, 2].forEach(function (i) { ACTS.push({ id: 'pre' + (i + 1), group: '전투', name: '스킬 프리셋 ' + (i + 1), def: ['KeyQ', 'KeyW', 'KeyE'][i], run: function () { return press(document.querySelector('#skillbar [data-pre="' + i + '"]')); } }); });
  ACTS.push({ id: 'boss', group: '전투', name: '보스 도전', def: 'Space', run: function () { var box = document.getElementById('bossActions'); return !!(box && !box.hidden && press(document.getElementById('retry'))); } });
  // 보스전 회복 물약 (2026-12-09): the potion tile left of the skills (js/boss-fight.js) drinks on pointerdown, so the key sends one
  ACTS.push({ id: 'pot', group: '전투', name: '회복 물약', def: 'KeyR', run: function () {
    var b = document.querySelector('.bpot:not([hidden]) .bpot-b'); if (!shown(b)) return false;
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return true;
  } });
  ACTS.push({ id: 'full', group: '화면', name: '전체 화면', def: 'F11', any: true, run: function () { if (root.CWDisplay && root.CWDisplay.fullscreen) root.CWDisplay.fullscreen(); return true; } });
  ACTS.push({ id: 'keys', group: '화면', name: '단축키 표', def: 'F1', any: true, run: function () { openKeys(); return true; } });
  var BY_ID = {}; ACTS.forEach(function (a) { BY_ID[a.id] = a; });

  // keys that cannot be given to anything: Esc closes, Enter presses the button in focus, F5/F12 belong to the browser,
  // and the shift/control/한영/한자 keys are pressed together with others
  var FORBID = /^(Escape|Enter|NumpadEnter|F5|F12|Shift|Control|Alt|Meta|OS|CapsLock|NumLock|ScrollLock|Lang\d|ContextMenu|Pause|PrintScreen|HangulMode|Hanja|KanaMode|Convert|NonConvert|Fn)/;
  var NAMES = { Space: 'Space', Tab: 'Tab', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
    Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End',
    PageUp: 'PgUp', PageDown: 'PgDn', NumpadAdd: '숫자판 +', NumpadSubtract: '숫자판 -', NumpadMultiply: '숫자판 *', NumpadDivide: '숫자판 /', NumpadDecimal: '숫자판 .' };
  function keyName(c) {
    if (!c) return '없음';
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit\d$/.test(c)) return c.slice(5);
    if (/^Numpad\d$/.test(c)) return '숫자판 ' + c.slice(6);
    return NAMES[c] || c;
  }
  var bind = {}, byCode = {};
  CW.pcKeyName = function (id) { return keyName(bind[id]); };
  function loadKeys() {
    var saved = {}; try { saved = JSON.parse(localStorage.getItem('cw-pc-keys') || '{}') || {}; } catch (e) { saved = {}; }
    bind = {}; ACTS.forEach(function (a) { bind[a.id] = typeof saved[a.id] === 'string' && saved[a.id] && !FORBID.test(saved[a.id]) ? saved[a.id] : a.def; });
    index();
  }
  function index() { byCode = {}; ACTS.forEach(function (a) { if (bind[a.id] && !byCode[bind[a.id]]) byCode[bind[a.id]] = a; }); }
  function saveKeys() {
    var out = {}; ACTS.forEach(function (a) { if (bind[a.id] !== a.def) out[a.id] = bind[a.id]; });
    try { if (Object.keys(out).length) localStorage.setItem('cw-pc-keys', JSON.stringify(out)); else localStorage.removeItem('cw-pc-keys'); } catch (e) { /* no storage */ }
    index(); marks(true);
  }
  // the action a key stands for: the number pad's digits do what the row of digits does, unless given their own
  function actOf(code) {
    if (!code) return null;
    if (byCode[code]) return byCode[code];
    var m = /^Numpad(\d)$/.exec(code); return m ? byCode['Digit' + m[1]] || null : null;
  }
  loadKeys();

  // the windows that sit over the game (출석 이벤트 #evFx, 우편함, 공지, 뽑기 결과…) are made in many files, each with
  // its own close button (× or 닫기). The one on top is the close button the mouse would reach at its own centre.
  var CLOSE = /닫기|돌아가기|뒤로|close|back/i, CLOSE_TX = /^\s*(닫기|×|✕|X)\s*$/;
  function topClose() {
    var found = null, all = document.querySelectorAll('button');
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      if (b.id === 'sheetClose' || !shown(b)) continue;
      if (!CLOSE.test((b.getAttribute('aria-label') || '') + ' ' + b.className + ' ' + b.id) && !CLOSE_TX.test(b.textContent)) continue;
      var r = b.getBoundingClientRect(); if (!r.width || !r.height) continue;
      var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (hit && (hit === b || b.contains(hit))) found = b;   // the last one on top wins (later in the page = drawn later)
    }
    return found;
  }
  function sheetOpen() { var s = document.getElementById('sheet'); return !!(s && s.classList.contains('on')); }
  var lastWin = null;   // the 바로가기 key that opened the window now over the game (the same key closes it again)
  var waiting = null;   // 설정 › 단축키: the action whose new key is awaited

  function key(e) {
    if (!on() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (waiting) { takeKey(e); return; }
    var code = e.code || '', a = actOf(code);
    var isEsc = e.key === 'Escape' || code === 'Escape';
    // F-keys type nothing: they work even in a text box (전체 화면 · 단축키 표)
    if (a && a.any && /^F\d+$/.test(code)) { e.preventDefault(); if (!e.repeat) { closeTip(); a.run(); } return; }
    if (typing(e.target) || typing(document.activeElement)) return;
    var modal = document.getElementById('modal');
    var boxOpen = modal && !modal.hidden;
    if (CW.idleActive && CW.idleActive()) {   // 방치 하늘: Esc 는 걷어 내고, 다른 키는 그 밑의 게임에 닿지 않음
      if (isEsc && CW.idleLeave) { CW.idleLeave(); e.preventDefault(); }
      return;
    }
    // 전직 축하 (ui.js #tierfx, the whole screen, closed by a click anywhere): Esc closes it too, other keys wait for it
    var tierFx = document.getElementById('tierfx');
    if (tierFx) { if (isEsc) { tierFx.click(); e.preventDefault(); } return; }
    // 접속 화면 (update-screen.js #cwUpdate, html.cw-booting until 모험 시작): Enter · 스페이스 = 모험 시작, the other keys
    // wait for the game (they used to open 펫 · 스킬 … behind it). The login box over it types as usual (typing() above).
    if (document.documentElement.classList.contains('cw-booting')) {
      var go = document.getElementById('gbGo');
      if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') && go && go.offsetParent && !go.disabled) { e.preventDefault(); if (!e.repeat) go.click(); }
      return;
    }
    if (isEsc) {
      // a box first (ui.js closes the closable ones itself on its own key listener; here only when the key came from the
      // frame around the game), then any other window over the game, then the menu drawer
      closeTip();
      if (boxOpen) {
        if (e.view !== root) {
          var card = document.getElementById('modalCard');
          if (card && card.dataset.closable) modal.hidden = true;
        }
        return;
      }
      var x = topClose();
      if (x) { x.click(); lastWin = null; e.preventDefault(); return; }
      if (sheetOpen()) { press(document.getElementById('sheetClose')); e.preventDefault(); }
      return;
    }
    if (!a) return;
    if (code === 'Space' || code === 'Tab') e.preventDefault();   // never scroll the page, move the focus or press the focused button by accident
    if (e.repeat) return;   // a key held down does it once
    if (boxOpen) return;    // keys do not reach the game under an open box
    closeTip();
    var over = topClose();
    if (over && !(over.closest && over.closest('#sheet'))) {
      // under a window over the game (출석·우편함…) only the key that opened it does anything: it closes it again
      if (a.win && lastWin === a.id) { over.click(); lastWin = null; e.preventDefault(); }
      return;
    }
    lastWin = null;
    if (a.tab) { if (press(document.querySelector('#tabs [data-tab="' + a.tab + '"]'))) e.preventDefault(); return; }
    if (a.win && a.id !== 'map') {
      // a menu open: it goes away first (its window and the dimming would sit over the one being opened); 지도 is a
      // menu page itself and goes the menu way (the same key closes it)
      if (sheetOpen()) press(document.getElementById('sheetClose'));
      if (a.run()) { lastWin = a.id; e.preventDefault(); }
      return;
    }
    if (a.run && a.run()) e.preventDefault();
  }
  CW.pcKey = key;
  CW.pcMarks = function () { if (on()) marks(); };   // (js/boss-fight.js: the potion tile, made at the first boss, gets its key at once)
  document.addEventListener('keydown', key);

  // ---------- 설정 › 단축키 (and F1): the table, and changing a key ----------
  function keysHtml() {
    var groups = [];
    ACTS.forEach(function (a) { var g = groups.filter(function (x) { return x.name === a.group; })[0]; if (!g) groups.push(g = { name: a.group, rows: [] }); g.rows.push(a); });
    return '<h2 class="pck-h">단축키</h2><p class="pck-d">바꿀 키를 누른 다음, 새로 쓸 키를 누르세요. 이미 쓰는 키면 두 키가 서로 바뀌어요.</p>' +
      '<div class="pck-cols">' + groups.map(function (g) {
        return '<section><h3>' + g.name + '</h3>' + g.rows.map(function (a) {
          return '<div class="pck-row"><span>' + a.name + '</span><button class="pck-key' + (bind[a.id] !== a.def ? ' moved' : '') + '" data-pck="' + a.id + '">' + esc(keyName(bind[a.id])) + '</button></div>';
        }).join('') + (g.name === '화면' ? '<div class="pck-row fixed"><span>닫기</span><b class="pck-key">Esc</b></div>' : '') + '</section>';
      }).join('') + '</div>' +
      '<p class="pck-m"><b>마우스</b> 휠 확대·축소 · 휠 누르기 원래 크기 · 전투 화면 끌기 회전 · 창 바깥 클릭 닫기<br>' +
      '오른쪽 클릭 스킬 넣기·빼기, 장비·룬·신성력 장착 · 스킬 카드를 칸으로 끌어 넣기</p>';
  }
  function openKeys() {
    var G = game(); if (!G) return;
    var modal = document.getElementById('modal'), card = document.getElementById('modalCard');
    if (modal && !modal.hidden && card && card.classList.contains('pck-card')) { modal.hidden = true; waiting = null; return; }   // F1 again: closed
    waiting = null;
    G.ui.modal(keysHtml(), [
      { label: '처음대로', fn: function () { try { localStorage.removeItem('cw-pc-keys'); } catch (e) { /* no storage */ } loadKeys(); marks(true); openKeys(); } },
      { label: '닫기', pri: true }], { close: true });
    if (card) card.classList.add('pck-card');   // (ui.js sets the card's classes afresh for the next box)
  }
  CW.pcKeysOpen = openKeys;
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#modalCard.pck-card [data-pck]'); if (!b) return;
    var id = b.dataset.pck;
    if (waiting === id) { stopWait(); return; }
    stopWait(); waiting = id; b.classList.add('wait'); b.textContent = '키를 누르세요';
  });
  function stopWait() {
    if (!waiting) return;
    var b = document.querySelector('#modalCard [data-pck="' + waiting + '"]'); waiting = null;
    if (b) { b.classList.remove('wait'); b.textContent = keyName(bind[b.dataset.pck]); }
  }
  // the next key while one is awaited: it is taken (Esc only stops waiting), whatever else listens never sees it
  function takeKey(e) {
    e.preventDefault(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    var code = e.code || '', id = waiting;
    var modal = document.getElementById('modal'); if (!modal || modal.hidden) { waiting = null; return; }
    if (code === 'Escape' || e.key === 'Escape') { stopWait(); return; }
    if (e.repeat) return;
    if (!code || FORBID.test(code)) {
      var b0 = document.querySelector('#modalCard [data-pck="' + id + '"]'); if (b0) b0.textContent = '못 쓰는 키예요';
      return;
    }
    var other = null; ACTS.forEach(function (a) { if (a.id !== id && bind[a.id] === code) other = a; });
    if (other) bind[other.id] = bind[id];   // the two keys change places
    bind[id] = code; waiting = null; saveKeys();
    var card = document.getElementById('modalCard'); if (!card) return;
    ACTS.forEach(function (a) { var b = card.querySelector('[data-pck="' + a.id + '"]'); if (b) { b.classList.remove('wait'); b.textContent = keyName(bind[a.id]); b.classList.toggle('moved', bind[a.id] !== a.def); } });
    [id, other && other.id].forEach(function (k) { var nb = k && card.querySelector('[data-pck="' + k + '"]'); if (nb) { nb.classList.remove('flash'); void nb.offsetWidth; nb.classList.add('flash'); } });
  }
  // before anything else in the page (ui.js closes the box on Esc): while a key is awaited, it is the key table's
  root.addEventListener('keydown', function (e) { if (waiting && on()) takeKey(e); }, true);
  document.addEventListener('pointerdown', function (e) { if (waiting && !(e.target.closest && e.target.closest('[data-pck]'))) stopWait(); }, true);

  // no browser menu (뒤로·새로 고침·이미지 저장…) over the game on a computer; text boxes keep theirs (붙여넣기).
  // A right click on a skill card, a skill slot, a piece of gear, a rune or a sigil does its quick deed instead.
  document.addEventListener('contextmenu', function (e) {
    if (!on() || typing(e.target)) return;
    e.preventDefault();
    if (quickDeed(e.target)) closeTip();
  });

  // ---------- right click ----------
  function skName(id) { var sk = CW.skillById && CW.skillById(id); return sk ? sk.name : ''; }
  function redraw(G) { G.ui.renderPanel(true); G.ui.slots(); }
  // a click on the card (ui.js chooses it), then on its own 장착/해제 button
  function chooseThen(sel, btnSel) {
    var b = document.querySelector(btnSel);
    for (var n = 0; !b && n < 2; n++) { var c = document.querySelector(sel); if (c) c.click(); b = document.querySelector(btnSel); }   // (a second click when the first let a chosen one go)
    if (b && !b.disabled) { b.click(); return true; }
    return false;
  }
  function quickDeed(t) {
    var G = game(); if (!G || !t || !t.closest) return false;
    var s = G.G.state, el;
    if ((el = t.closest('[data-skpick]'))) {
      var id = el.dataset.skpick, at = s.slots.indexOf(id);
      if (at >= 0) { if (G.G.unequipSkill(at)) G.ui.toast(skName(id) + ' · ' + (at + 1) + '번 칸에서 뺐어요'); }
      else {
        var to = s.slots.indexOf(null);
        if (to < 0) { G.ui.toast('빈 칸이 없어요 · 카드를 바꿀 칸으로 끌어 놓으세요'); return true; }
        if (G.G.equipSkill(to, id)) G.ui.toast(skName(id) + ' → ' + (to + 1) + '번 칸');
      }
      redraw(G); return true;
    }
    if ((el = t.closest('[data-sel]'))) {
      var i = +el.dataset.sel, was = s.slots[i];
      if (was && G.G.unequipSkill(i)) { G.ui.toast(skName(was) + ' · ' + (i + 1) + '번 칸에서 뺐어요'); redraw(G); }
      return true;
    }
    if ((el = t.closest('[data-bkey]'))) {
      var k = el.dataset.bkey;
      if (!(s.bag && s.bag[k])) { G.ui.toast('아직 획득하지 않은 장비예요.'); return true; }
      return chooseThen('[data-bkey="' + k + '"]', '[data-bequip="' + k + '"]');
    }
    if ((el = t.closest('[data-rpick]'))) return chooseThen('[data-rpick="' + el.dataset.rpick + '"]', '[data-reqp="' + el.dataset.rpick + '"]');
    if ((el = t.closest('[data-sg]'))) return chooseThen('[data-sg="' + el.dataset.sg + '"]', '[data-sgeq="' + el.dataset.sg + '"]');
    return false;
  }

  // ---------- a skill card (or a slot of the skill menu) dragged onto a slot ----------
  var drag = null;
  function slotAt(x, y) {
    var h = document.elementFromPoint(x, y); if (!h || !h.closest) return null;
    var el = h.closest('[data-sel], #slots [data-bar]'); if (!el) return null;
    return { el: el, i: +(el.dataset.sel !== undefined ? el.dataset.sel : el.dataset.bar) };
  }
  document.addEventListener('pointerdown', function (e) {
    if (!on() || e.button !== 0 || e.pointerType === 'touch' || !e.target.closest) return;
    var G = game(); if (!G) return;
    var card = e.target.closest('[data-skpick]'), slot = !card && e.target.closest('[data-sel]');
    var id = card ? card.dataset.skpick : slot ? G.G.state.slots[+slot.dataset.sel] : null;
    if (!id) return;
    drag = { id: id, from: slot ? +slot.dataset.sel : -1, x: e.clientX, y: e.clientY, on: false, ghost: null, over: null };
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!drag) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.on = true; closeTip();
      var g = document.createElement('div'); g.id = 'pcDrag'; g.setAttribute('aria-hidden', 'true');
      g.innerHTML = CW.ICO && CW.ICO.skill ? CW.ICO.skill(drag.id) : '';
      document.body.appendChild(g); drag.ghost = g; de.classList.add('pcdragging');
    }
    drag.ghost.style.transform = 'translate(' + (e.clientX - 34) + 'px,' + (e.clientY - 34) + 'px)';
    var s = slotAt(e.clientX, e.clientY), el = s && s.el;
    if (drag.over !== el) { if (drag.over) drag.over.classList.remove('pcdrop'); if (el) el.classList.add('pcdrop'); drag.over = el; }
  }, true);
  function endDrag(e, drop) {
    var d = drag; drag = null; if (!d || !d.on) return;
    if (d.ghost) d.ghost.remove(); de.classList.remove('pcdragging'); if (d.over) d.over.classList.remove('pcdrop');
    // the click that ends a drag is not a click on the card (it would choose it)
    var eat = function (ev) { ev.stopPropagation(); ev.preventDefault(); root.removeEventListener('click', eat, true); };
    root.addEventListener('click', eat, true); setTimeout(function () { root.removeEventListener('click', eat, true); }, 0);
    var G = game(); if (!drop || !G) return;
    var s = slotAt(e.clientX, e.clientY);
    if (!s || s.i === d.from) return;
    var st = G.G.state, was = st.slots[s.i];
    if (!G.G.equipSkill(s.i, d.id)) return;
    var moved = was && was !== d.id ? st.slots.indexOf(was) : -2;
    G.ui.toast(skName(d.id) + ' → ' + (s.i + 1) + '번 칸' + (moved === -2 ? '' : ' · ' + skName(was) + (moved >= 0 ? ' → ' + (moved + 1) + '번 칸' : ' 뺌')));
    redraw(G);
  }
  document.addEventListener('pointerup', function (e) { endDrag(e, true); }, true);
  document.addEventListener('pointercancel', function (e) { endDrag(e, false); }, true);
  // (the browser's own drag of the picture inside a card would take the pointer away)
  document.addEventListener('dragstart', function (e) { if (on() && e.target.closest && e.target.closest('[data-skpick],[data-sel]')) e.preventDefault(); }, true);

  // ---------- the wheel on a row that only goes sideways ----------
  document.addEventListener('wheel', function (e) {
    if (!on() || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    for (var el = e.target; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
      var cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) return;   // a list that goes down: as it is
      // (a row: not a whole window whose picture glows a few px past its side — the wheel slid that window to the left,
      // 2026-12-08, 형: 연금술 왼쪽으로 치우쳐)
      if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 2 && el.clientHeight < 200) {
        var step = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth : 1);
        var max = el.scrollWidth - el.clientWidth;
        if ((step < 0 && el.scrollLeft <= 0) || (step > 0 && el.scrollLeft >= max - 1)) return;   // at its end: the page goes on
        el.scrollLeft = Math.max(0, Math.min(max, el.scrollLeft + step)); e.preventDefault(); return;
      }
    }
  }, { passive: false });

  // ---------- 끌어서 움직이기: boxes whose scroll bars are hidden move with the mouse dragged, as a finger moves them ----------
  // (2026-12-09, 형: 「스크롤 버튼 없애버리고 그냥 마우스 이동 가능하게」 — the pets hatched together, index.html .phres)
  var DRAG_SCROLL = '#petpage .phres', pan = null;
  document.addEventListener('pointerdown', function (e) {
    if (!on() || e.pointerType !== 'mouse' || e.button !== 0 || !e.target.closest) return;
    var el = e.target.closest(DRAG_SCROLL);
    if (!el || e.target.closest('button,a,input,select,textarea')) return;
    if (el.scrollHeight <= el.clientHeight + 2 && el.scrollWidth <= el.clientWidth + 2) return;
    pan = { el: el, x: e.clientX, y: e.clientY, top: el.scrollTop, left: el.scrollLeft, on: false };
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!pan) return;
    var dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (!pan.on && Math.hypot(dx, dy) < 6) return;
    pan.on = true;
    pan.el.scrollTop = pan.top - dy; pan.el.scrollLeft = pan.left - dx;
  }, true);
  function endPan(e) {
    if (!pan) return;
    var moved = pan.on; pan = null;
    // a drag is not a click on what it ended over
    if (moved && e && e.type === 'pointerup') {
      var stop = function (c) { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', stop, true);
      setTimeout(function () { window.removeEventListener('click', stop, true); }, 0);   // only the click this release makes
    }
  }
  document.addEventListener('pointerup', endPan, true);
  document.addEventListener('pointercancel', endPan, true);

  // ---------- a short description under the mouse ----------
  var tip = null, tipFor = null, tipT = 0;
  function tipEl() { if (!tip) { tip = document.createElement('div'); tip.id = 'pcTip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.appendChild(tip); } return tip; }
  function closeTip() { clearTimeout(tipT); tipFor = null; if (tip) tip.hidden = true; }
  function kb(id) { return '<kbd>' + esc(keyName(bind[id])) + '</kbd>'; }
  function skillTip(id, foot) {
    var sk = CW.skillById && CW.skillById(id); if (!sk) return '';
    var G = game(), lv = G && CW.skillLevel ? CW.skillLevel(G.G.state, id) : 0, D = CW.DATA || {}, el = D.elements && D.elements[sk.el];
    return '<b>' + esc(sk.name) + '</b><small>' + sk.tier + '차' + (el ? ' · ' + esc(el.name) : '') + ' · Lv.' + lv + (sk.targets >= 99 ? ' · 전체 공격' : '') + '</small>' +
      (sk.how ? '<p>' + esc(sk.how) + '</p>' : '') + (foot ? '<em>' + foot + '</em>' : '');
  }
  function tipHtml(t) {
    var G = game(), el, st = G && G.G.state;
    if (!st) return '';
    if ((el = t.closest('#slots [data-bar]'))) { var id = st.slots[+el.dataset.bar]; return id ? skillTip(id, '스킬 메뉴(' + esc(keyName(bind.tab3)) + ')에서 바꿀 수 있어요') : '<b>' + (+el.dataset.bar + 1) + '번 칸 비어 있음</b><em>스킬 카드를 끌어다 놓으세요</em>'; }
    if ((el = t.closest('[data-skpick]'))) return skillTip(el.dataset.skpick, (st.slots.indexOf(el.dataset.skpick) >= 0 ? '오른쪽 클릭 빼기' : '오른쪽 클릭 빈 칸에 넣기') + ' · 칸으로 끌어 넣기');
    if ((el = t.closest('[data-sel]'))) { var sid = st.slots[+el.dataset.sel]; return sid ? skillTip(sid, '오른쪽 클릭 빼기 · 다른 칸으로 끌면 자리 바꿈') : ''; }
    if ((el = t.closest('#tabs [data-tab]'))) { var i = TABS.indexOf(el.dataset.tab); return i < 0 ? '' : '<b>' + BY_ID['tab' + (i + 1)].name + '</b>' + kb('tab' + (i + 1)); }
    if ((el = t.closest('#quick [data-quick]'))) { var a = BY_ID[el.dataset.quick]; return a ? '<b>' + a.name + '</b>' + kb(a.id) : ''; }
    if (t.closest('#placeBtn')) return '<b>지도</b>' + kb('map');
    if ((el = t.closest('#skillbar [data-pre]'))) { var p = +el.dataset.pre; return '<b>스킬 프리셋 ' + (p + 1) + '</b>' + kb('pre' + (p + 1)); }
    if (t.closest('#retry')) return '<b>보스 도전</b>' + kb('boss');
    if ((el = t.closest('[data-bkey]'))) return st.bag && st.bag[el.dataset.bkey] ? '<em>오른쪽 클릭 바로 장착</em>' : '';
    if (t.closest('[data-rpick],[data-sg]')) return '<em>오른쪽 클릭 장착 · 해제</em>';
    return '';
  }
  function placeTip(anchor) {
    var r = anchor.getBoundingClientRect(), T = tipEl(), w = T.offsetWidth, h = T.offsetHeight, W = root.innerWidth, H = root.innerHeight, x, y;
    if (anchor.closest('#quick') && r.left < W / 3 && !anchor.closest('#quick [data-quick="mail"],#quick [data-quick="notice"]')) {   // the side buttons: beside them
      x = r.right + 12; y = Math.max(8, Math.min(H - h - 8, r.top + r.height / 2 - h / 2));
    } else {
      x = Math.max(8, Math.min(W - w - 8, r.left + r.width / 2 - w / 2)); y = r.top - h - 10;
      if (y < 8) y = Math.min(H - h - 8, r.bottom + 10);
    }
    T.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  }
  var TIP_SEL = '#slots [data-bar],[data-skpick],[data-sel],#tabs [data-tab],#quick [data-quick],#placeBtn,#skillbar [data-pre],#retry,[data-bkey],[data-rpick],[data-sg]';
  document.addEventListener('pointerover', function (e) {
    if (!on() || e.pointerType === 'touch' || drag) return;
    var a = e.target.closest && e.target.closest(TIP_SEL);
    if (!a) { if (tipFor) closeTip(); return; }
    if (a === tipFor) return;
    closeTip(); tipFor = a;
    tipT = setTimeout(function () {
      if (tipFor !== a || !document.contains(a)) return;
      var html = tipHtml(a); if (!html) return;
      var T = tipEl(); T.innerHTML = html; T.hidden = false; placeTip(a);
    }, 280);
  });
  ['pointerdown', 'wheel', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { if (tipFor) closeTip(); }, { capture: true, passive: true }); });
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) closeTip(); });
  root.addEventListener('blur', closeTip);

  // ---------- small keys on the tabs, the side buttons and the presets ----------
  function badge(b, txt) {
    if (!b) return;
    var s = null; for (var i = b.children.length - 1; i >= 0; i--) { var c = b.children[i]; if (c.classList.contains('pckey')) { if (c.tagName === 'KBD' && !s) s = c; else c.remove(); } }
    if (!s) { s = document.createElement('kbd'); s.className = 'pckey'; s.setAttribute('aria-hidden', 'true'); b.appendChild(s); }
    if (s.textContent !== txt) s.textContent = txt;
    s.classList.toggle('long', txt.length > 2);
  }
  function marks(all) {
    TABS.forEach(function (t, i) { badge(document.querySelector('#tabs [data-tab="' + t + '"]'), keyName(bind['tab' + (i + 1)])); });
    ['event', 'pet', 'goals', 'dex', 'chest', 'mail', 'notice', 'idle'].forEach(function (q) { badge(document.querySelector('#quick [data-quick="' + q + '"]'), keyName(bind[q])); });
    badge(document.getElementById('placeBtn'), keyName(bind.map));
    badge(document.querySelector('.bpot .bpot-b'), keyName(bind.pot));
    [0, 1, 2].forEach(function (i) {
      var b = document.querySelector('#skillbar [data-pre="' + i + '"]'), k = keyName(bind['pre' + (i + 1)]);
      if (b && b.getAttribute('data-pck') !== k) b.setAttribute('data-pck', k);
    });
    if (all) closeTip();
  }
  // the dimming behind a menu window (index.html, html.pc #pcDim); a click on it closes the menu, as Esc does
  function dim() {
    var app = document.getElementById('app'); if (!app || document.getElementById('pcDim')) return;
    var d = document.createElement('div'); d.id = 'pcDim'; d.setAttribute('aria-hidden', 'true');
    d.addEventListener('click', function () { press(document.getElementById('sheetClose')); });
    app.appendChild(d);
  }
  // 펫 · 미션 · 도감 are a window in the middle on a computer (index.html): a click on the dimmed fight beside it closes it,
  // the way a click beside a menu window does (its own close button is pressed, so it closes the way it always does)
  // 펫도감 · 냥법사 기록 too (2026-12-08: the same window now, index.html)
  var PAGES = { petpage: 1, goalpage: 1, dex: 1, petdex: 1, prof: 1 };
  document.addEventListener('click', function (e) {
    if (!on() || !e.target || !PAGES[e.target.id]) return;
    var x = topClose(); if (x && e.target.contains(x)) x.click();
  });
  // the preset buttons are drawn again when the preset changes: their keys put back at once
  function watch() {
    var pre = document.getElementById('pre');
    if (pre && root.MutationObserver && !pre.dataset.pcw) { pre.dataset.pcw = '1'; new MutationObserver(function () { if (on()) marks(); }).observe(pre, { childList: true }); }
  }
  function start() { dim(); if (on()) marks(); watch(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  root.addEventListener('load', function () { if (on()) marks(); watch(); });
  // the tab bar and the side buttons are drawn again now and then: put the keys back
  setInterval(function () { if (on()) { marks(); watch(); } }, 2000);

  // ---------- 스팀 업적 (PC판 6단계, 2026-12-07; 설치 앱이 스팀과 이어졌을 때만) ----------
  // every step of the game's 업적 reached (js/goals.js achSteamNames) is sent once as a Steam achievement; one Steam did
  // not take yet (Steam still loading, or not made in Steamworks yet) is sent again on the next round
  var steamSent = {}, steamOn = null;
  function steamAch() {
    var host = root.CWDisplay, g = game();
    if (!host || !host.steam || !g || !g.state || !CW.achSteamNames) return;
    if (steamOn === null) { var inf = host.steam.info(); steamOn = !!(inf && inf.on); }
    if (!steamOn) return;
    var todo = CW.achSteamNames(g.state).filter(function (n) { return !steamSent[n]; });
    if (!todo.length) return;
    todo.forEach(function (n) { steamSent[n] = 1; });
    host.steam.achieve(todo).then(function (have) {
      todo.forEach(function (n) { if ((have || []).indexOf(n) < 0) delete steamSent[n]; });   // the rest: next round
    }, function () { todo.forEach(function (n) { delete steamSent[n]; }); });
  }
  CW.steamAch = steamAch;
  setInterval(steamAch, 15000);
})(window);

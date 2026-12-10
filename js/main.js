// Game loop: spawning, the 4-skill rotation, damage, bosses, job changes, coins, saving and offline rewards.
(function (root) {
  var CW = root.CW, DATA = CW.DATA, T = root.THREE;
  var $ = function (id) { return document.getElementById(id); };

  var storage = null;
  try { storage = root.localStorage; storage.setItem('cw-probe', '1'); storage.removeItem('cw-probe'); } catch (e) { storage = null; }
  var state = CW.migrateBag(CW.load(storage) || Object.assign(CW.newState(), { needsFirstNick: true }));
  // 믿을 수 있는 시계 (2026-12-03, 공개 전 막힘 3, js/clock.js): Date.now() is the site's clock once it agrees. Things whose time is
  // a reward (dungeon tickets, missions, 7일 다이아) use rewardNow(): it stops at the last save while the clock is not known, and
  // the save time itself is written only then (else a clock set back offline would give more 오프라인 보상 later).
  var clock = root.CW_CLOCK || CW.createClock({ store: storage });
  // 운영실 진행 기록 (2026-12-10, js/play-log.js): 1분 묶음(골드·경험치·처치·스테이지·보스)과 몇 안 되는 사건을 메모리에만 모아
  // 접속 확인(js/login-gate.js check)에 실어 보냄. 여기 붙이는 줄은 숫자 몇 개 더하기뿐(타이머·저장 없음).
  var PL = CW.playLog || null;
  if (PL) PL.stage(state.stage);   // 처음 1분 몫도 지금 스테이지로
  function plog(kind, d) { if (PL) { try { PL.add(kind, d); } catch (e) { /* 기록 때문에 게임이 멈추지 않게 */ } } }
  // 훈련 강화 (state.count.upgrades가 오르는 곳): 보내기 전 같은 강화는 한 줄로 합쳐짐 (js/play-log.js)
  function upLv(k) { return (state.up && state.up[k]) || 0; }
  function logUp(k, lv0) { plog('up', { what: 'train', id: k, from: lv0, to: upLv(k), ok: true }); }
  // 던전 결과 한 줄 (40자 안): 잡은 수나 단계 + 받은 것, 골드는 숫자로도 (g: 불일치 검사가 셈)
  function logDgn(kind, head, r) { r = r || {}; var v = r.gold || r.mana || r.gems || r.runeStone || r.snow || 0; plog('dgn', { kind: kind, res: head + (v ? ' +' + CW.fmt(v) : ''), g: r.gold || 0 }); }
  // 사냥·던전·탑·오프라인 밖에서 들어온 골드 (우편·가방·패키지·이벤트·미션·이야기·쿠폰…): 그 일 앞뒤 골드 차이에서 그동안 기록에
  // 이미 말한 골드(PL.gold())를 빼고 남은 만큼 gift 한 줄. 겹쳐 감싸도 두 번 안 셈. 서버 지갑 답(Promise)이면 답이 온 뒤에 잼.
  function giftWatch(src, fn) {
    if (!PL || typeof fn !== 'function') return fn;
    return function () {
      var g0 = state.gold || 0, t0 = PL.gold(), r = fn.apply(this, arguments);
      var done = function (v) { try { var d = (state.gold || 0) - g0 - (PL.gold() - t0); if (d > 0) PL.gift(d, src); } catch (e) { /* 기록 때문에 멈추지 않게 */ } return v; };
      return r && typeof r.then === 'function' ? r.then(done) : done(r);
    };
  }
  // 시계를 맞출 때 폰 시계와 차이가 2초 넘게 바뀌면 한 줄 (정직한 폰은 1초 안이라 안 남음)
  if (PL && clock.sync) {
    var clkSaid = 0, sync0 = clock.sync;
    clock.sync = function () {
      return sync0.apply(clock, arguments).then(function (ok) {
        var off = ok && clock.offset ? clock.offset() : 0;
        if (ok && Math.abs(off - clkSaid) >= 2000) { clkSaid = off; plog('clk', { off: off }); }
        return ok;
      });
    };
  }
  function rewardNow() { return CW.rewardNow(clock, state); }
  CW.setSeenClock(function () { return clock.synced() ? Date.now() : null; });
  // a save written with a phone clock set ahead (before this fix, or before it agreed): its time is brought back, giving nothing
  function clockSynced() { var n = Date.now(); if (state.lastSeen > n + 300000) state.lastSeen = n; }
  // A full-version account shares this browser's save. Never write its capped copy back.
  if (CW.FRIEND && state.tier > CW.FRIEND_MAX_TIER && storage && storage.getItem('cw-player-auth')) {
    document.body.textContent = '이 캐릭터는 체험판의 9차 제한을 넘었어요. 기존 게임 주소에서 이어가 주세요.';
    return;
  }
  initLibrarySave(state);
  // 한 종류에 하나 (2026-11-18, js/sigil.js · js/runes.js): a save that wore an option or a rune kind twice keeps the strongest
  function oneOfEach(s) { if (CW.sigilDedupe && s.sigil) CW.sigilDedupe(s); if (CW.runeDedupe && s.runeBag) CW.runeDedupe(s); return s; }
  oneOfEach(state);
  // 체험판 (js/friend.js): a save brought in from a full game keeps at most the 9th job
  // 체험판: 10차 이상은 없음 — 차수만 9로 내리고, 슬롯·프리셋에 남은 10차 이상 스킬도 9차까지의 스킬로 바꿈 (2026-11-16, 나무 10차가 새어 나오지 않게)
  function friendCap(s) {
    if (!CW.FRIEND || !s) return s;
    if (s.tier > CW.FRIEND_MAX_TIER) s.tier = CW.FRIEND_MAX_TIER;
    // a celebration still owed for a job past the 9th (the full game's save on the same phone) never plays here (2026-11-26)
    if (s.tierShow > CW.FRIEND_MAX_TIER) delete s.tierShow;
    var ok = function (id) { var k = id && CW.skillById(id); return !!(k && k.tier <= CW.FRIEND_MAX_TIER); };
    // 빈자리는 센 스킬부터 (강화 레벨 → 차수 순): 예전엔 목록 앞의 1차 스킬로 채워져 9차 +50 스킬을 두고 1차가 끼었음 (2026-12-03)
    var lvOf = function (k) { return (s.skillLv && s.skillLv[k.id]) || 0; };
    var spare = DATA.skills.filter(function (k) { return k.tier <= s.tier; }).sort(function (a, b) { return lvOf(b) - lvOf(a) || b.tier - a.tier; }).map(function (k) { return k.id; });
    var fix = function (arr) { if (!Array.isArray(arr)) return arr; var out = arr.map(function (id) { return id === null || ok(id) ? id : null; }); out.forEach(function (id, i) { if (id === null && arr[i] !== null) { var f = spare.filter(function (x) { return out.indexOf(x) < 0; })[0]; out[i] = f || null; } }); return out; };
    s.slots = fix(s.slots); if (Array.isArray(s.presets)) s.presets = s.presets.map(function (p) { return Array.isArray(p) ? fix(p) : p; });
    return s;
  }
  friendCap(state);
  // 11차 물 (2026-11-17): a 10th-job save that already beat 루나틱 10-31 (its last stage, not to be fought again) gets the
  // 11th job now. Its celebration is owed (state.tierShow, saved): it plays once the game has begun and no window is
  // open — not behind the update screen or under the 「돌아왔어요」 window (final review), and still next time if the
  // app is left before it played
  if (CW.lateTier) CW.lateTier(state, CW.FRIEND);
  var begun = false;
  // monster codex (2026-11-15): an old save gets its codex filled once from how far it went
  if (CW.dexBackfill) CW.dexBackfill(state);
  var params = new URLSearchParams(location.search);
  // 멸망 코스튬 2차 미리보기 (js/doom-costumes.js): 내 컴퓨터에서 ?doomcos=bell 로 열 때만 그 옷을 입혀 보고, 5초마다 한 번 발동한다. 저장은 그대로.
  var lookAct = null, lookStage = null;   // 멸망 외형 발동: 갈아입은 뒤 기다리는 것 / 이미 발동한 스테이지
  // 군인 냥이 시험 (2026-12-09, 형 GPT 그림 — cos30, 아직 상품 아님): 로컬에서 index.html?trycos=soldier 로만 입는다
  var TRY_COS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && params.get('trycos') === 'soldier' ? { id: 'trySoldier', name: '군인 냥이', art: 'cos30', outfit: null, fx: null }
    // 지팡이판 (cos31, 형: 총 대신 지팡이로): index.html?trycos=wand
    : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && params.get('trycos') === 'wand' ? { id: 'tryWand', name: '정찰대 냥법사', art: 'cos31', outfit: null, fx: null }
    // 아무 코스튬 (움직임 확인용, 2026-12-09): ?trycos=<코스튬 id> — 저장·가진 것과 상관없이 겉모습만
    : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && params.get('trycos') && CW.costumeById && CW.costumeById(params.get('trycos')) ? (function (c) { return { id: c.id, art: c.art, outfit: c.outfit, fx: c.fx || null }; })(CW.costumeById(params.get('trycos'))) : null;
  var DOOM_PREVIEW = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && CW.DOOM_COSTUMES && CW.DOOM_COSTUMES[params.get('doomcos')] || null, doomLoop = 0;
  var FAST = Math.max(1, Math.min(60, +params.get('fast') || 1));

  // 스킬 효과 그림은 게임이 준비된 뒤에 받기 (2026-12-09, 형: 처음 열 때 로딩 줄이기). 첫 로딩 측정(아이폰 15 흉내·느린 4G)에서
  // fx·fx3d·fx-wood가 만들어질 때 모든 차수 스킬의 그림(fx-* 28장 3.25MB, 세계수 wt-* 등)을 한꺼번에 불러, 냥법사·몬스터 그림과
  // 같은 회선을 나눠 쓰느라 게임 준비가 늦었음. 셰이더 미리 만들기(warm)는 그대로 지금 — 그림이 없어도 같은 프로그램이 만들어짐.
  // 그림 받기만 three.js ImageLoader 한 곳에서 줄 세워 두었다가, 게임이 준비되면(ready) 한꺼번에 보냄.
  var artGate = (function () {
    var IL = T && T.ImageLoader, LATE = /(^|\/)art\/(fx-|bfx-|wt-|trap-skin|tree-skin)/, waiting = [], open = false;
    if (!IL || !IL.prototype || typeof IL.prototype.load !== 'function') return function () {};
    var load = IL.prototype.load;
    IL.prototype.load = function (url) {
      if (!open && LATE.test(String((this.path || '') + url))) { waiting.push([this, arguments]); return null; }
      return load.apply(this, arguments);
    };
    return function () {
      if (open) return;
      open = true;
      var list = waiting; waiting = [];
      list.forEach(function (w) { load.apply(w[0], w[1]); });
    };
  })();
  var sc = CW.createScene($('cv'), $('ov')), fx = CW.createFx(sc), snd = CW.sound;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) CW._sc = sc;   // 로컬 시험용 (걷기·뛰기 재기, 2026-12-09)
  // 보스 스킬 · 냥법사 체력 (2026-12-05, js/boss-fight.js): 스테이지 보스 · 던전 골렘 · 겨울 눈사람 · 월드 보스
  // 보스전 물약 (2026-12-07): 연금술 회복 물약 state.alch.heal 을 꺼내 먹고, 자동 먹기는 settings.autoPotion (false 일 때만 꺼짐)
  var bfight = CW.createBossFight ? CW.createBossFight(sc, fx, {
    carry: { left: function () { return (state.alch && state.alch.heal) || 0; },
      take: function () { if (!state.alch || !(state.alch.heal > 0)) return false; state.alch.heal--; return true; } },
    // 기본 켜짐: 방치해도 지역 보스(20초)를 버티게 — 꺼 두고 직접 먹어도 됨
    auto: function () { return !(state.settings && state.settings.autoPotion === false); },
    setAuto: function (v) { state.settings.autoPotion = !!v; save(); },
    onDrink: function () { save(); }
  }) : null;
  var art = {}, ready = false, rot = CW.rotation(state), castT = 0.6, nowSlot = -1, boss = null, spawnT = 0, st = CW.stats(state);
  var thumbs = null, region = -1, preview = null, pendingTier = [], saveT = 0, uiT = 0, panelT = 0, lastSlot = -2, restT = 0;

  function refreshStats() {
    st = CW.stats(state);
    // 펫 버프 (2026-11-23): multiplied on top while it lasts, like a potion (petBuff is set further down)
    if (typeof petBuff !== 'undefined' && petBuff && CW.petBuffApply) CW.petBuffApply(st, petBuff);
    if (typeof bfight !== 'undefined' && bfight) bfight.setMax(st.hpMax);   // 체력 물약 등으로 최대 체력이 바뀌면 남은 비율 그대로
    // titles earned along the way (2026-11-14)
    var got = CW.titleCheck ? CW.titleCheck(state) : [];
    if (got.length && typeof ui !== 'undefined' && ui && ui.toast) got.forEach(function (id) { ui.toast('새 칭호 획득 · ' + CW.titleById(id).name + ' — 프로필에서 장착할 수 있어요.'); });
  }
  // equipment changes the wizard's picture (hat/robe colour, jewellery, staff glow)
  var lastLook = null;
  var gained = { gold: 0, xp: 0, gems: 0, dmg: 0, t: 0, more: [] };
  var heroArtId = 'hero', lastCos = null, artWait = {}, artFail = {};
  // costume pictures are fetched the first time they are needed, then the look and the cards refresh
  // monster pictures likewise, when their region is reached
  function needArt(id) {
    var cos = CW.COSTUME_ART.indexOf(id) >= 0 || /^cos\d+-v\d$/.test(id), mon = (CW.MON_ART || []).indexOf(id) >= 0;
    if (!id || art[id] || artWait[id] || (!cos && !mon)) return;
    artWait[id] = true;
    CW.loadArt([id]).then(function (m) {
      if (!m[id]) { artFail[id] = true; return; }
      art[id] = m[id]; if (thumbs) delete thumbs[id];
      if (cos) applyLook(true);
      if (ui && (cos || ui.currentTab() === 'stage')) ui.renderPanel(true);
    });
  }
  // the picture for a monster, or null while it is still loading (a failed load falls back to a stand-in)
  function mobArt(id, fallback) {
    if (art[id]) return art[id];
    if (artFail[id] || (CW.MON_ART || []).indexOf(id) < 0) return art[fallback] || null;
    needArt(id); return null;
  }
  function regionArt(r) { var R = CW.regionAt(state.diff, r); return R ? R.monsters.concat(R.minis || [], [R.boss.art]) : []; }
  // wide pictures (crabs, turtles, snakes) are drawn a little shorter so every monster takes about the same room
  function fitHeight(a, h) { return a.aspect > 1.05 ? h / Math.pow(a.aspect, 0.45) : h; }
  var VIEW_IDS = ['hero-v0', 'hero-v1', 'hero-v2', 'hero-v3'];
  // pictures that have four views (the user's turnarounds, 2026-11-15): the plain wizard (staff cut out and put in its
  // paw), and every costume (staff drawn in; cos11/cos16 2026-11-15, the other sixteen 2026-11-17, rigs js/rig.js
  // VIEW_RIGS); a costume's views are fetched when it is worn
  var VIEW_SETS = { hero: VIEW_IDS };
  CW.COSTUME_ART.forEach(function (c) { VIEW_SETS[c] = [0, 1, 2, 3].map(function (i) { var same = (CW.COSTUME_VIEW_SAME || {})[c] || {}; return c + '-v' + (same[i] === undefined ? i : same[i]); }); });
  // the staff cut out of the plain wizard's picture, trimmed to itself, with where the paw holds it (rig armL.p) and
  // where its star is (armL.tip), in picture heights from its bottom-left — for the side views' paws (scene.js)
  function staffPiece(cv, base, mk) {
    var W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data, x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    var bw = x1 - x0 + 1, bh = y1 - y0 + 1, c = document.createElement('canvas'); c.width = bw; c.height = bh;
    c.getContext('2d').drawImage(cv, x0, y0, bw, bh, 0, 0, bw, bh);
    var cr = base.crop, k = W / cr.cw, A = base.rig.armL;
    function at(q) { return [((q[0] - cr.x0) * k - x0) / H, (y1 + 1 - (q[1] - cr.y0) * k) / H]; }
    var g = at(A.p), t = at(A.tip);
    return { tex: mk(c), w: bw / H, h: bh / H, gx: g[0], gy: g[1], tx: t[0], ty: t[1] };
  }
  // 프레임 애니메이션 (2026-11-25, js/hero-frames.js): the worn look's drawn walk and cast frames, fetched the first time the
  // look is worn (only that look's — all 29 would be tens of MB) and, for the plain wizard, painted with the hat and cape
  // colours like its pictures. A look without frames keeps its jointed pictures.
  var frameImgs = {};
  function frameImg(pic) {
    return frameImgs[pic] || (frameImgs[pic] = new Promise(function (res) {
      // decoded off the main thread before it is drawn (2026-12-08): eight sheets unpacked on the spot by drawImage stopped
      // the opening screen for most of a second on a 4×-slowed phone emulation
      var im = new Image(), done = false;
      function ok() { if (!done) { done = true; res(im); } }
      im.onload = function () { if (!im.decode) ok(); };
      im.onerror = function () { if (!done) { done = true; delete frameImgs[pic]; res(null); } };
      im.src = (CW.ART_BASE || 'art/') + pic + '.webp';
      if (im.decode) im.decode().then(ok, function () { if (im.complete && im.naturalWidth) ok(); });
    }));
  }
  // runs the steps one after another, each in its own turn so the page can draw between them (a long picture job split
  // into pieces does not stop the screen, 2026-12-08); a step that throws is noted and the others go on
  function inTurns(steps, done) {
    var i = 0;
    (function next() {
      if (i >= steps.length) { if (done) done(); return; }
      try { steps[i++](); } catch (e) { noteError(e); }
      setTimeout(next, 0);
    })();
  }
  // 그림 속 보폭 (2026-12-09, 형: 발바닥이 땅에 딱 붙게): 옆 걷기 8칸에서 디딘 발이 뒤로 옮겨 가는 거리 × 2 = 한 바퀴(두 걸음)에
  // 몸이 가야 할 거리(키 1.02 기준). 벌마다 그림이 달라 0.37~0.74로 재졌음 → 0.38~0.72로 묶어 씀. 걸음 그림을 넘기는 빠르기 = 간 거리 / 이 값
  var FRAME_STRIDE = { cos1: 0.61, cos2: 0.6, cos3: 0.48, cos4: 0.58, cos5: 0.51, cos6: 0.38, cos7: 0.49, cos8: 0.55, cos9: 0.47, hero: 0.42, cos10: 0.61, cos11: 0.72, cos12: 0.44, cos13: 0.54, cos14: 0.59, cos15: 0.62, cos16: 0.57, cos17: 0.58, cos18: 0.52, cos19: 0.54, cos20: 0.65, cos21: 0.47, cos22: 0.5, cos23: 0.67, cos24: 0.7, cos25: 0.43, cos26: 0.64, cos27: 0.66, cos28: 0.64, cos29: 0.72, cos30: 0.38, cos31: 0.46, cos32: 0.46 };
  function applyFrames(id, l, key, mk) {
    var F = id && CW.HERO_FRAMES && CW.HERO_FRAMES[id];
    if (!F) { sc.setHeroFrames(null); return; }
    var jobs = [];
    Object.keys(F).forEach(function (v) { Object.keys(F[v]).forEach(function (act) { jobs.push(frameImg(F[v][act].pic).then(function (im) { return { v: v, act: act, im: im }; })); }); });
    Promise.all(jobs).then(function (list) {
      if (lastLook !== key) return;
      var out = {};
      // one sheet a turn, the game's frames going on between (2026-12-08: all at once was one long stop)
      inTurns(list.map(function (j) {
        return function () {
          if (!j.im || lastLook !== key) return;
          var L = F[j.v][j.act], cv = id === 'hero' ? CW.paintFrames(j.im, L, l) : id === 'cos31' && CW.paintWand ? CW.paintWand(j.im, l, wandStarsSheet(L)) : j.im;
          (out[j.v] = out[j.v] || {})[j.act] = Object.assign({ tex: mk(cv) }, L);
        };
      }), function () { if (lastLook === key) { out.stride = FRAME_STRIDE[id] || 0.5; sc.setHeroFrames(out); } });
    }).catch(noteError);
  }
  // 기본 냥이 = 지팡이 든 정찰대 냥법사 (cos31, 2026-12-09, 형: 내것만 기본냥이로): 형꺼에서 코스튬을 안 입었을 때(별빛 견습복)만
  // 그 그림을 쓴다. 코스튬·던전 탐험 모습·친구꺼는 그대로. 되돌리려면 BASE_WAND를 false로.
  var BASE_WAND = true;
  function baseWandOn() { return BASE_WAND && !CW.FRIEND; }
  // 정찰대 냥법사 별 자리 (CW.paintWand가 그 둘레만 등급 색으로): 그림 한 장 = rig armL.tip(1254 눈금)을 자른 그림 픽셀로,
  // 걷기·공격 시트 = 칸마다 tips(u 칸 왼쪽부터, v 칸 아래부터)
  function wandStarsArt(a) {
    var q = a && a.rig && a.rig.armL && a.rig.armL.tip, cr = a && a.crop, cv = a && a.canvas;
    if (!q || !cr || !cv) return null; var k = cv.width / cr.cw;
    return [[(q[0] - cr.x0) * k, (q[1] - cr.y0) * k, 95 * k]];
  }
  function wandStarsSheet(L) {
    if (!L || !L.tips) return null;
    return L.tips.map(function (t, i) { return t && [((i % L.cols) + t[0]) * L.cw, (Math.floor(i / L.cols) + 1 - t[1]) * L.ch, 0.13 * L.ch]; }).filter(Boolean);
  }
  CW.baseWandOn = baseWandOn;   // (카드·얼굴·월드 보스 동료도 이걸 봄)
  try { document.documentElement.classList.toggle('wand-base', baseWandOn()); } catch (e) {}
  function baseLook(cl) {
    if (!BASE_WAND || CW.FRIEND || DOOM_PREVIEW || TRY_COS || cl.id !== 'basic') return cl;
    return { id: 'basicWand', art: 'cos31', outfit: null, fx: null };
  }
  // 프로필 얼굴(왼쪽 위 동그라미)이 입은 코스튬을 따라감 (2026-12-09, 형: 코스튬 입었는데 얼굴이 안 바뀜). 기본(별빛 견습복)은
  // CSS 그대로 — 형꺼 정찰대 냥법사(html.wand-base), 친구꺼 옛 냥법사. 코스튬은 전시 그림의 머리 자리(CW.ICO.cosFace)
  function profileFace(cl) {
    var el = document.querySelector('#hud .nh-face'); if (!el) return;
    var id = cl && cl.id === 'basicWand' ? 'basic' : cl && cl.id, f = id && id !== 'basic' && CW.ICO && CW.ICO.cosFace ? CW.ICO.cosFace(id) : null;
    el.style.backgroundImage = f ? 'url(' + f.url + ')' : ''; el.style.backgroundSize = f ? f.size : ''; el.style.backgroundPosition = f ? f.pos : '';
  }
  function applyLook(silent) {
    var l = CW.lookOf(state), cl = baseLook(DOOM_PREVIEW || TRY_COS || CW.costumeLook(state)), key = CW.lookKey(l) + '|' + cl.id + '|' + (art[cl.art] ? cl.art : 'hero') + '|' + (VIEW_SETS[cl.art] || []).filter(function (id) { return art[id]; }).length;
    if (key === lastLook || !art.hero) return;
    var first = lastLook === null; lastLook = key;
    var base = art[cl.art];
    if (!base) { needArt(cl.art); base = art.hero; }
    if (base.id !== heroArtId) { heroArtId = base.id; sc.setHero(base); }
    l.outfit = base.id === 'hero' ? cl.outfit : null; l.fx = cl.fx;
    function mk(cv) { var t = new T.CanvasTexture(cv); t.minFilter = T.LinearMipmapLinearFilter; if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; t._look = true; return t; }
    var painted = CW.paintHero(base, l), tex;
    if (base.id === 'cos31' && CW.paintWand) painted = CW.paintWand(painted, l, wandStarsArt(base));   // 정찰대 냥법사: 지팡이 별에 등급 색
    tex = mk(painted);
    sc.setHeroTexture(tex); fx.setStaffColor(CW.staffColor(l));
    // The staff is cut out of the picture so the wizard can swing it (staff-split.js); a costume picture is cut once, the
    // plain wizard once per look (its hat, cape and gems are painted on). Cutting takes a moment (most on a phone), so the
    // whole picture shows first and the cut one takes over a little later, unless the look has changed again by then.
    var cutKey = base.id === 'hero' ? 'hero|' + CW.lookKey(l) + '|' + cl.id : base.id;
    // (which pixels are the staff is worked out by a worker first: CW.splitStaffSoon, 2026-12-08)
    if (CW.splitStaff && base.rig && base.rig.armL && base.rig.armL.cap && base.crop) setTimeout(function () {
      if (lastLook !== key) return;
      (CW.splitStaffSoon ? CW.splitStaffSoon(painted, base.crop, base.rig, cutKey) : Promise.resolve()).then(cutNow, cutNow);
    }, 60);
    function cutNow() {
      if (lastLook !== key) return;
      try { var parts = CW.splitStaff(painted, base.crop, base.rig, cutKey); sc.setHeroTexture(tex, { body: mk(parts.body), staff: mk(parts.staff) }); }
      catch (e) { /* the whole picture stays */ }
      // the plain wizard with no costume turns to where it looks, drawn from four sides (2026-11-15): each side view gets
      // the same hat and cape colours, and the staff just cut out goes into its paw. One side a turn (2026-12-08: the cut
      // and all four sides in one go stopped the opening screen for over half a second on a 4×-slowed phone emulation)
      if (!parts || !useViews || base.id !== 'hero') return;
      var sides = [];
      inTurns(VIEW_IDS.map(function (id) { return function () { if (lastLook === key) sides.push(mk(CW.paintHero(art[id], l))); }; }), function () {
        if (lastLook !== key || sides.length !== VIEW_IDS.length) return;
        try { sc.setHeroViews(VIEW_IDS.map(function (id) { return art[id]; }), sides, staffPiece(parts.staff, base, mk)); } catch (e) { sc.setHeroViews(null); }
      });
    }
    var vset = VIEW_SETS[base.id], useViews = !!vset && (base.id !== 'hero' || (!cl.fx && !l.outfit));
    if(cl.id==='explorer') useViews=!!vset;
    useViews=useViews && vset.every(function (id) { if (!art[id]) needArt(id); return art[id]; });
    if (!useViews) sc.setHeroViews(null);
    else if (base.id !== 'hero') sc.setHeroViews(vset.map(function (id) { return art[id]; }), vset.map(function (id) { return base.id === 'cos31' && CW.paintWand && l.staff >= 0 ? mk(CW.paintWand(art[id].canvas, l, wandStarsArt(art[id]))) : art[id].tex; }), null);
    if (sc.setHeroFrames) applyFrames(useViews ? base.id : null, l, key, mk);
    if (cl.id !== lastCos) { lastCos = cl.id; sc.setCostumeFx(cl.fx); fx.setCostume(cl.fx); }
    profileFace(cl);
    if (DOOM_PREVIEW && !doomLoop) doomLoop = setInterval(function () { if (!document.hidden) fx.costumeAct(DOOM_PREVIEW.act); }, 5200);
    if (!first && !silent) { fx.levelUp(state.tier, CW.staffColor(l), true); ui.toast('캐릭터 모습이 변경됐어요.'); }
  }
  function hexCss(h) { return '#' + ('000000' + h.toString(16)).slice(-6); }
  function isBright(R) { var c = new T.Color(R.sky); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.55; }
  function save() {
    if (libraryStale()) return false;
    CW.restoreFieldItems(state);
    return CW.save(state, storage);
  }

  // ---------- stage & region ----------
  function syncRegion() {
    // the sky world's regions are scene regions 10-19 (하늘 세계, 2026-11-17)
    var r = CW.stageInfo(state.stage).region, key = CW.sceneRegion(state.diff, r);
    if (key === region) return;
    // into the other world: its little ones are another kind, so the old ones run off (하늘 세계 졸개, 2026-11-17)
    if (region >= 0 && (region >= 10) !== (key >= 10) && sc.minions) sc.minions.scatter();
    region = key; var R = CW.regionAt(state.diff, r);
    regionArt(r).concat(regionArt(r + 1)).forEach(needArt);
    sc.setRegion(key, R); fx.setRegion(R); fx.setBright(isBright(R));
    if (ready) ui.banner(R.name);
  }
  function aliveMobs() { return sc.mobs().filter(function (m) { return m.alive; }); }
  function clearField(silent) {
    if (bfight) bfight.stop();
    fx.clear();
    if (silent) sc.clearMobs(); else aliveMobs().forEach(function (m) { sc.killMob(m, 0xffffff, false); });
    boss = null; pendingBossEntry = null; wave.left = 0;
  }
  // Normal monsters come in crowds: each one has a third of a stage monster's health and gold,
  // and every three of them count as one kill toward the stage.
  var CROWD = CW.CROWD, smallKills = 0, wave = { left: 0, t: 0 }, trimT = 0;
  function dismissFarthest() {
    var H = sc.heroState(), far = null, fd = -1;
    aliveMobs().forEach(function (m) { if (m.boss || m.elite) return; var d = (m.x - H.x) * (m.x - H.x) + (m.z - H.z) * (m.z - H.z); if (d > fd) { fd = d; far = m; } });
    if (far) sc.dismissMob(far);
  }
  function crowdMax() { return CW.crowdCap(sc.getQuality(), CW.diffOf(state).extraMobs); }
  // dungeons keep the field size they had before monsters were split finer (2026-11-15): they pay by the number of kills
  function dunCap() { var q = 'high', extra = CW.diffOf(state).extraMobs; return q === 'low' ? 7 + Math.round(extra / 2) : q === 'mid' ? 10 + Math.round(extra * 0.75) : 14 + extra; }
  // each wave brings two to four kinds of the region's monsters, taking turns so every kind keeps showing up
  var waveKinds = [], kindTurn = 0;
  function pickKinds(R) {
    var n = Math.min(R.monsters.length, 2 + Math.floor(Math.random() * 3)); waveKinds = [];
    for (var k = 0; k < n; k++) waveKinds.push(R.monsters[(kindTurn + k * 3) % R.monsters.length]);
    kindTurn = (kindTurn + 1) % R.monsters.length;
  }
  // ---------- 사냥 몰이 · 정예 몬스터 (2026-12-09, 형: 때려잡는 재미 1번·3번; DATA.balance.hunt / elite) ----------
  // Where every monster falls to one blow the field could not keep up: the wizard stood with no one to aim at 22–62 % of
  // the time and the four skills took turns on one or two newcomers (measured with the owner's save, dev/cast-audit.cjs).
  // hunt.hot: that share over the last seconds; hunt.fast: the next ones come sooner (tick). purse/kAt: what the kills may still be paid (killPayMul).
  var HUNT = DATA.balance.hunt, ELITE = DATA.balance.elite, hunt = { hot: 0, fast: false, purse: undefined, kAt: 0 }, eliteT = 12 + Math.random() * 8, eliteMob = null;
  // the most kills a second the field could bring before: one wave of the whole field, a monster every 0.11 s × 3/CROWD,
  // and HUNT.lag s for it to start, walk in and fall
  function oldKillRate() { var n = crowdMax(); return n / (HUNT.lag[CW.PHONE ? 0 : 1] + n * 0.11 * 3 / CROWD); }
  // what this kill pays (1 = whole): while monsters fall faster than the old field could bring them, each pays that much less,
  // so gold, experience and the count toward the stage per second stay what they were (payKeep) — more to knock down, not more pay
  // (a purse that fills at that old most, holding at most 2 s of it: a kill takes its whole pay from the purse while there is
  // one, the rest of what is left when there is less. Counted this way the pay per second is exactly the old most however the
  // kills bunch up — paying each kill old/now by the kills a second lately came to 11 % more, the bunches being paid high.)
  // n: how many kills' pay it asks for (정예: as many as its health is monsters)
  function killPayMul(n) {
    n = n || 1;
    if (!HUNT.payKeep) return n;
    var old = oldKillRate(), cap = old * 2;
    hunt.purse = hunt.purse === undefined ? cap : Math.min(cap, hunt.purse + Math.max(0, clockT - hunt.kAt) * old); hunt.kAt = clockT;
    var p = Math.min(n, hunt.purse); hunt.purse -= p;
    return p;
  }
  function spawnElite() {
    var info = CW.stageInfo(state.stage), R = CW.regionAt(state.diff, info.region);
    if (!waveKinds.length || R.monsters.indexOf(waveKinds[0]) < 0) pickKinds(R);
    var id = waveKinds[Math.floor(Math.random() * waveKinds.length)], a = mobArt(id, R.monsters[0]); if (!a) return false;
    // its health: a few monsters' worth, or what the slotted skills deal one monster in ELITE.secs seconds when that is more
    // (as a boss's health follows the player's own boss damage, bossFightHp) — about four casts for one who fells the rest at once
    var base = CW.huntHp(state) / CROWD, dmg = 0, time = 0;   // (2026-12-09 쌔지는 재미: 보통 몬스터와 같은 사냥 체력 economy.huntHp에서)
    (state.slots || []).forEach(function (sid) { var s = CW.skillById(sid); if (!s) return; dmg += CW.hitDamage(st, s, { boss: false, avg: true }) * CW.surgeFactor(st) * CW.weakFactor(state, st, s); time += CW.castTime(s, st.speedMul); });
    var hp = Math.max(base * ELITE.hpMul, time > 0 ? dmg / time * ELITE.secs : 0);
    if (!(hp > 0) || !isFinite(hp)) return false;
    eliteMob = sc.spawnMob({ art: a, id: id, height: fitHeight(a, 0.97 * ELITE.size), hp: hp, entry: 'run', elite: true });
    eliteMob.elitePay = Math.max(1, Math.min(ELITE.pay, hp / base));
    return true;
  }
  function spawnNormal() {
    var info = CW.stageInfo(state.stage), R = CW.regionAt(state.diff, info.region);
    if (!waveKinds.length || R.monsters.indexOf(waveKinds[0]) < 0) pickKinds(R);
    var id = waveKinds[Math.floor(Math.random() * waveKinds.length)], a = mobArt(id, R.monsters[0]); if (!a) return;
    var entry = Math.random() < 0.8 ? 'run' : 'leap';   // (2026-12-10, 형: 하늘에서 날아서 와) 하늘에서 떨어지는 'drop'은 뺌, 'leap'은 낮게 깡충
    sc.spawnMob({ art: a, id: id, height: fitHeight(a, 0.9 + Math.random() * 0.14), hp: CW.huntHp(state) / CROWD, entry: entry });   // 보이고 싸우는 체력 (2026-12-02 성장 예산표 economy.fieldHp → 2026-12-09 사냥 몬스터 체력 economy.huntHp)
  }
  // the little ones (js/minions.js): the user's six small-fry pictures, mixed at random in every region (2026-11-16);
  // they bring nothing and count for nothing. Their pictures are fetched once, the first time any are wanted.
  // Size: about 80 % of a monster (2026-11-17, the user: 키우되 몬스터의 80% — they were about 55 %; as big as a monster
  // they would be taken for the ones that count)
  // each world's own kinds (하늘 세계 2026-11-17), fetched the first time that world wants one
  var minionArt = {}, minionLoad = {};
  function minionPick() {
    var w = CW.worldOf(state.diff);
    if (!minionLoad[w]) minionLoad[w] = CW.loadArt(CW.minionKinds(w).map(function (k) { return k.id; })).then(function (m) { Object.assign(minionArt, m); });
    var k = CW.pickMinionKind(minionArt, null, w), a = k && minionArt[k.id];
    return a ? { art: a, height: fitHeight(a, 0.72 + Math.random() * 0.11), fly: !!k.fly } : null;
  }
  var mins = sc.minions;
  var pendingBossEntry = null;
  // 보스 체력 (2026-12-07, 형: 보스가 스킬 몇 방에 죽어서 재미없다 → 체력도 올림): 지금 내 보통 보스 딜(초당)로 minSec 초는 버팀 —
  // 원래 체력보다 낮아지지는 않음(벽 보스는 그대로), 다 키운 사람도 보스와 15~20초는 주고받음. 보상은 그대로
  // → 2026-12-09 (형: 세질수록 녹아 성장 재미가 없다): 처음 만나는 하위 보스는 체력 자체가 12~18초감(economy.stageBossHp miniSec)이라
  //   바닥은 8/12초로 낮춤 — 키운 뒤 다시 만나면 금방 쓰러져 큰 티가 남
  function bossFightHp(info) {
    var hp = CW.stageBossHp(state), ms = DATA.balance.bossSkill.minSec, sec = ms && (info.isRegionBoss ? ms.region : ms.mini);
    if (!(sec > 0) || !CW.bossDpsTypical) return hp;
    var per = CW.bossDpsTypical(state, st, info.timeLimit || 30);
    return per > 0 ? Math.max(hp, per * sec) : hp;
  }
  function startBoss(manual) {
    // 월드 보스 도전 시작을 기다리는 동안(서버 답·보스 그림, 검토 R10)은 스테이지 보스가 저절로 시작하지 않음: state.bossTry는 그대로
    // 남아 월드 보스 싸움이 끝난 뒤 시작 — 그 사이에 스테이지 보스가 끼어들면 서버가 이미 쓴 도전이 싸움 없이 사라졌음
    if (wbWait) { state.bossTry = true; if (manual) pendingBossEntry = { stage: state.stage, diff: state.diff || 0 }; return; }
    goalCount('bossTry', 1);
    var stage = state.stage, diff = state.diff || 0;
    if (manual === undefined) manual = !!(pendingBossEntry && pendingBossEntry.stage === stage && pendingBossEntry.diff === diff);
    var info = CW.stageInfo(stage), R = CW.regionAt(diff, info.region);
    if (CW.storyUI && CW.storyOnBossStart) CW.storyUI.push(CW.storyOnBossStart(state, stage, diff));   // 이야기: 지역 보스 첫 도전 (js/story.js)
    if (mins) mins.scatter();
    clearField(false);
    var sb = CW.stageBoss(stage, diff), a = mobArt(sb.art, R.boss.art) || mobArt(R.boss.art);
    if (!a) {
      pendingBossEntry = manual ? { stage: stage, diff: diff } : null;
      needArt(sb.art); restT = 0.3; state.bossTry = true; return;
    }
    var name = sb.name;
    // bosses are drawn clearly bigger than the crowd: a stage boss about twice a monster, the region boss more
    var mob = sc.spawnMob({ art: a, id: sb.art, height: fitHeight(a, info.isRegionBoss ? 2.45 : 2.0), hp: bossFightHp(info), boss: true, regionBoss: info.isRegionBoss, name: name });
    boss = { mob: mob, time: info.timeLimit, info: info, name: name, stage: stage, diff: diff, manual: manual };
    if (sc.heroRevive) sc.heroRevive();
    if (bfight) bfight.start({ key: sb.art, kind: info.isRegionBoss ? 'region' : 'mini', p: diff * 310 + stage, timeLimit: info.timeLimit, mob: mob, hpMax: st.hpMax,
      onDown: function () { if (boss && boss.mob === mob && mob.alive) bossFail('down'); } });
    fx.bossEnter(mob, info.isRegionBoss);
    snd.play('boss');
  }
  function onStageMoved(kind) {
    smallKills = 0;
    if (PL) PL.stage(state.stage);   // 운영실 진행 기록: 1분 몫의 가장 높은 스테이지
    syncRegion();
    if (kind === 'hold') { ui.toast('도전 버튼을 눌러 보스전을 시작하세요.'); return; }
    if (kind === 'boss') startBoss(false);
  }

  // ---------- combat ----------
  var CRIT_FLASH = { 4: 'rgba(160,250,255,0.25)', 5: 'rgba(255,90,170,0.28)', 6: 'rgba(255,255,255,0.32)', 7: 'rgba(130,255,110,0.32)' };
  // Damage on its way (2026-11-17, user: '어떤 스킬은 빠르고 어떤 스킬은 시간 걸려서 스킬이 씹혀'): a slow spell (식인 꽃,
  // 대혜성…) lands late, and a quick one cast after it used to finish its monster first, so the slow one's blow had no one
  // left. Now each cast books the damage it will deal on the monsters it aims at (m.book), the next cast passes over a
  // monster whose booked damage already covers its health, and a booking is let go as its hits land (or after BOOK_T).
  // A blow that still finds no one is moved on in fx.js (c.hit: the nearest one standing, or the next one to come).
  // (Holding the next cast until fresh monsters came was tried and dropped: it slowed the whole rotation, 12% fewer kills.)
  var clockT = 0, BOOK_T = 3;
  function bookedOn(m) {
    if (!m.book) return 0;
    var n = 0;
    m.book = m.book.filter(function (b) { return b.left > 0 && b.until > clockT; });
    m.book.forEach(function (b) { n += b.left; });
    return n;
  }
  function doomed(m) { return !m.boss && m.hp - bookedOn(m) <= 0; }
  // 바로 겨누기 (js/fx.js canAim): a monster walking in is a target as soon as it is on the field, not only once it stops
  function aimable(m) { return fx.canAim ? fx.canAim(m) : m.arrived; }
  function bookCast(skill, mul, targets) {
    var list = [];
    // a wide spell lands on everyone on the field: it books its blow on each monster standing there now
    if (skill.targets >= 99) targets = aliveMobs().filter(aimable);
    targets.forEach(function (m) {
      if (m.boss) return;
      var b = { mob: m, left: CW.hitDamage(st, skill, { boss: false, critTier: 0, even: true }) * mul, until: clockT + BOOK_T };
      (m.book || (m.book = [])).push(b); list.push(b);
    });
    return list;
  }
  function onHit(skill, mul, book) {
    var libraryHit = false;
    // from: where a wide spell burst (js/fx.js c.hit) — the crowd is knocked out from there
    return function (mob, frac, power, from) {
      if (!mob || !mob.alive) return;
      var ct = CW.rollCrit(st), crit = ct > 0;
      var dmg = CW.hitDamage(st, skill, { boss: mob.boss, critTier: ct, even: true, frozen: mob.frozen > 0, shocked: mob.shocked > 0 }) * (frac === undefined ? 1 : frac) * (mul || 1);
      if (book) book.forEach(function (b) { if (b.mob === mob) b.left -= dmg; });
      if (dun && mob === dun.golem) { if(dun.kind==='mana'&&CW.expeditions.track(state,'mana',dun).step>=2)dmg*=1.25; dun.dmg += dmg; } else mob.hp -= dmg;
      mob.lastCol = skill.color;
      if (mob.elite && sc.mobBar) sc.mobBar(mob, mob.hp / mob.maxHp);
      // a boss freezes now and then, not under every ice spell (it would stand frozen the whole fight)
      if (skill.status === 'freeze') { if (!mob.boss) mob.frozen = Math.max(mob.frozen, 1.5); else if (!(mob.frzCd > 0)) { mob.frozen = Math.max(mob.frozen, 0.7); mob.frzCd = 2.8; } }
      if (skill.status === 'shock') mob.shocked = 2.2;
      sc.hitMob(mob, crit, (power || 1) * (1 + 0.25 * Math.max(0, ct - 1)), from);
      // water skills: the number in near white — in the skill's own blue it could not be read on the water (2026-11-17,
      // the user: 실제로 타격하는지 모르겠다)
      var numCol = skill.el === 'water' ? '#f4fcff' : hexCss(skill.color);
      sc.damageText(sc.mobTop(mob), CW.fmt(dmg), ct, numCol);
      // the little ones standing near where it landed are knocked out together, with one shared burst
      // (2026-11-18, user: '졸개들한테 타격이 안 들어가는 것 같다'): the reach was 0.8–1.3 round the monster hit, so a
      // wide spell that covers the whole screen (원소 합체 궁극기, 별똥별 비…) left most little ones standing a step away
      // (in a test, twice as many stood within 2 of a hit as were knocked out). Wide spells now reach 2.0 round every
      // monster they land on, the others 1.1–1.6.
      if (mins && !mob.boss) {
        var mk = mins.hitArea(mob.x, mob.z, skill.targets >= 99 ? 2.0 : 1.1 + 0.25 * Math.min(2, power || 1));
        if (mk.n) {
          fx.minionBurst(new sc.THREE.Vector3(mk.x, 0.3, mk.z), mk.n, skill.color); if (mk.n >= 2) snd.play('kill');
          // each little one shows the damage the same spell would deal it, with its own critical roll (2026-11-16, user:
          // "졸개도 스킬에 맞고 대미지를 몬스터 + 졸개까지 다 보여줘"); they still bring nothing and count for nothing
          // (at most 8 numbers a hit, so a wide reach does not flood a phone with text)
          mk.hits.forEach(function (h, hi) {
            if (hi >= 8) return;
            var mt = CW.rollCrit(st), md = CW.hitDamage(st, skill, { boss: false, critTier: mt, even: true }) * (frac === undefined ? 1 : frac) * (mul || 1);
            sc.damageText(new sc.THREE.Vector3(h.x, h.y, h.z), CW.fmt(md), mt, numCol);
          });
        }
      }
      // 크리티컬(2026-11-17, 치명타 다음 단계)은 빼고 셈 — 흔들림·번쩍임은 예전처럼 루나(옛 울트라)부터
      var cv = ct > 1 ? ct - 1 : ct;
      if (cv >= 3) { sc.shake(Math.min(0.42, 0.08 * cv)); if (cv >= 4) sc.flash(CRIT_FLASH[Math.min(cv, 7)], cv >= 5 ? 0.24 : 0.18); }
      gained.dmg = Math.max(gained.dmg, dmg);
      snd.play(crit ? 'crit' : 'hit');
      if (mob.hp <= 0) onDeath(mob, skill);
      if (dun && dun.magic) { dun.magic.hit(mob, dmg, !libraryHit); libraryHit = true; }
    };
  }
  // monster codex (2026-11-15): the first kill of each kind is written down, in stage fights and dungeons alike;
  // the id is the one meant to appear even when a stand-in picture was shown, the region is the monster's own
  function dexKill(id) {
    if (!id || !CW.dexRecord) return;
    if (CW.dexRecord(state, id, null, Date.now()) !== 'new') return;
    var r = state.dex[id].r;
    if (CW.dexDot) CW.dexDot(true);
    if (CW.dexRegion(state, r).done) { refreshStats(); ui.toast(CW.dexRegionData(r).name + ' 도감 완성! ' + CW.dexBonusText()); }
  }
  function onDeath(mob, skill) {
    goalCount('kills', 1);
    sc.killMob(mob, skill.color, mob.boss);
    var pos = sc.mobPos(mob);
    if (dun && dun.library) { dun.kills++; dun.magic.death(mob); return; }
    if (dun && dun.tower) { dun.kills++; fx.coinPop(pos, mob.boss ? 4 : 2); snd.play('kill'); return; }
    dexKill(mob.id);
    if (mob.boss && boss && boss.mob === mob) { bossWin(pos); return; }
    if (dun) { dun.kills++; if(mob.expeditionTarget){dun.finds++;fx.coinPop(pos,3);} if (CW.idleNote) CW.idleNote({ kill: 1 }); if (dun.kind === 'gold') { fx.coinPop(pos, 4); flyCoins(pos, 2); } else fx.coinPop(pos, 2); snd.play('kill'); return; }
    // 사냥 몰이: what a kill pays while they fall faster than the old field brought them (killPayMul); 정예: as many kills as its health
    // huntPay: 단단해진 사냥 몬스터 한 마리 몫 (2026-12-09 쌔지는 재미 — 그 자리 몬스터가 스킬 2번을 버텨 덜 잡는 만큼)
    var pm = killPayMul(mob.elite ? mob.elitePay || 1 : 1), keep = Math.min(1, pm), hp2 = DATA.balance.huntPay || 1;
    var gold = CW.stageGold(state, undefined, st.goldMul) * st.goldMul / CROWD * DATA.balance.killPay * hp2 * pm;
    state.gold += gold; fx.coinPop(pos, mob.elite ? 7 : 3); flyCoins(pos, mob.elite ? 6 : 2); snd.play('kill');
    if (mob.elite) { sc.damageText(pos.clone().add(new T.Vector3(0, 0.9, 0)), '정예 처치!', 0, '#ffd27a'); sc.shake(0.16); }
    var kx = CW.killXp(state) / CROWD * st.xpMul * DATA.balance.killPay * hp2 * pm;
    gained.gold += gold; gained.xp += kx;
    if (PL) PL.money(gold, kx, 1);   // 운영실 진행 기록: 이번 1분 몫에 더하기만
    if (CW.idleNote) CW.idleNote({ kill: 1, gold: gold, xp: kx });   // 방치모드 counts it (js/idle-ui.js)
    onLevel(CW.gainXp(state, kx));
    if (state.bossTry) return;
    smallKills += keep;   // (사냥 몰이: the count toward the stage, the dusts and the field finds keep their old pace too)
    if (smallKills < CROWD) return;
    smallKills -= CROWD;
    // a field kill brings the two dusts (2026-11-17: no diamonds in the field, they come from bosses)
    var r0 = Math.floor(state.runeDust || 0), s0 = Math.floor(state.sigilDust || 0), dz = CW.addKillDust(state); if (CW.idleNote) CW.idleNote(dz);
    gained.runeDust = (gained.runeDust || 0) + Math.floor(state.runeDust) - r0; gained.sigilDust = (gained.sigilDust || 0) + Math.floor(state.sigilDust) - s0;
    if (CW.petFoodWave) CW.petFoodWave(state);   // 펫 간식 (2026-11-23) with the dusts
    var reward = CW.fieldDrop(state);
    if (reward) {
      var idle = CW.idleActive();
      if (idle) {
        if (!state.fieldIdleReport) state.fieldIdleReport = { rune: 0, sigil: 0 };
        CW.countFieldItem(state.fieldIdleReport, reward);
      }
      save();
      if (!idle) ui.fieldPickup(reward);
    }
    var r = CW.onKill(state);
    if (r) onStageMoved(r);
    else autoRetry();
  }
  function bossWin(pos) {
    if (bfight) { bfight.defeat(boss && boss.mob, boss && boss.info && boss.info.isRegionBoss); bfight.stop(); }   // 격파 연출 (js/boss-fx.js)
    var stage = state.stage, key = CW.clearKey(state, stage), first = !state.firstClear[key];
    var gems = CW.bossGems(stage, first) * CW.diffOf(state).gemMul; state.firstClear[key] = true; state.gems += gems;
    var bpay = CW.bossPayMul(CW.stageInfo(stage).isRegionBoss);   // 하위 보스는 단단해진 만큼 더 (2026-12-09, balance.miniPay)
    var gold = CW.stageGold(state, stage, st.goldMul) * CW.BOSS_GOLD * bpay * st.goldMul; state.gold += gold;
    flyCoins(pos, 8);
    var bx = CW.bossXp(state) * bpay * st.xpMul, shards = CW.addShards(state, CW.stageInfo(stage).isRegionBoss);
    var mana = Math.round(CW.manaForBoss(stage, CW.stageInfo(stage).isRegionBoss) * CW.diffOf(state).gemMul); state.mana = (state.mana || 0) + mana;
    var isRB = CW.stageInfo(stage).isRegionBoss, rstone = CW.runeStoneForBoss(state, isRB); state.runeStone = (state.runeStone || 0) + rstone;
    var sstone = CW.addSigilStone(state, CW.sigilStoneForBoss(state, isRB, stage)); if (sstone) gained.sigilStone = (gained.sigilStone || 0) + sstone;
    var sigs = CW.sigilDrop(state, isRB), runeGot = CW.runeDrop(state, isRB);
    gained.gold += gold; gained.gems += gems; gained.xp += bx;
    if (PL) { PL.money(gold, bx, 1); PL.stage(stage, true, false); }   // 운영실 진행 기록: 보스 이김
    var petGot = CW.petBossDrop ? CW.petBossDrop(state, isRB) : null;   // 펫 알 (10%, 지역 보스 확정) + 간식 (2026-11-23)
    if (petGot && petGot.eggs) { gained.more.push({ t: '펫 알 +' + petGot.eggs, c: '#ffe08a' }); if (ui.petDot) ui.petDot(); }
    if (CW.idleNote) CW.idleNote({ kill: 1, gold: gold, xp: bx, rune: rstone });
    onLevel(CW.gainXp(state, bx));
    if (sameBossResult(state.bossResult, boss)) state.bossResult = null;
    var storyStage = state.stage, storyDiff = state.diff || 0, storyFirst = state.best < storyStage;   // 이야기: 처음 깬 지역 보스인지
    var res = CW.onBossResult(state, true);
    if (CW.storyUI && CW.storyOnBossWin) CW.storyUI.push(CW.storyOnBossWin(state, storyStage, storyDiff, storyFirst, !!CW.FRIEND));
    boss = null;
    // no pop-up for a win: the wizard cheers, and what was won scrolls by quietly in the corner list
    sc.slowmo(0.7, 0.3); snd.play('win'); sc.heroCheer(1.5);
    if (mana) gained.more.push({ t: '마력석 +' + CW.fmt(mana), c: '#8fd8ff' });
    if (shards) gained.more.push({ t: '신기 조각 +' + shards, c: '#ffd24a' });
    if (rstone) gained.runeStone = (gained.runeStone || 0) + rstone;   // shown with its picture (ui gainLog)
    if (sigs.length) gained.more.push({ t: '신성력 ' + sigs.map(function (x) { return DATA.grades[x.grade].name; }).join('·'), c: '#8ff59a' });
    if (runeGot.length) gained.more.push({ t: '룬 ' + runeGot.map(function (x) { return DATA.hiGrades[x.grade].name + ' ' + CW.runeById(x.kind).name; }).join('·'), c: '#c9a8ff' });
    if (runeGot.overflow) gained.more.push({ t: '룬 가방이 꽉 차 룬석 +' + CW.fmt(runeGot.overflow), c: '#c9a8ff' });
    gained.t = 1;
    // 전직 (2026-12-02 이야기): the new job works at once (skill slot, aura, save); only the celebration waits for the story
    // (page → 보스 뒤 대사 → 전직 축하 → 토벌 완료 창), see tick()'s calm
    if (res.tierUp) plog('tier', { from: res.tierUp - 1, to: res.tierUp });   // 운영실 진행 기록: 전직
    if (res.tierUp) { doTierEffect(res.tierUp); state.tierShow = res.tierUp; state.tierShowFx = res.tierUp; pendingTier.push({ tier: res.tierUp, at: 1.1 }); }   // tierShow: owed even across a reload
    if (res.final) pendingFinal = { at: 1.4, res: res };
    castT = Math.max(castT, 0.9); restT = 1.1;
    save();
  }
  function onLevel(r) {
    if (!r || !r.levels) return;
    refreshStats(); fx.levelUp(state.tier, 0x7fe3ff, true); snd.play('tier');
    ui.banner('Lv.' + state.level + '!');
    if (r.gems) ui.toast('Lv.' + state.level + ' 달성 · 다이아 +' + r.gems);
  }
  function sameBossResult(result, fight) {
    return result && result.stage === fight.stage && result.diff === fight.diff && result.art === fight.mob.id;
  }
  function validBossPct(value) { return Number.isFinite(value) && value > 0 && value <= 100; }
  function retryBossStage() {
    var target = Math.max(state.best + 1, state.stage + 1);
    return target <= CW.LAST_STAGE && CW.stageInfo(target).isBoss ? target : -1;
  }
  function bossResult() {
    var result = state.bossResult;
    if (!result || boss || dun || state.bossTry || !state.farming || result.diff !== (state.diff || 0) ||
        result.stage !== retryBossStage() || !validBossPct(result.pct)) return null;
    var def = CW.stageBoss(result.stage, result.diff);
    return def && def.art === result.art ? result : null;
  }
  // the usual boss damage a second for a fight at this stage (js/economy.js bossDpsTypical)
  // (2026-11-23 검토) it is 151 made-up fights (3–4 ms on a PC, several times that on a phone) and autoRetry asked again
  // after every few kills for as long as a loss stood: the last answer is kept while the stats (st is a new object on
  // every refreshStats), the spells in the slots and the place stay the same
  var powerMemo = null;
  // 보스전 물약으로 더 채울 수 있는 몫 (2026-12-07): 공짜 병 + 들고 간 회복 물약(한 판 제한까지) × 한 병 회복량
  function potionHeal() { var P = DATA.balance.bossSkill.potion; if (!P) return 0; var c = Math.min((state.alch && state.alch.heal) || 0, P.carryPerFight === undefined ? Infinity : P.carryPerFight); return (P.free + c) * P.heal; }
  function bossPower(stage) {
    var key = stage + '|' + (state.diff || 0) + '|' + state.stage + '|' + (state.slots || []).join(',') + '|' + potionHeal();
    if (powerMemo && powerMemo.st === st && powerMemo.key === key) return powerMemo.v;
    var inf = CW.stageInfo(stage), tl = inf.timeLimit || 30, v = CW.bossDpsTypical(state, st, tl);
    // 보스 스킬 (2026-12-05): 체력이 먼저 바닥나면 그때까지만 — 체력이 모자라 진 판은 체력이 늘어야 다시 도전
    if (CW.bossSurviveSec) v *= Math.min(1, CW.bossSurviveSec(st.hpMax, (state.diff || 0) * 310 + stage, inf.isRegionBoss ? 'region' : 'mini', tl, potionHeal()) / tl);
    powerMemo = { st: st, key: key, v: v };
    return v;
  }
  // 자동 재도전 (2026-11-23): while farming after a loss, go back to the boss once the wizard has grown enough
  function autoRetry() {
    if (wbWait) return false;   // 월드 보스 도전 시작을 기다리는 중 (검토 R10): 다시 도전은 그 뒤에
    var result = bossResult();
    if (!result) return false;
    var power = bossPower(result.stage);
    if (!(result.power > 0)) { result.power = power; save(); return false; }   // a loss saved before this rule: grow from now
    if (!CW.autoRetryReady(state, result, power) || !CW.retryBoss(state)) return false;
    smallKills = 0; syncRegion(); startBoss(false);
    ui.toast('더 강해졌어요 · 보스에 다시 도전해요');
    return true;
  }
  // why: 'down' = 냥법사 체력이 다 떨어짐 (보스 스킬, 2026-12-05), 없으면 시간이 끝남
  function bossFail(why) {
    if (bfight) bfight.stop();
    var fight = boss, mob = fight.mob, previous = state.bossResult;
    var pct = Math.min(100, (mob.hp / mob.maxHp) * 100);
    if (validBossPct(pct)) {
      state.bossResult = {
        stage: fight.stage, diff: fight.diff, art: mob.id, pct: pct, power: bossPower(fight.stage), dv: CW.DMG_VER, down: why === 'down',   // 새 숫자로 잰 기록 (state.js migrateV2) · down: 냥법사 체력이 다 떨어져서 짐
        previous: sameBossResult(previous, fight) && validBossPct(previous.pct) ? previous.pct : null
      };
    }
    boss = null;
    CW.onBossResult(state, false);
    if (PL) PL.stage(fight.stage, false, true);   // 운영실 진행 기록: 보스에게 짐
    // Drop pending impacts from the expired fight before the farming wave comes back.
    fx.clear();
    // 보스가 이긴 것 (2026-12-05 밸런스·움직임 정비): 예전엔 진 쪽인데도 보스가 회색으로 쓰러졌음 → 보스는 한 번 울고 물러나고,
    // 체력이 다 떨어졌으면 냥법사는 주저앉았다가 일어남 (그동안 사냥 쉼)
    if (sc.bossVictory) sc.bossVictory(mob); else sc.killMob(mob, 0x777788, false);
    if (why === 'down' && sc.heroDown) sc.heroDown();
    snd.play('lose');
    restT = why === 'down' ? 1.8 : 0.8; save();
    if (!(fight.manual && ui.showBossResult())) ui.banner(why === 'down' ? '체력이 다 떨어졌어요' : '도전 시간이 끝났어요');
    if (why === 'down') ui.toast('훈련에서 체력을 키우면 보스 스킬을 더 버텨요');
  }
  // 전직 (2026-12-02 이야기 퀘스트, spec 6-8): the effects at once — a fight goes on with the new skill even while a story line
  // waits for a tap — and the celebration later, when the story has shown the page and the 보스 뒤 대사 (tick: calm)
  function doTierEffect(t) {
    var id = DATA.tiers[t - 1].skill;
    if (id) CW.autoSlotNew(state, id);
    sc.setTierAura(t); ui.slots(); save();
  }
  var pendingFinal = null, storyOn = false, storyAt = { s: -1, d: -1 };
  // 이야기 (js/story-ui.js): a celebration owed or on screen (#tierfx is not #modal), or the 토벌 완료 window owed — the next
  // chapter's card and words wait for them (only the page and the 보스 뒤 대사 come before the celebration)
  CW.storyHold = function () { return pendingTier.length > 0 || !!pendingFinal || !!document.getElementById('tierfx'); };
  function showFinal(res) {
    var nd = res.unlocked !== null && res.unlocked !== undefined ? DATA.difficulties[res.unlocked] : null;
    ui.modal('<h2>' + CW.regionAt(state.diff, 9).boss.name + ' 토벌 완료</h2><p class="guide-lead">' + CW.diffOf(state).name + ' 난이도를 완료했어요.</p>' + (nd ? '<div class="guide-section"><h3>다음 난이도 해금 · <strong>' + nd.name + '</strong></h3><p>몬스터와 보스가 더 강해지고 등장 수가 늘어요.</p></div>' : '<div class="guide-section"><p>원하는 지역에서 계속 사냥할 수 있어요.</p></div>'),
      nd ? [{ label: '나중에' }, { label: nd.name + ' 도전', pri: true, fn: function () { G.setDifficulty(res.unlocked); } }] : [{ label: '확인', pri: true }], { variant: 'guide' });
  }
  function doTierShow(t) {
    if (state.tierShow === t) { delete state.tierShow; delete state.tierShowFx; }
    var id = DATA.tiers[t - 1].skill, sk = id && CW.skillById(id);
    fx.levelUp(t, [0xffd84a, 0xff6a2b, 0x9fd8ff, 0xbfefff, 0xffe14a, 0xe6e6ff, 0xffd84a, 0xb04bff, 0xffffff][t - 1]);
    snd.play('tier'); ui.showTierUp(t, sk); save();
  }
  function pickTargets(skill) {
    // nearest first, leaning toward the ones the wizard already faces so it does not keep turning round
    var H = sc.heroState(), dist = function (m) { var dx = m.x - H.x, dz = m.z - H.z, sx = sc.scrX ? sc.scrX(dx, dz) : dx; return (dx * dx + dz * dz) * (sx * H.faceT < -0.3 ? 1.8 : 1); };
    // monsters already covered by damage on its way go last: they are only aimed at when no one else is left
    var list = aliveMobs().filter(aimable).map(function (m) { return { m: m, d: dist(m), gone: doomed(m) }; })
      .sort(function (a, b) { return (a.gone - b.gone) || (a.d - b.d); }).map(function (o) { return o.m; });
    return list.slice(0, CW.targetCount(skill, !!dun));
  }
  // ---------- 펫 버프 (2026-11-23, js/pets.js petBuffOf · js/pet-sprite.js; 형: 펫 스킬을 버프 형식으로 바꾸자, 물약 먹으면
  // 나오는 것처럼 — 스킬 모양이 물약처럼 버프로) ----------
  // The worn pet lives around the hero (js/pet-sprite.js) and every petSkillEvery seconds of a fight (with no monster about
  // it keeps the charge) it casts its skill on the hero: a buff for a few seconds — 폭주 충전 · 보스 피해 · 모든 피해 ·
  // 치명타 피해 · 골드 획득 by its family — multiplied on the hero's numbers after every CW.stats (refreshStats), shown in
  // the buff row like a potion with the skill's icon and the seconds left (js/ui.js), and gone when they run out. A new cast
  // starts the clock again. Not in the offline earnings (js/state.js offlineReward).
  var petFx = CW.createPetSprite ? CW.createPetSprite(sc) : null, petT = 0, petWorn, petBuff = null;
  var PET_COL = { cheer: 0x8fe07a, bubble: 0x7fd8ff, flame: 0xff7a2a, bolt: 0xbfe0ff, star: 0xc9a2ff };
  var PET_FLASH = { cheer: 'rgba(150,230,120,0.22)', bubble: 'rgba(120,210,255,0.22)', flame: 'rgba(255,120,40,0.26)', bolt: 'rgba(205,230,255,0.3)', star: 'rgba(200,160,255,0.26)' };
  // the hero's boss damage per second now, with the stats in use (and the pet buff, when it is on)
  CW.heroBossDps = function () { return CW.bossDps(state, st); };
  // 오늘의 할 일 · 업적 (2026-11-23, js/goals.js): counts, and what the to-dos need to know now
  function goalCount(k, n) { if (CW.goalCount) CW.goalCount(state, k, n); }
  CW.goalCtx = function () {
    return { tier: state.tier || 1, friend: !!CW.FRIEND, goldPerSec: CW.goldPerSecond ? CW.goldPerSecond(state) : 0, killsPerSec: CW.killsPerSecond ? CW.killsPerSecond(state, st) : 0.3,
      dungeonOpen: !!(CW.kindOpen && (DATA.dungeons || []).some(function (d) { return CW.kindOpen(state, d.id); })), potionOpen: (state.tier || 1) >= 2,
      // 미션 보상 기준 (js/goals.js rewardOf): 지금 보스 한 번의 마력석, 룬 던전 한 마리당 룬석 (js/dungeon.js 와 같은 식)
      manaUnit: CW.manaForBoss ? CW.manaForBoss(Math.max(0, state.best || 0), false) : 10,
      runeUnit: DATA.runeConf.dungeonPerKill * (1 + Math.floor(Math.max(0, state.best || 0) / 31) * 0.4) * (1 + (state.diff || 0)) };
  };
  function petTick(dt) {
    var b = CW.petBox ? CW.petBox(state) : null, id = b ? b.worn : null;
    if (petFx) { if (id !== petWorn) { petWorn = id; petT = 0; petFx.set(id ? CW.petById(id) : null); } petFx.update(dt); }
    // the buff runs out (or the pet that gave it was let go)
    if (petBuff) { petBuff.left -= dt; petBuff.age += dt; if (petBuff.left <= 0 || petBuff.id !== id) { petBuff = null; refreshStats(); } }
    if (!id || !CW.petBuffOf || preview || restT > 0 || (!dun && !boss && state.bossTry)) return;
    var every = CW.petSkillEvery(state, id); if (!every) return;
    petT = Math.min(petT + dt, every); if (petT < every) return;
    if (!aliveMobs().filter(aimable).length) return;
    petT = 0; petCast(id);
  }
  function petCast(id) {
    var B = CW.petBuffOf(state, id); if (!B) return;
    petBuff = Object.assign({ left: B.secs, age: 0 }, B); refreshStats();
    if (B.stat === 'heal' && bfight) bfight.heal(B.val);   // 별빛 펫: 보스전 체력을 채움 (2026-12-05)
    var T3 = sc.THREE.Vector3, col = PET_COL[B.fam] || 0xffffff, hc = sc.heroCenter(), from = petFx && petFx.shown() ? petFx.center() : hc, vx = fx.vfx;
    var E = function (o) { if (vx) vx.emit(o); }, rnd = function (a) { return (Math.random() - 0.5) * a; };
    // 펫이 뛰고(전설은 포효하며 부풀고), 머리 위에 기술 아이콘이 빛으로 피어났다가 냥법사 쪽으로 녹아듦 (GPT 그림 art/sk-pet-*,
    // 「빛 녹임」 js/pet-emblem.js, 2026-11-25), 그 위에 기술 이름
    if (petFx) { petFx.pop(); petFx.icon((CW.ART_BASE || 'art/') + B.icon + '.webp', B.big, B.fam, sc.heroCenter); }
    sc.damageText((petFx && petFx.shown() ? petFx.top() : from.clone()).add(new T3(0, B.big ? 0.75 : 0.6, 0)), B.name, 0, hexCss(col));
    // 버프가 냥법사에게 날아감: 반짝이 줄기, 냥법사가 빛나고, 머리 위에 「모든 피해 +15%」
    for (var i = 0; i < (B.big ? 16 : 9); i++) E({ pos: from.clone(), vel: hc.clone().sub(from).multiplyScalar(2.2).add(new T3(rnd(1.2), Math.random() * 1.2, 0)), frame: i % 2 ? 'star' : 'glow', color: [0xffffff, col], size: [0.26, 0.05], life: 0.5, delay: i * 0.03 });
    for (var j = 0; j < 10; j++) { var an = j / 10 * Math.PI * 2; E({ pos: hc.clone().add(new T3(Math.cos(an) * 0.55, -0.35, Math.sin(an) * 0.55)), vel: new T3(0, 1.6 + Math.random(), 0), frame: j % 2 ? 'star' : 'glow', color: [0xffffff, col], size: [0.2, 0.04], life: 0.7, delay: 0.25 + j * 0.02 }); }
    if (sc.castPulse) sc.castPulse();
    setTimeout(function () { sc.damageText(sc.heroCenter().add(new T3(0, 0.95, 0)), CW.petBuffText(B), 0, hexCss(col)); }, 260);
    if (B.big) sc.flash(PET_FLASH[B.fam], 0.12);
  }
  function castNext() {
    var peek = aliveMobs().filter(aimable);
    if (!peek.length) { castT = 0.12; busyWait = 0; return; }
    // 앞 장면이 아직 화면에 남은 큰 스킬(하늘 폭포)은 건너뛰고 준비된 스킬을 씀 — 넘친 공격 속도는 피해가 아니라 다른 스킬의 횟수로
    // (js/skills.js rotation, 2026-12-10). 장면이 멈춰 끝을 못 알려도 시전 8초 뒤엔 다시 씀
    var s = rot.next(skillBusy);
    if (!s) {
      // 안전장치: 넷 다 장면이 남아 기다리는 중이면 조금씩 기다리고, 기다린 시간만큼만 다음 한 방을 세게 (초당 피해 그대로)
      if (rot.allBusy()) { busyWait += 0.1; castT = 0.1; return; }
      castT = 0.5; return;
    }
    castAt[s.id] = castClock;
    nowSlot = rot.index();
    var tg = pickTargets(s); if (tg[0]) sc.heroFaceTo(tg[0].x, tg[0].z);
    // mana surge: when the gauge is full this cast hits far harder and is drawn bigger
    var surge = CW.surgeTick(state, st), weak = CW.isWeak(s, CW.regionOf(state), state.diff);
    if (surge) { sc.shake(0.3); sc.flash('rgba(190,140,255,0.32)', 0.22); }
    // 원소 스킬: 터지는 순간까지 다음 스킬을 기다린 만큼 세게 (js/skills.js castHold)
    var hold = CW.castHold(s, st.speedMul);
    if (busyWait > 0) { hold *= 1 + busyWait / CW.castTime(s, st.speedMul); busyWait = 0; }
    var mul = (surge ? st.surgeMul : 1) * (weak ? st.weakMul : 1) * hold, bk = bookCast(s, mul, tg);
    fx.cast(s, state.tier, tg, onHit(s, mul, bk), st.speedMul, CW.skillLevel(state, s.id), surge);
    // 멸망 외형: 스테이지마다 첫 스킬 때 한 번 발동 — 전투 화면을 보고 있을 때만 (메뉴가 덮고 있으면 메뉴를 닫은 뒤 첫 스킬 때),
    // 그림이 아직 준비 안 됐으면 다음 스킬 때 다시
    var lkc = CW.costumeLook(state), lks = (state.diff || 0) + ':' + state.stage;
    if (lkc.look && lkc.act && lookStage !== lks && !lookAct && ui.currentTab() === 'battle' && heroArtId === lkc.art && fx.costumeAct(lkc.act)) lookStage = lks;
    ui.surgeGauge(state.surge || 0, DATA.surgeConf.charge);
    snd.play('cast');
    castT = CW.castTime(s, st.speedMul) * CW.castHold(s, st.speedMul);
  }
  var castClock = 0, castAt = {}, busyWait = 0;
  function skillBusy(s) { return castClock - (castAt[s.id] || -99) < 8 && fx.busy(s.id); }

  // ---------- dungeons: 30-second runs ----------
  var dun = null;
  function dunDef(kind) { for (var i = 0; i < DATA.dungeons.length; i++) if (DATA.dungeons[i].id === kind) return DATA.dungeons[i]; return null; }
  var pendingExpedition=0;
  function enterExpedition(kind) {
    var roster=CW.expeditions.inhabitants[kind];
    if(!roster || !CW.kindOpen(state,kind) || !CW.ticketsLeft(state,kind,rewardNow()))return 'ticket';
    if(dun || boss || state.bossTry)return 'busy';
    var token=++pendingExpedition, ids=roster.map(function(mon){return mon[0];});
    function enter() {
      var result=dungeonStart(kind);
      if(result==='ok') ui.openTab('battle');
      return result;
    }
    if(ids.every(function(id){return !!art[id];}))return enter();
    ui.toast('던전 몬스터를 불러오고 있어요.');
    CW.loadArt(ids,384).then(function(loaded){
      Object.assign(art,loaded);
      if(token!==pendingExpedition)return;
      if(ids.every(function(id){return !!art[id];}))enter();
      else ui.toast('몬스터 그림을 불러오지 못했어요. 입장을 다시 눌러 주세요.');
    });
    return 'loading';
  }
  function spawnDun() {
    var site=dun.kind,roster=CW.expeditions.inhabitants[site];
    var count=dun.spawnCount++, spec=roster[(count+Math.floor(count/3))%2];
    var hp=CW.fieldHp({stage:Math.max(0,state.best),diff:state.diff||0})/CW.DUN_CROWD*.6;   // 2026-12-02: economy.fieldHp
    var target=count%({gold:6,gem:4,rune:7})[site]===0;
    var mob=sc.spawnMob({id: spec[0],art:art[spec[0]],name:spec[1],gait:spec[2],flyer:spec[2]==='float',
      height:fitHeight(art[spec[0]],target?1.4:1.08),hp:hp*(target?1.45:1),entry:spec[2]==='hop'?'leap':'run'});
    mob.expeditionTarget=target;
  }
  function towerGuardian(index) {
    var spec=CW.expeditions.inhabitants.mana[index],a=art[spec[0]];
    dun.guardianIndex=index;
    dun.golem=sc.spawnMob({id:spec[0],art:a,height:fitHeight(a,2.4),hp:1e300,boss:true,name:spec[1],gait:spec[2],flyer:index===1});
    dunSkills(spec[0], 'dungeon');
  }
  function dungeonStart(kind) {
    var def = dunDef(kind); if (!def) return 'none';
    if (dun || boss || state.bossTry) return 'busy';
    if (!CW.useTicket(state, kind, rewardNow())) return 'ticket';
    goalCount('dungeon', 1); goalCount('dun_' + kind, 1);   // dun_<종류>: 이야기 퀘스트 「룬의 신전 1번」
    clearField(true); restT = 0;
    dun = { kind: kind, t: def.time, kills: 0, dmg: 0, golem: null, sp: 0.3, def: def };
    var R0 = CW.regionAt(state.diff, CW.stageInfo(Math.max(0, state.best)).region);
    dun.finds=0;dun.spawnCount=0;
    var site = CW.expeditions.places[kind];
    var decor = Object.assign({}, R0, {bg:'expedition-'+kind,look:site.look,sky:site.sky});
    sc.setRegion(30+CW.expeditions.ids.indexOf(kind),decor);fx.setRegion(decor);
    // (2026-12-10, 형: 마력의 탑 골렘이 하늘에 붕 떠 보여) 배경을 먼저 바꾼 뒤 골렘: 예전엔 사냥터 배경 기준으로 자리·들어오는 길을 잡아 탑 그림의 벽 높이에 섰음
    if(kind==='mana')towerGuardian(CW.expeditions.track(state,'mana').step>=2?1:0);

    ui.banner(def.name); snd.play('boss'); save();
    return 'ok';
  }

  // ---------- 뒤틀린 마법 도서관 ----------
  var library = CW.library, libraryRegion = DATA.skyRegions[4];
  var libraryMobs = libraryRegion.monsters.slice(0, 5);
  var rewardDaySeen = state.library.lastRewardDay;
  // 숨김 스위치는 js/library.js의 hidden 하나 (형 2026-11-25: 당분간 안 보이게). 카드·입장·클릭 모두 이 함수만 거쳐요.
  function libraryOpen() { return !CW.FRIEND && (root.CW_LIBRARY_PREVIEW === true || !library.hidden && CW.dungeonOpen(state)); }
  function libraryDay() { return library.dayKey(rewardNow()); }
  function initLibrarySave(s) {
    if (!s.library || typeof s.library !== 'object' || Array.isArray(s.library)) s.library = {};
    if (typeof s.library.lastRewardDay !== 'string') s.library.lastRewardDay = '';
    if (!s.library.run || typeof s.library.run !== 'object') s.library.run = null;
  }
  function libraryStale() {
    if (!storage) return false;
    var saved = CW.load(storage), day = saved && saved.library && saved.library.lastRewardDay;
    return !!day && library.canReward(day, rewardDaySeen);
  }
  function libraryStatus() {
    if (!libraryOpen()) return null;
    return { name: library.name, run: state.library.run, practice: !library.canReward(libraryDay(), state.library.lastRewardDay) };
  }
  function enterLibrary() {
    if (!libraryOpen()) return 'locked';
    if (dun || boss || state.bossTry || librarySettling) return 'busy';
    if (libraryStale()) { ui.toast('다른 탭에서 보상을 받았어요. 새로고침한 뒤 다시 들어와 주세요.'); return; }
    if (!state.library.run) {
      state.library.run = library.newRun(libraryStatus().practice, library.rewardRates(state, CW));
      if (!save()) { state.library.run = null; ui.toast('진행을 저장할 수 없어요. 브라우저 저장을 확인해 주세요.'); return; }
    }
    var run = state.library.run;
    ui.openTab('battle');
    if (run.finished) { settleLibrary(); return; }
    clearField(true);
    sc.setRegion(14, libraryRegion); fx.setRegion(libraryRegion); fx.setBright(isBright(libraryRegion));
    libraryMobs.forEach(needArt);
    dun = { kind: 'library', def: { name: library.name }, library: run, t: library.seconds, sp: 0, kills: 0 };
    if (run.cards) showLibraryCards();
    else startLibraryFloor();
    return 'ok';
  }
  function startLibraryFloor() {
    var d = dun, run = d.library;
    d.goal = 3 + Math.floor((run.floor - 1) / 3) + (run.room === 'crowd' ? 2 : run.room === 'guard' ? -1 : 0);
    d.hp = CW.fieldHp({ stage: Math.max(0, state.best), diff: state.diff || 0 }) *   // 보이고 싸우는 체력 (2026-12-02 economy.fieldHp — 보상용은 1 밑으로 내려감)
      (0.53 + run.floor * 0.032) / CW.DUN_CROWD * (run.room === 'crowd' ? 0.68 : run.room === 'guard' ? 1.65 : 1);
    d.t = library.seconds; d.sp = 0; d.kills = 0; d.fxAt = 0; castT = 0.2;
    var skill = state.slots.map(CW.skillById).find(Boolean);
    var first = skill ? CW.hitDamage(st, skill, { boss: false, critTier: 0, even: true }) : 0;
    d.magic = library.combat(run.powers, libraryTargets, libraryStrike, first);
  }
  function libraryTargets() { return aliveMobs().filter(function (mob) { return mob.arrived; }); }
  function libraryStrike(mob, dmg, color) {
    if (!mob || !mob.alive || !(dmg > 0)) return;
    mob.hp -= dmg;
    sc.damageText(sc.mobTop(mob), CW.fmt(dmg), 0, hexCss(color));
    if (clockT >= dun.fxAt) {
      dun.fxAt = clockT + 0.35;
      fx.minionBurst(sc.mobPos(mob), 1, color);
    }
    if (mob.hp <= 0) onDeath(mob, { color: color });
  }
  function libraryTick(dt) {
    var d = dun, run = d.library;
    if (run.cards) return;
    d.t -= dt;
    if (d.t <= 0) {
      clearField(true);
      if (d.kills >= d.goal) library.clearFloor(run, library.seconds);
      if (d.kills < d.goal || run.cleared === library.floors) run.finished = true;
      if (run.finished) { leaveLibrary(); settleLibrary(); }
      else {
        save();
        showLibraryCards();
      }
      return;
    }
    d.sp -= dt;
    if (d.sp <= 0 && aliveMobs().length < 6) {
      var id = libraryMobs[(d.kills + Math.floor(Math.random() * libraryMobs.length)) % libraryMobs.length];
      var pic = mobArt(id, DATA.regions[0].monsters[0]);
      if (pic) sc.spawnMob({ art: pic, id: id, tint: 0xd8b7ff, hp: d.hp, height: fitHeight(pic, 0.95), entry: 'run' });
      d.sp = 0.46;
    }
    d.magic.tick(dt);
  }
  function leaveLibrary() {
    dun = null; clearField(true); region = -1; syncRegion(); restT = 0.6; ui.dunHud(null);
  }
  function showLibraryCards() {
    var run = dun.library;
    ui.libraryCards(run, function (index) {
      var next = JSON.parse(JSON.stringify(run));
      if (!library.choose(next, index)) return;
      state.library.run = next;
      if (!save()) {
        state.library.run = run;
        ui.toast('선택을 저장하지 못했어요.');
        showLibraryCards();
        return;
      }
      dun.library = next;
      startLibraryFloor();
    }, function () { leaveLibrary(); ui.openTab('dungeon'); });
  }
  var librarySettling = false;
  function settleLibrary() {
    if (librarySettling) return;
    var run = state.library.run;
    librarySettling = true;
    function finish() {
      if (state.library.run !== run) return;
      if (libraryStale()) { ui.toast('다른 탭에서 보상을 받았어요. 새로고침해 주세요.'); return; }
      var day = libraryDay(), total = run.practice || !library.canReward(day, state.library.lastRewardDay) ? {} : library.rewardTotal(run);
      var oldDay = state.library.lastRewardDay, before = {};
      Object.keys(total).forEach(function (key) { before[key] = state[key]; state[key] = (state[key] || 0) + total[key]; });
      if (Object.keys(total).length) state.library.lastRewardDay = day;
      state.library.run = null;
      if (!save()) {
        Object.keys(before).forEach(function (key) { state[key] = before[key]; });
        state.library.run = run; state.library.lastRewardDay = oldDay;
        ui.toast('보상을 저장하지 못했어요. 던전에서 다시 시도해 주세요.');
        return;
      }
      rewardDaySeen = state.library.lastRewardDay;
      logDgn('library', run.cleared + '층', total);   // 운영실 진행 기록
      var fusions = Object.keys(library.fusions).filter(function (id) { return run.powers[id]; }).map(function (id) { return library.fusions[id][2]; });
      var help = fusions.length ? '완성 융합 · ' + fusions.join(' · ') : '';
      if (!Object.keys(total).length) help = (run.practice ? '연습 완료' : '받을 반복 보상 없음') + (help ? ' · ' + help : '');
      var rewards = Object.keys(total).map(function (key) {
        var fmt = key === 'gold' ? CW.fmtGold : CW.fmt;
        var extra = total[key] - library.whole(run.base[key]);
        return { ico: key, label: library.labels[key], value: total[key], fmt: function (v) { return '+' + fmt(v); },
          detail: extra > 0 ? '카드 +' + fmt(extra) : '' };
      });
      CW.dungeonBook({ kind: 'library', photo: 'bg-sky5', name: library.name, stat: ['돌파', run.cleared, ' / ' + library.floors + '층'],
        rewards: rewards, help: help, onClose: function () { snd.play('click'); ui.openTab('dungeon'); } });
      ui.hud();
    }
    var locks = root.navigator && root.navigator.locks;
    var work = locks ? locks.request('cw-library-reward', finish) : Promise.resolve().then(finish);
    work.catch(noteError).finally(function () { librarySettling = false; });
  }

  // ---------- 무한의 탑 (js/tower.js, 2026-11-25) ----------
  // One run climbs floor after floor: every monster of a floor beaten in time → the next floor after a short breath;
  // the time running out (or 나가기) ends the run and shows what it brought. Nothing of a run is saved but the record.
  var tower = CW.tower;
  // the hit 빠른 등반 measures by (js/tower.js hit: the ranking server works it out the same way)
  function towerHit() {
    return tower.hit(state, st);
  }
  function towerStatus() {
    if (!tower.open(state)) return null;
    var b = tower.best(state);
    return { name: tower.name, best: b, bless: tower.blessPct(state), quick: tower.quickTo(state, towerHit()) - b, busy: !!dun };
  }
  function enterTower() {
    if (!tower.open(state)) return 'locked';
    if (dun || boss || state.bossTry) return 'busy';
    clearField(true); restT = 0;
    var b = tower.best(state);
    dun = { kind: 'tower', tower: true, def: { name: tower.name }, floor: b + 1, start: b, t: tower.conf.seconds, sp: 0, kills: 0, goal: 0, total: {}, bless: 0, pause: 0, sceneKey: -1, at0: Date.now(), top: 0 };
    ui.openTab('battle'); snd.play('boss');
    startTowerFloor();
    return 'ok';
  }
  function startTowerFloor() {
    var d = dun, f = d.floor, at = tower.regionOf(f), R = CW.regionAt(at.diff, at.region), k = tower.kind(f);
    // the room of this kind of floor (GPT 탑 안 그림), keeping the region's weakness so elements still matter
    var key = 40 + ['normal', 'elite', 'curse', 'boss', 'big'].indexOf(k.id), decor = Object.assign({}, R, { bg: k.bg, sky: k.sky });
    if (key !== d.sceneKey) { d.sceneKey = key; sc.setRegion(key, decor); fx.setRegion(decor); fx.setBright(isBright(decor)); }
    d.R = R; d.k = k; d.mobs = tower.monstersOf(f);
    d.mobs.forEach(needArt);
    d.goal = k.count; d.kills = 0; d.spawned = 0; d.t = k.sec; d.sp = tower.conf.firstSpawn;
    d.hp = tower.unitHp(f);
    ui.banner(f + '층');   // 형 (2026-11-25): 「정예 · 보스」 같은 말 없이 층수만
  }
  function spawnTowerMob() {
    var d = dun, k = d.k, id = d.mobs[(d.spawned * 3 + d.floor) % d.mobs.length];
    var pic = mobArt(id, DATA.regions[0].monsters[0]);
    if (!pic) return false;   // still loading: try again in a moment
    var who = (CW.BESTIARY || {})[id];
    sc.spawnMob(k.boss ? { art: pic, id: id, hp: d.hp, boss: true, name: who ? who.name : tower.name, height: fitHeight(pic, k.big ? 2.6 : 2.1), entry: 'run' }
      : { art: pic, id: id, hp: d.hp, height: fitHeight(pic, k.elite ? 1.4 : 1.0), entry: 'run' });
    d.spawned++;
    return true;
  }
  function towerTick(dt) {
    var d = dun;
    if (d.pause > 0) { d.pause -= dt; if (d.pause <= 0) { d.floor++; startTowerFloor(); } return; }
    if (d.kills >= d.goal) { towerFloorWon(); return; }
    d.t -= dt;
    if (d.t <= 0) { towerEnd(false); return; }
    d.sp -= dt;
    if (d.spawned < d.goal && d.sp <= 0) d.sp = spawnTowerMob() ? (d.k.elite ? tower.conf.eliteGap : tower.conf.spawnGap) : 0.1;
  }
  function addAll(total, r) { ['gold', 'mana', 'runeStone'].forEach(function (k) { if (r[k]) total[k] = (total[k] || 0) + r[k]; }); }
  function towerFloorWon() {
    var d = dun, r = tower.clear(state, d.floor);
    d.top = d.floor;   // 운영실 진행 기록: 이 판에 깬 가장 높은 층 (끝날 때 한 줄)
    // 랭킹 (js/rank.js): the floor goes into the queue and is sent in the background (the fight never waits)
    if (r && G.rank) G.rank.add({ k: 'f', from: d.floor - 1, to: d.floor, ms: Date.now() });
    goalCount('tower', 1);   // 이야기 퀘스트 「무한의 탑 1층」
    if (r) { addAll(d.total, r); if (r.bless) { d.bless++; refreshStats(); ui.toast('탑의 가호 · 모든 피해 +' + Math.round(tower.blessPct(state) * 100) + '%'); } }
    save(); ui.hud();
    fx.clear(); d.pause = tower.conf.pause;   // the floor number goes up when the next floor starts, so the HUD keeps 「N층 · 돌파!」 meanwhile
  }
  function towerReward(total) {
    var fG = function (v) { return '+' + CW.fmtGold(v); }, fN = function (v) { return '+' + CW.fmt(v); }, rw = [];
    if (total.gold) rw.push({ ico: 'gold', label: '골드', value: total.gold, fmt: fG });
    if (total.mana) rw.push({ ico: 'mana', label: '마력석', value: total.mana, fmt: fN });
    if (total.runeStone) rw.push({ ico: 'runeStone', label: '룬석', value: total.runeStone, fmt: fN });
    return rw;
  }
  function towerEnd(quit) {
    var d = dun; if (!d || !d.tower) return;
    dun = null; clearField(true); region = -1; syncRegion(); restT = 0.6; ui.dunHud(null);
    var b = tower.best(state), up = b - d.start;
    if (d.top) plog('tower', { floor: d.top, sec: (Date.now() - d.at0) / 1000, g: d.total.gold || 0 });   // 운영실 진행 기록: 한 판에 한 줄
    save(); ui.hud();
    snd.play(up ? 'win' : 'click');
    var help = (up ? up + '층 올라 최고 ' + b + '층' : (quit ? '오늘은 여기까지' : d.floor + '층에서 멈췄어요') + ' · 최고 ' + b + '층') +
      (d.bless ? ' · 탑의 가호 모든 피해 +' + Math.round(tower.blessPct(state) * 100) + '%' : '');
    if (CW.dungeonBook) {
      CW.dungeonBook({ kind: 'tower', photo: 'tower-card', name: tower.name, stat: ['최고 기록', b, '층'], rewards: towerReward(d.total), help: help,
        onClose: function () { snd.play('click'); ui.openTab('dungeon'); } });
    } else ui.modal('<h2>' + tower.name + '</h2><p>' + help + '</p>', [{ label: '확인', pri: true }]);
  }
  function towerQuick() {
    if (dun || boss || state.bossTry || !tower.open(state)) return null;
    var r = tower.quickClimb(state, towerHit());
    if (!r) return null;
    if (G.rank) G.rank.add({ k: 'q', from: r.from, to: r.to, ms: Date.now() });
    plog('tower', { floor: r.to, sec: 0, g: (r.reward && r.reward.gold) || 0 });   // 운영실 진행 기록: 빠른 등반
    if (r.bless) refreshStats();
    save(); ui.hud(); snd.play('win');
    return r;
  }

  // 던전 골렘 · 겨울 눈사람 · 월드 보스도 스킬을 씀 (2026-12-05): 체력이 다 떨어지면 거기서 끝 (그때까지 준 피해로 기록)
  function dunSkills(key, kind) {
    if (!bfight || !dun) return;
    var d = dun, keep = bfight.on() ? bfight.hp() : 0;   // 마력의 탑: 수호자가 바뀌어도 체력은 이어서
    bfight.start({ key: key, kind: kind, p: (state.diff || 0) * 310 + Math.max(0, state.best), timeLimit: d.def && d.def.time || 30, mob: d.golem, hpMax: st.hpMax, always: true,
      onDown: function () { if (dun === d && d.t > 0) { d.t = 0; if (sc.heroDown) sc.heroDown(); ui.banner('체력이 다 떨어졌어요'); } } });
    if (keep > 0 && keep < st.hpMax) bfight.heal((keep - st.hpMax) / st.hpMax);
  }
  function dunTick(dt) {
    if (dun.library) { libraryTick(dt); return; }
    if (dun.tower) { towerTick(dt); return; }
    if (dun.kind === 'wboss') { wbTick(dt); return; }
    if(dun.kind==='mana' && dun.guardianIndex===0 && CW.expeditions.track(state,'mana',dun).step>=2){
      sc.dismissMob(dun.golem);towerGuardian(1);
    }
    dun.t -= dt;
    // 겨울 보스 (검토 #2): 싸우는 동안 1초마다 맨몸 기준을 다시 재서 가장 높았던 값을 씀 — 약하게 시작했다가 스킬·장비를 바꿔 단계를 부풀리지 못하게
    if (dun.kind === 'winter') { dun.replain = (dun.replain || 0) + dt; if (dun.replain >= 1) { dun.replain = 0; dun.plain = Math.max(dun.plain, CW.wePlain(state)); } }
    if (dun.kind !== 'mana' && dun.kind !== 'winter') {
      var alive = aliveMobs().length;
      dun.sp -= dt; if (dun.sp <= 0 && alive < dunCap() + 4) { spawnDun(); dun.sp = 0.06 + Math.random() * 0.08; }
    }
    if (dun.t <= 0) dungeonEnd();
  }
  // ---------- 겨울 이벤트 보스 (js/winter-event.js, 2026-12-02) ----------
  // 던전 「마력의 탑」 골렘과 같은 길: 체력이 끝없는 보스 하나를 30초 때리고(dun.golem → dun.dmg), 끝나면 준 피해의 단계를 보냄.
  // 도전 횟수는 끝날 때 서버(또는 폰의 같은 규칙)가 씀 — 중간에 앱을 꺼도 횟수는 그대로. 그림이 오기 전엔 탑 골렘·얼음 지역 배경을 빌려 씀.
  var WINTER_BOSS = { id: 'winter', name: '눈보라 대왕 눈사람', time: 30 }, WINTER_BG = 'bg-winter-boss', WINTER_PHOTO = 'we-card', pendingWinter = 0;
  function winterBossArt() { return CW.BESTIARY && CW.BESTIARY.xmasBoss ? 'xmasBoss' : 'tb01'; }
  function winterStart() {
    if (dun || boss || state.bossTry) return 'busy';
    if (!CW.weOn(evNow())) return 'over';
    if (CW.weTicketsLeft(state, evNow()) < 1) return 'ticket';
    var id = winterBossArt();
    if (art[id]) return winterEnter(id);
    var token = ++pendingWinter; ui.toast('보스를 불러오고 있어요.');
    CW.loadArt([id], 512).then(function (m) {
      Object.assign(art, m);
      if (token !== pendingWinter) return;
      if (!art[id]) { ui.toast('보스 그림을 불러오지 못했어요. 다시 눌러 주세요.'); return; }
      if (winterEnter(id) === 'ok') ui.openTab('battle');
    });
    return 'loading';
  }
  function winterEnter(id) {
    if (dun || boss || state.bossTry) return 'busy';
    clearField(true); restT = 0;
    dun = { kind: 'winter', t: WINTER_BOSS.time, kills: 0, dmg: 0, golem: null, sp: 0, def: WINTER_BOSS, finds: 0, spawnCount: 0, plain: CW.wePlain(state) };   // 보스 체력 기준은 시작할 때 한 번
    var a = art[id];
    var R0 = CW.regionAt(state.diff, CW.stageInfo(Math.max(0, state.best)).region), decor = Object.assign({}, R0, { bg: WINTER_BG });
    sc.setRegion(50, decor); fx.setRegion(decor); fx.setBright(isBright(decor));   // 배경 먼저 (2026-12-10 배경 그림의 땅: 보스 자리를 이 그림의 땅에서 잡음)
    dun.golem = sc.spawnMob({ id: id, art: a, height: fitHeight(a, 2.4), hp: 1e300, boss: true, name: WINTER_BOSS.name, gait: 'stomp' });
    dunSkills(id, 'dungeon');
    ui.banner(WINTER_BOSS.name); snd.play('boss'); save();
    return 'ok';
  }
  // 앱을 나가면 (검토 #8): 보스가 치워져 남은 시간이 헛돌던 것 — 그 판을 멈추고 도전 횟수는 쓰지 않음(끝날 때만 서버가 씀)
  var winterQuitNote = false;
  function winterQuit() { dun = null; ui.dunHud(null); region = -1; winterQuitNote = true; }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && winterQuitNote) { winterQuitNote = false; syncRegion(); ui.toast('앱을 나가서 보스 도전을 멈췄어요. 도전 횟수는 그대로예요.'); } });
  function winterEnd() {
    var d = dun, level = CW.weLevel(state, d.dmg, d.plain), fN = function (v) { return '+' + CW.fmt(v); };
    dun = null; clearField(true); restT = 0.6; ui.dunHud(null);
    region = -1; syncRegion(); save();
    G.winterRun(level).then(function (r) {
      if (!r || r.walletFail) return;
      if (!r.ok) { ui.toast(r.code === 'net' ? '인터넷 연결이 필요해요. 도전 횟수는 그대로예요.' : r.code === 'over' ? '보스 도전 기간이 끝났어요.' : r.code === 'ticket' ? '오늘 도전을 다 했어요.' : '눈송이를 받지 못했어요.'); return; }
      var stat = ['대왕에게 준 피해', CW.fmt(d.dmg), ' · ' + r.level + '단계'];
      logDgn('winter', r.level + '단계', { snow: r.snow });   // 운영실 진행 기록
      if (CW.dungeonBook) { CW.dungeonBook({ kind: 'winter', photo: WINTER_PHOTO, name: WINTER_BOSS.name, tickets: CW.weTicketsLeft(state, evNow()), rewards: [{ ico: 'snow', label: '눈송이', value: r.snow, fmt: fN }], stat: stat, onClose: function () { snd.play('click'); } }); return; }
      ui.modal('<h2>' + WINTER_BOSS.name + '</h2><p>' + stat.join('') + '</p><p>눈송이 +' + CW.fmt(r.snow) + '</p>', [{ label: '확인', pri: true }]);
    });
  }
  function dungeonEnd() {
    if (dun.kind === 'winter') { winterEnd(); return; }
    var d = dun, res = { kills: d.kills, dmg: d.dmg, finds:d.finds }, r = CW.dungeonReward(state, d.kind, res);
    CW.recordBest(state, d.kind, res); CW.expeditions.finish(state,d.kind,res,r); CW.applyReward(state, r);
    logDgn(d.kind, d.kind === 'mana' ? 'Lv.' + r.level : d.kills + '마리', r);   // 운영실 진행 기록
    if (G.wallet) { G.wallet.queueDungeon({ kind: d.kind, kills: d.kills }); walletFlush(); }   // 서버 지갑: tickets and gem-dungeon diamonds are counted by the server
    dun = null; clearField(true); restT = 0.6; ui.dunHud(null);
    region=-1;syncRegion();
    snd.play('win'); ui.banner('던전 클리어!'); save();
    // the reward book (js/dungeon-book.js, 2026-11-17): the game's own currency pictures, counting up
    if (CW.dungeonBook) {
      var fG = function (v) { return '+' + CW.fmtGold(v); }, fN = function (v) { return '+' + CW.fmt(v); };
      var rw = d.kind === 'mana' ? [{ ico: 'mana', label: '마력석', value: r.mana || 0, fmt: fN }]
        : d.kind === 'gold' ? [{ ico: 'gold', label: '골드', value: r.gold || 0, fmt: fG }]
        : d.kind === 'gem' ? [{ ico: 'gem', label: '다이아', value: r.gems || 0, fmt: fN }]
        : [{ ico: 'runeStone', label: '룬석', value: r.runeStone || 0, fmt: fN }];
      if (d.kind === 'rune' && r.got && r.got.length) rw.push({ ico: 'rune', label: '룬', value: r.got.length, fmt: function (v) { return CW.fmt(v); }, unit: '개' });
      if (d.kind === 'rune' && r.overflow) rw.push({ ico: 'runeStone', label: '가방이 꽉 차 룬석', value: r.overflow, fmt: fN, sub: true });
      CW.dungeonBook({ kind: d.kind, photo: 'expedition-'+d.kind, help:r.discovery, name: d.def.name, tickets: CW.ticketsLeft(state, d.kind, rewardNow()), rewards: rw,
        stat: d.kind === 'mana' ? ['골렘에게 준 피해', CW.fmt(d.dmg), ' · Lv.' + r.level] : ['잡은 몬스터', d.kills, '마리'],
        onClose: function () { snd.play('click'); } });
      return;
    }
    var lines = d.kind === 'mana' ? '<p>골렘에게 준 피해 <b>' + CW.fmt(d.dmg) + '</b> (Lv.' + r.level + ')</p><p style="color:#8fd8ff;font:400 22px var(--display)">마력석 +' + CW.fmt(r.mana) + '</p>'
      : '<p>잡은 몬스터 <b>' + d.kills + '마리</b></p><p style="color:' + (d.kind === 'gold' ? 'var(--gold)' : d.kind === 'rune' ? '#d8b8ff' : 'var(--gem)') + ';font:400 22px var(--display)">' + (d.kind === 'gold' ? '골드 +' + CW.fmtGold(r.gold) : d.kind === 'rune' ? '룬석 +' + CW.fmt(r.runeStone) + (r.got && r.got.length ? ' · 룬 ' + r.got.length + '개' : '') + (r.overflow ? ' · 가방이 꽉 차 룬석 +' + CW.fmt(r.overflow) : '') : '다이아 +' + CW.fmt(r.gems)) + '</p>';
    ui.modal('<h2>' + d.def.name + '</h2>' + lines + '<p class="note">남은 입장권 ' + CW.ticketsLeft(state, d.kind, rewardNow()) + '장<br>소탕으로 최고 기록의 보상을 바로 받을 수 있어요.</p>', [{ label: '확인', pri: true }]);
  }

  // ---------- 월드 보스 (2026-12-03, js/wboss.js · js/wboss-mates.js, 계획 Task 7, 설계 4.2·5장) ----------
  // 겨울 보스와 같은 길: 체력이 끝없는 보스 하나를 30초 때리고(dun.golem → dun.dmg), 끝나면 그 판 피해를 기록 줄에 넣음(G.wboss.add —
  // 싸움은 기다리지 않음). 도전은 「도전」을 누를 때 서버가 씀(G.wboss.start: 4초 안에 답이 없으면 폰이 센 도전, run null = 「시작 기록
  // 없음」). 보스는 마지막 상태 답의 보스, 없으면 오늘 요일 보스(인터넷이 없어도 그림). 옆에 동료 냥법사 최대 3명(보이는 것만 —
  // 진짜 동료 피해는 이미 체력에 들어갔고 원정대 몫은 내 기록과 함께 서버가 깎음). 10초마다 상태(체력·동료)를 다시 받음.
  // 앱을 내리면 판·보스·동료를 그대로 두고 효과만 치움 — 돌아오면 last = performance.now()라 30초 시계가 멈췄다가 이어짐.
  // 새로 고치면 판은 사라지고 서버엔 쓴 도전만 남음.
  // 보스 크기·자리 (검토 R9, 2026-12-03): 계획의 4.8(겨울 보스의 2배)은 폰에서 오른쪽 메뉴 밑으로 들어가고 화면 밖으로 잘렸음 →
  // 위쪽 가운데 한 자리에 서서(pin, 걷지 않음) 냥법사는 키에 맞춰 떨어져 앞쪽에 섬(stand). 길쭉한 폰(높이/너비 2.1 이상: 아이폰 393×852,
  // 갤럭시 412×915·360×780)은 키 3.3·z −1.6, 짧은 폰(1.8 이하: 아이폰 375×667)은 위쪽 띠 밑에 들어가게 2.6·z −1.0, 사이는 나눠 씀.
  // 동료가 설 앞쪽 끝(z1)도 아래쪽 줄(퀘스트·스킬) 위로. 길쭉한 폰 z −1.6·짧은 폰 z −1.0 (최종 검토 B11: 수정 끝이 띠에 닿지 않게 조금 아래로, 393×852·375×667에서 잼).
  // 가로 화면(js/land.js, 최종 검토 I3): 세로와 같은 규칙 — 위쪽 가운데 한 자리(걷지 않음), 위 줄(스테이지·지도)·왼쪽 버튼 줄·띠 밑에
  // 들어가지 않게. 가로는 판 전체를 작게(너비로) 그리므로 폰마다 같은 값 (아이폰 852×393에서 잼)
  var WB_TIME = 30, WB_TALL = { h: 3.3, z: -1.6, z1: 1.7 }, WB_SHORT = { h: 2.6, z: -1.0, z1: 1.25 }, WB_LAND = { h: 3.3, z: -1.55, z1: 1.7, x0: -3.5, x1: 3.5 }, WB_PIC_WAIT = 3000;
  var WB_DECOR = { bg: 'bg-tower-big', sky: 0xc8a07a }, wbLast = null, wbWait = false, wbAim = { x: 0, z: 0, h: 0 }, wbBox = { x0: -2.2, x1: 1.45, z0: -3.0, z1: WB_TALL.z1 };
  function wbLayout() {
    // x0 · x1: where the mates may stand across (upright: clear of the button column down the right side)
    if (CW.isLand && CW.isLand()) return { h: WB_LAND.h, pin: { x: 0, z: WB_LAND.z }, z1: WB_LAND.z1, x0: WB_LAND.x0, x1: WB_LAND.x1 };
    var W = root.innerWidth || 390, H = root.innerHeight || 844, k = Math.max(0, Math.min(1, (H / W - 1.8) / 0.3)), at = function (key) { return WB_SHORT[key] + (WB_TALL[key] - WB_SHORT[key]) * k; };
    return { h: at('h'), pin: { x: 0, z: at('z') }, z1: at('z1'), x0: -2.2, x1: 1.45 };
  }
  // 가로 옆에서·멀리서 (설정 › 가로 시점, 판이 옆으로 놓인 길 — js/scene.js laneSpot): 내 냥법사는 길의 왼쪽, 보스는 오른쪽 한 자리.
  // 이 두 시점은 가까이에서 그리므로 보스를 작게 (아이폰 852×393에서 잼: 위 줄·지도 단추·오른쪽 아래 스킬 줄과 띠에 닿지 않게).
  // 동료는 길 안, 보스보다 왼쪽에서. 세로처럼(기본)·세로 화면은 null (wbLayout)
  var WB_LANE = { side: { h: 1.7, fu: 0.66, fv: 0.78 }, far: { h: 1.95, fu: 0.66, fv: 0.72 } };
  function wbLane() {
    var c = CW.isLand && CW.isLand() && sc.landView && sc.laneSpot ? WB_LANE[sc.landView()] : null, p = c ? sc.laneSpot(c.fu, c.fv) : null;
    if (!p) return null;
    var q = [sc.laneSpot(0, 0), sc.laneSpot(1, 0), sc.laneSpot(0, 1), sc.laneSpot(1, 1)], xs = q.map(function (a) { return a.x; }), zs = q.map(function (a) { return a.z; });
    var L = { h: c.h, pin: p, x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), z1: Math.max.apply(null, zs), zFar: Math.min.apply(null, zs) };
    // left of the boss along the lane (옆에서 the lane runs along −z, 멀리서 along +x), and on its near side like my wizard (the far
    // side is under the band at the top left: js/scene.js heroBrain keeps my wizard on the near quarter of the lane). The band
    // covers the left of the lane down to its near part: the mates' field starts at the depth where a name tag clears the band's
    // bottom edge (수정 C2, measured at 852×393: 옆에서 0.92 → tag top 166, 멀리서 0.88 → 174 / band 164) — they stand beside my
    // wizard there, not behind it
    if (sc.landView() === 'side') { L.zFar = Math.max(L.zFar, p.z + 0.8); L.x0 = Math.max(L.x0, sc.laneSpot(0.5, 0.92).x); } else { L.x1 = Math.min(L.x1, p.x - 0.8); L.zFar = Math.max(L.zFar, sc.laneSpot(0.5, 0.88).z); }
    return L;
  }
  // aimY: 가로 세로처럼에서는 보스가 「n/30」 글 바로 아래라 동료 숫자를 보스의 아래쪽에서 띄움 (수정 C5)
  var wbMates = CW.createWbMates ? CW.createWbMates({ sc: sc, T: T, vfx: fx.vfx, loadFrames: frameImg, friend: !!CW.FRIEND, fmt: CW.fmt, box: function () { return wbBox; },
    aimY: function () { return CW.isLand && CW.isLand() && !wbLane() ? 0.6 : 1; } }) : null;
  // the last state answer of today (its day still running by its own end time — measured from when it came, so a phone clock
  // ahead of the server does not throw it away: js/wboss.js wbClock, 최종 검토 minor 7), or null
  var wbLastAt = 0;
  function wbToday() { return wbLast && CW.wbClock(wbLast, wbLastAt, Date.now()).today ? wbLast : null; }
  function wbBoss() { var t = wbToday(); return t && t.boss && t.boss.id ? t.boss : CW.wbBossOf(CW.wbDayOf(Date.now())); }
  // every state answer passes here: the fight takes its health, people and mates (a new real mate comes in at the next answer)
  function wbTake(a) {
    if (!a || a.code !== 'ok' || !a.boss) return a;
    wbLast = a; wbLastAt = Date.now();
    var d = dun;
    if (d && d.kind === 'wboss' && a.day === d.day) {
      d.wb = a;
      if (wbMates) wbMates.show(a.mates);
      if (a.killed && !d.killed) { d.killed = true; sc.downMob(d.golem); }
    }
    return a;
  }
  var WB_SAY = { ticket: '오늘 도전을 다 썼어요. 내일 0시에 새 보스가 나와요.', nosave: '서버에 저장된 진행이 아직 없어요. 잠시 뒤 다시 눌러 주세요.',
    locked: '던전이 열리면 도전할 수 있어요.', noid: '아이디로 로그인해야 도전할 수 있어요.', ops: '운영자 계정은 도전할 수 없어요.',
    suspended: '이용이 멈춘 계정이에요.', maint: '서버 점검 중이에요. 점검이 끝나면 다시 도전해 주세요.', off: '월드 보스는 지금 열 수 없어요.' };
  // 서버는 저장된 진행으로 던전이 열렸는지 봄 (최종 검토 minor 8): 폰에서는 열렸는데 서버가 locked·nosave면 아직 저장이 안 올라간 것 —
  // 저장을 바로 올리고(있으면) 잠시 뒤 다시 누르라고 함
  function wbRefused(code) {
    if ((code === 'locked' && CW.dungeonOpen(state)) || code === 'nosave') {
      if (playerSync) playerSync.push('wboss');
      ui.toast(code === 'locked' ? '진행이 서버에 저장되면 잠시 뒤 다시 눌러 주세요.' : WB_SAY.nosave);
      return;
    }
    ui.toast(WB_SAY[code] || '월드 보스에 도전하지 못했어요. 다시 눌러 주세요.');
  }
  // 도전: → Promise of 'ok' | 'busy' | 'loading' | 'off' | the server's refusal (ticket, nosave, locked, noid, ops, suspended,
  // maint, bad…); a refusal is told here with a toast. The day's picture is fetched while the server answers.
  // wbWait = true 뒤의 것은 모두 try 안 (최종 검토 minor 3): 바로 던져진 오류에도 스테이지 보스가 새로 고칠 때까지 묶여 있지 않게
  function wbStart() {
    if (dun || boss || state.bossTry) return Promise.resolve('busy');
    if (!G.wboss) { ui.toast(WB_SAY.off); return Promise.resolve('off'); }
    if (wbWait) return Promise.resolve('loading');
    wbWait = true;
    try { return wbStarting(); } catch (e) { wbWait = false; noteError(e); return Promise.resolve('net'); }
  }
  function wbStarting() {
    var b = wbBoss();
    ui.toast('보스를 불러오고 있어요.');
    G.wbState();   // 동료·체력도 같이 물어봄 (오는 대로 씀, 기다리지 않음)
    // 그림은 3초까지만 기다림 (검토 R10): 넘으면 이미 받아 둔 보스 그림으로 싸움 — 도전은 시작할 때 쓰이므로 오래 붙잡지 않음
    var pic = art[b.id] ? null : CW.loadArt([b.id], 512).then(function (m) { Object.assign(art, m); }, function () {});
    var picWait = pic ? Promise.race([pic, new Promise(function (ok) { setTimeout(ok, WB_PIC_WAIT); })]) : null;
    return Promise.all([G.wboss.start(), picWait]).then(function (res) {
      wbWait = false;
      var r = res[0] || {}, code = r.code || 'net';
      if (code !== 'ok' && code !== 'offline') { wbRefused(code); return code; }
      // 기다리는 동안 스테이지 보스는 미뤄 둠(startBoss) — 차례만 남은 스테이지 보스는 월드 보스 뒤에 시작. 그래도 다른 싸움(던전 등)이
      // 먼저 시작됐으면 서버가 쓴 도전은 돌아오지 않으니 알려 줌
      if (dun || boss) { ui.toast('다른 싸움이 먼저 시작돼서 월드 보스 도전을 하지 못했어요. 도전 1번은 이미 쓰였어요.'); return 'busy'; }
      // the day's picture, else (it could not be fetched) the region boss already here — the fight never waits for a picture
      var R = CW.regionAt(state.diff, CW.stageInfo(state.stage).region), a = art[b.id] || art[R.boss.art] || art.tb01 || art.hero;
      wbEnter(b, a, r);
      ui.openTab('battle');
      return 'ok';
    }).catch(function (e) { wbWait = false; noteError(e); return 'net'; });
  }
  function wbEnter(b, a, r) {
    var held = pendingBossEntry;   // a stage boss held while the start was pending (startBoss) comes after this fight, as asked
    clearField(true); restT = 0; pendingBossEntry = held;
    var t = wbToday(), killed = !!(t && t.killed);
    dun = { kind: 'wboss', t: WB_TIME, kills: 0, dmg: 0, golem: null, sp: 0, def: { name: b.name }, finds: 0, spawnCount: 0, plain: CW.wePlain(state), replain: 0,
      run: typeof r.run === 'number' ? r.run : null, sreq: typeof r.sreq === 'string' ? r.sreq : null,   // sreq: the start's req (검토 R15: 답 없이 시작한 판도 서버가 찾게)
      day: t ? t.day : CW.wbDayOf(Date.now()), wb: t, killed: killed, killed0: killed, virt: 0, ask: 10, lost0: G.wboss.lost() };
    var L = wbLane() || wbLayout(), h = fitHeight(a, L.h);
    wbBox.z1 = L.z1; wbBox.z0 = L.zFar !== undefined ? L.zFar : L.pin.z + 0.5; wbBox.x0 = L.x0; wbBox.x1 = L.x1;   // the mates keep in front of the boss's feet (their seats are beside or behind my wizard)
    dun.golem = sc.spawnMob({ id: b.id, art: a, height: h, hp: 1e300, boss: true, name: b.name, gait: 'stomp', pin: L.pin, stand: h * 0.75 });
    dun.art = a;   // kept for a re-fit when the phone turns mid-fight (wbRepin)
    wbAim.h = h;
    if (killed) sc.downMob(dun.golem); else dunSkills('wb:' + b.id, 'world');
    var R0 = CW.regionAt(state.diff, CW.stageInfo(Math.max(0, state.best)).region), decor = Object.assign({}, R0, WB_DECOR);
    sc.setRegion(51, decor); fx.setRegion(decor); fx.setBright(isBright(decor));
    if (wbMates) wbMates.show(t ? t.mates : CW.wbVirtMates(dun.day, 3));
    ui.banner(b.name); snd.play('boss'); save();
  }
  // 끝은 맨 먼저, 동료는 try 안 (최종 검토 minor 2): 동료 쪽 오류가 싸움(그리고 게임 루프)을 끝나지 않게 붙잡지 못하게
  // the phone turned (or the sideways view changed) during a world boss fight: the boss walks to the spot of the new view and
  // takes its height by the same rule as on entering (수정 C3: a 3.3 boss left in a lane sized for 1.7 touched the top row),
  // the stand-off and the mates' aim with it; the mates take the new field
  // a few frames later: the scene moves its camera to the new view in its next frames, and the lane's spots are read from it
  // (read at once, the old view's camera put the boss off the top of the screen)
  function wbRepinSoon() { if (dun && dun.kind === 'wboss') dun.repin = 3; }
  function wbRepin() {
    var d = dun; if (!d || d.kind !== 'wboss' || !d.golem || !d.golem.pin) return;
    var L = wbLane() || wbLayout(), h = d.art ? fitHeight(d.art, L.h) : NaN;
    d.golem.pin.x = L.pin.x; d.golem.pin.z = L.pin.z;
    if (h > 0 && sc.resizeMob) { sc.resizeMob(d.golem, h); d.golem.stand = h * 0.75; wbAim.h = h; }
    wbBox.z1 = L.z1; wbBox.z0 = L.zFar !== undefined ? L.zFar : L.pin.z + 0.5; wbBox.x0 = L.x0; wbBox.x1 = L.x1;
  }
  function wbTick(dt) {
    var d = dun;
    d.t -= dt;
    if (d.t <= 0) { wbossEnd(); return; }
    if (d.repin > 0 && --d.repin === 0) wbRepin();
    // 맨몸 기준(원정대가 보일 피해에만 씀 — 서버는 저장으로 따로 잼): 1초마다 다시 재서 가장 높았던 값
    d.replain += dt; if (d.replain >= 1) { d.replain = 0; d.plain = Math.max(d.plain, CW.wePlain(state)); }
    if (wbMates && d.golem) { try { wbAim.x = d.golem.x; wbAim.z = d.golem.z; d.virt += wbMates.tick(dt, wbAim, d.dmg / Math.max(1, WB_TIME - d.t), d.plain); } catch (e) { noteError(e); } }
    d.ask -= dt; if (d.ask <= 0) { d.ask = 10; if (!document.hidden) G.wbState(); }
  }
  function wbossEnd() {
    var d = dun, held = pendingBossEntry;
    dun = null; clearField(true); restT = 0.6; ui.dunHud(null); pendingBossEntry = held;
    if (wbMates) wbMates.hide();
    region = -1; syncRegion(); save();
    // a late start answer may have given this run its number after the fight began (검토 R15): then it is a started run like any
    // other — the book says the record is going and the HP line comes after it (수정 C4)
    if (d.run === null && d.sreq && G.wboss && G.wboss.lateRun) d.run = G.wboss.lateRun(d.sreq);
    if (G.wboss) G.wboss.add({ run: d.run, sreq: d.sreq, dmg: d.dmg, ms: Date.now() });
    if (CW.playLog) CW.playLog.add('wb', { dmg: d.dmg });   // 운영실 진행 기록
    snd.play('win');
    // a run without the server's start (run null) may still be refused later (the day's 3 used elsewhere): never promised
    var help = d.run === null ? '기록은 연결되면 보내져요' : '기록을 보내고 있어요';
    var book = CW.dungeonBook ? CW.dungeonBook({ kind: 'wboss', photo: 'tower-card', name: d.def.name, stat: ['보스에게 준 피해', CW.fmt(d.dmg)], rewards: [], help: help, tickets: wbTicketsLeft(),
      onClose: function () { snd.play('click'); wbBackNow(); } }) : null;
    if (!book) { ui.toast(d.def.name + ' · 보스에게 준 피해 ' + CW.fmt(d.dmg)); wbBackNow(); }
    wbAfter(d, book);
  }
  // 남은 도전 (결과 책 왼쪽 아래 입장권 칸, 겨울 보스처럼): 서버 답과 폰이 센 것 중 더 많이 쓴 쪽으로
  function wbTicketsLeft() {
    var t = wbToday(), me = t && t.me, max = me && me.max > 0 ? me.max : 3, used = Math.max(me && typeof me.used === 'number' ? me.used : 0, G.wboss ? G.wboss.localUsed() : 0);
    return Math.max(0, max - used);
  }
  // 앱을 1분 넘게 내렸다 돌아왔을 때의 「돌아왔어요」·돌아올 때 창(7일 다이아·출석)은 월드 보스 싸움 위를 덮지 않고 싸움이 끝난 뒤에
  // (보상은 돌아온 때 바로 넣음 — 저장할 때마다 재는 시각이 바뀌므로). 싸움 중 두 번 내렸다 오면 한 번에 합쳐 보여 줌
  var wbBack = null;
  function wbBackLater(r) {
    if (!wbBack) wbBack = { r: null };
    if (r) { var a = wbBack.r; wbBack.r = !a ? r : { seconds: a.seconds + r.seconds, gold: a.gold + r.gold, gems: (a.gems || 0) + (r.gems || 0), xp: (a.xp || 0) + (r.xp || 0),
      runeDust: (a.runeDust || 0) + (r.runeDust || 0), sigilDust: (a.sigilDust || 0) + (r.sigilDust || 0), levels: (a.levels || 0) + (r.levels || 0) }; }
  }
  function wbBackNow() {
    var w = wbBack; wbBack = null;
    if (!w || dun) return;
    if (w.r) ui.showOffline(w.r, backQueue); else backQueue();
  }
  // the record goes now; its answer (and the state after it) rewrites the book's line
  function wbAfter(d, book) {
    function say(t) { if (book && book.el) [].forEach.call(book.el.querySelectorAll('.dbk-h,.dbk-cap'), function (e) { e.textContent = t; }); }
    if (!G.wboss) return;
    G.wboss.flush().then(function (f) {
      if (G.wboss.lost() > d.lost0) { say('오늘 도전을 다 썼어요'); ui.toast('오늘 도전을 다 썼어요'); return; }
      if (d.run === null) return;
      if (f && f.code && f.code !== 'ok' && f.code !== 'empty') { say(f.code === 'bad' || f.code === 'noid' || f.code === 'ops' || f.code === 'suspended' ? '기록을 보내지 못했어요' : '기록은 연결되면 보내져요'); return; }
      if (f && f.skip === 'wait') { say('기록은 연결되면 보내져요'); return; }
      return G.wbState().then(function (a) {
        if (!a || a.code !== 'ok' || a.day !== d.day) { say('기록을 보냈어요'); return; }
        // 내 판이 쓰러뜨린 것인지는 답에 없음 (싸우는 동안 다른 사람이 쓰러뜨렸을 수도): 늘 같은 말로
        if (a.killed && !d.killed0) { say('보스가 쓰러졌어요! 처치 보상은 월드 보스 창에서 받아요'); return; }
        say('모두의 체력 ' + CW.wbPctText(CW.wbHpPct(a, 0, 0, a.killed)) + ' 남음 · 오늘 ' + (a.people || 1) + '명이 함께');
      });
    }).catch(noteError);
  }

  // ---------- coins flying to the gold counter ----------
  var coins = [];
  // a coin that is not flying is out of the page (display none), so it does not keep a drawing layer of its own
  for (var i = 0; i < 18; i++) { var el = document.createElement('i'); el.className = 'coin fly'; el.style.opacity = 0; el.style.display = 'none'; document.body.appendChild(el); coins.push({ el: el, t: 1, d: 0.6, on: false }); }
  function coinShown(c, on) { if (c.on !== on) { c.on = on; c.el.style.display = on ? '' : 'none'; } }
  // where the stage and the gold counter are: read at most once a frame, at the first kill (reading it at every kill,
  // after damage numbers were added, made the browser lay the page out again for each monster a spell killed at once)
  var coinBox = null, battleCovered = false;
  function readCoinBox() { coinBox = { stage: $('stage').getBoundingClientRect(), dst: $('goldTxt').getBoundingClientRect() }; }
  function flyCoins(pos, n) {
    if (battleCovered) return;
    if (!coinBox) readCoinBox();
    var sp = sc.screenPos(pos), stage = coinBox.stage, dst = coinBox.dst;
    for (var k = 0; k < n; k++) {
      var c = null; for (var j = 0; j < coins.length; j++) if (coins[j].t >= 1) { c = coins[j]; break; }
      if (!c) return;
      c.t = -k * 0.05; c.d = 0.55 + Math.random() * 0.2;
      c.x0 = stage.left + sp.x + (Math.random() - 0.5) * 40; c.y0 = stage.top + sp.y + (Math.random() - 0.5) * 30;
      c.x1 = dst.left - 12; c.y1 = dst.top + dst.height / 2 - 9;
      c.cx = c.x0 + (Math.random() - 0.2) * 80; c.cy = Math.min(c.y0, c.y1) - 40 - Math.random() * 60;
    }
  }
  function updateCoins(dt) {
    var arrived = false;
    coins.forEach(function (c) {
      if (c.t >= 1) return;
      c.t += dt / c.d;
      if (c.t < 0) { c.el.style.opacity = 0; coinShown(c, false); return; }
      if (c.t >= 1) { c.t = 1; c.el.style.opacity = 0; coinShown(c, false); arrived = true; return; }
      var k = c.t, e = k * k, a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, cc = e * e;
      var x = a * c.x0 + b * c.cx + cc * c.x1, y = a * c.y0 + b * c.cy + cc * c.y1;
      // 끝 20%에서 흐려지며 작아짐 — 맨 위 골드·다이아 숫자를 오래 가리지 않게 (2026-12-03 공개 전 점검)
      coinShown(c, true); c.el.style.opacity = k > 0.8 ? Math.max(0, (1 - k) / 0.2).toFixed(2) : 1; c.el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + (1.2 - k * 0.6) + ')';
    });
    if (arrived) pulseGold();
  }
  // the gold counter's little bounce when coins land. Restarting a CSS animation needs the page laid out on the spot
  // (reading offsetWidth), several times a second while farming; the same bounce played by the browser's animation
  // call does not.
  var goldPulse = null;
  function pulseGold() {
    var chip = $('goldTxt').parentNode;
    if (!chip.animate) { chip.classList.remove('pulse'); void chip.offsetWidth; chip.classList.add('pulse'); return; }
    if (goldPulse) goldPulse.cancel();
    goldPulse = chip.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 250 });
  }

  // ---------- actions used by the screens ----------
  // how many frames a second are drawn (js/framepace.js): the 절전 setting, a menu sheet open, no touch for a while
  var pace = CW.createFramePace(); var winAskAt = -1e9;
  // 아래 탭 줄 성운 (2026-11-18, 형: 발열): the nebula is its own layer slid sideways (index.html .tabneb) instead of the
  // tab bar's background being moved, which repainted the whole bar every frame
  (function () { var tb = $('tabs'); if (tb && !tb.querySelector('.tabneb')) { var nb = document.createElement('i'); nb.className = 'tabneb'; nb.setAttribute('aria-hidden', 'true'); tb.insertBefore(nb, tb.firstChild); } })();
  var calmOn = false;
  // 가로 (2026-11-17): how far left the view goes with the drawer open — the middle of the stage to the middle of the
  // part still showing (between the quick-button column and the drawer), a little short of it so the wizard at the left
  // of the fight is not pushed against the column
  var sheetOpen = false;
  function landShift() {
    var app = $('app'), sh = $('sheet'), q = $('quick'), W = app ? app.clientWidth : 0; if (!W || !sh) return 0.2;
    var left = q ? q.offsetLeft + q.offsetWidth : 0, mid = (left + sh.offsetLeft) / 2;
    return Math.max(0, Math.min(0.35, (W / 2 - mid) / W * 0.8));
  }
  if (CW.onLand) CW.onLand(function () { sc.size(); G.setSheet(sheetOpen); wbRepinSoon(); });
  function showFieldIdleReport() {
    var report = state.fieldIdleReport;
    if (!report || !report.best || CW.idleActive()) return;
    ui.fieldSummary(report);
    delete state.fieldIdleReport;
    save();
  }
  var G = {
    showFieldIdleReport: showFieldIdleReport,
    get state() { return state; },
    stats: function () { return st; },   // 전투력 칸 (2026-11-23): the stats refreshStats keeps, so the HUD does not run CW.stats every 0.1s
    boss: function () { return boss; },
    castingSlot: function () { return preview ? -1 : nowSlot; },
    canRetry: function () { return retryBossStage() >= 0; },
    retryStage: retryBossStage,   // 보스 앞 판단 (2026-11-23): which boss the line is about
    bossResult: bossResult,
    upgradeN: function (k, n) { var lv0 = upLv(k), c = CW.tryUpgradeN(state, k, n); if (c) { goalCount('upgrades', c); logUp(k, lv0); refreshStats(); snd.play('click'); save(); } return c; },
    upgrade: function (k) { var lv0 = upLv(k), ok = CW.tryUpgrade(state, k); if (ok) { goalCount('upgrades', 1); logUp(k, lv0); refreshStats(); snd.play('click'); } return ok; },
    equipSkill: function (slot, id) { var ok = CW.equipSkill(state, slot, id); save(); return ok; },
    placeSkill: function (id, slot) { var at = CW.placeSkill(state, id, slot); if (at >= 0) { snd.play('click'); save(); } return at; },
    unequipSkill: function (slot) { var ok = CW.unequipSkill(state, slot); if (ok) save(); return ok; },
    autoSkills: function () { CW.autoFillSkills(state); snd.play('click'); save(); },
    weakSkills: function () { var n = CW.autoFillWeak(state, function (sk) { return CW.isWeak(sk, CW.regionOf(state), state.diff); }); snd.play('click'); save(); return n; },
    skillUp: function (id) { var ok = CW.trySkillUp(state, id); if (ok) { goalCount('skillUp', 1); refreshStats(); snd.play('click'); var sk = CW.skillById(id); fx.levelUp(state.tier, sk.color, true); save(); } return ok; },
    summonRelics: function (n) { if (G.wallet) return walletDo('summonRelics', { n: n }, function () { snd.play('pull'); }); var r = CW.summonRelics(state, n); if (r) { refreshStats(); snd.play('pull'); save(); } return r; },
    buyCostume: function (id) { if (G.wallet) return walletDo('buyCostume', { id: id }, function () { snd.play('win'); }); var ok = CW.buyCostume(state, id); if (ok) { refreshStats(); snd.play('win'); save(); } return ok; },
    upCostume: function (id) { if (G.wallet) return walletDo('upCostume', { id: id }, function () { snd.play('click'); }); var ok = CW.upCostume(state, id); if (ok) { refreshStats(); snd.play('click'); save(); } return ok; },
    wearCostume: function (id) { var ok = CW.wearCostume(state, id); if (ok) { applyLook(); save(); var lk = CW.costumeById(id); lookAct = lk && lk.look ? { id: id, t: 8 } : null; } return ok; },
    costumeThumb: function (id, size) {   // size: 오팔 코스튬 전시용 큰 그림 (2026-11-16), 없으면 목록용 150px
      size = size || 150;
      thumbs = thumbs || {}; var key = 'c:' + id + (size !== 150 ? ':' + size : ''); if (thumbs[key] !== undefined) return thumbs[key];
      var c = CW.costumeById(id); if (!c) return '';
      // 형꺼의 별빛 견습복 카드는 기본 냥이(정찰대 냥법사 cos31)로 (2026-12-09, 형: 카드·얼굴도 맞춰)
      var cart = baseWandOn() && id === 'basic' ? 'cos31' : c.art;
      var a = art[cart]; if (!a) { needArt(cart); return ''; }
      var none = { hat: -1, staff: -1, robe: -1, belt: -1, necklace: -1, ear1: -1, ear2: -1, ring1: -1, ring2: -1, outfit: a.id === 'hero' ? c.outfit : null, fx: c.fx };
      var big = CW.costumePreview(CW.paintHero(a, none), c.fx), cv = document.createElement('canvas'), s = Math.min(1, size / Math.max(big.width, big.height));
      cv.width = Math.round(big.width * s); cv.height = Math.round(big.height * s); cv.getContext('2d').drawImage(big, 0, 0, cv.width, cv.height);
      return (thumbs[key] = cv.toDataURL('image/png'));
    },
    divineUp: function (id) { var ok = CW.divineUp(state, id); if (ok) { goalCount('divineUp', 1); refreshStats(); snd.play('click'); save(); } return ok; },
    starUp: function (id) { var ok = CW.starUp(state, id); if (ok) { refreshStats(); snd.play('win'); fx.levelUp(state.tier, 0xffd84a, true); save(); } return ok; },
    switchPreset: function (i) { var ok = CW.switchPreset(state, i); if (ok) { snd.play('click'); save(); } return ok; },
    skillUpAll: function () { var n = CW.skillUpAll(state); if (n) { goalCount('skillUp', n); refreshStats(); snd.play('click'); fx.levelUp(state.tier, 0x9fd8ff, true); save(); } return n; },
    killProgress: function () { return { n: state.kills * CROWD + Math.floor(smallKills), max: DATA.balance.killsPerStage * CROWD }; },
    equipBest: function () { CW.equipBest(state); refreshStats(); save(); },
    mergeAll: function () { var n = CW.mergeAll(state); if (n) { refreshStats(); snd.play('win'); save(); } return n; },
    equipKey: function (k) { var ok = CW.equip(state, k); if (ok) { refreshStats(); snd.play('click'); save(); } return ok; },
    levelUp: function (k) { var ok = CW.levelUp(state, k); if (ok) { goalCount('gearUp', 1); refreshStats(); snd.play('click'); } return ok; },
    merge: function (k) { var ok = CW.merge(state, k); if (ok) { refreshStats(); snd.play('win'); save(); } return ok; },
    transcend: function (k) { var ok = CW.transcend(state, k); if (ok) { refreshStats(); snd.play('tier'); fx.levelUp(state.tier, 0xffd84a, true); save(); } return ok; },
    brewHeal: function () { var ok = CW.brewHeal(state); if (ok) { goalCount('potion', 1); snd.play('win'); save(); } return ok; },
    brew: function (id) { var ok = CW.brew(state, id, Date.now()); if (ok) { goalCount('potion', 1); refreshStats(); buffKey = CW.buffKey(state); snd.play('win'); save(); } return ok; },
    // the pet buff for the buff row (js/ui.js): { icon, left, age, label, val } or null
    petBuff: function () { return petBuff; },
    runeGradeUp: function (id) { var ok = CW.runeGradeUp(state, id); if (ok) { refreshStats(); snd.play('tier'); fx.levelUp(state.tier, 0xb58cff, true); save(); } return ok; },
    // 가방 (2026-11-17, js/chest.js): 산 패키지는 가방에 상자로 — 열 때 지급
    buyPack: function (id) { if (CW.FRIEND) return false; if (G.wallet) return walletDo('buyPack', { id: id }, function () { snd.play('win'); }); if (!devHost) return payLater(); var box = CW.chestBuyPack(state, id); if (box) { snd.play('win'); save(); } return box; },
    openChest: function (id) {
      if (G.wallet) return walletDo('openChest', { id: id, goldScale: CW.goldScale(state) }, function () { CW.setGoldScale(CW.capGold(state)); snd.play('win'); }).then(function (r) { return r === null ? { ok: false, why: '열 수 없어요' } : r; });
      var r = CW.chestOpen(state, id, CW.goldScale(state)); if (r.ok) { CW.setGoldScale(CW.capGold(state)); refreshStats(); snd.play('win'); save(); } return r; },
    // the phone's own date (the daily gems reset at its midnight)
    rewardNow: rewardNow,
    dayKey: function () { var d = new Date(rewardNow()); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
    dailyView: function () { return CW.dailyView(state, G.dayKey()); },
    hideDaily: function (on) { CW.hideDaily(state, G.dayKey(), on); save(); },
    // 우편함: claim one letter (js/mail.js); gold in 조 as shown goes through the gold scale, then the cap
    // 우편 선물도 가방으로 (2026-11-17): 받으면 편지는 받음 표시, 선물은 가방에서 열 때 들어감 (보상 없는 편지는 읽음 표시만)
    claimMail: function (l) {
      if (G.wallet) return walletDo('mailTake', { id: l.id }, function () { snd.play('win'); }).then(function (r) { return r && r.walletFail ? r : !!r; });
      if (!CW.mailHasReward(l)) { var ok = CW.mailClaim(state, l, CW.goldScale(state)); if (ok) save(); return ok; }
      var box = CW.chestTakeMail(state, l); if (box) { snd.play('win'); save(); } return !!box;
    },   // items and relics change the stats (2026-11-16)
    // 공지: remember that this notice was opened (js/notice.js)
    readNotice: function (n) { if (CW.noticeMarkRead(state, n)) save(); },
    // 우편함 지우기 (2026-11-23): only letters with nothing left to take (js/mail.js mailCanDel)
    delMail: function (l) { var ok = CW.mailDel(state, l); if (ok) save(); return ok; },
    delMailAll: function (list) { var n = CW.mailDelAll(state, list); if (n) save(); return n; },
    claimDaily: function () { if (G.wallet) return walletDo('claimDaily', {}, function () { snd.play('win'); }); var n = CW.claimDaily(state, G.dayKey()); if (n) { snd.play('win'); save(); } return n; },
    runeUp: function (id) { var ok = CW.runeUp(state, id); if (ok) { goalCount('runeUp', 1); refreshStats(); snd.play('click'); } return ok; },
    runeSwap: function (oldId, newId) { var ok = CW.runeSwap(state, oldId, newId); if (ok) { refreshStats(); snd.play('click'); save(); } return ok; },
    runeEquipToggle: function (id) { var ok = CW.runeIsWorn(state, id) ? CW.runeUnequip(state, id) : CW.runeEquip(state, id); if (!ok) return 'full'; refreshStats(); snd.play('click'); save(); return 'ok'; },
    runeLock: function (id) { var ok = CW.runeLock(state, id); if (ok) save(); return ok; },
    runeDismantle: function (id) { var n = CW.runeDismantle(state, id); if (n) { refreshStats(); save(); } return n; },
    runeDismantleAll: function () { var n = CW.runeDismantleAll(state); if (n) { refreshStats(); snd.play('win'); save(); } return n; },
    runeFuse: function (id) { var it = CW.runeFuse(state, id); if (it) { refreshStats(); if (!it.fail) snd.play('win'); save(); } return it; },
    runeSummon: function (n, group, dust) { if (G.wallet && !dust) return walletDo('runeSummon', { n: n, group: group }, function () { snd.play('pull'); }); var r = CW.runeSummon(state, n, undefined, group, dust); if (r) { refreshStats(); snd.play('pull'); save(); } return r; },
    runeEquipBest: function () { CW.runeEquipBest(state); refreshStats(); save(); },
    sigilSet: function (i) { var ok = CW.sigilSet(state, i); if (ok) { refreshStats(); save(); } return ok; },
    sigilEquipToggle: function (id) {
      var ok = CW.equipped(state).indexOf(id) >= 0 ? CW.sigilUnequip(state, id) : CW.sigilEquip(state, id);
      if (!ok) return 'full'; refreshStats(); snd.play('click'); save(); return 'ok';
    },
    sigilSwap: function (oldId, newId) { var ok = CW.sigilSwap(state, oldId, newId); if (ok) { refreshStats(); snd.play('click'); save(); } return ok; },
    sigilLock: function (id) { var ok = CW.sigilLock(state, id); if (ok) save(); return ok; },
    sigilDismantle: function (id) { var n = CW.sigilDismantle(state, id); if (n) { refreshStats(); save(); } return n; },
    sigilDismantleAll: function () { var n = CW.sigilDismantleAll(state); if (n) { refreshStats(); snd.play('win'); save(); } return n; },
    sigilFuse: function (id) { var it = CW.sigilFuse(state, id); if (it) { refreshStats(); if (!it.fail) snd.play('win'); save(); } return it; },
    sigilSummon: function (n, awaken, dust) { if (G.wallet && !(dust && !awaken)) return walletDo('sigilSummon', { n: n, awaken: !!awaken }, function () { snd.play('pull'); }); var r = CW.sigilSummon(state, n, undefined, awaken, dust); if (r) { refreshStats(); snd.play('pull'); save(); } return r; },
    // 각성 제작 (2026-11-16): 각성 파편 → one awakened rune / sigil of the chosen kind
    runeCraft: function (kind) { var r = CW.runeCraft(state, kind); if (r) { refreshStats(); snd.play('pull'); save(); } return r; },
    sigilCraft: function (stat) { var r = CW.sigilCraft(state, stat); if (r) { refreshStats(); snd.play('pull'); save(); } return r; },
    sigilEquipBest: function () { CW.sigilEquipBest(state); refreshStats(); save(); },
    sigilLvUp: function () { var ok = CW.sigilLvUp(state); if (ok) { refreshStats(); snd.play('click'); } return ok; },
    rollPotential: function (k) { if (G.wallet) return walletDo('rollPotential', { k: k }, function () { snd.play('pull'); }); var ok = CW.rollPotential(state, k); if (ok) { refreshStats(); snd.play('pull'); save(); } return ok; },
    titleWear: function (id) { var ok = CW.titleWear(state, id); if (ok) { refreshStats(); snd.play('click'); save(); } return ok; },
    potLock: function (k, i) { var ok = CW.potLock(state, k, i); if (ok) { snd.play('click'); save(); } return ok; },
    talentUp: function (id) { var ok = CW.talentUp(state, id); if (ok) { refreshStats(); snd.play('click'); save(); } return ok; },
    talentReset: function () { CW.talentReset(state); refreshStats(); save(); },
    markUp: function (id) { var ok = CW.markUp(state, id); if (ok) { refreshStats(); snd.play('click'); } return ok; },
    rankUp: function () { var ok = CW.rankUp(state); if (ok) { refreshStats(); snd.play('tier'); fx.levelUp(state.tier, 0xffd84a); save(); } return ok; },
    circleUp: function () { var t = CW.circleTier(state), ok = CW.circleUp(state); if (ok) { refreshStats(); snd.play('click'); if (CW.circleTier(state) > t) { fx.levelUp(state.tier, 0x6fb8ff); ui.banner((CW.circleTier(state) + 1) + '서클 달성!'); save(); } } return ok; },
    libraryStatus: libraryStatus,
    enterLibrary: enterLibrary,
    towerStatus: towerStatus,
    enterTower: enterTower,
    leaveTower: function () { towerEnd(true); },
    towerQuick: towerQuick,
    dungeon: enterExpedition,
    cancelExpedition: function(){pendingExpedition++;},
    sweep: function (kind) { var best = state.dungeon && state.dungeon.best && state.dungeon.best[kind]; var r = dun || boss ? null : CW.sweep(state,kind,rewardNow()); if (r && G.wallet) { G.wallet.queueDungeon({ kind: kind, kills: (best && best.kills) || 0, sweep: true }); walletFlush(); } if (r) { goalCount('dungeon', 1); logDgn(kind, '소탕', r); refreshStats(); snd.play('win'); save(); } return r; },
    expeditionRune: function(id) { if(!dun && CW.expeditions.selectRune(state,id)) save(); },
    expeditionChest: function(kind) { if(dun)return null;var msg=CW.expeditions.treasure(state,kind);if(msg)save();return msg; },
    expeditionWear: function() { var j=CW.expeditions.journal(state);if(!j.maps)return;j.wearing=!j.wearing;applyLook(false);save(); },
    dunState: function () {
      if (!dun) return null;
      var o = { kind: dun.kind, t: dun.t, kills: dun.kills, dmg: dun.dmg, finds:dun.finds, name: dun.library ? '도서관 ' + dun.library.floor + '층' : dun.tower ? dun.floor + '층' : dun.def.name, tower: !!dun.tower, pause: dun.pause || 0, towerKind: dun.tower ? dun.k.id : '', goal: dun.goal, level: dun.kind === 'mana' ? CW.golemLevel(state, dun.dmg) : dun.kind === 'winter' ? CW.weLevel(state, dun.dmg, dun.plain) : 0 };
      // 월드 보스: 모두의 체력 % (서버 답 − 내 피해 − 원정대 보인 피해, 처치됐으면 0, 답이 없으면 null) · 내 피해 · 오늘 함께한 사람 · 처치됨
      if (dun.kind === 'wboss') o.wb = { pct: CW.wbHpPct(dun.wb, dun.dmg, dun.virt, dun.killed), mine: dun.dmg, people: dun.wb ? dun.wb.people || 0 : 0, killed: !!dun.killed };
      return o;
    },
    pull: function (n) { if (G.wallet) return walletDo('pull', { n: n }, function () { goalCount('gacha', n); }); var items = CW.pull(state, n); if (items) { goalCount('gacha', n); refreshStats(); save(); } return items; },
    buy: function (i) { if (CW.FRIEND) return 0; if (G.wallet) return walletDo('buyShop', { i: i }); if (!devHost) return payLater(); var g = CW.buy(state, i); save(); return g; },
    goStage: function (i) {
      if (dun) return false;
      if (!CW.goStage(state, i)) return false;
      clearField(true); syncRegion(); if (state.bossTry) startBoss(true); save(); return true;
    },
    setDifficulty: function (d) {
      if (dun && (dun.library || dun.tower)) return false;
      if (!CW.setDifficulty(state, d)) return false;
      clearField(true); region = -1; syncRegion(); refreshStats(); smallKills = 0; save(); ui.banner(CW.diffOf(state).name); return true;
    },
    retryBoss: function (result) {
      if (boss || dun || state.bossTry || (result && result !== bossResult()) || !CW.retryBoss(state)) return false;
      syncRegion(); startBoss(true); return true;
    },
    // the player's own name (empty = the default: the owner's 귤귤귤귤귤, 체험판 냥법사)
    nickName: function () { return state.nick || (CW.FRIEND ? '냥법사' : '귤귤귤귤귤'); },
    setNick: function (v) { state.nick = v; save(); },
    // 화질·화면 빈도 are this device's own (2026-12-09, setGfx); the rest ride in the account's save as before
    setSetting: function (k, v) { if (k === 'quality' || k === 'fpsCap') setGfx(k, v); else state.settings[k] = v; applySettings(); save(); },
    // slider being dragged: show the numbers at that value right away, save when the finger lifts
    previewDamage: function (size, alpha) { sc.setDamageStyle(size / 100, alpha / 100); },
    showDamageSample: function () { var h = sc.heroCenter(); for (var i = 0; i < 3; i++) sc.damageText(h.clone().add(new T.Vector3(0.9 + i * 0.5, 0.6 + i * 0.25, 0)), ['1,234', '5.6만', '78억'][i], i); },
    reset: function () { CW.clearSave(storage); state = CW.newState(); initLibrarySave(state); rewardDaySeen = ''; if (dun && dun.library) dun = null; if (CW.dexDot) CW.dexDot(false); rot = CW.rotation(state); refreshStats(); clearField(true); region = -1; syncRegion(); sc.setTierAura(1); ui.renderPanel(true); ui.slots(); save(); cloudPush(true); ui.toast('새 모험을 시작해요'); },
    storageOk: function () { return !!storage; },
    exportSave: function () { save(); return CW.exportCode(state); },
    importSave: function (code) { var st2 = CW.importCode(code); if (!st2 || !adopt(JSON.stringify(st2))) return false; save(); cloudPush(true); return true; },
    // a menu open: upright the sheet comes up from below and the view goes up; sideways (가로, js/land.js) the drawer comes
    // in from the right and the view goes left, so the fight sits in the middle of what is left of the screen
    setSheet: function (open) {
      sheetOpen = open; var land = CW.isLand && CW.isLand();
      document.documentElement.classList.toggle('sheeton', open);
      // 컴퓨터 화면 (2026-12-06, js/pc.js): the menu is a window in the middle over a dimmed fight, the view stays put
      var pcWin = document.documentElement.classList.contains('pc');
      sc.setViewShift(open && !pcWin ? (land ? landShift() : 0.22) : 0, land ? 'x' : 'y');
      // a tall sheet upright leaves only a thin strip of the fight: drawn a few times a second (js/framepace.js COVER)
      var sh = $('sheet'); pace.setSheet(open, !land && !!(sh && sh.classList.contains('tall')));
    },
    screenHz: function () { return pace.hz(); },
    // 성능 표시 (설정 › 문제 확인용): on / off, and the record for the settings page
    perfOn: function () { return !!(perf && perf.on()); },
    perfSet: function (v) { perfSwitch(v, true); },
    perfLog: function () { return perf ? perf.log() : null; },
    perfMinutes: function () { return perf ? perf.minutes() : []; },
    perfText: function () { return perf ? perf.text() : ''; },
    sound: function (n) { snd.play(n); },
    thumb: function (id) {
      thumbs = thumbs || {};
      if (thumbs[id] !== undefined) return thumbs[id];
      var a = art[id]; if (!a) { needArt(id); return ''; }
      var c = document.createElement('canvas'), s = 72 / Math.max(a.canvas.width, a.canvas.height); c.width = Math.round(a.canvas.width * s); c.height = Math.round(a.canvas.height * s);
      c.getContext('2d').drawImage(a.canvas, 0, 0, c.width, c.height);
      return (thumbs[id] = c.toDataURL('image/png'));
    },
    goStageIn: function (d, i) {
      if (d !== (state.diff || 0) && !G.setDifficulty(d)) return false;
      return G.goStage(i);
    },
    previewSkill: function (id) {
      var sk = CW.skillById(id); if (!sk || (CW.FRIEND && sk.tier > CW.FRIEND_MAX_TIER)) return;
      preview = { skill: sk, t: 0 }; castT = Math.max(castT, 1.6);
      var tg = pickTargets(sk); if (!tg.length) { ui.toast('몬스터 등장 후 미리보기를 사용할 수 있어요.'); preview = null; return; }
      fx.cast(sk, Math.max(state.tier, sk.tier), tg, function (m, f, p) { if (m.alive) sc.hitMob(m, false, p || 1); }, 1);
      ui.toast(sk.name + ' 스킬 미리보기');
    }
  };
  var ui = CW.createUI(G);
  // 겨울 메뉴 눈 판 (2026-11-25, js/theme.js·js/winter-css.js): 메뉴 창·아래 탭 줄, 성운이면 숨어 있음
  CW.theme.mountSnow(document.getElementById('sheet')); CW.theme.mountSnow(document.getElementById('tabs'));
  CW.theme.mountCap(document.getElementById('tabs'));   // 탭 줄 윗변 눈 더미 (형이 그려 준 그림)
  // monster codex page (js/dex-ui.js) reads the live state; the 더보기 tab shows a dot while something new is unseen
  CW.dexState = function () { return state; };
  if (CW.dexDot) CW.dexDot(CW.dexHasNew(state));
  // 펫 pages (2026-11-23, js/pet-dex-ui.js): the live state; after a change the stats (펫의 힘) are counted again and saved
  CW.petState = function () { return state; };
  CW.petChanged = function (quiet) { if (!quiet) refreshStats(); save(); if (ui.petDot) ui.petDot(); };
  if (!CW.toast) CW.toast = function (m) { ui.toast(m); };

  // ---------- 기기별 화질 (2026-12-09, docs/기기별-화질-설계.md) ----------
  // 화질·화면 빈도 are this device's own (js/gfx-store.js cw-gfx-set), not the account's: a phone turned down because it
  // ran hot no longer turns the computer down. The rungs from the best picture down (js/gfx-climb.js): 화질 자동 starts at
  // the step this device was found to manage (gfxTier, js/device-tier.js) and moves a rung down when frames come late and
  // up after calm spare time; a computer's 화면 빈도 자동 follows its monitor (165 → 82 → 60) before the picture drops.
  var gfxSet = CW.gfxLoadSet(storage, state.settings, !!CW.PHONE);
  var gfxTier = CW.PHONE ? 'good' : 'mid', gfxCap = null, gfxLadder = null, gfxHz = 0, climb = null;
  var gfxEnv = { phone: !!CW.PHONE, gpu: '', ram: undefined, exact: false }, gfxWhy = 'none', gfxProbeMs = null;
  function rebuildGfx(tier, div) {
    gfxHz = pace.hz();
    gfxLadder = CW.gfxLadder({ phone: !!CW.PHONE, quality: gfxSet.quality, fpsCap: gfxSet.fpsCap, hz: gfxHz, cap: gfxSet.quality === 'auto' ? gfxCap : null });
    climb = CW.createGfxClimb({ ladder: gfxLadder, start: CW.gfxStartIndex(gfxLadder, tier, div), judge60: gfxSet.fpsCap === 120 });
  }
  // 이 기기 알아보기: the graphics chip's name (WebGL; in the desktop app too, where it names the chip really drawing), the
  // memory (the desktop app knows it exactly; a browser says 8 for "8 or more"), and what was found here the last time
  var gfxGuessed = null, gfxRun = null, gfxStarted = false, gfxProbing = false, gfxFakeMs = null, gfxStartDiv = 0, gfxHzSeen = 0, gfxHzT = 0, gfxSure = false;
  (function () {
    var gl = null; try { gl = sc.renderer && sc.renderer.getContext(); } catch (e) { /* no WebGL */ }
    gfxEnv.gpu = CW.gfxGpuName(gl);
    try { var si = root.cwDesktop && root.cwDesktop.sysinfo ? root.cwDesktop.sysinfo() : null; if (si && si.ram > 0) { gfxEnv.ram = si.ram; gfxEnv.exact = true; } } catch (e) { /* older app */ }
    if (!gfxEnv.exact && typeof navigator.deviceMemory === 'number') gfxEnv.ram = navigator.deviceMemory;
    // 시험용 (local only): localStorage cw-gfx-fake = {gpu, ram, exact, probeMs} pretends to be another device
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      try {
        var fk = storage && JSON.parse(storage.getItem('cw-gfx-fake') || 'null');
        if (fk) { if ('gpu' in fk) gfxEnv.gpu = String(fk.gpu); if ('ram' in fk) { gfxEnv.ram = fk.ram; gfxEnv.exact = !!fk.exact; } if (typeof fk.probeMs === 'number') gfxFakeMs = fk.probeMs; }
      } catch (e) { /* not JSON */ }
    }
    gfxCap = CW.gfxRamCap(gfxEnv.ram, gfxEnv.phone, gfxEnv.exact);
    var mem = CW.gfxLoadMem(storage);
    if (mem && mem.gpu === gfxEnv.gpu) {   // found before, the same chip: start there, no test drawing
      gfxTier = mem.tier; gfxWhy = mem.why || 'none'; gfxProbeMs = typeof mem.probeMs === 'number' ? mem.probeMs : null; gfxSure = true;
      gfxStartDiv = mem.div || 0; rebuildGfx(gfxTier, gfxStartDiv);
      return;
    }
    gfxGuessed = CW.gfxGuess(gfxEnv.gpu, gfxEnv.phone);
    gfxTier = CW.gfxStartTier({ phone: gfxEnv.phone, guess: gfxGuessed, probe: null, ram: gfxEnv.ram, exact: gfxEnv.exact });
    gfxWhy = gfxGuessed ? 'name' : 'none';
    rebuildGfx(gfxTier, 0);
    if (gfxFakeMs !== null) gfxSettle(gfxFakeMs, false); else gfxRun = 'wait';   // the test drawing starts once the pictures are in (startGfxProbe)
  })();
  // the test drawing's result: the start step from the guess and the test, kept on this device. No result (cut short by
  // 모험 시작, an error, the WebGL context lost): nothing kept, the next opening tests again unless play has found the
  // step meanwhile (rememberGfx) — a cut-short test used to be kept as if it were the answer (2026-12-09 review)
  function gfxSettle(ms, apply) {
    if (ms == null || gfxStarted) return;
    gfxProbeMs = Math.round(ms * 10) / 10;
    gfxTier = CW.gfxStartTier({ phone: gfxEnv.phone, guess: gfxGuessed, probe: CW.gfxProbeTier(ms, gfxEnv.phone), ram: gfxEnv.ram, exact: gfxEnv.exact });
    gfxWhy = 'test'; gfxSure = true; rebuildGfx(gfxTier, 0);
    if (apply) applySettings();
    CW.gfxSaveMem(storage, { tier: gfxTier, div: 0, gpu: gfxEnv.gpu, ram: gfxEnv.ram, why: gfxWhy, probeMs: gfxProbeMs });
  }
  // while the opening screen runs its steps (js/update-screen.js): at most 1.5 s, the battle behind it not drawn meanwhile
  // (its frames would be timed with the test's). 모험 시작 before it ends: the guess stays, the test stops.
  // It waits for the frames to run smooth for 1 s (6 s at the most): right after the pictures come in the game is still
  // sending them to the GPU, and a test frame then took 3 to 292 ms (2026-12-09)
  var gfxCalmP = 0, gfxWaitP = 0;
  function startGfxProbe() { if (gfxRun === 'wait') { gfxRun = 'calm'; gfxCalmP = 0; gfxWaitP = 0; } }
  function gfxProbeWhenCalm(rdt) {
    if (gfxRun !== 'calm') return;
    if (gfxStarted) { gfxRun = null; gfxSettle(null, false); return; }
    gfxWaitP += rdt; gfxCalmP = rdt > 0.045 ? 0 : gfxCalmP + rdt;
    if (gfxCalmP >= 1 || gfxWaitP >= 6) runGfxProbe();
  }
  function runGfxProbe() {
    gfxRun = null;
    if (gfxStarted || !sc.renderer || !root.THREE) { gfxSettle(null, false); return; }
    var cv = $('cv'), k = sc.topRatio ? sc.topRatio() : 1;
    var w = Math.max(1, Math.round((cv && cv.clientWidth || 360) * k)), h = Math.max(1, Math.round((cv && cv.clientHeight || 640) * k));
    var scene;
    try { scene = CW.gfxProbeScene(root.THREE, sc.renderer, w, h); } catch (e) { noteError(e); gfxSettle(null, false); return; }
    gfxProbing = true;
    var gl = sc.renderer.getContext();
    gfxRun = CW.gfxProbeRun({ drawOnce: scene.drawOnce, alive: function () { return !(gl && gl.isContextLost && gl.isContextLost()); } });
    gfxRun.promise.then(function (ms) {
      gfxProbing = false; gfxRun = null;
      try { scene.dispose(); } catch (e) { /* lost context */ }
      gfxSettle(ms, true);
    });
  }
  (CW.afterStart || function (f) { f(); })(function () { gfxStarted = true; if (gfxRun && gfxRun.abort) gfxRun.abort(); });
  G.gfxSet = function () { return { quality: gfxSet.quality, fpsCap: gfxSet.fpsCap }; };
  G.gfxTier = function () { return climb.cur().tier; };
  G.gfxInfo = function () {
    return { tier: gfxTier, why: gfxWhy, gpu: gfxEnv.gpu, ram: gfxEnv.ram, probeMs: gfxProbeMs, level: climb.level(), ladder: gfxLadder.slice(), now: climb.cur(), peek: climb.peek ? climb.peek() : null };
  };
  // 화질·화면 빈도 from the settings page: kept on this device, the account's copy is left as it was
  function setGfx(k, v) {
    gfxSet[k] = v; CW.gfxSaveSet(storage, gfxSet);
    rebuildGfx(gfxTier, 0);
  }
  // 게임 중 (js/gfx-climb.js): a rung moved. 화질 자동 follows it; the device remembers the best rung held 2 minutes
  var gfxSampleT = 5, gfxMemT = 10, gfxMemKey = '', gfxLive = false, gfxCalm = 0, gfxStartT = 0;
  function onGfxChange() {
    var t = climb.cur().tier;
    if (gfxSet.quality === 'auto' && t !== gfxTier) { gfxTier = t; gfxWhy = 'play'; }
    gfxSure = true;   // play has found where this device stands
    applySettings(); rememberGfx();
  }
  function rememberGfx() {
    if (gfxSet.quality !== 'auto' || gfxRun) return;   // a chosen 화질 says nothing about the device; the test drawing saves its own
    if (!gfxSure && climb.best() === null) return;      // only a guess so far: keep nothing, the next opening tests again
    var i = climb.remember(), lv = gfxLadder[i], div = CW.gfxDivOf(gfxLadder, i);   // a computer's frame rung within the step
    var key = lv.tier + ':' + div;
    if (key === gfxMemKey) return;
    gfxMemKey = key;
    CW.gfxSaveMem(storage, { tier: lv.tier, div: div, gpu: gfxEnv.gpu, ram: gfxEnv.ram, why: gfxWhy, probeMs: gfxProbeMs });
  }

  var drawing, lastTheme = null;
  function applySettings() {
    var s = state.settings;
    // 테마 (2026-11-25, js/theme.js): <html> 의 tw 클래스 + 저장 읽기 전에 쓸 거울 값. 바뀌면 그 테마 메뉴 그림을 미리 받음
    var theme = CW.theme.themeOf(s);
    CW.theme.apply(document, theme, storage);   // 맨 위에서 확인한 storage (사이트 데이터가 막힌 브라우저면 null, 거기서는 localStorage 를 읽기만 해도 오류)
    if (lastTheme && theme !== lastTheme && ui.rewarm) ui.rewarm();
    lastTheme = theme;
    snd.setEnabled(s.sound); sc.setPixel(false); /* 픽셀 스타일은 아직 안 만듦 (2026-11-25 형: 도트 빼버려) — 예전에 켠 사람도 3D로 */ if (sc.setShake) sc.setShake(s.shake !== false);
    if (sc.setLandView) { sc.setLandView(s.landView); wbRepinSoon(); }   // 가로 시점 (sideways only; upright unchanged)
    sc.setDamageStyle((s.dmgSize === undefined ? 60 : s.dmgSize) / 100, (s.dmgAlpha === undefined ? 85 : s.dmgAlpha) / 100);
    var rung = climb.cur();
    drawing = CW.drawPlan(gfxSet.quality, CW.PHONE, rung.tier);
    sc.setQuality(drawing.quality, drawing.phoneLite);
    // 겨울 전투 눈: 화질 따라 500/300/끔. 폰 자동 화질(phoneLite: 다른 효과도 가볍게)은 300
    if (sc.setSnow) sc.setSnow(CW.theme.snowCount(CW.theme.themeOf(s), drawing.phoneLite ? 'mid' : drawing.quality));
    fx.setQuality(drawing.fxKey);
    pace.setCap(rung.fps);
  }

  // ---------- quality watchdog ----------
  // Every 3 s: a low average frame rate lowers the quality, and so do repeated stalls (frames that came more than
  // 45 ms after the one before, i.e. two or more frames missed at 60 a second). The average alone stayed high on a
  // phone that stuttered several times a second, so its quality never came down. 5 stalls in 3 s is steady stutter,
  // not a one-off such as a picture loading; a phone held at 30 frames a second (low power) is not counted as stalls.
  // The game may draw fewer frames on purpose (절전, a menu sheet open, no touch for a while: js/framepace.js); the
  // limits are measured against the rate it aims for, so drawing 30 a second on purpose never lowers the quality.
  // (2026-12-09) The rule now lives in js/gfx-climb.js, a ladder that also climbs back up (기기별 화질, above).
  // safety valve for skill spam (js/fxload.js): fewer small pieces while frames run late, never fewer skills
  var fxLoad = CW.createFxLoad ? CW.createFxLoad() : null;
  // ---------- 성능 표시 (2026-11-17, js/perfmon.js) ----------
  // Only measured on a real phone can show what heat does over 20 minutes. While it is on (설정 › 문제 확인용, kept in
  // localStorage cw-perf; 형꺼 only): a small box over the game with the last second's numbers, and a row every 10 s
  // kept in cw-perflog that the settings page shows and copies. Off, nothing at all is measured.
  var perf = !CW.FRIEND && CW.createPerfMon ? CW.createPerfMon({ store: storage, probe: perfProbe, info: perfInfo }) : null;
  var perfBox = null, perfBoxAt = 0, perfLeft = '', battery = null;
  function perfProbe() {
    var r = sc.renderer, inf = r && r.info, pm = root.performance && performance.memory;
    return {
      q: drawing && drawing.phoneLite ? '자동·가벼움' : sc.getQuality(), pr: r ? r.getPixelRatio() : undefined, k: fx.load(),
      dc: inf ? inf.render.calls : undefined, tri: inf ? inf.render.triangles : undefined,
      tex: inf ? inf.memory.textures : undefined, geo: inf ? inf.memory.geometries : undefined,
      b: battery ? Math.round(battery.level * 100) : undefined, ch: battery ? (battery.charging ? 1 : 0) : undefined,   // Galaxy Chrome only
      mem: pm && pm.usedJSHeapSize ? Math.round(pm.usedJSHeapSize / 1048576) : undefined   // Chrome only
    };
  }
  function perfInfo() {
    var ua = navigator.userAgent || '', s = state.settings, cap = gfxSet.fpsCap, rung = climb.cur();
    var dev = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : '기타';
    var br = /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
    var app = navigator.standalone || (root.matchMedia && matchMedia('(display-mode: standalone)').matches);
    return {
      dev: '기기: ' + dev + (br ? ' ' + br : '') + (app ? ' (홈 화면 앱)' : '') + ' · 화면 ' + screen.width + '×' + screen.height + ' · DPR ' + Math.round((root.devicePixelRatio || 1) * 100) / 100 + (pace.hz() ? ' · ' + pace.hz() + 'Hz' : '') +
        ' · 그래픽 ' + (gfxEnv.gpu || '모름') + (gfxEnv.ram ? ' · 램 ' + gfxEnv.ram + 'GB' : ''),
      set: '설정: 화면 빈도 ' + (cap === 'auto' ? '자동(' + rung.fps + ')' : cap >= 60 ? cap : '절전 ' + cap + '장') + ' · 화질 ' +
        (gfxSet.quality === 'auto' ? '자동(' + CW.gfxTierName(rung.tier) + ')' : ({ high: '높음', mid: '보통', low: '낮음' })[gfxSet.quality]) +
        ' · 안티앨리어싱 ' + (CW.aaOn && CW.aaOn() ? '켜기' : '끄기') + ' · ' + (s.pixel ? '픽셀' : '3D') +
        ' · 등급 ' + CW.gfxTierName(gfxTier) + '(' + ({ name: '이름', test: '시험', play: '게임 중', none: '기본' })[gfxWhy] + (gfxProbeMs != null ? ' ' + gfxProbeMs.toFixed(1) + 'ms' : '') + ')'
    };
  }
  // fresh: turned on from the settings page (a new record); otherwise opened with it on (the same record goes on)
  function perfSwitch(v, fresh) {
    if (!perf) return;
    try { if (v) storage.setItem('cw-perf', '1'); else storage.removeItem('cw-perf'); } catch (e) { /* no storage: on until closed */ }
    // the draw counts are added up over the whole frame (a lens takes two passes) and cleared by hand before each one
    if (sc.renderer) sc.renderer.info.autoReset = !v;
    if (v) {
      perf.start(perfInfo(), fresh);
      if (!battery && navigator.getBattery) navigator.getBattery().then(function (b) { battery = b; }, function () {});
      if (!perfBox) {
        perfBox = document.createElement('div'); perfBox.id = 'perfBox'; perfBox.setAttribute('aria-hidden', 'true');
        // over everything, never in the way of a finger; under the clock / notch and clear of the round corners
        perfBox.style.cssText = 'position:fixed;z-index:9998;left:calc(env(safe-area-inset-left,0px) + 8px);top:calc(env(safe-area-inset-top,0px) + 96px);' +
          'pointer-events:none;-webkit-user-select:none;user-select:none;white-space:pre;contain:content;' +
          'padding:5px 8px;border-radius:8px;background:rgba(10,6,20,.66);color:#fff;font:600 11px/1.4 system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;';
        document.body.appendChild(perfBox);
        root.addEventListener('resize', placePerfBox);
      }
      perfBox.hidden = false; perfBox.textContent = '재는 중…'; placePerfBox();
    } else {
      perf.stop(); if (perfBox) perfBox.hidden = true;
    }
  }
  // just under the top bar (name, stage bar), so the stage bar and the gold stay in sight; that bar sits lower on a
  // phone with a notch, so it is measured, not guessed
  function placePerfBox() {
    if (!perfBox) return;
    var h = $('hud'), b = h ? h.getBoundingClientRect().bottom : 0;
    var top = Math.round(b + 6) + 'px';
    if (b > 0 && perfBox.style.top !== top) perfBox.style.top = top;
    // a phone on its side shows the game in the middle with room on both sides: the box stays on the game
    var a = $('app'), l = a ? a.getBoundingClientRect().left : 0, left = l > 0 ? Math.round(l + 8) + 'px' : 'calc(env(safe-area-inset-left,0px) + 8px)';
    if (left !== perfLeft) { perfLeft = left; perfBox.style.left = left; }
  }
  try { if (perf && storage && storage.getItem('cw-perf') === '1') perfSwitch(true, false); } catch (e) { noteError(e); }

  // ---------- main loop ----------
  var lookT = 0;
  // potions run on the clock: refresh the numbers when one starts or ends
  var buffKey = '', buffT = 0;
  function tick(dt, raw) {
    clockT += dt;
    buffT -= dt; if (buffT <= 0) { buffT = 1; var bk = CW.buffKey(state); if (bk !== buffKey) { buffKey = bk; refreshStats(); } }
    // 이야기 (2026-12-02, js/story-ui.js): mounted once the game runs; a new place (stage, difficulty) may start a chapter's story
    if (begun && CW.storyUI) {
      if (!storyOn) { storyOn = true; CW.storyUI.mount(G); }
      if (state.stage !== storyAt.s || (state.diff || 0) !== storyAt.d) { storyAt = { s: state.stage, d: state.diff || 0 }; CW.storyUI.push(CW.storyOnArea(state)); }
    }
    // calm: no window up and the story is not telling a page or the words after a boss (the celebration comes after those)
    var mEl = $('modal'), calm = (!mEl || mEl.hidden) && !document.getElementById('tierfx') && !(CW.storyBusy && CW.storyBusy());
    if (begun && calm && state.tierShow && !pendingTier.length) pendingTier.push({ tier: state.tierShow, at: 1.0, fx: state.tierShowFx !== state.tierShow });   // a job given on loading: its effects too (not again for one already in effect: a skill taken out stays out)
    // one celebration at a time, in the order they came (two can wait now that the story goes first)
    if (calm && pendingTier.length) { pendingTier[0].at -= dt; if (pendingTier[0].at <= 0) { var pt = pendingTier.shift(); if (pt.fx) doTierEffect(pt.tier); doTierShow(pt.tier); } }
    // 토벌 완료 · 다음 난이도 (10-31): after the celebration
    if (pendingFinal && calm && !pendingTier.length) { pendingFinal.at -= dt; if (pendingFinal.at <= 0) { var fres = pendingFinal.res; pendingFinal = null; showFinal(fres); } }
    // how many little ones: only in a plain stage fight (not a boss, not a dungeon), fewer on a phone and at lower quality
    if (mins) mins.setWant(dun || boss || state.bossTry ? 0 : CW.minionCap(drawing.minionQuality, CW.PHONE), minionPick);
    if (dun) { dunTick(dt); if (dun && dun.library && dun.library.cards) return; }
    else if (restT > 0) { restT -= dt; if (restT <= 0) syncRegion(); }
    else if (boss) {
      if (boss.mob.arrived) boss.time -= dt;
      if (boss.time <= 0 && boss.mob.alive) bossFail();
    } else if (state.bossTry) {
      startBoss();
    } else {
      // 펫 알 (2026-11-23): about one per 15 minutes of plain hunting (not in a dungeon, a boss or a rest)
      if (CW.petEggRoll && CW.petEggRoll(state, dt)) { gained.more.push({ t: '펫 알 +1', c: '#ffe08a' }); gained.t = 1; save(); if (ui.petDot) ui.petDot(); }
      var mobsNow = aliveMobs(), alive = mobsNow.length;
      // 사냥 몰이 (2026-12-09, DATA.balance.hunt): how much of the last seconds the wizard stood with no one to aim at; past
      // hotOn the field fills sooner and faster (fast), back to the usual once that share is under hotOff
      hunt.hot += ((mobsNow.some(aimable) ? 0 : 1) - hunt.hot) * Math.min(1, dt / 3);
      if (!hunt.fast && hunt.hot > HUNT.hotOn) hunt.fast = true; else if (hunt.fast && hunt.hot < HUNT.hotOff) hunt.fast = false;
      if (wave.left <= 0 && alive <= Math.floor(crowdMax() * (hunt.fast ? HUNT.refill : CW.REFILL_AT))) { wave.left = crowdMax() - alive; wave.t = hunt.fast ? HUNT.gap : 0.2; }
      wave.left = CW.waveRoom(wave.left, crowdMax(), alive);
      // 정예 몬스터 (DATA.balance.elite): one at a time, every 20–28 s of plain hunting
      eliteT -= dt;
      if (eliteT <= 0 && !(eliteMob && eliteMob.alive) && state.best >= ELITE.from && alive > 0) eliteT = spawnElite() ? ELITE.every[0] + Math.random() * (ELITE.every[1] - ELITE.every[0]) : 1;
      // and the ones already over the new size step away one at a time, farthest from the wizard first
      trimT -= dt; if (trimT <= 0) { trimT = 0.25; if (CW.excessMobs(alive - (eliteMob && eliteMob.alive ? 1 : 0), crowdMax()) > 0) dismissFarthest(); }   // (정예는 자리 수에 안 셈: 꽉 찬 필드에 들어오다 「넘친 몬스터」로 물러나던 것)   // the quality dropped mid-wave: fill only up to the new field size
      if (wave.left > 0) { wave.t -= dt; if (wave.t <= 0) { spawnNormal(); wave.left--; wave.t = (0.05 + Math.random() * 0.12) * 3 / CROWD * (hunt.fast ? HUNT.rate : 1); } }   // smaller monsters come that much faster: the same health per second walks in as when three made a stage (2026-11-15)
    }
    if (bfight) bfight.tick(dt);   // 보스 스킬 (2026-12-05)
    petTick(dt);
    if (preview) { preview.t += dt; if (preview.t > 1.5) preview = null; }
    // (2026-12-09 씹힘 점검) the time to the next cast runs on the real clock (raw), not the one the 타격 멈칫 slows (dt): every
    // cast's first blow dips the game for a blink, and with it the wait for the next cast — the skills went out 8–14 % later
    // than their numbers say (measured: 0.75–0.85 s between casts for 0.69–0.74)
    castT -= raw === undefined ? dt : raw; castClock += raw === undefined ? dt : raw;
    if (castT <= 0 && !preview) castNext();
  }
  // an error is kept (at most one every 10 s) so settings can show it ("최근 오류"), the game goes on
  var errAt = 0;
  function noteError(e) {
    if (root.console) console.error(e);
    var n = Date.now(); if (n - errAt < 10000) return; errAt = n;
    var at = (String(e && e.stack || '').split('\n').filter(function (l) { return /\.js/.test(l); })[0] || '').trim();
    try { localStorage.setItem('cw-lasterr', JSON.stringify({ t: n, msg: String(e && e.message || e).slice(0, 160), at: at.slice(0, 160) })); } catch (x) {}
  }
  root.addEventListener('error', function (ev) { noteError(ev.error || ev.message); });
  // The fight's 3D picture lost by the phone (2026-11-17, the user: 화면이 멈춰): a phone takes the 3D picture away when its
  // graphics chip is overworked or short of memory, and the fight then stands still while the menus still work. It is
  // kept for settings (cw-gllost, "전투 화면 끊김"); three.js asks for it back, and if it is not back within 3 s the game
  // is saved and opened again (not again within a minute, so a phone that keeps losing it does not keep reloading).
  (function () {
    var cv = sc.renderer && sc.renderer.domElement; if (!cv) return;
    function note(kind) {
      var r = null; try { r = JSON.parse(localStorage.getItem('cw-gllost') || 'null'); } catch (e) {}
      r = r || { n: 0 }; if (kind === 'lost') { r.n++; r.t = Date.now(); r.back = false; } else if (kind === 'back') r.back = true; else r.reload = Date.now();
      try { localStorage.setItem('cw-gllost', JSON.stringify(r)); } catch (e) {}
    }
    var wait = 0;
    cv.addEventListener('webglcontextlost', function (e) {
      e.preventDefault(); note('lost'); clearTimeout(wait);
      wait = setTimeout(function () {
        var gl = sc.renderer.getContext(); if (!gl || !gl.isContextLost || !gl.isContextLost()) return;
        var last = 0; try { last = +sessionStorage.getItem('cw-glreload') || 0; } catch (x) {}
        if (Date.now() - last < 60000) return;
        try { sessionStorage.setItem('cw-glreload', String(Date.now())); } catch (x) {}
        note('reload'); try { save(); } catch (x) {}
        root.location.reload();
      }, 3000);
    }, false);
    cv.addEventListener('webglcontextrestored', function () { clearTimeout(wait); note('back'); }, false);
  })();
  // hitches: a frame that came more than 0.1 s after the one before while the game is on screen. Settings shows how many
  // in the last minute ("화면 멈칫"), so a phone that lags can tell us what we cannot measure from here.
  var hitches = [];
  function noteHitch(ms) { var n = Date.now(); hitches.push({ t: n, ms: ms }); while (hitches.length && (n - hitches[0].t > 60000 || hitches.length > 200)) hitches.shift(); }
  G.hitches = function () {
    var n = Date.now(), k = 0, worst = 0;
    hitches.forEach(function (h) { if (n - h.t <= 60000) { k++; worst = Math.max(worst, h.ms); } });
    return { n: k, worst: worst };
  };
  var last = performance.now();
  function frame(now) {
    // the next frame is asked for first, and each part runs on its own: one error used to end the game loop for good
    // (the picture stood still until the app was reopened)
    requestAnimationFrame(frame);
    if (loginGate && loginGate.isSuspended()) return;
    if (G.maint && G.maint.on()) return;   // 서버 점검 중: 싸움·계산·그리기 모두 멈춤 (끝나면 새로 열림)
    // fewer frames on purpose (절전 / menu open / no touch for a while / no monster / 방치모드): this refresh is skipped
    // 미션 창이 폰 화면을 다 덮음 (js/goals-ui.js, 2026-11-23): 방치모드처럼 드물게 돌고 3D는 아예 안 그림 — 덮인 채 1초 60번 그리느라
    // 탭 전환·줄 올라오는 움직임이 버벅였고, 1초 5번으로 줄여도 그릴 때마다 툭 끊겼음 (CPU 4배 느리게 실측). 싸움·계산은 그대로
    var goalsCover = ready && !!(CW.goalsCovers && CW.goalsCovers());
    if (ready) {
      pace.setQuiet(!dun && !boss && !preview && aliveMobs().length === 0);
      pace.setHidden(document.documentElement.classList.contains('idling') || goalsCover);   // 방치모드 · 화면을 다 덮은 미션 창
      // 설치 앱 창 (2026-12-08, 형: 게임을 켜면 다른 게 안 돌아가): another program has the focus → 30 a second, the window
      // minimized → 5 (js/framepace.js setAway); asked four times a second, the fight goes on as it was
      if (now - winAskAt > 250) { winAskAt = now; var ws = window.CWDisplay && window.CWDisplay.windowState ? window.CWDisplay.windowState() : null; pace.setAway(!ws ? 0 : ws.minimized || !ws.visible ? 2 : !ws.focused ? 1 : 0); }
      var calmNow = pace.calm(now); if (calmNow !== calmOn) { calmOn = calmNow; document.documentElement.classList.toggle('cw-calm', calmOn); }
    }
    if (!pace.shouldDraw(now)) return;
    var covered = !!(CW.idleCovered && CW.idleCovered());
    if (covered !== battleCovered) {
      battleCovered = covered; sc.setDamageHidden(covered);
      if (covered) coins.forEach(function (c) { c.t = 1; coinShown(c, false); });
    }
    var t0 = ready && perf && perf.on() ? performance.now() : 0;   // 성능 표시: the time this frame's own code takes
    var aim = pace.target(now);
    if (aim > 60) aim = Math.max(60, Math.min(aim, pace.hz() || 60));   // 120 chosen on a 60 Hz screen is 60 a second
    var gap = now - last;
    if (ready && gap > Math.max(100, 2500 / aim) && gap < 5000 && !document.hidden) noteHitch(gap);
    var steps = CW.frameSteps(gap / 1000, aim), rdt = 0; last = now;
    for (var si = 0; si < steps.length; si++) rdt += steps[si];
    if (ready) {
      coinBox = null;
      // a longer gap is played in short pieces so effects and movement behave exactly as at 60 a second
      for (si = 0; si < steps.length; si++) {
        var gdt = sc.scaleDt(steps[si]) * FAST;
        try { tick(gdt, steps[si] * FAST); } catch (e) { noteError(e); }
        try { fx.update(gdt); } catch (e) { noteError(e); }
        try { sc.update(gdt, steps[si], si === steps.length - 1); } catch (e) { noteError(e); }
      }
      try {
        if (!battleCovered) updateCoins(rdt);
        lookT -= rdt; if (lookT <= 0) { lookT = 0.25; applyLook(); }
        // 멸망 외형으로 갈아입었으면, 메뉴를 닫고 전투 화면으로 돌아왔을 때 발동을 한 번 보여 준다 (메뉴가 전투를 덮고 있으면 기다리고,
        // 전투 화면에서 8초 안에 그림이 준비되지 않으면 그만)
        if (lookAct && ui.currentTab() === 'battle') { lookAct.t -= rdt; var lkl = CW.costumeLook(state); if (lkl.id !== lookAct.id || lookAct.t <= 0) lookAct = null; else if (heroArtId === lkl.art && fx.costumeAct(lkl.act)) { lookAct = null; lookStage = (state.diff || 0) + ':' + state.stage; } }   // 같은 스테이지 첫 스킬 발동과 겹치지 않게
        gained.t += rdt; if (gained.t >= 1) { if (state.fieldIdleReport && !document.hidden) showFieldIdleReport(); ui.gainLog(gained); gained.gold = gained.xp = gained.gems = gained.dmg = gained.runeDust = gained.sigilDust = gained.runeStone = gained.sigilStone = 0; gained.t = 0; gained.more.length = 0; }
        uiT += rdt; panelT += rdt; saveT += rdt;
        if (uiT > 0.1) { uiT = 0; CW.setGoldScale(CW.capGold(state)); ui.hud(); if (nowSlot !== lastSlot) { lastSlot = nowSlot; ui.slots(); } }
        if (panelT > 0.3) { panelT = 0; ui.renderPanel(); }
        if (saveT > 5) { saveT = 0; save(); }
        if (fxLoad) { var lk = CW.fxLoadOff ? 1 : fxLoad.note(rdt, aim); if (lk !== fx.load()) fx.setLoad(lk); }
        // 기기별 화질 (2026-12-09, js/gfx-climb.js): a rung down when frames come late, up after calm spare time — up only
        // in a plain hunt (no boss, dungeon or tower, nothing covering the fight)
        // not judged until the frames settle after 모험 시작 (2 s without a stall; 15 s at the most, a weak phone may never be
        // calm): the opening loads pictures and builds shaders for about 5 s, 23 frames a second with stalls, and the first
        // rung used to drop for that alone (2026-12-09)
        gfxProbeWhenCalm(rdt);
        if (gfxStarted && !gfxProbing && !gfxLive) {
          if (!gfxStartT) gfxStartT = now;
          gfxCalm = rdt > 0.045 ? 0 : gfxCalm + rdt;
          if (gfxCalm >= 2 || now - gfxStartT >= 15000) gfxLive = true;
        }
        var gch = gfxLive ? climb.note(now, rdt, aim, !dun && !boss && !state.bossTry && !preview && !battleCovered && !goalsCover, pace.hz()) : null;
        if (gch) onGfxChange(gch);
        // a computer's 자동: the monitor's rate learnt (at once, from the remembered frame rung) or changed — a faster one after
        // 2 s, a slower one only after 10 s: a busy computer's frames look like a 30 or 120 Hz screen for a few seconds (2026-12-09,
        // the ladder was made again each time and jumped back to 165)
        // (under 60 Hz says nothing for a computer's ladder, whose bottom is 60: a busy computer's frames read as "30 Hz")
        var hzNow = gfxSet.fpsCap === 'auto' ? pace.hz() : 0; if (hzNow < 60) hzNow = 0;
        if (hzNow && hzNow !== gfxHz) {
          if (hzNow !== gfxHzSeen) { gfxHzSeen = hzNow; gfxHzT = 0; }
          gfxHzT += rdt;
          if (!gfxHz || gfxHzT >= (hzNow > gfxHz ? 2 : 10)) { var was = climb.level(); rebuildGfx(gfxLadder[was].tier, gfxHz ? CW.gfxDivOf(gfxLadder, was) : gfxStartDiv); gfxHzSeen = 0; applySettings(); }
        } else gfxHzSeen = 0;
        gfxSampleT -= rdt; gfxMemT -= rdt; if (gfxMemT <= 0) { gfxMemT = 10; rememberGfx(); }
      } catch (e) { noteError(e); }
    }
    if (t0 && sc.renderer) sc.renderer.info.reset();
    // every 5 s one frame is timed with the GPU waited for (one pixel read back): the room to spare the ladder climbs on
    var gfxTiming = ready && gfxSampleT <= 0 && climb.size() > 1 && !gfxProbing && !battleCovered && !goalsCover, gfxT0 = gfxTiming ? performance.now() : 0;
    try { if (gfxProbing) { /* the test drawing times the GPU alone (기기 알아보기) */ } else if (!battleCovered && !goalsCover) sc.render(); } catch (e) { noteError(e); }
    if (gfxTiming) { var sgl = sc.renderer && sc.renderer.getContext(); CW.gfxSync(sgl); if (!(sgl && sgl.isContextLost && sgl.isContextLost())) climb.sample(performance.now() - gfxT0); gfxSampleT = 5; }   // (a lost context draws in 0 ms)
    if (t0) {
      try {
        var t1 = performance.now(); perf.frame(gap, t1 - t0, aim);
        // the box's words change twice a second, not every frame (writing the page each frame costs on its own)
        // the top bar grows at times (a boss bar, a small phone), so the box is put under it again each time (read first, then write)
        if (perfBox && t1 - perfBoxAt > 500) { perfBoxAt = t1; placePerfBox(); perfBox.textContent = perf.hudText(); }
      } catch (e) { noteError(e); }
    }
  }

  // ---------- leaving and coming back ----------
  // fromHidden: back from the background without closing the app (형 2026-11-23: 「돌아왔어요」는 그때만). Opening the game
  // (모험 시작, a save loaded from the cloud) gives the same reward with one line on top, then the start popups (startQueue).
  var offWait = false;
  function giveOffline(fromHidden) {
    if (state.needsFirstNick) {
      if (loginGate && !loginGate.loggedIn()) return;
      ui.modal('<h2>닉네임 설정</h2><p>캐릭터 이름을 1~8글자로 입력해 주세요.</p><input class="nickin" maxlength="8" aria-label="닉네임" autocomplete="off">', [{
        label: '모험 시작', pri: true, fn: function () {
          var name = $('modalCard').querySelector('.nickin').value.trim();
          if (!name) { giveOffline(fromHidden); ui.toast('닉네임을 입력해 주세요.'); return; }
          delete state.needsFirstNick;
          G.setNick(name); ui.hud(); giveOffline(fromHidden);
        }
      }], { variant: 'guide' });
      return;
    }
    begun = true;   // (모험 시작 pressed: an owed job celebration may play — state.tierShow)
    // 오프라인 보상은 시계를 사이트 서버에 맞춘 뒤에만 (2026-12-03, js/clock.js). 못 맞추면(인터넷 없음) 이번엔 건너뜀 — 저장 시각도
    // 안 바뀌어서 다음에 맞췄을 때 쉰 시간을 다 셈
    if (!clock.synced()) {
      if (offWait) return; offWait = true;
      // 못 맞춰도 월드 보스 싸움 중이면 돌아올 때 창은 싸움 뒤로 (아래 hold와 같음, main 합친 뒤 2026-12-03)
      clock.sync().then(function (ok) { offWait = false; if (ok) { clockSynced(); giveOffline(fromHidden); } else if (fromHidden && dun && dun.kind === 'wboss') wbBackLater(null); else (fromHidden ? backQueue : startQueue)(); });
      return;
    }
    var r = CW.offlineReward(state, Date.now());
    var then = fromHidden ? backQueue : startQueue;
    var hold = fromHidden && dun && dun.kind === 'wboss';   // 월드 보스 싸움 중: 창은 싸움이 끝난 뒤에 (wbBackLater)
    if (r.seconds < 60) { if (hold) wbBackLater(null); else then(); return; }
    state.gold += r.gold; state.gems += r.gems; state.runeDust = (state.runeDust || 0) + (r.runeDust || 0); state.sigilDust = (state.sigilDust || 0) + (r.sigilDust || 0); CW.setGoldScale(CW.capGold(state)); var lv = CW.gainXp(state, r.xp || 0); r.levels = lv.levels; if (lv.levels) refreshStats(); save();
    if (CW.playLog) CW.playLog.add('off', { sec: r.seconds, g: r.gold, x: r.xp || 0 });   // 운영실 진행 기록: 오프라인 보상
    if (hold) { wbBackLater(r); return; }   // 보상은 위에서 이미 넣음, 창만 싸움 뒤로
    if (fromHidden) ui.showOffline(r, then);
    else { ui.toast('쉬는 동안 모은 골드 ' + CW.fmtGold(r.gold)); then(); }   // 골드 칸과 같은 단위로 (2026-12-02: 「352.3C」로 보였음). 조사 없이 (2026-12-04: 「4.9경를」)
  }
  // 접속하면 뜨는 창 (형 2026-11-23): 업데이트 화면(모험 시작) → 7일 다이아(받을 날만) → 오픈 기념 출석(오늘 안 받았으면) →
  // 오픈 기념 패스(하루 한 번). 앞 창을 닫아야 다음 창. 한 번 켤 때 한 번만.
  var queued = false;
  function startQueue() {
    if (queued) return; queued = true;
    var day = CW.evDay ? CW.evDay(evNow()) : '';
    var steps = [
      function (next) { ui.showDaily(true, next); },
      // 겨울 이벤트 (2026-12-02): 보스 도전 기간이면 하루 한 번 보스 탭으로 (오픈 이벤트와 기간이 안 겹침)
      function (next) { var w = CW.winterOpen && G.weView(); if (w && w.on && !CW.winterSeenToday(w.day)) { CW.winterSeenToday(w.day, true); CW.winterOpen('boss', next); } else next(); },
      function (next) { var v = CW.eventOpen && G.evView(); if (v && v.on && v.att.today) { CW.eventSeenToday(day, true, 'att'); CW.eventOpen('att', next); } else next(); },
      function (next) {
        var v = CW.eventOpen && G.evView();
        if (v && v.on && !CW.eventSeenToday(day)) { CW.eventSeenToday(day, true); CW.eventOpen('pass', next); } else next();
      }
    ];
    (function go(i) { if (i < steps.length) steps[i](function () { setTimeout(function () { go(i + 1); }, 250); }); })(0);
  }
  // 백그라운드에서 돌아옴: 7일 다이아, 그리고 날이 바뀌어 오늘 출석이 남았으면 출석 창만
  function backQueue() {
    if (!queued) return;   // 「모험 시작」 전: 업데이트 화면 위로 창을 띄우지 않음
    var day = CW.evDay ? CW.evDay(evNow()) : '';
    ui.showDaily(true, function () { var v = CW.eventOpen && G.evView(); if (v && v.on && v.att.today && !CW.eventIsOpen() && !CW.eventSeenToday(day, false, 'att')) { CW.eventSeenToday(day, true, 'att'); CW.eventOpen('att'); } });
  }
  document.addEventListener('visibilitychange', function () {
    // 월드 보스 싸움은 그대로 둠 (설계 4.2): 보스·동료·판은 남고 날아가던 효과만 치움 — 돌아오면 아래 last로 시계가 이어짐
    if (document.hidden) { if (CW.idleOff) CW.idleOff(); CW.onHidden(state); if (dun && dun.kind === 'winter') winterQuit(); if (dun && dun.kind === 'wboss') fx.clear(); else clearField(true); save(); }   // 방치모드 ends when the app is left: the usual 돌아왔어요 comes back
    else { last = performance.now(); syncRegion(); giveOffline(true); }
  });
  root.addEventListener('pagehide', save);
  root.addEventListener('resize', function () { sc.size(); });
  ['pointerdown', 'touchend', 'click'].forEach(function (ev) { document.addEventListener(ev, function () { snd.init(); }, { passive: true }); });   // iPhone turns sound on only from some touches
  // any touch counts as playing: the frame rate comes back at once after a quiet while (js/framepace.js)
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (ev) { document.addEventListener(ev, function () { pace.touch(performance.now()); }, { passive: true, capture: true }); });
  if (/[?&]snd\b/.test(location.search)) {   // ?snd: a small box that shows what the sound is doing (to check on a phone)
    var sndBox = document.createElement('div');
    sndBox.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;background:rgba(0,0,0,.75);color:#fff;font:12px monospace;padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre';
    document.body.appendChild(sndBox);
    setInterval(function () {
      var s = snd.status();
      sndBox.textContent = '소리 ' + s.state + (s.enabled ? '' : ' (꺼짐)') + '\n받음 ' + s.loaded + '/57 실패 ' + s.failed + '\n재생 ' + s.played + ' 지금 ' + s.playing + (s.err ? '\n' + s.err : '');
    }, 500);
  }

  // ---------- cloud save: the viewer's own private slot, so phone and PC share progress ----------
  var cloud = { ref: null, busy: false, last: '', startedAt: Date.now(), off: false };
  function cloudBody() { return JSON.stringify(state); }
  function cloudPush(force) {
    if (!cloud.ref || cloud.busy || cloud.off) return;
    state.lastSeen = Date.now();
    var body = cloudBody(); if (!force && body === cloud.last) return;
    cloud.busy = true;
    cloud.ref.set({ json: body, lastSeen: state.lastSeen }).then(function () { cloud.last = body; }, function (e) {
      if (e && (e.code === 'invalid_argument' || e.code === 'quota_exceeded' || e.code === 'revoked' || e.code === 'not_granted')) cloud.off = true;
    }).then(function () { cloud.busy = false; });
  }
  function adopt(json) {
    var loaded = CW.load({ getItem: function () { return json; } }); if (!loaded) return false; CW.migrateBag(loaded); if (CW.dexBackfill) CW.dexBackfill(loaded); oneOfEach(loaded);
    if (dun && dun.library) { dun = null; $('modal').hidden = true; }
    initLibrarySave(loaded);
    loaded.library.lastRewardDay = library.canReward(state.library.lastRewardDay, loaded.library.lastRewardDay) ? state.library.lastRewardDay : loaded.library.lastRewardDay;
    state = friendCap(loaded); if (CW.lateTier) CW.lateTier(state, CW.FRIEND);   // 11차 물: a save brought in (the celebration: state.tierShow)
    rot = CW.rotation(state); refreshStats(); pendingTier.length = 0; preview = null;
    clearField(true); region = -1; restT = 0.4;
    if (state.bossTry) { state.bossTry = false; state.stage = Math.max(0, state.stage - 1); state.farming = true; }
    syncRegion(); sc.setTierAura(state.tier); applySettings();
    if (CW.dexDot) CW.dexDot(CW.dexHasNew(state));
    ui.renderPanel(true); ui.slots(); ui.hud();
    return true;
  }
  function cloudInit() {
    var c = root.claude; if (!c || typeof c.use !== 'function') return;
    Promise.all([c.use('db'), c.use('user')]).then(function (r) {
      var db = r[0], user = r[1]; if (!db || !user) return null;
      return user.id().then(function (id) { return id ? db.doc('data/users/' + id + '/save') : null; });
    }).then(function (ref) {
      if (!ref) return;
      cloud.ref = ref;
      return ref.get().then(function (snap) {
        var d = snap.exists ? snap.data() : null;
        var localSeen = state.lastSeen || 0, earlyEnough = Date.now() - cloud.startedAt < 20000;
        if (d && typeof d.json === 'string' && (d.lastSeen || 0) > localSeen + 1000 && earlyEnough) {
          var keepSeen = localSeen;
          if (adopt(d.json)) { cloud.last = d.json; ui.toast('저장한 진행을 불러왔어요.'); giveOffline(); return; }
          state.lastSeen = keepSeen;
        }
        cloudPush(true);
      });
    }).catch(function () { cloud.ref = null; });
  }
  setInterval(function () { if (ready && !document.hidden) cloudPush(false); }, 20000);

  // ---------- Claude에게 저장 보내기 (2026-11-18, js/owner-sync.js): 형꺼 only, once a key is pasted in 설정 ----------
  // every 10 minutes while playing and when the app is put away; a failure only shows on the settings row
  var ownerSync = !CW.FRIEND && CW.createOwnerSync ? CW.createOwnerSync({
    friend: CW.FRIEND, store: storage, fetch: root.fetch ? root.fetch.bind(root) : null,
    body: function () { save(); return JSON.stringify(state); },
    info: function () { return (navigator.userAgent || '').slice(0, 160); }
  }) : null;
  if (ownerSync) {
    setInterval(function () { if (ready && !document.hidden) ownerSync.tick(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (ready && document.hidden) ownerSync.push('hide'); });
  }
  G.ownerSync = ownerSync;
  // ---------- 서버 저장 (2026-11-18, js/player-sync.js): anonymous login ----------
  // a first send a few seconds after the game is ready (moves the save already on this phone to the server), then
  // every 10 minutes when it changed and when the app is put away; off on localhost unless ?psync=1.
  // 친구도 가입한 아이디로 이 기기의 진행을 이어간다.
  // 아이디 로그인 (js/login-gate.js): the game opens on the login screen until this browser holds a login with an id
  var loginGate = CW.startLoginGate ? CW.startLoginGate({
    maxTier: CW.FRIEND ? CW.FRIEND_MAX_TIER : null, allowed: CW.playerSyncAllowed(location), store: storage, fetch: root.fetch ? root.fetch.bind(root) : null,
    reload: function () { location.reload(); }, info: function () { return (navigator.userAgent || '').slice(0, 160); },
    build: CW.FRIEND ? 'friend' : 'owner'   // 랭킹: the server keeps friend-address accounts off the boards
  }) : null;
  G.loginGate = loginGate;
  var playerSync = CW.createPlayerSync ? CW.createPlayerSync({
    enabled: CW.playerSyncAllowed(location), store: storage, fetch: root.fetch ? root.fetch.bind(root) : null,
    account: !!loginGate,
    blocked: function () { return !!(loginGate && loginGate.isKicked()); },
    onLost: function () { if (loginGate && CW.openLoginScreen) CW.openLoginScreen(loginGate, { reload: function () { location.reload(); } }); },
    locks: root.navigator && root.navigator.locks,
    // 서버 지갑: a save-sync answer for a wallet account carries the server's fields (diamonds etc.); they win
    onServer: function (server) { if (!G.wallet) return; CW.applyServer(state, server); refreshStats(); save(); ui.hud(); },
    body: function () { save(); return JSON.stringify(state); },
    // sid first: the server tells which device wrote the newest save from it (js/login-gate.js open)
    info: function () { return (loginGate ? 'sid=' + loginGate.sid() + ' ' : '') + (navigator.userAgent || '').slice(0, 140); }
  }) : null;
  if (playerSync) {
    var psStart = setInterval(function () { if (ready) { clearInterval(psStart); setTimeout(function () { playerSync.start(); }, 5000); } }, 1000);
    setInterval(function () { if (ready && !document.hidden) playerSync.tick(); }, 60000);
    // back on screen: renew a login that is about to run out now, so the send made when the app is put away needn't
    document.addEventListener('visibilitychange', function () { if (ready) { if (document.hidden) playerSync.push('hide'); else playerSync.warm(); } });
  }
  // ---------- 랭킹 (2026-12-02, js/rank.js): 형꺼 only, on the real site — tower floors are queued and sent in the
  // background with this device's login (player-sync); once a minute and when the game comes back
  var rankSync = CW.createRankSync ? CW.createRankSync({
    enabled: !CW.FRIEND && CW.playerSyncAllowed(location), store: storage, fetch: root.fetch ? root.fetch.bind(root) : null,
    sync: playerSync, who: function () { return loginGate ? loginGate.loginId() : ''; }, build: CW.FRIEND ? 'friend' : 'owner'
  }) : null;
  G.rank = rankSync;
  if (rankSync) {
    setInterval(function () { if (ready && !document.hidden) rankSync.flush(); }, 60000);
    // also as the app goes away (the save goes up then too — the floors should not be left behind it)
    document.addEventListener('visibilitychange', function () { if (ready) rankSync.flush(document.hidden ? { keepalive: true } : null); });
  }
  // ---------- 월드 보스 (2026-12-03, js/wboss.js): 형꺼·친구꺼 둘 다 — 판 기록 줄을 이 기기 로그인으로 보냄 (1분마다·돌아올 때·내릴 때)
  var wbossSync = CW.createWbossSync ? CW.createWbossSync({
    enabled: CW.playerSyncAllowed(location), store: storage, fetch: root.fetch ? root.fetch.bind(root) : null,
    sync: playerSync, who: function () { return loginGate ? loginGate.loginId() : ''; },
    demo: /^(localhost|127.0.0.1)$/.test(location.hostname) && /[?&]wbdemo=1\b/.test(location.search)
  }) : null;
  G.wboss = wbossSync;
  // 월드 보스 싸움 (위 「월드 보스」): G.wbStart() → Promise of 'ok' | 'busy' | 'loading' | 'off' | 서버 거절 코드 (거절은 알림 글을 이미 띄움).
  // G.wbState(): G.wboss.state()와 같은 답 — 그 답을 싸움(체력·동료)도 받게, 창도 이것으로 물어봄
  G.wbStart = wbStart;
  G.wbState = function () { return wbossSync ? wbossSync.state().then(wbTake, function () { return { code: 'net' }; }) : Promise.resolve({ code: 'off' }); };
  // 저장 (월드 보스 처치 보상, js/wboss-ui.js wbClaim): 폰 자원(골드·룬석·마력석)을 넣은 뒤 바로 저장
  G.save = function () { return save(); };
  if (wbossSync) {
    setInterval(function () { if (ready && !document.hidden) wbossSync.flush(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (ready) wbossSync.flush(document.hidden ? { keepalive: true } : null); });
  }
  G.playerSync = playerSync;
  // ---------- 서버 점검 (2026-11-24, js/maint.js): 점검 중이면 저장하고 게임을 멈춘 뒤 점검 화면으로 덮음 ----------
  // 형꺼·친구꺼 둘 다. 운영자 계정(nyangops)은 그대로 놀 수 있음. 로컬은 ?maintdemo=1 / ?maintdemo=soon 으로만 봄
  var maintDemoQ = (location.search.match(/[?&]maintdemo=([a-z0-9]+)/) || [])[1];
  var maint = CW.createMaint && (maintDemoQ || CW.playerSyncAllowed(location)) ? CW.createMaint({
    fetch: root.fetch ? root.fetch.bind(root) : null,
    demo: maintDemoQ ? CW.maintDemo(maintDemoQ) : null,
    token: function () { return playerSync && playerSync.userId() ? playerSync.authed().then(function (a) { return a && a.access; }) : null; },
    onStart: function () { if (ready) { if (CW.idleOff) CW.idleOff(); save(); } },
    onEnd: function () { if (maintDemoQ) location.href = location.pathname; else location.reload(); }
  }) : null;
  G.maint = maint;
  var maintFirst = maint ? maint.start() : null;
  // 접속 화면 (2026-12-06, js/update-screen.js): 「서버 접속」은 점검 첫 답, 「로그인」은 이 기기의 아이디 확인을 기다림
  // (로그인 안 한 기기는 다 받은 뒤 로그인 창이 그 자리에 뜸 — CW.updateHold)
  // 'ok' 서버가 답함 · 'none' 답이 없음(오프라인·느린 줄) — 어느 쪽이든 게임은 이어서 열림
  if (CW.bootWait) {
    CW.bootWait('server', maintFirst && maintFirst.then(function () { return maint.last() ? 'ok' : 'none'; }));
    CW.bootWait('login', loginGate && loginGate.opening);
  }
  // ---------- 서버 지갑 1단계 (2026-11-18, js/wallet.js): 형꺼 diamonds belong to the server ----------
  // Diamond actions go to the function act; the answer's random numbers replay the same line of js/wallet-actions.js
  // here, so the save changes as the server's did. Needs the save sync (its login); 체험판 and local previews: off.
  // 운영 달력 읽기 (2026-11-23, 형: 익명 말고 실사용자만): 이미 로그인한 기기만 그 토큰으로 읽음 (js/pack-cal.js), 새 로그인은 만들지 않음
  CW.packCalAuth = function () { return playerSync && playerSync.userId() ? playerSync.authed() : Promise.resolve(null); };
  if (CW.packCalFetch) CW.packCalFetch(true);
  var devHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test((root.location && root.location.hostname) || '');
  var wallet = !CW.FRIEND && CW.createWallet && playerSync ? CW.createWallet({ enabled: true, sync: playerSync, fetch: root.fetch ? root.fetch.bind(root) : null, store: storage, rules: CW.WALLET_RULES }) : null;
  G.wallet = wallet;
  // the game's own refusals (the screen says why, e.g. 다이아가 부족해요); anything else is a line or server problem (최종 검토)
  var WFAIL = { walletFail: true }, wBusy = false, ANSWERS = { gems: 1, nope: 1, pay: 1, used: 1, full: 1, ticket: 1, time: 1, slow: 1, over: 1, locked: 1, done: 1, snow: 1, sold: 1, nopet: 1, have: 1 };   // 겨울 이벤트 답 (2026-12-02)
  function wToast(code) {
    ui.toast(code === 'rules' ? '게임이 새로 나왔어요. 새로 고쳐 주세요.' : code === 'member' ? '이 기기는 아직 서버 지갑을 쓸 수 없어요.' : code === 'wait' ? '잠시만요, 앞의 요청을 처리하고 있어요.' : '인터넷 연결이 필요해요.');
  }
  // the phone runs the same line with the server's numbers. If the phone's own part of the save moved on meanwhile (a boss
  // drop filled the rune bag…) and the line goes another way, the screen must not stop: the server's fields are taken,
  // the result is shown as nothing, and it is noted (최종 검토)
  function replayAct(action, args, reply) {
    try {
      return CW.applyReply(state, reply, function (s, rng, env) { var p = CW.performAction(s, action, args, Object.assign({}, env, { rng: rng })); return p.ok ? p.result : null; });
    } catch (e) {
      if (reply && reply.server) CW.applyServer(state, reply.server);
      noteError(new Error('wallet replay ' + action + ': ' + (e && e.message)));
      return null;
    }
  }
  function walletResume() {
    if (!wallet) return Promise.resolve();
    return wallet.resume(JSON.stringify(state)).then(function (x) { if (x) { replayAct(x.action, x.args, x.reply); refreshStats(); save(); ui.hud(); if (x.reply && x.reply.ok) ui.toast('인터넷이 끊겼을 때 누른 요청을 마저 처리했어요.'); } });
  }
  function walletFlush() {
    if (!wallet) return Promise.resolve();
    save();
    return wallet.flushDungeon(JSON.stringify(state)).then(function (list) {
      list.forEach(function (x) { if (x.reply.ok) replayAct('dungeonClaim', x.args, x.reply); else CW.applyReply(state, x.reply, null); });
      if (list.length) { refreshStats(); save(); ui.hud(); }
    });
  }
  // one diamond action through the server: resolves to what the action gives (as the old wrapper returned it), null when
  // the server says no (not enough diamonds…), or WFAIL when it could not be asked (no line…; a note was shown already)
  function walletDo(action, args, done) {
    if (wBusy) { wToast('wait'); return Promise.resolve(WFAIL); }
    wBusy = true; save();
    G.walletCode = '';   // (운영실 최종 검사) a hold answer from an earlier call must not speak for this one (mail-ui reads it after a refusal)
    return wallet.act(action, args, JSON.stringify(state)).then(function (reply) {
      if (reply.code !== 'pending') return reply;
      return walletResume().then(function () { return wallet.act(action, args, JSON.stringify(state)); });
    }).then(function (reply) {
      wBusy = false;
      // 실제 결제 전 (2026-12-03, 형: 「준비 중」으로 막기): 형(운영자) 말고는 서버가 연습 구매를 거절함. (예전엔 서버 지갑 명단 밖이면
      // 'member'로 지갑을 버리고 폰에서 공짜로 줬음 — 2026-12-03부터 아이디 있는 모든 계정이 지갑, 'member'는 그냥 거절)
      if (!reply.ok && reply.code === 'pay') { CW.applyReply(state, reply, null); save(); return payLater(); }
      if (!reply.ok && reply.code === 'hold') { G.walletCode = 'hold'; return null; }   // 임시 보류 (운영실 2026-12-10): the screen (js/mail-ui.js) says it politely
      if (!reply.ok && !ANSWERS[reply.code]) { wToast(reply.code); return WFAIL; }
      G.walletCode = reply.ok ? '' : reply.code;   // why it was refused (the 오픈 기념 이벤트 window says it)
      var out = reply.ok ? replayAct(action, args, reply) : (CW.applyReply(state, reply, null), null);
      refreshStats(); save(); ui.hud();
      if (reply.ok && done) done(out);
      return reply.ok ? out : null;
    }, function () { wBusy = false; wToast('net'); return WFAIL; });
  }
  // 지갑이 없을 때(실제 사이트에선 로그인 전·지갑 끊김) 사기·패키지·패스는 폰에서 주지 않음. 로컬 미리보기만 예전처럼 (2026-12-03)
  function payLater() { ui.toast('결제 준비 중이에요. 조금만 기다려 주세요.'); return WFAIL; }
  // the screens: run fn with the answer once it is there (a wallet answer comes later; the old way answers at once)
  G.later = function (r, fn) { return Promise.resolve(r).then(function (x) { if (x && x.walletFail) return; fn(x); }); };
  // 쿠폰 (2026-11-18): only with the wallet
  var friendCoupon = CW.FRIEND && CW.createFriendCoupon({ state: state, save: save, store: storage, fetch: root.fetch && root.fetch.bind(root) });
  // 오픈 기념 이벤트 (js/open-event.js, js/event-ui.js): the server wallet when there is one, otherwise the same rule here.
  // Each answers { ok, code } or the rule's result with .lines (reward cards, js/chest.js giveLines).
  function evSpill(kind, it) { CW.chestSpill(state, kind, it, Date.now()); }
  function evLines(r) {
    if (!r || !r.ok) return r;
    r.lines = r.give ? CW.giveLines(r.give, r.got) : [].concat.apply([], (r.list || []).map(function (x) { return CW.giveLines(x.give, x.got); }));
    return r;
  }
  function evDo(action, args, local) {
    if (wallet) return walletDo(action, args, function () { snd.play('win'); }).then(function (out) { return out && out.walletFail ? out : out ? evLines(out) : { ok: false, code: G.walletCode || 'nope' }; });
    var r = local(); if (r.ok) { snd.play('win'); refreshStats(); save(); ui.hud(); }
    return Promise.resolve(evLines(r));
  }
  // 지갑 없는 기기 (2026-11-23, 형: 폰 시계를 앞당겨 상한을 푸는 것 막기): 날짜는 사이트 서버의 시계(HTTP Date)로 셈 — 2026-12-03부터
  // 게임 전체가 그 시계(js/clock.js, Date.now()). 아직 못 맞췄으면(인터넷 없음) 받기·사기를 막음. 지갑이 있으면 서버가 어차피 자기 시계로 판정.
  // 앱을 내리면 다시 맞춰야 함 (내린 사이에 폰 시계를 바꿀 수 있어서)
  function evClock() { clock.sync().then(function (ok) { if (ok) clockSynced(); }); }
  evClock(); document.addEventListener('visibilitychange', function () { if (document.hidden) clock.drop(); else evClock(); });
  // 개발용 (2026-12-02): 로컬 주소에서만 ?evshift=일수 로 이벤트 날짜를 옮겨 봄 (겨울 이벤트 12/7 전 확인용). 실제 사이트는 0.
  var devShift = 0;
  (function () { var L = root.location, m = L && /[?&]evshift=(-?\d+)/.exec(L.search || ''); if (m && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(L.hostname)) devShift = +m[1] * 864e5; })();
  function evNow() { return Date.now() + devShift; }
  G.evView = function () { CW.evBase(state); return CW.evView(state, evNow(), !!CW.FRIEND); };
  function evLocal(f) { return function () { if (!clock.synced()) return { ok: false, code: 'net' }; return f(); }; }
  G.evAttend = function () { if (!wallet && !clock.synced()) return Promise.resolve({ ok: false, code: 'net' }); return evDo('eventAttend', {}, evLocal(function () { return CW.evAttend(state, evNow(), Math.random, evSpill); })); };
  G.passClaim = function (line, step) { var a = line === 'all' ? { line: 'all', upto: CW.evPoints(state, evNow()).step } : { line: line, step: step }; if (!wallet && !clock.synced()) return Promise.resolve({ ok: false, code: 'net' }); return evDo('passClaim', a, evLocal(function () { return CW.evClaim(state, evNow(), a, Math.random, evSpill, !!CW.FRIEND); })); };
  G.passBuy = function () { if (CW.FRIEND) return false; if (!wallet && !devHost) return Promise.resolve(payLater()); if (!wallet && !clock.synced()) return Promise.resolve({ ok: false, code: 'net' }); return evDo('passBuy', {}, evLocal(function () { return CW.evBuyPass(state, evNow()); })); };
  CW.evG = G;   // js/event-ui.js
  // 겨울 이벤트 (js/winter-event.js, js/winter-ui.js, 2026-12-02): 오픈 이벤트와 같은 길 — 지갑이 있으면 서버, 없으면 같은 규칙을 폰에서
  // (날짜는 사이트 서버 시계, 모르면 'net'). 보스 싸움 시작·끝은 위 「겨울 이벤트 보스」.
  G.weView = function () { return CW.weView(state, evNow(), !!CW.FRIEND); };
  G.winterStart = function () { var r = winterStart(); if (r === 'ok') ui.openTab('battle'); return r; };
  G.winterRun = function (level) { return evDo('winterRun', { level: level }, evLocal(function () { return CW.weRun(state, evNow(), level); })); };
  G.winterSweep = function () { if (dun || boss) return Promise.resolve({ ok: false, code: 'busy' }); return evDo('winterSweep', {}, evLocal(function () { return CW.weSweep(state, evNow()); })); };
  G.winterBuy = function (id) { return evDo('winterBuy', { id: id }, evLocal(function () { return CW.weBuy(state, evNow(), id, Math.random, evSpill); })); };
  CW.weG = G;   // js/winter-ui.js
  G.coupon = friendCoupon || function (code) { return wallet ? walletDo('coupon', { code: code }, function () { snd.play('win'); }) : Promise.resolve(WFAIL); };
  // 운영실 진행 기록 (2026-12-10 보완): 사냥 밖 골드가 들어오는 자리마다 giftWatch — 화면(js/ui.js · goals-ui · story-ui)이 부를 때 찾는
  // G.* 와 CW.* 이름을 감쌈 (지문 파일 안은 그대로). 월드 보스 처치 보상은 js/wboss-ui.js giveClaim에서 직접 gift.
  if (PL) {
    var GIFT_G = { openChest: 'chest', claimMail: 'mail', claimDaily: 'daily', buy: 'shop', buyPack: 'pack', evAttend: 'event', passClaim: 'pass',
      passBuy: 'pass', winterBuy: 'winter', winterSweep: 'winter', coupon: 'coupon', expeditionChest: 'expedition' };
    var GIFT_CW = { goalClaim: 'goal', weekClaim: 'goal', goalOwedClaim: 'goal', achClaim: 'goal', goalOpenBox: 'goal', weekOpenBox: 'goal', storyClaim: 'story' };
    Object.keys(GIFT_G).forEach(function (k) { if (typeof G[k] === 'function') G[k] = giftWatch(GIFT_G[k], G[k]); });
    Object.keys(GIFT_CW).forEach(function (k) { if (typeof CW[k] === 'function') CW[k] = giftWatch(GIFT_CW[k], CW[k]); });
  }
  if (wallet) { var wStart = setInterval(function () { if (ready) { clearInterval(wStart); setTimeout(function () { walletResume().then(walletFlush); }, 6000); } }, 1000); }
  // 저장 되돌리기 (설정 › 문제 확인용, 형꺼 only): the save kept on the server takes this phone's place
  G.restoreSave = function (obj) {
    if (CW.FRIEND || !obj || typeof obj !== 'object') return false;
    if (!adopt(JSON.stringify(obj))) return false;
    save(); cloudPush(true); return true;
  };
  document.addEventListener('visibilitychange', function () { if (document.hidden) cloudPush(false); });

  // ---------- start ----------
  $('banner').textContent = '게임을 불러오고 있어요…'; $('banner').classList.add('on');
  applySettings();
  CW.loadArt(CW.ART_IDS.concat(regionArt(CW.stageInfo(state.stage).region))).then(function (a) {
    for (var k in a) art[k] = a[k];
    if (art.hero) { sc.setHero(art.hero); applyLook(true); }
    sc.setTierAura(state.tier);
    if (state.bossTry) { state.bossTry = false; state.stage = Math.max(0, state.stage - 1); state.farming = true; }
    syncRegion();
    $('banner').classList.remove('on');
    ready = true; CW.setGoldScale(CW.capGold(state)); ui.hud(); ui.slots(); ui.renderPanel(true);
    artGate();   // the skill pictures held back above go now
    startGfxProbe();   // 기기 알아보기: the test drawing, now that the pictures are in (2026-12-09)
    if (CW.mailStart) CW.mailStart();   // 우편함: read mail.json now and every few minutes (js/mail-ui.js)
    if (CW.noticeStart) CW.noticeStart();   // 공지: notice.json the same way (js/notice-ui.js)
    // the 돌아왔어요 popup waits for 모험 시작 on the update screen (js/update-screen.js)
    (CW.afterStart || function (f) { f(); })(giveOffline);
    cloudInit();
  });
  requestAnimationFrame(frame);
  // test hook: advance the game by hand (the page may be hidden, which pauses animation frames)
  function step(sec, dt) {
    dt = dt || 1 / 30;
    for (var n = Math.round(sec / dt); n > 0; n--) { coinBox = null; var g = sc.scaleDt(dt) * FAST; tick(g, dt * FAST); fx.update(g); sc.update(g, dt); updateCoins(dt); }
    applyLook(); ui.hud(); ui.slots(); ui.renderPanel(); sc.render();
  }
  root.GAME = { G: G, sc: sc, fx: fx, bfight: bfight, ui: ui, step: step, isReady: function () { return ready; }, get state() { return state; } };
})(this);

// 보스 스킬 화려하게 (2026-12-05, 형: 보스 스킬 쓰는 게 우리 스킬들처럼 화려하게, 보스 깨는 맛 나게 — 마법진 빼고, 스킬 이름도 빼고).
// js/boss-fight.js 가 부름: 준비 동작(보스가 기운을 모음) → 모양마다 날아오는 공격(떨어짐 · 빔 · 충격파 · 휩쓸기 · 부글거림) →
// 터짐(기운 그림 art/bfx-<기운>.webp, 로컬 ComfyUI로 그림, tools/comfyui/boss-fx.cjs) → 맞으면 묵직하게, 피하면 반짝 → 격파 연출.
// 효과 수는 게임의 품질(vfx.quality: 설정 × 버벅일 때 줄임)을 따르고, 그림은 한 번에 최대 CAP 장.
(function (root) {
  var CW = root.CW = root.CW || {};
  function createBossFx(sc, fx) {
    var T = sc.THREE || root.THREE, scene = sc.scene, vx = fx.vfx;
    // 바닥이 밝은 지역이면 빛을 더하는 알갱이도 진한 색으로 덮어 그림 (2026-12-09): 게임의 밝은 지역 판정(fx.setBright)은 하늘 색으로
    // 정해서, 하늘은 어둡고 바닥은 연보라인 은하·바닥이 파란 무지개 폭포에선 보스 기운이 빛으로 더해져 바닥에 하얗게 날아갔음
    var E = function (o) {
      if (!vx) return;
      if (!o.white && !toneDark()) { if (!o.sys || o.sys === 'add') o.sys = 'col'; else if (o.sys === 'gadd') o.sys = 'gnorm'; }
      vx.emit(o);
    };
    function V(x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); }
    function rr(a, b) { return a + Math.random() * (b - a); }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    function q() { return vx && vx.quality ? Math.max(0.35, vx.quality()) : 1; }
    function n(k) { return Math.max(1, Math.round(k * q())); }
    // 게임 시간으로 미루기 (느려짐 · 멈칫 · 시험의 GAME.step 과 같이 흐름)
    var later = [];
    function after(sec, fn) { later.push({ t: Math.max(0, sec), fn: fn }); }
    function tickLater(dt) { for (var i = later.length - 1; i >= 0; i--) { var L = later[i]; L.t -= dt; if (L.t <= 0) { later.splice(i, 1); try { L.fn(); } catch (e) { } } } }

    // ---------- 기운: 입자 모양과 색 (그림이 없을 때도 이것으로) ----------
    var MOTIF = {
      petal: { f: ['crescent', 'dot'], c: [0xffffff, 0xffc8dc] }, thorn: { f: ['shard', 'streak'], c: [0x3a5a1a, 0x8aba4a] }, sting: { f: ['streak', 'dot'], c: [0xffe070, 0x3a2a10] },
      leaf: { f: ['crescent', 'fluff'], c: [0x8ae06a, 0x3a8a3a] }, feather: { f: ['crescent', 'fluff'], c: [0xffffff, 0xd8e8ff] }, wind: { f: ['crescent', 'streak'], c: [0xffffff, 0xc8f0ff] },
      fire: { f: ['flame', 'flame', 'dot'], c: [0xffe080, 0xff7a1a, 0xc8301a] }, ice: { f: ['frost', 'shard'], c: [0xffffff, 0xbfefff] }, crystal: { f: ['shard', 'star'], c: [0xffffff, 0x9fe8ff] },
      poison: { f: ['circle', 'smoke', 'dot'], c: [0xb0ff6a, 0x7a3ab0] }, gold: { f: ['star', 'dot'], c: [0xfff0a0, 0xffc21a] }, sand: { f: ['smoke', 'dot'], c: [0xf0d8a0, 0xc8a060] },
      water: { f: ['circle', 'dot', 'streak'], c: [0xffffff, 0x7fd8ff] }, bubble: { f: ['circle', 'glow'], c: [0xffffff, 0xd8f4ff] }, ink: { f: ['smoke', 'circle'], c: [0x2a1a4a, 0x6a4aaa] },
      star: { f: ['star', 'glow'], c: [0xffffff, 0xd0b8ff] }, moon: { f: ['crescent', 'glow'], c: [0xffffff, 0xe0e0ff] }, sun: { f: ['flare', 'glow', 'star'], c: [0xffffff, 0xffe08a] },
      shadow: { f: ['smoke', 'crescent'], c: [0x2a1a3a, 0x8a5ac8] }, bolt: { f: ['streak', 'flare'], c: [0xffffff, 0xd8f0ff] }, gear: { f: ['ring', 'shard'], c: [0xe8d0a0, 0xa88a5a] },
      ghost: { f: ['smoke', 'glow'], c: [0xe0f0ff, 0x8aa0c8] }, rock: { f: ['shard', 'smoke'], c: [0x8a7a6a, 0x5a4a3a] }, light: { f: ['flare', 'star'], c: [0xffffff, 0xfff4c0] },
      cloud: { f: ['smoke', 'fluff'], c: [0xffffff, 0xe8f0ff] }, rainbow: { f: ['star', 'glow'], c: [0xff9a9a, 0xffe08a, 0x9affb0, 0x9ad8ff, 0xd09aff] }, paper: { f: ['shard', 'crescent'], c: [0xfff4e0, 0xd8c8a0] },
      chain: { f: ['ring', 'streak'], c: [0xd0d0e0, 0x7a7a90] }, time: { f: ['ring', 'star'], c: [0xfff0c0, 0xd8b870] }, blood: { f: ['dot', 'crescent'], c: [0xff4a5a, 0x8a0a1a] }
    };
    function M(sk) { return MOTIF[sk.motif] || MOTIF.star; }
    // 그림이 기운 색으로 그려진 기운 (tools/comfyui/boss-fx-prep.py COLORED) — 나머지 그림은 흰색이라 보스 색을 입힘
    var COLORED = { fire: 1, ice: 1, gold: 1, petal: 1, blood: 1, rainbow: 1, sun: 1, light: 1 };
    function tint(sk) { return COLORED[sk.motif] ? 0xffffff : sk.col; }

    // ---------- 지역에 맞춘 기운 색 (2026-12-09, 형: 보스 스킬 중에 색깔이 잘 안 보이는 것·임팩트 약한 것 → 색도 바꿔서 임팩트 있게) ----------
    // 191개를 그 보스가 나오는 지역 배경 위에서 찍어 보니(dev/boss-fx-sheet.js perRegion) 안 보이던 까닭은 셋:
    //  · 바탕과 같은 색 계열 (풀밭의 초록 가시·잎·독, 사막의 모래·금·태양, 은하 연보라 위의 보라, 얼음 동굴 위의 파랑)
    //  · 어두운 지역(마왕성·도서관·화산·밤하늘)에서 어두운 기운(먹물·그림자)을 어둡게 칠하고 검은 그림자 판까지 깖
    //  · 거의 흰색·회색 기운(구름·빛·바위·사슬)은 색조가 없어 빨강으로 칠해졌음 (흰 구름 양·신들의 왕 천벌이 분홍·빨강)
    // → 지역 바탕의 실제 색(art/bg-*.webp 놀이 칸 평균, 12/09 실측)을 보고: 색조가 겹치면 바탕에서 40° 비켜 돌리고, 밝은 바탕엔
    //   진하게·어두운 바탕엔 밝게, 색이 없는 기운은 그 기운의 색(ACCENT)으로. 어두운 바탕에선 검은 테 대신 빛 테.
    var BG_TONE = { 'bg-castle': 0x634b60, 'bg-desert': 0xf7aa4f, 'bg-flower': 0xb2c44f, 'bg-galaxy': 0x8589ce, 'bg-ice': 0x97c1e9, 'bg-lake': 0x4f828e,
      'bg-moon': 0x9da093, 'bg-mushroom': 0x809648, 'bg-sky1': 0x99c76a, 'bg-sky2': 0x7093bb, 'bg-sky3': 0x6c8293, 'bg-sky4': 0x343564, 'bg-sky5': 0x704333,
      'bg-sky6': 0x87492e, 'bg-sky7': 0x103854, 'bg-sky8': 0xddac82, 'bg-sky9': 0x856360, 'bg-sky10': 0x372e55, 'bg-temple': 0xefc291, 'bg-volcano': 0x633f48,
      'bg-tower-big': 0xdca17b, 'bg-tower-boss': 0xa27265, 'bg-tower-curse': 0x71476c, 'bg-tower-elite': 0xbd805c, 'bg-tower-normal': 0x744c5b, 'bg-winter-boss': 0x7084af };
    var ACCENT = { petal: 0xff4d94, thorn: 0x4aa02a, sting: 0xffa21a, leaf: 0x2ec85a, feather: 0x3aa0ff, wind: 0x1ec0ff, fire: 0xff5a1a, ice: 0x2ab0ff,
      crystal: 0x2ad0ff, poison: 0x9a3aff, gold: 0xffc21a, sand: 0xe8861a, water: 0x2a8cff, bubble: 0x3ab0ff, ink: 0x6a32ff, star: 0x9a5aff, moon: 0x5a6aff,
      sun: 0xffa81a, shadow: 0x8a2ad8, bolt: 0x2ac0ff, gear: 0xe89a20, ghost: 0x2ae0b8, rock: 0xd8601e, light: 0xffc81a, cloud: 0x3aa8ff, rainbow: 0xff5ad0,
      paper: 0x9a52ff, chain: 0x7a5aff, time: 0xffb81a, blood: 0xe0182e };
    var toneId = null, tone = 0x808080, PAL = {};
    function toneNow() {
      var R = fx.region ? fx.region() : null, id = R && R.bg;
      if (id !== toneId) { toneId = id; tone = BG_TONE[id] !== undefined ? BG_TONE[id] : R && R.ground !== undefined ? R.ground : 0x808080; }
      return tone;
    }
    function toneDark() { var c = new T.Color(toneNow()); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 < 0.4; }
    function hueGap(a, b) { var d = a - b; d -= Math.round(d); return d; }   // -0.5..0.5 (한 바퀴 = 1)
    function pal(sk) {
      var tn = toneNow(), key = sk.col + '|' + sk.motif + '|' + tn; if (PAL[key]) return PAL[key];
      var g = new T.Color(tn), gh = {}, gl = g.r * 0.3 + g.g * 0.59 + g.b * 0.11; g.getHSL(gh);
      var h = {}; new T.Color(sk.col).getHSL(h);
      if (h.s < 0.12 || h.l > 0.9) { var ah = {}; new T.Color(ACCENT[sk.motif] || 0x9a5aff).getHSL(ah); h.h = ah.h; h.s = ah.s; if (h.l > 0.9) h.l = 0.55; }
      var dark = gl < 0.4, mid = !dark && gl < 0.6, gap = hueGap(h.h, gh.h), clash = Math.abs(gap) < 32 / 360 && gh.s > 0.25;
      // 색조가 바탕과 32° 안쪽이면 밝기를 크게 벌림: 아주 밝은 바탕(사막·신전·얼음·풀밭)엔 아주 진하게, 그보다 어두운 바탕엔 아주 밝게
      // (바탕 색이 옅으면 — 회색 달 정원·바람 계곡 — 밝기 차이로 충분). 처음엔 색조를 40° 돌렸더니 모래 폭풍이 연두, 금빛이 레몬색이
      // 되어 어색했음 → 눈에 띄게 겹치던 27개는 boss-skills.js 표에서 색을 직접 고르고(12/09), 여기는 나머지를 위한 안전망
      // 중간 밝기 바탕(호수·바람 계곡·무지개 폭포·은하)은 밝게 칠하고 진한 테를 둘러야 갈라 보임 (중간 밝기끼리는 묻힘)
      // 어두운 바탕은 0.55~0.7: 더 밝히면 빛으로 더하는 알갱이가 겹쳐 하얗게 타서 기운 색(성운 해파리 보라 등)이 사라졌음
      var s = Math.max(h.s, clash ? 0.95 : 0.85), l = dark ? Math.min(Math.max(h.l, clash ? 0.66 : 0.55), 0.7) : clash ? (mid ? 0.72 : 0.3) : mid ? Math.min(Math.max(h.l, 0.52), 0.66) : Math.min(Math.max(h.l, 0.36), 0.5);
      var c = new T.Color().setHSL(h.h, s, l), d = new T.Color().setHSL(h.h, Math.min(1, s + 0.1), Math.max(0.06, Math.min(0.16, l * 0.3))), hot = new T.Color().setHSL(h.h, s, Math.min(dark ? 0.8 : 0.9, l + (dark ? 0.26 : 0.36)));
      return (PAL[key] = { col: c.getHex(), deep: d.getHex(), hot: hot.getHex(), dark: dark, h: h.h, l: l });
    }
    function C(sk) { return pal(sk).col; }
    // 알갱이 색: 기운 그림 색이 흐린 기운(바위·모래·구름·사슬…)도 그 지역에 맞춘 진한 색이 섞이게 (무지개는 제 색 그대로)
    function PC(sk) { var P = pal(sk), m = M(sk); return sk.motif === 'rainbow' ? m.c.concat([P.col]) : [P.hot, P.col, m.c[m.c.length - 1], P.col]; }

    // ---------- 기운 그림 (빛처럼 더해 그리는 판, 카메라를 봄) ----------
    var TEXS = {}, TEXB = {}, TEXG = {}, CAP = 24, spr = [];
    // 밝은 지역용: 그림의 옅은(반투명) 부분을 진하게 — 빛으로 더할 때는 옅어도 보였지만 진한 색으로 덮어 그리면 흐릿했음
    // gray: 제 색으로 그려진 그림(불·금·빛…)의 흰 판 — 그 기운을 다른 색으로 바꾼 보스(12/09: 금빛 → 보라 미믹 등)는 노란 그림에
    // 보라를 곱하면 흙빛이 되어서, 밝기만 남긴 흰 그림에 새 색을 입힘
    function solidTex(img, gray) {
      try {
        var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        var g = c.getContext('2d'); g.drawImage(img, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height), p = d.data;
        for (var i = 3; i < p.length; i += 4) {
          var a = p[i] / 255; p[i] = a < 0.03 ? 0 : Math.round(255 * Math.min(1, Math.pow(a, 0.55) * 1.15));
          if (gray) { var v = Math.min(255, Math.round((p[i - 3] * 0.3 + p[i - 2] * 0.59 + p[i - 1] * 0.11) * 1.35 + 30)); p[i - 3] = p[i - 2] = p[i - 1] = v; }
        }
        g.putImageData(d, 0, 0);
        var t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
      } catch (e) { return null; }
    }
    function tex(motif, solid, gray) {
      if (TEXS[motif] !== undefined) return gray && TEXG[motif] ? TEXG[motif] : solid ? TEXB[motif] || TEXS[motif] : TEXS[motif];
      TEXS[motif] = null;
      if (T.TextureLoader) new T.TextureLoader().load((CW.ART_BASE || 'art/') + 'bfx-' + motif + '.webp', function (t) {
        t.generateMipmaps = false; t.minFilter = T.LinearFilter; TEXS[motif] = t; TEXB[motif] = t.image ? solidTex(t.image) : null;
        if (COLORED[motif] && t.image) TEXG[motif] = solidTex(t.image, true);
        try { if (sc.renderer && sc.renderer.initTexture) { sc.renderer.initTexture(t); if (TEXB[motif]) sc.renderer.initTexture(TEXB[motif]); if (TEXG[motif]) sc.renderer.initTexture(TEXG[motif]); } } catch (e) { }
      }, undefined, function () { });
      return null;
    }
    // 제 색 그림의 본디 색조 (0..1) — 기운 색이 이보다 40° 넘게 다르면 흰 판에 새 색을 입힘
    var NATIVE_HUE = { fire: 0.07, ice: 0.54, gold: 0.12, petal: 0.94, blood: 0.98, sun: 0.12, light: 0.14 };
    function useGray(motif, P) { return NATIVE_HUE[motif] !== undefined && Math.abs(hueGap(P.h, NATIVE_HUE[motif])) > 40 / 360; }
    function warm(set) { if (set && set.skills) set.skills.forEach(function (s) { tex(s.motif); warmSheets(s); }); }
    function darken(h, k) { var c = new T.Color(h); return new T.Color(c.r * k, c.g * k, c.b * k); }
    // 옅은 바탕 (2026-12-07, 형: 보스 스킬 색이 잘 안 보여 — 눈 테마면 특히, 성운도 확인): 밝은 지역(눈·얼음·하늘·풀밭)이거나 겨울 테마(하얀
    // 눈송이가 화면 가득)면 하얀·옅은 기운이 바탕에 묻혔음 (얼음 동굴 · 은하 바탕 모음표 실측) → 그 보스 색을 진하게 바꿔 칠하고
    // 그림자 판을 더 진하고 크게 깔아 테두리처럼 갈라 보이게. 은하처럼 하늘은 어두워도 바닥이 연보라인 곳(성운)도 같아서 지역·테마와 상관없이 늘
    function vivid(h) {
      var c = new T.Color(h), hsl = {}; c.getHSL(hsl);
      if (hsl.l <= 0.55 && hsl.s >= 0.45) return c;
      // 거의 흰색(구름·깃털·빛)은 그 색이 기운 쪽 그대로 진하게: 채도를 올리고 밝기를 낮춤
      c.setHSL(hsl.h, Math.max(hsl.s, hsl.s < 0.15 ? 0.55 : 0.8), Math.min(hsl.l, 0.5)); return c;
    }
    function sprite(o) {
      // 어두운 지역도 빛을 더하면 겹친 곳이 하얗게 타서 기운 색이 사라졌음 (12/06 은하 배경 실측) → 지역과 상관없이 진한 색 + 그림자
      var P = o.sk ? pal(o.sk) : null, gray = !!(P && useGray(o.motif, P));
      var t = tex(o.motif, true, gray); if (!t) return null;
      if (spr.length >= CAP) kill(spr[0]);
      var rot = rr(0, 6.283), dt = o.depth !== false && !o.front, pl = true;
      // o.sk: 그 지역에 맞춘 기운 색(pal) — 그림이 제 색으로 그려진 기운(COLORED)은 밝은 색을 곱해 너무 어두워지지 않게
      // (진하게 칠해야 하는 바탕이면 — P.l < 0.45 — 진한 색 그대로, 흰 판이면 새 색 그대로)
      var col = o.col === undefined ? 0xffffff : o.col;
      if (P) col = o.col !== undefined && o.col !== o.sk.col ? o.col : COLORED[o.motif] && !gray && P.l >= 0.45 ? P.hot : P.col;
      else if (o.dark !== undefined || col !== 0xffffff) col = vivid(o.dark !== undefined ? o.dark : col);
      var m = new T.SpriteMaterial({ map: t, color: col, blending: T.NormalBlending, transparent: true, depthWrite: false, depthTest: dt, opacity: 0 });
      var s = new T.Sprite(m); s.position.copy(o.pos); s.renderOrder = o.order || 8; m.rotation = rot; scene.add(s);
      var it = { s: s, o: o, t: 0, sh: null, pl: pl, glow: false };
      if (!o.noShade || pl) {
        // 테 판: 밝은 바탕엔 같은 그림을 아주 어두운 색으로 조금 크게(그림자 테), 어두운 바탕엔 밝은 색으로 옅게 크게(빛 테)
        // — 어두운 지역에 검은 테를 깔면 기운이 바탕에 묻혔음 (12/09 마왕성 먹물·도서관 잉크). 빛 더하기는 겹친 곳이 하얗게 타서(12/06) 안 씀
        var glow = !!(P && P.dark && !o.noShade);
        var dm = new T.SpriteMaterial({ map: t, color: glow ? P.hot : P ? P.deep : darken(o.dark !== undefined ? o.dark : (o.col === undefined ? 0x404040 : o.col), 0.08),
          blending: T.NormalBlending, transparent: true, depthWrite: false, depthTest: dt, opacity: 0 });
        it.sh = new T.Sprite(dm); it.sh.position.copy(o.pos); it.sh.renderOrder = (o.order || 8) - 1; dm.rotation = rot; scene.add(it.sh); it.glow = glow;
      }
      spr.push(it); return it;
    }
    function kill(it) { var i = spr.indexOf(it); if (i >= 0) spr.splice(i, 1); scene.remove(it.s); it.s.material.dispose(); if (it.sh) { scene.remove(it.sh); it.sh.material.dispose(); } }
    function tickSprites(dt) {
      for (var i = spr.length - 1; i >= 0; i--) {
        var it = spr[i], o = it.o; it.t += dt;
        var k = it.t / o.life; if (k >= 1) { kill(it); continue; }
        var e = 1 - Math.pow(1 - Math.min(1, k * (o.fast || 2.2)), 3), sz = o.s0 + (o.s1 - o.s0) * e;
        it.s.scale.set(sz, sz, 1); it.s.material.rotation += (o.spin || 0) * dt;
        if (o.move) it.s.position.addScaledVector(o.move, dt);
        var a = (o.a === undefined ? 1 : o.a) * (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, o.fade || 1.4));
        it.s.material.opacity = a;
        if (it.sh) { var sk2 = it.glow ? 1.38 : it.pl ? 1.28 : 1.18; it.sh.position.copy(it.s.position); it.sh.scale.set(sz * sk2, sz * sk2, 1); it.sh.material.rotation = it.s.material.rotation; it.sh.material.opacity = a * (it.glow ? 0.45 : it.pl ? 0.95 : 0.75); }
      }
    }

    // ---------- 날아오는 것들 (예고가 다 차는 순간 땅에 닿게) ----------
    var flyers = [];
    function tickFlyers(dt) {
      for (var i = flyers.length - 1; i >= 0; i--) {
        var f = flyers[i]; f.t += dt; f.acc += dt;
        var k = Math.min(1, f.t / f.dur);
        if (f.kind === 'fall') {
          // 보스가 던짐: 보스 가슴에서 포물선으로 / 하늘에서: 위에서 비스듬히 내리꽂힘 (끝으로 갈수록 빨라짐)
          var kk = f.sky ? k * k : k, p = V(f.x0 + (f.x - f.x0) * kk, f.y0 * (1 - kk) + f.arc * 4 * kk * (1 - kk), f.z0 + (f.z - f.z0) * kk);
          if (f.it) f.it.s.position.copy(p);
          if (f.acc > 0.025) { f.acc = 0; if (!f.shaped) E({ pos: p, frame: 'glow', color: [0xffffff, f.col], size: [f.r * 2.2, 0.2], life: 0.42, alpha: 0.95 }); E({ pos: p.clone().add(V(rr(-0.3, 0.3), 0.2, rr(-0.3, 0.3))), vel: V(rr(-1, 1), 2.2, rr(-1, 1)), frame: pick(f.m.f), color: f.pc, size: [0.5, 0.08], life: 0.5, spin: rr(-4, 4) }); }
        } else if (f.kind === 'dash') {
          var dp = V(f.x0 + (f.x - f.x0) * k, 0.55, f.z0 + (f.z - f.z0) * k);
          if (f.it) f.it.s.position.copy(dp);
          if (f.acc > 0.02) { f.acc = 0; if (!f.shaped) E({ pos: dp, frame: 'glow', color: [0xffffff, f.col], size: [2.4, 0.3], life: 0.42, alpha: 0.95 }); E({ sys: 'gadd', pos: V(dp.x, 0.05, dp.z), frame: 'glow', color: f.col, size: [2, 0.6], life: 0.8, alpha: 0.85 });
            E({ pos: dp.clone(), vel: V(rr(-1.5, 1.5), rr(1, 3), rr(-1.5, 1.5)), frame: pick(f.m.f), color: f.pc, size: [0.5, 0.08], life: 0.5, spin: rr(-4, 4), grav: 4 }); }
        } else if (f.kind === 'bubble') {
          if (f.acc > 0.06) { f.acc = 0; var a = rr(0, 6.283), r = rr(0, f.r); E({ sys: 'gadd', pos: V(f.x + Math.cos(a) * r, 0.05, f.z + Math.sin(a) * r * 0.85), frame: 'glow', color: f.col, size: [0.1, 0.5 + 0.5 * k], life: 0.3, alpha: 0.7 });
            E({ pos: V(f.x + Math.cos(a) * r, 0.05, f.z + Math.sin(a) * r * 0.85), vel: V(0, rr(1, 2.5) * (0.5 + k), 0), frame: pick(f.m.f), color: f.pc, size: [0.2, 0.05], life: 0.4, spin: rr(-3, 3) }); }
        } else if (f.kind === 'gather') {
          if (f.acc > 0.018) { f.acc = 0; var g = rr(0, 6.283), gr = rr(1.8, 3.0), from = V(f.x + Math.cos(g) * gr, rr(0.3, 2.2), f.z + Math.sin(g) * gr * 0.8), to = V(f.x, f.h, f.z);
            E({ pos: from, vel: to.clone().sub(from).multiplyScalar(1 / 0.32), frame: pick(f.m.f), color: f.pc, size: [0.42, 0.08], life: 0.32, spin: rr(-5, 5), stretch: 0.05 });
            E({ pos: from.clone(), vel: to.clone().sub(from).multiplyScalar(1 / 0.3), frame: 'streak', color: [0xffffff, f.col], size: [0.5, 0.1], ar: 0.25, life: 0.3, stretch: 0.08 }); }
        }
        if (k >= 1) { if (f.it) kill(f.it); flyers.splice(i, 1); }
      }
    }

    // ---------- 준비 동작: 보스가 기운을 모음 (마법진 없음, 이름 없음) ----------
    // hold: 기운 덩어리가 보스 위에 머무는 시간 — 공격이 출발할 때까지 이어서 (12/06, 형: 보스가 스킬 쓰는 게 보이지도 않음 —
    // 0.6초 모으고 0.4초 비었다가 날아가서 무엇이 어디서 오는지 이어지지 않았음)
    function windup(mob, sk, dur, hold) {
      if (!mob || !mob.group) return;
      var d = mob.group.userData, top = sc.mobTop ? sc.mobTop(mob) : V(mob.x, 2, mob.z), cy = top.y * 0.55, m = M(sk);
      hold = Math.max(dur, hold || 0);
      // 몸을 웅크렸다 펴는 준비 자세는 장면(js/scene.js bossWindup)이 함 — 여기는 기운만
      mob.flash = Math.max(mob.flash || 0, bskOn() ? 0.12 : 0.35);   // (새 그림일 땐 살짝만 — 보스 몸 전체가 하얗게 떴음)
      flyers.push({ kind: 'gather', x: mob.x, z: mob.z, h: cy, dur: hold, t: 0, acc: 0, m: m, col: C(sk), pc: PC(sk) });
      var orb = V(mob.x, top.y * 0.75, mob.z + 0.6);   // 보스 머리 앞: 여기서 공격이 출발함 (orbOf)
      // (12/10 꼼꼼히 보니: 기 모으기 그림이 보스 몸을 다 덮어 보스가 둥근 판으로 보였음 → 냥법사 쪽으로 몸 앞에 내어 놓음)
      var Hw = sc.heroState ? sc.heroState() : null;
      if (Hw && bskOn()) { var wx = Hw.x - mob.x, wz = Hw.z - mob.z, wl = Math.sqrt(wx * wx + wz * wz) || 1, off = Math.min(2.1, wl * 0.45); orb.x += wx / wl * off; orb.z += wz / wl * off; orb.y = Math.max(0.7, top.y * 0.42); }   // (가슴을 덮어 보스가 불타는 것처럼 보였음 → 더 앞·아래로)
      orbs.push({ mob: mob, p: orb, t: hold + 0.1 });
      // (12/10, 형: 입체로 나오는 것 → 디테일하게 — 유리 구슬은 매끈한 공 하나로만 보였음: 기운 그림을 원래 크기로, 구슬 없이)
      if (!chargeE(mob, sk, hold, orb.clone())) sprite({ motif: sk.motif, pos: orb.clone(), s0: 0.6, s1: 3.4, life: hold + 0.15, spin: 3, sk: sk, a: 1, fast: 1.1, fade: 0.25, front: true, order: 8 });
      charge3(mob, sk, hold, orb.clone());
      // (12/10: 0.3초마다 조여들던 둥근 고리 → 사방에서 빨려 드는 빛줄기 — 고리와 가운데 빛이 겹쳐 유리 거품 공처럼 보였음)
      for (var pk = 0; pk < hold - 0.05; pk += 0.3) after(pk, function () { if (!mob.alive) return; var a0 = rr(0, 6.283);
        for (var q = 0; q < 6; q++) { var a = a0 + q / 6 * 6.283, d = rr(1.4, 2), from = orb.clone().add(V(Math.cos(a) * d, Math.sin(a) * d * 0.8, 0));
          E({ pos: from, vel: orb.clone().sub(from).multiplyScalar(1 / 0.28), frame: 'streak', color: [0xffffff, C(sk)], size: [0.9, 0.2], ar: 0.22, life: 0.28, stretch: 0.1, alpha: 0.95 }); } });
      E({ sys: 'gadd', pos: V(mob.x, 0.04, mob.z), frame: 'glow', color: C(sk), size: bskOn() ? [1.2, 2.2] : [2, 4.2], life: hold + 0.3, fadeIn: 0.15, fadeOut: 0.3, alpha: bskOn() ? 0.35 : 0.75 });
      if (!sheetOn()) {   // (12/10: 보스 가슴에서 줄어드는 하얀 빛 덩어리는 둥근 공으로 보였음 — 시트 기 모으기가 대신함)
      E({ pos: V(mob.x, cy, mob.z), frame: 'glow', color: [C(sk), 0xffffff], size: [0.4, 2.6], ease: 1, life: dur, fadeOut: 0.15, alpha: 1 });
      E({ pos: V(mob.x, cy, mob.z), frame: 'glow', color: [0xffffff, C(sk)], size: [0.2, 1.3], ease: 1, life: dur, fadeOut: 0.1, alpha: 1 }); }
      if (sc.light) sc.light(V(mob.x, cy, mob.z), C(sk), 1.6, hold + 0.3);
      after(hold, function () { if (!mob.alive) return; mob.flash = Math.max(mob.flash || 0, bskOn() ? 0.2 : 0.5);
        // (12/10, 형: 진짜 보스가 스킬을 쓰고 나한테 공격하는 느낌) 내뿜는 순간 냥법사 쪽으로 기운이 뻗고, 하늘에서 떨어지는 공격은
        // 보스가 먼저 하늘로 쏘아 올림 (그 뒤 냥법사 둘레로 떨어짐)
        var Hs = sc.heroState ? sc.heroState() : null;
        if (Hs && bskOn()) {
          var tx = Hs.x - orb.x, tz = Hs.z - orb.z, tl = Math.sqrt(tx * tx + tz * tz) || 1;
          for (var si = 0; si < 5; si++) { var sp = V(tx / tl * rr(7, 11), rr(-0.6, 0.8), tz / tl * rr(7, 11)).add(V(rr(-1.5, 1.5), 0, rr(-1, 1)));
            E({ pos: orb.clone(), vel: sp, frame: 'streak', color: [0xffffff, C(sk)], size: [1.3, 0.3], ar: 0.2, life: 0.22, stretch: 0.09, alpha: 0.95 }); }
          if (/meteor|rain|spiral/.test(sk.pat)) { var up = sk.pat === 'meteor' ? 1 : 3;
            for (var ui = 0; ui < up; ui++) (function (ui) { after(ui * 0.07, function () { flyE(sk, sk.pat === 'meteor' ? 1.6 : 1.1, orb.clone(), V(orb.x + rr(-1.2, 1.2) + tx / tl * 1.5, 9, orb.z - 1.5 + tz / tl * 1.5), 0.32, 0, false); }); })(ui); }
        }
        E({ pos: orb.clone(), frame: 'flare', color: [0xffffff, C(sk)], size: bskOn() ? [1.6, 0.3] : [4.4, 0.5], ease: 1, life: bskOn() ? 0.16 : 0.3, spin: 2 });
        if (!sheetOn()) E({ pos: orb.clone(), frame: 'shock', color: [0xffffff, C(sk)], size: [0.5, 4], ease: 1, life: 0.4, alpha: 0.95 }); if (sc.shake) sc.shake(0.12); });   // (12/10: 공중의 둥근 충격파는 투명한 공처럼 보였음)   // 펴면서 내뿜음
    }

    var orbs = [];
    function orbOf(mob) { for (var i = orbs.length - 1; i >= 0; i--) if (orbs[i].mob === mob) return orbs[i].p; return null; }
    function tickOrbs(dt) { for (var i = orbs.length - 1; i >= 0; i--) { orbs[i].t -= dt; if (orbs[i].t < -1.5) orbs.splice(i, 1); } }

    // ---------- 입체 본체 (2026-12-09, 형: 보스들이 스킬 쓰는 디자인도 멋있었으면 — 간단하게 하지 말고) ----------
    // 예전 보스 스킬은 기운 그림 한 장(빌보드)과 알갱이뿐이라 「번쩍이는 얼룩」으로 보였음 → 우리 스킬이 쓰는 입체 부품(js/fx3d.js:
    // 불덩이·불붙은 바위·얼음창·빛 문장·유리 구슬·빛줄기·불기둥·불벽·땅 표시·운석 터짐·얼음 가시·수정 조각)을 기운 갈래와 모양마다 엮음.
    //  기운 갈래: 불(불·태양·피) · 바위(바위·모래·금·톱니·시계·사슬·종이) · 얼음(얼음·수정) · 물(물·거품·독·먹물·유령·구름) ·
    //             빛(별·달·빛·무지개·그림자) · 번개 · 바람(바람·깃털) · 가시(가시·잎·꽃잎·침)
    //  기 모으기: 보스 머리 앞에 유리 구슬이 차오르며 그 안에서 기운 문장(불꽃·번개·별·눈꽃·소용돌이)이 돌고, 다 차면 터지듯 내뿜음
    //  큰 낙하·쏟아짐·소용돌이: 하늘에서 그 갈래의 본체(불덩이·불붙은 바위·얼음창·물 구슬·빛 문장·가시 창)가 떨어지고 땅에 그림자가 짙어짐
    //    → 갈래별로 터짐(운석 터짐·얼음/가시 솟음·물 폭발·빛 폭발과 수정 조각)
    //  돌진·광선·십자·다섯 줄기: 에너지 갈래는 예고 동안 가는 조준 빛줄기 → 굵은 빛줄기, 바위·가시 갈래는 본체가 내달리고 길 따라 가시
    //  고리·겹고리: 땅에서 솟아 밖으로 퍼지는 불벽(그 기운 색) · 숨결: 부채꼴로 뻗는 빛줄기 셋과 날아가는 본체
    //  발밑 쾅·쫓아옴·줄줄이: 땅에서 솟는 기둥(불·빛·물·바람) 또는 가시(얼음·바위·가시) · 연타: 엇갈린 베기 빛 · 장판: 고였다가 솟구치는 샘
    // 아주 버벅일 때(품질 0.15 아래)는 입체를 빼고 예전 그림만, 쏟아짐의 입체 개수는 품질만큼
    // (12/10, 형: 「입체로 나오는 보스 스킬들 전부 디테일하게」 — 191개를 찍어 보니 매끈한 공·반구가 거의 모든 스킬에 있었음:
    //  기 모으기 유리 구슬(191개 전부), 날아오는 물·빛·번개·바람 공과 불덩이, 땅에 닿을 때 물 공·반구 돔·하얀 섬광 공, 기둥 밑동 돔,
    //  빛줄기 양 끝 구슬. 이것들은 모두 뺌 → 날아오는 것은 바위·얼음창·가시(모양이 있는 입체)만 입체, 나머지 갈래는 ComfyUI 기운 그림이
    //  돌며 날아옴. 땅에서는 가시·얼음·바위 조각·불기둥·불벽·빛줄기·수정 조각·충격 고리·갈라짐만 남김)
    function solid(sk) { var f = fam(sk); return f === 'rock' || f === 'ice' || f === 'thorn'; }
    var P3 = fx.p3 ? fx.p3() : null, live3 = [];
    var FAM = { fire: 'fire', sun: 'fire', blood: 'fire', rock: 'rock', sand: 'rock', gold: 'rock', gear: 'rock', time: 'rock', chain: 'rock', paper: 'rock',
      ice: 'ice', crystal: 'ice', water: 'wet', bubble: 'wet', poison: 'wet', ink: 'wet', ghost: 'wet', cloud: 'wet',
      star: 'star', moon: 'star', light: 'star', rainbow: 'star', shadow: 'star', bolt: 'bolt', wind: 'wind', feather: 'wind', thorn: 'thorn', leaf: 'thorn', petal: 'thorn', sting: 'thorn' };
    var EMB = { fire: 0, bolt: 1, star: 2, ice: 3, wind: 4, wet: 4, rock: 2, thorn: 3 };   // 문장 모양: 0 불꽃 1 번개 2 별 3 눈꽃 4 소용돌이
    function fam(sk) { return FAM[sk.motif] || 'star'; }
    // (품질이 「낮음」이어도 보스 스킬은 입체로 — 보스전은 한 마리라 부품이 많지 않음. 아주 버벅일 때(0.15 아래)만 뺌)
    function qRaw() { return vx && vx.quality ? vx.quality() : 1; }
    function q3() { return !!P3 && qRaw() > 0.15 && !bskOn(); }   // (12/10: 새 그림이 있으면 입체 부품은 쓰지 않음)
    function darkHex(h, k) { return new T.Color(h).multiplyScalar(k).getHex(); }
    function run3(dur, upd, end, kind) { var a = { t: 0, dur: dur, upd: upd, end: end, kind: kind }; live3.push(a); return a; }
    // 무거운 부품(빛줄기 = 관 세 겹, 불기둥 = 관 두 겹, 하나에 삼각형 1~2만 개)은 한꺼번에 몇 개까지만 — 다섯 줄기·줄줄이 기둥이 한 번에
    // 9만 개를 넘겼음(12/09 측정). 넘치면 가벼운 것(바닥 빛줄·가시)으로
    var CAP3 = { beam: 3, col: 4 };
    function busy3(kind) { var n = 0; for (var i = 0; i < live3.length; i++) if (live3[i].kind === kind) n++; return n >= CAP3[kind]; }
    function tick3(dt) {
      for (var i = live3.length - 1; i >= 0; i--) {
        var a = live3[i]; a.t += dt; var k = Math.min(1, a.t / a.dur);
        try { if (a.upd) a.upd(k, dt, a.t); } catch (e) { }
        if (k >= 1 && live3[i] === a) { live3.splice(i, 1); try { if (a.end) a.end(); } catch (e) { } }
      }
    }
    function kill3(keep) { var l = live3.slice(); live3.length = 0; l.forEach(function (a) { if (keep && a.kind === 'keep') { live3.push(a); return; } try { if (a.end) a.end(); } catch (e) { } }); }   // keep: 격파 연출은 싸움이 끝나도 끝까지
    // 날아가는 본체: set(pos, vel, dt) · kill()
    // 날아오는 입체 본체는 모양이 있는 것만 (바위·얼음창·가시 창 — solid(sk)): 불덩이·물 공·빛 문장은 매끈한 공으로 보여 뺌 (12/10)
    function body3(sk, size) {
      var P = pal(sk), f = fam(sk);
      if (f === 'rock') return P3.rock({ size: size * 0.9, col: P.hot, hot: P.col, base: darkHex(P.col, 0.35), plain: size < 0.4 });
      if (f === 'ice') { var sp = P3.iceSpear({ size: size * 3.2, col: P.hot, deep: P.col, line: P.deep }); return { set: function (p, v, dt) { sp.set(p, v, dt); }, kill: sp.kill }; }
      var cr = P3.crystal({ pos: V(0, -50, 0), len: size * 2.6, thin: 0.22, col: P.col, line: P.deep, spin: 3 });   // 가시 (둘레 빛 공은 뺌)
      return { set: function (p, v) { cr.set(p, v, size * 2.6); }, kill: function () { cr.kill(); } };
    }
    // 본체를 from → to 로 dur 초에 (arc: 위로 휘는 높이, accel: 하늘에서 떨어질 땐 끝으로 갈수록 빨라짐)
    function fly3(sk, size, from, to, dur, arc, accel) {
      if (!q3()) return null;
      var b = body3(sk, size), p = V(), prev = from.clone(), vel = V(0, -1, 0);
      return run3(dur, function (k, dt) {
        var kk = accel ? k * k : k;
        p.set(from.x + (to.x - from.x) * kk, from.y + (to.y - from.y) * kk + arc * 4 * kk * (1 - kk), from.z + (to.z - from.z) * kk);
        if (dt > 0 && p.distanceToSquared(prev) > 1e-8) vel.copy(p).sub(prev).multiplyScalar(1 / dt);
        prev.copy(p); b.set(p, vel, dt);
      }, function () { b.kill(); });
    }
    // 떨어질 자리: 땅이 어두워지며 그 기운 빛이 차오름
    function mark3(x, z, R, dur, sk) {
      if (!q3()) return;
      var mk = P3.mark({ col: pal(sk).col }), at = V(x, 0, z);
      run3(dur, function (k) { mk.set(at, k, R); }, function () { mk.kill(); });
    }
    // 사방으로 튀는 수정 조각 (그 기운 색)
    function shards3(at, sk, n) {
      var P = pal(sk);
      for (var i = 0; i < n; i++) {
        var a = Math.random() * 6.283, sp = rr(2.5, 5);
        P3.crystal({ pos: V(at.x, at.y > 0.1 ? at.y : 0.4, at.z), vel: V(Math.cos(a) * sp, rr(3, 6), Math.sin(a) * sp * 0.8), grav: 14, drag: 1.2, life: rr(0.6, 0.9), len: rr(0.14, 0.26), thin: 0.3, col: i % 2 ? P.hot : P.col, line: P.deep, spin: 8 });
      }
    }
    // 땅에 닿는 순간 (갈래마다)
    function land3(x, z, R, sk, big) {
      if (!q3()) return;
      var P = pal(sk), f = fam(sk), G = V(x, 0, z);
      // (12/10: 불덩이 반구·하얀 섬광 공 없이 — 흙 왕관·갈라짐·충격 고리·튀는 바위·먼지만)
      if (f === 'fire') P3.impact(G, { size: R * (big ? 1.25 : 0.85), col: P.col, hot: P.hot, ringCol: P.col, dirt: darkHex(P.col, 0.3), lite: !big, chips: big ? 9 : 4, dome: false, flash: false });
      else if (f === 'rock') P3.impact(G, { size: R * (big ? 1.2 : 0.8), col: P.col, hot: P.hot, ringCol: P.col, dirt: 0x5a4a3a, lite: !big, chips: big ? 12 : 5, dome: false, flash: false });
      else if (f === 'ice' || f === 'thorn') {
        P3.iceSpikes(G, { size: R * (big ? 1.0 : 0.72), n: big ? 9 : 6, col: f === 'ice' ? P.hot : P.col });
        P3.blast(G, { size: R * 0.7, col: P.col, low: P.deep, crater: false, chips: 0, flash: false, dome: false, ring: 2.2, life: 0.6 });
        shards3(G, sk, big ? 8 : 4);
      } else {
        // (12/10: 물 공·빛 반구·섬광 공 없이 — 땅 고리·패인 자국·수정 조각, 큰 낙하는 그 기운 색 기둥이 짧게 솟음, 물 갈래 둥근 물보라 공도 뺌)
        P3.blast(G, { size: R * (big ? 1.0 : 0.72), col: P.col, low: P.deep, ringCol: P.hot, crater: f !== 'wet', chips: f === 'wet' ? 0 : 3, flash: false, dome: false, life: 0.8 });
        shards3(G, sk, big ? 14 : 8);
        if (big && !sheetOn() && !busy3('col')) { var c = P3.column({ col: P.col, hot: P.hot, lo: P.deep, speed: 2.2 }), h = 2.2 + R * 0.5, cr = Math.max(0.35, R * 0.4);
          run3(0.6, function (k) { var e = 1 - Math.pow(1 - Math.min(1, k / 0.15), 3); c.set(G, h * e, cr * (0.6 + 0.4 * e), Math.max(0, (k - 0.35) / 0.65)); }, function () { c.kill(); }, 'col'); }
      }
    }
    // 땅에서 솟는 기둥: 불·빛·물·바람·번개 갈래는 그 기운 색의 불꽃 기둥, 얼음·바위·가시는 가시
    function pillar3(x, z, h, r, sk, dur) {
      if (!q3()) return;
      var P = pal(sk), f = fam(sk), G = V(x, 0, z);
      if (f === 'ice' || f === 'rock' || f === 'thorn' || busy3('col')) {
        P3.iceSpike(G, { h: h * 0.8, col: f === 'ice' ? P.hot : P.col, life: dur });
        for (var i = 0; i < 3; i++) { var a = i / 3 * 6.283 + rr(0, 1); P3.iceSpike(V(x + Math.cos(a) * r * 0.8, 0, z + Math.sin(a) * r * 0.6), { h: h * rr(0.35, 0.5), lean: (Math.cos(a) > 0 ? -1 : 1) * rr(0.25, 0.5), col: P.col, life: dur * 0.9 }); }
      } else if (!pillarE(x, z, h, r, sk, dur)) {
        var c = P3.column({ col: P.col, hot: P.hot, lo: P.deep, speed: 1.8 });
        run3(dur, function (k) { var up = Math.min(1, k / 0.18), e = 1 - Math.pow(1 - up, 3); c.set(G, h * e, r * (0.6 + 0.4 * e), Math.max(0, (k - 0.45) / 0.55)); }, function () { c.kill(); }, 'col');
      }
      P3.blast(G, { size: r * 1.6, col: P.col, low: P.deep, crater: false, chips: f === 'rock' ? 5 : 0, life: 0.5, ring: 2, dome: false, flash: false });   // (밑동 반구 뺌, 12/10)
    }
    // 고리: 땅에서 솟아 밖으로 퍼지는 불벽 (그 기운 색)
    function wall3(sh, sk) {
      if (!q3()) return;
      var P = pal(sk), f = fam(sk), c = V(sh.x, 0, sh.z), w = P3.ringWall({ col: f === 'ice' ? P.hot : P.col, lo: P.deep, heat: f === 'fire' ? 0.3 : 0 });
      var r0 = Math.max(0.4, sh.r0 * 0.7), r1 = Math.min(sh.r1 * 1.05, 9);
      run3(0.85, function (k) { var e = 1 - Math.pow(1 - Math.min(1, k / 0.55), 3); w.set(c, r0 + (r1 - r0) * e, 0.7 + 0.8 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5), Math.max(0, (k - 0.45) / 0.55)); }, function () { w.kill(); });
    }
    // 빛줄기: 금방 열렸다가 가늘어지며 사라짐 (양 끝 빛 구슬은 뺌 — 매끈한 공으로 보였음, 12/10)
    function beam3(a, b, sk, width, life) {
      if (!q3() || busy3('beam')) return;
      var P = pal(sk), bm = P3.beam({ col: P.hot, deep: P.col, r: width });
      run3(life, function (k) { var o = k < 0.12 ? k / 0.12 : Math.max(0, 1 - Math.pow((k - 0.12) / 0.88, 2)); bm.set(a, b, o); }, function () { bm.kill(); }, 'beam');
    }
    // 조준 빛줄기: 예고 동안 가늘게 떨며 점점 굵어짐 (어디로 쏠지 보임)
    function aim3(a, b, sk, dur) {
      if (!q3() && !bskOn()) return;
      var P = pal(sk), dx = b.x - a.x, dz = b.z - a.z, L = Math.sqrt(dx * dx + dz * dz) || 1, ang = -Math.atan2(dz, dx), mid = V((a.x + b.x) / 2, 0.06, (a.z + b.z) / 2);
      E({ sys: 'gadd', pos: mid, frame: 'streak', color: [P.hot, 0xffffff], size: [L, L], ar: 0.025, rot: ang, life: dur, fadeIn: 0.25, fadeOut: 0.9, alpha: 0.95, flicker: 0.35, white: true });
      E({ sys: P.dark ? 'gadd' : 'gnorm', pos: mid.clone(), frame: 'streak', color: P.dark ? P.col : P.deep, size: [L, L], ar: 0.05, rot: ang, life: dur, fadeIn: 0.25, fadeOut: 0.9, alpha: 0.8 });
    }
    function physical(sk) { var f = fam(sk); return f === 'rock' || f === 'thorn'; }
    // 기 모으기: 다 차서 내뿜는 순간 그 기운 색 수정 조각이 사방으로 튐 (유리 구슬·하얀 빛 공은 뺌 — 191개 모두 매끈한 공이 보였음, 12/10)
    function charge3(mob, sk, hold, at) {
      if (!q3()) return;
      after(hold + 0.05, function () { if (mob.alive) shards3(at, sk, 8); });
    }
    // ---------- 보스 스킬 새 그림 (2026-12-10, 형: 「입체 덩어리·둥근 가시 덩어리 말고 — 우리 스킬을 참고해서, 부품 말고 새로 만들어,
    // 임팩트 있고 멋있게」) ----------
    // 로컬 ComfyUI로 새로 그린 보스 전용 그림 art/bsk-<갈래>-<종류>.webp (tools/comfyui/boss-skill-art.cjs → boss-skill-art-prep.py):
    //  갈래 8개(불·물·빛·번개·바람·바위·얼음·가시) × fly(오른쪽으로 날아가는 머리와 꼬리) · hit(땅에서 위로 터져 오름) ·
    //  pillar(땅에서 높이 솟음) · charge(가운데로 빨려 듦).
    // 그림은 보스 전용 층(BSK) 하나에 한 번에 그림(그림마다 InstancedMesh 하나): 기운이 흐르듯 일렁이고(터짐·기둥은 위로, 날아옴은
    // 꼬리 쪽으로, 기 모으기는 돌며), 끝날 때는 불씨처럼 가장자리부터 타 들어가며 사라짐(빛나는 테), 처음엔 하얗게 번쩍임.
    // 그림 둘레에 그 보스의 진한 색 테두리를 그려 밝은 지역·눈 테마에서도 모양이 또렷함. 보스 색이 그 갈래의 그림 색과 다르면 그 보스
    // 색으로 다시 칠함(밝기 그대로). 우리 스킬의 그림·입체 부품(그림 시트·바위·얼음창·가시·불벽·빛줄기·불기둥)은 쓰지 않음
    // — 그림이 아직 안 받아졌거나 아주 버벅일 때만 예전 그림.
    // GPT 4×4 시트 (형이 GPT로 그려 옴, docs/보스스킬-GPT-그림-문구.md · tools/comfyui/boss-skill-sheet-prep.py): 칸마다 한 장면 — 1~4 생겨남,
    // 5~12 한창(반복), 13~16 사라짐. 받은 것만 ART_SHEET에 적음. 아직 없는 갈래·종류는 받은 터짐 시트를 그 보스 색으로 칠해서:
    //  날아옴 = 터짐 시트를 눕혀 불꽃이 꼬리처럼 뒤로 흐르게, 기둥 = 터짐 시트를 세로로 늘려서, 기 모으기 = 작게 이글거리게.
    //  기운 갈래는 불 터짐, 바위·얼음·가시는 얼음 터짐, 번개는 번개 터짐(있으면).
    var ART_SHEET = { 'fire-hit': 1, 'ice-hit': 1, 'bolt-hit': 1, 'thorn-hit': 1, 'wind-hit': 1, 'water-hit': 1, 'rock-hit': 1, 'light-fly': 1, 'fire-pillar': 1, 'light-pillar': 1, 'light-hit': 1, 'any-charge': 1,
      'fire-fly': 1, 'water-fly': 1, 'bolt-fly': 1, 'wind-fly': 1, 'rock-fly': 1, 'ice-fly': 1, 'thorn-fly': 1,
      'water-pillar': 1, 'bolt-pillar': 1, 'wind-pillar': 1, 'rock-pillar': 1, 'ice-pillar': 1, 'thorn-pillar': 1 };   // any-: 그 갈래 것이 없을 때 모두에 (보스 색으로)
    var SHEET_HUE = { 'light-fly': 0.82, 'fire-pillar': 0.04, 'light-pillar': 0.13 };   // 시트 그림의 실제 색 (보스 색과 얼마나 다른지 잴 때)
    var ART_FAM = { fire: 'fire', rock: 'rock', ice: 'ice', wet: 'water', star: 'light', bolt: 'bolt', wind: 'wind', thorn: 'thorn' };
    var ART_HUE = { fire: 0.05, rock: 0.08, ice: 0.55, water: 0.58, light: 0.13, bolt: 0.55, wind: 0.48, thorn: 0.3, any: 0.97 };
    var ART_ANCHOR = { fly: [0, -0.42], hit: [0, -0.42], pillar: [0, -0.42], charge: [0, 0] };   // 칸 안의 기준점(그림의 밑동 = 날아올 땐 머리)
    function artFam(sk) { return ART_FAM[fam(sk)] || 'light'; }
    function artFor(f, kind) {
      if (ART_SHEET[f + '-' + kind]) return f + '-' + kind;
      if (ART_SHEET['any-' + kind]) return 'any-' + kind;
      // (12/10, 형: 스킬 모양도 진짜 자연스럽게 — 터짐 그림을 눕히거나 늘려 쓰니 어색했음) 날아옴·기둥은 받은 그 종류 시트를 보스 색으로
      if (kind === 'fly' && ART_SHEET['light-fly']) return 'light-fly';
      if (kind === 'pillar' && ART_SHEET['light-pillar']) return f === 'fire' && ART_SHEET['fire-pillar'] ? 'fire-pillar' : 'light-pillar';
      if (ART_SHEET[f + '-hit']) return f + '-hit';
      return /^(rock|ice|thorn)$/.test(f) ? 'ice-hit' : 'fire-hit';
    }
    var BSK_VS = [
      'attribute vec4 iP; attribute vec4 iS; attribute vec4 iC; attribute vec3 iT; attribute vec3 iL; attribute float iF;',
      'uniform vec2 uAnchor;',
      'varying vec2 vUv; varying float vK, vAl, vSeed, vTA, vFl, vF; varying vec3 vT, vL;',
      'void main(){',
      '  vUv = uv; vK = iC.x; vAl = iC.y; vSeed = iC.z; vTA = iC.w; vT = iT; vL = iL; vFl = iS.w; vF = iF;',
      '  vec4 mv = modelViewMatrix * vec4(iP.xyz, 1.0);',
      '  vec2 q = (position.xy - uAnchor) * vec2(iS.y, iS.z) * iP.w;',
      '  float c = cos(iS.x), s = sin(iS.x); mv.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c);',
      '  gl_Position = projectionMatrix * mv; }'].join('\n');
    var BSK_FS = [
      'uniform sampler2D uMap; uniform float uTime, uAdd, uFly, uSwirl, uLive;',
      'varying vec2 vUv; varying float vK, vAl, vSeed, vTA, vFl, vF; varying vec3 vT, vL;',
      'float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + 1.0), f.x), f.y); }',
      // 한 칸 안에서 읽기 (두 장면 사이는 녹아 넘어감)
      // (칸 밖은 비어 있음 — 예전엔 가장자리 픽셀이 늘어나 그림 위·아래가 일자로 잘려 보였음)
      'vec4 cell(vec2 l, float f){ if (l.x < 0.012 || l.x > 0.988 || l.y < 0.012 || l.y > 0.988) return vec4(0.0); vec2 o = vec2(mod(f, 4.0), 3.0 - floor(f / 4.0)); return texture2D(uMap, (o + l) / 4.0); }',
      'vec4 at(vec2 l){ float f0 = floor(vF + 0.001), f1 = min(15.0, f0 + 1.0), k = vF - f0; vec4 a = cell(l, f0), b = cell(l, f1); return mix(a, b, k); }',
      'void main(){',
      '  float t = uTime + vSeed * 13.0; vec2 l = vUv;',
      // (12/10, 형: 그림을 그대로 갖다 쓴 것 같다 — 자연스럽게) 그림이 장면에 녹아들게:
      //  열기·물결에 일렁이고(위로 갈수록 세게), 가장자리는 일렁이는 무늬를 따라 타 들어가듯 들쭉날쭉 사라지고, 칸 둘레는 부드럽게 0으로,
      //  진한 테두리 대신 그 보스 색의 부드러운 빛 번짐, 가장 밝은 속은 빛을 더함(바탕을 밝힘)
      '  vec2 wv = vec2(nn(l * vec2(5.0, 3.0) + vec2(0.0, -t * 2.2)), nn(l * vec2(5.0, 3.0) + vec2(4.1, -t * 2.2))) - 0.5;',
      // (날아옴: 꼬리 쪽(왼쪽)이 크게 펄럭이고 머리는 단단히, 무늬도 꼬리 쪽으로 흐름)
      '  float sway = mix(0.022 + 0.03 * l.y, 0.008 + 0.04 * (1.0 - l.x), uFly);',
      '  l += wv * sway + mix(vec2(0.006 * sin(l.y * 29.0 - t * 11.0 + vSeed * 6.0), 0.0), vec2(0.0, 0.012 * sin(l.x * 21.0 + t * 14.0) * (1.0 - l.x)), uFly);',
      // (12/10, 형: 그림 같은 느낌 있으면 안 된다) 우리 불 시트처럼 그림은 모양과 뜨거운 곳만 빌림: 흐리게 읽어 붓 자국을 없애고,
      // 그 위에 흐르는 결(터짐·기둥은 위로, 날아옴은 꼬리 쪽으로, 기 모으기는 감겨 듦)을 실시간으로 만들어 그 보스 색 단계로 칠함.
      // 가장자리는 흐르는 무늬에 찢기듯 사라짐. 바위·얼음은 결정·바위 모양이 살아야 해서 그림을 더 남김 (uLive)
      '  vec4 c = at(l);',
      '  float rb = 0.013; vec4 cb = c * 0.36 + (at(l + vec2(rb, 0.0)) + at(l - vec2(rb, 0.0)) + at(l + vec2(0.0, rb)) + at(l - vec2(0.0, rb))) * 0.16;',
      '  vec2 dl = l - 0.5; float ang = atan(dl.y, dl.x), rad = length(dl);',
      '  vec2 sp = mix(mix(vec2(l.x * 7.0 + vSeed * 9.0, l.y * 2.4 - t * 3.2), vec2(l.x * 2.6 + t * 4.2, l.y * 7.0 + vSeed * 9.0), uFly), vec2(ang * 2.2 + t * 2.0, rad * 9.0 + t * 3.0), uSwirl);',
      '  float nz = nn(sp) * 0.6 + nn(sp * 2.13 + 3.7) * 0.4;',
      '  float st = 1.0 - abs(nn(sp * vec2(1.8, 1.2) + 7.3) * 2.0 - 1.0); st *= st;',
      // (12/10, 형: 마력의 탑 보스 — 바위 그림을 파랗게 칠하니 파랗게 칠한 바위 그림으로 보였음) 그림 색과 많이 다른 보스 색으로 칠할 땐
      // 그 한 장만 살아 있는 결을 더 덮음 (vK: 0이면 그 종류 기본)
      '  float lv = vK > 0.0 ? max(vK, uLive) : uLive;',
      '  float m = mix(c.a, cb.a, lv), heat = dot(mix(c.rgb, cb.rgb, lv), vec3(0.3, 0.59, 0.11));',
      '  float v = m * (0.8 + 0.4 * heat) + (nz - 0.5) * (0.35 + 0.45 * lv);',
      '  float a = smoothstep(0.2, 0.34, v) * smoothstep(0.02, 0.12, m);',
      '  a *= mix(smoothstep(0.0, 0.14, l.x) * smoothstep(1.0, 0.86, l.x) * smoothstep(1.0, 0.8, l.y) * smoothstep(0.0, 0.07, l.y),',
      '           smoothstep(0.0, 0.3, l.x) * smoothstep(1.0, 0.97, l.x) * smoothstep(1.0, 0.9, l.y) * smoothstep(0.0, 0.1, l.y), uFly);',
      // 빛 번짐: 둘레 여덟 곳의 평균 진하기 (크게 흐림)
      '  float g = 0.0, r = 0.035;',
      '  g += at(l + vec2(r, 0.0)).a + at(l - vec2(r, 0.0)).a + at(l + vec2(0.0, r)).a + at(l - vec2(0.0, r)).a;',
      '  g += at(l + r * 0.7).a + at(l - r * 0.7).a + at(l + vec2(r, -r) * 0.7).a + at(l + vec2(-r, r) * 0.7).a; g *= 0.125;',
      '  g *= mix(smoothstep(1.0, 0.8, l.y) * smoothstep(0.0, 0.07, l.y), smoothstep(0.0, 0.3, l.x) * smoothstep(1.0, 0.9, l.y) * smoothstep(0.0, 0.1, l.y), uFly);',
      // 보스 색으로 다시 칠함 (밝기 그대로)
      '  vec3 col = c.rgb; float lu = dot(col, vec3(0.3, 0.59, 0.11));',
      '  vec3 tc = mix(vL, vT, smoothstep(0.15, 0.62, lu)); tc = mix(tc, mix(vT, vec3(1.0), 0.4), smoothstep(0.78, 1.0, lu) * (0.25 + 0.45 * uAdd)); col = mix(col, tc, max(vTA, 0.35 * smoothstep(0.8, 1.0, lu)));',
      // (12/10 꼼꼼히: 빛 그림은 원래 거의 흰색이라 가장 밝은 곳이 하얀 덩어리로 날아갔음 → 가장 밝은 곳도 보스 색이 남게)
      // 살아 있는 결의 색: 뜨거운 곳과 흐르는 가닥이 밝고(가장 밝은 가닥만 흰색), 가장자리는 진한 색 테
      '  float hh2 = clamp(heat * (0.5 + 0.8 * st) + (v - 0.3) * 0.7, 0.0, 1.0);',
      '  vec3 live = mix(vL, vT, smoothstep(0.08, 0.5, hh2)); live = mix(live, mix(vT, vec3(1.0), 0.45), smoothstep(0.76, 0.98, hh2) * (0.3 + 0.5 * uAdd));',
      '  live = mix(live, vL * 0.55, (1.0 - smoothstep(0.3, 0.46, v)) * 0.55);',
      '  col = mix(col, live, lv);',
      // (밝은 지역: 하얀 속도 그 보스 색을 남기고 조금 진하게 — 하얀 바탕에 하얗게 날아갔음)
      '  col = mix(col, col * mix(vT, vec3(1.0), 0.45) * 0.95, (1.0 - uAdd) * smoothstep(0.6, 1.0, lu));',
      '  col *= 0.9 + 0.22 * nz;',
      // (12/10, 형: 밝은 부분이 너무 밝아 또렷하게 안 보임) 가장 밝은 곳도 하얗게 날리지 않고 그 보스 색을 남기고, 모양 가장자리 안쪽을
      // 살짝 어둡게 해서 결정·불꽃 테두리가 또렷하게
      '  float lum = dot(col, vec3(0.3, 0.59, 0.11));',
      '  col = mix(col, col * mix(vT, vec3(1.0), 0.35), smoothstep(0.62, 1.0, lum) * 0.55);',
      '  col *= mix(0.68, 1.0, smoothstep(0.12, 0.55, a));',
      '  col = mix(col, vec3(1.0), vFl);',
      // (12/10 꼼꼼히: 빛 터짐처럼 칸 전체에 반짝이가 흩어진 그림은 번짐이 칸을 다 채워 하얀 네모로 보였음 → 모양 바로 옆에만, 옅게, 보스 색)
      '  float halo = clamp(g * 0.4 - a * 0.7, 0.0, 0.35) * (0.7 + 0.5 * nz) * smoothstep(0.02, 0.25, g);',
      '  vec3 hc = vT;',
      '  float A = a + halo * (1.0 - a); if (A * vAl < 0.006) discard;',
      '  vec3 outc = (col * a + hc * halo * (1.0 - a)) / max(A, 0.001);',
      // 미리 곱한 색으로: 밝은 속은 빛을 더하고(바탕이 비침 없이 밝아짐), 어두운 몸은 바탕을 가림
      // (밝은 지역에선 빛을 거의 더하지 않음 — 더하면 하얀 바탕에 묻혀 안 보였음, 12/06과 같은 이유)
      '  float add = (smoothstep(0.7, 1.0, dot(outc, vec3(0.3, 0.59, 0.11))) * 0.2 + (1.0 - a) * 0.3) * uAdd;',
      '  gl_FragColor = vec4(outc * A * vAl, A * vAl * (1.0 - add)); }'].join('\n');
    // 갈래마다 살아 있는 결이 얼마나 덮는지 (불은 거의 다, 번개 가닥·가시 덩굴·얼음 결정·바위는 그림 모양을 더 남김)
    var LIVE = { fire: 0.9, any: 0.8, light: 0.75, water: 0.65, wind: 0.55, bolt: 0.4, thorn: 0.45, ice: 0.4, rock: 0.35 };
    var BSK = {}, bskTime = { value: 0 }, bskAdd = { value: 1 }, BSK_CAP = 40;
    function bskLayer(name, kind) {
      var key = name + '|' + kind, L = BSK[key]; if (L) return L;
      var g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
      var at = { iP: 4, iS: 4, iC: 4, iT: 3, iL: 3, iF: 1 }, arr = {};
      Object.keys(at).forEach(function (k) { arr[k] = new Float32Array(BSK_CAP * at[k]); g.setAttribute(k, new T.InstancedBufferAttribute(arr[k], at[k]).setUsage(T.DynamicDrawUsage)); });
      var tx = bskTex(name), anc = kind === 'fly' && name.split('-')[1] === 'fly' ? [0.42, 0] : ART_ANCHOR[kind];   // (날아옴 시트: 머리가 칸의 오른쪽 끝)
      var m = new T.ShaderMaterial({ uniforms: { uMap: tx.u, uTime: bskTime, uAdd: bskAdd, uFly: { value: kind === 'fly' && name.split('-')[1] === 'fly' ? 1 : 0 }, uSwirl: { value: kind === 'charge' ? 1 : 0 },
        uLive: { value: LIVE[name.split('-')[0]] === undefined ? 0.75 : LIVE[name.split('-')[0]] }, uAnchor: { value: new T.Vector2(anc[0], anc[1]) } },
        vertexShader: BSK_VS, fragmentShader: BSK_FS, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, side: T.DoubleSide,   // (좌우 뒤집은 그림이 뒷면이라 안 그려졌음)
       
        blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
      var mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = kind === 'fly' || kind === 'charge' ? 8.6 : 8.4; mesh.visible = false; mesh.name = 'boss skill art ' + key;
      g.instanceCount = 0; scene.add(mesh);
      L = BSK[key] = { mesh: mesh, g: g, arr: arr, list: [], tx: tx };
      return L;
    }
    var BTX = {}, ARTOK = true;
    function bskTex(name) {
      var X = BTX[name]; if (X) return X;
      var ph = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); ph.needsUpdate = true;
      X = BTX[name] = { u: { value: ph }, ready: false };
      if (T.TextureLoader) new T.TextureLoader().load((CW.ART_BASE || 'art/') + 'bsk-' + name + '.webp', function (t) {
        t.generateMipmaps = false; t.minFilter = T.LinearFilter; X.u.value = t; X.ready = true;
        try { if (sc.renderer && sc.renderer.initTexture) sc.renderer.initTexture(t); } catch (e) { }
      }, undefined, function () { ARTOK = false; });   // (그림을 못 받으면 예전 연출로)
      return X;
    }
    // (12/10 꼼꼼히: 아주 버벅일 때 예전 둥근 그림으로 돌아갔음 → 새 그림은 한 번에 그려 가벼우니 늘 씀, 그림을 못 받았을 때만 예전 연출)
    function bskOn() { return ARTOK && !!T.InstancedBufferGeometry; }
    // 그림 한 장 (보스 색) → { set(pos, size, frame 0~15.9, angle, alpha, sx, sy, flash), kill }
    // (12/10, 형: 마력의 탑 보스 — 바위 그림을 파랗게 칠하니 파란 네모·칠한 바위로 보였음) 바위·얼음·가시 그림은 제 색과 너무 다른 보스 색이면
    // 그 색에 맞는 그림으로 바꿔 씀: 파랑 → 얼음 결정, 보라 → 빛(별), 빨강·주황 → 불, 노랑 → 빛, 초록 → 가시, 청록 → 물
    function colorFam(f, sk) {
      if (!/^(rock|ice)$/.test(f)) return f;   // (가시 덩굴은 다른 색이어도 가시로 — 가시덤불 곰이 노란 불꽃이 됐었음)
      var c = new T.Color(pal(sk).col).getHSL({}), gap = Math.abs(hueGap(c.h, ART_HUE[f])); if (gap < 0.2 || c.s < 0.25) return f;
      var h = c.h; return h < 0.07 || h > 0.93 ? 'fire' : h < 0.15 ? 'light' : h < 0.42 ? 'thorn' : h < 0.5 ? 'water' : h < 0.7 ? 'ice' : 'light';
    }
    function bsk(f, kind, sk) {
      f = colorFam(f, sk);
      var name = artFor(f, kind), src = name.split('-')[0], L = bskLayer(name, kind), P = pal(sk), hc = new T.Color(P.col).getHSL({}), gap = Math.abs(hueGap(hc.h, SHEET_HUE[name] !== undefined ? SHEET_HUE[name] : ART_HUE[src]));
      var h = { p: V(), s: 1, f: 0, a: 0, al: 1, sx: 1, sy: 1, fl: 0, seed: Math.random(), lv: 0, mx: kind === 'fly' ? 1 : Math.random() < 0.5 ? -1 : 1, jr: kind === 'fly' ? 0 : rr(-0.09, 0.09), js: rr(0.9, 1.1), ta: hc.s < 0.15 ? 0.6 : Math.min(0.95, gap * 5), T: paleFix(P), L: new T.Color(P.deep), dead: false };
      if (L.list.length >= BSK_CAP) L.list.shift().dead = true;
      L.list.push(h);
      return { own: name.split('-')[1] === kind, set: function (p, s, f2, a, al, sx, sy, fl) { h.p.copy(p); h.s = s * h.js; h.f = f2 || 0; h.a = (a || 0) + h.jr; h.al = al === undefined ? 1 : al; h.sx = (sx || 1) * h.mx; h.sy = sy || 1; h.fl = fl || 0; },
        kill: function () { h.dead = true; } };
    }
    // (12/10 꼼꼼히: 보스 색이 흰색에 가까우면(별·달·빛 보스) 어두운 지역에서 빛을 더해 하얀 덩어리로 날아갔음 → 가운데 색을 진하게)
    function paleFix(P) { var c = new T.Color(P.col), hsl = c.getHSL({}); if (hsl.l > 0.66 || hsl.s < 0.25) c.lerp(new T.Color(P.deep), 0.4).offsetHSL(0, 0.12, -0.04);
      else if (hsl.l > 0.5) c.lerp(new T.Color(P.deep), 0.25);   // (금빛처럼 밝은 색도 어두운 지역에서 하얗게 떴음 — 월드 보스 황금 용·방패, 12/10)
      return c; }
    function drawBsk(dt) {
      bskTime.value += dt; bskAdd.value = vx && vx.isBright && vx.isBright() ? 0.15 : 1;
      for (var nm in BSK) {
        var L = BSK[nm], n = 0, A = L.arr;
        for (var i = L.list.length - 1; i >= 0; i--) if (L.list[i].dead) L.list.splice(i, 1);
        for (var j = 0; j < L.list.length && n < BSK_CAP; j++) {
          var h = L.list[j]; if (h.al <= 0.001) continue;
          A.iP.set([h.p.x, h.p.y, h.p.z, h.s], n * 4); A.iS.set([h.a, h.sx, h.sy, h.fl], n * 4); A.iC.set([h.lv, h.al, h.seed, h.ta], n * 4);
          A.iT.set([h.T.r, h.T.g, h.T.b], n * 3); A.iL.set([h.L.r, h.L.g, h.L.b], n * 3); A.iF[n] = Math.max(0, Math.min(15.99, h.f)); n++;
        }
        L.g.instanceCount = n; L.mesh.visible = n > 0 && L.tx.ready;
        if (n) ['iP', 'iS', 'iC', 'iT', 'iL', 'iF'].forEach(function (k) { L.g.attributes[k].needsUpdate = true; });
      }
    }
    function clearBsk() { for (var nm in BSK) { BSK[nm].list.length = 0; BSK[nm].g.instanceCount = 0; BSK[nm].mesh.visible = false; } }
    var SA = null;
    function screenAng(v) { if (!SA) SA = V(); SA.copy(v).transformDirection(sc.camera.matrixWorldInverse); return Math.atan2(SA.y, SA.x); }
    function ease3(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }
    function sheetOn() { return bskOn(); }
    // 장면: 생겨남(0~4) → 한창 반복(4~12, 초당 14장) → 사라짐(12~16)
    function frameAt(k, age, inEnd, outStart) { return k < inEnd ? k / inEnd * 4 : k < outStart ? 4 + (age * 14) % 8 : 12 + (k - outStart) / (1 - outStart) * 3.99; }
    function playArt(f, kind, sk, pos, size, dur, ang, keepKind) {
      if (!bskOn()) return null;
      var h = bsk(f, kind, sk), p = pos.clone(), age = 0, stretch = kind === 'pillar' && !h.own;
      run3(dur, function (k, dt) {
        age += dt || 0;
        var fr = kind === 'hit' ? Math.min(15.99, k * 16) : frameAt(k, age, 0.18, 0.72);
        h.set(p, size, fr, ang || 0, 1, stretch ? 0.62 : 1, stretch ? 1.7 : 1, kind === 'hit' ? Math.max(0, 1 - k / 0.07) * 0.3 : 0);
      }, function () { h.kill(); }, keepKind);
      return h;
    }
    // 하늘에서 내리꽂는 번개 줄기 (번개 갈래: 그림과 같이)
    function strike(x, z, sk, w, life) {
      if (!vx || !vx.lightning) return;
      var P = pal(sk), top = V(x + rr(-0.6, 0.6), 7, z - 1.5), to = V(x, 0.05, z);
      vx.lightning(top, to, { w: 0.42 * w, color: P.col, core: 0, alpha: 0.5, life: life, branches: 0, segs: 16, amp: 0.22 });
      vx.lightning(top, to, { solid: true, w: 0.12 * w, color: P.deep, core: 0.9, life: life, branches: 2, segs: 16, amp: 0.22 });
      vx.lightning(top, to, { w: 0.05 * w, color: 0xffffff, life: life * 0.8, branches: 0, segs: 16, amp: 0.22 });
    }
    // 날아옴: 그 갈래의 날아옴 시트(머리가 오른쪽) — 아직 없으면 터짐 시트를 눕혀 밑동(가장 밝은 곳)이 머리, 불꽃이 꼬리로 뒤로 흐름
    function flyE(sk, size, from, to, dur, arc, accel) {
      if (!bskOn()) return false;
      // (12/10, 형: 날아옴도 자연스럽게) 보스 앞에서 뭉쳐 생겨나고(1~4번 장면), 빠를수록 꼬리가 길게 늘어나고, 꼬리 쪽으로 그 기운의
      // 알갱이가 흩날리고, 닿기 직전 머리가 하얗게 달아올라 부서지는 장면(13~14번)으로 이어진 뒤 터짐 그림이 받음
      var f = artFam(sk), h = bsk(f, 'fly', sk), prev = from.clone(), vel = to.clone().sub(from), q = V(), zt = 0, age = rr(0, 1), tt = 0, spd = 0, m = M(sk), P = pal(sk);
      run3(dur, function (k, dt) {
        age += dt || 0; var kk = accel ? k * k : k;
        q.set(from.x + (to.x - from.x) * kk, from.y + (to.y - from.y) * kk + arc * 4 * kk * (1 - kk), from.z + (to.z - from.z) * kk);
        if (dt > 0 && q.distanceToSquared(prev) > 1e-8) { vel.copy(q).sub(prev); spd = spd * 0.7 + vel.length() / dt * 0.3; } prev.copy(q);
        var a = screenAng(vel), fr = k < 0.12 ? k / 0.12 * 3.99 : k > 0.9 ? 12 + (k - 0.9) / 0.1 * 1.9 : 4 + (age * 14) % 8;
        var str = 0.85 + 0.35 * Math.min(1, spd / 12), grow = k < 0.12 ? 0.55 + 0.45 * k / 0.12 : 1;
        // 땅 그림자 (12/10, 형: 더 다듬어 — 그림자가 없어 화면 위에 떠 보였음): 높이 날수록 크고 옅게, 내려올수록 작고 진하게
        if (dt > 0 && q.y > 0.3) { var hy = Math.min(1, q.y / 6); E({ sys: 'gnorm', pos: V(q.x, 0.03, q.z), frame: 'glow', color: 0x05030a, size: [size * (0.7 + 1.1 * hy), size * (0.7 + 1.1 * hy)], life: 0.06, alpha: 0.55 * (1 - 0.45 * hy), fadeIn: 0, fadeOut: 0.03 }); }
        if ((tt -= dt || 0) <= 0 && dt > 0) { tt = 0.035; var back = vel.clone().normalize().multiplyScalar(-size * 0.5);
          E({ pos: q.clone().add(back).add(V(rr(-0.15, 0.15), rr(-0.1, 0.1), rr(-0.15, 0.15))), vel: back.clone().multiplyScalar(rr(1.5, 3)).add(V(rr(-0.6, 0.6), rr(0, 0.8), rr(-0.6, 0.6))), frame: pick(m.f), color: PC(sk), size: [rr(0.22, 0.38) * size, 0.04], life: rr(0.3, 0.5), spin: rr(-5, 5), grav: 2, fadeOut: 0.4 });
          E({ pos: q.clone(), frame: 'glow', color: [P.hot, P.col], size: [size * 1.1, size * 0.3], life: 0.22, alpha: 0.45 }); }
        if (h.own) h.set(q, size * 1.7 * grow, fr, a, 1, str, 1, Math.max(0, (k - 0.82) / 0.18) * 0.35);
        else h.set(q, size * 1.5, fr, a + Math.PI / 2, 1, 0.7, 1.25, Math.max(0, (k - 0.8) / 0.2) * 0.4);
        if (f === 'bolt' && (zt -= dt || 0) <= 0 && vx.lightning) { zt = 0.06; vx.lightning(q.clone(), q.clone().add(V(rr(-0.7, 0.7), rr(-0.4, 0.5), rr(-0.4, 0.4))), { w: 0.05, color: pal(sk).hot, life: 0.1, branches: 0, segs: 5, amp: 0.3 }); }
      }, function () { h.kill(); });
      return true;
    }
    // 땅에 닿는 순간: 그 갈래의 터짐 그림이 땅에서 솟구침 (큰 것은 기둥이 같이), 번개는 내리꽂는 줄기도
    function hitE(sk, x, z, R, big) {
      if (!bskOn()) return false;
      var f = artFam(sk), G = V(x, 0.02, z), S = Math.max(1.5, Math.min(4.6, R * (big ? 2.7 : 2.2)));   // (12/10: 작게 — 보스·냥법사를 다 덮었음)
      playArt(f, 'hit', sk, G, S, big ? 1.15 : 0.95);
      groundMark(f, sk, x, z, S * 0.42, big);
      if (f === 'bolt') { strike(x, z, sk, big ? 1.6 : 1.1, 0.3); if (big) after(0.07, function () { strike(x + rr(-0.4, 0.4), z + rr(-0.3, 0.3), sk, 1, 0.24); }); }
      return true;
    }
    // 터진 자리에 남는 자국 (12/10, 형: 더 다듬어 — 터지고 나면 아무것도 안 남아 뚝 끊겼음): 불·바위·번개·가시는 그을음, 물은 젖은 자리,
    // 얼음은 서리, 빛·바람은 옅은 빛, 그 보스 색으로 천천히 사라짐 (불·빛·번개는 잠깐 달아오른 속)
    var MARK = { fire: ['smoke', 0.5, 1], rock: ['smoke', 0.45, 0], bolt: ['smoke', 0.38, 1], thorn: ['smoke', 0.42, 0], water: ['glow', 0.32, 0], ice: ['glow', 0.42, 0], light: ['glow', 0.28, 1], wind: ['glow', 0.18, 0] };
    function groundMark(f, sk, x, z, R, big) {
      var mk = MARK[f] || MARK.light, P = pal(sk), col = mk[0] === 'smoke' ? darkHex(P.deep, 0.45) : f === 'ice' ? 0xe6f6ff : P.col, G = V(x, 0.028, z);
      // (12/10 꼼꼼히 보니: 한 장짜리 자국 + 달아오른 속이 겹쳐 둥근 판으로 보였음 → 작은 얼룩 여럿을 흩뿌려 가장자리가 들쭉날쭉, 옅게)
      for (var mi = 0, mn = big ? 6 : 4; mi < mn; mi++) { var ma = rr(0, 6.283), md = R * rr(0.1, 0.75);
        E({ sys: mk[0] === 'smoke' || !P.dark ? 'gnorm' : 'gadd', pos: V(x + Math.cos(ma) * md, 0.028 + mi * 0.0005, z + Math.sin(ma) * md * 0.8), frame: mk[0], color: col, size: [R * 0.3, R * rr(0.55, 0.95)], ease: 1, life: (big ? 2.4 : 1.8) * rr(0.8, 1.1), alpha: mk[1] * 0.6, fadeIn: 0.1, fadeOut: 1.2, rot: rr(0, 6.283) }); }
      if (mk[2]) for (var hi = 0; hi < 3; hi++) E({ sys: 'gadd', pos: V(x + rr(-0.4, 0.4) * R, 0.032, z + rr(-0.3, 0.3) * R), frame: 'glow', color: P.hot, size: [R * 0.15, R * rr(0.35, 0.55)], life: rr(0.5, 0.9), alpha: 0.35, fadeIn: 0.05, fadeOut: 0.6 });
      if (f === 'fire' || f === 'light') for (var i = 0; i < n(5); i++) after(rr(0.1, 0.9), function () { E({ pos: V(x + rr(-R, R) * 0.6, 0.1, z + rr(-R, R) * 0.5), vel: V(rr(-0.2, 0.2), rr(0.8, 1.6), 0), frame: pick(M(sk).f), color: PC(sk), size: [rr(0.12, 0.2), 0.03], life: rr(0.6, 1.0), fadeOut: 0.5 }); });
    }
    // 솟는 기둥
    function pillarE(x, z, h, r, sk, dur) {
      if (!bskOn()) return false;
      var f = artFam(sk), S = Math.max(1.4, Math.min(4.5, h * 0.9 + r));
      playArt(f, 'pillar', sk, V(x, 0.02, z), S, Math.max(0.75, dur * 1.15));
      if (f === 'bolt') strike(x, z, sk, 1.1, Math.min(0.35, dur * 0.5));
      return true;
    }
    // 기 모으기: 보스 머리 앞에서 그 갈래의 기운이 생겨나 점점 커지며 이글거림, 다 차면 번쩍
    function chargeE(mob, sk, hold, at) {
      if (!bskOn()) return false;
      // (12/10 꼼꼼히 보니: 소용돌이 그림이 작아지자 둥근 공으로 보였음) → 그 갈래의 날아옴 시트가 보스 앞에서 머리를 냥법사 쪽으로 향한 채
      // 뭉쳐 생겨나(1~4번 장면) 이글거리다가 내뿜는 순간 날아감 — 손 앞에서 화염구가 만들어지듯
      var f = artFam(sk), h = bsk(f, 'fly', sk), P = pal(sk), zt = 0, age = 0, Hc = sc.heroState ? sc.heroState() : null;
      var aim = Hc ? V(Hc.x - at.x, 0.3 - at.y, Hc.z - at.z) : V(0, -0.5, 1), ang = screenAng(aim);
      var a3 = run3(hold + 0.05, function (k, dt, t) {
        if (!mob.alive) { a3.t = a3.dur; return; }
        age += dt || 0; var gk = Math.min(1, t / Math.max(0.3, hold * 0.85));
        var fr = gk < 0.5 ? 2.5 + gk / 0.5 * 1.49 : 4 + (age * 14) % 8;   // (처음 장면은 작은 동그란 불티라 하얀 공으로 보였음 → 이미 뾰족해진 3번 장면부터)
        h.set(at, 0.6 + 0.65 * ease3(gk), fr, ang, Math.min(1, t / 0.12), 0.55 + 0.45 * ease3(gk), 1, 0);
        if (f === 'bolt' && (zt -= dt || 0) <= 0 && vx.lightning) { zt = 0.07; vx.lightning(at.clone(), at.clone().add(V(rr(-1, 1), rr(-0.8, 0.8), rr(-0.4, 0.4))), { w: 0.06, color: P.hot, life: 0.12, branches: 1, segs: 6, amp: 0.3 }); }
      }, function () { h.kill(); });
      return true;
    }
    // 새 그림의 모양마다 터짐 (입체 부품 대신, impact3 자리)
    function impactArt(z) {
      var sh = z.shape, sk = z.sk, pat = sk.pat, f = artFam(sk);
      if (sh.k === 'circle') {
        // (12/10: 터짐 위에 기둥까지 겹치니 터짐 그림이 가려졌음 — 기둥은 고였다 솟는 장판만)
        if (z.pool) pillarE(sh.x, sh.z, 2.6, Math.max(0.35, sh.r * 0.45), sk, 0.9);
      } else if (sh.k === 'line') {
        // 줄: 그 갈래의 기운이 줄을 따라 쏜살같이 내달리고, 지난 자리에서 기둥이 차례로 솟음
        var dx = sh.x2 - sh.x1, dz = sh.z2 - sh.z1, L = Math.sqrt(dx * dx + dz * dz) || 1, k = Math.max(2, Math.min(5, Math.round(L / 2.2)));
        if (z.hit === 0) return;   // (안 아픈 곁 줄은 줄 따라 작은 터짐만 — 줄줄이 다섯 줄에 기둥 스물이 한꺼번에 솟아 빽빽했음)
        flyE(sk, Math.max(1.1, sh.w * 1.4), V(sh.x1, 0.7, sh.z1), V(sh.x2, 0.6, sh.z2), 0.2, 0, false);
        for (var i = 0; i < k; i++) (function (i) { after(0.03 + i * 0.05, function () { var t = (i + 0.5) / k; pillarE(sh.x1 + dx * t, sh.z1 + dz * t, 1.8, 0.3, sk, 0.55); }); })(i);
      } else if (sh.k === 'fan') {
        [-1, 0, 1].forEach(function (j, ix) { after(ix * 0.03, function () { var fa = sh.dir + j * sh.ang * 0.32; flyE(sk, 1.3, V(sh.x, 0.8, sh.z), V(sh.x + Math.cos(fa) * sh.r, 0.4, sh.z + Math.sin(fa) * sh.r), 0.22, 0, false); }); });
      }
    }
    function energy(sk) { return !solid(sk); }
    function warmSheets(sk) { try { if (!bskOn()) return; var f = colorFam(artFam(sk), sk); ['fly', 'hit', 'pillar', 'charge'].forEach(function (k) { bskLayer(artFor(f, k), k); }); } catch (e) { } }
    // 엇갈린 베기 둘
    function slash3(x, z, r, sk) {
      if (!q3()) return;
      var s = Math.max(0.7, r * 1.1);
      beam3(V(x - s, 1.2, z - 0.15), V(x + s, 0.15, z + 0.15), sk, 0.06, 0.22);
      after(0.06, function () { beam3(V(x + s, 1.2, z - 0.15), V(x - s, 0.15, z + 0.15), sk, 0.06, 0.22); });
    }

    // ---------- 예고가 시작될 때: 무엇이 날아올지 ----------
    // z: { shape, warn, sk }, mob: 보스
    // 보스가 그 자리로 기운을 던짐 (그 자리에서 갑자기 생기지 않게): 예고 앞부분 동안 보스 머리 앞에서 그 자리까지 날아감
    function throwTo(mob, sk, x, z, dur) {
      if (!mob || !bskOn()) return;
      var top = sc.mobTop ? sc.mobTop(mob) : null, ob = orbOf(mob), from = ob ? ob.clone() : V(mob.x, top ? top.y * 0.6 : 1.2, mob.z);
      flyE(sk, 1.2, from, V(x, 0.35, z), dur, 1.4, false);
    }
    function incoming(z, mob) {
      var sh = z.shape, sk = z.sk, m = M(sk);
      if (mob && z.hit > 0 && (z.pool || (sh.k === 'line' && (sh.x1 - mob.x) * (sh.x1 - mob.x) + (sh.z1 - mob.z) * (sh.z1 - mob.z) > 2.25)) && !z.thrown) {
        var tx2 = sh.k === 'line' ? (sh.x1 + sh.x2) / 2 : sh.x, tz2 = sh.k === 'line' ? (sh.z1 + sh.z2) / 2 : sh.z;
        if (!(z.pool && z.at > 0.05)) throwTo(mob, sk, tx2, tz2, Math.max(0.28, Math.min(0.5, z.warn * 0.45)));
      }
      if (sh.k === 'line' && (bskOn() || !physical(sk))) aim3(V(sh.x1, 0.5, sh.z1), V(sh.x2, 0.5, sh.z2), sk, z.warn);   // 조준 빛줄기 (십자·다섯 줄기도)
      if (sh.k === 'line' && z.hit > 0) {   // 빔: 기운 덩어리가 보스 쪽 끝에서 반대쪽 끝까지 내달림 (예고가 다 차는 순간 끝에 닿음)
        var run = Math.min(z.warn, 0.32);
        after(Math.max(0, z.warn - run), function () {
          if (bskOn()) {   // 새 그림: 그 갈래의 기운이 줄을 따라 내달림
            flyE(sk, Math.max(1.2, sh.w * 1.4), V(sh.x1, 0.7, sh.z1), V(sh.x2, 0.6, sh.z2), run, 0.1, false);
            flyers.push({ kind: 'dash', x0: sh.x1, z0: sh.z1, x: sh.x2, z: sh.z2, dur: run, t: 0, acc: 0, it: null, m: m, col: C(sk), pc: PC(sk), shaped: true }); return;
          }
          if (q3()) {   // 입체: 바위·가시는 본체가 땅을 스치며 내달리고, 에너지 갈래는 빛줄기가 대신함 (터질 때)
            if (physical(sk)) { fly3(sk, 0.5, V(sh.x1, 0.6, sh.z1), V(sh.x2, 0.6, sh.z2), run, 0.15, false); flyers.push({ kind: 'dash', x0: sh.x1, z0: sh.z1, x: sh.x2, z: sh.z2, dur: run, t: 0, acc: 0, it: null, m: m, col: C(sk), pc: PC(sk) }); }
            return;
          }
          var it = sprite({ motif: sk.motif, pos: V(sh.x1, 0.7, sh.z1), s0: 2.4, s1: 3.2, life: run + 0.05, spin: 8, sk: sk, fast: 6, fade: 0.3, front: true });
          flyers.push({ kind: 'dash', x0: sh.x1, z0: sh.z1, x: sh.x2, z: sh.z2, dur: run, t: 0, acc: 0, it: it, m: m, col: C(sk), pc: PC(sk) });
        });
        return;
      }
      if (sh.k === 'fan' && z.hit > 0) {   // 부채꼴 숨결: 보스 쪽에서 부채꼴 끝으로 기운 덩어리 셋이 뿜어져 나감 (12/06, 형: 뭐가 뭔지 모르겠다)
        var frun = Math.min(z.warn, 0.4);
        after(Math.max(0, z.warn - frun), function () {
          [-1, 0, 1].forEach(function (j) {
            var fa = sh.dir + j * sh.ang * 0.3, ex = sh.x + Math.cos(fa) * sh.r * 0.85, ez = sh.z + Math.sin(fa) * sh.r * 0.85;
            if (q3() && solid(sk)) { fly3(sk, 0.3, V(sh.x, 0.9, sh.z), V(ex, 0.35, ez), frun, 0.2, false); flyers.push({ kind: 'dash', x0: sh.x, z0: sh.z, x: ex, z: ez, dur: frun, t: 0, acc: 0, it: null, m: m, col: C(sk), pc: PC(sk) }); return; }
            if (flyE(sk, 1.3, V(sh.x, 0.9, sh.z), V(ex, 0.5, ez), frun, 0.2, false)) { flyers.push({ kind: 'dash', x0: sh.x, z0: sh.z, x: ex, z: ez, dur: frun, t: 0, acc: 0, it: null, m: m, col: C(sk), pc: PC(sk), shaped: true }); return; }
            var it = sprite({ motif: sk.motif, pos: V(sh.x, 0.8, sh.z), s0: 1.8, s1: 3, life: frun + 0.05, spin: 6, sk: sk, fast: 3, fade: 0.3, front: true });
            flyers.push({ kind: 'dash', x0: sh.x, z0: sh.z, x: ex, z: ez, dur: frun, t: 0, acc: 0, it: it, m: m, col: C(sk), pc: PC(sk) });
          });
        });
        return;
      }
      if (sh.k === 'ring' && z.hit > 0) {   // 고리: 보스 둘레에서 기운이 부풀어 오름
        after(Math.max(0, z.warn - 0.35), function () {
          // (12/10, 형: 마력의 탑 보스 — 보스 몸 위에 기둥이 솟아 파란 판이 보스를 덮었음) → 보스 발밑 둘레에서 작은 터짐이 차례로 솟음
          if (sheetOn()) { var Hr = sc.heroState ? sc.heroState() : null, ha = Hr ? Math.atan2(Hr.z - sh.z, Hr.x - sh.x) : 1.5708;
            for (var ri = 0; ri < 4; ri++) (function (ri) { after(ri * 0.06, function () { var a = ha + (ri - 1.5) * 0.9, d = Math.max(1.2, sh.r0 * 0.5 + 0.8); playArt(artFam(sk), 'hit', sk, V(sh.x + Math.cos(a) * d, 0.02, sh.z + Math.sin(a) * d * 0.85), 1.3, 0.6); }); })(ri);
            return; }
          sprite({ motif: sk.motif, pos: V(sh.x, 0.9, sh.z + 0.3), s0: 1, s1: Math.min(5, 2 + sh.r0 * 1.4), life: 0.55, spin: 3, sk: sk, fast: 2, front: true });
        });
        return;
      }
      if (sh.k === 'circle') {
        if (z.pool) { mark3(sh.x, sh.z, sh.r * 1.15, z.warn, sk); flyers.push({ kind: 'bubble', x: sh.x, z: sh.z, r: sh.r, dur: z.warn, t: 0, acc: 0, m: m, col: C(sk), pc: PC(sk) }); return; }
        var sky = /meteor|rain|spiral/.test(sk.pat) || !mob, fall = Math.min(z.warn, sky ? 0.5 + sh.r * 0.1 : 0.6), top = mob && sc.mobTop ? sc.mobTop(mob) : null;
        // (쏟아짐·소용돌이는 냥법사를 겨눈 것과 절반만 입체 — 한꺼번에 열 개 넘게 떨어짐)
        var use3 = q3() && (!/rain|spiral/.test(sk.pat) || z.hit > 0 || Math.random() < 0.5 * Math.min(1, qRaw() + 0.3));
        if (use3 && sky) mark3(sh.x, sh.z, Math.max(0.6, sh.r), z.warn, sk);
        after(Math.max(0, z.warn - fall), function () {
          var ob = !sky && orbOf(mob), x0 = sky ? sh.x + rr(-1, 1) : ob ? ob.x : mob.x, z0 = sky ? sh.z - 1.2 : ob ? ob.z : mob.z, y0 = sky ? 3.6 + sh.r * 0.4 : ob ? ob.y : (top ? top.y * 0.55 : 1.2);
          var it = null;
          var shaped = false;
          if (use3 && solid(sk)) fly3(sk, sk.pat === 'meteor' ? 0.75 : sky ? 0.3 : 0.34, V(x0, y0, z0), V(sh.x, 0.25, sh.z), fall, sky ? 0 : 1.6, sky);
          else if (flyE(sk, sk.pat === 'meteor' ? 2.6 : sky ? 1.3 : 1.5, V(x0, y0, z0), V(sh.x, 0.35, sh.z), fall, sky ? 0 : 1.6, sky)) shaped = true;
          else it = sprite({ motif: sk.motif, pos: V(x0, y0, z0), s0: 1.8 + sh.r * 0.8, s1: 2.2 + sh.r * 0.9, life: fall + 0.05, spin: 5, sk: sk, fast: 6, fade: 0.3, front: true });
          flyers.push({ shaped: shaped || (use3 && solid(sk)), kind: 'fall', x: sh.x, z: sh.z, x0: x0, y0: y0, z0: z0, sky: sky, arc: sky ? 0 : 1.6, r: 0.5 + sh.r * 0.35, dur: fall, t: 0, acc: 0, it: it, m: m, col: C(sk), pc: PC(sk) });
        });
      }
    }

    // ---------- 터짐 ----------
    // 터지는 한순간의 손맛 (2026-12-09, 형: 임팩트 약한 것): 예전 터짐은 부드러운 기운 그림 하나가 0.75초 동안 번지는 것이라 「퍽」 하는
    // 순간이 없었음 → 우리 스킬의 맞는 순간(fx.js 타격)처럼 흰 섬광 별 → 사방으로 뻗는 줄기 → 진한 충격 고리를 0.2~0.4초에 몰아서,
    // 바닥엔 진한 충격 띠와 그을린 자국. 빛을 더하지 않는 'col'·'gnorm'이라 밝은 바탕에서도 또렷하고, 어두운 바탕은 빛으로
    function punch(x, z, r, sk, big, lite) {
      var P = pal(sk), y = Math.min(0.9, 0.3 + r * 0.25), c = V(x, y, z), S = Math.min(1.7, 0.6 + r * 0.45) * (lite ? 0.7 : big ? 1.15 : 1);
      var NA = bskOn();   // (12/10 꼼꼼히: 새 그림일 땐 별 도장·큰 원판이 그림을 가렸음 → 별 빼고 땅의 고리·띠는 작고 옅게)
      if (!NA) E({ sys: 'col', pos: c, frame: 'star', color: [0xffffff, P.hot], size: [0.3 * S, 1.3 * S], ease: 1, life: lite ? 0.12 : 0.16, spin: rr(-8, 8) });
      if (!bskOn()) E({ pos: c.clone(), frame: 'flare', color: [0xffffff, P.hot], size: [0.5 * S, 2.2 * S], ease: 1, life: 0.14, white: true, alpha: 0.9 });   // (12/10 꼼꼼히: 새 그림 위에선 둥근 불덩이처럼 보였음)   // 흰 번쩍 (어느 바탕이든 빛으로)
      // (12/10: 공중에 서는 고리는 투명한 공처럼 보였음 → 땅에 깔리는 고리)
      E({ sys: P.dark || bskOn() ? 'gadd' : 'gnorm', pos: V(x, 0.05, z), frame: 'ring', color: P.dark || bskOn() ? [P.hot, P.col] : [P.col, P.deep], size: [0.3 * S, (NA ? 1.5 : 2.6) * S], ease: 1, life: 0.3, fadeOut: 0.3, rot: 0, alpha: NA ? 0.45 : 0.95 });
      if (!lite && !NA) for (var k = 0; k < 8; k++) E({ sys: 'col', pos: c.clone(), frame: 'streak', color: k % 2 ? P.col : (P.dark ? P.hot : P.deep), size: [0.2 * S, 2.4 * S], ease: 1, life: 0.2, rot: k / 8 * 6.283 + rr(-0.2, 0.2), alpha: 0.95 });
      // (12/10 꼼꼼히: 진한 충격 띠가 땅 위 둥근 판처럼 보였음 → 새 그림일 땐 그 보스 색 빛으로, 옅게)
      E({ sys: P.dark || bskOn() ? 'gadd' : 'gnorm', pos: V(x, 0.045, z), frame: 'shock', color: P.dark || bskOn() ? P.col : P.deep, size: [r * 0.3, Math.min(r * 2.1, 8) * (NA ? 0.55 : 1)], ease: 1, life: 0.42, fadeOut: 0.3, rot: 0, alpha: NA ? 0.3 : 0.9 });
      if (!lite && !bskOn()) E({ sys: 'gnorm', pos: V(x, 0.03, z), frame: 'smoke', color: P.dark ? 0x07040c : 0x2a1a10, size: [r * 0.7, Math.min(r * 1.7, 5)], ease: 1, life: big ? 1.6 : 1.1, alpha: 0.42, fadeIn: 0.04, fadeOut: 0.55 });
    }
    function blast(x, z, r, sk, big, lite) {   // lite: 여러 개가 한꺼번에 터지는 조각 (빛기둥 · 조명 없이, 알갱이 반)
      punch(x, z, r, sk, big, lite);
      var m = M(sk), col = C(sk), G = V(x, 0.04, z), up = V(x, Math.min(1.2, 0.35 + r * 0.3), z);
      // (입체 본체가 터지는 동안엔 기운 그림을 작고 짧게 — 크게 덮으면 입체 기둥·가시·불벽이 가려졌음, 12/09)
      var g3 = q3() && solid(sk), sz = g3 ? 0.55 : 1;   // (12/10: 공·반구가 빠진 갈래는 기운 그림을 원래 크기로)
      // (12/10, 우리 스킬처럼: 둥근 가시 덩어리 그림 대신 — 기운 갈래는 폭염탄 착지·물보라·회오리·번개 시트, 바위·얼음·가시는 입체만)
      var shaped = bskOn() && (lite ? (fam(sk) === 'bolt' ? (strike(x, z, sk, 0.7, 0.2), true) : !!playArt(artFam(sk), 'hit', sk, V(x, 0.02, z), Math.max(1.3, r * 2.1), 0.75)) : hitE(sk, x, z, r, big));
      if (!shaped) sprite({ motif: sk.motif, pos: up, s0: r * 0.6 * sz, s1: Math.max(lite ? 2 : 2.8, Math.min(6.5, r * (big ? 3.1 : 2.9))) * sz, life: (big ? 0.95 : 0.75) * (g3 ? 0.7 : 1), spin: rr(-1.5, 1.5), sk: sk, a: g3 ? 0.85 : 1 });
      if (big && !g3 && !shaped) sprite({ motif: sk.motif, pos: up.clone().add(V(0, 0.1, 0)), s0: r * 0.3, s1: Math.min(4, r * 1.6), life: 0.45, spin: rr(-3, 3), col: col, a: 0.6, noShade: true });
      E({ sys: 'gadd', pos: G, frame: 'shock', color: col, size: [r * 0.3, Math.min(r * 1.5, 7) * (bskOn() ? 0.6 : 1)], ease: 1, life: 0.5, fadeOut: 0.3, rot: 0, alpha: bskOn() ? 0.35 : 0.95 });
      E({ sys: 'gadd', pos: G, frame: 'glow', color: col, size: [Math.min(r * 1.8, 4.5), Math.min(r * 2.4, 5.5)] .map(function (v) { return bskOn() ? v * 0.6 : v; }), life: lite ? 0.7 : 1.3, fadeOut: 0.55, alpha: bskOn() ? 0.3 : 0.85 });   // 바닥에 남는 자국 (새 그림일 땐 작고 옅게 — 자국은 groundMark가)
      if (!bskOn()) E({ pos: V(x, 0.6, z), frame: 'flare', color: [0xffffff, col], size: [Math.min(2.4 * r, 4.5), Math.min(0.7 * r, 1.2)], ease: 1, life: 0.22, spin: rr(-2, 2) });
      // 빛기둥
      if (!lite) E({ pos: V(x, 1.4 + r * 0.4, z), frame: 'streak', color: [0xffffff, col], size: [2.6 + r, 3 + r * 1.2], ar: 0.18 + r * 0.05, rot: 1.5708, life: 0.32, fadeOut: 0.6, alpha: 0.85 });
      var k = n(((big ? 22 : 12) + r * 3) * (lite ? 0.45 : 1));
      for (var i = 0; i < k; i++) {
        var a = Math.random() * 6.283, sp = rr(1.5, 4.2) * Math.min(1.8, 0.6 + r * 0.45);
        E({ pos: V(x + Math.cos(a) * r * 0.3, rr(0.1, 0.6), z + Math.sin(a) * r * 0.3), vel: V(Math.cos(a) * sp, rr(2, 5.5), Math.sin(a) * sp), frame: pick(m.f), color: PC(sk),
          size: [rr(0.32, 0.6), 0.05], life: rr(0.6, 1.0), grav: 7, drag: 1.4, spin: rr(-5, 5), stretch: 0.06, fadeOut: 0.3 });
      }
      if (!lite && sc.light) sc.light(V(x, 0.8, z), col, big ? 2.2 : 1.4, 0.4);
      if (sc.shake) sc.shake(lite ? 0.03 : big ? 0.22 : 0.08 + r * 0.03);
    }
    // 빔: 보스 쪽에서 끝까지 그어지고 길을 따라 터짐
    function beam(sh, sk, side) {   // side: 안 아픈 곁 줄 — 터짐 둘만 작게
      var dx = sh.x2 - sh.x1, dz = sh.z2 - sh.z1, L = Math.sqrt(dx * dx + dz * dz) || 1, col = C(sk), k = side && bskOn() ? 2 : Math.max(3, Math.min(7, Math.round(L / 1.4)));
      var ang = -Math.atan2(dz, dx);
      E({ sys: 'gadd', pos: V((sh.x1 + sh.x2) / 2, 0.05, (sh.z1 + sh.z2) / 2), frame: 'streak', color: [0xffffff, col], size: [L, L], ar: sh.w / L * 1.6, rot: ang, life: 0.45, fadeOut: 0.5, alpha: 1 });
      E({ sys: 'gadd', pos: V((sh.x1 + sh.x2) / 2, 0.06, (sh.z1 + sh.z2) / 2), frame: 'glow', color: col, size: [L * 0.6, L * 0.6], ar: sh.w / L * 2.4, rot: ang, life: 0.5, alpha: 0.7 });
      for (var i = 0; i < k; i++) (function (i) {
        after(i * 0.035, function () { var t = (i + 0.5) / k; blast(sh.x1 + dx * t, sh.z1 + dz * t, sh.w * 0.55, sk, false, side || i % 2 === 1); });
      })(i);
    }
    // 고리: 땅을 타고 퍼지는 충격파 (2026-12-09, 형: 임팩트 약한 것 — 고리·겹고리 스킬 26개가 맞는 순간 거의 안 보였음: 빛을 더하는 바닥
    // 고리라 밝은 바닥에서 사라졌고, 둘레 10곳의 작은 터짐은 화면 밖이거나 냥법사와 먼 쪽) → 진한 띠 둘이 차례로 퍼지고(밝은 바탕은
    // 진한 색 · 어두운 바탕은 빛), 띠가 지나는 자리마다 기운이 솟되 냥법사 쪽 하나는 크게
    function wave(sh, sk) {
      var P = pal(sk), col = P.col, rm = (sh.r0 + sh.r1) / 2, R1 = Math.min(sh.r1 * 1.1, 11.5), R0 = Math.max(0.3, sh.r0 * 0.7), G = V(sh.x, 0.05, sh.z), gs = P.dark ? 'gadd' : 'gnorm';
      E({ sys: gs, pos: G, frame: 'shock', color: P.dark ? [P.hot, col] : [col, P.deep], size: [R0, R1], ease: 1, life: 0.55, fadeOut: 0.5, rot: 0, alpha: 1 });
      E({ sys: gs, pos: G.clone(), frame: 'ring', color: P.dark ? col : P.deep, size: [R0, R1 * 0.97], ease: 1, life: 0.5, fadeOut: 0.4, rot: 0, alpha: 1 });
      E({ sys: 'gadd', pos: G.clone(), frame: 'ring', color: 0xffffff, size: [R0 * 0.9, R1 * 0.92], ease: 1, life: 0.32, fadeOut: 0.3, rot: 0, alpha: 0.9, white: true });
      E({ sys: gs, pos: G.clone(), frame: 'ring', color: col, size: [R0 * 0.6, R1 * 0.8], ease: 1, life: 0.55, delay: 0.12, fadeOut: 0.4, rot: 0, alpha: 0.9 });
      var H = sc.heroState ? sc.heroState() : null, ha = H ? Math.atan2((H.z - sh.z) / 0.85, H.x - sh.x) : 1.5708, k = n(8);
      for (var i = 0; i < k; i++) (function (i) {
        var a = ha + i / k * 6.283 + (i ? rr(-0.2, 0.2) : 0);
        after(0.08 + (i ? 0.02 * i : 0), function () { blast(sh.x + Math.cos(a) * rm, sh.z + Math.sin(a) * rm * 0.85, i ? 0.85 : 1.35, sk, !i, i > 0 && i % 2 === 0); });
      })(i);
      if (sc.shake) sc.shake(0.18);
    }
    function sweep(sh, sk) {
      var k = 7;
      for (var j = 0; j < k; j++) (function (j) {
        after(j * 0.04, function () { var fa = sh.dir - sh.ang / 2 + sh.ang * (j + 0.5) / k, fr = sh.r * rr(0.5, 0.85); blast(sh.x + Math.cos(fa) * fr, sh.z + Math.sin(fa) * fr, 0.9, sk, false, j % 2 === 0);
          E({ sys: 'gadd', pos: V(sh.x + Math.cos(fa) * sh.r * 0.5, 0.05, sh.z + Math.sin(fa) * sh.r * 0.5), frame: 'streak', color: [0xffffff, C(sk)], size: [sh.r, sh.r], ar: 0.12, rot: -fa, life: 0.35, alpha: 0.9 }); });
      })(j);
    }
    var lastSk = null;
    function impact(z) {
      var sh = z.shape, sk = z.sk; lastSk = sk;
      if (sh.k === 'circle') blast(sh.x, sh.z, sh.r, sk, sh.r > 1.4 || z.hit >= 0.5, z.hit === 0);   // 빗나가게 둘러 떨어지는 것(비 · 소용돌이)은 가볍게
      else if (sh.k === 'line') beam(sh, sk, z.hit === 0);
      else if (sh.k === 'ring') wave(sh, sk);
      else if (sh.k === 'fan') sweep(sh, sk);
      impact3(z);
    }

    // 입체 터짐 (모양마다)
    function impact3(z) {
      if (!q3()) { if (bskOn()) impactArt(z); return; }
      var sh = z.shape, sk = z.sk, pat = sk.pat;
      if (sh.k === 'circle') {
        if (z.pool) { pillar3(sh.x, sh.z, 2.4, Math.max(0.35, sh.r * 0.45), sk, 0.9); land3(sh.x, sh.z, sh.r, sk, false); }
        else if (pat === 'meteor') land3(sh.x, sh.z, Math.max(1.2, sh.r), sk, true);
        else if (pat === 'rain' || pat === 'spiral') { if (z.hit > 0 || Math.random() < 0.5 * Math.min(1, qRaw() + 0.3)) land3(sh.x, sh.z, Math.max(0.7, sh.r), sk, false); }
        else if (pat === 'slam') { pillar3(sh.x, sh.z, 3.2, Math.max(0.45, sh.r * 0.5), sk, 0.8); land3(sh.x, sh.z, Math.max(1, sh.r), sk, true); }
        else if (pat === 'rows') pillar3(sh.x, sh.z, 2.6, Math.max(0.3, sh.r * 0.4), sk, 0.7);
        else if (pat === 'combo') { slash3(sh.x, sh.z, sh.r, sk); land3(sh.x, sh.z, Math.max(0.7, sh.r), sk, false); }
        else pillar3(sh.x, sh.z, 1.9, Math.max(0.3, sh.r * 0.4), sk, 0.6);   // 쫓아옴·십자 끝 등
      } else if (sh.k === 'line') {
        if (physical(sk)) {   // 바위·가시: 지나간 길을 따라 가시가 차례로 솟음
          var dx = sh.x2 - sh.x1, dz = sh.z2 - sh.z1, L = Math.sqrt(dx * dx + dz * dz) || 1, n = Math.max(3, Math.min(7, Math.round(L / 1.2)));
          for (var i = 0; i < n; i++) (function (i) { after(i * 0.045, function () { var t = (i + 0.5) / n; pillar3(sh.x1 + dx * t, sh.z1 + dz * t, 1.5, 0.3, sk, 0.6); }); })(i);
        } else beam3(V(sh.x1, 0.5, sh.z1), V(sh.x2, 0.5, sh.z2), sk, Math.max(0.14, sh.w * 0.22), 0.42);
      } else if (sh.k === 'ring') wall3(sh, sk);
      else if (sh.k === 'fan') [-1, 0, 1].forEach(function (j, ix) { after(ix * 0.03, function () { var fa = sh.dir + j * sh.ang * 0.32; beam3(V(sh.x, 0.8, sh.z), V(sh.x + Math.cos(fa) * sh.r, 0.35, sh.z + Math.sin(fa) * sh.r), sk, 0.13, 0.4); }); });
    }

    // ---------- 냥법사가 맞음 / 피함 ----------
    function hurt(big) {
      if (sc.hitStop) sc.hitStop(big ? 0.09 : 0.05);
      if (sc.shake) sc.shake(big ? 0.35 : 0.2);
      if (sc.flash) sc.flash('rgba(255,30,50,0.34)', big ? 0.3 : 0.2);
      var c = sc.heroCenter();
      // (12/10, 형: 나에게 공격한다는 느낌) 맞으면 냥법사 몸에서 그 보스 기운이 작게 터짐
      if (lastSk && bskOn()) { playArt(artFam(lastSk), 'hit', lastSk, V(c.x, 0.02, c.z + 0.05), big ? 1.6 : 1.2, 0.5); E({ pos: c.clone(), frame: 'flare', color: [0xffffff, pal(lastSk).col], size: [2, 0.3], ease: 1, life: 0.18 }); }
      E({ pos: c, frame: 'flare', color: [0xffffff, 0xff3a4a], size: [1.6, 0.3], ease: 1, life: 0.2 });
      for (var i = 0; i < n(8); i++) { var a = rr(0, 6.283); E({ pos: c.clone(), vel: V(Math.cos(a) * 3, rr(1, 3), Math.sin(a) * 3), frame: 'dot', color: [0xffffff, 0xff4a5a], size: [0.16, 0.03], life: 0.4, grav: 5 }); }
    }
    function dodge() {
      var c = sc.heroCenter();
      E({ pos: c, frame: 'ring', color: [0xffffff, 0xbfefff], size: [0.4, 1.8], ease: 1, life: 0.3, rot: 0, alpha: 0.8 });
      for (var i = 0; i < n(6); i++) { var a = rr(0, 6.283); E({ pos: c.clone().add(V(Math.cos(a) * 0.4, rr(-0.3, 0.5), Math.sin(a) * 0.4)), vel: V(Math.cos(a) * 1.2, rr(0.5, 1.8), Math.sin(a) * 1.2), frame: 'star', color: [0xffffff, 0xfff4c0], size: [0.22, 0.04], life: 0.5, spin: rr(-4, 4) }); }
    }

    // ---------- 격파: 보스를 이긴 순간 ----------
    function defeat(mob, set, region) {
      if (!mob) return;
      var sk = set && set.skills && set.skills[0] || { motif: 'star', col: 0xffe08a }, p = sc.mobPos ? sc.mobPos(mob) : V(mob.x, 1, mob.z), m = M(sk);
      if (sc.flash) sc.flash('rgba(255,255,255,0.5)', 0.4);
      if (sc.shake) sc.shake(region ? 0.55 : 0.4);
      if (sc.hitStop) sc.hitStop(0.12);
      if (!playArt(artFam(sk), 'hit', sk, V(mob.x, 0.02, mob.z), region ? 7 : 5.5, 1.3, 0, 'keep')) {
      sprite({ motif: sk.motif, pos: p.clone(), s0: 1, s1: region ? 9 : 7, life: 1.0, spin: 0.8, sk: sk, a: 0.85, depth: false, noShade: true });
      sprite({ motif: sk.motif, pos: p.clone(), s0: 0.5, s1: region ? 6 : 5, life: 0.8, spin: -1.6, col: C(sk), a: 0.9, depth: false, noShade: true }); }
      E({ sys: 'gadd', pos: V(mob.x, 0.05, mob.z), frame: 'shock', color: [0xffffff, C(sk)], size: [0.5, region ? 10 : 8], ease: 1, life: 0.8, fadeOut: 0.4, rot: 0, alpha: 1 });
      E({ sys: 'gadd', pos: V(mob.x, 0.05, mob.z), frame: 'ring', color: C(sk), size: [0.3, region ? 7 : 6], ease: 1, life: 1.0, fadeOut: 0.5, rot: 0, alpha: 0.9 });
      E({ pos: p.clone(), frame: 'flare', color: [0xffffff, C(sk)], size: [6, 1], ease: 1, life: 0.35, spin: 1 });
      E({ pos: V(mob.x, 3, mob.z), frame: 'streak', color: [0xffffff, C(sk)], size: [7, 8], ar: 0.3, rot: 1.5708, life: 0.6, fadeOut: 0.6, alpha: 0.9 });
      for (var i = 0; i < n(region ? 46 : 32); i++) {
        var a = Math.random() * 6.283, sp = rr(2.5, 7);
        E({ pos: p.clone(), vel: V(Math.cos(a) * sp, rr(2, 8), Math.sin(a) * sp), frame: pick(m.f.concat(['star', 'glow'])), color: m.c.concat([C(sk), 0xffffff]),
          size: [rr(0.25, 0.5), 0.05], life: rr(0.7, 1.3), grav: 6, drag: 1.1, spin: rr(-6, 6), stretch: 0.05, fadeOut: 0.35 });
      }
      if (sc.light) sc.light(p, C(sk), 3, 0.8);
    }

    function tick(dt) { tickLater(dt); tickFlyers(dt); tickSprites(dt); tickOrbs(dt); tick3(dt); drawBsk(dt); }
    // 싸움이 끝나면 아직 오는 중인 공격은 거둠 (이미 터진 그림 · 격파 연출은 마저 사라지게 둠)
    function cancel() { orbs.length = 0; later.length = 0; flyers.forEach(function (f) { if (f.it) kill(f.it); }); flyers.length = 0; kill3(true); }
    function clear() { spr.slice().forEach(kill); flyers.length = 0; later.length = 0; orbs.length = 0; kill3(); clearBsk(); }
    return { cancel: cancel, warm: warm, windup: windup, incoming: incoming, impact: impact, hurt: hurt, dodge: dodge, defeat: defeat, tick: tick, clear: clear,
      // 시험용
      count: function () { return { sprites: spr.length, flyers: flyers.length, live3: live3.length }; }, p3: function () { return P3; } };
  }
  CW.createBossFx = createBossFx;
})(this);

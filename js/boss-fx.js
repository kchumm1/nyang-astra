// 보스 스킬 화려하게 (2026-12-05, 형: 보스 스킬 쓰는 게 우리 스킬들처럼 화려하게, 보스 깨는 맛 나게 — 마법진 빼고, 스킬 이름도 빼고).
// js/boss-fight.js 가 부름: 준비 동작(보스가 기운을 모음) → 모양마다 날아오는 공격(떨어짐 · 빔 · 충격파 · 휩쓸기 · 부글거림) →
// 터짐(기운 그림 art/bfx-<기운>.webp, 로컬 ComfyUI로 그림, tools/comfyui/boss-fx.cjs) → 맞으면 묵직하게, 피하면 반짝 → 격파 연출.
// 효과 수는 게임의 품질(vfx.quality: 설정 × 버벅일 때 줄임)을 따르고, 그림은 한 번에 최대 CAP 장.
(function (root) {
  var CW = root.CW = root.CW || {};
  function createBossFx(sc, fx) {
    var T = sc.THREE || root.THREE, scene = sc.scene, vx = fx.vfx;
    var E = function (o) { if (vx) vx.emit(o); };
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

    // ---------- 기운 그림 (빛처럼 더해 그리는 판, 카메라를 봄) ----------
    var TEXS = {}, TEXB = {}, CAP = 24, spr = [];
    // 밝은 지역용: 그림의 옅은(반투명) 부분을 진하게 — 빛으로 더할 때는 옅어도 보였지만 진한 색으로 덮어 그리면 흐릿했음
    function solidTex(img) {
      try {
        var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        var g = c.getContext('2d'); g.drawImage(img, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height), p = d.data;
        for (var i = 3; i < p.length; i += 4) { var a = p[i] / 255; p[i] = a < 0.03 ? 0 : Math.round(255 * Math.min(1, Math.pow(a, 0.55) * 1.15)); }
        g.putImageData(d, 0, 0);
        var t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
      } catch (e) { return null; }
    }
    function tex(motif, solid) {
      if (TEXS[motif] !== undefined) return solid ? TEXB[motif] || TEXS[motif] : TEXS[motif];
      TEXS[motif] = null;
      if (T.TextureLoader) new T.TextureLoader().load((CW.ART_BASE || 'art/') + 'bfx-' + motif + '.webp', function (t) {
        t.generateMipmaps = false; t.minFilter = T.LinearFilter; TEXS[motif] = t; TEXB[motif] = t.image ? solidTex(t.image) : null;
        try { if (sc.renderer && sc.renderer.initTexture) { sc.renderer.initTexture(t); if (TEXB[motif]) sc.renderer.initTexture(TEXB[motif]); } } catch (e) { }
      }, undefined, function () { });
      return null;
    }
    function warm(set) { if (set && set.skills) set.skills.forEach(function (s) { tex(s.motif); }); }
    // o: { motif, pos, s0, s1 (크기), life, spin, col (곱하는 색), a (진하기), move (초당 이동), fade }
    // 밝은 지역(풀밭·사막·눈 — fx.setBright)에서는 빛을 더하면 하얗게 날아가 안 보였음 (형 12/06 「보스 스킬이 안 보인다」):
    // 우리 스킬처럼 진한 색으로 그리고, 뒤에 어두운 그림자 판을 깔아 바탕과 갈라 보이게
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
      var t = tex(o.motif, true); if (!t) return null;
      if (spr.length >= CAP) kill(spr[0]);
      var rot = rr(0, 6.283), dt = o.depth !== false && !o.front, pl = true;
      var col = o.col === undefined ? 0xffffff : o.col;
      if (pl && (o.dark !== undefined || col !== 0xffffff)) col = vivid(o.dark !== undefined ? o.dark : col);
      var m = new T.SpriteMaterial({ map: t, color: col, blending: T.NormalBlending, transparent: true, depthWrite: false, depthTest: dt, opacity: 0 });
      var s = new T.Sprite(m); s.position.copy(o.pos); s.renderOrder = 8; m.rotation = rot; scene.add(s);
      var it = { s: s, o: o, t: 0, sh: null, pl: pl };
      if (!o.noShade || pl) {   // 그림자 판: 같은 그림을 기운 색의 아주 어두운 색으로, 조금 크게 (옅은 바탕에서는 큰 터짐에도 깜)
        var dm = new T.SpriteMaterial({ map: t, color: darken(o.dark !== undefined ? o.dark : (o.col === undefined ? 0x404040 : o.col), pl ? 0.08 : 0.16), blending: T.NormalBlending, transparent: true, depthWrite: false, depthTest: dt, opacity: 0 });
        it.sh = new T.Sprite(dm); it.sh.position.copy(o.pos); it.sh.renderOrder = 7; dm.rotation = rot; scene.add(it.sh);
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
        if (it.sh) { var sk2 = it.pl ? 1.28 : 1.18; it.sh.position.copy(it.s.position); it.sh.scale.set(sz * sk2, sz * sk2, 1); it.sh.material.rotation = it.s.material.rotation; it.sh.material.opacity = a * (it.pl ? 0.95 : 0.75); }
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
          if (f.acc > 0.025) { f.acc = 0; E({ pos: p, frame: 'glow', color: [0xffffff, f.col], size: [f.r * 2.2, 0.2], life: 0.42, alpha: 0.95 }); E({ pos: p.clone().add(V(rr(-0.3, 0.3), 0.2, rr(-0.3, 0.3))), vel: V(rr(-1, 1), 2.2, rr(-1, 1)), frame: pick(f.m.f), color: f.m.c.concat([f.col]), size: [0.5, 0.08], life: 0.5, spin: rr(-4, 4) }); }
        } else if (f.kind === 'dash') {
          var dp = V(f.x0 + (f.x - f.x0) * k, 0.55, f.z0 + (f.z - f.z0) * k);
          if (f.it) f.it.s.position.copy(dp);
          if (f.acc > 0.02) { f.acc = 0; E({ pos: dp, frame: 'glow', color: [0xffffff, f.col], size: [2.4, 0.3], life: 0.42, alpha: 0.95 }); E({ sys: 'gadd', pos: V(dp.x, 0.05, dp.z), frame: 'glow', color: f.col, size: [2, 0.6], life: 0.8, alpha: 0.85 });
            E({ pos: dp.clone(), vel: V(rr(-1.5, 1.5), rr(1, 3), rr(-1.5, 1.5)), frame: pick(f.m.f), color: f.m.c.concat([f.col]), size: [0.5, 0.08], life: 0.5, spin: rr(-4, 4), grav: 4 }); }
        } else if (f.kind === 'bubble') {
          if (f.acc > 0.06) { f.acc = 0; var a = rr(0, 6.283), r = rr(0, f.r); E({ sys: 'gadd', pos: V(f.x + Math.cos(a) * r, 0.05, f.z + Math.sin(a) * r * 0.85), frame: 'glow', color: f.col, size: [0.1, 0.5 + 0.5 * k], life: 0.3, alpha: 0.7 });
            E({ pos: V(f.x + Math.cos(a) * r, 0.05, f.z + Math.sin(a) * r * 0.85), vel: V(0, rr(1, 2.5) * (0.5 + k), 0), frame: pick(f.m.f), color: f.m.c.concat([f.col]), size: [0.2, 0.05], life: 0.4, spin: rr(-3, 3) }); }
        } else if (f.kind === 'gather') {
          if (f.acc > 0.018) { f.acc = 0; var g = rr(0, 6.283), gr = rr(1.8, 3.0), from = V(f.x + Math.cos(g) * gr, rr(0.3, 2.2), f.z + Math.sin(g) * gr * 0.8), to = V(f.x, f.h, f.z);
            E({ pos: from, vel: to.clone().sub(from).multiplyScalar(1 / 0.32), frame: pick(f.m.f), color: f.m.c.concat([f.col]), size: [0.42, 0.08], life: 0.32, spin: rr(-5, 5), stretch: 0.05 });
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
      mob.flash = Math.max(mob.flash || 0, 0.35);
      flyers.push({ kind: 'gather', x: mob.x, z: mob.z, h: cy, dur: hold, t: 0, acc: 0, m: m, col: sk.col });
      var orb = V(mob.x, top.y * 0.75, mob.z + 0.6);   // 보스 머리 앞: 여기서 공격이 출발함 (orbOf)
      orbs.push({ mob: mob, p: orb, t: hold + 0.1 });
      sprite({ motif: sk.motif, pos: orb.clone(), s0: 0.6, s1: 3.4, life: hold + 0.15, spin: 3, col: tint(sk), dark: sk.col, a: 1, fast: 1.1, fade: 0.25, front: true });
      for (var pk = 0; pk < hold - 0.05; pk += 0.3) after(pk, function () { if (mob.alive) E({ pos: orb.clone(), frame: 'ring', color: [0xffffff, sk.col], size: [3.6, 0.6], ease: 1, life: 0.3, rot: 0, alpha: 0.9 }); });
      E({ sys: 'gadd', pos: V(mob.x, 0.04, mob.z), frame: 'glow', color: sk.col, size: [2, 4.2], life: hold + 0.3, fadeIn: 0.15, fadeOut: 0.3, alpha: 0.75 });
      E({ pos: V(mob.x, cy, mob.z), frame: 'glow', color: [sk.col, 0xffffff], size: [0.4, 2.6], ease: 1, life: dur, fadeOut: 0.15, alpha: 1 });
      E({ pos: V(mob.x, cy, mob.z), frame: 'glow', color: [0xffffff, sk.col], size: [0.2, 1.3], ease: 1, life: dur, fadeOut: 0.1, alpha: 1 });
      E({ pos: V(mob.x, cy, mob.z), frame: 'ring', color: sk.col, size: [3.4, 0.4], ease: 1, life: dur, fadeOut: 0.2, alpha: 0.9 });   // 바깥에서 안으로 조여드는 고리
      if (sc.light) sc.light(V(mob.x, cy, mob.z), sk.col, 1.6, hold + 0.3);
      after(hold, function () { if (!mob.alive) return; mob.flash = Math.max(mob.flash || 0, 0.5);
        E({ pos: orb.clone(), frame: 'flare', color: [0xffffff, sk.col], size: [4.4, 0.5], ease: 1, life: 0.3, spin: 2 });
        E({ pos: orb.clone(), frame: 'shock', color: [0xffffff, sk.col], size: [0.5, 4], ease: 1, life: 0.4, alpha: 0.95 }); if (sc.shake) sc.shake(0.12); });   // 펴면서 내뿜음
    }

    var orbs = [];
    function orbOf(mob) { for (var i = orbs.length - 1; i >= 0; i--) if (orbs[i].mob === mob) return orbs[i].p; return null; }
    function tickOrbs(dt) { for (var i = orbs.length - 1; i >= 0; i--) { orbs[i].t -= dt; if (orbs[i].t < -1.5) orbs.splice(i, 1); } }

    // ---------- 예고가 시작될 때: 무엇이 날아올지 ----------
    // z: { shape, warn, sk }, mob: 보스
    function incoming(z, mob) {
      var sh = z.shape, sk = z.sk, m = M(sk);
      if (sh.k === 'line' && z.hit > 0) {   // 빔: 기운 덩어리가 보스 쪽 끝에서 반대쪽 끝까지 내달림 (예고가 다 차는 순간 끝에 닿음)
        var run = Math.min(z.warn, 0.32);
        after(Math.max(0, z.warn - run), function () {
          var it = sprite({ motif: sk.motif, pos: V(sh.x1, 0.7, sh.z1), s0: 2.4, s1: 3.2, life: run + 0.05, spin: 8, col: tint(sk), dark: sk.col, fast: 6, fade: 0.3, front: true });
          flyers.push({ kind: 'dash', x0: sh.x1, z0: sh.z1, x: sh.x2, z: sh.z2, dur: run, t: 0, acc: 0, it: it, m: m, col: sk.col });
        });
        return;
      }
      if (sh.k === 'fan' && z.hit > 0) {   // 부채꼴 숨결: 보스 쪽에서 부채꼴 끝으로 기운 덩어리 셋이 뿜어져 나감 (12/06, 형: 뭐가 뭔지 모르겠다)
        var frun = Math.min(z.warn, 0.4);
        after(Math.max(0, z.warn - frun), function () {
          [-1, 0, 1].forEach(function (j) {
            var fa = sh.dir + j * sh.ang * 0.3, ex = sh.x + Math.cos(fa) * sh.r * 0.85, ez = sh.z + Math.sin(fa) * sh.r * 0.85;
            var it = sprite({ motif: sk.motif, pos: V(sh.x, 0.8, sh.z), s0: 1.8, s1: 3, life: frun + 0.05, spin: 6, col: tint(sk), dark: sk.col, fast: 3, fade: 0.3, front: true });
            flyers.push({ kind: 'dash', x0: sh.x, z0: sh.z, x: ex, z: ez, dur: frun, t: 0, acc: 0, it: it, m: m, col: sk.col });
          });
        });
        return;
      }
      if (sh.k === 'ring' && z.hit > 0) {   // 고리: 보스 둘레에서 기운이 부풀어 오름
        after(Math.max(0, z.warn - 0.35), function () {
          sprite({ motif: sk.motif, pos: V(sh.x, 0.9, sh.z + 0.3), s0: 1, s1: Math.min(5, 2 + sh.r0 * 1.4), life: 0.55, spin: 3, col: tint(sk), dark: sk.col, fast: 2, front: true });
        });
        return;
      }
      if (sh.k === 'circle') {
        if (z.pool) { flyers.push({ kind: 'bubble', x: sh.x, z: sh.z, r: sh.r, dur: z.warn, t: 0, acc: 0, m: m, col: sk.col }); return; }
        var sky = /meteor|rain|spiral/.test(sk.pat) || !mob, fall = Math.min(z.warn, sky ? 0.5 + sh.r * 0.1 : 0.6), top = mob && sc.mobTop ? sc.mobTop(mob) : null;
        after(Math.max(0, z.warn - fall), function () {
          var ob = !sky && orbOf(mob), x0 = sky ? sh.x + rr(-1, 1) : ob ? ob.x : mob.x, z0 = sky ? sh.z - 1.2 : ob ? ob.z : mob.z, y0 = sky ? 3.6 + sh.r * 0.4 : ob ? ob.y : (top ? top.y * 0.55 : 1.2);
          var it = sprite({ motif: sk.motif, pos: V(x0, y0, z0), s0: 1.8 + sh.r * 0.8, s1: 2.2 + sh.r * 0.9, life: fall + 0.05, spin: 5, col: tint(sk), dark: sk.col, fast: 6, fade: 0.3, front: true });
          flyers.push({ kind: 'fall', x: sh.x, z: sh.z, x0: x0, y0: y0, z0: z0, sky: sky, arc: sky ? 0 : 1.6, r: 0.5 + sh.r * 0.35, dur: fall, t: 0, acc: 0, it: it, m: m, col: sk.col });
        });
      }
    }

    // ---------- 터짐 ----------
    function blast(x, z, r, sk, big, lite) {   // lite: 여러 개가 한꺼번에 터지는 조각 (빛기둥 · 조명 없이, 알갱이 반)
      var m = M(sk), col = sk.col, G = V(x, 0.04, z), up = V(x, Math.min(1.2, 0.35 + r * 0.3), z);
      sprite({ motif: sk.motif, pos: up, s0: r * 0.6, s1: Math.max(lite ? 2 : 2.8, Math.min(6.5, r * (big ? 3.1 : 2.9))), life: big ? 0.95 : 0.75, spin: rr(-1.5, 1.5), col: tint(sk), dark: sk.col });
      if (big) sprite({ motif: sk.motif, pos: up.clone().add(V(0, 0.1, 0)), s0: r * 0.3, s1: Math.min(4, r * 1.6), life: 0.45, spin: rr(-3, 3), col: col, a: 0.6, noShade: true });
      E({ sys: 'gadd', pos: G, frame: 'shock', color: col, size: [r * 0.3, Math.min(r * 1.5, 7)], ease: 1, life: 0.5, fadeOut: 0.3, rot: 0, alpha: 0.95 });
      E({ sys: 'gadd', pos: G, frame: 'glow', color: col, size: [Math.min(r * 1.8, 4.5), Math.min(r * 2.4, 5.5)], life: lite ? 0.7 : 1.3, fadeOut: 0.55, alpha: 0.85 });   // 바닥에 남는 자국
      E({ pos: V(x, 0.6, z), frame: 'flare', color: [0xffffff, col], size: [Math.min(2.4 * r, 4.5), Math.min(0.7 * r, 1.2)], ease: 1, life: 0.22, spin: rr(-2, 2) });
      // 빛기둥
      if (!lite) E({ pos: V(x, 1.4 + r * 0.4, z), frame: 'streak', color: [0xffffff, col], size: [2.6 + r, 3 + r * 1.2], ar: 0.18 + r * 0.05, rot: 1.5708, life: 0.32, fadeOut: 0.6, alpha: 0.85 });
      var k = n(((big ? 22 : 12) + r * 3) * (lite ? 0.45 : 1));
      for (var i = 0; i < k; i++) {
        var a = Math.random() * 6.283, sp = rr(1.5, 4.2) * Math.min(1.8, 0.6 + r * 0.45);
        E({ pos: V(x + Math.cos(a) * r * 0.3, rr(0.1, 0.6), z + Math.sin(a) * r * 0.3), vel: V(Math.cos(a) * sp, rr(2, 5.5), Math.sin(a) * sp), frame: pick(m.f), color: m.c.concat([col]),
          size: [rr(0.32, 0.6), 0.05], life: rr(0.6, 1.0), grav: 7, drag: 1.4, spin: rr(-5, 5), stretch: 0.06, fadeOut: 0.3 });
      }
      if (!lite && sc.light) sc.light(V(x, 0.8, z), col, big ? 2.2 : 1.4, 0.4);
      if (sc.shake) sc.shake(lite ? 0.03 : big ? 0.22 : 0.08 + r * 0.03);
    }
    // 빔: 보스 쪽에서 끝까지 그어지고 길을 따라 터짐
    function beam(sh, sk) {
      var dx = sh.x2 - sh.x1, dz = sh.z2 - sh.z1, L = Math.sqrt(dx * dx + dz * dz) || 1, col = sk.col, k = Math.max(3, Math.min(7, Math.round(L / 1.4)));
      var ang = -Math.atan2(dz, dx);
      E({ sys: 'gadd', pos: V((sh.x1 + sh.x2) / 2, 0.05, (sh.z1 + sh.z2) / 2), frame: 'streak', color: [0xffffff, col], size: [L, L], ar: sh.w / L * 1.6, rot: ang, life: 0.45, fadeOut: 0.5, alpha: 1 });
      E({ sys: 'gadd', pos: V((sh.x1 + sh.x2) / 2, 0.06, (sh.z1 + sh.z2) / 2), frame: 'glow', color: col, size: [L * 0.6, L * 0.6], ar: sh.w / L * 2.4, rot: ang, life: 0.5, alpha: 0.7 });
      for (var i = 0; i < k; i++) (function (i) {
        after(i * 0.035, function () { var t = (i + 0.5) / k; blast(sh.x1 + dx * t, sh.z1 + dz * t, sh.w * 0.55, sk, false, i % 2 === 1); });
      })(i);
    }
    function wave(sh, sk) {
      var col = sk.col, rm = (sh.r0 + sh.r1) / 2, k = n(10);
      E({ sys: 'gadd', pos: V(sh.x, 0.05, sh.z), frame: 'shock', color: [0xffffff, col], size: [Math.max(0.3, sh.r0 * 0.6), Math.min(sh.r1 * 1.05, 11)], ease: 1, life: 0.55, fadeOut: 0.35, rot: 0, alpha: 1 });
      E({ sys: 'gadd', pos: V(sh.x, 0.05, sh.z), frame: 'ring', color: col, size: [Math.max(0.3, sh.r0), Math.min(sh.r1 * 1.15, 12)], ease: 1, life: 0.65, fadeOut: 0.4, rot: 0, alpha: 0.9 });
      for (var i = 0; i < k; i++) { var a = i / k * 6.283; (function (a, i) { after(i * 0.018, function () { blast(sh.x + Math.cos(a) * rm, sh.z + Math.sin(a) * rm * 0.85, 0.9, sk, false, i % 2 === 1); }); })(a, i); }
    }
    function sweep(sh, sk) {
      var k = 7;
      for (var j = 0; j < k; j++) (function (j) {
        after(j * 0.04, function () { var fa = sh.dir - sh.ang / 2 + sh.ang * (j + 0.5) / k, fr = sh.r * rr(0.5, 0.85); blast(sh.x + Math.cos(fa) * fr, sh.z + Math.sin(fa) * fr, 0.9, sk, false, j % 2 === 0);
          E({ sys: 'gadd', pos: V(sh.x + Math.cos(fa) * sh.r * 0.5, 0.05, sh.z + Math.sin(fa) * sh.r * 0.5), frame: 'streak', color: [0xffffff, sk.col], size: [sh.r, sh.r], ar: 0.12, rot: -fa, life: 0.35, alpha: 0.9 }); });
      })(j);
    }
    function impact(z) {
      var sh = z.shape, sk = z.sk;
      if (sh.k === 'circle') blast(sh.x, sh.z, sh.r, sk, sh.r > 1.4 || z.hit >= 0.5, z.hit === 0);   // 빗나가게 둘러 떨어지는 것(비 · 소용돌이)은 가볍게
      else if (sh.k === 'line') beam(sh, sk);
      else if (sh.k === 'ring') wave(sh, sk);
      else if (sh.k === 'fan') sweep(sh, sk);
    }

    // ---------- 냥법사가 맞음 / 피함 ----------
    function hurt(big) {
      if (sc.hitStop) sc.hitStop(big ? 0.09 : 0.05);
      if (sc.shake) sc.shake(big ? 0.35 : 0.2);
      if (sc.flash) sc.flash('rgba(255,30,50,0.34)', big ? 0.3 : 0.2);
      var c = sc.heroCenter();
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
      sprite({ motif: sk.motif, pos: p.clone(), s0: 1, s1: region ? 9 : 7, life: 1.0, spin: 0.8, col: tint(sk), a: 0.85, depth: false, noShade: true });
      sprite({ motif: sk.motif, pos: p.clone(), s0: 0.5, s1: region ? 6 : 5, life: 0.8, spin: -1.6, col: sk.col, a: 0.9, depth: false, noShade: true });
      E({ sys: 'gadd', pos: V(mob.x, 0.05, mob.z), frame: 'shock', color: [0xffffff, sk.col], size: [0.5, region ? 10 : 8], ease: 1, life: 0.8, fadeOut: 0.4, rot: 0, alpha: 1 });
      E({ sys: 'gadd', pos: V(mob.x, 0.05, mob.z), frame: 'ring', color: sk.col, size: [0.3, region ? 7 : 6], ease: 1, life: 1.0, fadeOut: 0.5, rot: 0, alpha: 0.9 });
      E({ pos: p.clone(), frame: 'flare', color: [0xffffff, sk.col], size: [6, 1], ease: 1, life: 0.35, spin: 1 });
      E({ pos: V(mob.x, 3, mob.z), frame: 'streak', color: [0xffffff, sk.col], size: [7, 8], ar: 0.3, rot: 1.5708, life: 0.6, fadeOut: 0.6, alpha: 0.9 });
      for (var i = 0; i < n(region ? 46 : 32); i++) {
        var a = Math.random() * 6.283, sp = rr(2.5, 7);
        E({ pos: p.clone(), vel: V(Math.cos(a) * sp, rr(2, 8), Math.sin(a) * sp), frame: pick(m.f.concat(['star', 'glow'])), color: m.c.concat([sk.col, 0xffffff]),
          size: [rr(0.25, 0.5), 0.05], life: rr(0.7, 1.3), grav: 6, drag: 1.1, spin: rr(-6, 6), stretch: 0.05, fadeOut: 0.35 });
      }
      if (sc.light) sc.light(p, sk.col, 3, 0.8);
    }

    function tick(dt) { tickLater(dt); tickFlyers(dt); tickSprites(dt); tickOrbs(dt); }
    // 싸움이 끝나면 아직 오는 중인 공격은 거둠 (이미 터진 그림 · 격파 연출은 마저 사라지게 둠)
    function cancel() { orbs.length = 0; later.length = 0; flyers.forEach(function (f) { if (f.it) kill(f.it); }); flyers.length = 0; }
    function clear() { spr.slice().forEach(kill); flyers.length = 0; later.length = 0; orbs.length = 0; }
    return { cancel: cancel, warm: warm, windup: windup, incoming: incoming, impact: impact, hurt: hurt, dodge: dodge, defeat: defeat, tick: tick, clear: clear,
      // 시험용
      count: function () { return { sprites: spr.length, flyers: flyers.length }; } };
  }
  CW.createBossFx = createBossFx;
})(this);

// 보스 스킬 싸움 (2026-12-05, 형: 체력 넣고 보스마다 스킬 — 던전 보스·월드 보스도): 표와 모양은 js/boss-skills.js, 여기는
// 화면 쪽 — 바닥의 빨간 예고(차오름) → 터짐(보스 기운의 입자) → 냥법사가 그 안이면 체력이 깎임, 머리 위 체력 막대.
// js/main.js 가 보스전(스테이지 보스 · 던전 골렘 · 겨울 눈사람 · 월드 보스) 동안 start / tick / stop 을 부름.
(function (root) {
  var CW = root.CW = root.CW || {};
  function createBossFight(sc, fx, opts) {
    var T = sc.THREE || root.THREE, scene = sc.scene, vx = fx.vfx;
    opts = opts || {};
    var E = function (o) { if (vx) vx.emit(o); };
    function V(x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); }
    function rr(a, b) { return a + Math.random() * (b - a); }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

    // ---------- 예고 그림 (바닥에 눕힌 판) ----------
    function canvasTex(draw) {
      var c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d'));
      var t = new T.CanvasTexture(c); t.needsUpdate = true; return t;
    }
    var TEX = {
      // 테두리가 진한 원 (안은 옅게)
      disc: canvasTex(function (g) { var r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,0.22)'); r.addColorStop(0.82, 'rgba(255,255,255,0.32)'); r.addColorStop(0.9, 'rgba(255,255,255,1)'); r.addColorStop(0.97, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
      fill: canvasTex(function (g) { var r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,0.75)'); r.addColorStop(0.9, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
      // 긴 띠: 양 옆 테두리가 진함
      rect: canvasTex(function (g) { var l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.06, 'rgba(255,255,255,1)'); l.addColorStop(0.14, 'rgba(255,255,255,0.3)'); l.addColorStop(0.86, 'rgba(255,255,255,0.3)'); l.addColorStop(0.94, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); }),
      rfill: canvasTex(function (g) { var l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.1, 'rgba(255,255,255,0.7)'); l.addColorStop(0.9, 'rgba(255,255,255,0.7)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); })
    };
    var WARN = 0xff2a3a, Y = 0.045;
    // 옅은 바탕(밝은 지역 · 겨울 테마의 눈, 2026-12-07)에서는 예고를 진한 빨강으로 더 짙게 — 하얀 바닥 위 옅은 분홍은 잘 안 보였음
    function paleBg() { var v = fx.vfx; return !!((v && v.isBright && v.isBright()) || document.documentElement.classList.contains('tw')); }
    function mat(tex, op) { var p = paleBg(); return new T.MeshBasicMaterial({ map: tex || null, color: p ? 0xd0001c : WARN, transparent: true, opacity: p ? Math.min(1, op * 1.35) : op, depthWrite: false, side: T.DoubleSide }); }
    var PLANE = new T.PlaneGeometry(1, 1);
    function lay(mesh) { mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 3; mesh.position.y = Y; scene.add(mesh); return mesh; }
    // 한 예고: 테두리(out)와 차오르는 속(fill); 보스 쪽에서 냥법사 쪽으로 차오름
    function warnShape(sh) {
      var g = { out: null, fill: null, sh: sh, extra: [] };
      if (sh.k === 'circle') {
        g.out = lay(new T.Mesh(PLANE, mat(TEX.disc, 0.85))); g.out.position.set(sh.x, Y, sh.z); g.out.scale.set(sh.r * 2, sh.r * 2, 1);
        g.fill = lay(new T.Mesh(PLANE, mat(TEX.fill, 0.42))); g.fill.position.set(sh.x, Y + 0.002, sh.z); g.fill.scale.set(0.01, 0.01, 1);
        g.grow = function (f) { g.fill.scale.set(sh.r * 2 * f, sh.r * 2 * f, 1); };
      } else if (sh.k === 'line') {
        var dx = sh.x2 - sh.x1, dz = sh.z2 - sh.z1, L = Math.sqrt(dx * dx + dz * dz) || 0.01, ang = Math.atan2(dz, dx);
        g.out = lay(new T.Mesh(PLANE, mat(TEX.rect, 0.8))); g.out.position.set((sh.x1 + sh.x2) / 2, Y, (sh.z1 + sh.z2) / 2); g.out.rotation.z = -ang; g.out.scale.set(L, sh.w, 1);
        g.fill = lay(new T.Mesh(PLANE, mat(TEX.rfill, 0.4))); g.fill.rotation.z = -ang;
        g.grow = function (f) { var l = Math.max(0.01, L * f); g.fill.scale.set(l, sh.w, 1); g.fill.position.set(sh.x1 + dx / L * l / 2, Y + 0.002, sh.z1 + dz / L * l / 2); };
      } else if (sh.k === 'ring') {
        g.out = lay(new T.Mesh(new T.RingGeometry(Math.max(0.01, sh.r0), sh.r1, 64), mat(null, 0.22))); g.out.position.set(sh.x, Y, sh.z); g.own = true;
        var e1 = lay(new T.Mesh(new T.RingGeometry(Math.max(0.01, sh.r1 - 0.06), sh.r1, 64), mat(null, 0.95))), e0 = sh.r0 > 0.1 ? lay(new T.Mesh(new T.RingGeometry(sh.r0, sh.r0 + 0.06, 64), mat(null, 0.95))) : null;
        e1.position.set(sh.x, Y + 0.002, sh.z); if (e0) { e0.position.set(sh.x, Y + 0.002, sh.z); g.extra.push(e0); } g.extra.push(e1);
        g.grow = function (f) { g.out.material.opacity = 0.18 + 0.4 * f; };
      } else if (sh.k === 'fan') {
        // 판을 눕히면 판의 각도 a 는 바닥에서 -a: 부채의 시작을 -(dir + ang/2) 로
        var geo = new T.CircleGeometry(sh.r, 32, -(sh.dir + sh.ang / 2), sh.ang);
        g.out = lay(new T.Mesh(geo, mat(null, 0.2))); g.out.position.set(sh.x, Y, sh.z); g.own = true;
        g.fill = lay(new T.Mesh(geo, mat(null, 0.32))); g.fill.position.set(sh.x, Y + 0.002, sh.z); g.fill.scale.set(0.01, 0.01, 1);
        var edge = lay(new T.Mesh(new T.RingGeometry(sh.r - 0.07, sh.r, 32, 1, -(sh.dir + sh.ang / 2), sh.ang), mat(null, 0.95))); edge.position.set(sh.x, Y + 0.003, sh.z); g.extra.push(edge);
        g.grow = function (f) { g.fill.scale.set(f, f, 1); };
      }
      return g;
    }
    function dropShape(g) {
      [g.out, g.fill].concat(g.extra).forEach(function (m) {
        if (!m) return; scene.remove(m); if (m.material) m.material.dispose(); if (m.geometry && m.geometry !== PLANE) m.geometry.dispose();
      });
    }

    // ---------- 터짐 · 준비 동작 · 격파: js/boss-fx.js (2026-12-05, 형: 우리 스킬처럼 화려하게) ----------
    var bfx = CW.createBossFx ? CW.createBossFx(sc, fx) : null;

    // ---------- 냥법사 체력 막대 (머리 위) ----------
    var bar = null;
    function barEl() {
      if (bar) return bar;
      var ov = document.getElementById('ov'); if (!ov) return null;
      bar = document.createElement('div'); bar.className = 'herohp'; bar.innerHTML = '<i></i><b></b>'; bar.hidden = true; ov.appendChild(bar);
      return bar;
    }
    function drawBar(hp, max, hurt) {
      var b = barEl(); if (!b) return;
      b.hidden = false;
      var f = Math.max(0, Math.min(1, hp / max)), p = sc.screenPos(sc.heroCenter().add(V(0, 1.05, 0)));
      b.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px) translate(-50%,-100%)';
      var w = Math.round(f * 1000) / 10 + '%'; if (b.firstChild.style.width !== w) b.firstChild.style.width = w;
      b.classList.toggle('low', f < 0.3);
      var txt = CW.fmt ? CW.fmt(Math.max(0, Math.ceil(hp))) : String(Math.ceil(hp)); if (b.lastChild.textContent !== txt) b.lastChild.textContent = txt;
      if (hurt) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
    }

    // ---------- 보스전 물약 (2026-12-07, 형: 물약 넣으면서 싸우면 재밌는데 — 버튼 · 연금술로 만든 것 · 자동 먹기 셋 다) ----------
    // 한 판에 공짜 free 병, 그다음 연금술 회복 물약(opts.carry: { left(), take() }). 한 병에 최대 체력의 heal, 마신 뒤 cool 초.
    // 자동(opts.auto()): 체력이 autoAt 밑이면 알아서. 버튼은 스킬 프리셋(1·2·3, #pre) 줄 오른쪽 위에 붙음 (세로·가로 다)
    function PC() { return CW.DATA.balance.bossSkill.potion || { free: 3, heal: 0.4, cool: 2, autoAt: 0.3 }; }
    // 들고 간 물약은 한 판에 carryPerFight 병까지 (2026-12-07 형: 몇 병 제한)
    function carryLeft() { if (!opts.carry) return 0; var have = Math.max(0, opts.carry.left() || 0), lim = PC().carryPerFight; return cur && lim !== undefined ? Math.min(have, Math.max(0, lim - cur.carried)) : have; }
    var pot = null, potSig = '';
    function potEl() {
      if (pot) return pot;
      var ov = document.getElementById('ov'); if (!ov) return null;
      pot = document.createElement('div'); pot.className = 'bpot'; pot.hidden = true;
      pot.innerHTML = '<button class="bpot-b" type="button" aria-label="회복 물약 마시기"><i class="bpot-img" aria-hidden="true"></i><i class="bpot-cd" aria-hidden="true"></i><b class="bpot-n"></b></button>' +
        '<button class="bpot-auto" type="button" aria-pressed="false">자동</button>';
      // 누르는 순간 마심 (click 은 폰에서 늦음)
      pot.firstChild.addEventListener('pointerdown', function (e) { e.preventDefault(); drink(false); });
      pot.lastChild.addEventListener('pointerdown', function (e) { e.preventDefault(); if (opts.setAuto) opts.setAuto(!(opts.auto && opts.auto())); drawPot(true); });
      pot.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      ov.appendChild(pot);
      if (CW.pcMarks) CW.pcMarks();   // PC 화면: 단축키(R) 표시를 바로 붙임 (js/pc.js)
      // 싸우는 중에 폰을 돌리거나 주소창이 접혀도 프리셋 줄 위로 다시 (줄이 옮겨진 다음 프레임에)
      window.addEventListener('resize', function () { setTimeout(function () { if (pot && !pot.hidden) placePot(); }, 120); });
      return pot;
    }
    function placePot() {
      var p = potEl(); if (!p) return;
      var ref = document.getElementById('pre'), st = document.getElementById('stage');
      var sr = st ? st.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
      // PC 화면 (2026-12-09, 형: 자동 물약도 잘 보이게 깔끔하게): 스킬 4칸 바로 왼쪽에 스킬 칸 크기로, 아래 끝을 스킬 칸에 맞춤 (자동은 그 위, index.html
      // html.pc .bpot). 창이 좁아 왼쪽 아래 목표·골드 기록에 닿으면 스킬 줄 왼쪽 끝 위로
      if (document.documentElement.classList.contains('pc')) {
        var sl = document.getElementById('slots'), s = sl && sl.offsetParent ? sl.getBoundingClientRect() : null;
        if (s && s.width) {
          var w = p.offsetWidth || 76, h = p.offsetHeight || 114, x = 0, y = s.bottom - h;
          var hits = function (gap, room) {
            x = s.left - gap - w;
            return ['quest', 'gainlog'].some(function (id) {
              var e = document.getElementById(id), b = e && e.offsetParent ? e.getBoundingClientRect() : null;
              return b && b.width && x < b.right + room && x + w > b.left && y < b.bottom && y + h > b.top;
            });
          };
          var hit = hits(22, 10) && hits(12, 4);   // 좁은 창은 스킬 칸과 조금 더 붙여서라도 옆에
          if (hit) { var g = document.getElementById('pre'), gr = g && g.offsetParent ? g.getBoundingClientRect() : s; x = s.left; y = gr.top - 12 - h; }
          p.style.left = Math.round(x - sr.left) + 'px'; p.style.top = Math.round(y - sr.top) + 'px';
          return;
        }
      }
      var r = ref && ref.offsetParent ? ref.getBoundingClientRect() : null;
      if (r && r.width) { p.style.left = Math.round(r.right - sr.left - 58) + 'px'; p.style.top = Math.round(r.top - sr.top - 98) + 'px'; }
      else { p.style.left = Math.round(sr.width - 70) + 'px'; p.style.top = Math.round(sr.height * 0.62) + 'px'; }
      // 작은 폰(아이폰 SE 등)에서는 오른쪽 아이콘 줄(#quick)이 길어 맨 아래 단추를 가렸음 → 겹치면 그 줄 왼쪽으로 비켜 섬
      var q = document.getElementById('quick'), qr = q && q.offsetParent ? q.getBoundingClientRect() : null, pr = p.getBoundingClientRect();
      // PC 화면에서는 #quick이 화면 전체 크기 틀이라 비켜 설 대상이 아님(좁은 줄일 때만)
      if (qr && qr.width && qr.width < sr.width / 2 && pr.left < qr.right && pr.right > qr.left && pr.top < qr.bottom && pr.bottom > qr.top) {
        if (qr.left - sr.left > sr.width / 2) p.style.left = Math.round(qr.left - sr.left - 64) + 'px';   // 줄이 오른쪽이면 그 왼쪽
        else p.style.left = Math.round(qr.right - sr.left + 6) + 'px';
      }
    }
    function drawPot(force) {
      var p = potEl(); if (!p) return;
      if (!cur || cur.down) { if (!p.hidden) p.hidden = true; return; }
      var n = cur.free + carryLeft(), cd = Math.max(0, cur.cool) / (PC().cool || 1), auto = !!(opts.auto && opts.auto()), low = cur.hp < cur.max * PC().autoAt;
      var sig = n + '|' + Math.round(cd * 20) + '|' + auto + '|' + low;
      if (p.hidden) { p.hidden = false; placePot(); force = true; }
      if (!force && sig === potSig) return; potSig = sig;
      p.querySelector('.bpot-n').textContent = n;
      p.querySelector('.bpot-cd').style.transform = 'scaleY(' + (Math.round(cd * 50) / 50) + ')';
      p.classList.toggle('empty', n <= 0); p.classList.toggle('cool', cd > 0); p.classList.toggle('need', n > 0 && low);
      p.lastChild.classList.toggle('on', auto); p.lastChild.setAttribute('aria-pressed', String(auto));
    }
    function drink(auto) {
      if (!cur || cur.down || cur.cool > 0 || cur.hp >= cur.max - 1e-9) return false;
      if (cur.free > 0) cur.free--;
      else if (carryLeft() > 0 && opts.carry.take()) cur.carried++;
      else return false;
      var P = PC(), add = Math.min(cur.max - cur.hp, cur.max * P.heal);
      cur.hp += add; cur.cool = P.cool || 0; cur.drank++;
      var c = sc.heroCenter();
      sc.damageText(c.clone().add(V(0, 0.4, 0)), '+' + (CW.fmt ? CW.fmt(add) : Math.round(add)), 0, '#5dff8a');
      E({ pos: c.clone(), frame: 'glow', color: [0xffffff, 0x5dff8a], size: [0.4, 2.6], ease: 1, life: 0.45, alpha: 0.9 });
      E({ pos: c.clone().add(V(0, -0.3, 0)), frame: 'ring', color: [0xd8ffe0, 0x3fd86a], size: [0.6, 2.4], ease: 1, life: 0.4, rot: 0, alpha: 0.9 });
      for (var i = 0; i < 10; i++) E({ pos: c.clone().add(V(rr(-0.5, 0.5), rr(-0.5, 0.2), rr(-0.3, 0.3))), vel: V(rr(-0.3, 0.3), rr(1.2, 2.4), 0), frame: pick(['dot', 'star', 'glow']), color: [0xffffff, 0x7affa0], size: [0.22, 0.05], life: rr(0.5, 0.8), alpha: 1 });
      drawBar(cur.hp, cur.max); drawPot(true);
      if (opts.onDrink) opts.onDrink(auto);
      return true;
    }

    // ---------- 싸움 ----------
    var cur = null;
    // o: { key (그림 번호 · 'wb:' + 월드 보스), kind 'mini'|'region'|'world'|'dungeon', p (전체 스테이지 번호), timeLimit, mob,
    //      hpMax, onDown (체력 0) }
    function start(o) {
      stop();
      var set = CW.bossSkillsOf(o.key); if (!set || !(o.hpMax > 0)) return false;
      var B = CW.DATA.balance.bossSkill;
      if (bfx) bfx.warm(set);
      cur = { o: o, set: set, hp: o.hpMax, max: o.hpMax, t: -B.firstAt, n: 0, zones: [], dmg: CW.bossCastDamage(o.p, o.kind, o.timeLimit, o.hpMax), down: false,
        free: (B.potion && B.potion.free) || 0, cool: 0, drank: 0, carried: 0 };
      drawBar(cur.hp, cur.max); drawPot(true);
      return true;
    }
    function stop() {
      var H = sc.heroState ? sc.heroState() : null; if (H) H.threat = null;   // 끝난 싸움의 예고를 계속 피하지 않게 (검토)
      if (cur) cur.zones.forEach(function (z) { if (z.g) dropShape(z.g); });
      if (cur && bfx) bfx.cancel();
      cur = null; if (bar) bar.hidden = true; if (pot) pot.hidden = true;
    }
    function cast() {
      var m = cur.o.mob, list = cur.set.skills, sk = list[cur.n % list.length]; cur.n++;
      var H = sc.heroState();
      var Z = CW.bossZones(sk.pat, { x: H.x, z: H.z }, { x: m.x, z: m.z });
      var wm = CW.DATA.balance.bossSkill.warnMul || 1;
      Z.forEach(function (z) { cur.zones.push({ at: z.at * wm, warn: z.warn * wm, shape: z.shape, hit: z.hit, t: 0, sk: sk, g: null, pool: sk.pat === 'pool' }); });
      // 냥법사가 예고를 보고 피할 수 있게 (2026-12-05 장판 피하기, js/scene.js heroAvoid)
      // 보스가 첫 예고가 터질 때까지 준비 자세 (2026-12-05)
      var first = 9; Z.forEach(function (z) { first = Math.min(first, (z.at + z.warn) * wm); }); if (sc.bossWindup) sc.bossWindup(m, first);
      if (sc.heroAvoid) sc.heroAvoid(Z.map(function (z) { return { at: z.at * wm, boom: (z.at + z.warn) * wm, shape: z.shape, hit: z.hit }; }));
      // 기운 덩어리는 첫 공격이 출발할 때까지(첫 예고가 다 차기 0.6초 전) 보스 위에 머묾 — 0.6~1.4초 (형 12/06)
      if (bfx) bfx.windup(m, sk, Math.min(0.6, 0.35 + 0.25 * wm), Math.max(0.6, Math.min(1.4, first - 0.6)));   // 스킬 이름은 띄우지 않음 (형 2026-12-05)
      if (opts.onCast) opts.onCast(sk);
    }
    function heal(frac) { if (!cur || cur.down) return; cur.hp = Math.min(cur.max, cur.hp + cur.max * frac); drawBar(cur.hp, cur.max); }
    // 체력이 끝(최대 체력)을 바꾸면 (물약 · 펫 버프) 남은 비율 그대로
    function setMax(m) { if (!cur || !(m > 0) || m === cur.max) return; cur.hp = cur.hp / cur.max * m; cur.max = m; cur.dmg = CW.bossCastDamage(cur.o.p, cur.o.kind, cur.o.timeLimit, m); }
    function tick(dt) {
      if (bfx) bfx.tick(dt);   // 효과는 싸움이 끝나도 마저 사라지게
      if (!cur) return;
      var m = cur.o.mob;
      if (!m || !m.alive) { stop(); return; }
      if ((m.arrived || cur.o.always) && !cur.down) {
        cur.t += dt;
        var every = CW.bossSkillEvery(cur.o.kind);
        if (cur.t >= 0) { cur.t -= every; cast(); }
      }
      var H = sc.heroState();
      for (var i = cur.zones.length - 1; i >= 0; i--) {
        var z = cur.zones[i]; z.t += dt;
        if (z.t < z.at) continue;
        if (!z.g) { z.g = warnShape(z.shape); if (bfx) bfx.incoming(z, m); }
        var f = Math.min(1, (z.t - z.at) / z.warn); z.g.grow(f);
        if (f < 1) continue;
        dropShape(z.g); cur.zones.splice(i, 1);
        if (bfx) bfx.impact(z);
        if (z.hit > 0 && !cur.down) {
          if (CW.inBossZone(z.shape, H.x, H.z)) { hurt(cur.dmg * z.hit, z.sk); if (!cur) return; if (cur.down) break; }   // 쓰러지면 main.js 가 싸움을 끝내며 stop()(스테이지) 또는 시간을 0으로(던전) — 여기서 멈춤
          else if (bfx) bfx.dodge();   // 냥법사가 몸을 피해 예고 밖으로 나갔음 (「회피!」 글자는 뺌, 형 12/06)
        }
      }
      if (!cur) return;
      // 물약: 기다림이 끝나고, 자동이 켜져 있고 체력이 autoAt 밑이면 알아서 마심
      if (cur.cool > 0) cur.cool -= dt;
      if (!cur.down && opts.auto && opts.auto() && cur.hp < cur.max * PC().autoAt) drink(true);
      drawBar(cur.hp, cur.max); drawPot();
    }
    function hurt(d, sk) {
      d = Math.min(d, cur.max * (CW.DATA.balance.bossSkill.maxHit || 1));   // 한 번에는 최대 체력의 maxHit 까지
      cur.hp -= d;
      var c = sc.heroCenter();
      sc.damageText(c.clone().add(V(0, 0.4, 0)), '-' + (CW.fmt ? CW.fmt(d) : Math.round(d)), 0, '#ff4a5a');
      if (bfx) bfx.hurt(d >= cur.max * 0.3); else { sc.flash('rgba(255,40,60,0.28)', 0.16); sc.shake(0.22); }
      // 몸이 맞은 쪽 반대로 젖혀짐 (2026-12-05 밸런스·움직임 정비)
      var bm = cur.o.mob, H = sc.heroState ? sc.heroState() : null;
      if (sc.heroHurt && H) sc.heroHurt(bm ? H.x - bm.x : 1, bm ? H.z - bm.z : 0, d / Math.max(1, cur.max));
      drawBar(cur.hp, cur.max, true);
      if (cur.hp <= 0) { cur.hp = 0; cur.down = true; drawPot(); cur.zones.forEach(function (z) { if (z.g) dropShape(z.g); }); cur.zones = []; var od = cur.o.onDown; if (od) od(); }
    }
    // 보스를 이긴 순간 (main.js bossWin · 던전 보스): 그 보스 기운으로 크게 터지고 「격파!」
    function defeat(mob, region) { if (bfx) bfx.defeat(mob || (cur && cur.o.mob), cur && cur.set, region); }
    return { start: start, stop: stop, defeat: defeat, tick: tick, heal: heal, setMax: setMax, drink: drink, place: placePot,
      potions: function () { return cur ? { free: cur.free, carry: carryLeft(), cool: cur.cool, drank: cur.drank } : null; }, on: function () { return !!cur; }, hp: function () { return cur ? cur.hp : 0; }, max: function () { return cur ? cur.max : 0; },
      // 시험용: 지금 깔린 예고 수
      zones: function () { return cur ? cur.zones.length : 0; }, fxCount: function () { return bfx ? bfx.count() : null; } };
  }
  CW.createBossFight = createBossFight;
})(this);

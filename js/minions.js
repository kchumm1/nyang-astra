// Small fry (2026-11-16, user: "more monsters would feel better, but the phone must not stutter"): little copies of the
// region's monsters that mill around the fight and burst in crowds when a spell lands near them.
// They are kept cheap on purpose:
//  - one stiff picture each (no puppet bones, a shared shader per kind of monster), shadows drawn as one instanced mesh;
//  - no damage numbers, no rewards, and one shared burst (fx.minionBurst) for every one a hit kills;
//  - they never take a spell's target and never count toward a stage, so hunting speed and pay stay exactly as they were.
// main.js says how many it wants (CW.minionCap) and which pictures to use; scene.js moves and draws them.
(function (root) {
  var CW = root.CW = root.CW || {};

  // how many at once, by drawing quality; fewer on a phone. 'cw-minions' in storage (a number, 0 = none) overrides it
  // for measuring on the phone; CW.minionsOff switches them off
  var CAPS = { pc: { high: 30, mid: 22, low: 12, lowest: 0 }, phone: { high: 20, mid: 14, low: 8, lowest: 0 } };
  function minionCap(quality, phone, store) {
    // (2026-12-10, 형: 졸개도 화질에 맞추지 말고 그냥 나오게) every quality gets 높음's number
    var t = phone ? CAPS.phone : CAPS.pc, n = t.high;
    if (n === undefined) n = t.mid;
    try {
      var s = store === undefined ? root.localStorage : store, o = s && s.getItem('cw-minions');
      if (o !== null && o !== undefined && o !== '' && isFinite(+o)) n = Math.max(0, Math.min(60, Math.round(+o)));
    } catch (e) { }
    if (CW.minionsOff) n = 0;
    return n;
  }
  // the user's own small-fry pictures (2026-11-16, user: "기존 몬스터는 안 나와도 되고 지금 준 졸개들로, 막 섞어서 랜덤으로"):
  // every region uses all six, each spawn one picked at random. art/mn01..06.webp come from tools/cut-minions.py.
  // fly: floats above the ground and bobs instead of hopping (the ghost and the bat)
  var KINDS = [
    { id: 'mn01', name: '얼음 꼬마' }, { id: 'mn02', name: '꼬마 유령', fly: true }, { id: 'mn03', name: '불꽃 꼬마' },
    { id: 'mn04', name: '꼬마 박쥐', fly: true }, { id: 'mn05', name: '꼬마 해골' }, { id: 'mn06', name: '꼬마 멧돼지' }
  ];
  // 하늘 세계 (2026-11-17, the user: 하늘 지역 졸개들도 다 바꾸자, 조합이 이상해): the sky world has six of its own
  // (art/ms01..06.webp from the user's GPT pictures, docs/하늘세계-GPT-그림-문구.md F). Until they are in, the sky shows none.
  var KINDS_SKY = [
    { id: 'ms01', name: '꼬마 구름' }, { id: 'ms02', name: '꼬마 천사 방울', fly: true }, { id: 'ms03', name: '꼬마 번개 구름' },
    { id: 'ms04', name: '꼬마 별', fly: true }, { id: 'ms05', name: '꼬마 깃털 새', fly: true }, { id: 'ms06', name: '꼬마 태엽 인형' }
  ];
  function kindsOf(world) { return world === 1 ? KINDS_SKY : KINDS; }
  // one of the loaded kinds of this world at random (rand() in 0..1); null while none is loaded yet
  function pickKind(loaded, rand, world) {
    var ok = kindsOf(world).filter(function (k) { return loaded[k.id]; });
    if (!ok.length) return null;
    return ok[Math.min(ok.length - 1, Math.floor((rand || Math.random)() * ok.length))];
  }
  // inside the hit's reach? (the field is seen at a slant, so depth counts a little less)
  function inReach(mx, mz, x, z, r) { var dx = mx - x, dz = (mz - z) / 1.15; return dx * dx + dz * dz <= r * r; }

  function createMinions(ctx) {
    var T = ctx.T, MAX = 64, list = [], dying = [], pool = [], mats = {}, want = 0, pick = null, packT = 0.6, queue = 0, edge = 1;
    var VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    var FS = 'uniform sampler2D map; uniform vec3 uTint; varying vec2 vUv;' +
      'void main() { vec4 t = texture2D(map, vUv); if (t.a < 0.06) discard; gl_FragColor = vec4(t.rgb * uTint, t.a); }';
    var GEO = new T.PlaneGeometry(1, 1); GEO.translate(0, 0.5, 0);
    var wingGeometry = new T.PlaneGeometry(1,1,10,6);
    wingGeometry.translate(0,.5,0);
    var wingClock = {value:0};
    var wingVS = [
      'uniform float clock; varying vec2 vUv;',
      'void main(){ vUv=uv; vec3 p=position;',
      'float tip=smoothstep(.20,.49,abs(p.x));',
      'float beat=clock*10. + modelMatrix[3].x*.21;',
      'p.y+=tip*.10*sin(beat-tip*.65);',
      'p.x*=1.-tip*.07*(1.+cos(beat));',
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'
    ].join('\n');
    function feathered(id) { return id==='mn04'||id==='ms02'||id==='ms05'; }
    // all the shadows in one draw
    var sGeo = new T.CircleGeometry(0.5, 14); sGeo.rotateX(-Math.PI / 2);
    var shadows = new T.InstancedMesh(sGeo, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }), MAX);
    shadows.renderOrder = 1; shadows.count = 0; shadows.frustumCulled = false; ctx.group.add(shadows);
    var SM = new T.Matrix4(), SV = null;
    function rr(a, b) { return a + Math.random() * (b - a); }
    function matFor(art) {
      var k = art.id || art.tex.uuid;
      return mats[k] || (mats[k] = new T.ShaderMaterial({ uniforms: { clock: wingClock, map: { value: art.tex }, uTint: { value: new T.Color(0xffffff) } },
        vertexShader: feathered(k) ? wingVS : VS, fragmentShader: FS, transparent: true, depthWrite: true, side: T.DoubleSide }));
    }
    function meshFor(art) {
      var m = pool.pop() || new T.Mesh(GEO);
      m.geometry = feathered(art.id) ? wingGeometry : GEO;
      m.material = matFor(art); m.rotation.order = 'YXZ'; m.rotation.set(-ctx.tilt, 0, 0); m.renderOrder = 3; m.visible = true;
      if (!m.parent) ctx.group.add(m);
      return m;
    }
    function free(m) { m.visible = false; pool.push(m); }
    // somewhere to be: mostly beside one of the real monsters (that is where the spells land), else around the wizard
    function spot(m) {
      var H = ctx.hero(), mobs = ctx.mobs(), best = null;
      for (var tries = 0; tries < 4; tries++) {
        var p, near = mobs.length && Math.random() < 0.7 ? mobs[Math.floor(Math.random() * mobs.length)] : null;
        if (near) { var a = rr(0, Math.PI * 2), r = rr(0.55, 1.35); p = { x: near.x + Math.cos(a) * r, z: near.z + Math.sin(a) * r * 1.15 }; }
        else { var b = rr(0, Math.PI * 2), q = rr(1.4, 3.3); p = { x: H.x + Math.cos(b) * q, z: H.z + Math.sin(b) * q * 1.15 }; }
        p = ctx.clampField(p);
        var ok = Math.hypot(p.x - H.x, (p.z - H.z) / 1.15) > 1.05;
        // (0.65 apart since they are 80 % of a monster's size, 2026-11-17; 0.5 when they were half)
        for (var i = 0; ok && i < mobs.length; i++) if (Math.hypot(mobs[i].x - p.x, mobs[i].z - p.z) < 0.65) ok = false;
        best = p; if (ok) break;
      }
      m.tx = best.x; m.tz = best.z; m.retarget = rr(1.0, 2.4);
    }
    function spawn(art, h, fly) {
      if (list.length >= MAX) return;
      var aspect = art.aspect || 1, F = ctx.field, z = rr(F.z0 + 1, F.z1 - 0.8), side = edge;
      if (ctx.clampField) z = ctx.clampField({ x: 0, z: z }).z;   // (2026-12-10 배경 그림의 땅) 들어오는 깊이도 그림의 땅 위에서 (벽·하늘 높이로 걸어 들어오지 않게)
      var m = { mesh: meshFor(art), h: h, w: h * aspect, fly: !!fly, x: side * ((ctx.outX ? ctx.outX(z) : ctx.halfX(z)) + rr(0.9, 1.8)), z: z, y: 0, vy: 0, face: -side, faceHold: 0,
        ph: rr(0, 6), stride: 0, sp: rr(2.6, 3.4), state: 'in', retarget: 0, tx: 0, tz: 0 };
      spot(m);
      list.push(m);
    }
    function setWant(n, picker) { want = Math.max(0, Math.min(MAX, n | 0)); pick = picker || pick; }
    // a spell landed at (x, z): every little one within r is knocked away; returns how many, where they were, and the
    // top of each one (hits: {x, y, z}) so a damage number can be shown over it (2026-11-16, user: "졸개 대미지도 보여줘")
    function hitArea(x, z, r) {
      var n = 0, sx = 0, sz = 0, hits = [];
      for (var i = list.length - 1; i >= 0; i--) {
        var m = list[i]; if (m.state === 'in' && Math.abs(m.x) > ctx.halfX(m.z) + 0.2) continue;   // still off screen
        if (!inReach(m.x, m.z, x, z, r)) continue;
        list.splice(i, 1); n++; sx += m.x; sz += m.z; hits.push({ x: m.x, y: (m.y || 0) + m.h * 0.85, z: m.z });
        // 몬스터처럼 쓰러짐 (2026-12-05): 예전엔 빙글 돌며 높이 날아감 → 움찔하며 한 걸음 밀리고, 주저앉아 작아지며 사라짐
        var dx = m.x - x, dz = m.z - z, dl = Math.sqrt(dx * dx + dz * dz) || 1, push = rr(0.9, 1.4), ssx = ctx.scrX ? ctx.scrX(dx, dz) : dx;   // (sx 는 위에서 x 합으로 씀 — 검토 I1)
        dying.push({ mesh: m.mesh, h: m.h, w: m.w, x: m.x, y: m.y, z: m.z, face: m.face, fly: m.fly, vx: dx / dl * push, vz: dz / dl * push * 0.7, vy: m.fly ? 0 : rr(0.8, 1.3), lean: (ssx > 0 ? -1 : 1) * rr(0.35, 0.5), t: 0, life: rr(0.6, 0.75) });
      }
      return { n: n, x: n ? sx / n : x, z: n ? sz / n : z, hits: hits };
    }
    // the boss arrives: the little ones run off the screen
    function flee(m) { m.state = 'flee'; m.sp = rr(4, 5.5); m.tx = (m.x >= 0 ? 1 : -1) * (ctx.halfX(m.z) + 3); m.tz = m.z; }
    function scatter() { list.forEach(flee); queue = 0; }
    function clear() { list.concat(dying).forEach(function (m) { free(m.mesh); }); list.length = 0; dying.length = 0; queue = 0; shadows.count = 0; }
    function update(dt) {
      wingClock.value += dt;
      // fill up in small packs, each from one side, when the field has thinned out
      packT -= dt;
      var staying = 0; list.forEach(function (x) { if (x.state !== 'flee') staying++; });
      if (queue <= 0 && pick && want > 0 && staying <= want * 0.8 && packT <= 0) { queue = Math.min(want - staying, 4 + Math.floor(Math.random() * 4)); edge = Math.random() < 0.5 ? -1 : 1; packT = 0; }
      if (queue > 0 && packT <= 0) { var a = pick && pick(); if (a) spawn(a.art, a.height, a.fly); queue--; packT = queue > 0 ? rr(0.04, 0.09) : rr(0.25, 0.6); }
      // fewer wanted now (the quality dropped, a boss, a dungeon): the extra ones walk off one at a time
      if (staying > want) for (var e = 0; e < list.length; e++) if (list[e].state !== 'flee') { flee(list[e]); break; }
      var si = 0, yaw = ctx.yaw ? ctx.yaw() : 0;
      for (var i = list.length - 1; i >= 0; i--) {
        var m = list[i];
        m.retarget -= dt; if (m.state === 'mill' && m.retarget <= 0) spot(m);
        var dx = m.tx - m.x, dz = m.tz - m.z, d = Math.sqrt(dx * dx + dz * dz), moving = d > 0.06;
        // 출발은 천천히·도착 전엔 속도를 줄임 (2026-12-05 밸런스·움직임 정비): 예전엔 첫 걸음부터 끝까지 같은 속도로 미끄러짐
        var top = m.sp * (m.state === 'mill' ? 0.55 : 1), wantV = moving ? Math.min(top, d * 2.5 + 0.15) : 0;
        m.v = m.v || 0; m.v += (wantV - m.v) * (1 - Math.exp(-dt * (wantV > m.v ? 4 : 9)));
        // 서로 비켜 섬: 0.6 안의 졸개에게서 조금씩 밀려남 (도망가는 중엔 안 함)
        if (m.state !== 'flee') {
          var px = 0, pz = 0;
          for (var o = 0; o < list.length; o++) { if (o === i) continue; var n2 = list[o], ax = m.x - n2.x, az = m.z - n2.z, a2 = ax * ax + az * az; if (a2 < 0.36 && a2 > 1e-8) { var al = Math.sqrt(a2), kk = (0.6 - al) / 0.6; px += ax / al * kk; pz += az / al * kk; } }
          if (px || pz) { m.x += px * dt * 1.8; m.z += pz * dt * 1.8; }
        }
        if (moving) {
          var step = Math.min(d, m.v * dt); m.x += dx / d * step; m.z += dz / d * step; m.ph += step / Math.max(.16, m.h * .47) * Math.PI;
          var sdx = ctx.scrX ? ctx.scrX(dx, dz) : dx; if (Math.abs(sdx) > 0.05) { var f = sdx > 0 ? 1 : -1; m.faceHold -= dt; if (f !== m.face && m.faceHold <= 0) { m.face = f; m.faceHold = 0.3; } }
        } else if (m.state === 'in') m.state = 'mill';
        if (m.state === 'flee' && !moving) { free(m.mesh); list.splice(i, 1); continue; }
        m.stride += ((moving ? Math.min(1, m.v / Math.max(0.1, top * 0.6)) : 0) - m.stride) * (1 - Math.exp(-dt * 10));
        var foot = Math.sin(m.ph), lift = foot * foot;
        var hop = lift * .037 * m.h * m.stride;
        var sq = (lift - 0.5) * 0.08 * m.stride + Math.sin(m.ph * 0.4) * 0.012;
        if (!moving) m.ph += dt * 2;
        // fliers float a little above the ground and bob softly; their shadow stays on the ground, a bit smaller
        if (m.fly) { hop = 0.32 + Math.sin(m.ph * 0.35) * 0.07; sq *= 0.5; m.y = hop; }
        m.mesh.position.set(m.x, hop, m.z); m.mesh.rotation.y = yaw; m.mesh.rotation.z = m.fly ? Math.sin(m.ph * 0.35 - 0.45) * 0.045 : foot * 0.055 * m.stride;
        m.mesh.scale.set(m.w * m.face * (1 - sq * 0.5), m.h * (1 + sq), 1);
        if (si < MAX) { var s = m.w * 0.6 * (1 - hop); if (yaw) { SM.makeRotationY(yaw); SM.scale((SV || (SV = new T.Vector3())).set(s, 1, s * 0.55)); } else SM.makeScale(s, 1, s * 0.55); SM.setPosition(m.x, 0.011, m.z); shadows.setMatrixAt(si++, SM); }
      }
      for (var j = dying.length - 1; j >= 0; j--) {
        var q = dying[j]; q.t += dt; var k = q.t / q.life;
        var fr = Math.exp(-dt * 7); q.vx *= fr; q.vz *= fr; q.x += q.vx * dt; q.z += q.vz * dt;
        q.vy -= 16 * dt; q.y = Math.max(0, q.y + q.vy * dt); if (q.y === 0 && q.vy < 0) q.vy = 0;
        var sp2 = Math.max(0, Math.min(1, (q.t - 0.1) / 0.25)), sl = 1 - Math.pow(1 - sp2, 3), fq = Math.max(0, Math.min(1, (k - 0.5) / 0.5)), fade = fq * fq * (3 - 2 * fq);
        var shud = q.t < 0.1 ? Math.sin(q.t * 60) * 0.06 : 0, sc = Math.max(0.01, 1 - fade);
        q.mesh.position.set(q.x, q.y, q.z); q.mesh.rotation.y = yaw; q.mesh.rotation.z = q.lean * sl + shud;
        q.mesh.scale.set(q.w * q.face * (1 + 0.06 * sl) * sc, q.h * (1 - 0.15 * sl) * sc, 1);
        if (k >= 1) { free(q.mesh); dying.splice(j, 1); }
      }
      shadows.count = si; shadows.instanceMatrix.needsUpdate = true;
    }
    return { setWant: setWant, update: update, hitArea: hitArea, scatter: scatter, clear: clear, count: function () { return list.length; }, list: function () { return list; }, dying: function () { return dying; } };
  }
  CW.minionCap = minionCap; CW.createMinions = createMinions; CW.minionInReach = inReach; CW.MINION_KINDS = KINDS; CW.minionKinds = kindsOf; CW.pickMinionKind = pickKind;
  if (typeof module !== 'undefined' && module.exports) module.exports = { minionCap: minionCap, createMinions: createMinions, inReach: inReach, KINDS: KINDS, KINDS_SKY: KINDS_SKY, kindsOf: kindsOf, pickKind: pickKind };
})(this);

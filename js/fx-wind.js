// Tier 12, 바람 냥법사 (2026-11-25, docs/superpowers/specs/2026-11-25-tier12-wind-design.md): the wind skills, drawn with
// light ribbons, rings and particles (형 chose this over painted sheets or solid 3D: wind is see-through, and like the meteor
// rain and the fire bomb it melts into the picture). Sharp, fast, see-through mint wind with a white core and a deep teal
// edge — never a tornado, storm cloud, rain or lightning (the 13th, the typhoon, keeps those), never a swirl.
// Every scene: gather → the body → the moment it lands (a jolt, a shake, a held beat) → what is left.
// Whatever visibly lands is a real hit, and every monster ends up with the skill's whole damage.
(function (root) {
  var CW = root.CW = root.CW || {};
  CW.fxWind = function (K, S) {
    var T = K.T, sc = K.sc, V = K.V, rr = K.rr, E = K.E, N = K.N, after = K.after, tick = K.tick, pick = K.pick;
    // (2026-12-02, 형: 처음 만들었을 때 그대로, 색깔만 바꿔 — 시안 넷 중 A 은빛+남색: silver-white wind with a deep navy
    // edge, in place of mint with a deep teal edge. Everything else is the scene as it was chosen on 2026-11-26)
    var SILVER = 0xdfe8ff, PALE = 0xf4f7ff, NAVY = 0x1c2452, WHITE = 0xffffff;
    var live = [];   // meshes made here (clear() takes them away with the rest of the effects)
    var PAW_VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
    var PLANE = new T.PlaneGeometry(2, 2);   // shared by the paws and the rings (never disposed)
    function ease(x) { x = Math.min(1, Math.max(0, x)); return 1 - (1 - x) * (1 - x); }
    function ease3(x) { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 3); }
    // (2026-12-02, 형: 스킬이 진짜 잘 안 보여 → 「은빛을 칠해 그리기」) 빛을 더하던 가운데(add)도 은빛을 덮어 칠한다 -
    // 밝은 모래 바닥·눈송이 위에서 더한 빛이 하얗게 묻혀 사라졌음. 셰이더는 모두 색+투명도를 그대로 내보내 그대로 맞음.
    function PAINT(add) { return T.NormalBlending; }
    function addMesh(m, order) { m.renderOrder = order || 6; m.frustumCulled = false; (sc.fxGroup || sc.scene).add(m); live.push(m); return m; }
    function kill(m) { var i = live.indexOf(m); if (i >= 0) live.splice(i, 1); if (m.parent) m.parent.remove(m); if (m.geometry && !m.userData.shareGeo) m.geometry.dispose(); if (m.material) m.material.dispose(); }

    // ---------- a wind streak: a ribbon of light whose bright head runs from one end to the other ----------
    // aU: along it (0 → 1), aV: across it (0 → 1). The core pass adds mint-to-white light; the edge pass lays a thin deep teal
    // line along both sides under it, so the streak still shows on bright ground and does not wash out to white where many cross.
    var RIB_VS = 'attribute float aU;attribute float aV;varying float vU;varying float vV;varying float vWY;' +
      'void main(){vU=aU;vV=aV;vWY=(modelMatrix*vec4(position,1.0)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
    // (uClipY: nothing above this world height is drawn — a spear coming out through the face of 짓누르는 바람's gate)
    var RIB_HEAD = 'uniform vec3 uCol;uniform float uHead,uTail,uAlpha,uClipY;varying float vU;varying float vV;varying float vWY;' +
      'void main(){if(vWY>uClipY)discard;float d=uHead-vU;if(d<0.0||d>uTail)discard;float k=1.0-d/uTail;float w=mix(0.2,1.0,k);' +
      'float ac=(1.0-abs(vV*2.0-1.0))-(1.0-w);if(ac<=0.0)discard;ac/=w;';
    // (2026-12-02 3rd, 형: 또렷하게 잘 보였으면) the navy rim is broader and solid, the bright middle starts further in - on
    // bright sand and under the snow the white middle alone melted into the ground
    var RIB_CORE = RIB_HEAD + 'float core=smoothstep(0.5,1.0,ac);vec3 col=mix(uCol,vec3(1.0),core*k);' +
      'float a=smoothstep(0.28,0.5,ac)*k*uAlpha;gl_FragColor=vec4(col,a);}';
    var RIB_EDGE = RIB_HEAD + 'float a=(1.0-smoothstep(0.3,0.44,ac))*smoothstep(0.0,0.05,ac)*k*uAlpha;gl_FragColor=vec4(uCol,a);}';
    var UPV = new T.Vector3(0, 1, 0);
    function curvePts(from, to, bend, n) {
      // a quadratic curve bowed by bend (a vector added to the middle)
      var mid = from.clone().add(to).multiplyScalar(0.5).add(bend || new T.Vector3()), pts = [];
      for (var i = 0; i <= n; i++) { var t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
        pts.push(new T.Vector3(from.x * a + mid.x * b + to.x * d, from.y * a + mid.y * b + to.y * d, from.z * a + mid.z * b + to.z * d)); }
      return pts;
    }
    function ribbonGeo(pts, w) {
      var n = pts.length, pos = new Float32Array(n * 6), au = new Float32Array(n * 2), av = new Float32Array(n * 2), idx = [];
      var cam = sc.camera.position, tan = new T.Vector3(), view = new T.Vector3(), side = new T.Vector3();
      for (var i = 0; i < n; i++) {
        var p = pts[i]; tan.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        view.subVectors(cam, p).normalize(); side.crossVectors(tan, view); if (side.lengthSq() < 1e-6) side.crossVectors(tan, UPV);
        side.normalize().multiplyScalar(w / 2);
        pos.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], i * 6);
        au[i * 2] = au[i * 2 + 1] = i / (n - 1); av[i * 2] = 0; av[i * 2 + 1] = 1;
        if (i < n - 1) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aU', new T.BufferAttribute(au, 1)); g.setAttribute('aV', new T.BufferAttribute(av, 1));
      g.setIndex(idx); return g;
    }
    function ribMat(fs, col, add) {
      return new T.ShaderMaterial({ vertexShader: RIB_VS, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
        blending: PAINT(add),
        uniforms: { uCol: { value: new T.Color(col) }, uHead: { value: 0 }, uTail: { value: 0.35 }, uAlpha: { value: 1 }, uClipY: { value: 1e6 } } });
    }
    // streak(from, to, o): o.w width (0.16), o.life seconds (0.4), o.col (mint), o.edge (deep teal), o.bend (Vector3),
    // o.tail (how much of the length is lit behind the head, 0.4), o.delay, o.order. Returns { kill }.
    function streak(from, to, o) {
      o = o || {};
      var pts = curvePts(from, to, o.bend, 18), geo = ribbonGeo(pts, o.w || 0.16), L = o.life || 0.4, tail = o.tail || 0.4, t = -(o.delay || 0);
      // (a thin streak is drawn once, without the teal line: too thin for it to show, and every pass is a draw on the phone)
      var ms = [addMesh(new T.Mesh(geo, ribMat(RIB_CORE, o.col || SILVER, true)), (o.order || 6) + 0.01)];
      if ((o.w || 0.16) >= 0.1) ms.unshift(addMesh(new T.Mesh(geo.clone(), ribMat(RIB_EDGE, o.edge || NAVY, false)), (o.order || 6)));
      ms.forEach(function (m) { m.visible = false; m.material.uniforms.uTail.value = tail; });
      var dead = false;
      function gone() { if (!dead) { ms.forEach(kill); dead = true; } }
      tick(function (dt) {
        if (dead) return true;
        t += dt; if (t < 0) return false;
        var run = Math.min(1, t / (L * 0.7)), head = run * (1 + tail), fade = t > L * 0.7 ? 1 - (t - L * 0.7) / (L * 0.3) : 1;
        ms.forEach(function (m) { m.visible = true; m.material.uniforms.uHead.value = head; m.material.uniforms.uAlpha.value = Math.max(0, fade) * (o.alpha || 1); });
        if (t < L) return false; gone(); return true;
      });
      return { kill: gone };
    }
    // a ring of air rolling out on the ground at p (radius r0 → r1 over life): a clean thin line of the same width however wide
    // it grows (the sprite rings got thick and soft as they grew and washed the field green — 형: 녹색 번짐은 촌스럽다),
    // a white-mint core over a fine deep teal line. col: the core colour (pale mint); shadow: how strong the teal line is
    var LR_FS = 'varying vec2 vUv;uniform float uR,uW,uAlpha;uniform vec3 uCol;' +
      'void main(){float r=length(vUv*2.0-1.0);float d=abs(r-uR);float a=1.0-smoothstep(uW*0.5,uW*0.5+0.004,d);if(a<=0.0)discard;gl_FragColor=vec4(uCol,a*uAlpha);}';
    function airRing(p, r0, r1, life, col, shadow) {
      var L = life || 0.4, M = Math.max(r0, r1) + 0.3, t = 0, W = 0.08, sh = shadow === undefined ? 0.9 : Math.min(1, shadow * 1.8);
      function mkLine(add, c, w, order) {
        var m = addMesh(new T.Mesh(PLANE, new T.ShaderMaterial({ vertexShader: PAW_VS, fragmentShader: LR_FS, transparent: true, depthWrite: false, depthTest: false,
          blending: PAINT(add), uniforms: { uR: { value: 0 }, uW: { value: w / M }, uAlpha: { value: 1 }, uCol: { value: new T.Color(c) } } })), order);
        m.userData.shareGeo = true; m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.05, p.z); m.scale.setScalar(M); return m;
      }
      var edge = sh > 0 ? mkLine(false, NAVY, W * 3.2, 2.3) : null, core = mkLine(true, col || PALE, W, 2.31);
      tick(function (dt) {
        t += dt; var k = Math.min(1, t / L), rad = r0 + (r1 - r0) * ease(k), a = 1 - k * k;
        if (edge) { edge.material.uniforms.uR.value = rad / M; edge.material.uniforms.uAlpha.value = a * sh; }
        core.material.uniforms.uR.value = rad / M; core.material.uniforms.uAlpha.value = a;
        if (t < L) return false; if (edge) kill(edge); kill(core); return true;
      });
    }
    // little blades of wind flung out from p
    function chips(p, n, spd, col) {
      for (var i = 0; i < n; i++) {
        var a = rr(0, 6.283), s = (spd || 4) * rr(0.5, 1.1), v = V(Math.cos(a) * s, rr(0.5, 2.5), Math.sin(a) * s * 0.7);
        E({ sys: 'norm', pos: p.clone(), vel: v, frame: 'streak', color: [i % 3 ? (col || SILVER) : WHITE, PALE], size: [0.5, 0.1], life: rr(0.18, 0.32), drag: 3, rot: Math.atan2(-v.y, v.x), alpha: 0.95 });
      }
    }
    // the mark a wind blow leaves on a monster: a mint flash, a ring and blades flung off it
    function windHit(m, k) {
      var p = sc.mobPos(m), b = (k || 1) * (m.boss ? 1.5 : 1);
      E({ sys: 'norm', pos: p, frame: 'ring', color: NAVY, size: [0.35 * b, 1.35 * b], ease: 1, life: 0.2, alpha: 0.85 });
      E({ sys: 'norm', pos: p, frame: 'star', color: [WHITE, PALE], size: [0.45 * b, 1.4 * b], ease: 1, life: 0.2, spin: rr(-6, 6), alpha: 1 });
      E({ sys: 'norm', pos: p, frame: 'ring', color: WHITE, size: [0.3 * b, 1.1 * b], ease: 1, life: 0.18, alpha: 0.9 });
      chips(p, 6, 3.6 * b);
      if (m.boss) bossJolt(m, k);
    }
    // (2026-12-06, 형: 보스에게 타격감 있게) a boss is barely moved by a blow (so a barrage does not carry it off), so the
    // blow shows on it here instead: it flashes white, jolts and squashes on its spot and springs back, a burst of light and
    // a shock ring on the ground under it, and the picture catches for a moment (not more than once in 0.14 s)
    function bossJolt(m, k) {
      k = k || 1; var p = sc.mobPos(m), d = m.group && m.group.userData, side = Math.random() < 0.5 ? -1 : 1;
      m.flash = Math.max(m.flash || 0, 0.5);
      if (m.kx) m.kx.v += 3.2 * k * side;
      if (d && d.sq) d.sq.v -= 3.0 * k;
      if (d && d.bend) d.bend.v += 1.6 * k;
      E({ sys: 'norm', pos: p.clone(), frame: 'flare', color: [WHITE, PALE], size: [1.2 * k, 3.4 * k], ease: 1, life: 0.14, alpha: 0.95 });
      for (var i = 0; i < 6; i++) { var a = rr(0, 6.283), v = V(Math.cos(a) * rr(4, 8), rr(1, 4), Math.sin(a) * rr(2, 4));
        E({ sys: 'norm', pos: p.clone(), vel: v, frame: 'shard', color: [WHITE, pick(SPARK)], size: [0.34, 0.08], life: rr(0.2, 0.32), drag: 3, spin: rr(-14, 14), alpha: 1 }); }
      ringAt(V(m.x, 0.06, m.z), UPV, 0.3, 2.4 * k, 0.24, WHITE, 0.4);
      var t = Date.now();
      if (!(m._wjT > t - 140)) { m._wjT = t; sc.hitStop(0.045 * Math.min(1.4, k)); sc.shake(0.2 * Math.min(1.4, k)); }
    }
    // the thick of the crowd (the rule 하늘 폭포 found, 2026-11-23): the monster with the most others round it, the ones that
    // have arrived counting double, a spot far from the middle of the picture counting for less
    // how far along d (a screen-plane way) from P the picture reaches on either side: [back (≤ 0), ahead (≥ 0)]
    function screenSpan(P, d) {
      function out(s) { var q = P.clone().addScaledVector(d, s).project(sc.camera); return Math.abs(q.x) > 1.05 || Math.abs(q.y) > 1.05; }
      var a = 0, b = 0;
      while (a > -30 && !out(a)) a -= 0.25;
      while (b < 30 && !out(b)) b += 0.25;
      return [a, b];
    }
    // (2026-12-02, 형: 스킬 이상하게 날아가는 것 — at attack speed x2 every monster falls to the first blow and the next ones
    // walk in from every edge; the pictures stay as they were, only where they go is fixed)
    // onScreen(m, top): its middle inside the picture, under top (the top bar's lower edge)
    function onScreen(m, top) { var p = V(m.x, 0.6, m.z).project(sc.camera); return Math.abs(p.x) <= 1 && p.y >= -1 && p.y <= (top === undefined ? 1 : top); }
    // the monster standing nearest (x, z), within r; null if none
    // (2026-12-02 2nd, 형: 스킬 나가는 방향·자리·타이밍 이상 → 셋 다 고쳐) the part of the picture the fight shows: under the
    // top bar, over the quest line and skill buttons (things drawn below that line were hidden behind the buttons)
    function floorLine() {
      var cv = sc.renderer && sc.renderer.domElement, r = cv && cv.getBoundingClientRect && cv.getBoundingClientRect(), y = -1;
      if (!r || !r.height || typeof document === 'undefined') return y;
      ['#quest', '#skillbar'].forEach(function (q) {
        var el = document.querySelector(q), b = el && el.getBoundingClientRect();
        if (b && b.width > 0 && b.height > 0) y = Math.max(y, 1 - 2 * (b.top - r.top) / r.height);
      });
      return y;
    }
    function picY(y) { return y >= floorLine() + 0.06 && y <= barLine() - 0.04; }
    function onPic(m) { var p = V(m.x, 0.6, m.z).project(sc.camera); return Math.abs(p.x) <= 0.9 && picY(p.y); }
    // a point on the ground (x, z) drawn in toward the wizard until it is on that part of the picture
    function toPic(x, z) {
      var H = sc.heroState ? sc.heroState() : { x: 0, z: 0 }, q = { x: x, z: z };
      for (var i = 0; i < 16; i++) { var pp = V(q.x, 0.6, q.z).project(sc.camera); if (Math.abs(pp.x) <= 0.85 && picY(pp.y)) break; q.x += (H.x - q.x) * 0.2; q.z += (H.z - q.z) * 0.2; }
      return q;
    }
    function nearLive(x, z, r) { var best = null, bd = r; sc.mobs().forEach(function (m) { if (!m.alive) return; var d = Math.hypot(m.x - x, m.z - z); if (d <= bd) { bd = d; best = m; } }); return best; }
    function crowdCentre(list) {
      var REACH = 2.4, arrived = list.filter(function (m) { return m.arrived; }), cand = arrived.length ? arrived : list;
      function score(m) {
        var n = 0, p = V(m.x, 0.6, m.z).project(sc.camera), off = Math.hypot(p.x / 0.55, (p.y - 0.05) / 0.45);
        list.forEach(function (o) { if (Math.hypot(o.x - m.x, (o.z - m.z) / 0.8) <= REACH) n += o.arrived ? 1 : 0.5; });
        return n - 1.6 * off * off;
      }
      return cand.reduce(function (best, m) { return score(m) > score(best) ? m : best; });
    }
    // the reach of the 30% share round 소닉붐 화살's target: fixed like 물방울 감옥's (1.8) — c.hitScale grows with the skill
    // level and at 50 would reach the whole field
    // (2026-12-09 밸런스) 1.8 → 2.1, both: as far as the other one-monster spells spread theirs (1.9–2.3)
    var SPLASH_R = 2.1;
    function blow(power, hold) { if (hold) sc.hitStop(hold); sc.shake(power); }

    // ---------- a cat's paw of wind (응축공기폭탄): one big pad and four toe pads, drawn by distance in a flat square ----------
    // uv -1..1, toes toward +y. uFill: how full the inside is (see-through mint with streaks of wind running through it);
    // uRim: the bright band just inside the outline; uRing: only the outline (the blast front); the edge pass lays the deep
    // teal line just outside it. uT runs the streaks.
    var PAW_SDF = 'varying vec2 vUv;uniform float uT,uAlpha,uFill,uRim,uRing,uW;uniform vec3 uCol;' +
      'float sdE(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return (length(q)-1.0)*min(r.x,r.y);}' +
      'float paw(vec2 p){float d=sdE(p,vec2(0.0,-0.3),vec2(0.5,0.4));d=min(d,sdE(p,vec2(-0.62,0.2),vec2(0.18,0.22)));' +
      'd=min(d,sdE(p,vec2(-0.23,0.52),vec2(0.2,0.24)));d=min(d,sdE(p,vec2(0.23,0.52),vec2(0.2,0.24)));d=min(d,sdE(p,vec2(0.62,0.2),vec2(0.18,0.22)));return d;}';
    var PAW_CORE = PAW_SDF + 'void main(){vec2 p=vUv*2.0-1.0;float d=paw(p);' +
      'float inside=1.0-smoothstep(-0.006,0.006,d);' +
      'float wind=0.5+0.5*sin((p.x*0.8+p.y*5.0)*3.2-uT*16.0);wind=pow(wind,3.0);' +
      'float rim=(1.0-smoothstep(0.0,uW,-d))*inside;' +
      'float ring=1.0-smoothstep(uW*0.32,uW*0.5,abs(d+uW*0.5));' +
      'float a=inside*uFill*(0.1+0.32*wind)+rim*uRim*0.75+ring*uRing;' +
      'vec3 col=mix(uCol,vec3(1.0),clamp(rim*uRim*0.35+ring*uRing*0.55+inside*uFill*wind*0.12,0.0,1.0));' +
      'gl_FragColor=vec4(col,clamp(a,0.0,1.0)*uAlpha);}';
    var PAW_EDGE = PAW_SDF + 'void main(){vec2 p=vUv*2.0-1.0;float d=paw(p);' +
      'float band=smoothstep(0.0,0.008,d)*(1.0-smoothstep(uW*0.22,uW*0.45,d));' +
      'gl_FragColor=vec4(uCol,band*uAlpha*0.7*min(1.0,max(uFill,max(uRim,uRing))));}';
    // pawPlane(flat): a paw that stands facing the camera (flat false) or lies on the ground, toes away from the camera.
    // set(pos, radius, o): o.fill, o.rim, o.ring, o.alpha, o.w (band width in uv), o.t (time for the streaks)
    function pawPlane(flat, order) {
      function mk(fs, add, col) {
        return new T.ShaderMaterial({ vertexShader: PAW_VS, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
          blending: PAINT(add),
          uniforms: { uT: { value: 0 }, uAlpha: { value: 1 }, uFill: { value: 0 }, uRim: { value: 0 }, uRing: { value: 0 }, uW: { value: 0.1 }, uCol: { value: new T.Color(col) } } });
      }
      var edge = addMesh(new T.Mesh(PLANE, mk(PAW_EDGE, false, NAVY)), order || 6), core = addMesh(new T.Mesh(PLANE, mk(PAW_CORE, true, SILVER)), (order || 6) + 0.01);
      edge.userData.shareGeo = core.userData.shareGeo = true;   // PLANE is shared: never disposed
      if (flat) { edge.rotation.x = core.rotation.x = -Math.PI / 2; }
      var dead = false;
      return {
        set: function (pos, r, o) {
          if (dead) return;
          [edge, core].forEach(function (m) {
            m.position.copy(pos); m.scale.setScalar(r);
            if (!flat) m.quaternion.copy(sc.camera.quaternion);
            var u = m.material.uniforms; u.uT.value = o.t || 0; u.uAlpha.value = o.alpha === undefined ? 1 : o.alpha;
            u.uFill.value = o.fill || 0; u.uRim.value = o.rim || 0; u.uRing.value = o.ring || 0; u.uW.value = o.w || 0.1;
          });
        },
        kill: function () { if (dead) return; dead = true; kill(edge); kill(core); }
      };
    }

    // ---------- painted cards (2026-12-03 시안 2: 「종이 띠」 → 빛과 바람으로 칠한 그림) ----------
    // The wind sword, the crescent of light and the slash are painted once on a canvas (bright inside, a soft sky-blue glow
    // round, a fine navy line so they hold on bright sand) and drawn as cards facing the camera, turned on the screen plane.
    var TEXC = CW._windTex || (CW._windTex = {});
    function paintTex(key, w, h, draw) {
      if (TEXC[key]) return TEXC[key];
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
      var t = new T.CanvasTexture(cv); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return (TEXC[key] = t);
    }
    // the wind sword, its point at the right: a slim blade with a fuller line, a guard, a grip, a ribbon of wind round it
    // (2026-12-04, 형: 칼 디자인 좀 더 무섭고 화려하게) a storm blade: a dark steel core with icy glowing edges, barbs swept
    // back along both edges, a glowing rune line, a guard of fangs swept forward round a glowing gem, a spiked pommel, two
    // ribbons of storm (white and violet) wound round it - its point at the right, as before (512 x 128, point at 490)
    function swordTex() {
      return paintTex('sword2', 512, 128, function (x, W, H) {
        var cy = H / 2, B = 186, L = 304, bw = 17, n = 7;
        function edgeW(t) { return bw * (1 - 0.25 * t); }
        function blade() {
          x.beginPath(); x.moveTo(B, cy - bw);
          var seg = L * 0.8 / n;
          for (var k = 0; k < n; k++) { var xs = B + k * seg, t1 = (k + 0.3) / n * 0.8, t2 = (k + 1) / n * 0.8;
            x.lineTo(xs + seg * 0.3, cy - edgeW(t1) - 10); x.lineTo(xs + seg, cy - edgeW(t2)); }
          x.lineTo(B + L, cy);
          for (var k2 = n - 1; k2 >= 0; k2--) { var xs2 = B + k2 * seg, u1 = (k2 + 0.3) / n * 0.8, u0 = k2 / n * 0.8;
            x.lineTo(xs2 + seg * 0.3, cy + edgeW(u1) + 10); x.lineTo(xs2, cy + edgeW(u0)); }
          x.closePath();
        }
        var g = x.createLinearGradient(0, cy - bw - 10, 0, cy + bw + 10);
        g.addColorStop(0, '#f4fdff'); g.addColorStop(0.16, '#7cc8ff'); g.addColorStop(0.36, '#1f3f86'); g.addColorStop(0.5, '#0b1736');
        g.addColorStop(0.64, '#1f3f86'); g.addColorStop(0.84, '#7cc8ff'); g.addColorStop(1, '#f4fdff');
        // the glow: icy cyan, a violet haze behind it
        x.save(); x.shadowColor = 'rgba(170,120,255,0.9)'; x.shadowBlur = 30; blade(); x.fillStyle = g; x.fill(); x.restore();
        x.save(); x.shadowColor = 'rgba(90,210,255,1)'; x.shadowBlur = 18; blade(); x.fillStyle = g; x.fill(); x.restore();
        x.lineJoin = 'miter'; x.strokeStyle = '#08112b'; x.lineWidth = 3; blade(); x.stroke();
        x.strokeStyle = 'rgba(235,250,255,0.95)'; x.lineWidth = 1.2; blade(); x.stroke();
        // the rune line down its middle, burning cyan, with marks along it
        x.save(); x.shadowColor = 'rgba(80,230,255,1)'; x.shadowBlur = 10; x.strokeStyle = '#9ff0ff'; x.lineWidth = 3; x.lineCap = 'round';
        x.beginPath(); x.moveTo(B + 8, cy); x.lineTo(B + L * 0.86, cy); x.stroke();
        x.fillStyle = '#e9fdff';
        for (var r = 0; r < 6; r++) { var rx = B + 26 + r * 38; x.beginPath(); x.moveTo(rx, cy - 6); x.lineTo(rx + 5, cy); x.lineTo(rx, cy + 6); x.lineTo(rx - 5, cy); x.closePath(); x.fill(); }
        x.restore();
        // the guard: fangs swept forward, three a side, round a glowing gem
        function guard() {
          x.beginPath(); x.moveTo(B + 6, cy - 12);
          x.lineTo(B + 34, cy - 54); x.lineTo(B + 6, cy - 30); x.lineTo(B + 18, cy - 62); x.lineTo(B - 6, cy - 34); x.lineTo(B - 2, cy - 58); x.lineTo(B - 16, cy - 20);
          x.quadraticCurveTo(B - 22, cy, B - 16, cy + 20);
          x.lineTo(B - 2, cy + 58); x.lineTo(B - 6, cy + 34); x.lineTo(B + 18, cy + 62); x.lineTo(B + 6, cy + 30); x.lineTo(B + 34, cy + 54); x.lineTo(B + 6, cy + 12);
          x.closePath();
        }
        var gg = x.createLinearGradient(B - 20, 0, B + 34, 0); gg.addColorStop(0, '#0d1a40'); gg.addColorStop(0.6, '#2b4f9c'); gg.addColorStop(1, '#bfe9ff');
        x.save(); x.shadowColor = 'rgba(90,210,255,1)'; x.shadowBlur = 14; guard(); x.fillStyle = gg; x.fill(); x.restore();
        x.strokeStyle = '#08112b'; x.lineWidth = 2.5; guard(); x.stroke();
        x.strokeStyle = 'rgba(200,240,255,0.9)'; x.lineWidth = 1; guard(); x.stroke();
        var gem = x.createRadialGradient(B - 4, cy - 3, 1, B - 4, cy, 11); gem.addColorStop(0, '#ffffff'); gem.addColorStop(0.4, '#7ff0ff'); gem.addColorStop(1, '#7a4dff');
        x.save(); x.shadowColor = 'rgba(140,240,255,1)'; x.shadowBlur = 16; x.fillStyle = gem; x.beginPath(); x.arc(B - 4, cy, 10, 0, 7); x.fill(); x.restore();
        x.strokeStyle = '#08112b'; x.lineWidth = 2; x.beginPath(); x.arc(B - 4, cy, 10, 0, 7); x.stroke();
        // the grip, bound in glowing cord, and a spiked pommel
        x.fillStyle = '#16244c'; x.fillRect(B - 82, cy - 7, 64, 14); x.strokeStyle = '#08112b'; x.lineWidth = 2; x.strokeRect(B - 82, cy - 7, 64, 14);
        x.strokeStyle = 'rgba(120,225,255,0.95)'; x.lineWidth = 2; for (var q = 0; q < 6; q++) { x.beginPath(); x.moveTo(B - 79 + q * 10.5, cy - 7); x.lineTo(B - 71 + q * 10.5, cy + 7); x.stroke(); }
        x.save(); x.shadowColor = 'rgba(90,210,255,1)'; x.shadowBlur = 12; x.fillStyle = '#2b4f9c';
        x.beginPath(); x.moveTo(B - 82, cy - 12); x.lineTo(B - 112, cy); x.lineTo(B - 82, cy + 12); x.lineTo(B - 90, cy); x.closePath(); x.fill(); x.restore();
        x.strokeStyle = '#08112b'; x.lineWidth = 2; x.stroke();
        // two ribbons of storm wound round it
        x.save(); x.lineCap = 'round';
        var rib = [['rgba(255,255,255,0.95)', 'rgba(140,215,255,1)', 0, 3.5], ['rgba(205,175,255,0.9)', 'rgba(150,100,255,1)', Math.PI, 3]];
        rib.forEach(function (rb) { x.shadowColor = rb[1]; x.shadowBlur = 9; x.strokeStyle = rb[0]; x.lineWidth = rb[3]; x.beginPath();
          for (var t = 0; t <= 1; t += 0.01) { var px = B - 74 + t * (L + 44), py = cy + Math.sin(t * 14 + rb[2]) * 34 * (1 - t * 0.75); if (t) x.lineTo(px, py); else x.moveTo(px, py); }
          x.stroke(); });
        // glints on the edge and the point
        x.shadowColor = 'rgba(255,255,255,1)'; x.shadowBlur = 8; x.fillStyle = '#ffffff';
        [[B + L - 4, cy, 9], [B + L * 0.42, cy - 18, 6], [B + L * 0.7, cy + 15, 5]].forEach(function (g3) { var a = g3[0], b = g3[1], z = g3[2];
          x.beginPath(); x.moveTo(a - z, b); x.lineTo(a, b - z * 0.25); x.lineTo(a + z, b); x.lineTo(a, b + z * 0.25); x.closePath(); x.fill();
          x.beginPath(); x.moveTo(a, b - z); x.lineTo(a + z * 0.25, b); x.lineTo(a, b + z); x.lineTo(a - z * 0.25, b); x.closePath(); x.fill(); });
        x.restore();
      });
    }
    // a soft tail of light (bright at the right end, gone at the left)
    function tailTex() {
      return paintTex('tail2', 256, 64, function (x, W, H) {
        var g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(150,110,255,0)'); g.addColorStop(0.45, 'rgba(150,120,255,0.4)'); g.addColorStop(0.8, 'rgba(120,210,255,0.65)'); g.addColorStop(1, 'rgba(255,255,255,0.95)');
        x.fillStyle = g; x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H * 0.12); x.lineTo(W, H * 0.88); x.closePath(); x.fill();
        var g2 = x.createLinearGradient(0, 0, W, 0); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, 'rgba(255,255,255,1)');
        x.fillStyle = g2; x.fillRect(W * 0.2, H / 2 - 2, W * 0.8, 4);
      });
    }
    // the crescent of light, its curve leading to the right: a white cutting edge, sky blue behind it fading to nothing
    function crescentTex() {
      return paintTex('crescent', 512, 512, function (x, W, H) {
        var cx = 96, cy = H / 2, R = 360, a0 = -0.72, a1 = 0.72, TH = 200, N = 80;
        for (var i = 0; i < N; i++) {
          var t = i / N, a = a0 + (a1 - a0) * t, b = a + (a1 - a0) / N + 0.004, w = TH * Math.pow(Math.sin(Math.PI * t), 0.8);
          var g = x.createRadialGradient(cx, cy, R - w, cx, cy, R);
          g.addColorStop(0, 'rgba(120,190,255,0)'); g.addColorStop(0.3, 'rgba(150,210,255,0.5)'); g.addColorStop(0.7, 'rgba(205,235,255,0.9)'); g.addColorStop(0.9, 'rgba(240,250,255,1)'); g.addColorStop(1, 'rgba(255,255,255,1)');
          x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, a, b); x.arc(cx, cy, R - w, b, a, true); x.closePath(); x.fill();
        }
        // speed lines inside it
        x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineCap = 'round';
        for (var j = 0; j < 6; j++) { x.lineWidth = 3 - j * 0.3; x.beginPath(); x.arc(cx, cy, R - 30 - j * 18, a0 * (0.8 - j * 0.08), a1 * (0.8 - j * 0.08)); x.stroke(); }
        // the cutting edge: glowing white, a navy line just outside it
        x.save(); x.shadowColor = 'rgba(120,205,255,1)'; x.shadowBlur = 26; x.strokeStyle = '#ffffff'; x.lineWidth = 14; x.beginPath(); x.arc(cx, cy, R - 6, a0 * 0.97, a1 * 0.97); x.stroke(); x.stroke(); x.restore();
        x.strokeStyle = 'rgba(30,65,125,0.9)'; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, R + 5, a0 * 0.9, a1 * 0.9); x.stroke();
      });
    }
    // (2026-12-03 4th, 형: 초승달이 안 보이고 칼날 느낌이 없어) a solid moon-shaped blade, its curve leading to the right:
    // two sharp points, a white cutting edge outside, deep blue inside, a navy line all round, a glow - nothing see-through
    function moonBladeTex() {
      return paintTex('moonblade', 320, 512, function (x, W, H) {
        var cy = H / 2, h = 228, off = 74, R = Math.sqrt(h * h + off * off / 4), x1 = W - 14 - R, x2 = x1 - off;
        var t1 = Math.atan2(h, -off / 2), t2 = Math.atan2(h, off / 2);
        function path() { x.beginPath(); x.arc(x1, cy, R, -t1, t1, false); x.arc(x2, cy, R, t2, -t2, true); x.closePath(); }
        var g = x.createRadialGradient(x2, cy, R - 2, x2, cy, R + off);
        g.addColorStop(0, '#2c64b8'); g.addColorStop(0.35, '#5aa6ef'); g.addColorStop(0.7, '#bfe6ff'); g.addColorStop(0.9, '#ffffff'); g.addColorStop(1, '#ffffff');
        x.save(); x.shadowColor = 'rgba(90,190,255,1)'; x.shadowBlur = 26; path(); x.fillStyle = g; x.fill(); x.fill(); x.restore();
        path(); x.fillStyle = g; x.fill();
        x.lineJoin = 'miter'; x.strokeStyle = '#14305c'; x.lineWidth = 6; path(); x.stroke();
        // a hard white glint just inside the cutting edge, and a fine bright line along the inner curve
        x.lineCap = 'round'; x.strokeStyle = '#ffffff'; x.lineWidth = 7; x.beginPath(); x.arc(x1, cy, R - 9, -t1 * 0.62, t1 * 0.62); x.stroke();
        x.strokeStyle = 'rgba(200,235,255,0.9)'; x.lineWidth = 2.5; x.beginPath(); x.arc(x2, cy, R + 8, -t2 * 0.7, t2 * 0.7); x.stroke();
      });
    }
    // a slash: a long thin lens of white light, a sky-blue glow, a navy line round it
    function slashTex() {
      return paintTex('slash', 512, 64, function (x, W, H) {
        var cy = H / 2, m = 14, hw = 9;
        function lens(h) { x.beginPath(); x.moveTo(m, cy); x.quadraticCurveTo(W / 2, cy - h * 2, W - m, cy); x.quadraticCurveTo(W / 2, cy + h * 2, m, cy); x.closePath(); }
        x.save(); x.shadowColor = 'rgba(110,200,255,1)'; x.shadowBlur = 16; lens(hw + 2); x.fillStyle = '#24457a'; x.fill(); x.restore();
        lens(hw); x.fillStyle = '#ffffff'; x.fill();
      });
    }
    var CARD_VS = 'varying vec2 vUv;varying float vWY;void main(){vUv=uv;vWY=(modelMatrix*vec4(position,1.0)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
    var CARD_FS = 'uniform sampler2D uMap;uniform float uAlpha,uClipY,uWhite;varying vec2 vUv;varying float vWY;' +
      'void main(){if(vWY>uClipY)discard;float f=clamp((uClipY-vWY)/0.4,0.0,1.0);vec4 c=texture2D(uMap,vUv);c.rgb=mix(c.rgb,vec3(1.0),clamp(uWhite,0.0,1.0)*c.a);' +
      // (2026-12-04) melting into the hole's face: fading and paling over the last 0.4 below it (cut off in a hard square edge)
      'c.rgb=mix(c.rgb,vec3(0.85,0.95,1.0),(1.0-f)*0.6);gl_FragColor=vec4(c.rgb,c.a*uAlpha*f);}';
    var QZ = new T.Quaternion(), ZAX = new T.Vector3(0, 0, 1);
    // card(tex, order): set(pos, ang, len, hgt, o) - its middle at pos, turned ang on the screen plane, len along / hgt across;
    // o.alpha, o.white, o.clipY (nothing drawn above this height)
    function card(tex, order) {
      var m = addMesh(new T.Mesh(PLANE, new T.ShaderMaterial({ vertexShader: CARD_VS, fragmentShader: CARD_FS, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
        blending: T.NormalBlending, uniforms: { uMap: { value: tex }, uAlpha: { value: 0 }, uClipY: { value: 1e6 }, uWhite: { value: 0 } } })), order || 6.46);
      m.userData.shareGeo = true; var dead = false;
      return {
        set: function (pos, ang, len, hgt, o) {
          if (dead) return; o = o || {};
          m.position.copy(pos); m.quaternion.copy(sc.camera.quaternion).multiply(QZ.setFromAxisAngle(ZAX, ang)); m.scale.set(len / 2, hgt / 2, 1);
          var u = m.material.uniforms; u.uAlpha.value = o.alpha === undefined ? 1 : o.alpha; u.uWhite.value = o.white || 0; u.uClipY.value = o.clipY === undefined ? 1e6 : o.clipY;
        },
        kill: function () { if (!dead) { dead = true; kill(m); } }
      };
    }
    // a painted slash that is drawn in from its back end and fades: at P, turned ang, len long (boss bigger)
    function slashAt(P, ang, len, hgt, life, delay) {
      var sl = card(slashTex(), 6.5), t = -(delay || 0), d = V(1, 0, 0).applyQuaternion(sc.camera.quaternion).multiplyScalar(Math.cos(ang)).addScaledVector(V(0, 1, 0).applyQuaternion(sc.camera.quaternion), Math.sin(ang));
      tick(function (dt) {
        t += dt; if (t < 0) return false;
        var k = Math.min(1, t / life), h = Math.min(1, k * 4), L = len * h;
        sl.set(P.clone().addScaledVector(d, -(len - L) / 2), ang, L, hgt * (1 + 0.3 * k), { alpha: k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55, white: 0.4 * (1 - k) });
        if (k < 1) return false; sl.kill(); return true;
      });
    }

    // ---------- 1. 칼바람 일섬 (every monster, the job's own skill) ----------
    // (2nd, 형: X 쳐지는 게 별로, 임팩트가 너무 없다) One great stroke instead of marks: wind is drawn into the staff as the
    // wizard winds up (the field darkening), then giant blades of wind slash right across the screen from edge to edge, one
    // through each row of the crowd, 샥-샥-샥 — each leaves a thin seam of light hanging in the air and the monsters it went
    // through stop dead; a held silence, the seams glinting — then 착: every seam bursts open, the air above and below it
    // peeling apart, blades of wind thrown out all along it, every monster cut at once (held beat, slow motion, the hardest
    // shake). Straight strokes and a delayed cut — not 6차 초승달 베기's three curved blades passing over.
    // a straight line of light on the screen plane through P: ang its slant, len its length, w its width. set(o): o.head
    // (0 → 1 drawn in), o.alpha, o.grow (scale about P), o.apart (slid along the screen's up, either way), o.white
    function cutLine(P, ang, len, w) {
      var cam = sc.camera, right = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion);
      var d = right.clone().multiplyScalar(Math.cos(ang)).addScaledVector(up, Math.sin(ang)), n = right.clone().multiplyScalar(-Math.sin(ang)).addScaledVector(up, Math.cos(ang));
      var pts = []; for (var i = 0; i <= 16; i++) pts.push(d.clone().multiplyScalar((i / 16 - 0.5) * len).add(P));
      var geo = ribbonGeo(pts, w);
      // the geometry in the line's own frame (so it can grow and slide about its middle)
      var pos = geo.attributes.position; for (var k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) - P.x, pos.getY(k) - P.y, pos.getZ(k) - P.z);
      // (a very thin line — a needle of light, a thin shaft — is drawn once, without the teal line round it: too thin for
      // it to show, and every pass is one more draw on the phone)
      var core = addMesh(new T.Mesh(geo, ribMat(RIB_CORE, PALE, true)), 6.41), ms = [core];
      if (w >= 0.05) ms.unshift(addMesh(new T.Mesh(geo.clone(), ribMat(RIB_EDGE, NAVY, false)), 6.4));
      ms.forEach(function (m) { m.position.copy(P); m.material.uniforms.uTail.value = 4; m.material.uniforms.uHead.value = 0; });
      var dead = false;
      return {
        n: n, d: d,
        set: function (o) {
          if (dead) return;
          ms.forEach(function (m) {
            var u = m.material.uniforms; u.uHead.value = (o.head === undefined ? 1 : o.head) * 1.02; u.uAlpha.value = (o.alpha === undefined ? 1 : o.alpha) * (m === core ? 1 + (o.white || 0) : 1); u.uClipY.value = o.clipY === undefined ? 1e6 : o.clipY;
            m.scale.setScalar(o.grow || 1); m.position.copy(P).addScaledVector(n, o.apart || 0); if (o.at) m.position.add(o.at);
          });
        },
        kill: function () { if (dead) return; dead = true; ms.forEach(kill); }
      };
    }
    // liveLine(w): a thin straight line of light whose two ends move every frame (the bow's string) — one mesh made once,
    // its points rewritten in place (not a new line every frame). span(A, B, a): from A to B, a its brightness
    function liveLine(w) {
      var NP = 9, pts = []; for (var i = 0; i < NP; i++) pts.push(V(i, 0, 0));
      var geo = ribbonGeo(pts, w), pos = geo.attributes.position, m = addMesh(new T.Mesh(geo, ribMat(RIB_CORE, PALE, true)), 6.41);
      m.material.uniforms.uTail.value = 4; m.material.uniforms.uHead.value = 1.02; m.material.uniforms.uAlpha.value = 0;
      var tan = new T.Vector3(), view = new T.Vector3(), side = new T.Vector3(), p = new T.Vector3(), dead = false;
      return {
        span: function (A, B, a) {
          if (dead) return;
          tan.subVectors(B, A).normalize();
          for (var j = 0; j < NP; j++) {
            p.lerpVectors(A, B, j / (NP - 1)); view.subVectors(sc.camera.position, p).normalize();
            side.crossVectors(tan, view); if (side.lengthSq() < 1e-6) side.crossVectors(tan, UPV); side.normalize().multiplyScalar(w / 2);
            pos.setXYZ(j * 2, p.x - side.x, p.y - side.y, p.z - side.z); pos.setXYZ(j * 2 + 1, p.x + side.x, p.y + side.y, p.z + side.z);
          }
          pos.needsUpdate = true; m.material.uniforms.uAlpha.value = a;
        },
        kill: function () { if (!dead) { dead = true; kill(m); } }
      };
    }
    // a blade of wind: aU along it, aV across (1 = the cutting edge, or 0 with flip). Pointed at both ends, thickest in the
    // middle; a crisp white edge, mint behind it fading out toward the back, a glint running along the edge (uGlint); the
    // edge pass is a fine deep teal line round its outline so it holds on bright ground. uHead: drawn in from the tail.
    var BLADE_HEAD = 'uniform vec3 uCol;uniform float uEdgeW,uHead,uAlpha,uGlint,uFlip,uT,uStyle,uClipY;varying float vU;varying float vV;varying float vWY;' +
      'void main(){if(vWY>uClipY)discard;if(vU>uHead)discard;float u=vU/max(uHead,0.001);float th=0.9*pow(max(sin(3.14159*u),0.0),0.6);' +
      'float vv=mix(vV,1.0-vV,uFlip);float fe=(1.0-vv)-0.06;';
    var BLADE_CORE = BLADE_HEAD + 'if(fe<0.0||fe>th)discard;float k=fe/max(th,0.001);' +
      'float edge=1.0-smoothstep(0.0,0.06,k);vec3 col=mix(vec3(1.0),uCol,smoothstep(0.02,0.14,k));' +
      'float gq=(u-uGlint)*14.0;float g=exp(-gq*gq)*(1.0-smoothstep(0.0,0.35,k));col+=vec3(g*0.9);' +
      'float grain=pow(0.5+0.5*sin(u*70.0-uT*38.0+k*9.0+sin(u*13.0+uT*5.0)*2.0),10.0)*(1.0-k*0.7)*1.1;' +
      'float bevel=(1.0-smoothstep(0.0,0.035,abs(k-0.36)))*0.55;col+=vec3(grain+bevel*0.6);' +
      'vec3 prism=0.5+0.5*cos(6.2832*(u*1.6-uT*2.2+vec3(0.0,0.33,0.67)));col=mix(col,mix(vec3(1.0),prism,0.4),(1.0-smoothstep(0.0,0.16,k))*0.25);' +
      'float a=(1.0-smoothstep(0.25,1.0,k))*0.8+edge*0.6+g+grain*0.6+bevel*0.5;' +
      // style 1, a feather: a quill down its middle, barbs slanting off it
      'if(uStyle>0.5&&uStyle<1.5){float quill=1.0-smoothstep(0.0,0.06,abs(k-0.5));float barb=pow(0.5+0.5*sin(u*58.0-abs(k-0.5)*22.0),7.0)*(1.0-smoothstep(0.75,1.0,k));' +
      'col+=vec3(quill*0.7+barb*0.35);a+=quill*0.55+barb*0.3;}' +
      // style 2, engraved: a lattice of diamonds along it with a stud of light in each
      'if(uStyle>1.5){float cc=abs(fract(u*8.0+0.5)-0.5)*2.0;float dia=1.0-smoothstep(0.0,0.07,abs(cc*0.8-abs(k-0.45)*1.6));' +
      'float stud=1.0-smoothstep(0.0,0.08,length(vec2((fract(u*8.0)-0.5)*2.6,(k-0.45)*1.4)));col+=vec3(dia*0.45+stud*0.9);a+=dia*0.35+stud*0.6;}' +
      'gl_FragColor=vec4(col,clamp(a,0.0,1.0)*uAlpha);}';
    var BLADE_EDGE = BLADE_HEAD + 'float d=fe<0.0?-fe:(fe>th?fe-th:-1.0);if(d<0.0||d>uEdgeW)discard;' +
      'gl_FragColor=vec4(uCol,min(1.0,(1.0-d/uEdgeW)*1.6)*uAlpha*smoothstep(0.0,0.08,th));}';
    function bladeMat(fs, col, add) {
      return new T.ShaderMaterial({ vertexShader: RIB_VS, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
        blending: PAINT(add),
        uniforms: { uCol: { value: new T.Color(col) }, uHead: { value: 0 }, uAlpha: { value: 1 }, uGlint: { value: -1 }, uFlip: { value: 0 }, uT: { value: 0 }, uStyle: { value: 0 }, uClipY: { value: 1e6 }, uEdgeW: { value: 0.085 } } });
    }
    // bladeLine(P, ang, len, w, o): a blade on the screen plane through P along ang, w its greatest width; o.bend (how far
    // its middle bows toward its edge side), o.flip (its edge on the other side), o.style (1 feather, 2 engraved). set(o): o.head, o.alpha, o.glint (0..1
    // along it), o.apart (slid along the screen's up), o.grow
    function bladeLine(P, ang, len, w, o) {
      o = o || {};
      var cam = sc.camera, right = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion);
      var d = right.clone().multiplyScalar(Math.cos(ang)).addScaledVector(up, Math.sin(ang)), n = right.clone().multiplyScalar(-Math.sin(ang)).addScaledVector(up, Math.cos(ang));
      var sideN = o.flip ? -1 : 1, pts = [];
      for (var i = 0; i <= 24; i++) { var t = i / 24; pts.push(d.clone().multiplyScalar((t - 0.5) * len).addScaledVector(n, sideN * (o.bend || 0) * Math.sin(Math.PI * t)).add(P)); }
      var geo = ribbonGeo(pts, w), pos = geo.attributes.position;
      for (var k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) - P.x, pos.getY(k) - P.y, pos.getZ(k) - P.z);
      // ribbonGeo puts aV 1 on the side of cross(tangent, view): make that the side the edge faces (n, or -n with flip)
      var tan = d, view = cam.position.clone().sub(P).normalize(), side = new T.Vector3().crossVectors(tan, view), flipAV = side.dot(n) * sideN < 0 ? 1 : 0;
      // (a narrow blade — a barb, the bow's fine outer lines — is drawn once, without the teal line round it)
      var ms = [addMesh(new T.Mesh(geo, bladeMat(BLADE_CORE, PALE, true)), 6.46)];
      if (w >= 0.1) ms.unshift(addMesh(new T.Mesh(geo.clone(), bladeMat(BLADE_EDGE, NAVY, false)), 6.45));
      ms.forEach(function (m) { m.position.copy(P); m.material.uniforms.uFlip.value = flipAV; m.material.uniforms.uStyle.value = o.style || 0; if (o.edgeW) m.material.uniforms.uEdgeW.value = o.edgeW; });
      var dead = false;
      return {
        n: n, d: d,
        set: function (q) {
          if (dead) return;
          ms.forEach(function (m) {
            var u = m.material.uniforms; u.uHead.value = q.head === undefined ? 1 : q.head; u.uAlpha.value = q.alpha === undefined ? 1 : q.alpha; u.uGlint.value = q.glint === undefined ? -1 : q.glint; u.uT.value = q.t || 0; u.uClipY.value = q.clipY === undefined ? 1e6 : q.clipY;
            m.scale.setScalar(q.grow || 1); m.position.copy(P).addScaledVector(n, q.apart || 0).addScaledVector(d, q.along || 0); if (q.at) m.position.add(q.at);
          });
        },
        kill: function () { if (dead) return; dead = true; ms.forEach(kill); }
      };
    }
    S.galeSlash = function (c) {
      var list = c.pool(); if (!list.length) return;
      c.plain = true;
      // (2nd) the cut lands just after the last blade has crossed (0.68 s before, after the next skill had begun)
      var WIND = c.D(0.14), GAP = c.D(0.05), FLY0 = c.D(0.95), CUT;   // (2026-12-02, 형: 칼날 지나가는 게 빨라서 안 보여 — the blade flies 0.3 s and the cut waits for the last one)
      sc.heroPose('gale', WIND, c.col);
      if (!(CW.fxOff && CW.fxOff.dim)) sc.dim(0.22, CUT + c.D(0.2));
      var dir = sc.heroState && sc.heroState().faceT < 0 ? -1 : 1, cam = sc.camera;
      // the rows of the crowd as the screen shows them (up to three): each gets one stroke through its middle
      // only the ones on the picture make the rows (a stroke went through the empty middle between two walking in at the edges)
      var seen = list.filter(onPic), byRow = seen.length ? seen : list;
      var rows = [], scr = byRow.map(function (m) { var p = sc.mobPos(m); return { m: m, p: p, y: p.clone().project(cam).y }; }).sort(function (a, b) { return a.y - b.y; });
      var span = scr[scr.length - 1].y - scr[0].y, nR = span < 0.18 ? 1 : span < 0.45 ? 2 : 3;
      for (var r = 0; r < nR; r++) rows.push(scr.slice(Math.floor(r * scr.length / nR), Math.floor((r + 1) * scr.length / nR)));
      rows = rows.filter(function (g) { return g.length; });
      CUT = WIND + GAP * Math.max(0, rows.length - 1) + FLY0 + c.D(0.05);
      // wind drawn into the staff while it winds up, a star swelling at its tip, blade shards drawn in
      var tw = 0, FANCY = [0xffffff, 0xe8eeff, 0xffd6f0, 0xfff1b8, 0xd9d2ff];
      tick(function (dt) {
        tw += dt; var tip = sc.heroTip();
        E({ sys: 'norm', pos: tip.clone(), frame: 'star', color: WHITE, size: [0.3 + 0.9 * (tw / WIND), 0.2], life: 0.05, spin: 7, alpha: 0.95 });
        if (Math.random() < 0.5) { var a5 = rr(0, 6.283), d5 = rr(1.2, 1.8), f5 = V(tip.x + Math.cos(a5) * d5, tip.y + Math.sin(a5) * d5 * 0.7, tip.z), t5 = V(tip.x - f5.x, tip.y - f5.y, 0);
          E({ sys: 'norm', pos: f5, vel: t5.clone().multiplyScalar(5.5), frame: 'shard', color: [pick(FANCY), WHITE], size: [0.26, 0.08], life: 0.17, spin: rr(-14, 14), alpha: 0.95 }); }
        if (Math.random() < 0.9) { var a = rr(0, 6.283), dd = rr(1.0, 1.8), from = V(tip.x + Math.cos(a) * dd, tip.y + Math.sin(a) * dd * 0.7, tip.z), to = V(tip.x - from.x, tip.y - from.y, 0);
          E({ sys: 'norm', pos: from, vel: to.clone().multiplyScalar(6), frame: 'streak', color: [WHITE, PALE], size: [0.4, 0.05], life: 0.15, rot: Math.atan2(-to.y, to.x), alpha: 0.9 }); }
        return tw >= WIND;
      });
      // (2026-12-03, 형: 둘 다) the crescent deals 0.4 of the blow as it goes through, 착 the other 0.6 (the whole 1 to any it missed)
      var seams = [], passed = [];
      rows.forEach(function (g, i) {
        after(WIND + GAP * i, function () {
          // (its row may have fallen to the skill before it: the stroke still goes where they stood - it was left out)
          var now = g.filter(function (o) { return o.m.alive; }), from = now.length ? now : g;
          var P = from.reduce(function (s, o) { return s.add(now.length ? sc.mobPos(o.m) : o.p.clone()); }, V(0, 0, 0)).multiplyScalar(1 / from.length);
          // (2nd) the stroke goes through the part of the picture the fight shows (it ran along the very top or under the buttons)
          var pq = toPic(P.x, P.z); P.x = pq.x; P.z = pq.z;
          var ang = dir * (0.16 - 0.1 * i), L = 26;
          // the blade: a whole blade of wind (shorter than the screen so its points show) flying across it fast, the cut
          // seam drawn on behind its point and staying
          // (2nd, 형: 칼날이 엄청 작게 나와) a bigger blade with a broad navy line round it, so it holds on bright ground
          // (3rd, 형: 칼날 좀 더 멋있게·임팩트 있게) a great crescent of wind standing across its way, its curve leading, sweeping
          // across - the long flat leaf read as a surfboard
          // (2026-12-03 시안 2-A 빛 초승달) a painted crescent of light - a glowing white edge leading, sky blue fading behind
          // (2026-12-03 2nd, 형: 초승달이 나와서 날아가서 베는 구조) the crescent is swung out of the staff and flies from the
          // wizard out through the middle of its row, to the edge of the picture - a fan of crescents, one a row
          var O = sc.heroTip().clone(), fly = screenAng(O, P);
          if (O.clone().project(cam).distanceTo(P.clone().project(cam)) < 0.12) fly = ang + (dir > 0 ? 0 : Math.PI);
          // (2026-12-06, 형: 초승달이 대각선이라 세로 화면에선 너무 짧아 안 보여) in an upright picture it is turned toward straight
          // up (or down) - by the picture's width to its height - so it flies the long way across it (on a diagonal it left by
          // the narrow side in a moment)
          var asp0 = cam.aspect || 1;
          if (asp0 < 1) { var upA = Math.sin(fly) >= 0 ? Math.PI / 2 : -Math.PI / 2, dfA = Math.atan2(Math.sin(fly - upA), Math.cos(fly - upA)); fly = upA + dfA * Math.max(0.4, asp0); }
          // (2026-12-03 3rd, 형: 너무 안 보여·임팩트 부족 → 세세하게) five beats: drawn out of the staff white-hot and opening
          // in one beat (a flash, a ring of air bursting, a jolt) → flying fast then slowing, two afterimages behind, a spark and
          // a held beat on every monster it goes through → stopping a little past the last of its row, flashing and shattering
          // into glitter (it flew off the picture in 0.2 s before) → then 착 as before
          var BL = 3.4, CW0 = 3.3, blade = { kill: function () { cres.kill(); ghost.kill(); ghost2.kill(); } }, tb = 0, FLY = FLY0, broke = false, holds = 0;
          var cres = card(moonBladeTex(), 6.47), ghost = card(crescentTex(), 6.46), ghost2 = card(crescentTex(), 6.455);
          blade.d = V(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(Math.cos(fly)).addScaledVector(V(0, 1, 0).applyQuaternion(cam.quaternion), Math.sin(fly));
          blade.n = V(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(-Math.sin(fly)).addScaledVector(V(0, 1, 0).applyQuaternion(cam.quaternion), Math.cos(fly));
          // it flies from just outside one edge of the picture to just outside the other (it ran 13 past either edge in 0.2 s, so it
          // was on the picture for 2-3 frames)
          var span = screenSpan(O, blade.d), far = from.reduce(function (b, o) { return Math.max(b, (now.length ? sc.mobPos(o.m) : o.p).clone().sub(O).dot(blade.d)); }, 0);
          // (2026-12-06, 형: 날아가는 게 너무 짧아 쓰는 느낌이 없어) out to the edge of the picture and past it (it stopped 2.4 past
          // the last of its row and shattered there)
          var A0 = 0.3, A1 = Math.max(A0 + 6, Math.min(L, span[1]) + 1.5);
          // (2026-12-04, 형: 나오는 게 부자연스럽고 너무 빨리 지나가) it grows out of the staff tip as a small point of light,
          // swinging round into its way while it opens (no pop, no grey ring), leaves with a push and glides out more slowly
          var EM = 0.32;   // the part of its flight spent coming out of the staff
          var prevAl = A0;
          function alAt(k) { return k < EM ? A0 + 0.5 * ease3(k / EM) : A0 + 0.5 + (A1 - A0 - 0.5) * (1 - Math.pow(1 - (k - EM) / (1 - EM), 2.2)); }
          var Pc = O.clone().addScaledVector(blade.d, L / 2), seam = cutLine(Pc, fly, L, 0.16);
          var dustC = K.dustCol ? K.dustCol() : 0xd8c8a8;
          seams.push({ seam: seam, P: Pc, ang: fly, rows: now.map(function (o) { return o.m; }) });
          // drawn out: the staff flashes, a ring of air bursts facing the viewer, shards fly off
          sc.shake(0.26); if (sc.punch) sc.punch(0.06);
          var VN = V(0, 0, 1).applyQuaternion(cam.quaternion);
          E({ sys: 'norm', pos: O.clone(), frame: 'flare', color: [WHITE, PALE], size: [0.4, 1.8], ease: 1, life: 0.2, alpha: 0.9 });
          E({ sys: 'norm', pos: O.clone(), frame: 'star', color: [WHITE, PALE], size: [0.6, 1.8], ease: 1, life: 0.12, spin: 6, alpha: 1 });
          for (var eq = 0; eq < N(8, c); eq++) { var ev = blade.d.clone().multiplyScalar(rr(3, 7)).addScaledVector(blade.n, rr(-4, 4));
            E({ sys: 'norm', pos: O.clone(), vel: ev, frame: 'shard', color: [WHITE, PALE], size: [0.26, 0.06], life: rr(0.16, 0.26), drag: 3, spin: rr(-14, 14), alpha: 0.95 }); }
          // speed lines along it
          for (var q = 0; q < N(8, c); q++) { var off = rr(-0.45, 0.45), sp = O.clone().addScaledVector(blade.n, off).addScaledVector(blade.d, rr(2, 8));
            streak(sp.clone().addScaledVector(blade.d, -3), sp.clone().addScaledVector(blade.d, 3), { w: rr(0.04, 0.09), life: c.D(0.16), tail: 0.6, col: WHITE }); }
          tick(function (dt) {
            tb += dt; var k = Math.min(1, tb / FLY), al = alAt(k);
            // white-hot and small out of the staff, full size in one beat, a little bigger as it goes; it fades only at the end
            var bd = blade.d, at0 = bd.clone().multiplyScalar(al), ke = k < EM ? ease3(k / EM) : 1, gs = k < EM ? 0.08 + 0.92 * ke : 1 + 0.12 * (k - EM) / (1 - EM);
            var fa = k > 0.86 ? Math.max(0, 1 - (k - 0.86) / 0.14) : 1, hot = k < EM ? 0.9 * (1 - ke) : 0.08 + 0.22 * Math.max(0, Math.sin(tb * 26));
            var sw0 = k < EM ? -dir * 1.1 * (1 - ke) : 0;   // swung round into its way as it opens
            cres.set(O.clone().add(at0), fly + sw0, CW0 * 0.625 * gs, CW0 * gs, { alpha: fa * Math.min(1, 0.4 + ke), white: hot });
            if (k < EM && Math.random() < 0.8) E({ sys: 'norm', pos: O.clone().add(at0), frame: 'star', color: [WHITE, PALE], size: [0.3 + 0.6 * ke, 0.1], life: 0.08, spin: 8, alpha: 0.9 });
            // (2026-12-04, 형: 초승달도 반짝이는 느낌) glints twinkling along its cutting edge as it flies, one bright gleam running
            // up and down the edge, and a soft shimmer of white over the whole blade
            if (k >= EM && fa > 0.3) {
              var Lw = CW0 * 0.625 * gs, Hw = CW0 * gs, cc = O.clone().add(at0);
              var edge = function (s1) { return cc.clone().addScaledVector(bd, Lw * (0.4 - 0.5 * s1 * s1)).addScaledVector(blade.n, s1 * 0.42 * Hw); };
              for (var gq = 0; gq < 2; gq++) if (Math.random() < 0.75) E({ sys: 'norm', pos: edge(rr(-1, 1)), frame: Math.random() < 0.3 ? 'flare' : 'star', color: [WHITE, pick(FANCY)], size: [rr(0.7, 1.1), 0.1], life: rr(0.12, 0.2), spin: rr(-8, 8), alpha: 1 });
              E({ sys: 'norm', pos: edge(Math.sin(tb * 11)), frame: 'flare', color: WHITE, size: [1.5, 0.6], life: 0.06, alpha: 1 }); E({ sys: 'norm', pos: edge(Math.sin(tb * 11 + 2)), frame: 'star', color: WHITE, size: [1.1, 0.4], life: 0.06, spin: 10, alpha: 1 });
              if (Math.random() < 0.4) E({ sys: 'norm', pos: edge(rr(-0.9, 0.9)).addScaledVector(bd, -rr(0.3, 1.2)), vel: bd.clone().multiplyScalar(-rr(0.5, 1.5)), frame: 'star', color: [WHITE, PALE], size: [0.3, 0.04], life: rr(0.3, 0.45), spin: rr(-6, 6), alpha: 0.95 });
            }
            var a1 = alAt(Math.max(0, k - 0.07)), a2 = alAt(Math.max(0, k - 0.14));
            ghost.set(O.clone().addScaledVector(bd, a1), fly, CW0 * 0.8 * gs, CW0 * 0.94 * gs, { alpha: 0.45 * fa * (k > EM + 0.04 ? 1 : 0) });
            ghost2.set(O.clone().addScaledVector(bd, a2), fly, CW0 * 0.75 * gs, CW0 * 0.88 * gs, { alpha: 0.22 * fa * (k > EM + 0.1 ? 1 : 0) });
            // the end: a flash and it shatters into glitter where it stopped
            if (k > 0.86 && !broke) { broke = true; var ep = O.clone().addScaledVector(bd, al);
              E({ sys: 'norm', pos: ep.clone(), frame: 'flare', color: [WHITE, PALE], size: [1.0, 2.8], ease: 1, life: 0.16, alpha: 0.95 });
              for (var bq = 0; bq < N(12, c); bq++) { var bp = ep.clone().addScaledVector(blade.n, rr(-CW0 / 2, CW0 / 2)), bv = bd.clone().multiplyScalar(rr(1, 4)).addScaledVector(blade.n, rr(-2, 2)).add(V(0, rr(0, 1.5), 0));
                E({ sys: 'norm', pos: bp, vel: bv, frame: bq % 3 ? 'shard' : 'star', color: [WHITE, pick(FANCY)], size: [rr(0.18, 0.3), 0.05], life: rr(0.3, 0.5), drag: 2.5, spin: rr(-12, 12), alpha: 0.95 }); } }
            seam.set({ head: Math.max(0, Math.min(1, (al - BL / 4) / L)), alpha: 0.9 });
            var mid = O.clone().addScaledVector(blade.d, al), back = mid.clone().addScaledVector(blade.n, -0.35);
            for (var th = 0; th < 3; th++) { var tp = back.clone().addScaledVector(blade.d, rr(-BL / 2, BL / 2)), tv = blade.d.clone().multiplyScalar(-rr(3, 6)).addScaledVector(blade.n, -rr(0.5, 1.5));
              E({ sys: 'norm', pos: tp, vel: tv, frame: 'streak', color: [WHITE, PALE], size: [0.32, 0.03], life: rr(0.14, 0.24), drag: 2, rot: Math.atan2(-tv.y, tv.x), alpha: 0.75 }); }
            if (Math.random() < 0.7) E({ sys: 'norm', pos: mid.clone().addScaledVector(blade.d, rr(-BL / 2.5, BL / 2.5)).addScaledVector(blade.n, 0.35), frame: 'star', color: WHITE, size: [0.28, 0.05], life: 0.08, spin: 10, alpha: 1 });
            if (Math.random() < 0.6) E({ sys: 'norm', pos: V(mid.x, 0.08, mid.z), vel: V(blade.d.x * 3, rr(0.6, 1.6), blade.d.z * 3), frame: 'smoke', color: dustC, size: [0.25, 0.75], ease: 1, life: rr(0.3, 0.5), drag: 3, alpha: 0.4, fadeOut: 0.4 });
            // what the blade touches this frame: swept from where it was to where it is, across its span
            var lo = prevAl - 0.6, hi = al + 0.6, hw = CW0 * gs * 0.48; prevAl = al;
            if (fa > 0.3) c.pool().forEach(function (m) {
              if (!m.alive || passed.indexOf(m) >= 0) return;
              var v = sc.mobPos(m).clone().sub(O), u = v.dot(bd), w = Math.abs(v.dot(blade.n));
              if (u >= lo && u <= hi && w <= hw + (m.boss ? 0.5 : 0)) touch(m);
            });
            if (k < 1) return false; blade.kill(); return true;
          });
          // (2026-12-03, 형: 타격이 이상해) struck only where the crescent really touches it: every frame, any monster under the
          // blade's span as it sweeps by (it struck the whole row at once by distance along its way - ones off to the side, the
          // crescent nowhere near them, flashed and took the blow); one it never touches takes the whole blow at 착
          function touch(m) {
            passed.push(m); if (!m.boss) m.stun = Math.max(m.stun || 0, CUT - WIND + c.D(0.1));
            c.hit(m, 0.4, 1.2);
            // going through: a short slash of light across it, a spark, chips, a held beat (a few, not for every one)
            var mp = sc.mobPos(m);
            slashAt(mp, fly + 1.25, m.boss ? 2.4 : 1.7, m.boss ? 0.42 : 0.32, c.D(0.2), 0);
            E({ sys: 'norm', pos: mp, frame: 'star', color: [WHITE, PALE], size: [0.4, 1.2], ease: 1, life: 0.12, spin: 6, alpha: 1 });
            chips(mp, 4, 4, WHITE);
            if (m.boss) bossJolt(m, 1.1);
            else if (holds++ < 3) { sc.hitStop(0.025); sc.shake(0.12); }
          }
        });
      });
      // the silence: the seams glint
      var ts = 0;
      tick(function (dt) {
        ts += dt;
        seams.forEach(function (s) {
          s.seam.set({ alpha: 0.75 + 0.25 * Math.sin(ts * 38), white: 0.4 });
          if (Math.random() < 0.5) { var mp = s.P.clone().addScaledVector(V(1, 0, 0).applyQuaternion(sc.camera.quaternion), rr(-5, 5)).add(V(0, rr(-0.06, 0.06), 0));
            E({ sys: 'norm', pos: mp, vel: V(rr(-0.4, 0.4), rr(0.1, 0.5), 0), frame: Math.random() < 0.5 ? 'dot' : 'star', color: [WHITE, PALE], size: [0.12, 0.02], life: rr(0.25, 0.45), alpha: 0.85 }); }
        });
        return ts >= CUT;
      });
      // 착 — every seam bursts open and every monster is cut at once
      after(CUT, function () {
        var now = c.pool();
        if (!now.length) c.recover();   // (nobody left: the cut is drawn all the same - the strokes vanished without it)
        sc.hitStop(0.12); sc.shake(0.65); if (sc.punch) sc.punch(0.12); if (sc.climax) sc.climax(0.4, c.D(0.26));
        seams.forEach(function (s) {
          s.seam.kill();
          // (2026-12-02 시안 ①-4 착!) the seam bursts into one broad white flash band with a navy edge, swelling and gone
          var fl = card(slashTex(), 6.5), tc = 0;
          tick(function (dt) {
            tc += dt; var k = Math.min(1, tc / c.D(0.26)), e = ease3(k);
            fl.set(s.P, s.ang, 26, 0.9 * (1 + 1.2 * e), { alpha: Math.max(0, 1 - k * 1.4), white: 0.6 * (1 - k) });
            if (k < 1) return false; fl.kill(); return true;
          });
          for (var q = 0; q < N(9, c); q++) { var bp = s.P.clone().addScaledVector(V(1, 0, 0).applyQuaternion(sc.camera.quaternion), rr(-4, 4)), sgn = q % 2 ? 1 : -1, vv = V(rr(-2, 2), sgn * rr(3, 6), rr(-1, 1));
            E({ sys: 'norm', pos: bp, vel: vv, frame: 'shard', color: WHITE, size: [0.3, 0.08], life: rr(0.18, 0.28), drag: 2, spin: rr(-14, 14), alpha: 0.9 }); }
        });
        var hit = [];
        var flashes = 0;
        now.forEach(function (m) {
          hit.push(m); c.hit(m, passed.indexOf(m) >= 0 ? 0.6 : 1, 2.2); windHit(m, 1.3);
          var mp = sc.mobPos(m), sm = seams.reduce(function (b, s) { return !b || Math.abs(mp.clone().sub(s.P).dot(s.seam.n)) < Math.abs(mp.clone().sub(b.P).dot(b.seam.n)) ? s : b; }, null);
          // an X cut on each (navy-edged white strokes drawn in fast, then fading)
          if (sm && flashes++ < 14) { var XL = m.boss ? 3.0 : 2.2, XW = m.boss ? 0.5 : 0.38;
            slashAt(mp, sm.ang + 0.6, XL, XW, c.D(0.3), 0); slashAt(mp, sm.ang - 0.6, XL, XW, c.D(0.3), c.D(0.04)); }
          E({ sys: 'norm', pos: V(m.x, 0.08, m.z), vel: V(rr(-1, 1), 0.6, rr(-0.5, 0.5)), frame: 'smoke', color: K.dustCol ? K.dustCol() : 0xd8c8a8, size: [0.4, 1.0], ease: 1, life: 0.45, drag: 3, alpha: 0.45, fadeOut: 0.4 });
        });
        seams.forEach(function (s) {
          var mc = s.P.clone(), ax = V(1, 0, 0).applyQuaternion(sc.camera.quaternion), ay = V(0, 1, 0).applyQuaternion(sc.camera.quaternion);
          E({ sys: 'norm', pos: mc.clone(), frame: 'flare', color: [WHITE, 0xe8eeff], size: [1.2, 3.0], ease: 1, life: 0.2, alpha: 0.9 });
          for (var rq = 0, RN = N(10, c); rq < RN; rq++) { var ra = rq / RN * 6.283 + rr(-0.12, 0.12), rv = ax.clone().multiplyScalar(Math.cos(ra)).addScaledVector(ay, Math.sin(ra) * 0.8).multiplyScalar(rr(9, 14));
            E({ sys: 'norm', pos: mc.clone(), vel: rv, frame: 'streak', color: [WHITE, pick(FANCY)], size: [1.3, 0.2], life: rr(0.16, 0.24), drag: 4, rot: Math.atan2(-rv.dot(ay), rv.dot(ax)), alpha: 0.95 }); }
          for (var gq = 0; gq < N(22, c); gq++) { var gp = mc.clone().addScaledVector(ax, rr(-5, 5)).addScaledVector(ay, rr(-0.3, 0.9));
            E({ sys: 'norm', pos: gp, vel: V(rr(-0.4, 0.4), rr(-1.4, -0.5), 0), frame: gq % 3 ? 'star' : 'dot', color: [pick(FANCY), WHITE], size: [rr(0.14, 0.26), 0.04], life: rr(0.6, 0.95), delay: rr(0, 0.15), spin: rr(-6, 6), alpha: 0.95 }); }
        });
        seams.forEach(function (s) { for (var q = 0; q < N(8, c); q++) { var cp = s.P.clone().addScaledVector(V(1, 0, 0).applyQuaternion(sc.camera.quaternion), rr(-4.5, 4.5)), cv = V(rr(-1.5, 1.5), rr(0.8, 2.2) * (q % 2 ? 1 : -1), 0);
          E({ sys: 'norm', pos: cp, vel: cv, frame: 'crescent', color: [WHITE, PALE], size: [0.35, 0.6], ease: 1, life: rr(0.22, 0.32), drag: 2.5, spin: rr(-12, 12), alpha: 0.85 }); } });
        // whoever comes onto the field just after is caught by a short stroke of its own
        K.lateComers(c, hit, c.D(0.3), function (m) {
          var p = sc.mobPos(m), ln = cutLine(p, dir * 0.12, 2.4, 0.3), tl = 0;
          tick(function (dt) { tl += dt; var k = Math.min(1, tl / c.D(0.14)); ln.set({ head: Math.min(1, k * 3), alpha: 1 - k, white: 1 - k }); if (k < 1) return false; ln.kill(); return true; });
          c.hit(m, 1, 1.4); windHit(m);
        });
      });
    };

    // ---------- 2. 소닉붐 화살 (one monster + 30% next to it) ----------
    // The staff is held out like a bow and the paw draws back an unseen string — a thin V of wind from the staff to the paw —
    // while an arrow of wind (a slim blade, its point at the target) lengthens at the tip, wind and shards drawn into it; let
    // go, a ring of air bursts round the staff (the sonic boom) and the arrow flies very fast and straight, rings of air
    // peeling off behind it one after another and widening (a cone), threads of wind shed, the dust on the ground split along
    // its way; it goes right through the monster and on (a held beat, a flash), then 펑 — the air bursts there: a ring of it
    // standing up, rays, shards and glitter, and the ring on the ground strikes the monsters close by (30%).
    // Unlike 7차 태양의 창 (a spear thrown, gold fire): drawn like a bow, much faster, rings of air, no gold or fire.
    // ringAt(P, n, r0, r1, life, col): a thin ring of air at P facing along n (its radius r0 → r1)
    function ringAt(P, n, r0, r1, life, col, sh) {   // sh: how strong its teal line is (0.6)
      var L = life || 0.25, M = Math.max(r0, r1) + 0.1, t = 0;
      function one(add, cl, w, order) {
        var m = addMesh(new T.Mesh(PLANE, new T.ShaderMaterial({ vertexShader: PAW_VS, fragmentShader: LR_FS, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
          blending: PAINT(add), uniforms: { uR: { value: 0 }, uW: { value: w / M }, uAlpha: { value: 1 }, uCol: { value: new T.Color(cl) } } })), order);
        m.userData.shareGeo = true; m.position.copy(P); m.lookAt(P.clone().add(n)); m.scale.setScalar(M); return m;
      }
      // (sh 0: no teal line under it — one draw instead of two)
      var edge = sh === 0 ? null : one(false, NAVY, 0.14, 6.2), core = one(true, col || WHITE, 0.06, 6.21);
      tick(function (dt) {
        t += dt; var k = Math.min(1, t / L), rad = r0 + (r1 - r0) * ease(k), a = 1 - k;
        core.material.uniforms.uR.value = rad / M; core.material.uniforms.uAlpha.value = a;
        if (edge) { edge.material.uniforms.uR.value = rad / M; edge.material.uniforms.uAlpha.value = a * (sh === undefined ? 0.95 : Math.min(1, sh * 1.8)); }
        if (t < L) return false; if (edge) kill(edge); kill(core); return true;
      });
    }
    // the screen-plane angle of the way from a to b (for laying a blade along it)
    function screenAng(a, b) {
      var cam = sc.camera, right = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion), d = b.clone().sub(a);
      return Math.atan2(d.dot(up), d.dot(right));
    }
    var SPARK = [0xffffff, 0xe8eeff, 0xffd6f0, 0xfff1b8, 0xd9d2ff];
    // arrowShape(P, ang, L): an arrow on the screen plane, its middle at P, pointing along ang — a thin shaft; a head of a
    // diamond blade with two barbs and a needle of light ahead of its point; four fletchings of wind at the tail.
    // move(v, o): shifted by v (o.alpha, o.t); tipAt(): where its point is
    function arrowShape(P, ang, L) {
      var shaft = cutLine(P, ang, L, 0.07), d = shaft.d, n = shaft.n, tip = P.clone().addScaledVector(d, L / 2), tail = P.clone().addScaledVector(d, -L / 2);
      var lines = [shaft,
        cutLine(tip.clone().addScaledVector(d, -0.3).addScaledVector(n, 0.1), ang - 0.4, 0.5, 0.08),
        cutLine(tip.clone().addScaledVector(d, -0.3).addScaledVector(n, -0.1), ang + 0.4, 0.5, 0.08),
        cutLine(tip.clone().addScaledVector(d, 0.24), ang, 0.55, 0.035)];
      // (2026-12-02 2nd, 형: 소닉붐 이상해) the fletchings slanted the wrong way - spreading toward the point, they read as a
      // second arrowhead at the tail and the arrow looked as if it pointed (and flew) backwards; now they sweep back from the
      // shaft like real ones, and the head is bigger than they are
      var blades = [bladeLine(tip.clone().addScaledVector(d, -0.16), ang, 1.1, 0.42, { style: 2, edgeW: 0.08 }),
        bladeLine(tail.clone().addScaledVector(d, 0.22).addScaledVector(n, 0.14), ang - 0.5, 0.5, 0.16, { bend: 0.06, flip: true, style: 1 }),
        bladeLine(tail.clone().addScaledVector(d, 0.22).addScaledVector(n, -0.14), ang + 0.5, 0.5, 0.16, { bend: 0.06, style: 1 }),
        bladeLine(tail.clone().addScaledVector(d, 0.46).addScaledVector(n, 0.11), ang - 0.42, 0.4, 0.13, { bend: 0.05, flip: true, style: 1 }),
        bladeLine(tail.clone().addScaledVector(d, 0.46).addScaledVector(n, -0.11), ang + 0.42, 0.4, 0.13, { bend: 0.05, style: 1 })];
      var off = new T.Vector3();
      return {
        d: d, n: n,
        move: function (v, o) {
          off.copy(v); var a = (o && o.alpha) === undefined ? 1 : o.alpha, t = (o && o.t) || 0;
          lines.forEach(function (q, i) { q.set({ at: off, alpha: a, white: i ? 0.6 : 0.3 }); });
          blades.forEach(function (q, i) { q.set({ at: off, alpha: a, glint: (t * (i ? 3 : 6) + i * 0.3) % 1, t: t }); });
        },
        tipAt: function () { return tip.clone().addScaledVector(d, 0.5).add(off); },
        headAt: function () { return tip.clone().add(off); },
        kill: function () { lines.concat(blades).forEach(function (q) { q.kill(); }); }
      };
    }
    // ornateBow(C, ang, R): a bow of wind at C across the line of a shot along ang, bowed toward the target, R its half
    // span — three limbs (the main one, a slim inner one and a fine outer line), tips curled back, feathers of wind fanning
    // out behind both limbs, a star gem in the grip with rings throbbing round it. set(g, t): g grows it in (0 → 1);
    // release(): it twangs, the feathers fly off as shards, it fades
    function ornateBow(C, ang, R) {
      var span = ang + Math.PI / 2, main = bladeLine(C, span, R * 2, 0.34, { bend: 0.55 * R, flip: true, style: 2 });
      var sd = main.d, toT = main.n.clone().negate();   // toT: toward the target
      var inner = bladeLine(C.clone().addScaledVector(toT, 0.12), span, R * 1.6, 0.14, { bend: 0.45 * R, flip: true, style: 2 });
      var outer = bladeLine(C.clone().addScaledVector(toT, -0.14), span, R * 2.25, 0.07, { bend: 0.62 * R, flip: true });
      var halo = bladeLine(C.clone().addScaledVector(toT, -0.5), span, R * 2.6, 0.05, { bend: 0.8 * R, flip: true });
      // small wing feathers either side of the grip
      var wingL = bladeLine(C.clone().addScaledVector(sd, 0.2).addScaledVector(toT, -0.22), span + 0.9, 0.62, 0.2, { bend: 0.06, style: 1 });
      var wingR = bladeLine(C.clone().addScaledVector(sd, -0.2).addScaledVector(toT, -0.22), span - 0.9 + Math.PI, 0.62, 0.2, { bend: 0.06, flip: true, style: 1 });
      var parts = [main, inner, outer, halo, wingL, wingR], feathers = [], ends = [];
      // where along the limb (s from -1 to 1) the bow's curve sits, and its slant there
      function limbAt(s) { return C.clone().addScaledVector(sd, s * R).addScaledVector(toT, 0.55 * R * (1 - s * s) * 0.95); }
      [-1, 1].forEach(function (side) {
        // the tip curled back away from the target
        var e = limbAt(side * 0.98); ends.push(e);
        parts.push(bladeLine(e.clone().addScaledVector(toT, -0.16).addScaledVector(sd, side * 0.12), span + side * 0.9, 0.55, 0.15, { bend: 0.12, flip: side < 0 }));
        // feathers fanning out behind the limb, longer toward the middle
        for (var f = 0; f < 4; f++) {
          var s0 = side * (0.25 + 0.19 * f), at = limbAt(s0), fl = 0.95 - 0.13 * f, fa = span + Math.PI + side * (0.55 + 0.22 * f);
          var fea = bladeLine(at.clone().addScaledVector(toT, -0.12 - fl * 0.42), fa + (side > 0 ? 0 : Math.PI), fl, 0.24, { bend: 0.1, flip: side < 0, style: 1 });
          feathers.push({ b: fea, delay: f * 0.08, at: at });
        }
      });
      var all = parts.concat(feathers.map(function (q) { return q.b; })), dead = false;
      return {
        ends: ends,
        set: function (g, t) {
          if (dead) return;
          parts.forEach(function (q, i) { q.set({ head: g, alpha: 0.95, glint: (t * (2 + i) + i * 0.2) % 1, t: t }); });
          feathers.forEach(function (q, i) { var h = Math.max(0, Math.min(1, (g - q.delay) / 0.5)); q.b.set({ head: h, alpha: 0.85 * h, glint: (t * 3 + i * 0.13) % 1, t: t }); });
          // beads of light set along the limb, a ribbon of wind running along it
          for (var bq = -3; bq <= 3; bq++) { if (!bq) continue; var bp = limbAt(bq / 3.6); E({ sys: 'norm', pos: bp, frame: 'dot', color: bq % 2 ? WHITE : 0xe8eeff, size: [0.11 * g, 0.11 * g], life: 0.04, alpha: 0.95 }); }
          for (var rw = 0; rw < 2; rw++) { var ss = ((t * 1.8 + rw * 0.5) % 1) * 2 - 1, a1 = limbAt(ss), a2 = limbAt(Math.min(1, ss + 0.05)), tg = a2.clone().sub(a1);
            E({ sys: 'norm', pos: a1.addScaledVector(toT, 0.06 * Math.sin(t * 25 + rw)), vel: tg.multiplyScalar(30), frame: 'streak', color: [WHITE, PALE], size: [0.35 * g, 0.05], life: 0.1, rot: Math.atan2(-tg.dot(V(0, 1, 0).applyQuaternion(sc.camera.quaternion)), tg.dot(V(1, 0, 0).applyQuaternion(sc.camera.quaternion))), alpha: 0.9 }); }
          // the gem in the grip: a throbbing star, a ring, sparkles floating round the bow
          E({ sys: 'norm', pos: C.clone(), frame: 'star', color: WHITE, size: [(0.45 + 0.12 * Math.sin(t * 30)) * g, 0.2], life: 0.05, spin: 5, alpha: 1 });
          if (Math.random() < 0.35) ringAt(C.clone(), sc.camera.position.clone().sub(C).normalize(), 0.18 * g, 0.5 * g, c0D(0.16), PALE);
          if (Math.random() < 0.6) { var sp = limbAt(rr(-1, 1)).add(V(rr(-0.2, 0.2), rr(-0.2, 0.2), 0));
            E({ sys: 'norm', pos: sp, vel: V(rr(-0.3, 0.3), rr(0.2, 0.6), 0), frame: Math.random() < 0.5 ? 'star' : 'dot', color: [pick(SPARK), WHITE], size: [0.15, 0.03], life: rr(0.25, 0.4), spin: rr(-6, 6), alpha: 0.95 }); }
        },
        release: function (D) {
          if (dead) return; dead = true;
          var tt = 0, L = D(0.22);
          feathers.forEach(function (q) { for (var k2 = 0; k2 < 2; k2++) { var v = V(rr(-3, 3), rr(-1, 3), 0).addScaledVector(toT, -rr(1, 3));
            E({ sys: 'norm', pos: q.at.clone().add(V(rr(-0.2, 0.2), rr(-0.2, 0.2), 0)), vel: v, frame: 'shard', color: [pick(SPARK), WHITE], size: [0.3, 0.08], life: rr(0.25, 0.4), drag: 2, spin: rr(-14, 14), alpha: 0.95 }); } });
          tick(function (dt) {
            tt += dt; var k = Math.min(1, tt / L), q = Math.sin(tt * 90) * (1 - k) * 0.09;
            parts.forEach(function (p, i) { p.set({ alpha: 1 - k, apart: i % 2 ? -q : q, glint: 0.5, t: tt }); });
            feathers.forEach(function (p, i) { p.b.set({ alpha: (1 - k) * 0.7, along: k * 0.5 * (i < 4 ? -1 : 1), t: tt }); });
            if (k < 1) return false; all.forEach(function (p) { p.kill(); }); return true;
          });
        },
        kill: function () { if (dead) return; dead = true; all.forEach(function (p) { p.kill(); }); }
      };
    }
    var c0D = function (t) { return t; };   // (ornateBow's rings keep their own time)
    S.sonicArrow = function (c) {
      var first = c.pool()[0]; if (!first) return;
      c.plain = true;
      // (2nd, 형: 소닉붐도 제대로 표시되게) the monster it was given if that one is on the picture, else the one on the picture
      // nearest the wizard (it took the first in the list - often one still walking in at the bottom edge, under the buttons -
      // and flew off the picture there)
      if (!onPic(first)) { var Hs = sc.heroState ? sc.heroState() : { x: 0, z: 0 }, seenS = sc.mobs().filter(function (m) { return m.alive && onPic(m); });
        if (seenS.length) first = seenS.reduce(function (b, m) { return Math.hypot(m.x - Hs.x, m.z - Hs.z) < Math.hypot(b.x - Hs.x, b.z - Hs.z) ? m : b; }); }
      var DRAW = c.D(0.26), FLY = c.D(0.17), HOLD = c.D(0.06);
      sc.heroPose('bow', DRAW, c.col);
      // drawing the bow: the bow of wind grows in, the string is pulled back to the paw, the arrow nocked and drawn with it,
      // wind gathering into its head
      var t = 0, drawn = false, tip0 = sc.heroTip(), m0 = first, last = sc.mobPos(m0).clone();
      var ang0 = screenAng(tip0, last), AL = 1.8, BOW = 1.25, PULL = 0.8;
      var bow = ornateBow(tip0, ang0, BOW), arrow = arrowShape(tip0.clone(), ang0, AL), ad = arrow.d, strs = bow.ends.map(function () { return liveLine(0.045); });
      tick(function (dt) {
        t += dt; if (drawn) return true;
        // the arrow keeps the monster it was drawn at; if that one falls, it still flies to where it stood (it was turned to
        // whichever monster came first in the list, anywhere, and flew off away from the drawn bow)
        var k = Math.min(1, t / DRAW), m = m0;
        if (m0.alive) last.copy(sc.mobPos(m0));
        var g = ease3(Math.min(1, t / (DRAW * 0.5))), pull = PULL * ease(k);
        bow.set(g, t);
        arrow.move(ad.clone().multiplyScalar(-pull), { alpha: g, t: t });
        // the string: two bright strands from the bow's tips to the nock, light running along them
        var nock = tip0.clone().addScaledVector(ad, -AL / 2 - pull);
        bow.ends.forEach(function (e, ei) { strs[ei].span(e, nock, 0.95 * g * (1.5 + 0.5 * Math.sin(t * 40))); });
        bow.ends.forEach(function (e0, ei) { for (var bb = 0; bb < 2; bb++) { var fr = ((t * 2.2 + bb * 0.5 + ei * 0.25) % 1);
          E({ sys: 'norm', pos: e0.clone().lerp(nock, fr), frame: bb ? 'dot' : 'star', color: [WHITE, pick(SPARK)], size: [0.13 * g, 0.05], life: 0.05, spin: 6, alpha: 0.95 }); } });
        // wind gathering into the arrow's head, its light swelling
        var head = arrow.headAt();
        if (Math.random() < 0.8) { var a6 = rr(0, 6.283), d6 = rr(0.8, 1.4), f6 = head.clone().add(V(Math.cos(a6) * d6, Math.sin(a6) * d6 * 0.7, 0)), v6 = head.clone().sub(f6);
          E({ sys: 'norm', pos: f6, vel: v6.clone().multiplyScalar(6), frame: Math.random() < 0.5 ? 'shard' : 'streak', color: [pick(SPARK), WHITE], size: [0.24, 0.05], life: 0.15, spin: rr(-10, 10), rot: Math.atan2(-v6.y, v6.x), alpha: 0.9 }); }
        E({ sys: 'norm', pos: head, frame: 'star', color: WHITE, size: [0.2 + 0.6 * k, 0.15], life: 0.05, spin: 8, alpha: 0.95 });
        if (t >= DRAW) { drawn = true; arrow.kill(); strs.forEach(function (q) { q.kill(); }); bow.release(c.D); loose(m); return true; }
        return false;
      });
      function loose(m) {
        var from = tip0.clone(), to = m.alive ? sc.mobPos(m) : last.clone(), d = to.clone().sub(from); d.normalize();
        var end = to.clone().addScaledVector(d, 0.9), ang = screenAng(from, end);
        // the sonic boom round the bow as it goes
        sc.shake(0.2); if (sc.punch) sc.punch(0.05); sc.hitStop(0.03);
        ringAt(from.clone().addScaledVector(d, 0.25), d, 0.2, 1.4, c.D(0.24), WHITE);
        ringAt(from.clone().addScaledVector(d, 0.55), d, 0.1, 0.9, c.D(0.2), PALE);
        E({ sys: 'norm', pos: from.clone(), frame: 'star', color: [WHITE, PALE], size: [0.5, 1.8], ease: 1, life: 0.12, spin: 5, alpha: 1 });
        // the arrow flying point first, a trail of light under it
        var fa = arrowShape(from.clone().addScaledVector(d, AL / 2), ang, AL);
        streak(from, end, { w: 0.1, life: FLY + c.D(0.12), tail: 0.35, col: WHITE });
        streak(from, end, { w: 0.32, life: FLY + c.D(0.18), tail: 0.6, alpha: 0.45 });
        var ft = 0, next = 0, P = new T.Vector3(), dustC = K.dustCol ? K.dustCol() : 0xd8c8a8;
        tick(function (dt) {
          ft += dt; var k = Math.min(1, ft / FLY); P.lerpVectors(from, end, k);
          fa.move(P.clone().sub(from), { t: ft });
          var tp = fa.tipAt();
          E({ sys: 'norm', pos: tp, frame: 'star', color: WHITE, size: [0.55, 0.15], life: 0.05, spin: 9, alpha: 1 });
          // rings of air peeling off behind it, widening: the cone
          if ((next -= dt) <= 0) { next = c.D(0.02); ringAt(P.clone(), d, 0.1, 0.8, c.D(0.26), (Math.random() < 0.5 ? WHITE : PALE)); }
          // wind threads wound round it (a helix seen from the side), sparkles, the dust on the ground split along the way
          for (var h = 0; h < 2; h++) { var ph = ft * 60 + h * Math.PI, hp = P.clone().addScaledVector(fa.n, Math.sin(ph) * 0.25).addScaledVector(d, -0.4 - h * 0.3);
            E({ sys: 'norm', pos: hp, vel: d.clone().multiplyScalar(-2), frame: 'streak', color: [WHITE, pick(SPARK)], size: [0.26, 0.03], life: 0.16, rot: Math.atan2(-d.y, d.x), alpha: 0.85 }); }
          if (Math.random() < 0.6) E({ sys: 'norm', pos: P.clone().add(V(rr(-0.2, 0.2), rr(-0.2, 0.2), 0)), frame: 'dot', color: pick(SPARK), size: [0.12, 0.03], life: 0.3, alpha: 0.9 });
          if (Math.random() < 0.8) { var gp = V(P.x, 0.06, P.z), sdv = V(-d.z, 0, d.x).multiplyScalar(rr(1.3, 3.0) * (Math.random() < 0.5 ? -1 : 1));
            E({ sys: 'norm', pos: gp, vel: sdv.add(V(0, rr(0.3, 0.9), 0)), frame: 'smoke', color: dustC, size: [0.25, 0.7], ease: 1, life: 0.35, drag: 3, alpha: 0.45 }); }
          if (k < 1) return false;
          fa.kill(); land(m, d, to); return true;
        });
      }
      function land(m0, d, at) {
        var tgt = m0.alive ? m0 : null;
        // through it: a held beat and a flash (where it stood, if it has fallen)
        sc.hitStop(0.08); sc.shake(0.25);
        var p0 = tgt ? sc.mobPos(tgt) : at.clone(); { E({ sys: 'norm', pos: p0, frame: 'star', color: [WHITE, PALE], size: [0.6, 1.8], ease: 1, life: 0.12, spin: 4, alpha: 1 }); ringAt(p0.clone(), d, 0.15, 0.9, c.D(0.14), WHITE); }
        after(HOLD, function () {
          var m = tgt && tgt.alive ? tgt : null;
          // 펑 — the air bursts
          sc.shake(0.5); if (sc.punch) sc.punch(0.1); sc.hitStop(0.06);
          // (its monster fell while it flew: the fallen one is handed over, so the blow goes to the one standing nearest it —
          // a bare null would share the cast's one carried blow with every other arrow whose monster fell)
          // its monster fell: the blow goes to one standing close by the burst, else it waits for the next monster (it went
          // to the nearest one anywhere on the field); the burst shows where the arrow struck either way
          var got = m || nearLive(p0.x, p0.z, SPLASH_R * 1.4);
          if (got) { c.hit(got, 1, 2.2); if (!m) windHit(got, 1.3); } else c.recover();
          var p = m ? sc.mobPos(m) : p0.clone(), ax = V(1, 0, 0).applyQuaternion(sc.camera.quaternion), ay = V(0, 1, 0).applyQuaternion(sc.camera.quaternion), toCam = sc.camera.position.clone().sub(p).normalize();
          if (m) windHit(m, 1.6);
          ringAt(p.clone(), toCam, 0.3, 1.9, c.D(0.26), WHITE);
          ringAt(p.clone(), toCam, 0.15, 1.2, c.D(0.2), PALE);
          for (var q = 0, RN = N(10, c); q < RN; q++) { var ra = q / RN * 6.283 + rr(-0.15, 0.15), rv = ax.clone().multiplyScalar(Math.cos(ra)).addScaledVector(ay, Math.sin(ra)).multiplyScalar(rr(8, 12));
            E({ sys: 'norm', pos: p.clone(), vel: rv, frame: 'streak', color: [WHITE, pick(SPARK)], size: [1.0, 0.15], life: rr(0.14, 0.22), drag: 4, rot: Math.atan2(-rv.dot(ay), rv.dot(ax)), alpha: 0.95 }); }
          for (var s2 = 0; s2 < N(10, c); s2++) { var sv = V(rr(-5, 5), rr(1, 5), rr(-2, 2));
            E({ sys: 'norm', pos: p.clone(), vel: sv, frame: 'shard', color: WHITE, size: [0.28, 0.08], life: rr(0.2, 0.3), drag: 2, spin: rr(-14, 14), alpha: 0.95 }); }
          for (var g2 = 0; g2 < N(12, c); g2++) E({ sys: 'norm', pos: p.clone().add(V(rr(-0.8, 0.8), rr(0, 1.2), 0)), vel: V(rr(-0.3, 0.3), rr(-1.2, -0.4), 0), frame: g2 % 3 ? 'star' : 'dot', color: [pick(SPARK), WHITE], size: [rr(0.12, 0.22), 0.04], life: rr(0.5, 0.8), delay: rr(0, 0.1), spin: rr(-6, 6), alpha: 0.95 });
          airRing(V(p.x, 0, p.z), 0.3, SPLASH_R, c.D(0.26), PALE, 0.5);
          if (m) c.splash(m, SPLASH_R, 0.9);
        });
      }
    };

    // ---------- 3. 짓누르는 바람 (every monster) ----------
    // (2nd, 형: 뭐가 떨어지는지·어디서 떨어지는지 모르겠다, 하늘이면 하늘 — 그런 디테일이 부족) Where it comes from and what
    // falls, both plain to see: the wizard raises the staff and wind rushes up into the sky; up there, over the crowd (below
    // the top bar), a gate of wind opens — rings of air spreading, white clouds billowing round its rim, rays of light reaching
    // down — while a ring closes in on the ground under every monster (marked: it will land here); then out of the gate, one
    // after another (nearest first), great spears of wind drop onto them — engraved blades pointing down, a long tail of light
    // back up to the gate, rings of air peeling off as they fall — 쿵: the monster squashed flat and bouncing back, the
    // ground ringing out (a fine ring, cracks of light, dust, shards, glitter). The last lands hardest and the gate flashes shut.
    // No dark storm cloud (the 13th's), no swirl; not 7차 태양 폭발's columns of light or 11차 하늘 폭포's water.
    // the gate's disc (2026-12-02 3rd, 형: 위에 하늘 같은 구멍도 좀 더 멋있게): a hole torn in the sky - deep navy inside,
    // silver arms of wind swirling down into it, a white rim with a navy edge round it (uOpen grows it, uT turns the arms).
    // Wind and cloud, no rings of runes - no magic circles.
    var GATE_FS = 'varying vec2 vUv;uniform float uAlpha,uOpen,uT;uniform vec3 uCol;' +
      'void main(){vec2 p=vUv*2.0-1.0;float r=length(p)/max(uOpen,0.001);if(r>1.0)discard;float a=atan(p.y,p.x);' +
      'float hole=1.0-smoothstep(0.1,0.8,r);' +
      'float arm=pow(0.5+0.5*sin(a*4.0+r*10.0-uT*6.0),5.0)*smoothstep(0.12,0.55,r)*(1.0-smoothstep(0.82,0.92,r));' +
      'float arm2=pow(0.5+0.5*sin(a*7.0-r*14.0-uT*9.0+1.7),9.0)*smoothstep(0.3,0.7,r)*(1.0-smoothstep(0.8,0.9,r));' +
      'float rim=smoothstep(0.8,0.9,r)*(1.0-smoothstep(0.93,0.96,r));float band=smoothstep(0.93,0.955,r);' +
      'vec3 deep=vec3(0.06,0.08,0.24);vec3 col=mix(deep,uCol,clamp(arm*0.9+arm2*0.7,0.0,1.0));col=mix(col,vec3(1.0),rim);col=mix(col,vec3(0.11,0.14,0.32),band);' +
      'float al=hole*0.62+0.18+arm*0.6+arm2*0.4+rim+band;gl_FragColor=vec4(col,min(1.0,al)*uAlpha);}';
    // the lower edge of the top bar (the place and stage plate with 지도, the boss's bar when it is up — not the thin line
    // of stars under the plate, which the gate may pass behind) on the screen, in the camera's terms (1 the top of the
    // fight, -1 its bottom); 1 when none of it is showing
    function barLine() {
      var cv = sc.renderer && sc.renderer.domElement, r = cv && cv.getBoundingClientRect && cv.getBoundingClientRect(), y = 1;
      if (!r || !r.height || typeof document === 'undefined') return y;
      ['#hud .nh-mid', '#bossbox'].forEach(function (q) {
        var el = document.querySelector(q), b = el && el.getBoundingClientRect();
        if (b && b.width > 0 && b.height > 0) y = Math.min(y, 1 - 2 * (b.bottom - r.top) / r.height);
      });
      return y;
    }
    // (2026-12-03 2nd, 형: 시안처럼 똑같이) the hole painted as on the board: a deep navy well, a glowing sky-blue rim, white
    // swirls turning inward
    function holeTex() {
      return paintTex('hole', 512, 512, function (x, W) {
        var c = W / 2, g = x.createRadialGradient(c, c, 0, c, c, c);
        g.addColorStop(0, 'rgba(6,12,40,1)'); g.addColorStop(0.45, 'rgba(18,36,92,1)'); g.addColorStop(0.68, 'rgba(50,104,190,1)');
        g.addColorStop(0.78, 'rgba(150,214,255,1)'); g.addColorStop(0.84, 'rgba(255,255,255,1)'); g.addColorStop(0.88, 'rgba(170,225,255,1)');
        g.addColorStop(0.9, 'rgba(20,48,92,1)'); g.addColorStop(0.93, 'rgba(20,48,92,0.9)'); g.addColorStop(1, 'rgba(120,200,255,0)');
        x.fillStyle = g; x.beginPath(); x.arc(c, c, c, 0, 7); x.fill();
        // (2026-12-04, 형: 하늘 구멍이 뚜렷하게 안 보여) a solid dark well, a thick white rim and a navy line round it, so it holds on bright ground
      });
    }
    function swirlTex() {
      return paintTex('swirl', 512, 512, function (x, W) {
        var c = W / 2; x.lineCap = 'round'; x.shadowColor = 'rgba(150,215,255,1)'; x.shadowBlur = 10;
        for (var i = 0; i < 9; i++) {
          var r = c * (0.18 + i * 0.075), a0 = i * 2.1, len = 1.6 + (i % 3) * 0.5;
          for (var k = 0; k < 12; k++) { x.strokeStyle = 'rgba(255,255,255,' + (0.9 * k / 12) + ')'; x.lineWidth = 3 + (i % 2) * 1.5; x.beginPath(); x.arc(c, c, r, a0 + len * k / 12, a0 + len * (k + 1) / 12 + 0.01); x.stroke(); }
        }
      });
    }
    function gateDisc(C, R) {
      function flat(tex, order) {
        var m = addMesh(new T.Mesh(PLANE, new T.ShaderMaterial({ vertexShader: CARD_VS, fragmentShader: CARD_FS, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide,
          blending: T.NormalBlending, uniforms: { uMap: { value: tex }, uAlpha: { value: 0 }, uClipY: { value: 1e6 }, uWhite: { value: 0 } } })), order);
        m.userData.shareGeo = true; m.position.copy(C); m.scale.setScalar(0.001); return m;
      }
      // (2026-12-04 2nd, 형: 동그랗게 위에만 떠 있어 - 잘못 배치) lying flat in the sky again, a wide oval as on the 시안
      // (stood up toward the viewer it read as a round disc hanging there, nothing falling out of it)
      var qn = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), V(0, 1, 0)), qz = new T.Quaternion(), ZA = V(0, 0, 1);
      var base = flat(holeTex(), 6.3), sw = flat(swirlTex(), 6.31);
      return {
        set: function (open, a, t) {
          base.scale.setScalar(Math.max(0.001, R * 1.2 * open)); sw.scale.setScalar(Math.max(0.001, R * 0.95 * open));
          base.quaternion.copy(qn).multiply(qz.setFromAxisAngle(ZA, -(t || 0) * 0.8)); sw.quaternion.copy(qn).multiply(qz.setFromAxisAngle(ZA, -(t || 0) * 3.2));
          base.material.uniforms.uAlpha.value = Math.min(1, a * 1.05); sw.material.uniforms.uAlpha.value = a;
        },
        kill: function () { kill(base); kill(sw); }
      };
    }
    // windSpear(P, ang, L, sz): a spear of light and wind on the screen plane, its middle at P, pointing along ang, L long.
    // move(off, t, a): shifted by off; tipAt() · tailAt(): its point and the end of its shaft; kill(). plain: only the head
    // and the shaft (the far ones in a big crowd — small on the screen, and many at once on the phone)
    function windSpear(P, ang, L, sz, plain) {
      var shaftL = L * 0.56, headL = L * 0.48;
      var cam = sc.camera, right = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion);
      var d = right.clone().multiplyScalar(Math.cos(ang)).addScaledVector(up, Math.sin(ang)), n = right.clone().multiplyScalar(-Math.sin(ang)).addScaledVector(up, Math.cos(ang));
      // the shaft runs from the tail to the head's base; the head ahead of it
      var tail = P.clone().addScaledVector(d, -L / 2), base = tail.clone().addScaledVector(d, shaftL), tip = P.clone().addScaledVector(d, L / 2);
      // (2026-12-02 3rd, 형: 화살 모양 더 다듬어) a lance of wind: a shaft tapering into a long broad head; the feather-like
      // barbs and the collar are gone (they read as sticks with leaves)
      // (2026-12-03 시안 2-A 바람 검) a painted silver sword of wind - fuller line, guard, grip, a ribbon of wind round it,
      // a soft tail of light behind (the lines and the diamond read as cut paper)
      var sw = card(swordTex(), 6.47), tl = plain ? null : card(tailTex(), 6.44), TLL = L * 1.3, CL = L * 512 / 400, CH = CL * 0.25;
      var off = new T.Vector3(), mid = P.clone().addScaledVector(d, L / 2 - CL * (490 / 512 - 0.5));   // the picture's point on the spear's point
      return {
        d: d, n: n,
        move: function (v, t, a, clipY) {
          off.copy(v); a = a === undefined ? 1 : a;
          sw.set(mid.clone().add(off), ang, CL, CH, { alpha: a, clipY: clipY, white: 0.12 * Math.max(0, Math.sin(t * 50)) });
          if (tl) tl.set(tail.clone().addScaledVector(d, -TLL / 2 + 0.3 * sz).add(off), ang, TLL, 0.42 * sz, { alpha: a * 0.8, clipY: clipY });
        },
        tipAt: function () { return tip.clone().addScaledVector(d, 0.36 * sz).add(off); },
        tailAt: function () { return tail.clone().add(off); },
        kill: function () { sw.kill(); if (tl) tl.kill(); }
      };
    }
    S.downdraft = function (c) {
      var list = c.pool(); if (!list.length) return;
      c.plain = true;
      sc.heroPose('raise', c.D(0.2), c.col);
      if (!(CW.fxOff && CW.fxOff.dim)) sc.dim(0.18, c.D(0.85));
      // the gate over the thick of the monsters on the picture, drawn no further out than about a third of the way toward an
      // edge (it opened over one walking in at the edge, cut off and high)
      var cam = sc.camera, seenD = list.filter(onPic), cm0 = crowdCentre(seenD.length ? seenD : list), H1 = sc.heroState ? sc.heroState() : null;
      var cm = { x: cm0.x, z: cm0.z };
      for (var pk = 0; pk < 12 && H1 && Math.abs(V(cm.x, 0, cm.z).project(cam).x) > 0.3; pk++) { cm.x += (H1.x - cm.x) * 0.25; cm.z += (H1.z - cm.z) * 0.25; }
      // the gate's height: over the crowd, kept below the top bar of the screen (as 하늘 폭포 does) — and the whole disc too,
      // not only its middle: held sideways the screen is short and the bar takes much more of it, so there the gate comes
      // lower (2026-11-26, 가로 화면에서 문 가운데가 「3-8」 칸 뒤에 가려지고 위가 잘림). Upright it comes out as before (the
      // disc is already well under the bar).
      var line = barLine() - 0.03, floorY = V(cm.x, 0, cm.z).project(cam).y, maxY = V(cm.x, 6, cm.z).project(cam).y;
      // sideways (LAND) the gate starts a little smaller, 2.1 against 2.6 upright — there the whole picture is drawn about
      // twice as big, and at 2.6 it took more than half the height of the screen (2026-11-26 3rd, 형: 문 조금 작게)
      var LAND = !!(CW.isLand && CW.isLand());
      // (2026-12-02 시안 ②-A) a smaller hole, high in the sky just under the top bar - not lying over the monsters' heads
      var SKY = 6 * Math.max(0.45, Math.min(1.3, (Math.min(LAND ? 0.5 : 0.62, line - 0.14) - floorY) / Math.max(0.1, maxY - floorY))), GR = LAND ? 1.6 : 1.9, SH = 0;
      // first lower (never down among their heads); then, at that size, slide it toward the viewer (SH) — still over the
      // crowd, just in front of its middle, so it comes lower on the screen; only if that is still not enough, smaller
      // (2026-11-26 2nd, 형: 가로 문 더 크게 — sideways the crowd sits right under the bar, and shrinking it made the gate
      // half the size of the crowd it falls on; slid, it covers the crowd)
      var LOW = list.some(function (m) { return m.boss; }) ? 3.0 : 2.1, SHMAX = 2;
      var cp = cam.getWorldPosition ? cam.getWorldPosition(new T.Vector3()) : cam.position, tx = cp.x - cm.x, tz = cp.z - cm.z, tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      // (시안 ②-A) placed on the screen, not by height: its middle a little under the top bar, about 0.8 of the picture's
      // width across, its whole rim under the bar (it came out as a big disc lying over the crowd)
      // (2026-12-03 2nd, 형: 너무 위에서 떨어져) no higher than a little over halfway from the crowd to the top bar
      // (2026-12-09, 형: PC는 너무 낮게 깔리고 내려오는 게 안 보여) on the wide stage (PC, a phone on its side: scene
      // fieldFX > 1) the whole field is drawn small and far: 0.42 over the crowd put a hole 0.56 of the screen wide right
      // over their heads, the swords falling a few fingers. There it opens high — up to just under the top bar, at most
      // 0.78 over the crowd — and smaller (a quarter of the screen across), so they come down a long way
      var ARENA = !!(sc.fieldFX && sc.fieldFX() > 1);
      var tgtY = ARENA ? Math.min(line - 0.12, floorY + 0.78) : Math.min(line - (LAND ? 0.16 : 0.22), floorY + (LAND ? 0.42 : 0.5));
      SKY = ARENA ? 12 : 7; for (var st = 0; st < 120 && SKY > LOW && V(cm.x, SKY, cm.z).project(cam).y > tgtY; st++) SKY -= 0.1;
      var pc0 = V(cm.x, SKY, cm.z).project(cam), pc1 = V(cm.x + 1, SKY, cm.z).project(cam), perU = Math.max(0.05, Math.abs(pc1.x - pc0.x));
      GR = ARENA ? Math.max(1.0, Math.min(1.7, 0.22 / perU)) : Math.max(1.0, Math.min(LAND ? 1.8 : 2.4, (LAND ? 0.3 : 0.4) / perU));
      for (var st2 = 0; st2 < 40 && rimTop(SKY, GR, SH) > line && GR > 1.0; st2++) GR -= 0.05;
      function rimTop(h, R, s) {
        for (var a = 0, top = -9; a < 16; a++) top = Math.max(top, V(cm.x + tx * s + Math.cos(a * 0.3927) * R, h, cm.z + tz * s + Math.sin(a * 0.3927) * R).project(cam).y);
        return top;
      }
      var GC = V(cm.x + tx * SH, SKY, cm.z + tz * SH), OPEN = c.D(0.22), GK = 0.4 + 0.6 * GR / 2.6;   // GK: the clouds and flashes round a smaller gate
      var CN = LAND ? 2 : 3, CS = LAND ? 0.8 : 1, CA = LAND ? 0.85 : 0.95;                        // the cloud ring: how many a frame, size, alpha
      var BK = 0.75;                                                                              // how far back in the gate a spear leaves, sideways (drop)
      // wind rushing up from the staff into the sky, toward the gate
      var tip = sc.heroTip();
      for (var u = 0; u < N(8, c); u++) streak(tip.clone().add(V(rr(-0.3, 0.3), 0, 0)), GC.clone().add(V(rr(-1.2, 1.2), rr(-0.3, 0.3), rr(-0.6, 0.6))), { w: rr(0.05, 0.12), life: c.D(0.26), delay: c.D(rr(0, 0.1)), tail: 0.5, col: WHITE, bend: V(rr(-0.5, 0.5), 0.6, 0) });
      // the gate opening: rings of air spreading, clouds billowing round its rim, rays of light down, sparkles
      ringAt(GC.clone(), UPV, 0.3, GR, OPEN, WHITE);
      after(OPEN * 0.3, function () { ringAt(GC.clone(), UPV, 0.2, GR * 0.72, OPEN * 0.8, PALE); });
      after(OPEN * 0.55, function () { ringAt(GC.clone(), UPV, 0.1, GR * 0.45, OPEN * 0.7, WHITE); });
      var tg = 0, gateLife = c.D(1.25), shut = false, disc = gateDisc(GC, GR);
      tick(function (dt) {
        tg += dt;
        if (shut || tg > gateLife) { disc.kill(); return true; }
        var open = Math.min(1, tg / OPEN), ease1 = ease3(open);
        disc.set(ease1, 0.95, tg);
        // a ring of thick white cloud round the gate (drawn plain, not as light, so it shows on bright ground too); sideways
        // fewer, smaller and fainter — there the gate lies over the crowd and the clouds hid it (2026-11-26 3rd, 형: 둘레 구름 가볍게)
        // (2026-12-04) the clouds kept out past the rim, fewer and lighter - they lay over the hole and hid it
        if (Math.random() < 0.5) for (var cq = 0; cq < CN - 1; cq++) { var ca = rr(0, 6.283), cr = GR * ease1 * rr(1.2, 1.4), cpp = GC.clone().add(V(Math.cos(ca) * cr, rr(-0.1, 0.25), Math.sin(ca) * cr * 0.85));
          E({ sys: 'norm', pos: cpp, vel: V(Math.cos(ca) * 0.3 * GK, rr(0.05, 0.2), Math.sin(ca) * 0.25 * GK), frame: 'smoke', color: [WHITE, 0xe8f6ff], size: [1.0 * GK * CS, 1.7 * GK * CS], ease: 1, life: rr(0.5, 0.75), drag: 1, alpha: CA, fadeOut: 0.4 }); }
        if (Math.random() < 0.35) { var a2 = rr(0, 6.283), r2 = GR * open * rr(0.1, 0.8), rs = GC.clone().add(V(Math.cos(a2) * r2, 0, Math.sin(a2) * r2 * 0.85));
          streak(rs, V(rs.x, 0.3, rs.z), { w: rr(0.04, 0.08), life: c.D(0.3), tail: 0.7, col: WHITE, alpha: 0.5 }); }
        if (Math.random() < 0.6) E({ sys: 'norm', pos: GC.clone().add(V(rr(-GR, GR) * open, rr(-0.3, 0.3), rr(-1, 1))), frame: Math.random() < 0.5 ? 'star' : 'dot', color: [pick(SPARK), WHITE], size: [0.16, 0.03], life: rr(0.25, 0.4), spin: rr(-6, 6), alpha: 0.95 });
        return false;
      });
      var hit = [], H0 = sc.heroState ? sc.heroState() : null, hx = H0 ? H0.x : 0, hz = H0 ? H0.z : 0;
      var order = list.slice().sort(function (a, b) { return Math.hypot(a.x - hx, a.z - hz) - Math.hypot(b.x - hx, b.z - hz); });
      // (2026-12-06, 형: 우수수 떨어져야 하는데 그런 느낌이 없고, 보스한테는 하나만 떨어져) a rain of swords: never fewer than
      // RAIN of them - when there are fewer monsters than that, the rest come down on them again, a little apart (a boss alone
      // takes all of them), each with its share of the blow, so the whole blow is the same; spread over a longer beat
      var RAIN = N(9, c), strikes = order.map(function (m) { return { m: m }; }), cnt = {};
      for (var rk = 0; order.length && strikes.length < RAIN; rk++) strikes.push({ m: order[rk % order.length], extra: true });
      // (2026-12-09 타격 점검) counted by the monster itself, its place in `order`: m.id is the monster's KIND (the codex id), so
      // a field of nine of one kind was counted as one monster struck nine times and each took a ninth of the blow — in a
      // plain hunt every monster got 10–25 % of 짓누르는 바람 (a whole field's blow came to "one blow per kind"); a boss alone
      // was right (one of its kind)
      strikes.forEach(function (st) { st.k = order.indexOf(st.m); cnt[st.k] = (cnt[st.k] || 0) + 1; });
      strikes.forEach(function (st) { st.frac = 1 / cnt[st.k]; });
      var STEP = Math.min(0.06, 0.42 / Math.max(1, strikes.length - 1));
      // the mark on the ground under each: a ring closing in while the gate opens
      // (the first eight get the full spear and rings with their teal line; the rest, lighter ones — see drop)
      order.forEach(function (m, i) { var sz = m.boss ? 1.5 : 1; airRing(V(m.x, 0, m.z), 0.75 * sz, 0.2 * sz, OPEN + c.D(0.05), PALE, i < 8 ? 0.3 : 0); });
      strikes.forEach(function (st, i) { after(OPEN + c.D(i * STEP), function () { drop(st.m, i === strikes.length - 1, st.frac, st.extra); }); });
      after(OPEN + c.D(0.16), function () { K.lateComers(c, hit.concat(order), c.D(0.25), function (m) { drop(m, false); }); });
      // anyone the spears missed (moved, or came in late) is struck before the end
      after(c.D(1.15), function () { order.forEach(function (m) { if (m.alive && hit.indexOf(m) < 0) { hit.push(m); c.hit(m, 1, 1.2); windHit(m); } }); });
      // every one of them fell to something else before a spear came down (a wide spell swept the field just before): the
      // blow is not lost — it waits for the next monster to come (fx.js c.recover; nothing if any spear landed)
      after(c.D(1.22), function () { c.recover(); });
      function drop(m, last, frac, extra) {
        frac = frac || 1;
        function canHit(q) { return q.alive && (frac < 1 || hit.indexOf(q) < 0); }
        function strike(q, pw) { if (hit.indexOf(q) < 0) hit.push(q); c.hit(q, frac, pw); }
        // (2026-12-06, 형: 일반 몬스터는 나오다가 마는 느낌) one whose monster has already fallen still comes down where it stood and
        // lands with its blow on the ground (no damage of its own; one standing right there takes it) - it was dropped, so with
        // every monster falling to the first blow most of the rain never came
        var dead0 = !canHit(m);
        // one off the picture (still walking in) is struck when its spear would land, with no spear crossing the screen to it
        if (!onScreen(m)) { if (!dead0) after(c.D(0.4), function () { if (canHit(m)) strike(m, 1.2); }); return; }
        var sz = m.boss ? 1.5 : 1, jx = extra ? rr(-1.1, 1.1) * sz : 0, jz = extra ? rr(-0.5, 0.5) * sz : 0;
        // (another of the rain on the same one comes down a little to the side of the first)
        var p = (m.alive ? sc.mobPos(m).clone() : V(m.x, 0.7 * sz, m.z)).add(V(jx, extra ? rr(-0.2, 0.3) * sz : 0, jz)), G = V(m.x + jx, 0, m.z + jz), FALL = c.D(0.18), tf = 0, landed = false;   // (2026-12-02, 형: 위에서 떨어지는 게 빨라서 안 보여 — 0.12 → 0.22 s)
        // where it leaves the gate: over the monster, drawn in toward the gate's middle
        // (2026-12-04 2nd, 형: 칼 나오는 게 제각각) every sword leaves from one line across the front of the hole, as on the
        // 시안: across it by where its monster stands across the screen (so they keep their order, fanned, never crossing),
        // and always the front rim (they came from anywhere in the hole, or from the open sky beside it)
        var RX = V(1, 0, 0).applyQuaternion(cam.quaternion); RX.y = 0; RX.normalize();
        // (measured on the screen: by world position, a near one and a far one could swap sides and their swords crossed)
        var pg = GC.clone().project(cam), pRX = Math.max(0.01, GC.clone().add(RX).project(cam).x - pg.x);
        var lat = Math.max(-GR * 0.8, Math.min(GR * 0.8, (p.clone().project(cam).x - pg.x) / pRX * 0.75));
        var ox = RX.x * lat + tx * GR * 0.45, oz = RX.z * lat + tz * GR * 0.45;
        // (2026-11-26 3rd, 형: 창 더 길게 떨어지게) sideways the gate lies over the crowd, so from there the spear had only a
        // short way down the screen: it leaves from further back in the gate instead (straight away from the viewer, BK of
        // the way to 0.8 of the rim) — higher on the screen, about over the same place across it — and falls further
        if (LAND) { var ux = -tx, uz = -tz, pu = ox * ux + oz * uz, rb = GR * 0.8, sb = -pu + Math.sqrt(Math.max(0, pu * pu - (ox * ox + oz * oz - rb * rb)));
          ox += ux * sb * BK; oz += uz * sb * BK; }
        // (3rd, 형: 내려오는 모습이 이상해) every spear comes straight down over its own monster, all side by side - they left
        // the gate's middle at a slant and crossed one another
        // (시안 ③-A) out of the hole, each toward its own monster, fanned out (the spot keeps their order, so none cross)
        var S0 = V(GC.x + ox, SKY, GC.z + oz), A = V(m.x, SKY, m.z), pY = p.clone().project(cam).y;
        // (2026-11-26 2nd) when the gate has slid toward the viewer, for one at the back (right under the bar) that point
        // can be no higher on the screen than the monster — a spear flying up or sideways; then it leaves from further back,
        // over the monster itself, so it always comes down the screen
        // (2026-12-04 2nd) one behind the hole (higher on the screen than its front rim) takes its sword from the back rim;
        // it was dropped from the open sky over itself, away from the hole
        if (S0.clone().project(cam).y - pY < 0.12) { S0.x = GC.x + RX.x * lat - tx * GR * 0.5; S0.z = GC.z + RX.z * lat - tz * GR * 0.5; }
        // (2026-12-03, 바람 검) never at a slant of more than about 30 degrees off straight down the screen: one far to the side of
        // the hole is dropped from the sky over itself (they flew sideways across the field, crossing)
        // (2nd, 형: 말이 안 돼) they always leave the hole: one far to the side leaves from the rim nearest it, never from the open sky
        // only one right under the hole's edge, almost level with it on the screen, gets a gust from the rim, not a sword lying flat
        if (Math.abs(screenAng(S0, p) + Math.PI / 2) > 0.8 || S0.clone().project(cam).y - pY < 0.08) {
          streak(S0.clone(), p.clone(), { w: 0.1, life: c.D(0.22), tail: 0.6, col: WHITE, bend: V(0, 0.4, 0) });
          after(c.D(0.16), function () { if (!dead0 && canHit(m)) { strike(m, 1.4); windHit(m); } airRing(G, 0.2, 1.1 * sz, c.D(0.26), WHITE, 0); });
          return;
        }
        var dd = p.clone().sub(S0).normalize(), ang = screenAng(S0, p), CLIP = SKY - 0.02;
        // (2026-12-04, 형: 칼 크기도 정확하게) every sword the same size on the screen - a fifth of its height (a boss's a third
        // bigger): by length in the world the far ones came out small and the first five big, the rest smaller
        // (the card stands facing the camera, so its size on the screen is measured across the screen at that depth)
        var q0 = S0.clone().project(cam), q1 = S0.clone().add(V(1, 0, 0).applyQuaternion(cam.quaternion)).project(cam), asp = cam.aspect || 0.46;
        var perL = Math.max(0.02, Math.abs(q1.x - q0.x) * asp / 2);
        var big = order.indexOf(m) < 5 || last, L = Math.max(1.4, Math.min(3.6, 0.2 * (m.boss ? 1.3 : 1) / perL));
        var spear = windSpear(S0.clone(), ang, L, sz, !big);
        // (2026-12-04, 형: 구멍에서 나오는 걸 리얼하고 자연스럽게) three beats: the hole's face stirs and light gathers where it
        // will come through → the point pushes out slowly, more and more of the blade sliding out, trembling → a held beat,
        // then it tears loose and plunges (it popped out whole and fell in 0.18 s)
        // (on the wide stage the way down is about twice as long: a little more time to see it fall)
        var EMG = c.D(0.2), HANG = c.D(0.06), FALL2 = c.D(ARENA ? 0.2 : 0.14), OUT = L * 0.55;
        ringAt(S0.clone(), UPV, 0.7 * sz, 0.12, EMG, PALE, 0);
        ringAt(S0.clone(), UPV, 0.05, 0.55 * sz, EMG * 1.2, WHITE, big ? 0.3 : 0);
        var next = 0, P = new T.Vector3(), released = false;
        tick(function (dt) {
          tf += dt;
          var BACK = S0.clone().addScaledVector(dd, -L / 2), HOLD = BACK.clone().addScaledVector(dd, OUT), k = 0, kk = 0;
          if (tf < EMG) {
            // pushing out: slow, a little faster as it frees itself, shaking; light drawn into the spot, glitter spilling down
            var e = tf / EMG, ee = e * e * (3 - 2 * e);
            P.copy(BACK).addScaledVector(dd, OUT * ee).addScaledVector(spear.n, Math.sin(tf * 95) * 0.035 * sz);
            if (Math.random() < 0.8) { var ga = rr(0, 6.283), gr = rr(0.6, 1.1) * sz, gp = S0.clone().add(V(Math.cos(ga) * gr, rr(-0.05, 0.1), Math.sin(ga) * gr * 0.8));
              E({ sys: 'norm', pos: gp, vel: S0.clone().sub(gp).multiplyScalar(5), frame: 'streak', color: [WHITE, pick(SPARK)], size: [0.26 * sz, 0.03], life: 0.16, rot: Math.atan2(-(S0.y - gp.y), S0.x - gp.x), alpha: 0.9 }); }
            E({ sys: 'norm', pos: S0.clone(), frame: 'flare', color: [WHITE, PALE], size: [(0.4 + 0.7 * e) * sz, 0.3], life: 0.05, alpha: 0.85 });
            if (Math.random() < 0.6) E({ sys: 'norm', pos: S0.clone().add(V(rr(-0.25, 0.25), -0.05, rr(-0.2, 0.2))), vel: V(rr(-0.3, 0.3), -rr(0.8, 1.8), 0), frame: 'dot', color: [WHITE, pick(SPARK)], size: [0.1, 0.02], life: rr(0.25, 0.4), alpha: 0.95 });
          } else if (tf < EMG + HANG) {
            P.copy(HOLD).addScaledVector(spear.n, Math.sin(tf * 140) * 0.05 * sz);
          } else {
            if (!released) { released = true;
              // it tears loose: a flash and a burst ring on the hole's face, a gust down its way
              ringAt(S0.clone(), UPV, 0.1, 1.0 * sz, c.D(0.22), WHITE, big ? 0.4 : 0);
              E({ sys: 'norm', pos: S0.clone(), frame: 'star', color: [WHITE, PALE], size: [0.4 * sz, 1.3 * sz], ease: 1, life: 0.12, spin: 5, alpha: 1 });
              streak(S0.clone(), p.clone(), { w: 0.14 * sz, life: FALL2 + c.D(0.12), tail: 0.7, col: WHITE });
              if (big) sc.shake(0.08); }
            k = Math.min(1, (tf - EMG - HANG) / FALL2); kk = k * k;
            // the point arrives at the monster's middle
            P.lerpVectors(HOLD, p.clone().addScaledVector(dd, -L / 2), kk);
          }
          var off = P.clone().sub(S0); spear.move(off, tf, 1, CLIP);
          // wind wound round the shaft, wisps streaming off its tail, sparkles shed
          var tl = spear.tailAt(), sp = spear.tipAt(); if (tl.y > CLIP) tl.lerp(sp, Math.min(1, (tl.y - CLIP) / Math.max(0.01, tl.y - sp.y)));
          for (var h = 0; h < 2; h++) { var ph = tf * 70 + h * Math.PI, hp = tl.clone().lerp(sp, 0.25 + 0.15 * h).addScaledVector(spear.n, Math.sin(ph) * 0.16 * sz);
            E({ sys: 'norm', pos: hp, vel: dd.clone().multiplyScalar(-1.5), frame: 'streak', color: [WHITE, PALE], size: [0.22 * sz, 0.03], life: 0.12, rot: Math.atan2(-dd.y, dd.x), alpha: 0.85 }); }
          if (big) for (var w2 = 0; w2 < 2; w2++) { var wv = dd.clone().multiplyScalar(-rr(2, 4)).addScaledVector(spear.n, (w2 ? 1 : -1) * rr(0.8, 1.8));
            E({ sys: 'norm', pos: tl.clone(), vel: wv, frame: 'streak', color: [WHITE, pick(SPARK)], size: [0.3 * sz, 0.03], life: rr(0.14, 0.22), drag: 2, alpha: 0.8 }); }
          E({ sys: 'norm', pos: tl.clone(), frame: 'star', color: WHITE, size: [0.16 * sz, 0.05], life: 0.04, spin: 8, alpha: 0.95 });
          E({ sys: 'norm', pos: sp.clone(), frame: 'star', color: WHITE, size: [0.3 * sz, 0.08], life: 0.04, spin: 9, alpha: 1 });
          if (Math.random() < 0.6) E({ sys: 'norm', pos: tl.clone().lerp(sp, Math.random()), vel: V(rr(-0.4, 0.4), rr(0, 0.4), 0), frame: 'dot', color: pick(SPARK), size: [0.1, 0.02], life: 0.3, alpha: 0.9 });
          if (k < 1) return false;
          if (!landed) { landed = true; thud(); }
          // it stands in the ground a moment and breaks into glitter
          var stand = 0, gone = false;
          tick(function (dt2) {
            stand += dt2; var f = Math.min(1, stand / c.D(0.2)); spear.move(off, tf + stand, 1 - f * f, CLIP);
            if (f < 1) return false;
            if (!gone) { gone = true; var a0 = spear.tailAt(), a1 = spear.tipAt();
              for (var g = 0; g < N(6, c); g++) E({ sys: 'norm', pos: a0.clone().lerp(a1, Math.random()), vel: V(rr(-0.8, 0.8), rr(0.2, 1.2), 0), frame: g % 2 ? 'star' : 'dot', color: [pick(SPARK), WHITE], size: [0.14, 0.03], life: rr(0.3, 0.5), spin: rr(-8, 8), alpha: 0.95 });
              spear.kill(); }
            return true;
          });
          return true;
        });
        // 쿵 — squashed flat, the ground rings out
        function thud() {
          // its monster fell while the spear came down: the blow goes to one standing right by where it lands, if any (it went
          // to the nearest one anywhere on the field)
          // ... and with none there, it still strikes the ground: the ring, the dust and the shake as ever (it vanished silently)
          var own = !dead0 && m.alive;
          if (own) { strike(m, last ? 2.0 : 1.5); windHit(m, 1.2); var gd = m.group && m.group.userData; if (gd && gd.sq) gd.sq.v -= m.boss ? 4.5 : 9; }
          else { var nb = nearLive(G.x, G.z, 2.0); if (nb && canHit(nb)) { strike(nb, 1.2); windHit(nb); } }
          if (last) { sc.hitStop(0.1); sc.shake(0.6); if (sc.punch) sc.punch(0.12); if (sc.climax) sc.climax(0.4, c.D(0.24)); after(c.D(0.14), shutGate); }
          else { sc.hitStop(0.025); sc.shake(0.14); }
          airRing(G, 0.2, 1.3 * sz, c.D(0.28), WHITE, big ? 0.5 : 0); if (last) airRing(G, 0.4, 4.5, c.D(0.36), PALE, 0.4);
          if (big) { slashAt(p.clone(), 0.5, 1.8 * sz, 0.34 * sz, c.D(0.26), 0); slashAt(p.clone(), -0.5, 1.8 * sz, 0.34 * sz, c.D(0.26), c.D(0.03)); }
          for (var q = 0, CN = N(7, c); q < CN; q++) { var ca = q / CN * 6.283 + rr(-0.2, 0.2);
            E({ sys: 'gadd', white: true, pos: V(G.x + Math.cos(ca) * 0.55 * sz, 0.04, G.z + Math.sin(ca) * 0.45 * sz), frame: 'streak', color: [WHITE, 0xe8eeff], size: [1.0 * sz, 0.2 * sz], life: c.D(0.3), rot: -ca, alpha: 0.9 }); }
          var dustC = K.dustCol ? K.dustCol() : 0xd8c8a8;
          for (var q2 = 0; q2 < N(9, c); q2++) { var da = rr(0, 6.283);
            E({ sys: 'norm', pos: V(G.x + Math.cos(da) * 0.4, 0.1, G.z + Math.sin(da) * 0.3), vel: V(Math.cos(da) * rr(2.5, 4.5) * sz, rr(0.2, 0.9), Math.sin(da) * rr(2, 3.5) * sz), frame: 'smoke', color: dustC, size: [0.35 * sz, 0.9 * sz], ease: 1, life: rr(0.35, 0.55), drag: 2.5, alpha: 0.5, fadeOut: 0.4 }); }
          for (var q3 = 0; q3 < N(6, c); q3++) { var sv = V(rr(-4, 4), rr(1.5, 4.5), rr(-1.5, 1.5));
            E({ sys: 'norm', pos: p.clone(), vel: sv, frame: 'shard', color: WHITE, size: [0.26, 0.07], life: rr(0.2, 0.3), drag: 2, spin: rr(-14, 14), alpha: 0.95 }); }
          for (var q4 = 0; q4 < N(6, c); q4++) E({ sys: 'norm', pos: p.clone().add(V(rr(-0.6, 0.6), rr(0, 0.9), 0)), vel: V(rr(-0.3, 0.3), rr(-0.9, -0.3), 0), frame: q4 % 2 ? 'star' : 'dot', color: [pick(SPARK), WHITE], size: [rr(0.12, 0.2), 0.04], life: rr(0.45, 0.7), spin: rr(-6, 6), alpha: 0.95 });
        }
      }
      // the gate flashes shut after the last
      function shutGate() {
        if (shut) return; shut = true;
        ringAt(GC.clone(), UPV, GR * 0.9, 0.1, c.D(0.18), WHITE);
        E({ sys: 'norm', pos: GC.clone(), frame: 'star', color: [WHITE, PALE], size: [0.8 * GK, 2.4 * GK], ease: 1, life: 0.16, spin: 4, alpha: 0.95 });
        for (var q = 0; q < N(10, c); q++) { var a = rr(0, 6.283); E({ sys: 'norm', pos: GC.clone().add(V(Math.cos(a) * GR * 0.8, 0, Math.sin(a) * GR * 0.7)), vel: V(-Math.cos(a) * 3 * GK, rr(-0.2, 0.4), -Math.sin(a) * 2.5 * GK), frame: 'smoke', color: WHITE, size: [0.8 * GK, 0.3 * GK], ease: 1, life: 0.3, alpha: 0.7 }); }
      }
    };

    // ---------- 4. 응축공기폭탄 (every monster, the biggest scene — 형's own idea, 2026-11-25) ----------
    // Wind gathers in front of the staff into a see-through mint cat's paw that grows, then squeezes smaller and smaller
    // (wind, dust and rings of air sucked in, brighter, trembling harder) into a ball of light that blinks once; the ball is
    // shot at the thick of the crowd, lands, and squeezes once more — a tiny paw throbbing white-hot, everything round it
    // drawn in — then 퍼엉: held beat, the blast bursts out in the shape of a paw past its size and settles (every monster under
    // it hit at once and flung, the hardest shake, a mint light over the field), three rings of air roll out after it (the
    // ones further off are hit as a ring reaches them), and a big paw print is left on the ground until the wind blows it
    // away. Monsters are not pulled in (that is 블랙홀). (2nd, 형: 작아졌다 커지면서 터지는 모습을 좀 더 임팩트 있게)
    S.airBomb = function (c) {
      var list = c.pool(); if (!list.length) return;
      c.plain = true;
      sc.heroPose('raise', c.D(0.5), c.col);
      if (!(CW.fxOff && CW.fxOff.dim)) sc.dim(0.2, c.D(0.95));
      var S0 = Math.min(1.6, c.s) * 0.6;   // the gathered paw's half-width
      // (2nd, 형: 발바닥이 이상한 데·늦게 터짐) quicker, and the paw itself flies to the crowd and bursts where it lands, on the
      // part of the picture the fight shows (the ball went off to a spot under the buttons and burst there 0.9 s in)
      var GROW = c.D(0.16), SHRINK = c.D(0.14), FLY = c.D(0.16), T1 = GROW, T2 = GROW + SHRINK, T3 = T2 + FLY;
      var seenA = list.filter(onPic);
      var tip = sc.heroTip(), aim = crowdCentre(seenA.length ? seenA : list), a0 = toPic(aim.x, aim.z), aimX = a0.x, aimZ = a0.z, dir = V(aim.x - tip.x, 0, aim.z - tip.z);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
      var home = V(tip.x + dir.x * 0.5, tip.y + 1.5, tip.z + dir.z * 0.5);
      var paw = pawPlane(false, 6.5), t = 0, ball = new T.Vector3(), G = null, landed = false, ringT = 0;
      // the wind it is made of: streaks curving in from all round
      for (var i = 0; i < N(10, c); i++) {
        var a = rr(0, 6.283), d = rr(2.0, 3.0) * S0;
        streak(V(home.x + Math.cos(a) * d, home.y + Math.sin(a) * d * 0.6, home.z + rr(-0.4, 0.4)), home.clone(),
          { w: rr(0.07, 0.14), life: c.D(0.32), delay: c.D(rr(0, 0.18)), bend: V(rr(-0.7, 0.7), rr(-0.4, 0.4), 0), tail: 0.5 });
      }
      // a ring of air closing in on p (from wide to nothing)
      function inRing(p, r, life) { E({ sys: 'norm', pos: p.clone(), frame: 'ring', color: PALE, size: [r * 2, r * 0.15], ease: 2, life: life, alpha: 0.85 }); }
      // streaks of wind drawn into p from about r away
      function sucked(p, r, n) {
        for (var q = 0; q < n; q++) {
          var a2 = rr(0, 6.283), d2 = rr(0.8, 1.3) * r, from = V(p.x + Math.cos(a2) * d2, p.y + Math.sin(a2) * d2 * 0.7, p.z), to = V(p.x - from.x, p.y - from.y, 0);
          E({ sys: 'norm', pos: from, vel: to.clone().multiplyScalar(6.5), frame: 'streak', color: [PALE, SILVER], size: [0.45, 0.05], life: 0.15, rot: Math.atan2(-to.y, to.x), alpha: 0.95 });
        }
      }
      // dust on the ground drawn in toward p (inward) or thrown out from it
      function dustRing(p, r, inward) {
        var col = K.dustCol ? K.dustCol() : 0xd8c8a8;
        for (var q = 0; q < N(inward ? 12 : 16, c); q++) {
          var a3 = rr(0, 6.283);
          if (inward) { var d3 = rr(0.7, 1) * r; E({ sys: 'norm', pos: V(p.x + Math.cos(a3) * d3, 0.08, p.z + Math.sin(a3) * d3 * 0.8), vel: V(-Math.cos(a3) * d3 * 4.5, 0.2, -Math.sin(a3) * d3 * 3.6), frame: 'smoke', color: col, size: [0.5, 0.15], life: 0.2, drag: 1, alpha: 0.55 }); }
          else E({ sys: 'norm', pos: V(p.x + Math.cos(a3) * r * 0.6, 0.1, p.z + Math.sin(a3) * r * 0.5), vel: V(Math.cos(a3) * rr(3, 6), rr(0.3, 1.2), Math.sin(a3) * rr(2, 4)), frame: 'smoke', color: col, size: [0.4, 1.1], ease: 1, life: rr(0.35, 0.6), drag: 2.5, alpha: 0.5, fadeOut: 0.4 });
        }
      }
      tick(function (dt) {
        t += dt;
        if (t < T1) { var g = ease3(t / T1); paw.set(home, S0 * (0.15 + 0.85 * g), { fill: 1.1 * g, rim: 1.0 * g, t: t, w: 0.14 }); return false; }
        if (t < T2) {
          // squeezing, faster and faster: smaller and white-hot, trembling harder, wind and rings of air drawn in
          var k = (t - T1) / SHRINK, s = S0 * (1 - 0.86 * k * k * k), j = 0.09 * k * S0;
          paw.set(V(home.x + rr(-j, j), home.y + rr(-j, j), home.z), s, { fill: 1.1 + 1.4 * k, rim: 1.0 + 2.4 * k, t: t * (1.7 + 3 * k), w: 0.14 + 0.2 * k });
          if (Math.random() < 0.8) sucked(home, S0 * 2.2, 1);
          if ((ringT -= dt) <= 0) { ringT = c.D(0.07); inRing(home, S0 * (1.6 - 0.6 * k), c.D(0.12)); }
          return false;
        }
        if (!G) {
          // squeezed into a ball of light: it blinks once and is shot at the thick of the crowd as it stands now
          // shot where it was aimed: that monster as it stands now, or if it fell, the ones on the picture close round where it
          // stood, or that spot (it was aimed again at whatever was left anywhere on the field)
          if (aim.alive && onPic(aim)) { aimX = aim.x; aimZ = aim.z; }
          var near = aim.alive && onPic(aim) ? [] : c.pool().filter(function (m) { return onPic(m) && Math.hypot(m.x - aimX, (m.z - aimZ) / 0.8) <= 2.5; });
          var gm = aim.alive && onPic(aim) ? aim : near.length ? crowdCentre(near) : { x: aimX, z: aimZ }, gq = toPic(gm.x, gm.z); G = V(gq.x, 0, gq.z);
          sc.shake(0.18); sc.hitStop(0.04);
          E({ sys: 'norm', pos: home.clone(), frame: 'glow', color: PALE, size: [0.9, 0.3], ease: 1, life: 0.12, alpha: 0.8 });
          E({ sys: 'norm', pos: home.clone(), frame: 'star', color: [WHITE, PALE], size: [1.4, 0.2], ease: 1, life: 0.12, spin: 6, alpha: 1 });
          streak(home.clone(), V(G.x, 0.7, G.z), { w: 0.3, life: FLY + c.D(0.12), col: PALE, tail: 0.55 });
        }
        if (t < T3) {
          var kf = ease((t - T2) / FLY); ball.lerpVectors(home, V(G.x, 0.85, G.z), kf);
          paw.set(ball, S0 * (0.14 + 0.16 * kf), { fill: 2.5, rim: 3.4, t: t * 5, w: 0.3 });
          E({ sys: 'norm', pos: ball.clone(), frame: 'glow', color: PALE, size: [0.55, 0.2], life: 0.1, alpha: 0.8 });
          E({ sys: 'norm', pos: ball.clone(), frame: 'ring', color: PALE, size: [0.5, 0.9], life: 0.1, alpha: 0.7 });
          E({ sys: 'norm', pos: ball.clone(), frame: 'star', color: WHITE, size: [0.55, 0.15], life: 0.08, spin: 8, alpha: 1 });
          return false;
        }
        if (!landed) { landed = true; paw.kill(); squeeze(G); }
        return true;
      });
      // where it lands it squeezes once more: a tiny paw throbbing white-hot, the air and dust round it drawn in
      function squeeze(G) {
        sc.shake(0.2); if (sc.punch) sc.punch(0.06);
        var tiny = pawPlane(false, 6.7), P = V(G.x, 0.85, G.z), ts = 0, HOLD = c.D(0.07), rt = 0, R0 = 0.55;
        dustRing(G, 2.2, true);
        tick(function (dt) {
          ts += dt;
          var k = Math.min(1, ts / HOLD), beat = 0.5 + 0.5 * Math.cos(k * Math.PI * 4), j = 0.04;
          tiny.set(V(P.x + rr(-j, j), P.y + rr(-j, j), P.z), R0 * (0.75 - 0.35 * k) * (0.9 + 0.2 * beat), { fill: 2.4, rim: 3.0 + 2 * beat, t: ts * 5, w: 0.3 });
          if ((rt -= dt) <= 0) { rt = c.D(0.05); inRing(P, 1.4 - 0.5 * k, c.D(0.09)); }
          if (Math.random() < 0.9) sucked(P, 1.6, 1);
          if (ts < HOLD) return false;
          tiny.kill(); boom(G); return true;
        });
      }
      function boom(G) {
        // (with nobody left it bursts all the same - the paw vanished without bursting - and the rings hand the blow on)
        var now = c.pool();
        // the paw covers the crowd round where it landed (the ones further off are struck by the rings of air)
        var R = 1.5; now.forEach(function (m) { var dd = Math.hypot(m.x - G.x, (m.z - G.z) / 0.8); if (dd < 3.2) R = Math.max(R, dd + 0.7); });
        R = Math.min(R, 3.0);
        // the beat everything lands on: held, the hardest shake, a mint light over the field
        sc.hitStop(0.12); sc.shake(0.8); if (sc.punch) sc.punch(0.16); if (sc.climax) sc.climax(0.45, c.D(0.3));
        var hit = [];
        now.forEach(function (m) { if (Math.hypot(m.x - G.x, (m.z - G.z) / 0.8) <= R) { hit.push(m); c.hit(m, 1, 3.0); windHit(m, 1.4); } });
        // the ones outside the paw are struck as the ring of air reaches them (about the speed the drawn ring rolls out), and
        // only once it has rolled past everyone do the ones that come in late get theirs (before, they were caught at once)
        K.ringHits(c, G, 50, 12, function (m) { if (hit.indexOf(m) < 0) { hit.push(m); c.hit(m, 1, 1.8); windHit(m); } },
          function () { K.lateComers(c, hit, c.D(0.15), function (m) { c.hit(m, 1, 1.4); windHit(m); }); });
        // the blast in the shape of a paw: bursting out past its size and settling, standing over the crowd and lying on the
        // ground (then the print it leaves)
        var up = pawPlane(false, 6.6), down = pawPlane(true, 2.4), tb = 0, P = V(G.x, 0.9, G.z), F = V(G.x, 0.05, G.z);
        E({ sys: 'norm', pos: V(G.x, 0.8, G.z), frame: 'star', color: [WHITE, PALE], size: [0.6, 2.2], ease: 1, life: 0.16, spin: 4, alpha: 0.95 });
        [0, 0.08].forEach(function (dl, n) { after(c.D(dl), function () { airRing(G, R * (0.6 + 0.2 * n), 8 + 2 * n, c.D(0.32 + 0.06 * n), n ? WHITE : PALE, 0.5); }); });
        chips(V(G.x, 0.6, G.z), N(28, c), 9);
        dustRing(G, R, false);
        for (var i = 0, M = N(22, c); i < M; i++) {
          var a = i / M * 6.283 + rr(-0.15, 0.15), r0 = R * 0.4, r1 = R * rr(2.0, 3.0);
          streak(V(G.x + Math.cos(a) * r0, rr(0.15, 1.0), G.z + Math.sin(a) * r0 * 0.8), V(G.x + Math.cos(a) * r1, rr(0.1, 0.7), G.z + Math.sin(a) * r1 * 0.8),
            { w: rr(0.14, 0.3), life: c.D(0.32), delay: c.D(rr(0, 0.05)), tail: 0.55 });
        }
        var OUT = c.D(0.07), SET = c.D(0.17), UPL = c.D(0.32), MARK = c.D(0.4);
        // size over time: out fast past the full size (1.2), back to it (1.0)
        function swell(x) { return x < OUT ? 0.15 + 1.0 * ease3(x / OUT) : x < SET ? 1.15 - 0.15 * ease((x - OUT) / (SET - OUT)) : 1.0; }
        tick(function (dt) {
          tb += dt;
          var sz = swell(tb);
          if (tb < UPL) { var u = Math.max(0, (tb - OUT) / (UPL - OUT)); up.set(P, Math.min(R, 2.4) * sz, { ring: 1.8 * (1 - u * 0.6), rim: 0.5 * (1 - u), fill: 0.1 * (1 - u), alpha: 1 - u * u, t: tb * 3, w: 0.1 }); }
          else up.kill();
          if (tb < SET) down.set(F, R * 1.15 * sz, { ring: 1.6, rim: 0.4, fill: 0.15, t: tb * 3, w: 0.07 });
          else if (tb < SET + MARK) {
            // the print left behind fades as the wind blows it away
            var f = (tb - SET) / MARK; down.set(F, R * 1.15 * (1 + 0.04 * f), { ring: 0.55 * (1 - f), fill: 0.03 * (1 - f), rim: 0, t: tb * 1.2, w: 0.035 });
            if (Math.random() < 0.35 * (1 - f)) { var a4 = rr(0, 6.283), rp = rr(0.2, 1.0) * R, sp = V(G.x + Math.cos(a4) * rp, 0.1, G.z + Math.sin(a4) * rp * 0.8);
              E({ sys: 'norm', pos: sp, vel: V(Math.cos(a4) * 3, 0.6, Math.sin(a4) * 2), frame: 'streak', color: [PALE, SILVER], size: [0.35, 0.05], life: 0.25, rot: Math.atan2(-0.6, Math.cos(a4)), alpha: 0.7 }); }
          } else { down.kill(); return true; }
          return false;
        });
      }
    };

    // ---------- 첫 시전 멈춤 없게 (2026-11-26; the design: 새 셰이더는 형꺼에서 미리 올린다) ----------
    // three.js drops a compiled program as soon as the last material using it is disposed, and every scene here disposes its
    // materials when it ends — so each cast after a quiet spell built its programs again (a hitch, worst on a phone). One
    // material of each kind is kept here and never disposed, and they are built once for each kind of fog a region brings
    // (the program depends on it), as js/fx3d.js warm() does. The owner's game only: the 체험판 never casts these.
    var keep = null, warmed = {};
    function warm() {
      if (CW.FRIEND || !sc.renderer || !sc.renderer.compile || !sc.scene) return;
      var f = sc.scene.fog, sig = f ? (f.isFogExp2 ? 'exp2' : 'linear') : 'none';
      if (warmed[sig]) return;
      warmed[sig] = true;
      if (!keep) {
        var plane = function (fs, side, add) {
          return new T.ShaderMaterial({ vertexShader: PAW_VS, fragmentShader: fs, transparent: true, depthWrite: false, depthTest: false, side: side,
            blending: PAINT(add),
            uniforms: { uT: { value: 0 }, uAlpha: { value: 0 }, uFill: { value: 0 }, uRim: { value: 0 }, uRing: { value: 0 }, uW: { value: 0.1 }, uR: { value: 0 }, uOpen: { value: 0 }, uCol: { value: new T.Color(WHITE) } } });
        };
        // (the side is part of a program: the ground rings of airRing are one-sided, ringAt's two-sided)
        keep = [ribMat(RIB_CORE, PALE, true), ribMat(RIB_EDGE, NAVY, false), bladeMat(BLADE_CORE, PALE, true), bladeMat(BLADE_EDGE, NAVY, false),
          plane(PAW_CORE, T.DoubleSide, true), plane(PAW_EDGE, T.DoubleSide, false), plane(GATE_FS, T.DoubleSide, true),
          plane(LR_FS, T.DoubleSide, true), plane(LR_FS, T.FrontSide, true)];
      }
      var held = keep.map(function (mat) { var m = new T.Mesh(PLANE, mat); m.position.set(0, -40, 0); m.frustumCulled = false; sc.scene.add(m); return m; });
      // (only these, a few at a time: sc.compileSoon, 2026-12-08; renderer.compile on the whole scene also built every
      // other part's program in one go and stopped the opening screen)
      try { if (sc.compileSoon) sc.compileSoon(held); else sc.renderer.compile(sc.scene, sc.camera); } finally { held.forEach(function (m) { sc.scene.remove(m); }); }
    }
    warm();

    return { clear: function () { live.slice().forEach(kill); }, warm: warm, streak: streak, airRing: airRing, chips: chips, windHit: windHit, crowdCentre: crowdCentre };
  };
})(this);

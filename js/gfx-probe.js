(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function () {
  // 시험 그리기 (2026-12-09, docs/기기별-화질-설계.md 3번). While the opening screen runs its steps, the game's own renderer
  // draws a busy battle-like picture off screen (layers of glowing light over a 3D ball) a few times, one per frame, and
  // waits for the GPU each time by reading one pixel back. Never more than budgetMs (1.5 s); an error or 모험 시작 ends it
  // with null. Right after opening, the game is still sending pictures to the GPU and one test frame took anything from
  // 3 to 292 ms (2026-12-09): other work only ever adds time, so after 2 frames to wake the GPU, the quicker quarter of
  // 10 frames is what this device can do (js/device-tier.js gfxProbeTier).
  // how many screen-sized light layers (dev/gfx-calib.cjs, 2026-12-09): 40 is about 0.63 of a busy skill frame here (meteor rain,
  // world tree) and long enough for Safari's 1 ms clock; as heavy as a busy frame would need 60 and more, too slow for a weak
  // phone within the 1.5 s
  var PROBE_QUADS = 40;
  function quick(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor((s.length - 1) * 0.25)]; }
  function gfxProbeRun(o) {
    var frames = o.frames || 10, wake = o.wake === undefined ? 2 : o.wake, budget = o.budgetMs || 1500;
    var clock = o.clock || function () { return performance.now(); };
    var raf = o.raf || function (fn) { return requestAnimationFrame(fn); };
    // alive(): false once the WebGL context is lost — three then returns at once and a frame looks like 0 ms (2026-12-09 review)
    var alive = o.alive || function () { return true; };
    var done = false, warm = 0, t0 = null, times = [], resolve;
    var promise = new Promise(function (r) { resolve = r; });
    function finish(v) { if (done) return; done = true; resolve(v); }
    function step() {
      if (done) return;
      if (t0 === null) t0 = clock();
      if (clock() - t0 > budget) return finish(null);
      var a = clock();
      try { o.drawOnce(); } catch (e) { return finish(null); }
      var ms = clock() - a;
      if (!alive()) return finish(null);
      if (warm < wake) warm++; else times.push(ms);   // the first ones build the shaders and wake the GPU: not counted
      if (times.length >= frames) return finish(quick(times));
      raf(step);
    }
    raf(step);
    return { promise: promise, abort: function () { finish(null); } };
  }
  var VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }';
  var FS = [
    'varying vec2 vUv; uniform float s;',
    'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + s) * 43758.5453); }',
    'float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'void main() { vec2 p = vUv * 6.0; float v = 0.0, a = 0.5;',
    '  for (int k = 0; k < 4; k++) { v += a * n(p); p *= 2.03; a *= 0.5; }',
    '  gl_FragColor = vec4(vec3(0.6, 0.4, 1.0) * v * 0.12, v * 0.12); }'].join('\n');
  // T = three.js (r128). The picture is w×h pixels: the size the battle draws at 높음 on this device. quads: how many light
  // layers (PROBE_QUADS unless given: dev/gfx-calib.cjs tries others)
  function gfxProbeScene(T, renderer, w, h, quads) {
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(50, w / h, 0.1, 100), rt = new T.WebGLRenderTarget(w, h);
    var buf = new Uint8Array(4), plane = new T.PlaneGeometry(1, 1), ball = new T.IcosahedronGeometry(1, 6), mats = [];
    cam.position.set(0, 0, 4);
    var solid = new T.MeshLambertMaterial({ color: 0x8866ff }); mats.push(solid);
    var orb = new T.Mesh(ball, solid); scene.add(orb);
    scene.add(new T.DirectionalLight(0xffffff, 1)); scene.add(new T.AmbientLight(0x404040));
    for (var i = 0, nq = quads > 0 ? quads : PROBE_QUADS; i < nq; i++) {
      var m = new T.ShaderMaterial({ uniforms: { s: { value: i * 1.7 } }, vertexShader: VS, fragmentShader: FS,
        transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false });
      mats.push(m);
      var q = new T.Mesh(plane, m); q.frustumCulled = false; q.renderOrder = 1 + i; scene.add(q);
    }
    return {
      drawOnce: function () {
        orb.rotation.y += 0.1;
        try { renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, buf); }
        finally { renderer.setRenderTarget(null); }
      },
      dispose: function () { plane.dispose(); ball.dispose(); mats.forEach(function (x) { x.dispose(); }); rt.dispose(); }
    };
  }
  // one pixel read off the screen right after the battle is drawn: the GPU has to finish that frame first (main.js times
  // one frame like this every 5 s for js/gfx-climb.js)
  var SYNC = new Uint8Array(4);
  function gfxSync(gl) { try { if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, SYNC); } catch (e) { /* context lost */ } }
  return { GFX_PROBE_QUADS: PROBE_QUADS, gfxProbeRun: gfxProbeRun, gfxProbeScene: gfxProbeScene, gfxSync: gfxSync };
});

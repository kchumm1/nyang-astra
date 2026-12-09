(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function () {
  // 화질 사다리 (2026-12-09, docs/기기별-화질-설계.md 5·10번). The rungs from the best picture down, each { tier, fps }:
  //   - 화질 자동: 높음 → (폰) 좋음 → 보통 → 낮음, never above the memory's cap
  //   - 컴퓨터 화면 빈도 자동: the monitor's rate, then that rate halved, thirded … down to 60, all at the best picture first
  //     (165 Hz → 165, 82, 60): frames go down before the picture does, and an uneven rate (100 on 165 Hz) never shows up
  // A rung down when frames come late (the old 3-second rule, 2026-11-15); a rung up after 30 calm seconds with room to
  // spare (the frame's own drawing time, timed every 5 s by main.js, under half the frame). A rung that failed after a
  // climb waits longer before the next try: 30 s → 2 min → 5 min. The best rung held for 2 minutes is what the device
  // remembers (a phone that got hot and dropped later still starts high the next time: heat alone never turns it down).
  var ORDER = ['top', 'good', 'mid', 'low'];
  var K = { DOWN_WIN: 3, UP_WIN: 30, HOLD: 120, WAITS: [30, 120, 300], Q_HEAD: 0.5, F_HEAD: 0.8, KEEP: 0.9, SAMPLES: 3, MIN_AIM: 24, LATE: 0.05 };
  function gfxFpsSteps(hz) {
    if (!(hz > 60)) return [60];
    var out = [];
    // exactly the screen's rate over k (82.5 on 165 Hz: rounded to 82, one frame a second stayed three refreshes, 2026-12-09)
    for (var k = 1; ; k++) { var f = Math.round(hz / k * 100) / 100; if (f < 60) break; out.push(f); }
    if (out[out.length - 1] !== 60) out.push(60);
    return out;
  }
  function gfxLadder(o) {
    var tiers = o.quality === 'auto' ? (o.phone ? ['top', 'good', 'mid', 'low'] : ['top', 'mid', 'low'])
      : [{ high: 'top', mid: 'mid', low: 'low' }[o.quality] || 'mid'];
    if (o.quality === 'auto' && o.cap) {
      var ci = ORDER.indexOf(o.cap);
      tiers = tiers.filter(function (t) { return ORDER.indexOf(t) >= ci; });
      if (!tiers.length) tiers = ['low'];
    }
    var fps = o.fpsCap === 'auto' ? gfxFpsSteps(o.hz) : [o.fpsCap], out = [];
    tiers.forEach(function (t, i) {
      if (i === 0) fps.forEach(function (f) { out.push({ tier: t, fps: f }); });
      else out.push({ tier: t, fps: fps[fps.length - 1] });
    });
    return out;
  }
  // where a remembered step starts: its div-th rung (a computer's frame rung), or the first rung below a step the ladder lacks
  function gfxStartIndex(ladder, tier, div) {
    var idx = [];
    ladder.forEach(function (l, i) { if (l.tier === tier) idx.push(i); });
    if (idx.length) return idx[Math.min(Math.max(0, div | 0), idx.length - 1)];
    var r = ORDER.indexOf(tier);
    for (var i = 0; i < ladder.length; i++) if (ORDER.indexOf(ladder[i].tier) > r) return i;
    return 0;
  }
  // which of its step's rungs a rung is (0 = the step's fastest frame rate): a ladder made again (the monitor's rate learnt or
  // changed) starts the step at the same place (gfxStartIndex) — by its rate it stayed at 60 after a first misread of
  // 60 Hz, and a computer brought back to its 165 Hz monitor stayed at 60 (2026-12-09)
  function gfxDivOf(ladder, i) {
    var d = 0;
    for (var j = i - 1; j >= 0 && ladder[j].tier === ladder[i].tier; j--) d++;
    return d;
  }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }
  function createGfxClimb(o) {
    var L = o.ladder && o.ladder.length ? o.ladder : [{ tier: 'mid', fps: 60 }], judge60 = !!o.judge60;
    var level = Math.min(L.length - 1, Math.max(0, o.start | 0)), enteredAt = null, cameUp = false, best = null;
    var fails = L.map(function () { return 0; });
    var acc = 0, n = 0, stalls = 0, lastAim = 0, upT = 0, upN = 0, upLate = 0, samples = [], recent = [];
    function clearDown() { acc = 0; n = 0; stalls = 0; }
    function clearUp() { upT = 0; upN = 0; upLate = 0; samples = []; }
    function move(to, why, now) { level = to; enteredAt = now; cameUp = why === 'up'; clearDown(); clearUp(); recent = []; return { to: to, why: why }; }
    // one drawn frame: now (ms), rdt (s since the last), aim (the rate the game draws at this moment: lower on purpose while a
    // menu covers the fight, nobody touches, no monster, the window is behind), climbOk (a plain hunt: no boss, dungeon,
    // covered battle), hz (the screen's refresh rate, 0 until learnt)
    function note(now, rdt, aim, climbOk, hz) {
      if (enteredAt === null) enteredAt = now;
      var scr = hz >= 24 ? hz : Infinity, lv = L[level], rate = judge60 ? 60 : lv.fps;
      if (now - enteredAt >= K.HOLD * 1000) { best = best === null ? level : Math.min(best, level); fails[level] = 0; }
      // hardly drawing (a tall menu over the fight 12 a second, hidden 5): nothing to judge; what the climb gathered waits
      if (aim < K.MIN_AIM) { clearDown(); lastAim = aim; return null; }
      if (!(rdt > 0) || rdt > 0.5) return null;                                         // a pause, a hidden page
      // the rung's own rate (120 chosen: judged at 60, the best picture first) and the rate drawn now, lower on purpose for
      // a while (no monster between waves, nobody touching, a menu open: 30). (2026-12-09, a real hunt: those 30-a-second
      // spells came every 20 s and wiped the climb each time; idle, all the time)
      // Frames coming at a slower screen's pace (one every two refreshes: "30 Hz") are either a screen held slow (low power
      // mode: judged at 30, not turned down) or a device that cannot keep up: the timed frames tell which (room to spare =
      // the screen). Until two are timed on this rung, no rung down for it.
      var slow = scr < rate, held = slow && recent.length >= 2 && median(recent) <= K.F_HEAD * 1000 / rate, unsure = slow && recent.length < 2;
      var own = held ? scr : rate, judge = Math.min(own, aim);
      if (aim !== lastAim) { lastAim = aim; clearDown(); }                              // a new rate: a new 3-second window
      var stall = rdt > Math.max(0.045, 1.4 / judge);
      acc += rdt; n++; if (stall) { stalls++; clearUp(); }
      if (acc >= K.DOWN_WIN) {
        var fps = n / acc, k = judge / 60, steps = 0;
        if (level + 1 < L.length && L[level + 1].tier === lv.tier) { if (fps < K.KEEP * judge || stalls >= 5) steps = 1; }   // a frame rung
        else if (fps < 28 * k) steps = 2;
        else if (fps < 42 * k || stalls >= 5) steps = 1;
        clearDown();
        if (steps && !unsure) {
          var to = Math.min(L.length - 1, level + steps);
          if (to !== level) { if (cameUp) fails[level]++; return move(to, 'down', now); }
        }
      }
      if (!climbOk) { clearUp(); return null; }
      if (level > 0 && !stall) {
        upT += rdt; upN++; if (rdt > 1.5 / judge) upLate++;                               // late: half a frame or more behind
        // room to spare: the timed frames take under half the rung's own frame (a picture rung) or 80 % of the faster frame
        // (a computer's frame rung), and hardly a frame came late
        var up = level - 1, same = L[up].tier === lv.tier, wait = K.WAITS[Math.min(fails[up], K.WAITS.length - 1)];
        if (upT >= Math.max(K.UP_WIN, wait) && samples.length >= K.SAMPLES && upLate <= upN * K.LATE &&
          median(samples) <= (same ? K.F_HEAD * 1000 / L[up].fps : K.Q_HEAD * 1000 / rate)) return move(up, 'up', now);
      }
      return null;
    }
    return {
      note: note,
      // one frame's drawing time (ms), the GPU waited for: main.js times one frame every 5 s
      sample: function (ms) { if (typeof ms === 'number' && ms >= 0) { samples.push(ms); if (samples.length > 12) samples.shift(); recent.push(ms); if (recent.length > 6) recent.shift(); } },
      level: function () { return level; }, cur: function () { return L[level]; }, size: function () { return L.length; },
      best: function () { return best; }, remember: function () { return best === null ? level : best; },
      // what the ladder is counting right now (성능 표시·시험용)
      peek: function () { return { upT: Math.round(upT * 10) / 10, late: upLate, samples: samples.slice(), fails: fails.slice(), downFps: acc ? Math.round(n / acc) : 0, stalls: stalls }; }
    };
  }
  return { GFX_CLIMB: K, gfxFpsSteps: gfxFpsSteps, gfxLadder: gfxLadder, gfxStartIndex: gfxStartIndex, gfxDivOf: gfxDivOf, createGfxClimb: createGfxClimb };
});

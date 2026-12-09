(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function () {
  // How many pictures a second the game draws (2026-11-15, the phone got warm after a long run).
  // The picture itself is not touched (same quality, same effects); only how often it is drawn:
  //  - the setting caps it (120 = every refresh of a fast screen, 60 = the usual, 50, 40, 30);
  //  - while a menu sheet covers most of the battle, 30 (the strip above the sheet still moves);
  //  - after IDLE_MS without a touch, 30; the next touch brings it back at once (3 min → 1 min, 2026-11-18, 형: 발열);
  //  - no monster on the field (waiting for the next ones, walking to the next place), 30 (2026-11-18);
  //  - a tall menu sheet over almost all of the battle, COVER (only a thin strip of the fight shows) (2026-11-18);
  //  - 방치모드 (js/idle-ui.js) covers the whole battle with its own dark screen: HIDDEN (2026-11-18).
  // The game itself runs at the same speed whatever the rate (frameSteps): only how often it is drawn changes.
  // The screen asks for a frame every refresh (60 or 120 a second); a frame is drawn when its turn has come. The turns
  // are kept on an even clock (next += interval), so 30 on a 60 Hz screen is every second refresh and 40 on a 120 Hz
  // screen every third.
  var IDLE_MS = 60 * 1000, SOFT = 30, COVER = 12, HIDDEN = 5, SLACK = 2;
  // the screen's refresh time from recent gaps between refreshes. Each usual screen rate is tried from the slowest up;
  // the first one that most gaps fit (each gap a whole number of its refreshes: 1, or 2–3 for a busy frame) is the
  // screen. The shortest gap was used before, but an iPhone's times wobble (a 120 Hz screen gave a 6 ms gap now and then
  // and showed as 165 Hz, 2026-11-17); a stray gap or two no longer decides it. No rate fits: the middle gap.
  var RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240];
  function rateOf(gaps) {
    for (var r = 0; r < RATES.length; r++) {
      var P = 1000 / RATES[r], fit = 0;
      for (var i = 0; i < gaps.length; i++) { var k = gaps[i] / P, n = Math.round(k); if (n >= 1 && Math.abs(k - n) < 0.12) fit++; }
      if (fit >= gaps.length * 0.45) return RATES[r];
    }
    return 0;
  }
  function refreshOf(gaps) {
    var h = rateOf(gaps); if (h) return 1000 / h;
    var s = gaps.slice().sort(function (x, y) { return x - y; }); return s[s.length >> 1];
  }
  function createFramePace() {
    var cap = 60, sheet = false, tall = false, quiet = false, hidden = false, away = 0, touchedAt = 0, next = 0, lastTarget = 60;
    function target(now) {
      var t = cap;
      if (sheet) t = Math.min(t, tall ? COVER : SOFT);
      if (touchedAt && now - touchedAt > IDLE_MS) t = Math.min(t, SOFT);
      if (quiet) t = Math.min(t, SOFT);
      if (hidden) t = Math.min(t, HIDDEN);
      // 설치 앱 창 (2026-12-08): another program has the focus → SOFT, the window minimized or hidden → HIDDEN
      if (away === 1) t = Math.min(t, SOFT);
      if (away >= 2) t = Math.min(t, HIDDEN);
      return t;
    }
    // true when this screen refresh should be drawn
    var lastRaw = 0, vs = 1000 / 60, seen = 0, gaps = [];
    function shouldDraw(now) {
      if (!touchedAt) touchedAt = now;                       // the idle clock starts when the game starts
      // the screen's own refresh time, from the last 90 gaps between refreshes (refreshOf). A turn may come up to half a
      // refresh early, so a little timing noise does not push a frame to the
      // next refresh.
      var raw = now - lastRaw; lastRaw = now;
      if (raw > 3 && raw < 60) {
        seen++; gaps.push(raw); if (gaps.length > 90) gaps.shift();
        if (seen < 30 || seen % 10 === 0) vs = refreshOf(gaps);
      }
      SLACK = vs * 0.5;
      var t = target(now);
      if (t !== lastTarget) { lastTarget = t; next = now; }   // the rate changed: draw now and count from here
      // 120 (설정): every refresh of a screen up to about 130 Hz. 60 on a 60 Hz screen: every refresh too. 60 on a 90/120 Hz screen
      // used to be every refresh as well (the phone drew twice as much as asked and got hot, 2026-11-17): now it is held
      // to 60 like the lower rates.
      // (2026-12-08, 형 노트북 165 Hz: 120 drew 165 a second) a rate the screen does not go past is every refresh; a
      // faster screen (144, 165, 240 Hz) is held to the rate asked for, 120 included
      if (1000 / vs <= t * 1.1) { next = now; return true; }
      var iv = 1000 / t;
      if (now < next - SLACK) return false;
      next += iv;
      if (now - next > iv) next = now + iv;                 // fell far behind (a stall, a hidden page): start over
      return true;
    }
    return {
      // 30/40/50 (절전), 60, 120, or a computer's 자동 rung (its monitor's rate halved…: js/gfx-climb.js); anything else is 60
      setCap: function (fps) { fps = +fps; cap = fps >= 24 && fps <= 360 ? fps : 60; },   // not rounded: 82.5 is every second refresh of 165 Hz
      setSheet: function (open, isTall) { sheet = !!open; tall = !!(open && isTall); },
      setQuiet: function (v) { quiet = !!v; },
      setHidden: function (v) { hidden = !!v; },
      // the desktop app's window: 0 in front with the focus, 1 shown but another program has the focus, 2 minimized/hidden
      setAway: function (v) { away = v === 1 || v === 2 ? v : 0; },
      // calm: nobody has touched for a while or 방치모드 is on — the little decorations (tab bar, icons, bars) may rest
      calm: function (now) { return hidden || !!(touchedAt && now - touchedAt > IDLE_MS); },
      touch: function (now) { touchedAt = now; },
      target: target,
      interval: function (now) { return 1000 / target(now); },
      // how often this screen refreshes (60, 90, 120 ...), learnt from the refreshes; 0 until enough were seen
      hz: function () {
        if (seen < 30) return 0;
        var f = 1000 / vs, best = 60;
        RATES.forEach(function (h) { if (Math.abs(h - f) < Math.abs(best - f)) best = h; });
        return best;
      },
      shouldDraw: shouldDraw
    };
  }
  // game time for one drawn frame, played in pieces of at most 0.05 s. The most one frame may add up is 0.05 s at 60 a
  // second (as before: a stall slows the game instead of jumping it) and 1.5 frames' worth at a lower rate, so the game
  // runs at the same speed whatever the rate.
  function frameSteps(gapSec, aim) {
    var most = Math.max(0.05, 1.5 / (aim || 60));
    var total = Math.min(most, Math.max(0, gapSec)), out = [];
    if (total <= 0) return [0];
    var n = Math.ceil(total / 0.05 - 1e-9);
    for (var i = 0; i < n; i++) out.push(total / n);
    return out;
  }
  return { createFramePace: createFramePace, frameSteps: frameSteps, PACE_IDLE_MS: IDLE_MS };
});

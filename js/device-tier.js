(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function () {
  // 기기 등급 (2026-12-09, 형: 좋은 폰·나쁜 폰·좋은 PC·나쁜 PC에 맞춰서, docs/기기별-화질-설계.md).
  // Which drawing step a device starts at: a guess from the graphics chip's name and the memory, a short test drawing
  // (js/gfx-probe.js), the lower of the two, never over the memory's cap. 'top' 높음 · 'good' 좋음 (a phone's light 높음)
  // · 'mid' 보통 · 'low' 낮음. A computer has no 'good'.
  var TIERS = ['top', 'good', 'mid', 'low'];
  var NAMES = { top: '높음', good: '좋음', mid: '보통', low: '낮음' };
  // a test drawing's time (ms, at the 높음 size) → the step. The 40-layer test drawing takes about 0.63 of a busy skill frame
  // (dev/gfx-calib.cjs on a laptop RTX 3060, 2026-12-09): a busy frame within 8 / 11 / 16 ms (room to spare in a
  // 60-a-second frame) is a test within 5 / 7 / 10 ms. To be matched again with real phones' records (성능 기록).
  // A computer draws the battle at its own size (1280×800 and up), where a busy frame is bound more by its many draw calls
  // than by pixels: there the test took about 1 to 1.5 of a busy frame (2026-12-09 review: on the phone limits the owner's
  // RTX laptop opened at 보통 and 60 frames) — a busy frame within 8 / 16 ms is a test within 12 / 24 ms.
  var PROBE_MS = { top: 5, good: 7, mid: 10 }, PROBE_MS_PC = { top: 12, mid: 24 };
  // the chip names, first match wins (iPhones only say "Apple GPU": no guess there, the test drawing decides)
  var PHONE = [
    ['top', /adreno\D*[78]\d\d|mali-g(71|72)\d|immortalis|xclipse\s*9\d\d/],
    ['good', /adreno\D*6[4-9]\d|mali-g7[6-8](?!\d)|mali-g6[12]\d/],
    ['mid', /adreno\D*6[0-3]\d|mali-g(57|68)(?!\d)/],
    // only chips known to be old: a name not in this table is no guess at all (a new flagship's Mali or PowerVR guessed 낮음
    // would beat its good test, the lower of the two wins)
    ['low', /adreno\D*[2-5]\d\d|mali-(t\d|4\d\d|g(31|51|52|71|72)(?!\d))|powervr.*\b(ge|gm|gx|g6)\d/]
  ];
  var PC = [
    ['low', /swiftshader|basic render|llvmpipe|software|intel.*(uhd|hd) graphics/],
    ['top', /\brtx\b|gtx\s*(16[5-9]0|10[6-8]0)|radeon.*\brx\s*\d{3,4}|apple m\d/],
    ['mid', /iris|\barc\b|radeon|gtx/]
  ];
  function rank(t) { var i = TIERS.indexOf(t); return i < 0 ? -1 : i; }
  function gfxLower(a, b) { if (rank(a) < 0) return rank(b) < 0 ? null : b; if (rank(b) < 0) return a; return rank(a) >= rank(b) ? a : b; }
  function gfxGuess(gpu, phone) {
    var s = String(gpu || '').toLowerCase(); if (!s) return null;
    var list = phone ? PHONE : PC;
    for (var i = 0; i < list.length; i++) if (list[i][1].test(s)) return list[i][0];
    return null;
  }
  // memory (GB) as a cap, only where it is really short (the game itself takes about 1.4 GB): a phone of 2 GB or less, a
  // computer of 4 GB or less. (2026-12-09 review: a browser says 4 for a 6 GB phone and an 8 GB gaming laptop was held at
  // 보통 for good — the ladder brings those down if their picture memory runs short.) exact: the desktop app's own count
  function gfxRamCap(ram, phone, exact) {
    if (typeof ram !== 'number' || !(ram > 0)) return null;
    return ram <= (phone ? 2 : 4) ? 'low' : null;
  }
  function gfxProbeTier(ms, phone) {
    if (!phone) return ms <= PROBE_MS_PC.top ? 'top' : ms <= PROBE_MS_PC.mid ? 'mid' : 'low';
    return ms <= PROBE_MS.top ? 'top' : ms <= PROBE_MS.good ? 'good' : ms <= PROBE_MS.mid ? 'mid' : 'low';
  }
  // the guess and the test drawing disagree: the lower one (no stutter first; the game climbs back up while it plays)
  function gfxStartTier(o) {
    var t = o.guess && o.probe ? gfxLower(o.guess, o.probe) : o.guess || o.probe || (o.phone ? 'good' : 'mid');
    if (!o.phone && t === 'good') t = 'mid';
    var cap = gfxRamCap(o.ram, o.phone, o.exact);
    return cap ? gfxLower(t, cap) : t;
  }
  function gfxTierName(t) { return NAMES[t] || NAMES.mid; }
  // the graphics chip's name as WebGL tells it ('' when it will not say)
  function gfxGpuName(gl) {
    try {
      if (!gl) return '';
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var v = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      return typeof v === 'string' ? v : '';
    } catch (e) { return ''; }
  }
  return { GFX_TIERS: TIERS, GFX_PROBE_MS: PROBE_MS, GFX_PROBE_MS_PC: PROBE_MS_PC, gfxLower: gfxLower, gfxGuess: gfxGuess, gfxRamCap: gfxRamCap, gfxProbeTier: gfxProbeTier,
    gfxStartTier: gfxStartTier, gfxTierName: gfxTierName, gfxGpuName: gfxGpuName };
});

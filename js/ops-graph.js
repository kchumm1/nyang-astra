// 운영실 유저 보기 그래프 (2026-12-10, 운영실 Task 7): the person's level · stage · gold · diamonds over time as one SVG
// text (no chart library), the flags as dots along the top, and the values under the time bar. ops.html only (ops room).
//   graphSvg(series, marks, opts)  series [{ name, color, pts: [[ms, v]] }], marks [{ ms, lv: y|r|k }],
//                                  opts { w, h, log, cursor?, from?, to? } → '<svg …>…</svg>'. log: one shared scale of
//                                  powers of ten (gold reaches 조·경, the level stays in the hundreds), ticks in the game's
//                                  Korean units (CW.fmt).
//   graphAt(series, ms)            { name: value at ms (straight between two points) | null before the first point }
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  function fmt(n) { return (isNode ? require('./num.js') : root.CW).fmt(n); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function colorOf(c) { return typeof c === 'string' && /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20})$/.test(c) ? c : '#8a84a8'; }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function r1(v) { return Math.round(v * 10) / 10; }
  var MARK = { k: { fill: '#111', stroke: '#fff' }, r: { fill: '#e2585f', stroke: '#fff' }, y: { fill: '#f0b400', stroke: '#5a4300' } };
  function kstLabel(ms) {
    var d = new Date(ms + 9 * 3600000), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
  }

  function graphSvg(series, marks, opts) {
    var o = opts || {}, W = isNum(o.w) && o.w > 100 ? o.w : 800, H = isNum(o.h) && o.h > 80 ? o.h : 300, log = !!o.log;
    var P = { l: 64, r: 16, t: 34, b: 26 };
    series = (series || []).filter(function (s) { return s && Array.isArray(s.pts); });
    marks = (marks || []).filter(function (m) { return m && isNum(m.ms); });
    var head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" class="wgraph" role="img" aria-label="성장 그래프">';
    var all = [], vals = [];
    series.forEach(function (s) { s.pts.forEach(function (p) { if (isNum(p[0]) && isNum(p[1])) { all.push(p[0]); vals.push(p[1]); } }); });
    if (!all.length) return head + '<text x="' + W / 2 + '" y="' + H / 2 + '" text-anchor="middle" fill="currentColor" opacity=".7" font-size="15">기록이 없어요</text></svg>';
    marks.forEach(function (m) { all.push(m.ms); });
    var x0 = isNum(o.from) ? o.from : Math.min.apply(null, all), x1 = isNum(o.to) ? o.to : Math.max.apply(null, all);
    if (x1 <= x0) x1 = x0 + 3600000;
    // the vertical scale: log → whole powers of ten around the values; linear → 0 to a little over the largest
    var ly = function (v) { return log ? Math.log10(Math.max(v, 1)) : v; };
    var lo, hi, ticks = [];
    if (log) {
      lo = Math.floor(Math.min.apply(null, vals.map(ly))); hi = Math.ceil(Math.max.apply(null, vals.map(ly)));
      if (hi <= lo) hi = lo + 1;
      var step = 1; while ((hi - lo) / step > 8) step *= 2;
      for (var k = Math.ceil(lo / step) * step; k <= hi; k += step) ticks.push({ v: k, label: fmt(Math.pow(10, k)) });
    } else {
      // linear: a little room above and below the values (a level going 100 → 180 fills the box instead of hugging its top)
      var vmin = Math.min.apply(null, vals), vmax = Math.max.apply(null, vals), pad = (vmax - vmin) * 0.1 || Math.max(1, vmax * 0.1);
      lo = Math.max(0, Math.floor(vmin - pad)); hi = Math.ceil(vmax + pad); if (hi <= lo) hi = lo + 1;
      for (var i = 0; i <= 4; i++) ticks.push({ v: lo + (hi - lo) * i / 4, label: fmt(Math.round(lo + (hi - lo) * i / 4)) });
    }
    var X = function (ms) { return r1(P.l + (ms - x0) / (x1 - x0) * (W - P.l - P.r)); };
    var Y = function (v) { return r1(H - P.b - (ly(v) - lo) / (hi - lo) * (H - P.t - P.b)); };
    var out = [head];
    // grid and labels
    ticks.forEach(function (t) {
      var y = r1(H - P.b - (t.v - lo) / (hi - lo) * (H - P.t - P.b));
      out.push('<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" stroke-opacity=".12"/>');
      out.push('<text x="' + (P.l - 8) + '" y="' + (y + 4) + '" text-anchor="end" fill="currentColor" opacity=".7" font-size="12">' + esc(t.label) + '</text>');
    });
    for (var j = 0; j <= 4; j++) {
      var ms = x0 + (x1 - x0) * j / 4, xx = X(ms);
      out.push('<text x="' + xx + '" y="' + (H - 6) + '" text-anchor="' + (j === 0 ? 'start' : j === 4 ? 'end' : 'middle') + '" fill="currentColor" opacity=".7" font-size="12">' + esc(kstLabel(ms)) + '</text>');
    }
    // lines
    series.forEach(function (s) {
      var pts = s.pts.filter(function (p) { return isNum(p[0]) && isNum(p[1]); }).slice().sort(function (a, b) { return a[0] - b[0]; });
      if (!pts.length) return;
      var c = colorOf(s.color);
      out.push('<polyline fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round" points="' + pts.map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(' ') + '" data-name="' + esc(s.name) + '"/>');
      if (pts.length === 1) out.push('<circle cx="' + X(pts[0][0]) + '" cy="' + Y(pts[0][1]) + '" r="4" fill="' + c + '"/>');
    });
    // flags: a dot on the top band and a thin line down to the lines
    marks.forEach(function (m) {
      var lv = MARK[m.lv] ? m.lv : 'y', x = X(m.ms);
      out.push('<line x1="' + x + '" x2="' + x + '" y1="' + (P.t - 6) + '" y2="' + (H - P.b) + '" stroke="' + MARK[lv].fill + '" stroke-opacity=".35" stroke-dasharray="3 3"/>');
      out.push('<circle class="gmark ' + lv + '" cx="' + x + '" cy="' + (P.t - 8) + '" r="6" fill="' + MARK[lv].fill + '" stroke="' + MARK[lv].stroke + '" stroke-width="1.5"/>');
    });
    if (isNum(o.cursor) && o.cursor >= x0 && o.cursor <= x1) {
      var cx = X(o.cursor);
      out.push('<line class="gcursor" x1="' + cx + '" x2="' + cx + '" y1="' + (P.t - 14) + '" y2="' + (H - P.b) + '" stroke="currentColor" stroke-width="2"/>');
    }
    // legend
    var lx = P.l;
    series.forEach(function (s) {
      out.push('<rect x="' + lx + '" y="4" width="12" height="12" rx="3" fill="' + colorOf(s.color) + '"/><text x="' + (lx + 17) + '" y="15" fill="currentColor" font-size="13" font-weight="700">' + esc(s.name) + '</text>');
      lx += 30 + String(s.name).length * 14;
    });
    out.push('</svg>');
    return out.join('');
  }

  function graphAt(series, ms) {
    var out = {};
    (series || []).forEach(function (s) {
      var pts = (s.pts || []).filter(function (p) { return isNum(p[0]) && isNum(p[1]); }).slice().sort(function (a, b) { return a[0] - b[0]; });
      var v = null;
      if (pts.length && ms >= pts[0][0]) {
        v = pts[pts.length - 1][1];
        for (var i = 0; i < pts.length - 1; i++) {
          if (ms >= pts[i][0] && ms < pts[i + 1][0]) { v = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (ms - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); break; }
        }
      }
      out[s.name] = v;
    });
    return out;
  }
  return { graphSvg: graphSvg, graphAt: graphAt };
});

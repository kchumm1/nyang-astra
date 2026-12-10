// 운영실 진행 기록 (2026-12-10, 운영실 Task 5 — 설계 §1 폰 진행 기록). What the game did, kept in memory only and sent with
// the account check about once a minute (js/login-gate.js check → Edge Function account → public.watch_log_put). The shape
// is the one server/watch-core.cjs foldLog takes: { now: clientMs, ev: [[kind, clientMs, d], ...] }.
//   money(g, x, k)            a kill's gold, xp and count go into this minute
//   stage(s, bossWin, bossLose) the stage now (the minute keeps its highest) and a boss won / lost
//   add(kind, d)              one event: up{what,id,from,to,ok} tier{from,to} tower{floor,sec,g} dgn{kind,res,g} wb{dmg}
//                             off{sec,g,x} clk{off} gift{src,g} — the same training again before it was sent stays one line
//   gift(g, src)              gold from outside hunting / dungeons (mail, packs, events …): one line, nothing when g ≤ 0
//   gold()                    all the gold told so far (money + the g of dgn · tower · off · gift), to find gold nobody told
//   take()                    { now, ev } (the minute so far closed into an 'm' event) and empties it, or null
//   back(batch)               a batch that was not sent goes back in front (still at most 200, the oldest dropped)
//   vis(on)                   the page shown / hidden: an 'm' event's ms is the time the page was seen in that minute
// Light on a phone: no timers, nothing per frame, nothing stored; a kill only adds three numbers; a minute closes when the
// next minute's kill comes or on take().
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var MIN = 60000, MAX_EV = 200, STR_MAX = 40, UP_LOOK = 30;
  // the keys each kind keeps (server/watch-core.cjs SHAPE): N numbers, S short words, B yes/no.
  // dgn · tower carry the gold they paid (g); gift is gold from anything else (mail, packs, events …: src says which)
  var SHAPE = {
    up: { S: ['what', 'id'], N: ['from', 'to'], B: ['ok'] }, tier: { N: ['from', 'to'] }, tower: { N: ['floor', 'sec', 'g'] },
    dgn: { S: ['kind', 'res'], N: ['g'] }, wb: { N: ['dmg'] }, off: { N: ['sec', 'g', 'x'] }, clk: { N: ['off'] }, gift: { S: ['src'], N: ['g'] }
  };
  // a whole number from 0 up, as big as it is (gold reaches 경 and beyond); clk.off may be below 0
  function whole(v, signed) {
    v = +v;
    if (!isFinite(v)) return 0;
    v = Math.round(v);
    return v < 0 && !signed ? 0 : v;
  }
  function clean(kind, d) {
    var sh = SHAPE[kind], o = {}, i, k;
    d = d || {};
    for (i = 0; sh.S && i < sh.S.length; i++) { k = sh.S[i]; o[k] = String(d[k] === undefined || d[k] === null ? '' : d[k]).slice(0, STR_MAX); }
    for (i = 0; sh.N && i < sh.N.length; i++) { k = sh.N[i]; o[k] = whole(d[k], kind === 'clk'); }
    for (i = 0; sh.B && i < sh.B.length; i++) { k = sh.B[i]; o[k] = !!d[k]; }
    return o;
  }

  function createPlayLog(o) {
    o = o || {};
    var now = o.now || function () { return Date.now(); };
    var ev = [], cur = null, lastS = 0;
    var seenFrom = !o.visible || o.visible() ? now() : -1;   // since when the page is seen (-1: hidden)

    function push(e) { ev.push(e); if (ev.length > MAX_EV) ev.splice(0, ev.length - MAX_EV); }
    // the seen time up to t goes into the open minute
    function credit(t) {
      if (!cur || seenFrom < 0) return;
      var from = Math.max(seenFrom, cur.t);
      if (t > from) cur.ms += t - from;
      if (t > seenFrom) seenFrom = t;
    }
    function close(t) {
      credit(Math.min(t, cur.end));
      push(['m', cur.t, { g: whole(cur.g), x: whole(cur.x), k: whole(cur.k), s: whole(cur.s), bw: cur.bw, bl: cur.bl, ms: Math.min(MIN, whole(cur.ms)) }]);
      cur = null;
    }
    function minute(t) {
      if (cur && t >= cur.end) close(t);
      if (!cur) { var m0 = Math.floor(t / MIN) * MIN; cur = { t: m0, end: m0 + MIN, g: 0, x: 0, k: 0, s: lastS, bw: 0, bl: 0, ms: 0 }; }
      return cur;
    }
    var told = 0;   // all the gold told so far (hunting, dungeons, tower, offline, gifts): js/main.js finds untold gold with it
    function money(g, x, k) {
      var c = minute(now());
      if (g > 0) { c.g += g; told += g; }
      if (x > 0) c.x += x;
      c.k += k > 0 ? k : 0;
    }
    function stage(s, bossWin, bossLose) {
      var c = minute(now());
      if (s > 0) { lastS = s; if (s > c.s) c.s = s; }
      if (bossWin) c.bw++;
      if (bossLose) c.bl++;
    }
    function add(kind, d) {
      if (!Object.prototype.hasOwnProperty.call(SHAPE, kind)) return false;
      var e = clean(kind, d);
      if (kind === 'up' && e.ok) {   // holding the training button: one line per thing until it is sent
        for (var i = ev.length - 1; i >= 0 && i >= ev.length - UP_LOOK; i--) {
          var p = ev[i];
          if (p[0] === 'up' && p[2].ok && p[2].what === e.what && p[2].id === e.id) { p[2].to = e.to; return true; }
        }
      }
      if (e.g > 0) told += e.g;
      push([kind, whole(now()), e]);
      return true;
    }
    function gift(g, src) { return g > 0 ? add('gift', { g: g, src: src }) : false; }
    function take() {
      var t = now();
      if (cur) close(t);   // a finished minute or the one going on (the rest of it opens again with the next kill)
      if (!ev.length) return null;
      var out = { now: t, ev: ev };
      ev = [];
      return out;
    }
    function back(batch) {
      if (!batch || !Array.isArray(batch.ev) || !batch.ev.length) return;
      ev = batch.ev.concat(ev);
      if (ev.length > MAX_EV) ev = ev.slice(ev.length - MAX_EV);
    }
    function vis(on) {
      var t = now();
      if (on) { if (seenFrom < 0) seenFrom = t; return; }
      if (cur && t >= cur.end) close(t);
      credit(t);
      seenFrom = -1;
    }
    return { money: money, stage: stage, add: add, gift: gift, gold: function () { return told; }, take: take, back: back, vis: vis };
  }

  var out = { createPlayLog: createPlayLog };
  // the game page: one log for the whole page, told when the page is shown or hidden
  var isNode = typeof module !== 'undefined' && module.exports;
  if (!isNode && root.document) {
    var doc = root.document;
    out.playLog = createPlayLog({ visible: function () { return !doc.hidden; } });
    if (doc.addEventListener) doc.addEventListener('visibilitychange', function () { out.playLog.vis(!doc.hidden); });
  }
  return out;
});

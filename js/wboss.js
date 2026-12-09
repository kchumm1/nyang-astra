// 월드 보스 폰 쪽 (2026-12-03, 계획 Task 6, docs/superpowers/specs/2026-12-02-world-boss-design.md): the phone talks to the Edge
// Function wboss. 도전 시작은 서버에서 판 번호를 받고, 4초 안에 답이 없으면(인터넷 없음·바쁨) 폰이 센 도전(run null)으로 시작해
// 싸움이 기다리지 않게 한다. 싸움이 끝나면 hit 한 줄(cw-wb-q:<아이디>, 최대 50)에 넣고 1초 뒤 20개씩 보낸다: 인터넷이 없으면 줄이
// 그대로 있고 30초·1분·… 10분 뒤 다시. 줄은 로그인 아이디마다 따로(남긴 것 5), 판마다 자기 req(시작의 req를 다시 쓰면 서버가 dup).
//   createWbossSync({ enabled, store, fetch, now, later, sync (player-sync: authed()), who, demo })
//     → { state(), start(), add({ run, sreq, dmg, ms }), flush({ keepalive }), board(week), claim(day), localUsed(), lost(), size(), lateRun(sreq) }
// 4초 뒤에 온 시작 답(ok)의 판 번호는 그 판의 기록에 넣고, 기록은 늘 시작의 req(sreq)를 가지고 감 — 답이 끝내 안 와도 서버가 그 판을 찾음
// (검토 R15, 서버 runByStartReq). 멈춤·기다림은 로그인 아이디마다, 모르는 답 코드는 기다렸다가 5번째에 버림, 피해 1e300 넘으면 안 넣음.
// enabled: CW.playerSyncAllowed(location) — 형꺼·친구꺼 둘 다 (js/main.js). demo: 로컬 ?wbdemo=1 → 서버 없이 만든 답.
// 보스 목록·날 계산은 server/wboss-core.cjs와 같아야 함(시험 bossListSame). 저장(state)에는 아무 칸도 만들지 않고 localStorage만 씀.
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var URL = 'https://ifqlrmenlyzmxojwspya.supabase.co/functions/v1/wboss';
  var ANON = 'sb_publishable_SOyPUpNNkACwLWJbUX-H_A_p-Y-Iwbe';
  var QKEY = 'cw-wb-q', DKEY = 'cw-wb-day', MAX = 50, BATCH = 20, TICKETS = 3, WAIT0 = 30000, WAIT_MAX = 600000, TIMEOUT = 20000, START_WAIT = 4000;
  var STOP = { noid: 1, ops: 1, suspended: 1 };
  var PASS = { ticket: 1, nosave: 1, locked: 1, noid: 1, ops: 1, suspended: 1, maint: 1, bad: 1 };
  var DAY = 86400000, KST = 9 * 3600000;
  var isNode = typeof module !== 'undefined' && module.exports;
  function dep(file) { return isNode ? require('./' + file + '.js') : root.CW; }

  // the seven bosses, Monday → Sunday (same as BOSSES in server/wboss-core.cjs)
  var WB_BOSSES = [
    { id: 'tg01', name: '월드 보스 별을 삼킨 탑의 용' },
    { id: 'tg02', name: '월드 보스 그림자 마왕 고양이' },
    { id: 'tg03', name: '월드 보스 달빛 날개 대천사 기사' },
    { id: 'tg04', name: '월드 보스 수정 몸 고대 거인' },
    { id: 'tg05', name: '월드 보스 천 개의 눈 문지기' },
    { id: 'b140', name: '월드 보스 황금 용' },
    { id: 'b136', name: '월드 보스 황금 수호 거인' }
  ];
  function wbDayOf(ms) { return new Date(ms + KST).toISOString().slice(0, 10); }
  function wbBossOf(day) { return WB_BOSSES[(new Date(Date.parse(day + 'T00:00:00Z')).getUTCDay() + 6) % 7]; }

  // a costume's picture for a mate: 형꺼 only looks (look: true) and a costume with no frames show the plain wizard
  function wbMateArt(cos, friend, frames) {
    var D = dep('data').DATA || {}, list = (D.costumes || []).concat(D.looks || []), c = null;   // looks: 멸망 외형 (형꺼 only)
    for (var i = 0; i < list.length; i++) if (list[i].id === cos) { c = list[i]; break; }
    if (!c || (c.look && friend)) return 'hero';
    // 형꺼에서 별빛 견습복(기본)인 동료는 형꺼 기본 냥이(정찰대 냥법사 cos31)로 (2026-12-09)
    if (c.id === 'basic' && !friend && !isNode && root.CW && root.CW.baseWandOn && root.CW.baseWandOn()) c = { art: 'cos31' };
    var fr = frames || (isNode ? (function () { try { return require('./hero-frames.js').HERO_FRAMES; } catch (e) { return null; } })() : root.CW && root.CW.HERO_FRAMES);
    // a mate is drawn from the side view ('2', js/wboss-mates.js: its spell frames, else its first walk frame) — a look without
    // that view → the plain wizard (cos29 has only the side walk so far: it still shows its outfit, 최종 검토 minor 1)
    var v = c.art && fr && fr[c.art] && fr[c.art]['2'];
    return v && (v.cast || v.walk) ? c.art : 'hero';
  }
  // 처치 보상: a dungeon run of gold and 룬석, half a run of 마력석
  function wbReward(state) {
    var r = dep('tower').tower ? dep('tower').tower.runs(state) : dep('tower').runs(state);
    return { gold: r.gold, runeStone: r.runeStone, mana: Math.round(r.mana * 0.5) };
  }
  // 상태 답이 지금도 오늘 것인지·0시까지 남은 시간 (최종 검토 minor 7): 폰 시계만 믿지 않음. 답을 받은 때(recv, 폰 시각) 서버는 그
  // 답의 날 안에 있었음 —
  //   · 답에 서버 시각(now)이 있으면 그것으로 폰 시계의 어긋남을 빼고 잼 (정확)
  //   · 없고, 받을 때 폰 시계가 그 날 안이었으면: 폰 시계 그대로 (그 날 0시에 끝남, 남은 시간은 하루까지만)
  //   · 없고, 받을 때 폰 시계가 이미 그 날을 지났으면(폰 시계가 빠름): 어긋남을 모르므로 받은 뒤 WB_FRESH 동안은 오늘 답, 남은 시간은 모름(null)
  // recv가 없으면 예전처럼 폰 시계로. → { today, left (ms | null) }
  var WB_FRESH = 120000;
  function wbClock(st, recv, now) {
    if (!st || typeof st.ends !== 'number' || !isFinite(st.ends)) return { today: false, left: null };
    var has = typeof recv === 'number' && isFinite(recv) && recv > 0;   // 0 · none: no answer time yet (수정 C6) → the phone clock
    if (has && typeof st.now === 'number' && isFinite(st.now)) { var sn = now - (recv - st.now); return { today: sn < st.ends, left: Math.min(DAY, st.ends - sn) }; }
    if (has && recv >= st.ends) return { today: now >= recv - 1000 && now - recv < WB_FRESH, left: null };
    return { today: now < st.ends, left: Math.min(DAY, st.ends - now) };
  }
  function wbLocalUsed(store, id, day) {
    try { var d = JSON.parse(store.getItem(DKEY + ':' + id) || 'null'); return d && d.day === day && typeof d.used === 'number' && isFinite(d.used) ? d.used : 0; } catch (e) { return 0; }
  }

  function newReq() {
    var hex = '', i;
    try {
      var c = root.crypto || (isNode ? require('crypto').webcrypto : null), a = new Uint8Array(16);
      if (c && c.getRandomValues) { c.getRandomValues(a); for (i = 0; i < 16; i++) hex += (a[i] < 16 ? '0' : '') + a[i].toString(16); return hex; }
    } catch (e) { hex = ''; }
    for (i = 0; i < 2; i++) hex += Math.random().toString(16).slice(2, 18).padEnd(16, '0');
    return hex;
  }

  function demoState(now, used) {
    var day = wbDayOf(now), b = wbBossOf(day), end = Date.parse(day + 'T00:00:00+09:00') + DAY;
    // 원정대 by one of the six real names (server/wboss-core.cjs virtMates); the news are people's own records only
    return { code: 'ok', day: day, boss: { id: b.id, name: b.name }, hp: 4000000, left: 2600000, killed: false, people: 12, ends: end,
      mates: [{ nick: '달빛냥', cos: 'doomBell', dmg: 410000, virt: false }, { nick: '별똥이', cos: 'basic', dmg: 305000, virt: false }, { nick: '원정대 바람이', cos: 'forest', virt: true }],
      news: [{ nick: '달빛냥', dmg: 410000, at: now - 60000 }, { nick: '별똥이', dmg: 305000, at: now - 180000 }, { nick: '달빛냥', dmg: 120000, at: now - 300000 }],
      me: { used: used, max: TICKETS, dmg: 0 }, claims: [{ day: wbDayOf(now - DAY), boss: wbBossOf(wbDayOf(now - DAY)).id }],
      yesterday: { boss: wbBossOf(wbDayOf(now - DAY)).id, killed: true } };
  }
  function demoBoard() {
    var rows = [], i;
    for (i = 1; i <= 30; i++) rows.push({ rank: i, nick: '냥법사' + i, dmg: Math.round(9000000 / i), me: false });
    return { code: 'ok', week: 'this', ends: Date.now() + 3 * DAY, rows: rows, me: { rank: 33, nick: '나', dmg: 250000, me: true },
      rewards: { table: [{ to: 1, gems: 3000 }, { to: 3, gems: 2000 }, { to: 10, gems: 1000 }], hit: 200 }, last: null, total: 35 };
  }

  var REQ = /^[0-9A-Za-z_-]{16,40}$/, DMG_MAX = 1e300, TRIES = 5;
  function createWbossSync(o) {
    o = o || {};
    var store = o.store || null, now = o.now || function () { return Date.now(); };
    var later = o.later || function (fn, ms) { return setTimeout(fn, ms); };
    var busy = null, timer = null, lostN = 0, demoUsed = 0;
    // 멈춤·기다림은 로그인 아이디마다 (미뤄 둔 것 Task 6): 한 아이디가 거절당하거나 기다려도 같은 화면의 다른 아이디는 그대로 보냄
    var per = {};
    function P(id) { return per[id] || (per[id] = { stopped: false, waitUntil: 0, backoff: 0 }); }
    // 늦게 온 시작 답 (검토 R15): 4초가 지나 폰이 센 도전으로 싸우기 시작한 뒤에 온 ok의 판 번호, 시작 req마다
    var late = {};
    function on() { return !!o.enabled && !!o.fetch && !P(who()).stopped; }
    function who() { try { var w = o.who && o.who(); return typeof w === 'string' ? w : ''; } catch (e) { return ''; } }
    function qkey(id) { return QKEY + ':' + id; }
    function read(key) { try { var a = JSON.parse((store && store.getItem(key || qkey(who()))) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function write(a, key) { try { if (!store) return; key = key || qkey(who()); if (a.length) store.setItem(key, JSON.stringify(a)); else store.removeItem(key); } catch (e) { /* full or blocked */ } }
    function size() { return who() ? read().length : 0; }
    function localUsed() { return store && who() ? wbLocalUsed(store, who(), wbDayOf(now())) : (o.demo ? demoUsed : 0); }
    function setUsed(n) {
      if (typeof n !== 'number' || !isFinite(n)) return;
      try { if (store && who()) store.setItem(DKEY + ':' + who(), JSON.stringify({ day: wbDayOf(now()), used: Math.max(0, n) })); } catch (e) { /* full */ }
      demoUsed = n;
    }
    function post(body, keepalive) {
      return Promise.resolve(o.sync && o.sync.authed ? o.sync.authed() : null).then(function (auth) {
        if (!auth || !auth.access) return { code: 'noauth' };
        var opts = { method: 'POST', headers: { 'content-type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + auth.access }, body: JSON.stringify(body) }, id = null;
        if (keepalive) opts.keepalive = true;
        if (typeof AbortController !== 'undefined') { var ac = new AbortController(); opts.signal = ac.signal; id = setTimeout(function () { ac.abort(); }, TIMEOUT); }
        return Promise.resolve().then(function () { return o.fetch(URL, opts); }).then(function (res) {
          if (id) clearTimeout(id);
          return res.json().then(function (j) { j = j && typeof j === 'object' ? j : {}; if (!j.code) j.code = res.ok ? 'ok' : 'net'; return j; }, function () { return { code: 'net' }; });
        }, function () { if (id) clearTimeout(id); return { code: 'net' }; });
      }, function () { return { code: 'noauth' }; });
    }
    // sreq: the start's own req — the server may have started that run even when its answer never came (net, 4 s, busy)
    function offlineStart(sreq) {
      var used = localUsed();
      if (used >= TICKETS) return { code: 'ticket' };
      setUsed(used + 1);
      return { code: 'offline', run: null, used: used + 1, sreq: sreq };
    }
    // a late ok's run goes into this login's waiting records of that start (they were queued with run null)
    function fillLate(id, sreq, run) {
      try {
        var key = qkey(id), q = read(key), hit = false;
        q.forEach(function (r) { if (r.sreq === sreq && r.run === null) { r.run = run; hit = true; } });
        if (hit) write(q, key);
      } catch (e) { /* full or blocked: the server still matches it by sreq */ }
    }
    // 도전 시작: the server's answer, or (4초 넘음 · 인터넷 없음 · 바쁨) a run the phone counts itself. 4초 뒤에 온 ok는 버리지 않음
    // (검토 R15): 그 판 번호를 기억해 이 판의 기록(run null)에 넣음 — 기록은 늘 sreq도 가지고 가서 답이 끝내 안 와도 서버가 찾음
    function start() {
      if (o.demo) { var u = localUsed(); if (u >= TICKETS) return Promise.resolve({ code: 'ticket' }); setUsed(u + 1); return Promise.resolve({ code: 'ok', run: 1000 + u, used: u + 1, max: TICKETS }); }
      if (!on()) return Promise.resolve({ code: 'off' });
      var sreq = newReq(), id = who();
      return new Promise(function (resolve) {
        var done = false, tid = later(function () { if (done) return; done = true; resolve(offlineStart(sreq)); }, START_WAIT);
        post({ act: 'start', req: sreq }).then(function (j) {
          if (j.code === 'ok' || j.code === 'ticket') setUsed(j.code === 'ticket' && typeof j.used !== 'number' ? TICKETS : j.used);
          if (done) {       // the phone already went on; the server's count is kept above (the same start: not counted twice)
            if (j.code === 'ok' && Number.isSafeInteger(j.run) && j.run > 0) { late[sreq] = j.run; fillLate(id, sreq, j.run); }
            return;
          }
          done = true;
          if (typeof tid === 'number' || (tid && typeof tid.unref === 'function')) { try { clearTimeout(tid); } catch (e) { /* none */ } }
          resolve(PASS[j.code] || j.code === 'ok' ? j : offlineStart(sreq));
        });
      });
    }
    function add(rec) {
      try {
        if (!on() || o.demo || !who() || !rec) return;
        var dmg = rec.dmg, ms = rec.ms, run = rec.run === undefined ? null : rec.run, sreq = typeof rec.sreq === 'string' && REQ.test(rec.sreq) ? rec.sreq : null;
        if (typeof dmg !== 'number' || !isFinite(dmg) || dmg < 0 || dmg > DMG_MAX || typeof ms !== 'number' || !isFinite(ms)) return;
        if (run !== null && !(Number.isSafeInteger(run) && run > 0)) return;
        if (run === null && sreq && late[sreq]) run = late[sreq];
        var q = read(), r = { req: newReq(), run: run, dmg: dmg, ms: ms };
        if (sreq) r.sreq = sreq;
        q.push(r);
        if (q.length > MAX) q = q.slice(q.length - MAX);
        write(q);
        if (!timer) timer = later(function () { timer = null; flush(); }, 1000);
      } catch (e) { /* the fight goes on */ }
    }
    function step(keepalive) {
      var id = who(), key = qkey(id), part = read(key).slice(0, BATCH), S = P(id);
      if (!part.length) return Promise.resolve({ code: 'empty' });
      var recs = part.map(function (r) { var x = { req: r.req, run: r.run, dmg: r.dmg, ms: r.ms }; if (r.sreq) x.sreq = r.sreq; return x; });
      return post({ act: 'hit', recs: recs, sent: now() }, keepalive).then(function (j) {
        var code = j.code, gone = null, results, odd = {}, oddN = 0;
        if (code === 'bad') gone = {};
        else if (code === 'ok') {
          gone = {}; results = Array.isArray(j.results) ? j.results : [];
          var seen = {};
          results.forEach(function (r) {
            if (!r || typeof r.req !== 'string') return;
            seen[r.req] = 1;
            if (r.code === 'ok' || r.code === 'dup' || r.code === 'old' || r.code === 'ticket') { gone[r.req] = 1; if (r.code === 'ticket') lostN++; }
          });
          // a record answered with a code the phone does not know (or not answered at all): counted, dropped after TRIES
          part.forEach(function (p) { if (!gone[p.req]) { odd[p.req] = 1; oddN++; } });
        }
        if (gone) {
          var all = code === 'bad';
          var cur = read(key), before = cur.length;
          var rest = cur.filter(function (r) {
            if (all ? part.some(function (p) { return p.req === r.req; }) : gone[r.req]) return false;
            if (odd[r.req]) { r.tries = (r.tries || 0) + 1; return r.tries < TRIES; }
            return true;
          });
          write(rest, key);
          if (oddN) {   // wait before sending the odd ones again (not every minute forever)
            S.backoff = S.backoff ? Math.min(WAIT_MAX, S.backoff * 2) : WAIT0; S.waitUntil = now() + S.backoff;
            return { code: code, wait: S.backoff };
          }
          S.backoff = 0; S.waitUntil = 0;
          var took = before - rest.length;   // nothing taken at all (an odd answer) → stop here, try next time
          return rest.length && took > 0 ? step(keepalive) : { code: code };
        }
        if (STOP[code]) { S.stopped = true; write([], key); return { code: code }; }
        S.backoff = S.backoff ? Math.min(WAIT_MAX, S.backoff * 2) : WAIT0;
        S.waitUntil = now() + S.backoff;
        return { code: code || 'net', wait: S.backoff };
      });
    }
    function flush(how) {
      if (busy) return busy;
      if (o.demo || !on() || !who()) return Promise.resolve({ skip: 'off' });
      if (now() < P(who()).waitUntil) return Promise.resolve({ skip: 'wait' });
      busy = step(!!(how && how.keepalive)).then(function (r) { busy = null; return r; }, function () { busy = null; return { code: 'net' }; });
      return busy;
    }
    function ask(body) {
      if (!o.enabled || !o.fetch) return Promise.resolve({ code: 'off' });
      return post(body);
    }
    function state() {
      if (o.demo) return Promise.resolve(demoState(now(), localUsed()));
      return ask({ act: 'state' }).then(function (j) {
        if (j && j.code === 'ok' && j.me && typeof j.me.used === 'number') setUsed(j.me.used);
        return j;
      });
    }
    function board(week) { return o.demo ? Promise.resolve(demoBoard()) : ask({ act: 'board', week: week === 'last' ? 'last' : 'this' }); }
    function claim(day) { return o.demo ? Promise.resolve({ code: 'ok' }) : ask({ act: 'claim', day: day }); }
    // the run a late start answer gave (검토 R15) — the fight asks at its end, so its book and HP line treat it as a started run (수정 C4)
    function lateRun(sreq) { return typeof sreq === 'string' && late[sreq] ? late[sreq] : null; }
    return { state: state, start: start, add: add, flush: flush, board: board, claim: claim, localUsed: localUsed, lost: function () { return lostN; }, size: size, lateRun: lateRun };
  }
  return { createWbossSync: createWbossSync, WBOSS_URL: URL, WB_BOSSES: WB_BOSSES, wbBossOf: wbBossOf, wbDayOf: wbDayOf, wbMateArt: wbMateArt, wbReward: wbReward, wbLocalUsed: wbLocalUsed, wbClock: wbClock };
});

// 운영실 감시·유저 보기 (2026-12-10, 운영실 Task 7): the answers of the Edge Function ops-watch (server/watch-server.cjs
// admin: inbox · online · find · user · saves · decide · rules · usage) as HTML text for ops.html, shown only inside the ops
// room (window.opsRoom). Pure functions, no DOM: ops.html puts the text in and wires the buttons by their data attributes.
// Nicknames, login ids and flag texts come from players: everything is escaped. Numbers in the game's notation (CW.fmt).
//   watchInboxHtml(inbox, rules?)  「형이 없는 동안 생긴 일」: 검정 → 빨강 → 노랑 (newest first), one plain sentence a flag,
//                                  practice flags say 「연습: 실제로는 안 막음」. Buttons data-watch-user.
//   watchOnlineHtml(list) · watchFindHtml(list) · watchRulesHtml(rules, counts?) (data-rule-code/-mode) · watchUsageHtml(u)
//   userHeadHtml(d) · userTimelineHtml(d, fromMs, toMs) (tick boxes data-ref-t/-id) · userCardAt(d, ms) · userCompareHtml(d)
//   decideFormHtml(d) (data-wd, #wdReason) · decideCheck · decideSay · watchWhy · viewerSay · userSavesHtml (data-open-save)
//   owedHtml(owed, now) · owedLate · owedLetter — 풀기 뒤 막혔던 보상 (ruling R17: a world-boss day is the player's to take
//   while its window lasts; only a day past it, not taken, goes by 형's letter)
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  function fmt(n) { return (isNode ? require('./num.js') : root.CW).fmt(n); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function msOf(v) { return isNum(v) ? v : typeof v === 'string' && v ? Date.parse(v) : NaN; }
  var KST = 9 * 3600000, DAY = 86400000, MIN = 60000;
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  // 12월 10일 오후 3:05
  function when(ms) {
    ms = msOf(ms); if (!isFinite(ms)) return '';
    var d = new Date(ms + KST), h = d.getUTCHours();
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 ' + (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + p2(d.getUTCMinutes());
  }
  // 12/10 15:05
  function short(ms) { var d = new Date(msOf(ms) + KST); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); }
  function dayWord(day) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day || ''); return m ? (+m[2]) + '월 ' + (+m[3]) + '일' : esc(day); }
  function nameOf(x) { return (x && (x.nick || x.login_id)) || '이름 없음'; }
  function times(n) { return n < 10 ? String(Math.round(n * 10) / 10) : fmt(Math.round(n)); }

  var LV = { k: 3, r: 2, y: 1 };
  var LVW = { k: '⚫ 검정', r: '🔴 빨강', y: '🟡 노랑' };
  // one plain sentence a check (형 is not a programmer)
  var EXPLAIN = {
    fast: '같은 가입 기간에 보통 오를 수 있는 전투력보다 훨씬 빨리 세졌다는 뜻이에요.',
    income: '그 사람 장비로 사냥으로 벌 수 있는 최대치보다 1시간에 훨씬 많이 벌었다는 뜻이에요.',
    clock: '폰 시계를 돌려서 오프라인 보상을 더 받았을 수 있다는 뜻이에요.',
    tower: '지금 장비로는 오르기 어려운 무한의 탑 층에 올랐다는 뜻이에요.',
    mismatch: '게임 기록에 남은 수입보다 저장된 골드가 더 많이 늘었다는 뜻이에요.',
    rollback: '저장이 예전 상태로 돌아갔다는 뜻이에요(다른 기기 저장으로 덮었을 수도 있어요).',
    devices: '짧은 시간에 두 기기를 번갈아 썼다는 뜻이에요(계정을 같이 쓰는 걸 수도 있어요).',
    impossible: '게임 규칙으로는 만들 수 없는 값이 저장에 들어 있다는 뜻이에요.',
    repeat: '임시 보류 중인데 또 빨간 의심이 생겼다는 뜻이에요.'
  };
  var RULE = {
    income: { name: '수입이 너무 많음', lv: 'r' }, clock: { name: '폰 시계 바꾸기', lv: 'r' }, tower: { name: '어려운 탑 층', lv: 'r' },
    impossible: { name: '나올 수 없는 값', lv: 'k' }, repeat: { name: '보류 중에 또', lv: 'k' },
    fast: { name: '너무 빠른 성장', lv: 'y' }, mismatch: { name: '기록과 골드가 안 맞음', lv: 'y' }, rollback: { name: '저장이 되돌아감', lv: 'y' }, devices: { name: '두 기기 번갈아', lv: 'y' }
  };
  var RULE_ORDER = ['impossible', 'repeat', 'income', 'clock', 'tower', 'fast', 'mismatch', 'rollback', 'devices'];

  function itemsOf(x, key) { return Array.isArray(x) ? x : x && Array.isArray(x[key]) ? x[key] : []; }

  function stateOf(it, rules) {
    if (it.would) return '<span class="wprac">연습: 실제로는 안 막음</span> <span class="wsoft">(규칙을 켜 두었으면 ' + (it.would === 'would-suspend' ? '정지' : '임시 보류') + '했을 거예요)</span>';
    if (it.lv === 'y') return '알림만 했어요 (게임·보상은 그대로예요)';
    if (it.act === 'suspend-failed' || (it.lv === 'k' && !it.login_id)) return '아이디 없는 계정이라 정지 대신 보류로 막았어요';
    if (rules && rules[it.code] === 'off') return '규칙이 꺼져 있어서 기록만 했어요';
    return it.lv === 'k' ? '자동으로 정지했어요' : '임시 보류했어요 (랭킹·보상만 막고 게임은 계속돼요)';
  }
  function watchInboxHtml(inbox, rules) {
    var items = itemsOf(inbox, 'items').slice().sort(function (a, b) { return (LV[b.lv] || 0) - (LV[a.lv] || 0) || msOf(b.at) - msOf(a.at); });
    if (!items.length) return '<p class="hint">마지막으로 본 뒤 새로 생긴 일이 없어요. 🎉</p>';
    return items.map(function (it) {
      var lv = LV[it.lv] ? it.lv : 'y';
      return '<div class="wrow ' + lv + '"><div class="whead"><span class="wlv ' + lv + '">' + LVW[lv] + '</span><b class="wname">' + esc(nameOf(it)) + '</b>' +
        (it.login_id ? '<span class="wid">' + esc(it.login_id) + '</span>' : '<span class="wid">아이디 없음</span>') + '<span class="wwhen">' + esc(when(it.at)) + '</span></div>' +
        '<div class="wtext">' + esc(it.text) + '</div>' + (EXPLAIN[it.code] ? '<div class="wwhy">' + EXPLAIN[it.code] + '</div>' : '') +
        '<div class="wstate">' + stateOf(it, rules) + '</div>' +
        '<button type="button" class="btn ghost wopen" data-watch-user="' + esc(it.uid) + '">자세히 보기 →</button></div>';
    }).join('');
  }

  function personRow(u, extra) {
    return '<button type="button" class="wperson" data-watch-user="' + esc(u.uid) + '"><b>' + esc(nameOf(u)) + '</b><span class="wid">' + esc(u.login_id || '아이디 없음') + '</span>' + (extra || '') + '</button>';
  }
  function watchOnlineHtml(list) {
    var us = itemsOf(list, 'users');
    if (!us.length) return '<p class="hint">지금 접속 중인 사람이 없어요.</p>';
    return '<p class="wcount">지금 <b>' + us.length + '명</b> 접속 중이에요 (2분 안에 신호가 온 사람).</p><div class="wpeople">' +
      us.map(function (u) { return personRow(u, '<span class="wwhen">' + esc(short(u.at)) + '</span>'); }).join('') + '</div>';
  }
  function watchFindHtml(list) {
    var us = itemsOf(list, 'users');
    if (!us.length) return '<p class="hint">찾는 사람이 없어요. 닉네임·아이디·우편번호 일부만 적어도 돼요.</p>';
    return '<div class="wpeople">' + us.map(function (u) {
      return personRow(u, (u.pid ? '<span class="wid">✉ ' + esc(u.pid) + '</span>' : '') + '<span class="wtag">' + (u.build === 'friend' ? '친구꺼' : '형꺼') + '</span>' +
        (u.kind === 'ops' ? '<span class="wtag">운영자</span>' : '') + (u.suspended_at ? '<span class="wtag bad">정지</span>' : ''));
    }).join('') + '</div>';
  }

  // rules: the 'rules' answer { rules, practice } (or the modes alone, practice as the second argument).
  // practice: { code: { since, count, people: [{ uid, nick, login_id, n, at }] } } — caught since the rule got its mode
  function watchRulesHtml(rules, practice) {
    var ans = rules && typeof rules === 'object' && rules.rules && typeof rules.rules === 'object' ? rules : null;
    var r = ans ? ans.rules : rules && typeof rules === 'object' ? rules : {};
    var pr = (ans && ans.practice) || practice || {};
    var codes = Object.keys(r).filter(function (c) { return c !== 'code' && c !== 'practice'; });
    codes.sort(function (a, b) { var x = RULE_ORDER.indexOf(a), y = RULE_ORDER.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    if (!codes.length) return '<p class="hint">규칙을 아직 못 받았어요.</p>';
    var btn = function (c, m, word) { return '<button type="button" data-rule-code="' + esc(c) + '" data-rule-mode="' + m + '"' + (r[c] === m ? ' class="on"' : '') + '>' + word + '</button>'; };
    return '<p class="hint">연습 = 「막았을 것」만 적어 둬요 · 켜짐 = 진짜로 막아요 · 꺼짐 = 기록만 하고 막지 않아요. 억울하게 걸린 사람이 없는지 보고 켜 주세요.</p>' +
      codes.map(function (c) {
        var info = RULE[c] || { name: c, lv: 'y' }, p = pr[c] || {}, n = isNum(p.count) ? p.count : 0, people = Array.isArray(p.people) ? p.people : [];
        var note = info.lv === 'y' ? '노랑은 알림만이라 켜도 막지 않아요' : r[c] === 'practice' ? '연습 시작 후 걸렸을 사람 ' + n + '명' : r[c] === 'on' ? '켜져 있어요 — 걸리면 바로 ' + (info.lv === 'k' ? '정지' : '임시 보류') + '해요' : '꺼져 있어요';
        var list = r[c] === 'practice' && people.length ? '<details class="wpdet"><summary>누구였는지 보기' + (isNum(p.since) ? ' <span class="hint">(' + esc(when(p.since)) + '부터)</span>' : '') + '</summary><div class="wpeople">' +
          people.map(function (u) { return personRow(u, '<span class="wtag">' + (isNum(u.n) ? u.n : 1) + '번</span><span class="wwhen">' + esc(short(u.at)) + '</span>'); }).join('') +
          (n > people.length ? '<p class="hint">… 그 밖에 ' + (n - people.length) + '명 더</p>' : '') + '</div></details>' : '';
        return '<div class="wrule"><div class="wrhead"><span class="wlv ' + info.lv + '">' + LVW[info.lv] + '</span><b>' + esc(info.name) + '</b><span class="wrn">' + note + '</span></div>' +
          (EXPLAIN[c] ? '<p class="wwhy">' + EXPLAIN[c] + '</p>' : '') + list +
          '<div class="seg wrseg">' + btn(c, 'practice', '🧪 연습') + btn(c, 'on', '✅ 켜짐') + btn(c, 'off', '⏸ 꺼짐') + '</div></div>';
      }).join('');
  }

  // 최근 정지·풀기 (the 'recent' answer's items, newest first)
  var RECENT = { suspend: '⛔ 정지', unsuspend: '↩ 정지 풀기', ok: '✅ 문제 없음', watch: '👀 지켜보기', release: '🔓 임시 보류 풀기', hold: '🔴 임시 보류' };
  function watchRecentHtml(list) {
    var xs = itemsOf(list, 'items');
    if (!xs.length) return '<p class="hint">최근 14일 동안 정지·풀기가 없어요.</p>';
    return '<div class="wpeople">' + xs.map(function (x) {
      var why = x.what === 'hold' ? (RULE[x.reason] ? '자동: ' + RULE[x.reason].name : '자동') : x.reason;
      return '<button type="button" class="wperson wrecent ' + esc(x.what) + '" data-watch-user="' + esc(x.uid) + '"><span class="wtag' + (x.what === 'suspend' || x.what === 'hold' ? ' bad' : x.what === 'watch' ? '' : ' ok') + '">' +
        (RECENT[x.what] || esc(x.what)) + (x.auto && x.what === 'suspend' ? ' (자동)' : '') + '</span><b>' + esc(nameOf(x)) + '</b><span class="wid">' + esc(x.login_id || '아이디 없음') + '</span>' +
        '<span class="wwhen">' + esc(short(x.at)) + '</span>' + (why ? '<span class="wrwhy">' + esc(why) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  // 「다 봤어요」: only what the list showed — just after its newest item, or (an empty list) the time the list was asked for;
  // a flag made after that stays in the list
  function watchSeenMs(items, readAt) {
    var ats = (items || []).map(function (it) { return msOf(it && it.at); }).filter(isFinite);
    return ats.length ? Math.max.apply(null, ats) + 1 : readAt;
  }

  function watchUsageHtml(u) {
    var b = u && isNum(u.bytes) ? u.bytes : 0, l = u && isNum(u.limit) && u.limit > 0 ? u.limit : 0, MB = 1048576;
    var share = l ? b / l : 0, red = share > 0.7 || !!(u && u.warn);
    var pct = Math.round(share * 100);
    return '<div class="wusage' + (red ? ' red' : '') + '"><div class="wuline"><b>' + Math.round(b / MB) + 'MB</b>' + (l ? ' / ' + Math.round(l / MB) + 'MB (' + pct + '%)' : '') + '</div>' +
      (l ? '<div class="wubar"><i style="width:' + Math.min(100, pct) + '%"></i></div>' : '') +
      '<p class="hint">' + (red ? '⚠️ 70%를 넘었어요. 오래된 기록 정리를 Claude에게 부탁해 주세요.' : '무료 용량 안에서 넉넉해요. 70%를 넘으면 빨갛게 알려 드려요.') + '</p></div>';
  }

  // ---- 유저 보기
  function openFlags(d) { return (d.flags || []).filter(function (f) { return f.state === 'open' || f.state === undefined; }); }
  function lastTrail(d) { var t = (d.trails || []).slice().sort(function (a, b) { return msOf(a.at) - msOf(b.at); }); return t.length ? t[t.length - 1] : null; }
  function userHeadHtml(d) {
    var a = (d && d.account) || {}, last = lastTrail(d) || {}, nick = a.nick || last.nick || '';
    var seen = [msOf(last.at)].concat(((d.timeline || []).filter(function (x) { return x.src === 'login'; })).map(function (x) { return msOf(x.at); })).filter(isFinite);
    var lastAt = seen.length ? Math.max.apply(null, seen) : NaN;
    var fl = openFlags(d), cnt = { k: 0, r: 0, y: 0 }; fl.forEach(function (f) { if (cnt[f.lv] !== undefined) cnt[f.lv]++; });
    var state = a.suspended_at ? '<span class="wtag bad">⛔ 정지됨 · ' + esc(when(a.suspended_at)) + '</span>' :
      d.hold ? '<span class="wtag bad">🔴 임시 보류 중 · ' + esc(when(d.hold.since)) + '부터 (랭킹·보상 막음)</span>' : '<span class="wtag ok">정상</span>';
    var cell = function (k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; };
    return '<div class="uhead"><div class="uname"><b>' + esc(nick || a.login_id || '이름 없음') + '</b>' + state +
      (isNum(d.onlineAt) ? '<span class="wtag ok">🟢 지금 접속 중</span>' : '<span class="wtag">지금은 접속 안 함</span>') + '</div>' +
      '<dl class="ugrid">' + cell('아이디', esc(a.login_id || '아이디 없음')) + cell('우편번호', esc(a.pid || last.pid || '없음')) +
      cell('판', a.build === 'friend' ? '친구꺼 (체험판)' : '형꺼') + cell('계정', a.kind === 'ops' ? '운영자' : a.owner ? '형 계정' : '보통') +
      cell('가입', esc(when(a.created_at)) || '모름') + cell('마지막 기록', isFinite(lastAt) ? esc(when(lastAt)) : '없음') +
      cell('의심 표시', fl.length ? '의심 표시 ' + fl.length + '개 (' + ['k', 'r', 'y'].filter(function (l) { return cnt[l]; }).map(function (l) { return LVW[l].split(' ')[1] + ' ' + cnt[l]; }).join(' · ') + ')' : '없어요') +
      '</dl></div>';
  }

  var SRC = { trail: '저장 요약', event: '게임 기록', hour: '1시간 기록', flag: '의심', ledger: '다이아', tower: '무한의 탑', wboss: '월드 보스', moderation: '정지', login: '로그인', decision: '형 결정' };
  var REF = { flag: 'flag', event: 'event', trail: 'trail', login: 'login' };
  function linesOf(d) {
    var out = (d.timeline || []).map(function (x, i) {
      var row = x.row || {}, text = x.text;
      if (x.src === 'wboss' && isNum(row.dmg)) text = '월드 보스 피해 ' + fmt(row.dmg);   // the server writes the raw number
      return { at: msOf(x.at), src: x.src, text: text, row: row, i: i };
    });
    (d.hours || []).forEach(function (h, i) {
      out.push({ at: msOf(h.hour), src: 'hour', i: 1e6 + i, row: h,
        text: '1시간 사냥: 골드 ' + fmt(h.g) + ' · 경험치 ' + fmt(h.x) + ' · 처치 ' + fmt(h.k) + ' · ' + Math.round((h.ms || 0) / MIN) + '분' + (h.bw || h.bl ? ' · 보스 ' + (h.bw || 0) + '승 ' + (h.bl || 0) + '패' : '') });
    });
    return out.filter(function (x) { return isFinite(x.at); }).sort(function (a, b) { return a.at - b.at || a.i - b.i; });
  }
  function userTimelineHtml(d, fromMs, toMs) {
    var from = isNum(fromMs) ? fromMs : -Infinity, to = typeof toMs === 'number' && !isNaN(toMs) ? toMs : Infinity;
    var ls = linesOf(d || {}).filter(function (x) { return x.at >= from && x.at < to; });
    if (!ls.length) return '<p class="hint">이 기간에는 기록이 없어요.</p>';
    return ls.map(function (x) {
      var cls = x.src === 'flag' ? (LV[x.row.lv] ? x.row.lv : 'r') : (x.src === 'tower' || x.src === 'wboss') && Array.isArray(x.row.flags) && x.row.flags.length ? 'w' : x.src === 'moderation' ? 'k' : '';
      var ref = REF[x.src], id = x.row && x.row.id;
      var pick = ref && /^\d{1,18}$/.test(String(id)) ? '<label class="tlpick" title="근거로 고르기"><input type="checkbox" data-ref-t="' + ref + '" data-ref-id="' + esc(id) + '"></label>' : '<span class="tlpick"></span>';
      return '<div class="tl' + (cls ? ' ' + cls : '') + '" data-at="' + x.at + '">' + pick + '<span class="tlwhen">' + esc(short(x.at)) + '</span><span class="tlsrc">' + (SRC[x.src] || esc(x.src)) + '</span><span class="tltext">' + esc(x.text) + '</span></div>';
    }).join('');
  }

  function userCardAt(d, ms) {
    var ts = ((d && d.trails) || []).filter(function (t) { return isFinite(msOf(t.at)); }).sort(function (a, b) { return msOf(a.at) - msOf(b.at); });
    var t = null; ts.forEach(function (x) { if (msOf(x.at) <= ms) t = x; });
    if (!t) return '<div class="ucard"><p class="hint">' + esc(when(ms)) + ' 에는 저장 기록이 없어요.</p></div>';
    var hr = ((d && d.hours) || []).filter(function (h) { return msOf(h.hour) <= ms && ms < msOf(h.hour) + 3600000; })[0];
    var c = function (k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; };
    return '<div class="ucard"><p class="ucwhen">📍 ' + esc(when(ms)) + ' <span class="hint">(' + esc(when(t.at)) + ' 저장 기준)</span></p><dl class="ugrid">' +
      c('레벨', 'Lv.' + fmt(t.lv)) + c('전직', fmt(t.tier) + '차') + c('스테이지', '스테이지 ' + fmt(t.stage) + ' <span class="hint">(최고 ' + fmt(t.best) + ')</span>') +
      c('골드', fmt(t.gold)) + c('다이아', fmt(t.gems)) + c('처치', fmt(t.kills)) + c('무한의 탑', fmt(t.tower) + '층') +
      (hr ? c('이 1시간 사냥', '골드 ' + fmt(hr.g) + ' · ' + Math.round((hr.ms || 0) / MIN) + '분') : '') +
      '</dl><p class="hint">장비·스킬은 아래 「이 저장으로 게임 열기」로 직접 볼 수 있어요.</p></div>';
  }

  function userCompareHtml(d) {
    var c = (d && d.compare) || {}, hs = ((d && d.hours) || []).filter(function (h) { return isFinite(msOf(h.hour)); });
    var lastH = hs.length ? Math.max.apply(null, hs.map(function (h) { return msOf(h.hour); })) : 0;
    var g = 0, m = 0; hs.forEach(function (h) { if (msOf(h.hour) > lastH - 7 * DAY) { g += h.g || 0; m += h.ms || 0; } });
    var mine = m > 0 ? g / (m / MIN) : null, avg = isNum(c.gPerMin) ? c.gPerMin : 0, n = isNum(c.users) ? c.users : 0;
    var last = lastTrail(d) || {};
    var ratio = mine !== null && avg > 0 ? mine / avg : null;
    var row = function (k, a, b, bad) { return '<tr' + (bad ? ' class="bad"' : '') + '><th>' + k + '</th><td>' + a + '</td><td>' + b + '</td></tr>'; };
    return '<table class="ucmp"><thead><tr><th></th><th>이 사람</th><th>비슷한 스테이지 ' + n + '명 평균</th></tr></thead><tbody>' +
      row('스테이지', fmt(last.stage), esc(fmt(c.stage)) + ' 근처') +
      row('1분 사냥 골드 (최근 7일)', mine === null ? '사냥 기록이 아직 없어요' : fmt(mine) + (ratio !== null ? ' <b>(평소의 ' + times(ratio) + '배)</b>' : ''), avg > 0 ? fmt(avg) : '—', ratio !== null && ratio >= 3) +
      row('가입한 지', fmt(c.days) + '일', '') +
      '</tbody></table>' +
      (n < 3 ? '<p class="hint">비교할 사람이 적어요(' + n + '명). 형 계정과 성장 예산표를 같이 봐 주세요.</p>' : '<p class="hint">평소의 3배를 넘으면 빨갛게 보여요. 전투력은 서버 기록에 없어서 비교하지 않아요.</p>');
  }

  function decideFormHtml(d) {
    var a = (d && d.account) || {}, susp = !!a.suspended_at, held = !!(d && d.hold);
    var b = function (w, cls, word, why) { return '<div class="wdb"><button type="button" class="btn ' + cls + '" data-wd="' + w + '">' + word + '</button><span class="hint">' + why + '</span></div>'; };
    return '<label for="wdReason">이유 / 메모 <span class="hint">(정지할 때는 꼭 적어 주세요)</span></label>' +
      '<textarea id="wdReason" rows="3" maxlength="200" placeholder="예: 1시간에 최대 사냥의 40배를 벌었어요"></textarea>' +
      '<p class="hint">아래 기록에서 체크한 줄(<b id="wdPicked">0</b>줄)이 근거로 같이 남고, 오래돼도 지워지지 않아요.</p>' +
      (!a.login_id ? '<p class="hint">⚠️ 아이디 없는 계정이라 정지는 할 수 없어요.</p>' : '') +
      '<div class="wdbtns">' +
      b('ok', 'ghost', '✅ 문제 없음', '의심 표시를 지워요' + (held ? ' · 임시 보류도 풀어요' : '')) +
      b('watch', 'ghost', '👀 지켜보기', '메모와 지금 저장을 증거로 남겨요') +
      (susp ? b('unsuspend', 'ghost', '↩ 정지 풀기', '다시 게임을 할 수 있어요') : b('suspend', 'bad', '⛔ 정지', '게임을 막아요 (이유 필수)')) +
      (held ? b('release', 'ghost', '🔓 임시 보류 풀기', '랭킹·보상 막은 걸 풀어요') : '') +
      '</div>';
  }
  function decideCheck(what, reason, refs) {
    if (what === 'suspend' && !String(reason || '').trim()) return '정지할 때는 이유를 꼭 적어 주세요.';
    return '';
  }
  var WHY = { nokey: '열쇠 탭에서 운영자 열쇠를 먼저 저장해 주세요.', key: '운영자 열쇠가 맞지 않아요.', net: '인터넷 연결을 확인해 주세요.', bad: '요청이 이상해요. 새로 읽어서 다시 해 주세요.',
    none: '그 사람을 찾지 못했어요.', server: '서버에서 문제가 생겼어요. 잠시 뒤 다시 해 주세요.', origin: '감시 자료는 운영실 프로그램에서만 볼 수 있어요.', db: '서버 답을 읽지 못했어요.' };
  function watchWhy(j) { return WHY[j && j.code] || ('서버가 받지 않았어요 (' + esc(j && j.code) + ')'); }
  // the room's answer to openViewer ({ok, msg}): 「열었어요」 only when it opened (shown with textContent, label is a nickname)
  function viewerSay(r, label) {
    if (r && r.ok === true) return { text: '보기 전용 창을 열었어요: ' + String(label || ''), kind: 'ok' };
    return { text: (r && typeof r.msg === 'string' && r.msg) || '창을 열지 못했어요.', kind: 'bad' };
  }
  function decideSay(what, j, held) {
    if (j && j.code === 'nosuspend') return held ? '아이디 없는 계정이라 정지할 수 없어요. 보류로 막아 두었어요' : '아이디 없는 계정이라 정지할 수 없어요';
    if (!j || j.code !== 'ok') return watchWhy(j);
    return {
      ok: '문제 없음으로 표시를 지웠어요.' + (held ? ' 임시 보류도 풀었어요.' : ''),
      watch: '지켜보기로 적어 두고 지금 저장을 증거로 남겼어요.',
      suspend: '정지했어요. 그 사람이 게임을 열면 정지 안내가 보여요.',
      unsuspend: '정지를 풀었어요.',
      release: '임시 보류를 풀었어요.'
    }[what] || '했어요.';
  }

  function owedLate(owed, now) {
    return (owed || []).filter(function (o) { return o && o.kind === 'wboss' && !o.claimed && isNum(o.until) && now > o.until && o.detail && /^\d{4}-\d{2}-\d{2}$/.test(o.detail.day); })
      .map(function (o) { return o.detail.day; });
  }
  function owedHtml(owed, now) {
    var list = owed || [];
    if (!list.length) return '<p class="hint">막혔던 보상이 없어요. 막혔던 편지는 우편함에 그대로 있어서 이제 받을 수 있어요.</p>';
    var rows = list.map(function (o) {
      if (o.kind === 'wboss') {
        var day = o.detail && o.detail.day, st = o.claimed ? '<span class="wtag ok">이미 받았어요</span>' :
          isNum(o.until) && now <= o.until ? '<span class="wtag ok">유저가 직접 받을 수 있어요 (' + esc(when(o.until)) + '까지)</span>' :
          '<span class="wtag bad">받을 수 있는 날이 지났어요</span>';
        return '<li>' + dayWord(day) + ' 월드 보스 처치 보상 ' + st + '</li>';
      }
      // other kinds in plain words (a day or week in the detail is shown as a date, nothing else of it)
      var dt = o.detail && typeof o.detail === 'object' ? o.detail : {}, d0 = typeof dt.day === 'string' ? dayWord(dt.day) + ' ' : typeof dt.week === 'string' ? dayWord(dt.week) + ' 주 ' : '';
      var OWED = { rank: '랭킹 보상 — 순위에 다시 들어갔어요. 랭킹 탭에서 평소처럼 보내 주세요', mail: '우편 선물 — 우편함에 그대로 있어서 이제 받을 수 있어요', act: '이벤트 보상 — 이제 다시 받을 수 있어요' };
      return '<li>' + d0 + (OWED[o.kind] || '그 밖의 보상 — 이제 다시 받을 수 있어요') + '</li>';
    }).join('');
    var late = owedLate(list, now);
    return '<ul class="owed">' + rows + '</ul><p class="hint">막혔던 편지는 우편함에 그대로 있어서 이제 받을 수 있어요.</p>' +
      (late.length ? '<button type="button" class="btn" data-owed-send="' + esc(late.join(',')) + '">🎁 막혔던 보상 보내기</button><p class="hint">받을 수 있는 날이 지난 ' + late.length + '일치를 편지로 보내요. 편지 탭에 글을 채워 드리면 골드·룬석·마력석 양을 넣고 보내 주세요.</p>' : '');
  }
  function owedLetter(days, pid) {
    var md = days.map(function (d) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d); return m ? (+m[1]) + '/' + (+m[2]) : d; });
    return { to: [pid], title: '월드 보스 처치 보상', sub: '', gems: 0,
      text: '잠시 확인하는 동안 받지 못하신 월드 보스 처치 보상(' + md.join(', ') + ')을 보내 드려요. 기다려 주셔서 고마워요!' };
  }

  function saveWord(s) {
    var m = /^r([123])$/.exec(s.ref);
    if (m) return '최근 저장 ' + m[1];
    if (s.ref === 'best') return '최고 기록 저장';
    if (/^e\d+$/.test(s.ref)) return '증거 저장' + (s.pinned ? ' 📌' : '');
    return esc(s.ref);
  }
  function userSavesHtml(saves) {
    var ss = itemsOf(saves, 'saves').slice(), rank = function (s) { var r = ['r1', 'r2', 'r3', 'best'].indexOf(s.ref); return r < 0 ? 10 : r; };
    ss.sort(function (a, b) { return rank(a) - rank(b) || msOf(b.saved_at) - msOf(a.saved_at); });
    if (!ss.length) return '<p class="hint">서버에 저장이 없어요.</p>';
    return '<div class="usaves">' + ss.map(function (s) {
      return '<div class="usave"><span><b>' + saveWord(s) + '</b><span class="hint"> · ' + esc(when(s.saved_at)) + ' 저장</span></span>' +
        '<button type="button" class="btn ghost" data-open-save="' + esc(s.ref) + '">▶ 이 저장으로 게임 열기</button></div>';
    }).join('') + '</div><p class="hint">보기 전용 창이 따로 열려요. 서버에는 아무것도 보내지 않아요.</p>';
  }

  return { watchInboxHtml: watchInboxHtml, watchOnlineHtml: watchOnlineHtml, watchFindHtml: watchFindHtml, watchRulesHtml: watchRulesHtml, watchUsageHtml: watchUsageHtml,
    userHeadHtml: userHeadHtml, userTimelineHtml: userTimelineHtml, userCardAt: userCardAt, userCompareHtml: userCompareHtml, decideFormHtml: decideFormHtml,
    decideCheck: decideCheck, decideSay: decideSay, watchWhy: watchWhy, owedHtml: owedHtml, owedLate: owedLate, owedLetter: owedLetter, userSavesHtml: userSavesHtml,
    watchRecentHtml: watchRecentHtml, watchSeenMs: watchSeenMs, viewerSay: viewerSay,
    watchWhen: when };
});

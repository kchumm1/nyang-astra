// 운영자 페이지 월드 보스 탭 (2026-12-03, 계획 Task 5): 랭킹 탭(js/ops-rank.js)과 같은 방식.
// ops.html only. Answers come from the Edge Function ops-wboss (server/wboss-server.cjs ops). 「보상 보내기」 claims the week
// (once), writes one letter per mail number into the site's mail.json and marks the week sent; a letter's id is fixed by the
// week and the mail number, so pressing again after a failure never sends a second one. Every user text is escaped.
// The letter's damage reads as in the game (js/num.js fmt: 123.4만, 32억 — ops.html loads num.js); 「피해를 … 주어」 keeps
// the particle off the number, so a unit with no final consonant (조·해) reads right too.
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  function mo() { return isNode ? require('./mail-ops.js') : root.CW; }
  function rk() { return isNode ? require('./ops-rank.js') : root.CW; }
  function fmt(n) { return (isNode ? require('./num.js') : root.CW).fmt(Number(n) || 0); }
  var TITLE = '월드 보스 주간 순위 보상', KEEP_DAYS = 14;

  function num(n) { return Math.round(Number(n || 0)).toLocaleString('ko-KR'); }
  function esc(s) { return rk().rankEsc(s); }
  // x = { pid, nick, rank, dmg, gems }
  function wbForm(week, x, now) {
    var text = '지난주(' + rk().rankWeekText(week) + ') 월드 보스에게 피해를 ' + fmt(x.dmg) + ' 주어 ' +
      (x.rank <= 10 ? x.rank + '등을 했어요. 축하해요!' : '순위에 올랐어요. 함께해 줘서 고마워요!');
    return { title: TITLE, text: text, gold: '', gems: x.gems, toAll: false, toText: x.pid, from: '', until: mo().kstDay(now, KEEP_DAYS) };
  }
  function wbLetter(week, x, now) {
    var l = mo().mailMake(wbForm(week, x, now), now);
    l.id = 'wboss-' + week + '-' + x.pid;
    return l;
  }

  function wbRowHtml(r) {
    var v = rk().rankRowView(r);
    return '<div class="rkrow ' + v.cls + '">' + rk().rankRowHead(r) +
      '<div class="rkline">피해 <b>' + num(r.dmg) + '</b> · ' + esc(r.runs) + '판' + (r.build ? ' · 주소 ' + esc(r.build) : '') +
      (r.gems ? ' · 다이아 ' + num(r.gems) : '') + (r.pid ? '' : ' · <span class="rknopid">우편번호 없음</span>') + '</div>' +
      rk().rankRowTail(r, v, 'data-wb-act') + '</div>';
  }
  // the week's list: 이번 주 (live) and a week whose rewards went out (frozen) are only to look at — no buttons
  function wbListHtml(j) {
    var rows = (j && j.rows) || [], still = !!(j && (j.frozen || j.live));
    return rows.length ? rows.map(function (r) { return wbRowHtml(Object.assign({}, r, { frozen: still })); }).join('') : '<p class="hint">아직 보스를 때린 사람이 없어요.</p>';
  }
  // a turn keeper for loads that can cross (지난 주 ↔ 이번 주 pressed quickly): each turn() gives a check that stays true
  // only while no newer turn was taken, so a slower older answer never draws over a newer one
  function wbTurns() {
    var n = 0;
    return function () { var mine = ++n; return function () { return mine === n; }; };
  }
  function hm(ms) { var d = new Date(Number(ms) + 9 * 3600e3), p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()); }
  // today's boss: name, HP % (0 once killed: a share that came after the kill can leave some 'left'), people, killed /
  // fighting, the 원정대's damage and the players' own
  function wbTodayHtml(t) {
    t = t || {};
    var row = t.row || {}, hp = Number(t.hp) || 0, pct = !t.killed && hp > 0 ? Math.max(0, Math.min(100, Math.round((Number(t.left) || 0) / hp * 100))) : 0;
    var users = t.users || [], fought = users.filter(function (u) { return u.dmg > 0; }).length;
    var state = t.killed ? '처치됨' + (row.killed_at ? ' (' + hm(row.killed_at) + ')' : '') : '싸우는 중';
    return '<div class="wbtoday"><div class="wbname"><b>' + esc(t.boss && t.boss.name) + '</b> <span class="wbday">' + esc(t.day) + '</span></div>' +
      '<div class="wbbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="rkline">체력 <b>' + pct + '%</b> · ' + state + '</div>' +
      '<div class="rkline">온 사람 <b>' + users.length + '명</b> (때린 사람 ' + fought + '명) · 원정대 피해 합 <b>' + num(row.dmg_virt) + '</b> · 사람 피해 합 <b>' + num(row.dmg_real) + '</b></div></div>';
  }
  var WHY = { nokey: '열쇠 탭에서 운영자 열쇠를 먼저 저장해 주세요.', key: '운영자 열쇠가 맞지 않아요.', net: '인터넷 연결을 확인해 주세요.', bad: '요청이 이상해요.',
    nope: '그 줄을 찾지 못했어요. 새로 받아 주세요.', changed: '그 사이 새 기록이 들어왔어요. 새로 받아서 다시 봐 주세요.',
    claimed: '이 주는 보상 보내기를 시작해서 더 바꿀 수 없어요. 「보상 보내기」를 다시 눌러 마저 보내 주세요.',
    early: '이 주의 보상은 주가 끝난 다음 화요일 0시부터 보낼 수 있어요. (월요일엔 일요일 기록도 아직 들어와요.)', server: '서버에서 문제가 생겼어요. 잠시 뒤 다시 해 주세요.' };
  function wbWhy(j) {
    if (j && j.code === 'flags') return '빨간 표시가 있는 ' + j.wait + '줄을 먼저 「확인함」이나 「빼기」로 정리해 주세요.';
    return WHY[j && j.code] || ('서버가 받지 않았어요 (' + (j && j.code) + ')');
  }
  return { wbForm: wbForm, wbLetter: wbLetter, wbRowHtml: wbRowHtml, wbListHtml: wbListHtml, wbTurns: wbTurns, wbTodayHtml: wbTodayHtml, wbWhy: wbWhy };
});

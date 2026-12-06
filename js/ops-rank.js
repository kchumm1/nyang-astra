// 운영자 페이지 랭킹 탭 (2026-12-02, 형: 순위 보상은 형이 확인하고 보내기 — docs/superpowers/specs/2026-12-02-ranking-design.md 6장).
// ops.html only. The weekly tower board comes from the Edge Function ops-rank (server/rank-server.cjs ops 'list');
// 「보상 보내기」 asks it to claim the week (once), writes one letter per mail number into the site's mail.json (the same
// way the 편지 tab does) and then marks the week sent. A letter's id is fixed by the week and the mail number, so
// pressing again after a failure never sends a second one.
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  function mo() { return isNode ? require('./mail-ops.js') : root.CW; }
  var TITLE = '무한의 탑 주간 순위 보상', KEEP_DAYS = 14;

  function rankWeekOf(ms) {
    var d = new Date(ms + 9 * 3600e3), back = (d.getUTCDay() + 6) % 7;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back)).toISOString().slice(0, 10);
  }
  // '11/30~12/6'
  function rankWeekText(week) {
    var s = Date.parse(week + 'T00:00:00Z'), md = function (t) { var d = new Date(t); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); };
    return md(s) + '~' + md(s + 6 * 864e5);
  }
  // the form the 편지 tab would have (mailCheck passes it): x = { pid, nick, rank, score, gems }
  function rankForm(week, x, now) {
    var text = '지난주(' + rankWeekText(week) + ') 무한의 탑에서 ' + x.score + '층 올라 ' + (x.rank <= 10 ? x.rank + '등을 했어요.' : '순위에 올랐어요.') + ' 축하해요!';
    return { title: TITLE, text: text, gold: '', gems: x.gems, toAll: false, toText: x.pid, from: '', until: mo().kstDay(now, KEEP_DAYS) };
  }
  function rankLetter(week, x, now) {
    var l = mo().mailMake(rankForm(week, x, now), now);
    l.id = 'rank-' + week + '-' + x.pid;
    return l;
  }
  // mail.json with the letters not there yet (nor taken off before)
  function rankAddLetters(doc, letters) {
    var have = {};
    ((doc && doc.letters) || []).forEach(function (l) { have[l.id] = true; });
    ((doc && doc.removed) || []).forEach(function (id) { have[id] = true; });
    letters.forEach(function (l) { if (!have[l.id]) { doc = mo().mailAdd(doc, l); have[l.id] = true; } });
    return doc;
  }
  function rankSendSummary(letters) {
    var s = { people: 0, gems: 0, nopid: [] };
    letters.forEach(function (l) { if (l.nopid) s.nopid.push(l.nick); else { s.people++; s.gems += l.gems; } });
    return s;
  }
  // how a row looks: red (marks to look at) · ok · ex (taken off) · out (not on the board: friend/ops/suspended);
  // frozen (보상 보내기 began for the week): no buttons — the letters were made from the list as it was
  function rankRowView(r) {
    var flags = r.flags || [], red = !r.checked && !r.excluded && flags.some(function (f) { return f.red; });
    var chips = flags.map(function (f) { return { red: !!f.red, text: f.text + ((f.n || 1) > 1 ? ' ×' + f.n : '') }; });
    var cls = r.out ? 'out' : r.excluded ? 'ex' : red ? 'red' : 'ok';
    var buttons = r.out || r.frozen ? [] : r.excluded ? ['include'] : red ? ['check', 'exclude'] : ['exclude'];
    return { cls: cls, chips: chips, buttons: buttons };
  }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var BTN = { check: '✔ 확인함', exclude: '✖ 빼기', include: '↩ 되돌리기' };
  var OUT = { friend: '친구꺼', ops: '운영자', suspended: '정지', noid: '아이디 없음', build: '주소 모름' };
  // the parts of a row the other board tabs share (js/ops-wboss.js): the head line, and chips + note + buttons (act = the data attribute the buttons carry)
  function rankRowHead(r) {
    return '<div class="rkhead"><b class="rkno">' + (r.rank ? r.rank + '등' : r.out ? esc(OUT[r.out] || r.out) : '빠짐') + '</b>' +
      '<span class="rknick">' + esc(r.nick) + '</span><span class="rkid">' + esc(r.login_id) + '</span></div>';
  }
  function rankRowTail(r, v, act) {
    return (v.chips.length ? '<div class="rkchips">' + v.chips.map(function (c) { return '<span class="rkchip' + (c.red ? ' red' : '') + '">' + esc(c.text) + '</span>'; }).join('') + '</div>' : '') +
      (r.note ? '<div class="rknote">메모: ' + esc(r.note) + '</div>' : '') +
      (v.buttons.length ? '<div class="rkbtns">' + v.buttons.map(function (b) { return '<button type="button" class="btn ghost" ' + act + '="' + b + '" data-user="' + esc(r.user_id) + '"' + (b === 'check' && typeof r.at === 'number' ? ' data-at="' + r.at + '"' : '') + '>' + BTN[b] + '</button>'; }).join('') + '</div>' : '');
  }
  function rankRowHtml(r) {
    var v = rankRowView(r), num = function (n) { return Number(n || 0).toLocaleString('ko-KR'); };
    return '<div class="rkrow ' + v.cls + '">' + rankRowHead(r) +
      '<div class="rkline">' + esc(r.start_floor) + ' → ' + esc(r.best_floor) + '층 · <b>' + num(r.score) + '층</b> 오름' +
      (r.gems ? ' · 다이아 ' + num(r.gems) : '') + (r.pid ? '' : ' · <span class="rknopid">우편번호 없음</span>') + '</div>' +
      rankRowTail(r, v, 'data-rk-act') + '</div>';
  }
  var WHY = { nokey: '열쇠 탭에서 운영자 열쇠를 먼저 저장해 주세요.', key: '운영자 열쇠가 맞지 않아요.', net: '인터넷 연결을 확인해 주세요.', bad: '요청이 이상해요.',
    nope: '그 줄을 찾지 못했어요. 새로 받아 주세요.', changed: '그 사이 새 기록이 들어왔어요. 새로 받아서 다시 봐 주세요.',
    claimed: '이 주는 보상 보내기를 시작해서 더 바꿀 수 없어요. 「보상 보내기」를 다시 눌러 마저 보내 주세요.', early: '이 주가 끝나야(다음 월요일 0시) 보낼 수 있어요.', server: '서버에서 문제가 생겼어요. 잠시 뒤 다시 해 주세요.' };
  function rankWhy(j) {
    if (j && j.code === 'flags') return '빨간 표시가 있는 ' + j.wait + '줄을 먼저 「확인함」이나 「빼기」로 정리해 주세요.';
    return WHY[j && j.code] || ('서버가 받지 않았어요 (' + (j && j.code) + ')');
  }
  return { rankWeekOf: rankWeekOf, rankWeekText: rankWeekText, rankForm: rankForm, rankLetter: rankLetter, rankAddLetters: rankAddLetters,
    rankSendSummary: rankSendSummary, rankRowView: rankRowView, rankRowHtml: rankRowHtml, rankEsc: esc, rankRowHead: rankRowHead, rankRowTail: rankRowTail, rankWhy: rankWhy };
});

// 월드 보스 화면 (2026-12-03, 계획 Task 8, docs/superpowers/specs/2026-12-02-world-boss-design.md 7장): 던전 화면의 「월드 보스」
// 카드와 월드 보스 창(탭 「오늘의 보스 | 순위」). 형꺼·친구꺼 둘 다 (친구는 더보기 › 랭킹이 없어서 순위를 여기서 봄).
//   wbCard(G)            던전이 열린 사람만: 오늘 보스 그림·이름, 모두의 체력 %, 「오늘 n명이 함께」, 남은 도전 n/3, 받을 처치 보상이
//                        있으면 작은 점. 누르면 창 (js/ui.js data-wb-open). 오늘 상태는 1분이 지났을 때만 다시 물어봄 (도전 뒤엔 바로)
//   wbOpen(G) · wbClose() · wbIsOpen()   창: 열려 있고 앱이 보이는 동안 10초마다 오늘 상태(G.wbState — 싸움도 같은 답을 받음)
//   wbHtml(view, now)    창 안 (순수, 시험용) — view { tab 'today'|'board', st, board, err, loading, busy, friend, local, berr, bloading, claiming }
//   wbBoardHtml(ans, now) 이번 주 순위 (형꺼 랭킹 판 세 번째 탭도 이것, js/rank-ui.js)
//   wbClaim(G, day)      처치 보상 받기: 서버가 받음 표시 → 골드·룬석·마력석(js/wboss.js wbReward)을 넣고 저장 → 보상 책.
//                        이 기기에서 보낸 날은 cw-wb-claim:<아이디>에 pending → 받은 시각 (답이 사라져도 다시 누르면 한 번만 받음, 검토 R13)
//   wbHidden(G)          이 기기에서 이미 받은 날 (상태 답에 남아 있어도 처치 보상 줄을 그리지 않음) — 표시가 바뀌거나 상태 답이 올 때만 다시 읽음
//   wbOnState(G, a)      상태 답마다: 답이 사라진 처치 보상(pending)이 그 답의 줄에 없으면 조용히 한 번 다시 물어 줌 (검토 R16)
// 「오늘」은 답 자신의 날로 (폰 시계가 빨라도 답을 버리지 않음, js/wboss.js wbClock). 창의 10초 받아오기는 앱을 내리면 멈추고 돌아오면 다시.
// 그리기는 늘 마지막 답으로만 하고, 바뀐 칸만 다시 넣음 (메뉴 0.3초 다시 그리기·10초 받아오기에 깜빡이지 않게).
// 화면에 오는 것은 닉네임·피해·시간뿐 (닉네임은 늘 이스케이프) — 아이디·우편번호·기기는 서버도 보내지 않고 여기서도 읽지 않음.
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  function dep(file) { return isNode ? require('./' + file + '.js') : root.CW; }
  function CWo() { return (!isNode && root && root.CW) || {}; }
  function DOC() { return (root && root.document) || (typeof document !== 'undefined' ? document : null); }
  function A() { return CWo().ART_BASE || 'art/'; }
  var DAY = 86400000, TICKETS = 3, AGE = 60000, EVERY = 10000, NEWS = 5;   // 카드는 1분 지난 답일 때만 다시 물어봄, 창은 10초마다
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  var WB_CLAIM_SAY = { claimed: '이미 받은 처치 보상이에요.', notkilled: '그날 보스는 쓰러지지 않았어요.', old: '받을 수 있는 날(7일)이 지났어요.',
    nohit: '그날 보스에게 도전한 기록이 없어요.', off: '지금은 처치 보상을 받을 수 없어요.', hold: '지금은 이 보상을 받을 수 없어요. 운영팀이 확인하고 있어요.', net: '연결이 불안정해요. 잠시 뒤 다시 눌러 주세요.' };
  var STATE_SAY = { off: '여기서는 월드 보스 소식을 볼 수 없어요.', noid: '아이디로 로그인하면 함께 싸울 수 있어요.',
    ops: '운영자 계정은 월드 보스에 도전할 수 없어요.', suspended: '이용이 멈춘 계정이에요.' };

  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function fmt(n) { return dep('num').fmt(n); }
  function num(x) { return typeof x === 'number' && isFinite(x); }
  function artId(id) { return typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id) ? id : 'tg01'; }
  function img(id, cls) { return '<img class="' + cls + '" src="' + A() + artId(id) + '.webp" alt="" draggable="false">'; }
  function shortName(b) { return String((b && b.name) || '').replace(/^월드 보스 /, ''); }
  function weekday(day) { var ms = Date.parse(day + 'T00:00:00Z'); return isFinite(ms) ? WEEK[new Date(ms).getUTCDay()] + '요일' : ''; }
  function endOf(day) { return Date.parse(day + 'T00:00:00+09:00') + DAY; }
  function bossById(id, day) {
    var list = dep('wboss').WB_BOSSES || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return dep('wboss').wbBossOf(day);
  }
  // 오늘 · 어제 · 월요일 · 지난 목요일 (처치 보상은 7일 안이라 같은 요일이 둘일 수 있음)
  function wbDayWord(day, today) {
    var d = Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(day + 'T00:00:00Z')) / DAY);
    if (d === 0) return '오늘';
    if (d === 1) return '어제';
    return (d >= 7 ? '지난 ' : '') + weekday(day);
  }
  function agoText(at, now) {
    var s = Math.max(0, (now - at) / 1000);
    if (!num(at) || s < 90) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    return Math.floor(s / 3600) + '시간 전';
  }
  // today's answer: an ok answer whose own day has not ended (the next day's boss needs a new answer). recv: the phone's
  // time when it came — a phone clock ahead of the server does not throw it away (js/wboss.js wbClock, 최종 검토 minor 7)
  function todayOf(st, now, recv) { return st && st.code === 'ok' && st.boss && dep('wboss').wbClock(st, recv, now).today ? st : null; }
  // 0시까지: the answer's own time left (unknown when the phone clock was already past its day → —)
  function leftText(cur, recv, now, day) {
    if (!cur) return dep('rank-ui').rankLeft(endOf(day), now);
    var l = dep('wboss').wbClock(cur, recv, now).left;
    return l === null ? '—' : dep('rank-ui').rankLeft(now + l, now);
  }
  function hpOf(cur) { var M = dep('wboss-mates'); return cur ? M.wbHpPct(cur, 0, 0, cur.killed) : null; }
  function pctText(p) { return dep('wboss-mates').wbPctText(p); }
  function barWidth(p) { return (p === null || p === undefined ? 100 : Math.round(p * 10) / 10) + '%'; }
  // 남은 도전: the server's count, or the phone's own (wboss.js keeps it from every answer and offline start) when that is more
  function ticketsOf(cur, local) {
    var max = cur && cur.me && cur.me.max > 0 ? cur.me.max : TICKETS, used = Math.max(cur && cur.me && num(cur.me.used) ? cur.me.used : 0, num(local) ? local : 0);
    return { left: Math.max(0, max - used), max: max };
  }

  // ---------- 순위 (창의 순위 탭 · 형꺼 랭킹 판 세 번째 탭) ----------
  function wbBoardHtml(ans, now) {
    if (!ans) return '';
    var R = dep('rank-ui'), rows = Array.isArray(ans.rows) ? ans.rows : [], score = function (r) { return fmt(r.dmg); };
    var h = '<div class="rkinfo"><span>월드 보스 · 이번 주에 준 피해</span>' + (num(ans.ends) ? '<b>남은 시간 ' + R.rankLeft(ans.ends, now) + '</b>' : '') + '</div>';
    h += rows.length ? R.rankList({ rows: rows, me: ans.me }, score) : '<p class="rknote">아직 이번 주에 보스를 때린 사람이 없어요. 첫 번째가 되어 보세요!</p>';
    if (!ans.me && rows.length) h += '<p class="rknote">이번 주에 월드 보스에게 한 번 도전하면 순위에 올라가요.</p>';
    var rw = ans.rewards && Array.isArray(ans.rewards.table) ? ans.rewards : { table: [{ to: 1, gems: 3000 }, { to: 3, gems: 2000 }, { to: 10, gems: 1000 }], hit: 200 }, from = 1;
    h += '<div class="subh">이번 주 보상 (다이아, 운영자 확인 뒤 우편으로)</div><div class="rkrw">' +
      rw.table.map(function (x) { var s = from === x.to ? x.to + '등' : from + '~' + x.to + '등'; from = x.to + 1; return '<span><em>' + esc(s) + '</em><i class="gem"></i>' + won(x.gems) + '</span>'; }).join('') +
      '<span><em>때린 사람</em><i class="gem"></i>' + won(rw.hit) + '</span></div>' +
      '<p class="rksmall">한 번이라도 때린 사람은 모두 받아요. 원정대 피해는 순위에 들어가지 않아요.</p>';
    var L = ans.last;
    if (L) h += '<p class="rknote rklast">지난 주 내 결과 · <b>' + won(L.rank) + '등</b> (피해 ' + fmt(L.dmg) + ') · 다이아 ' + won(L.gems) + ' · <b>' + (L.sent ? '보냄 — 우편함을 확인해 주세요' : '확인 중') + '</b></p>';
    return h;
  }

  // ---------- 창 안 ----------
  function headHtml(v, now) {
    var cur = todayOf(v.st, now, v.recv), day = cur ? cur.day : dep('wboss').wbDayOf(now), boss = cur ? cur.boss : dep('wboss').wbBossOf(day), down = !!(cur && cur.killed);
    return '<div class="wbhero' + (down ? ' down' : '') + '">' + img('bg-tower-big', 'wbbg') + img(boss.id, 'wbboss') +
      (down ? '<em class="wbdown">처치됨!</em>' : '') +
      '<div class="wbtitle"><small>오늘의 월드 보스 · ' + weekday(day) + '</small><strong>' + esc(shortName(boss)) + '</strong></div></div>';
  }
  function tabsHtml(tab) {
    return '<div class="wbtabs"><div class="wbtl" role="tablist">' + [['today', '오늘의 보스'], ['board', '순위']].map(function (x) {
      return '<button type="button" role="tab" aria-selected="' + (x[0] === tab) + '" data-wb-tab="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div><button type="button" class="wbx" data-wb-close="1" aria-label="닫기">×</button></div>';
  }
  function todayHtml(v, now) {
    var cur = todayOf(v.st, now, v.recv), day = cur ? cur.day : dep('wboss').wbDayOf(now), t = ticketsOf(cur, v.local), a = '', b = '';
    if (cur) {
      var p = hpOf(cur), down = !!cur.killed;
      a += '<div class="wbbox wbhp"><div class="wbhp-top"><b>모두의 체력</b><span>' + (cur.people > 0 ? '오늘 ' + won(cur.people) + '명이 함께' : '오늘 첫 도전을 기다려요') + '</span></div>' +
        '<div class="wbbar"><i style="width:' + barWidth(p) + '"></i><em>' + (down ? '처치됨!' : pctText(p)) + '</em></div>' +
        (down ? '<p class="wbkilled">모두 함께 쓰러뜨렸어요! 남은 도전으로 피해를 보태면 순위에 들어가요.</p>' : '') + '</div>';
    } else if (v.err && !v.loading) {
      var why = STATE_SAY[v.err];
      a += '<div class="wbbox wbmsg"><p>' + (why || '오늘의 보스 소식을 불러오지 못했어요.') + '<br><small>도전은 할 수 있어요 · 기록은 연결되면 보내져요</small></p>' +
        (why ? '' : '<button type="button" class="wbbtn" data-wb-retry="1">다시 시도</button>') + '</div>';
    } else a += '<div class="wbbox wbmsg"><p>오늘의 보스를 불러오는 중…</p></div>';
    a += '<div class="wbfacts"><span><small>0시까지</small><b>' + leftText(cur, v.recv, now, day) + '</b></span>' +
      '<span><small>내 오늘 피해</small><b>' + (cur && cur.me && num(cur.me.dmg) ? fmt(cur.me.dmg) : '—') + '</b></span></div>';
    var off = v.busy || t.left < 1;
    a += '<button type="button" class="wbgo" data-wb-go="1"' + (off ? ' disabled' : '') + '>' + (v.busy ? '보스를 불러오는 중…' : '도전 <small>(남은 ' + t.left + '/' + t.max + ')</small>') + '</button>' +
      (t.left < 1 ? '<p class="wbhint strong">오늘 도전을 다 썼어요 · 내일 0시에 새 보스</p>' : '<p class="wbhint">30초 동안 동료와 함께 때려요 · 누르면 도전 1번을 써요</p>');
    if (cur) {
      var hide = v.hide || {};   // 이 기기에서 이미 받은 날 (늦게 온 예전 답에 남아 있어도 안 그림)
      (Array.isArray(cur.claims) ? cur.claims : []).forEach(function (c) {
        if (!c || typeof c.day !== 'string' || hide[c.day]) return;
        var on = v.claiming === c.day;
        b += '<div class="wbbox wbclaim"><span class="wbcl-t">' + esc(wbDayWord(c.day, cur.day)) + ' 보스 처치!<small>골드 · 룬석 · 마력석</small></span>' +
          '<button type="button" class="wbbtn gold" data-wb-claim="' + esc(c.day) + '"' + (on ? ' disabled' : '') + '>' + (on ? '받는 중…' : '보상 받기') + '</button></div>';
      });
      if (cur.yesterday && !cur.yesterday.killed) b += '<p class="wbnote">어제 보스는 도망쳤어요. 오늘은 꼭 함께 쓰러뜨려요!</p>';
      var mates = Array.isArray(cur.mates) ? cur.mates : [], M = dep('wboss-mates');
      if (mates.length) b += '<div class="wbsec"><h4>함께 싸우는 동료</h4><div class="wbmates">' + mates.map(function (m) {
        return '<span class="wbm' + (m && m.virt ? ' virt' : '') + '"><b>' + esc(M.wbMateName(m)) + '</b>' + (m && !m.virt && num(m.dmg) && m.dmg > 0 ? '<small>최고 ' + fmt(m.dmg) + '</small>' : '') + '</span>';
      }).join('') + '</div></div>';
      var news = (Array.isArray(cur.news) ? cur.news : []).slice(0, NEWS);
      b += '<div class="wbsec"><h4>오늘 소식</h4>' + (news.length ? '<ul class="wbnews">' + news.map(function (x) {
        return '<li><span><b>' + esc(x && x.nick) + '</b>님이 <em>' + fmt(x && num(x.dmg) ? x.dmg : 0) + '!</em></span><small>' + agoText(x && x.at, now) + '</small></li>';
      }).join('') + '</ul>' : '<p class="wbnote">아직 오늘 소식이 없어요. 첫 번째로 때려 보세요!</p>') + '</div>';
    }
    return '<div class="wbtoday"><div class="wbcol">' + a + '</div>' + (b ? '<div class="wbcol">' + b + '</div>' : '') + '</div>';
  }
  function boardTabHtml(v, now) {
    if (v.board && v.board.code === 'ok') return wbBoardHtml(v.board, now) + (v.friend ? '' : '<p class="rksmall">더보기 › 랭킹에서도 볼 수 있어요.</p>');
    if (v.bloading || !v.berr) return '<div class="rkstate">순위를 불러오는 중…</div>';
    if (v.berr === 'off') return '<div class="rkstate">여기서는 순위를 볼 수 없어요.</div>';
    return '<div class="rkstate">순위를 불러오지 못했어요.<br><button type="button" class="wbbtn" data-wb-retry="1">다시 시도</button></div>';
  }
  function bodyHtml(v, now) { return v.tab === 'board' ? boardTabHtml(v, now) : todayHtml(v, now); }
  function wbHtml(v, now) {
    v = Object.assign({}, v || {}); v.tab = v.tab === 'board' ? 'board' : 'today';
    return '<div class="wbhead">' + headHtml(v, now) + '</div>' + tabsHtml(v.tab) + '<div class="wbbody">' + bodyHtml(v, now) + '</div>';
  }

  // ---------- 던전 카드 ----------
  function wbCardHtml(v, now) {
    v = v || {};
    var cur = todayOf(v.st, now, v.recv), day = cur ? cur.day : dep('wboss').wbDayOf(now), boss = cur ? cur.boss : dep('wboss').wbBossOf(day);
    var p = hpOf(cur), down = !!(cur && cur.killed), t = ticketsOf(cur, v.local), hide = v.hide || {};
    var claims = cur && Array.isArray(cur.claims) ? cur.claims.filter(function (c) { return c && !hide[c.day]; }).length : 0;
    return '<button type="button" class="wbc' + (down ? ' down' : '') + '" data-wb-open="1" aria-label="월드 보스 창 열기">' +
      '<span class="wbc-hero">' + img('bg-tower-big', 'wbc-bg') + img(boss.id, 'wbc-boss') +
      (claims ? '<i class="wbc-dot" aria-label="받을 처치 보상이 있어요"></i>' : '') +
      '<span class="wbc-title"><small>오늘의 월드 보스 · 모두 함께</small><strong>' + esc(shortName(boss)) + '</strong>' + (down ? '<em>처치됨!</em>' : '') + '</span></span>' +
      '<span class="wbc-bar"><i style="width:' + barWidth(p) + '"></i><em>모두의 체력 ' + (down ? '0%' : pctText(p)) + '</em></span>' +
      '<span class="wbc-meta"><span>' + (cur ? (cur.people > 0 ? '오늘 ' + won(cur.people) + '명이 함께' : '오늘 첫 도전을 기다려요') : '하루 한 마리 · 모두의 보스') + '</span>' +
      '<span>남은 도전 <b>' + t.left + '/' + t.max + '</b></span><span class="wbc-go">' + (claims ? '보상 받기 ›' : '함께 싸우기 ›') + '</span></span></button>';
  }

  // ---------- 받아 두는 것 (마지막 답) ----------
  var V = { tab: 'today', st: null, recv: 0, at: 0, err: '', loading: false, again: null, board: null, bat: 0, berr: '', bloading: false, busy: false, claiming: null };
  var Gr = null, claimingDay = {};
  function localUsed(G) { try { return G && G.wboss && G.wboss.localUsed ? G.wboss.localUsed() : 0; } catch (e) { return 0; } }
  function askState(G, now, force) {
    if (!G) return;
    if (V.loading) { if (force) V.again = G; return; }   // 물어보는 중에 꼭 다시 물어야 하면(보상 받은 뒤 등) 그 답 뒤에 한 번 더
    if (!force && V.at && now - V.at < AGE) return;
    V.loading = true;
    var p;
    try { p = G.wbState ? G.wbState() : G.wboss ? G.wboss.state() : { code: 'off' }; } catch (e) { p = { code: 'net' }; }
    function after() { var g = V.again; V.again = null; if (g) askState(g, Date.now(), true); }
    Promise.resolve(p).then(function (a) {
      V.loading = false; V.at = Date.now();
      if (a && a.code === 'ok') { V.st = a; V.recv = V.at; V.err = ''; wbOnState(G, a); } else V.err = (a && a.code) || 'net';
      redraw(); after();
    }, function () { V.loading = false; V.at = Date.now(); V.err = 'net'; redraw(); after(); });
  }
  function askBoard(G, now, force) {
    if (!G || V.bloading || (!force && V.bat && now - V.bat < 60000)) return;
    if (!G.wboss || !G.wboss.board) { V.berr = 'off'; V.bat = now; return; }
    V.bloading = true;
    Promise.resolve(G.wboss.board('this')).then(function (a) {
      V.bloading = false; V.bat = Date.now();
      if (a && a.code === 'ok') { V.board = a; V.berr = ''; } else V.berr = (a && a.code) || 'net';
      redraw();
    }, function () { V.bloading = false; V.bat = Date.now(); V.berr = 'net'; redraw(); });
  }
  function viewNow() {
    return { tab: V.tab, st: V.st, recv: V.recv, err: V.err, loading: V.loading, busy: V.busy, claiming: V.claiming, board: V.board, berr: V.berr, bloading: V.bloading,
      friend: !!CWo().FRIEND, local: localUsed(Gr), hide: wbHidden(Gr) };
  }
  function wbCard(G) {
    if (!G || !G.state || !dep('dungeon').dungeonOpen(G.state)) return '';
    css();
    var now = Date.now();
    askState(G, now, false);
    return wbCardHtml({ st: V.st, recv: V.recv, local: localUsed(G), hide: wbHidden(G) }, now);
  }

  // ---------- 처치 보상 받기 ----------
  function say(m) { var c = CWo(); if (c.toast) c.toast(m); }
  function dropClaim(day) { if (V.st && Array.isArray(V.st.claims)) V.st.claims = V.st.claims.filter(function (c) { return !c || c.day !== day; }); }
  function rewardBook(G, day, bossId, rw) {
    var c = CWo(), N = dep('num'), b = bossById(bossId, day), today = V.st && V.st.day ? V.st.day : dep('wboss').wbDayOf(Date.now());
    var plus = function (f) { return function (x) { return '+' + f(x); }; }, rows = [];
    if (rw.gold) rows.push({ ico: 'gold', label: '골드', value: rw.gold, fmt: plus(N.fmtGold || N.fmt) });
    if (rw.runeStone) rows.push({ ico: 'runeStone', label: '룬석', value: rw.runeStone, fmt: plus(N.fmt) });
    if (rw.mana) rows.push({ ico: 'mana', label: '마력석', value: rw.mana, fmt: plus(N.fmt) });
    if (!c.dungeonBook) { say('처치 보상을 받았어요'); return; }
    var bk = c.dungeonBook({ kind: 'wboss', photo: artId(b.id), name: shortName(b), stat: ['', wbDayWord(day, today), ' 월드 보스 처치 보상'], rewards: rows,
      help: '모두 함께 쓰러뜨린 보스의 보상이에요', onClose: function () { if (G.sound) G.sound('click'); } });
    if (bk && bk.el) bk.el.style.zIndex = '70';   // 창(60) 위로
  }
  // 이 기기에서 보낸 처치 보상 (검토 R13): cw-wb-claim:<로그인 아이디> = { "<day>": "pending" | <받은 때 ms> }, 최근 14일만.
  // 서버는 받음 표시를 먼저 하고 폰은 답(ok)을 받아야 자원을 넣으므로, 답이 사라지면(net) 다시 누를 때 서버는 claimed —
  // 그날이 이 기기에서 pending이었으면 그때 줌. 받은 날은 표시를 먼저 받음으로 바꾼 뒤 자원을 넣어 같은 날을 두 번 주지 않고,
  // 어떤 상태 답(늦게 온 예전 답 포함)에서도 그 줄을 그리지 않음
  var CKEY = 'cw-wb-claim', KEEP = 14, memMarks = {}, memOnly = {}, goneDay = {};
  function claimKey(G) { var id = ''; try { id = (G && G.loginGate && G.loginGate.loginId && G.loginGate.loginId()) || ''; } catch (e) { id = ''; } return CKEY + ':' + id; }
  function claimStore(G) { if (G && G.wbStore) return G.wbStore; try { return root.localStorage || null; } catch (e) { return null; } }   // wbStore: 시험용
  function readMarks(G) {
    var key = claimKey(G), s = memOnly[key] ? null : claimStore(G), o;
    try { o = s ? JSON.parse(s.getItem(key) || 'null') : memMarks[key]; } catch (e) { o = memMarks[key]; }
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  }
  function writeMarks(G, m) {
    var key = claimKey(G), s = claimStore(G), since = dep('wboss').wbDayOf(Date.now() - KEEP * DAY), out = {};
    Object.keys(m).forEach(function (d) { if (d >= since && (m[d] === 'pending' || num(m[d]))) out[d] = m[d]; });
    memMarks[key] = out; hidVer++;
    try { if (s) { if (Object.keys(out).length) s.setItem(key, JSON.stringify(out)); else s.removeItem(key); } } catch (e) { memOnly[key] = true; }   // 꽉 참·막힘: 이번 실행 동안은 메모리로
  }
  // 그리지 않을 처치 보상 날: 이 기기에서 받은 날 + 이번 실행에서 서버가 끝났다고 한 날. 카드는 메뉴 0.3초 다시 그리기마다 부르므로
  // 표시를 바꿀 때·상태 답이 올 때만 저장소를 다시 읽음 (미뤄 둔 것 Task 8)
  var hidVer = 0, hidMemo = null;
  function wbHidden(G) {
    var key = claimKey(G), s = claimStore(G);
    if (hidMemo && hidMemo.key === key && hidMemo.s === s && hidMemo.ver === hidVer) return hidMemo.h;
    var m = readMarks(G), h = {};
    Object.keys(m).forEach(function (d) { if (num(m[d])) h[d] = 1; });
    Object.keys(goneDay).forEach(function (k) { if (k.indexOf(key + '|') === 0) h[k.slice(key.length + 1)] = 1; });
    hidMemo = { key: key, s: s, ver: hidVer, h: h };
    return h;
  }
  // 상태 답마다 (검토 R16): 이 기기에서 보낸 뒤 답이 사라진 날(pending)이 답의 처치 보상 줄에 없으면 — 서버가 이미 받음 표시를 했다는
  // 뜻(줄이 사라져 다시 누를 수 없음) — 조용히 한 번 물어봄: claimed·ok면 한 번 줌, old·notkilled·nohit면 표시를 지움, 연결이 안 되면
  // 남겨 두고 다음 답에 다시. 답 하나에 그날 한 번, 이미 묻는 중이면 안 물음 (7일 안의 날만 — 서버가 old라 할 날은 14일 뒤 저절로 지워짐)
  function wbOnState(G, a) {
    hidVer++;
    if (!G || !G.wboss || !G.wboss.claim || !a || a.code !== 'ok' || typeof a.day !== 'string') return;
    var m = readMarks(G), listed = {}, today = Date.parse(a.day + 'T00:00:00Z');
    (Array.isArray(a.claims) ? a.claims : []).forEach(function (c) { if (c && typeof c.day === 'string') listed[c.day] = 1; });
    Object.keys(m).forEach(function (day) {
      var age = Math.round((today - Date.parse(day + 'T00:00:00Z')) / DAY);
      if (m[day] !== 'pending' || listed[day] || claimingDay[day] || !(age >= 0 && age <= 7)) return;
      claimingDay[day] = true;
      Promise.resolve().then(function () { return G.wboss.claim(day); }).then(function (x) { return (x && x.code) || 'net'; }, function () { return 'net'; }).then(function (code) {
        delete claimingDay[day];
        if (code === 'ok' || code === 'claimed') { if (giveClaim(G, day, null)) { dropClaim(day); redraw(); } }
        else if (code === 'old' || code === 'notkilled' || code === 'nohit') { var mm = readMarks(G); if (mm[day] === 'pending') { delete mm[day]; writeMarks(G, mm); } }
      });
    });
  }
  function giveClaim(G, day, bossId) {
    var m = readMarks(G);
    if (num(m[day])) return false;   // 이미 이 기기에서 받음
    m[day] = Date.now(); writeMarks(G, m);   // 받음 표시가 먼저
    var rw = dep('wboss').wbReward(G.state);
    dep('dungeon').applyReward(G.state, rw);
    var PL = CWo().playLog; if (PL && PL.gift) PL.gift(rw && rw.gold, 'wboss');   // 운영실 진행 기록 (2026-12-10): 처치 보상 골드
    if (G.save) G.save();
    rewardBook(G, day, bossId, rw);
    return true;
  }
  function wbClaim(G, day) {
    if (claimingDay[day]) return Promise.resolve('busy');
    if (!G || !G.wboss || !G.wboss.claim) { say(WB_CLAIM_SAY.off); return Promise.resolve('off'); }
    var m0 = readMarks(G);
    if (num(m0[day])) { dropClaim(day); redraw(); return Promise.resolve('claimed'); }   // 이 기기에서 이미 받은 날 (줄은 그리지 않지만 혹시 눌러도)
    var was = m0[day] === 'pending';   // 예전에 보낸 것의 답이 사라졌을 수 있음
    m0[day] = 'pending'; writeMarks(G, m0);
    claimingDay[day] = true; V.claiming = day; redraw();
    var bossId = null;
    (V.st && Array.isArray(V.st.claims) ? V.st.claims : []).forEach(function (c) { if (c && c.day === day) bossId = c.boss; });
    return Promise.resolve().then(function () { return G.wboss.claim(day); }).then(function (a) { return (a && a.code) || 'net'; }, function () { return 'net'; }).then(function (code) {
      delete claimingDay[day]; if (V.claiming === day) V.claiming = null;
      if (code === 'ok' || (code === 'claimed' && was)) {
        code = giveClaim(G, day, bossId) ? 'ok' : 'claimed';
        dropClaim(day);
      } else if (code === 'claimed' || code === 'notkilled' || code === 'old' || code === 'nohit') {
        // 끝난 날: 다른 기기에서 받았거나 받을 수 없음 — 이 기기의 pending을 지우고 줄을 뺌
        var m = readMarks(G); if (m[day] === 'pending') { delete m[day]; writeMarks(G, m); }
        goneDay[claimKey(G) + '|' + day] = 1; hidVer++; dropClaim(day);
        say(WB_CLAIM_SAY[code]);
      } else say(WB_CLAIM_SAY[code] || WB_CLAIM_SAY.net);   // net·off 등: pending을 남겨 둠 (다시 누르면 풀림)
      askState(G, Date.now(), true); redraw();
      return code;
    });
  }

  // ---------- 창 ----------
  var fx = null, timer = null, moved = false, downX = 0, downY = 0, last = ['', '', ''];
  function wbIsOpen() { return !!fx && !fx.hidden; }
  function redraw() { if (wbIsOpen()) render(); }
  function render() {
    var now = Date.now(), v = viewNow(), card = fx.querySelector('.wbcard');
    var parts = [headHtml(v, now), tabsHtml(v.tab), bodyHtml(v, now)], boxes = [card.children[0], card.children[1], card.children[2]], y = card.scrollTop;
    // 바뀐 칸만 다시 넣음: 그림(보스·배경)은 보스가 바뀔 때만, 탭은 고를 때만
    if (parts[0] !== last[0]) boxes[0].innerHTML = parts[0];
    if (parts[1] !== last[1]) boxes[1].outerHTML = parts[1];
    if (parts[2] !== last[2]) boxes[2].innerHTML = parts[2];
    last = parts;
    if (card.scrollTop !== y) card.scrollTop = y;
  }
  function tick() {
    if (!wbIsOpen()) { stopTimer(); return; }
    var d = DOC(); if (d && d.hidden) { stopTimer(); return; }   // 앱을 내렸으면 쉼 (돌아오면 visibilitychange가 다시 켬)
    var now = Date.now();
    askState(Gr, now, true);
    if (V.tab === 'board') askBoard(Gr, now, false);
    render();
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startTimer() { stopTimer(); timer = setInterval(tick, EVERY); }
  function go() {
    var G = Gr; if (!G || V.busy) return;
    if ((G.dunState && G.dunState()) || (G.boss && G.boss()) || (G.state && G.state.bossTry)) { say('진행 중인 보스전이나 던전을 먼저 마쳐 주세요.'); return; }
    if (!G.wbStart) { say('월드 보스는 지금 열 수 없어요.'); return; }
    V.busy = true; render();
    // G.wbStart (js/main.js): 'ok' → the fight is on (the battle tab opens); a refusal is already told there with a toast
    Promise.resolve().then(function () { return G.wbStart(); }).then(function (r) {
      V.busy = false; V.at = 0;
      if (r === 'ok') { wbClose(); return; }
      askState(G, Date.now(), true); redraw();
    }, function () { V.busy = false; redraw(); });
  }
  function onClick(e) {
    if (moved) { moved = false; return; }
    var t = e.target.closest && e.target.closest('button'); if (!t || t.disabled || !fx.contains(t)) return;
    var d = t.dataset, G = Gr;
    if (d.wbClose) { if (G && G.sound) G.sound('click'); wbClose(); return; }
    if (d.wbTab) {
      if (d.wbTab !== V.tab) { V.tab = d.wbTab === 'board' ? 'board' : 'today'; if (V.tab === 'board') askBoard(G, Date.now(), false); render(); fx.querySelector('.wbcard').scrollTop = 0; if (G && G.sound) G.sound('click'); }
      return;
    }
    if (d.wbRetry) { if (V.tab === 'board') { V.berr = ''; askBoard(G, Date.now(), true); } else { V.err = ''; askState(G, Date.now(), true); } render(); return; }
    if (d.wbGo) { if (G && G.sound) G.sound('click'); go(); return; }
    if (d.wbClaim) { wbClaim(G, d.wbClaim); }
  }
  function wbOpen(G) {
    var doc = DOC(); if (!doc || !G) return false;
    Gr = G; css(); var C = CWo(); if (C.rankCss) C.rankCss();
    if (!fx) {
      fx = doc.createElement('div'); fx.id = 'wbFx'; fx.hidden = true; fx.setAttribute('role', 'dialog'); fx.setAttribute('aria-modal', 'true'); fx.setAttribute('aria-label', '월드 보스');
      fx.innerHTML = '<div class="wbcard"><div class="wbhead"></div><div class="wbtabs"></div><div class="wbbody"></div></div>';
      doc.body.appendChild(fx);
      fx.addEventListener('click', onClick);
      ['contextmenu', 'selectstart', 'dragstart'].forEach(function (k) { fx.addEventListener(k, function (e) { e.preventDefault(); }); });
      fx.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; moved = false; });
      fx.addEventListener('pointermove', function (e) { if ((e.buttons || e.pointerType === 'touch') && (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8)) moved = true; });
      doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && wbIsOpen()) wbClose(); });
      // 앱을 내리면 10초 받아오기를 멈추고, 돌아오면 바로 한 번 받은 뒤 다시 켬 (미뤄 둔 것 Task 8: 내린 동안 깨어나지 않게)
      doc.addEventListener('visibilitychange', function () { if (doc.hidden) stopTimer(); else if (wbIsOpen()) { tick(); startTimer(); } });
    }
    V.tab = 'today'; last = ['', '', ''];
    fx.hidden = false; render();
    fx.querySelector('.wbcard').scrollTop = 0;
    askState(G, Date.now(), true);
    startTimer();
    if (G.sound) G.sound('click');
    return true;
  }
  function wbClose() {
    stopTimer();
    if (!fx || fx.hidden) return;
    fx.hidden = true;
  }

  // ---------- 모양 (#wb-css 한 번) ----------
  // 창: 지금 메뉴의 성운 유리(안내 창 guide-card와 같은 바탕, art/mn-neb-fill) — 겨울 테마는 html.tw에서 얼음빛 남색 (js/winter-css.js와 같은 색).
  // 카드: 던전 화면의 무한의 탑 카드와 같은 폭·모양 (index.html .ex-map.ex-tower), 붉은 테두리로 보스 카드.
  var GLASS = 'linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.05)),rgba(16,10,48,.42)', GLASS_W = 'linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.05)),rgba(8,24,60,.42)';
  var EDGE = 'inset 0 0 0 1.5px rgba(255,255,255,.26),0 5px 12px -7px rgba(10,5,40,.65)', GOLD = 'linear-gradient(180deg,#ffe39a,#f0b44e)', GOLD_SH = 'inset 0 1.5px 0 rgba(255,255,255,.6),0 3px 0 #9c6a1e';
  var WB_CSS = [
    // 던전 카드
    '.wbc{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:8px;width:100%;min-height:44px;margin:0;padding:0 10px 10px;border:1px solid #b0566a;border-radius:12px;overflow:hidden;background:#1a2038eb;color:#fff5e2;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '.wbc:active{transform:scale(.985)}',
    '.wbc-hero{position:relative;display:block;margin:0 -10px;height:132px;overflow:hidden;border-radius:11px 11px 0 0}',
    '.wbc-hero img{-webkit-user-drag:none;-webkit-touch-callout:none;pointer-events:none}',
    '.wbc-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 12%}',
    '.wbc-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#0000 35%,#190e2ae6 100%)}',
    '.wbc-boss{position:absolute;z-index:1;right:4px;bottom:-6px;height:128px;width:auto;max-width:54%;object-fit:contain;filter:drop-shadow(0 4px 8px #000a)}',
    '.wbc.down .wbc-boss{filter:grayscale(.7) brightness(.62) drop-shadow(0 4px 8px #000a);transform:rotate(-9deg) translateY(10px)}',
    '.wbc-title{position:absolute;z-index:2;left:12px;right:38%;bottom:9px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-shadow:0 2px 4px #000c}',
    '.wbc-title small{font-size:11.5px;color:#ffc9b8}.wbc-title strong{font-weight:400;font-size:19px;line-height:1.15;color:#ffe2ad}',
    '.wbc-title em{margin-top:3px;padding:1px 8px;border-radius:999px;background:#b83a52;color:#fff;font-style:normal;font-size:12px;text-shadow:none}',
    '.wbc-dot{position:absolute;z-index:3;right:9px;top:9px;width:13px;height:13px;border-radius:50%;background:#ff4d6a;box-shadow:0 0 0 2px #fff,0 0 10px #ff4d6a}',
    '.wbc-bar{position:relative;display:block;height:22px;border-radius:11px;background:#0b0618cc;border:1px solid #ffffff26;overflow:hidden}',
    '.wbc-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#d8344f,#ff8a5a)}',
    '.wbc-bar em{position:relative;display:block;text-align:center;font-style:normal;font-size:13px;line-height:22px;color:#fff;text-shadow:0 1px 2px #000}',
    '.wbc-meta{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;font-size:13.5px;color:#e9dcc4}.wbc-meta b{font-weight:400;color:#ffd27a}',
    '.wbc-go{margin-left:auto;padding:7px 13px;border-radius:10px;background:linear-gradient(#ffdeb1,#e4b87f);color:#342139;font-size:14.5px;white-space:nowrap}',
    // 창
    '#wbFx{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top,0px) + 10px) calc(env(safe-area-inset-right,0px) + 10px) calc(env(safe-area-inset-bottom,0px) + 10px) calc(env(safe-area-inset-left,0px) + 10px);background:rgba(8,4,26,.68);color:#fff;font-family:var(--display,inherit);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;word-break:keep-all}',
    '#wbFx[hidden]{display:none}',
    'body:has(#wbFx:not([hidden])) #toast{z-index:95}',
    '#wbFx img{-webkit-user-drag:none;-webkit-touch-callout:none;pointer-events:none}',
    '#wbFx button{min-height:44px;margin:0;border:0;font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#wbFx button:disabled{opacity:.5;filter:saturate(.35);cursor:default}#wbFx button:not(:disabled):active{transform:translateY(1px) scale(.98)}',
    '#wbFx .wbcard{position:relative;width:min(100%,440px);max-height:100%;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;border-radius:22px;background:linear-gradient(180deg,rgba(40,24,96,.5),rgba(18,10,52,.72)),var(--nb-mn-neb-fill) 50% 35%/cover;background-color:#2a2160;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.3),inset 0 1.5px 0 rgba(255,255,255,.35),0 18px 48px rgba(10,5,40,.6)}',
    '#wbFx .wbcard::-webkit-scrollbar{display:none}',
    '#wbFx .wbhero{position:relative;height:156px;overflow:hidden;border-radius:22px 22px 0 0}',
    '#wbFx .wbbg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 12%}',
    '#wbFx .wbhero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,10,52,0) 38%,rgba(20,10,52,.88))}',
    '#wbFx .wbboss{position:absolute;z-index:1;right:3%;bottom:-8px;height:150px;width:auto;max-width:58%;object-fit:contain;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5))}',
    '#wbFx .wbhero.down .wbboss{filter:grayscale(.7) brightness(.6) drop-shadow(0 6px 10px rgba(0,0,0,.5));transform:rotate(-9deg) translateY(12px)}',
    '#wbFx .wbtitle{position:absolute;z-index:2;left:16px;right:34%;bottom:12px;display:flex;flex-direction:column;gap:2px;text-shadow:0 2px 5px rgba(10,5,40,.9)}',
    '#wbFx .wbtitle small{font-size:12.5px;color:#ffd9c2}#wbFx .wbtitle strong{font:400 23px/1.12 var(--display,inherit);color:#fff}',
    '#wbFx .wbdown{position:absolute;z-index:3;right:12px;top:12px;padding:4px 12px;border-radius:999px;background:#c23a52;color:#fff;font:400 15px var(--display,inherit);font-style:normal;transform:rotate(6deg);box-shadow:0 0 0 2px #ffd6d6}',
    '#wbFx .wbtabs{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:8px;padding:10px 12px;background:rgba(30,18,74,.93);box-shadow:0 1px 0 rgba(255,255,255,.14)}',
    '#wbFx .wbtl{flex:1;display:flex;gap:6px;min-width:0}',
    '#wbFx .wbtl button{flex:1;min-width:0;border-radius:12px;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.28);font-size:16px;color:#fff}',
    '#wbFx .wbtl button[aria-selected=true]{background:linear-gradient(160deg,rgba(255,214,120,.42),rgba(255,170,90,.24));box-shadow:inset 0 0 0 1.5px rgba(255,220,140,.8);text-shadow:0 1px 2px rgba(60,30,0,.5)}',
    '#wbFx .wbx{flex:none;width:44px;border-radius:50%;background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.3);font-size:26px;line-height:1;color:#fff}',
    '#wbFx .wbbody{padding:10px 12px 16px}',
    '#wbFx .wbtoday,#wbFx .wbcol{display:flex;flex-direction:column;gap:10px;min-width:0}',
    '#wbFx .wbbox{border-radius:16px;padding:12px 14px;background:' + GLASS + ';box-shadow:' + EDGE + '}',
    '#wbFx .wbhp-top{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:2px 8px;margin-bottom:8px}',
    '#wbFx .wbhp-top b{font-weight:400;font-size:16px}#wbFx .wbhp-top span{font-size:14px;color:#ffe39a}',
    '#wbFx .wbbar{position:relative;height:26px;border-radius:13px;background:rgba(8,4,24,.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);overflow:hidden}',
    '#wbFx .wbbar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#d8344f,#ff8a5a);box-shadow:0 0 10px rgba(255,110,90,.55);transition:width .4s ease-out}',
    '#wbFx .wbbar em{position:relative;display:block;text-align:center;font-style:normal;font-size:15px;line-height:26px;color:#fff;text-shadow:0 1px 2px #000}',
    '#wbFx .wbkilled{margin:8px 0 0;font-size:13.5px;line-height:1.45;color:#ffd6d6}',
    '#wbFx .wbfacts{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}',
    '#wbFx .wbfacts span{display:flex;flex-direction:column;gap:2px;min-width:0;padding:9px 12px;border-radius:14px;background:' + GLASS + ';box-shadow:' + EDGE + '}',
    '#wbFx .wbfacts small{font-size:12.5px;color:rgba(255,255,255,.78)}#wbFx .wbfacts b{font-weight:400;font-size:17px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#wbFx .wbgo{width:100%;min-height:58px;border-radius:16px;background:' + GOLD + ';box-shadow:' + GOLD_SH + ';color:#3a2507;font-size:21px}',
    '#wbFx .wbgo small{font-size:15px;opacity:.85}',
    '#wbFx .wbhint{margin:-3px 4px 0;text-align:center;font-size:12.5px;line-height:1.45;color:rgba(255,255,255,.82);text-shadow:0 1px 2px rgba(10,5,40,.7)}#wbFx .wbhint.strong{font-size:14px;color:#ffe39a}',
    '#wbFx .wbclaim{display:flex;align-items:center;gap:10px;padding:9px 10px 9px 14px;background:linear-gradient(160deg,rgba(255,214,120,.3),rgba(255,170,90,.14)),rgba(16,10,48,.45);box-shadow:inset 0 0 0 1.5px rgba(255,220,140,.75),0 5px 12px -7px rgba(10,5,40,.65)}',
    '#wbFx .wbcl-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:16px;color:#fff}#wbFx .wbcl-t small{font-size:12.5px;color:rgba(255,255,255,.82)}',
    '#wbFx .wbbtn{flex:none;padding:0 16px;border-radius:12px;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.3);font-size:15px;color:#fff}',
    '#wbFx .wbbtn.gold{background:' + GOLD + ';box-shadow:' + GOLD_SH + ';color:#3a2507}',
    '#wbFx .wbnote{margin:0;padding:10px 12px;border-radius:14px;background:rgba(14,18,48,.5);font-size:13.5px;line-height:1.5;color:#f3f4ff}',
    '#wbFx .wbsec h4{margin:2px 2px 7px;font:400 15px var(--display,inherit);color:#fff;text-shadow:0 1px 3px rgba(20,10,60,.7)}',
    '#wbFx .wbmates{display:flex;flex-wrap:wrap;gap:6px}',
    '#wbFx .wbm{display:inline-flex;align-items:baseline;gap:6px;max-width:100%;min-width:0;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1.5px rgba(255,214,120,.6);font-size:14px}',
    '#wbFx .wbm b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:400;color:#ffe39a}#wbFx .wbm small{flex:none;font-size:12px;color:rgba(255,255,255,.78)}',
    '#wbFx .wbm.virt{box-shadow:inset 0 0 0 1.5px rgba(140,200,255,.6)}#wbFx .wbm.virt b{color:#bfe3ff}',
    '#wbFx .wbnews{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}',
    '#wbFx .wbnews li{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-size:14px}',
    '#wbFx .wbnews li>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#wbFx .wbnews b{font-weight:400;color:#ffe39a}#wbFx .wbnews em{font-style:normal;color:#fff}',
    '#wbFx .wbnews small{flex:none;font-size:12px;color:rgba(255,255,255,.68)}',
    '#wbFx .wbmsg{text-align:center}#wbFx .wbmsg p{margin:0 0 8px;font-size:15px;line-height:1.5}#wbFx .wbmsg p:only-child{margin:0}#wbFx .wbmsg small{font-size:12.5px;color:rgba(255,255,255,.8)}',
    // 순위 (js/rank-ui.js 줄 모양을 창 안에서도: 줄 바탕만 유리로, 내 줄은 아래에 붙어 있게)
    '#wbFx .list{display:flex;flex-direction:column}',
    '#wbFx .row{display:flex;align-items:center;gap:10px;border:0;border-radius:14px;color:#fff;background:' + GLASS + ';box-shadow:' + EDGE + '}',
    '#wbFx .row .info{flex:1;min-width:0}#wbFx .row .name{font:400 16px var(--display,inherit);color:#fff;text-shadow:0 1px 2px rgba(20,10,60,.6)}',
    '#wbFx .rkmine{position:sticky;bottom:-8px;z-index:1;margin:0 -12px;padding:14px 12px 16px;background:linear-gradient(180deg,rgba(22,12,58,0),rgba(22,12,58,.92) 40%,rgba(22,12,58,.92) calc(100% - 8px),rgba(22,12,58,0))}',
    '#wbFx .rkmine .row{background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.08)),rgba(34,20,84,.97)}',
    '#wbFx .subh{margin:14px 2px 6px;font:400 15px var(--display,inherit);color:#fff;text-shadow:0 1px 3px rgba(20,10,60,.7)}',
    '#wbFx .rkstate .wbbtn{margin-top:10px}',
    // 가로 화면 (아이폰): 창을 넓게·그림을 낮게, 오늘의 보스는 두 칸 — 창 안에서 스크롤 (잘림 없음)
    '@media (orientation:landscape) and (max-height:540px){#wbFx .wbcard{width:min(100%,720px)}#wbFx .wbhero{height:80px}#wbFx .wbboss{height:96px;bottom:-16px}' +
      '#wbFx .wbtitle{bottom:7px}#wbFx .wbtitle strong{font-size:20px}#wbFx .wbtabs{padding:6px 12px}#wbFx .wbbody{padding-top:8px}#wbFx .wbgo{min-height:50px}' +
      '#wbFx .wbhp{padding:9px 12px}#wbFx .wbhp-top{margin-bottom:6px}#wbFx .wbbar{height:22px}#wbFx .wbbar em{line-height:22px}#wbFx .wbfacts span{padding:6px 12px}' +
      '#wbFx .wbtoday{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:10px}}',
    // 겨울 테마 (js/winter-css.js와 같은 얼음빛 남색)
    'html.tw #wbFx{background:rgba(4,12,34,.68)}',
    'html.tw #wbFx .wbcard{background:linear-gradient(180deg,rgba(18,44,100,.48),rgba(8,24,60,.72)),var(--nb-mn-neb-fill) 50% 35%/cover;background-color:#16305e;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.3),inset 0 1.5px 0 rgba(255,255,255,.35),0 18px 48px rgba(6,16,44,.6)}',
    'html.tw #wbFx .wbtabs{background:rgba(12,32,76,.93)}html.tw #wbFx .wbhero::after{background:linear-gradient(180deg,rgba(8,24,60,0) 38%,rgba(8,24,60,.88))}',
    'html.tw #wbFx :is(.wbbox,.wbfacts span,.row){background:' + GLASS_W + '}',
    'html.tw #wbFx .wbclaim{background:linear-gradient(160deg,rgba(255,214,120,.3),rgba(255,170,90,.14)),rgba(8,24,60,.45)}',
    'html.tw #wbFx .rkmine{background:linear-gradient(180deg,rgba(8,24,60,0),rgba(8,24,60,.92) 40%,rgba(8,24,60,.92) calc(100% - 8px),rgba(8,24,60,0))}html.tw #wbFx .rkmine .row{background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.08)),rgba(14,38,88,.97)}',
    '@media (prefers-reduced-motion:reduce){#wbFx *,.wbc *{transition:none!important;animation:none!important}}'
  ].join('\n');
  function css() {
    var d = DOC();
    if (!d || d.getElementById('wb-css')) return;
    var s = d.createElement('style'); s.id = 'wb-css'; s.textContent = WB_CSS; d.head.appendChild(s);
  }

  return { wbCard: wbCard, wbCardHtml: wbCardHtml, wbOpen: wbOpen, wbClose: wbClose, wbIsOpen: wbIsOpen, wbHtml: wbHtml, wbBoardHtml: wbBoardHtml,
    wbClaim: wbClaim, wbHidden: wbHidden, wbOnState: wbOnState, wbDayWord: wbDayWord, WB_CSS: WB_CSS, WB_CLAIM_SAY: WB_CLAIM_SAY };
});

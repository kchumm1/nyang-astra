(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  // 서버 점검 (2026-11-24, 형: 실제로 서버 점검이 있어서 사람들이 접속 못 하게 하려면)
  // The operator page turns the 점검 switch on (Supabase private.maintenance). The game asks public.maint_status when it
  // opens, about once a minute and when it comes back on screen. While 점검 is on it saves once, stops the game loop
  // (js/main.js frame) and covers everything, the login screen too, with the 점검 중 screen. When the end time comes (or
  // the switch goes off) the page reloads, so the game starts again from what is stored and the usual 돌아왔어요 comes.
  // The Edge Functions refuse with 'maint' meanwhile (supabase/functions/_shared/account-access.ts), so going around
  // this screen gives nothing. Operator accounts (kind ops, e.g. nyangops) come back exempt and play on.
  // From 30 minutes before the start a small band says when it starts. No line = nothing changes (the game plays on).
  // Local test: ?maintdemo=1 (on) · ?maintdemo=soon shows the screen/band with made-up times, without the server.
  var BASE = 'https://ifqlrmenlyzmxojwspya.supabase.co';
  var URL = BASE + '/rest/v1/rpc/maint_status';
  var ANON = 'sb_publishable_SOyPUpNNkACwLWJbUX-H_A_p-Y-Iwbe';
  var SOON = 30 * 60 * 1000, EVERY = 60 * 1000, WHILE_ON = 30 * 1000, TIMEOUT = 15 * 1000;
  // 점검 화면 그림 (2026-12-10, 형이 GPT로 만든 시안 하나로 통일 — 겨울 작업실에서 정찰대 냥법사가 톱니를 고침).
  // 그림에는 빈 유리 패널(왕관·고양이 귀 제목 띠, 시간 칸, 알약, 버튼)까지 그려져 있고 글자는 그 자리에 얹음.
  // 그림 1344×756 안의 패널 자리: x 85~698, y 36~712. 세로 화면은 패널 쪽(x 70~710)을 위에, 냥이 쪽(x 705~, 패널 테두리 빼고)을 아래에 따로 깖.
  // 원본: art-src/ai-review/2026-12-10-maint-screen/ (1-mockup 형 시안, 2-empty 글자 뺀 판)
  var BG = 'art/maint-bg.webp';

  function later(f, wait) { var id = setTimeout(f, wait); if (id && id.unref) id.unref(); return id; }   // node tests end without waiting
  function ms(t) { var v = t ? Date.parse(t) : NaN; return isFinite(v) ? v : null; }
  // what the game does with an answer: off · soon (band) · on (screen) · exempt (operator, plays on)
  function maintMode(s, now) {
    if (!s || typeof s !== 'object') return 'off';
    var start = ms(s.starts_at), end = ms(s.ends_at);
    if (end !== null && now >= end) return 'off';
    // the server gives a start time only while the switch is on: a start that has come since the answer is 점검 now
    if (s.on || (start !== null && now >= start)) return s.exempt ? 'exempt' : 'on';
    if (start !== null && start > now && start - now <= SOON) return s.exempt ? 'exempt' : 'soon';
    return 'off';
  }
  // 「11월 25일 (화) 오전 6:00」 in Korean time, whatever the phone's own zone
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function maintWhen(t) {
    if (t === null || t === undefined) return '';
    var d = new Date(t + 9 * 3600 * 1000);   // KST has no summer time
    var h = d.getUTCHours(), m = d.getUTCMinutes();
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 (' + DAYS[d.getUTCDay()] + ') ' + (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m;
  }
  // 「1시간 23분 남았어요」
  function maintLeft(left) {
    if (!(left > 0)) return '곧 끝나요';
    var mins = Math.ceil(left / 60000), h = Math.floor(mins / 60), m = mins % 60;
    if (h >= 24) return Math.floor(h / 24) + '일 ' + (h % 24) + '시간 남았어요';
    return (h ? h + '시간 ' : '') + (h && !m ? '' : m + '분 ') + '남았어요';
  }

  var CSS = '#cwMaint{position:fixed;inset:0;z-index:100100;overflow:hidden;overscroll-behavior:contain;background:#1b2035;color:#3a3450;'
    + 'font-family:"Jua","Noto Sans KR","Apple SD Gothic Neo",system-ui,sans-serif;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}'
    + '#cwMaint *{box-sizing:border-box}'
    + '#cwMaint .mt-blur{position:absolute;inset:-40px;background:url(' + BG + ') 62% 50%/cover no-repeat;filter:blur(18px) brightness(.62)}'
    + '#cwMaint .mt-stage{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(100vw,177.78vh);width:min(100vw,177.78dvh);aspect-ratio:1344/756;background:url(' + BG + ') 0 0/100% 100% no-repeat}'
    + '#cwMaint .mt-cat{display:none}'
    + '#cwMaint .mt-top{position:absolute;inset:0}'
    + '#cwMaint .mt-panel{position:absolute;left:6.3244%;top:4.7619%;width:45.6101%;height:89.418%;container-type:inline-size}'
    // 세로: 위에 패널 쪽(그림 x 70~710), 아래에 냥이 쪽 — 둘을 붙여 가운데, 화면이 짧으면 패널은 맨 위·냥이는 아래쪽 12%까지만 잘리게 패널 뒤로 올라감
    + '@media (max-aspect-ratio:1/1){#cwMaint .mt-stage{top:0;bottom:0;transform:translateX(-50%);width:min(100vw,560px);aspect-ratio:auto;background:none;--w:min(100vw,560px);--h1:calc(var(--w)*1.18125);--h2:calc(var(--w)*1.1831);--ov:calc(var(--w)*.17);--t1:max(env(safe-area-inset-top,0px),calc((100% - var(--h1) - var(--h2) + var(--ov))/2))}'
    + '#cwMaint .mt-cat{display:block;position:absolute;left:0;width:100%;top:min(calc(var(--t1) + var(--h1) - var(--ov)),calc(100% - var(--h2)*.88));aspect-ratio:639/756;background:url(' + BG + ') 100% 0/210.33% 100% no-repeat;'
    + '-webkit-mask-image:linear-gradient(transparent,#000 22%);mask-image:linear-gradient(transparent,#000 22%)}'
    + '#cwMaint .mt-top{position:absolute;inset:auto;left:0;top:var(--t1);z-index:1;width:100%;aspect-ratio:640/756;background:url(' + BG + ') 9.943% 0/210% 100% no-repeat;'
    + '-webkit-mask-image:linear-gradient(#000 95%,transparent);mask-image:linear-gradient(#000 95%,transparent)}'
    + '#cwMaint .mt-panel{left:2.3438%;width:95.7813%}}'
    + '#cwMaint .mt-panel>*{position:absolute;left:6%;width:88%;margin:0;display:flex;align-items:center;justify-content:center;text-align:center;word-break:keep-all}'
    + '#cwMaint .mt-panel h1{left:22.8%;width:54.4%;top:13.2%;height:13.2%;font:400 7.4cqw/1.1 "Jua","Noto Sans KR",system-ui,sans-serif;color:#fff6df;letter-spacing:.02em;'
    + 'text-shadow:.3cqw .3cqw 0 #6b3f1b,-.3cqw .3cqw 0 #6b3f1b,.3cqw -.3cqw 0 #6b3f1b,-.3cqw -.3cqw 0 #6b3f1b,0 .42cqw 0 #6b3f1b,.42cqw 0 0 #6b3f1b,-.42cqw 0 0 #6b3f1b,0 -.42cqw 0 #6b3f1b,0 1cqw 1.4cqw rgba(60,30,10,.45)}'
    + '#cwMaint .mt-msg{top:28.6%;height:17%;font:700 max(12.5px,2.75cqw)/1.6 "Noto Sans KR","Apple SD Gothic Neo",system-ui,sans-serif;color:#383250;white-space:pre-line;overflow:hidden}'
    + '#cwMaint .mt-lab{top:47.6%;height:4.6%;font:700 max(12px,2.75cqw)/1.2 "Noto Sans KR",system-ui,sans-serif;color:#3d3852}'
    + '#cwMaint .mt-end{top:53%;height:8%;font:800 max(15px,4.6cqw)/1.2 "Noto Sans KR","Apple SD Gothic Neo",system-ui,sans-serif;color:#26253a;letter-spacing:-.01em;white-space:nowrap}'
    + '#cwMaint .mt-left{left:33.93%;width:32.14%;top:63.17%;height:5.92%;font:700 max(11.5px,2.7cqw)/1 "Noto Sans KR",system-ui,sans-serif;color:#fffaf0;text-shadow:0 1px 1px rgba(90,50,10,.55);white-space:nowrap}'
    + '#cwMaint .mt-retry{left:29.36%;width:40.78%;top:75%;height:10.36%;padding:0;border:0;border-radius:2cqw;background:url(' + BG + ') 24.223% 79.155%/537.6% 1080% no-repeat;'
    + 'font:400 max(16px,4.3cqw)/1 "Jua","Noto Sans KR",system-ui,sans-serif;color:#fffaf0;text-shadow:.22cqw .22cqw 0 #8a4f12,-.22cqw .22cqw 0 #8a4f12,.22cqw -.22cqw 0 #8a4f12,-.22cqw -.22cqw 0 #8a4f12,0 .5cqw .6cqw rgba(90,45,5,.5);'
    + 'cursor:pointer;-webkit-appearance:none;appearance:none;touch-action:manipulation}'
    + '#cwMaint .mt-retry:active{filter:brightness(.86)}#cwMaint .mt-retry[disabled]{filter:saturate(.6) brightness(.95)}'
    + '#cwMaint .mt-note{top:86%;height:9.4%;white-space:pre-line;font:500 max(11px,2.4cqw)/1.55 "Noto Sans KR",system-ui,sans-serif;color:#4a4560}'
    + '#cwMaintSoon{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);transform:translateX(-50%);z-index:99990;max-width:calc(100vw - 24px);padding:7px 14px;border-radius:999px;'
    + 'background:rgba(28,30,70,.86);border:1px solid rgba(255,226,160,.45);color:#ffe7a8;font:400 13px/1.35 "Jua","Noto Sans KR",system-ui,sans-serif;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'
    + 'pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}'
    + '#cwMaint [hidden],#cwMaintSoon[hidden]{display:none!important}';

  function createMaint(o) {
    o = o || {};
    var doc = o.doc || root.document, fetchFn = o.fetch, now = o.now || function () { return Date.now(); };
    var last = null, skew = 0, mode = 'off', busy = false, endTimer = null, shown = false, bandAt = -Infinity;
    function css() { if (doc && !doc.getElementById('cwMaintCss')) { var st = doc.createElement('style'); st.id = 'cwMaintCss'; st.textContent = CSS; doc.head.appendChild(st); } }
    function serverNow() { return now() + skew; }
    function ask(token) {
      var h = { 'content-type': 'application/json', apikey: ANON };
      if (token) h.Authorization = 'Bearer ' + token;
      var opts = { method: 'POST', headers: h, body: '{}' }, id = null;
      if (typeof AbortController !== 'undefined') { var ac = new AbortController(); opts.signal = ac.signal; id = later(function () { ac.abort(); }, TIMEOUT); }
      return Promise.resolve().then(function () { return fetchFn(URL, opts); })
        .then(function (r) { if (id) clearTimeout(id); return r.ok ? r.json() : { http: r.status }; }, function () { if (id) clearTimeout(id); return null; });
    }
    function check() {
      if (o.demo) { apply(o.demo()); return Promise.resolve(mode); }
      if (!fetchFn || busy) return Promise.resolve(mode);
      busy = true;
      var tok = o.token ? Promise.resolve().then(o.token).catch(function () { return null; }) : Promise.resolve(null);
      return tok.then(function (t) {
        return ask(t).then(function (j) { return j && j.http === 401 && t ? ask(null) : j; });   // an old login token: ask as anyone
      }).then(function (j) {
        busy = false;
        if (j && typeof j === 'object' && !j.http && typeof j.on === 'boolean') apply(j);   // no line / trouble: nothing changes
        return mode;
      }, function () { busy = false; return mode; });
    }
    function apply(j) {
      last = j;
      var sn = ms(j.now); if (sn !== null) skew = sn - now();
      var was = mode; mode = maintMode(j, serverNow());
      if (mode === 'on') showScreen(); else if (shown) { endNow(); return; }
      soonBand(mode === 'soon');
      if (endTimer) { clearTimeout(endTimer); endTimer = null; }
      // the exact start (band → screen) or end (screen → reload) without waiting for the next minute
      var at = mode === 'on' ? ms(j.ends_at) : mode === 'soon' ? ms(j.starts_at) : null;
      if (at !== null) { var wait = at - serverNow() + 1500; if (wait < 2147483000) endTimer = later(function () { endTimer = null; if (o.demo) { if (mode === 'on') endNow(); else { mode = 'on'; showScreen(); soonBand(false); } } else check(); }, Math.max(1000, wait)); }
      if (was !== mode && o.onMode) o.onMode(mode);
    }
    function endNow() { mode = 'off'; if (o.onEnd) o.onEnd(); }
    function soonBand(on) {
      if (!doc) return;
      var el = doc.getElementById('cwMaintSoon');
      if (!on) { if (el) el.hidden = true; return; }
      css();
      if (!el) { el = doc.createElement('div'); el.id = 'cwMaintSoon'; el.setAttribute('role', 'status'); el.hidden = true; doc.body.appendChild(el); }
      // 위쪽 정보 칸을 가리지 않게: 8초 보였다가 사라지고, 5분마다 다시
      if (!el.hidden || now() - bandAt < 5 * 60000) return;
      bandAt = now(); el.hidden = false; later(function () { el.hidden = true; }, 8000);
      el.textContent ='🛠️ ' + maintWhen(ms(last.starts_at)).replace(/^\d+월 \d+일 \(.\) /, '') + '부터 서버 점검';
    }
    function showScreen() {
      if (!doc || !doc.body) return;
      css();
      var el = doc.getElementById('cwMaint');
      if (!shown) {
        shown = true;
        if (o.onStart) { try { o.onStart(); } catch (e) { /* the screen still comes */ } }
        el = doc.createElement('div'); el.id = 'cwMaint'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cwMaintT');
        el.innerHTML = '<div class="mt-blur"></div><div class="mt-stage"><div class="mt-cat"></div><div class="mt-top"><div class="mt-panel">'
          + '<h1 id="cwMaintT">서버 점검 중</h1><p class="mt-msg"></p><div class="mt-lab">끝나는 시간</div><div class="mt-end"></div><div class="mt-left"></div>'
          + '<button type="button" class="mt-retry">다시 확인하기</button><div class="mt-note">점검이 끝나면 저절로 게임이 다시 열려요.\n진행은 이 기기에 안전하게 저장돼 있어요.</div></div></div></div>';
        // 꾸욱 눌러도 그림 메뉴·글자 잡힘 없이 (아이폰 미리보기·갤럭시 이미지 메뉴)
        ['contextmenu', 'selectstart', 'dragstart'].forEach(function (k) { el.addEventListener(k, function (e) { e.preventDefault(); }); });
        var btn = el.querySelector('.mt-retry');
        btn.addEventListener('click', function () {
          btn.disabled = true; btn.textContent = '확인 중…';
          check().then(function () { setTimeout(function () { btn.disabled = false; btn.textContent = '다시 확인하기'; }, 800); });
        });
        doc.body.appendChild(el);
        tick();
      }
      paint(el);
    }
    function paint(el) {
      if (!el || !last) return;
      el.querySelector('.mt-msg').textContent = String(last.message || '').trim() || '더 좋은 냥법사를 위해 서버를 손보고 있어요.\n잠시만 기다려 주세요!';
      var end = ms(last.ends_at);
      // 그림에 시간 칸이 그려져 있으니 끝 시간이 없어도 칸은 채움
      el.querySelector('.mt-end').textContent = end === null ? '끝나면 바로 열려요' : maintWhen(end);
      el.querySelector('.mt-left').textContent = end === null ? '조금만 기다려요' : maintLeft(end - serverNow());
    }
    function tick() { if (mode !== 'on') return; paint(doc.getElementById('cwMaint')); later(tick, 15000); }
    // → the first answer (the update screen's 「서버 접속」 waits on it, js/update-screen.js CW.bootWait)
    function start() {
      var first = check();
      // every 30 s while the screen is up, every minute otherwise
      var n = 0;
      setInterval(function () { n++; if ((!doc || !doc.hidden) && (mode === 'on' || n % (EVERY / WHILE_ON) === 0)) check(); }, WHILE_ON);
      if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', function () { if (!doc.hidden) check(); });
      return first;
    }
    return { start: start, check: check, on: function () { return mode === 'on'; }, mode: function () { return mode; }, last: function () { return last; } };
  }

  // ?maintdemo=1 · ?maintdemo=soon: made-up times, for looking at the screen (no server)
  function maintDemo(q, now0) {
    var t0 = now0 || Date.now();
    if (q === 'soon') return function () { return { on: false, starts_at: new Date(t0 + 20 * 60000).toISOString(), ends_at: new Date(t0 + 140 * 60000).toISOString(), message: '', now: new Date().toISOString(), exempt: false }; };
    return function () { return { on: true, starts_at: new Date(t0 - 10 * 60000).toISOString(), ends_at: new Date(t0 + 83 * 60000).toISOString(), message: '', now: new Date().toISOString(), exempt: false }; };
  }

  return { createMaint: createMaint, maintMode: maintMode, maintWhen: maintWhen, maintLeft: maintLeft, maintDemo: maintDemo, MAINT_URL: URL };
});

// 접속 화면 G 「달이 차오르면」 (2026-12-06, 형이 시안 4에서 고름: dev/boot-mockups-4.html): the screen the game opens with.
// A paper-cut night village: behind the cat on the roof the full moon brightens as the opening goes on (and blazes at the end), and each step that ends
// lights one more window. The five steps are things that really happen:
//   버전 확인  the top page asks the site for a new version (window.CWBoot, the head script of tools/build-site.cjs)
//   내려받기   a new version: only the changed files, bytes counted as they come (phase patch), or the offline worker's own
//             install (phase sw: its 'dl' messages). Nothing new: the game's own files loading on this page
//   적용       the new files put in place and the page restarted once (phase apply → restart; after the restart this
//             screen goes on from here: sessionStorage cwBoot), then the game getting ready (GAME.isReady)
//   서버 접속   the server's first answer (js/maint.js, CW.bootWait('server', …) in main.js)
//   로그인     this device's id claimed (js/login-gate.js opening), or the login screen over this one (CW.updateHold)
// then 「준비됐어요 · ○○ 님, 어서 오세요」 and 모험 시작. A step that hears nothing in a few seconds goes on (play offline).
// Skipped inside a frame other than the game's own (the test and screenshot pages) and with ?noupdate.
// Until 모험 시작, CW.afterStart(fn) holds back what would cover the main screen (the 돌아왔어요 popup).
(function (root) {
  var CW = root.CW = root.CW || {};
  var el = document.getElementById('cwUpdate');
  var waiting = [], started = false;
  CW.afterStart = function (fn) { if (started) fn(); else waiting.push(fn); };
  function start() {
    if (started) return; started = true;
    var list = waiting; waiting = [];
    list.forEach(function (fn) { try { fn(); } catch (e) { setTimeout(function () { throw e; }); } });
  }
  var skip = !el || (root !== root.top && !root.CWPlayViewport) || /[?&]noupdate\b/.test(location.search);
  function take(k) { try { var v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch (e) { return null; } }
  // 로그인 창 자리 (2026-11-24, 형: 업데이트 창 → 다 받으면 로그인 창 → 로그인하면 모험 시작 없이 바로 게임):
  //   CW.updateHold(fn)  js/login-gate.js: at the 로그인 step fn (the login screen) opens over this one, instead of 모험 시작.
  //                      false when there is no update screen (the caller then opens it at once)
  //   cwAutoStart        set by the login just before its reload: the next opening goes in by itself once it is ready
  var holds = [], held = false, atLogin = false;
  var autoStart = take('cwAutoStart') === '1';
  CW.updateHold = function (fn) { if (skip) return false; held = true; if (atLogin) fn(); else holds.push(fn); return true; };
  // CW.bootWait(name, promise): main.js hands over what 「서버 접속」('server') and 「로그인」('login') wait on
  var waits = {};
  CW.bootWait = function (name, p) {
    if (skip) return;
    var w = waits[name] = { done: true, v: 'skip' };
    if (p && typeof p.then === 'function') {
      w.done = false; w.v = null;
      p.then(function (v) { w.done = true; w.v = v; }, function () { w.done = true; w.v = 'none'; });
    }
  };
  if (skip) { if (el) el.parentNode.removeChild(el); start(); return; }

  var $ = function (id) { return document.getElementById(id); };
  var html = document.documentElement;
  html.classList.add('cw-booting');   // the login screen lets the night village show through (index.html)
  var still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the top page's version check (absent on a local server: then nothing is new)
  var boot = null;
  try { boot = root.CWBoot || (root.parent !== root && root.parent.CWBoot) || null; } catch (e) {}
  // the opening before the top page restarted into the new version: this one goes on from 적용
  var cont = null;
  try { var c = JSON.parse(take('cwBoot') || 'null'); if (c && c.kind === 'update' && Date.now() - (+c.t || 0) < 180000) cont = c; } catch (e) {}
  take('cwJustUpdated');   // the mark for update screens from before 2026-12-06

  var veil = $('gbMoonV'), halo = $('gbHalo'), ret = $('gbRet'), num = $('gbN'), bar = $('gbPct');
  var rows = [].slice.call($('gbSteps').children), wins = [].slice.call($('gbWins').children);
  var st = $('gbSt'), got = $('gbGot'), eta = $('gbEta'), tip = $('gbTip'), ver = $('gbVer'), net = $('gbNet'), go = $('gbGo');

  // 움직이는 층(#gbFx·달 층 .gb-mfx): 그림(시안 좌표 1184×860, 2026-12-10)과 같은 자리·크기로 맞춤. 움직임은
  // 이 층들의 CSS transform·opacity라 GPU 합성 스레드가 돌려서, 게임 본체를 준비하느라 바빠도 안 끊김.
  // 그림 자리: 세로(data-lay p)는 달·냥이가 있는 가운데 700폭에 위로 하늘을 더 두어 제목 자리, 가로(l)는 시안 한 장 그대로 —
  // 시안보다 넓은 화면은 꽉 채움(위쪽은 남기고 아래 지붕을 조금 자름), 좁은 화면은 다 보이게(위에 하늘)
  (function () {
    var fx = document.getElementById('gbFx'), svg = fx && fx.parentNode && fx.parentNode.querySelector('svg');
    if (!fx || !svg || !svg.getScreenCTM) return;
    var layers = [].slice.call(fx.parentNode.querySelectorAll('.gb-fx'));
    var lay = '';
    function layout() {
      var r = fx.parentNode.getBoundingClientRect(); if (!r.width || !r.height) return;
      var k = r.width / r.height, l = k < 1 ? 'p' : 'l';
      var vb = l === 'p' ? '242 -250 700 1110' : '0 0 1184 860';
      var pa = l === 'p' ? 'xMidYMax meet' : k >= 1184 / 860 ? 'xMidYMin slice' : 'xMidYMax meet';
      if (svg.getAttribute('viewBox') !== vb) svg.setAttribute('viewBox', vb);
      if (svg.getAttribute('preserveAspectRatio') !== pa) svg.setAttribute('preserveAspectRatio', pa);
      if (lay !== l) { lay = l; el.setAttribute('data-lay', l); }
    }
    function fit() {
      layout();
      var m = svg.getScreenCTM(); if (!m || !m.a) return;
      var r = fx.parentNode.getBoundingClientRect();
      var t = 'translate(' + (m.e - r.left).toFixed(2) + 'px,' + (m.f - r.top).toFixed(2) + 'px) scale(' + m.a.toFixed(5) + ')';
      layers.forEach(function (l) { l.style.transform = t; });
    }
    fit();
    root.addEventListener('resize', fit);
    root.addEventListener('orientationchange', function () { setTimeout(fit, 300); });
    if (root.ResizeObserver) new root.ResizeObserver(fit).observe(fx.parentNode);
  })();

  // how much of the moon each step fills (the download is most of the wait when there is one)
  var SHARE = [0.08, 0.58, 0.14, 0.1, 0.1];
  var t0 = Date.now(), step = 0, stepT = t0, mode = cont ? 'after' : 'check', view = 'load', gone = false;
  var shown = 0, lastN = -1, animating = false, line = '', failed = false;
  var netState = '', swInfo = null;   // the worker's version, asked when the top page could not tell it
  var dl = null, dlT = t0, patchT = 0, patchB = 0, lastB = -1, lastBT = t0;

  // the moon is always full (2026-12-08, 형: 채워지는 거 말고 그냥 채워져 있는 달, 완료되면 엄청 밝게): a blue veil over it
  // thins as the opening goes on (opacity .62 → .08) and the halo grows; at 준비됐어요 the CSS (is-ready) makes it glow white
  // and burst. Set straight to where the opening is going and eased by a CSS transition on the compositor, so it keeps
  // brightening smoothly while the game is being made ready on the main thread
  var moonK = -1;
  function paintMoon(p) {
    var k = Math.max(0, Math.min(1, p));
    if (k <= moonK + 0.004) return;
    moonK = k;
    veil.style.opacity = (0.62 - 0.54 * k).toFixed(3);
    halo.style.opacity = (0.3 + 0.55 * k).toFixed(3);
    // 달 위 조준경(2026-12-09 저격 냥이, 12-10 시안): 진행만큼 좁혀지며 또렷해짐(1.3배 → 그림 속 조준경에 딱 겹침)
    if (ret) { ret.style.transform = 'scale(' + (1.3 - 0.3 * k).toFixed(3) + ')'; ret.style.opacity = (0.4 + 0.5 * k).toFixed(3); }
  }
  function paint() {
    paintMoon(goal());
    var n = Math.floor(shown * 100 + 1e-6);
    if (n !== lastN) { lastN = n; num.textContent = n; bar.setAttribute('aria-valuenow', String(n)); }
  }
  // the moon moves smoothly toward where the opening really is, never backwards
  function goal() {
    if (view === 'ready') return 1;
    var p = 0; for (var i = 0; i < step && i < 5; i++) p += SHARE[i];
    return step >= 5 ? 1 : Math.min(1, p + SHARE[step] * Math.max(0, Math.min(1, part())));
  }
  // the number follows by time, not by frames (frames are few while the game is being made ready), about as fast as
  // the moon's 1.2 s ease-out
  var animT = 0;
  function animate() { if (!animating) { animating = true; animT = Date.now(); requestAnimationFrame(anim); } }
  function anim() {
    var t = goal(), now = Date.now(), dt = Math.min(1, (now - animT) / 1000); animT = now;
    if (t - shown < 0.001) { if (t > shown) { shown = t; paint(); } animating = false; return; }
    shown = Math.min(t, shown + Math.max((t - shown) * (still ? 1 : 1 - Math.exp(-dt / 0.35)), 0.002));
    paint(); requestAnimationFrame(anim);
  }
  // a step with nothing to count creeps toward 90% of its share while it waits
  function creep(tau) { return 0.9 * (1 - Math.exp(-(Date.now() - stepT) / tau)); }
  function part() {
    if (step === 1 && mode === 'patch' && boot) return boot.size ? boot.bytes / boot.size : boot.files ? boot.done / boot.files : creep(1500);
    if (step === 1 && mode === 'sw' && dl) return dl.size ? dl.bytes / dl.size : dl.done / dl.total;
    if (step === 2 && mode === 'patch' && boot) return boot.phase === 'restart' ? 0.9 : 0.5;
    return creep(step === 1 ? 2500 : 1200);
  }

  function marks() {
    for (var i = 0; i < 5; i++) {
      var s = i < step ? 'ok' : i === step ? 'on' : '';
      if (rows[i].className !== s) { rows[i].className = s; if (s === 'on') rows[i].setAttribute('aria-current', 'step'); else rows[i].removeAttribute('aria-current'); }
      var w = i < step ? 'gb-w on' : i === step ? 'gb-w cur' : 'gb-w';
      if (wins[i].getAttribute('class') !== w) wins[i].setAttribute('class', w);
    }
  }
  function size(b) { return b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB'; }
  function left(sec) { return sec < 1.5 ? '곧 끝나요' : sec < 60 ? '약 ' + Math.ceil(sec) + '초 남음' : '약 ' + Math.ceil(sec / 60) + '분 남음'; }
  function setText(node, s) { if (node.textContent !== s) node.textContent = s; }
  function words() {
    var ph = boot && boot.phase, s;
    if (step === 0) s = '새 판이 있는지 보고 있어요';
    else if (step === 1) s = mode === 'patch' || mode === 'sw' ? '새 판을 받고 있어요' : failed ? '새 판은 다음에 받고, 지금 판으로 열어요' : '게임 자료를 불러오고 있어요';
    else if (step === 2) s = mode === 'patch' ? (ph === 'restart' ? '새 판으로 다시 여는 중이에요' : '새 판을 적용하고 있어요') : mode === 'sw' ? '새 판을 적용하고 있어요' : mode === 'after' ? '새 판을 적용했어요. 모험을 준비해요' : '모험을 준비하고 있어요';
    else if (step === 3) s = '서버에 접속하고 있어요';
    else s = held ? '로그인해 주세요' : '로그인을 확인하고 있어요';
    setText(st, s);
    // 받은 양 / 전체, 남은 시간 (the download only)
    var a = '', b = '', files = '';
    if (step === 1 && mode === 'patch' && boot) {
      if (boot.size) {
        a = '<b>' + size(boot.bytes) + '</b> / ' + size(boot.size);
        if (!patchT && boot.bytes > 0) { patchT = Date.now(); patchB = boot.bytes; }
        var sec = (Date.now() - patchT) / 1000, rate = sec > 0.7 ? (boot.bytes - patchB) / sec : 0;
        if (rate > 0) b = left((boot.size - boot.bytes) / rate);
      }
      files = '파일 ' + boot.done + ' / ' + boot.files;
    } else if (step === 1 && mode === 'sw' && dl) {
      if (dl.size) a = '<b>' + size(dl.bytes) + '</b> / ' + size(dl.size);
      files = '파일 ' + dl.done + ' / ' + dl.total;
    }
    if (got.innerHTML !== a) got.innerHTML = a;
    setText(eta, b);
    // 판 번호 · 서버
    var v = (boot && boot.ver) || (cont && cont.ver) || (swInfo && swInfo.ver) || '';
    var day = (boot && boot.ver && boot.built) || (!(boot && boot.ver) && cont && cont.built) || (swInfo && swInfo.built) || '';
    setText(ver, v ? '판 ' + (day ? day + ' (' + v.slice(0, 7) + ')' : v.slice(0, 7)) : '');
    var n = files || (netState === 'ok' ? '서버 연결됨' : netState === 'off' ? '오프라인' : '');
    setText(net, n); net.className = n === '서버 연결됨' ? 'on' : '';
  }
  function setView(v) { view = v; el.setAttribute('data-view', v); }
  function next() { step++; stepT = Date.now(); }

  // ---- the steps, in order: one step a tick at most, so the windows light one by one ----
  function verdict() {
    if (cont) return 'after';
    if (!boot) return Date.now() - t0 > 400 ? 'none' : null;   // a local server: nothing to look for
    var ph = boot.phase;
    if (ph === 'check') return Date.now() - t0 > 8000 ? 'none' : null;   // the top page says offline at 6 s itself
    if (ph === 'patch' || ph === 'apply' || ph === 'restart') return 'patch';
    if (ph === 'sw') return 'sw';
    if (ph === 'offline') netState = 'off';
    if (ph === 'fail') failed = true;
    return 'none';
  }
  var loaded = document.readyState === 'complete';
  root.addEventListener('load', function () { loaded = true; });
  function gameReady() { return !!(root.GAME && root.GAME.isReady && root.GAME.isReady()); }
  function tick() {
    if (gone || view !== 'load') return;
    var now = Date.now(), ph = boot && boot.phase;
    // a new version found while this screen is still up (the top page looks again every minute): back to 내려받기
    if (step > 0 && mode !== 'patch' && (ph === 'patch' || ph === 'apply' || ph === 'restart')) { mode = 'patch'; step = 1; stepT = now; }
    if (mode === 'patch' && ph === 'fail') { mode = 'none'; failed = true; }
    // a download that stops (the line went away) or a worker that never takes over: the version on the phone opens
    if (mode === 'patch' && boot) { if (boot.bytes !== lastB || ph !== 'patch') { lastB = boot.bytes; lastBT = now; } else if (now - lastBT > 30000) { mode = 'none'; failed = true; } }
    if (mode === 'sw' && now - dlT > 20000) mode = 'none';
    if (now - stepT >= 250) {
      if (step === 0) { var v = verdict(); if (v) { mode = v; if (v === 'sw') dlT = now; next(); } }
      else if (step === 1) {
        if (mode === 'patch') { if (ph === 'apply' || ph === 'restart') next(); }
        else if (mode === 'sw') { if (dl && dl.done >= dl.total) next(); }
        // the game's files are in once main.js has run (root.GAME), not when every picture has arrived (load): on a slow
        // line the skill pictures kept this step going 30 s after the game was ready (2026-12-09 first-load measurement:
        // pretend iPhone 15 on slow 4G, ready 35 s, login screen 64 s)
        else if (loaded || root.GAME) next();
      } else if (step === 2) {
        if (mode !== 'patch' && mode !== 'sw' && gameReady()) next();   // patch / sw: the top page restarts from here
      } else if (step === 3) {
        var w = waits.server;
        if (!w || w.done || now - stepT > 5000) { netState = !w || w.v === 'skip' ? netState : w.done && w.v === 'ok' ? 'ok' : 'off'; next(); }
      } else if (step === 4) {
        if (held) {
          // the login screen opens over this one; logging in reloads the page (cwAutoStart), so nothing more to watch here
          if (!atLogin) { atLogin = true; el.classList.add('at-login'); var list = holds; holds = []; list.forEach(function (fn) { fn(); }); marks(); words(); animate(); }
          return;
        } else {
          var l = waits.login;
          if (!l || l.done || now - stepT > 6000) { next(); ready(); }
        }
      }
    }
    // 60 s with no game (and no download going on): the files could not be reached
    if (step <= 2 && mode !== 'patch' && mode !== 'sw' && now - t0 > 60000 && !gameReady()) return fail();
    marks(); words(); animate();
    if (step === 1 && !swInfo && !(boot && boot.ver) && !(cont && cont.ver)) askWorker();
    setTimeout(tick, 100);
  }
  // the worker's own 'dl' messages (phase sw), and its version when the top page could not reach the site
  var swc = navigator.serviceWorker;
  if (swc && swc.addEventListener) swc.addEventListener('message', function (e) {
    var d = e.data; if (!d || d.cw !== 'dl' || !d.total) return;
    if (mode === 'sw' || mode === 'check') { dl = d; dlT = Date.now(); }
  });
  function askWorker() {
    swInfo = {};
    var w = swc && swc.controller; if (!w || typeof MessageChannel === 'undefined') return;
    var ch = new MessageChannel();
    ch.port1.onmessage = function (e) { if (e.data && e.data.ver) swInfo = { ver: e.data.ver, built: e.data.built || '' }; };
    try { w.postMessage({ cw: 'ver' }, [ch.port2]); } catch (e) {}
  }

  function ready() {
    setView('ready'); el.classList.add('is-ready'); marks(); animate();
    var nick = '';
    try { nick = root.GAME.G.nickName() || ''; } catch (e) {}
    setText($('gbH2'), '준비됐어요');
    setText($('gbHi'), (mode === 'after' ? '새 판으로 바뀌었어요. ' : '') + (nick ? nick + ' 님, 어서 오세요' : '어서 오세요'));
    words();
    // 막 로그인했거나, 하던 게임 중에 새 판을 받아 다시 열었으면 누르지 않아도 바로 게임으로
    if (autoStart || (cont && cont.play)) setTimeout(enter, 700);
  }
  function enter() {
    if (gone || view !== 'ready') return;
    gone = true;
    el.classList.add('leave'); html.classList.remove('cw-booting');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 450);
    start();
  }
  function fail() {
    setView('msg');
    setText($('gbH2'), '연결을 확인해 주세요');
    setText($('gbHi'), '게임 자료를 다 받지 못했어요. 인터넷이 연결되면 다시 시도해 주세요.');
    setText(go, '다시 시도');
  }
  go.addEventListener('click', function () {
    if (view === 'msg') { try { root.top.location.reload(); } catch (e) { location.reload(); } return; }
    enter();
  });

  // 팁: a few true things about the game, one at a time
  var TIPS = ['단계가 끝날 때마다 마을 창문에 불이 하나씩 켜져요.', '보스에게 지면, 충분히 강해진 뒤 자동으로 다시 도전해요.',
    '룬은 한 종류에 하나만 낄 수 있어요.', '화면 흔들림은 설정 › 화면 설정에서 끌 수 있어요.'];
  var tipN = 0;
  function nextTip() {
    if (gone || view !== 'load') return;
    tipN = (tipN + 1) % TIPS.length;
    if (still) tip.textContent = TIPS[tipN];
    else { tip.classList.add('swap'); setTimeout(function () { tip.textContent = TIPS[tipN]; tip.classList.remove('swap'); }, 260); }
    setTimeout(nextTip, 4500);
  }
  tip.textContent = TIPS[0];
  setTimeout(nextTip, 4500);

  setView('load'); paint(); marks(); words(); tick();
})(window);

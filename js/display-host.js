// Keep the game in one browsing context. Rotating its viewport lets the browser
// resolve media queries, scrolling, canvas size and touch coordinates together.
(function () {
  var host;
  try { host = window.frameElement && window.frameElement.id === 'cw-play-viewport' && parent.CWDisplay; } catch (e) {}
  if (host) { window.CWDisplay = host; window.CWPlayViewport = true; host.attachViewport(document.documentElement); return; }
  if (window !== window.top) return;

  var mode = 'portrait';
  try { if (localStorage.getItem('cw-display-mode') === 'landscape') mode = 'landscape'; } catch (e) {}
  var frame, mount, topInset, backdropElement, lastLayout, gameRoot;
  function fitControls(rotated) {
    if (!gameRoot) return;
    var safe = getComputedStyle(topInset);
    var left = safe.paddingLeft, right = safe.paddingRight;
    var top = safe.height, bottom = safe.paddingBottom;
    var values = rotated ? [top, bottom, right, left] : [left, right, top, bottom];
    // A CSS quarter-turn puts the portrait top (camera) on the game's left.
    // In native landscape both insets may include the rounded corners.
    var orientation = screen.orientation;
    var angle = orientation && orientation.angle;
    if (angle !== 90 && angle !== 270 && angle !== -90) angle = window.orientation;
    var rightInset = parseFloat(right), leftInset = parseFloat(left);
    var cameraOnRight = !rotated && rightInset > 24 &&
      (leftInset <= 24 || angle === 270 || angle === -90 ||
       (angle !== 90 && orientation && orientation.type === 'landscape-secondary'));
    gameRoot.classList.toggle('right-cutout', !!cameraOnRight);
    ['left', 'right', 'top', 'bottom'].forEach(function (side, i) {
      gameRoot.style.setProperty('--play-safe-' + side, values[i]);
    });
  }
  function fitBackdrop(portrait) {
    if (!mount) return;
    var edge = mount.getBoundingClientRect().bottom;
    var gap = screen.height - edge;
    var standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    var extend = portrait && standalone && gap > 0 && gap <= 120 && backdropElement && backdropElement.style.backgroundImage;
    // Paint on the host canvas. A separate box below the viewport increases
    // the document's scroll extent and can make mobile viewport metrics oscillate.
    var canvas = document.documentElement.style;
    canvas.backgroundImage = extend ? backdropElement.style.backgroundImage : '';
    canvas.backgroundBlendMode = extend ? backdropElement.style.backgroundBlendMode : '';
    canvas.backgroundSize = extend ? '100% ' + screen.height + 'px' : '';
    canvas.backgroundPosition = 'center top';
    canvas.backgroundRepeat = 'no-repeat';
    if (backdropElement) {
      backdropElement.style.backgroundSize = extend ? '100% ' + screen.height + 'px' : '';
      backdropElement.style.backgroundPosition = extend ? 'center top' : '';
    }
  }
  function fitMount() {
    var portrait = mode === 'portrait' && innerWidth <= innerHeight;
    // In upright play the inner game already positions the HUD and home bar.
    // Landscape reserves cutouts inside the controls so the field can fill its frame.
    // Old iPhone home-screen apps can paint normal-flow content below their
    // fixed viewport. Size the document and game together, not just the artwork.
    // Only a page that lies under the clock (a top inset) is such an app. 2026-12-09 (형 아이폰 17 Pro, 아이콘을 지우고
    // 다시 추가하니 「왜 위에가 또 짤렸어」 · 「아래쪽도 짤렸고 시간 표시 부분 그림이 다 빠졌다」): an app added now starts
    // below the clock with only the home bar inset at the bottom, and topInset.offsetHeight, which also counts that bottom
    // inset (the box's padding), made the page 62pt taller than the window: the top bar or the menu bar went off screen
    // (with the page scrolled or not) and the picture behind the clock (fitBackdrop) was gone.
    var height = screen.height, topNow = parseFloat(getComputedStyle(topInset).height) || 0;
    var fullPage = portrait && navigator.standalone && topNow > 0 &&
      height >= innerHeight && height - innerHeight <= 120;
    var pageHeight = fullPage ? height + 'px' : '';
    document.documentElement.style.height = document.body.style.height = pageHeight;
    mount.style.position = fullPage ? 'relative' : 'fixed';
    mount.style.height = fullPage ? '100%' : '';
    frame.style.position = fullPage ? 'relative' : 'absolute';
    mount.style.inset = (portrait || mode === 'landscape') ? '0' : 'env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  }
  // 컴퓨터 화면 (2026-12-06, 형: 컴퓨터 전용으로 · 내꺼 먼저 · 스팀용처럼). A computer with a mouse and a window wider
  // than tall plays the sideways layout drawn at a phone-like size (PC_H tall) and made bigger with CSS zoom on the
  // game's frame: the game inside sees a 960×540-ish window and a higher pixel ratio, so its pictures, text and the 3D
  // field stay sharp, and every sideways rule made for phones applies as it is. 형꺼 only for now (the friend page keeps
  // the old centred column); the desktop app (desktop/, user agent CatWizardDesktop) always has it.
  // 2단계 (2026-12-06, docs/PC판-설계.md): drawn 900 tall at 보통 — a PC game's density (text about 15 px on a 1080p
  // screen), not the phone's text made twice as big. 작게 1080 (1:1 on 1080p), 크게 720.
  var PC_H = { small: 1080, normal: 900, big: 720 }, PC_MIN = 720;
  var APP = /CatWizardDesktop/.test(navigator.userAgent);
  function friendPage() {
    try {
      if (/[?&]owner=1/.test(location.search)) return false;
      return /friend\.html$/.test(location.pathname) || localStorage.getItem('cw-friend') === '1';
    } catch (e) { return false; }
  }
  function pcPref(key, dflt) { try { return localStorage.getItem(key) || dflt; } catch (e) { return dflt; } }
  function pcZoom(w, h) {
    if (w <= h) return 0;
    if (!APP) {
      if (friendPage() || pcPref('cw-pc', 'on') === 'off') return 0;
      if (!matchMedia('(hover:hover) and (pointer:fine)').matches || w < 900 || h < 480) return 0;
    }
    // a window shorter than 720 (the app's smallest is 540) shows the 720 layout made smaller, never a layout squeezed
    // into less height (the left buttons ran into the gold log there)
    var z = h / (PC_H[pcPref('cw-pc-size', 'normal')] || PC_H.normal);
    return z >= 1 ? z : Math.min(1, h / PC_MIN);
  }
  var pcNow = 0;
  function layout() {
    if (!frame) return;
    fitMount();
    var w = mount.clientWidth, h = mount.clientHeight;
    var z = pcZoom(w, h);
    if (z) {
      // a window too narrow for the layout (2026-12-08, 형: 메뉴 한 줄로): nearly square, the game dropped its sideways
      // layout (under 6:5) and the seven menus went to two rows or a 67 px box over the skills. The layout stays at least
      // 1.3 times as wide as tall, with 300 px for the menus beside the skills (room = half the width less 213 at the
      // 900-tall layout, 189 at the 720 one); a narrower window shows it made smaller, as a short window does, in a band
      // across the middle with dark bars above and below. (A 4:3 window keeps its whole height: 1024×768 is not banded.)
      // 2026-12-10 (형: 위아래 검은 부분 왜 잘렸냐, 원래 꽉 차 있었다): 1.3배보다 조금 좁은 창(1765×1370 같은)도 띠 없이 꽉 채움 —
      // 메뉴 자리(폭 1026/978)만 맞게 조금 작게 그리고 높이는 창 높이 그대로. 띠는 게임이 가로 배치를 놓치는(6:5 아래) 거의 네모난 창만.
      var ph = Math.floor(h / z), wide = ph > 820 ? 1026 : 978, band = 0;
      if (w / z < wide) { z = w / wide; ph = Math.floor(h / z); }
      if (w / z < ph * 1.22) { var bh = Math.floor(w / z / 1.22); band = Math.max(0, Math.round((h - bh * z) / 2)); ph = bh; }
      var pw = Math.floor(w / z), pk = ['pc', pw, ph, z.toFixed(4), band].join('/');
      if (gameRoot) {
        gameRoot.classList.add('pc');
        ['left', 'right', 'top', 'bottom'].forEach(function (side) { gameRoot.style.setProperty('--play-safe-' + side, '0px'); });
      }
      if (pk === lastLayout) return;
      lastLayout = pk; pcNow = z;
      fitBackdrop(false);
      frame.style.zoom = String(z);
      frame.style.width = pw + 'px'; frame.style.height = ph + 'px';
      // (top on a zoomed element is zoomed with it: the band's gap in screen pixels is band / z of its own)
      frame.style.left = '0'; frame.style.top = band ? (band / z) + 'px' : '0'; frame.style.transform = 'none';
      return;
    }
    if (pcNow || (gameRoot && gameRoot.classList.contains('pc'))) {
      pcNow = 0; frame.style.zoom = '';
      if (gameRoot) { gameRoot.classList.remove('pc'); ['left', 'right', 'top', 'bottom'].forEach(function (side) { gameRoot.style.removeProperty('--play-safe-' + side); }); }
    }
    var landscape = mode === 'landscape';
    var rotate = (w > h) !== landscape;
    var desktop = matchMedia('(hover:hover) and (pointer:fine)').matches;
    var width = rotate ? h : w, height = rotate ? w : h;
    if (desktop && rotate) {
      width = landscape ? w : Math.min(w, Math.round(h * 0.60));
      height = landscape ? Math.min(h, Math.round(w * 0.60)) : h;
      rotate = false;
    }
    if (landscape) fitControls(rotate);
    var key = [width, height, mode, rotate, screen.height].join('/');
    if (key === lastLayout) return;
    lastLayout = key;
    fitBackdrop(mode === 'portrait' && innerWidth <= innerHeight);
    frame.style.width = width + 'px'; frame.style.height = height + 'px';
    var centered = rotate || width !== w || height !== h;
    frame.style.left = frame.style.top = centered ? '50%' : '0';
    frame.style.transform = centered ? 'translate(-50%, -50%)' + (rotate ? ' rotate(' + (landscape ? 90 : -90) + 'deg)' : '') : 'none';
  }
  window.CWDisplay = {
    refresh: layout,
    attachViewport: function (element) { gameRoot = element; layout(); },
    showBackdrop: function (element) {
      backdropElement = element;
      fitBackdrop(mode === 'portrait' && innerWidth <= innerHeight);
    },
    get: function () { return mode; },
    // 컴퓨터 화면: pc() = how much the game is made bigger (0 = not on); pcSize('small'|'normal'|'big') = 화면 글자 크기;
    // pcSet(false) = the old centred column on this computer (not offered in the app, which is always sideways)
    pc: function () { return pcNow; },
    app: APP,
    pcSizeNow: function () { return pcPref('cw-pc-size', 'normal'); },
    pcSize: function (v) { if (!PC_H[v]) return; try { localStorage.setItem('cw-pc-size', v); } catch (e) {} lastLayout = ''; layout(); },
    pcSet: function (on) { try { localStorage.setItem('cw-pc', on ? 'on' : 'off'); } catch (e) {} lastLayout = ''; layout(); },
    fullscreen: function () {
      if (window.cwDesktop && window.cwDesktop.toggleFullscreen) return window.cwDesktop.toggleFullscreen();
      var d = document;
      if (d.fullscreenElement) d.exitFullscreen && d.exitFullscreen();
      else d.documentElement.requestFullscreen && d.documentElement.requestFullscreen().catch(function () {});
    },
    focusGame: function () { try { frame.contentWindow.focus(); } catch (e) {} },
    // 설치 앱의 창 상태 (2026-12-08): { focused, minimized, visible } from desktop/preload.cjs — null in a browser
    windowState: function () { try { return window.cwDesktop && window.cwDesktop.windowState ? window.cwDesktop.windowState() : null; } catch (e) { return null; } },
    // 스팀 (PC판 6단계, 설치 앱만 — desktop/steam.cjs, preload.cjs): info() = { on, name, lang, … } (null in a browser);
    // achieve([API names]) = a promise of the ones Steam has ([] without Steam)
    steam: {
      info: function () { try { return window.cwDesktop && window.cwDesktop.steam ? window.cwDesktop.steam.info() : null; } catch (e) { return null; } },
      achieve: function (names) { try { if (window.cwDesktop && window.cwDesktop.steam) return window.cwDesktop.steam.achieve(names); } catch (e) {} return Promise.resolve([]); }
    },
    set: function (value) {
      if (value !== 'landscape' && value !== 'portrait') return;
      mode = value;
      try { localStorage.setItem('cw-display-mode', mode); } catch (e) {}
      layout();
    }
  };
  // In the host only, the rest of the game markup stays inert. The child
  // loads the normal game address so relative assets and account storage work.
  document.write('<template id="cw-game-source">');
  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('cw-game-source').remove();
    document.documentElement.style.cssText += ';margin:0;background:#0f1019;overflow:hidden';
    document.body.style.margin = '0';
    topInset = document.createElement('i');
    topInset.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;box-sizing:content-box;height:env(safe-area-inset-top,0px);padding:0 env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(topInset);
    mount = document.createElement('main');
    mount.style.cssText = 'position:fixed;inset:0;overflow:hidden';
    frame = document.createElement('iframe'); frame.id = 'cw-play-viewport'; frame.title = '냥법사 게임';
    frame.style.cssText = 'position:absolute;left:50%;top:50%;border:0;display:block';
    // 껍데기 페이지 (2026-12-09, tools/build-site.cjs): on the site this page is only a small shell and the game is its own
    // page (window.CW_GAME_PAGE, play.html / friend-play.html), so a phone gets the game's page right away instead of first
    // reading the whole game twice. Resolved against the page's base: an old-address home-screen app draws this shell
    // with <base> set to the new address (tools/old-address). The address's ?… goes along (owner=1, psync=1, …).
    // Without CW_GAME_PAGE (a local index.html) the game page is this same page, as before.
    var game = window.CW_GAME_PAGE, url = new URL(game || location.href, document.baseURI);
    if (game) new URLSearchParams(location.search).forEach(function (v, k) { url.searchParams.set(k, v); });
    url.searchParams.set('cwViewport', '1'); frame.src = url.href;
    document.body.appendChild(mount); layout(); mount.appendChild(frame);
    // keys pressed before the game was clicked land here: hand them to the game (js/pc.js), and give it the keyboard
    frame.addEventListener('load', function () { if (pcNow) { try { frame.contentWindow.focus(); } catch (e) {} } });
    window.addEventListener('keydown', function (e) {
      try { var g = frame.contentWindow; if (g && g.CW && g.CW.pcKey) g.CW.pcKey(e); } catch (er) {}
    });
    new ResizeObserver(layout).observe(mount);
    function orientationChanged() {
      layout();
      requestAnimationFrame(layout);
    }
    window.addEventListener('orientationchange', orientationChanged);
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', orientationChanged);
    window.addEventListener('resize', layout);
    window.addEventListener('pageshow', layout);
    // 밀려 올라가지 않게 (2026-12-09): a home-screen app under the clock makes this page as tall as the screen, taller than
    // the window, and an iPhone can then push it up by the difference (62pt): the game's top bar went behind the clock
    // (형's 2:11 picture). The game page itself has always put itself back (build-site.cjs appStyle); this page, which
    // holds the game since 11/19, did not. Back to the top, except while a box in the game is being typed in with the
    // keyboard up (it may need the page moved). The login box has the cursor from the start without a keyboard: that
    // alone does not count (the real site's login stayed pushed up otherwise).
    function typingInGame() {
      try {
        var a = frame.contentDocument && frame.contentDocument.activeElement, vv = window.visualViewport;
        return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !!vv && vv.height < window.innerHeight - 120;
      } catch (e) { return false; }
    }
    function backToTop() { if (window.scrollY && !typingInGame()) window.scrollTo(0, 0); }
    window.addEventListener('scroll', backToTop, { passive: true });
    window.addEventListener('resize', function () { setTimeout(backToTop, 120); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(backToTop, 120); });
    frame.addEventListener('load', function () {
      try { frame.contentWindow.addEventListener('focusout', function () { setTimeout(backToTop, 200); }); } catch (e) {}
    });
  });
})();

// 겨울 테마에서 성운 색 전부 빼기 (2026-12-08, 형: "성운에 관련된거 전부다 빼고 눈테마면 눈에 관련된거만 있게").
// js/winter-css.js 는 손으로 고른 곳만 덮었음 → 그 밖에 남은 성운 보라·라일락·분홍(그림자·글씨 그림자·테두리·바탕·게이지 …)을
// 게임 CSS 규칙 자리에서 그대로 얼음빛 남색·하늘색으로 바꿈. 새 규칙을 덧붙이지 않고 원래 규칙 값만 바꾸므로
// 어느 규칙이 이기는지(세기·차례)는 성운 때와 똑같음. 성운으로 돌리면 원래 값으로 되돌림.
// 바꾸지 않는 것: 등급 색(에픽 보라 --g3 …)·등급 칸·마나서클 단계·전직 단계 색처럼 뜻이 있는 색, 겨울 이벤트 CSS,
// 손으로 만든 겨울 CSS(#cw-winter), 회색에 가까운 색(채도 낮음).
(function (root, f) { var m = f(); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; root.CW.winterTint = m; m.start(root.document); } })(this, function () {
  // 성운 색 = 색상 242°(남보라)~335°(분홍) 이고 채도 0.2 넘는 것
  var H0 = 242, H1 = 335, S0 = 0.2;
  // 뜻이 있는 색: 등급(.g3 · .gx8 · 등급 그림 칸 · 펫 등급)·마나서클 단계·스킬 차수·전직 축하 차수 색
  var KEEP_SEL = /\.g\d|\.gx\d|\.isg\d|\.irn\d|\.mcircle\.t\d|\.sktier|#tierfx \.tf-(num|new)|\.pdgrade|\.dmg/;
  var KEEP_PROP = /^--(g\d+|gxc|gc)$/;
  var SKIP_SHEET = { 'cw-winter': 1, 'we-css': 1 };

  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h, s;
    if (!d) return { h: 0, s: 0, l: l };
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: s, l: l };
  }
  function rgb(h, s, l) {
    function k(n) { var t = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(t - 3, 9 - t, 1)))); }
    return [k(0), k(8), k(4)];
  }
  function isNeb(c) { return c.s > S0 && c.h >= H0 && c.h <= H1; }
  // 보라(242~300°) → 얼음 남색 216°(winter-css.js 남색 유리와 같은 쪽), 밝은 분홍(300~335°·밝기 0.7 넘음) → 맑은 하늘 204°, 어두운 분홍은 남색(청록으로 안 보이게). 밝기는 그대로, 채도는 조금 낮춰 차갑게
  function cool(r, g, b) {
    var c = hsl(r, g, b);
    if (!isNeb(c)) return null;
    return rgb(c.h > 300 && c.l > 0.7 ? 204 : 216, Math.min(c.s, 0.85) * 0.9, c.l);
  }
  function hex2(n) { return (n < 16 ? '0' : '') + n.toString(16); }
  var RE = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-fA-F\w-])|rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/g;
  // 값 하나(문자열) 안의 성운 색을 겨울 색으로. 바뀐 게 없으면 null
  function tintValue(v) {
    var changed = false;
    var out = String(v).replace(RE, function (m, hx, r, g, b) {
      var n;
      if (hx) {
        var h = hx.length <= 4 ? hx.split('').map(function (c) { return c + c; }).join('') : hx;
        n = cool(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
        if (!n) return m;
        changed = true;
        return '#' + hex2(n[0]) + hex2(n[1]) + hex2(n[2]) + (h.length === 8 ? h.slice(6) : '');
      }
      n = cool(+r, +g, +b);
      if (!n) return m;
      changed = true;
      return m.slice(0, m.indexOf('(') + 1) + n[0] + ', ' + n[1] + ', ' + n[2];
    });
    return changed ? out : null;
  }
  // 규칙 하나의 선언 글(cssText)을 「이름: 값 !important」 들로 (괄호·따옴표 안의 ; 는 나누지 않음)
  function decls(text) {
    var out = [], depth = 0, q = '', start = 0;
    for (var i = 0; i <= text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === q && text[i - 1] !== '\\') q = ''; continue; }
      if (ch === '"' || ch === "'") q = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ';' && !depth) || i === text.length) {
        var d = text.slice(start, i), c = d.indexOf(':');
        if (c > 0) {
          var name = d.slice(0, c).trim(), val = d.slice(c + 1).trim(), imp = /!\s*important\s*$/i.test(val);
          if (imp) val = val.replace(/!\s*important\s*$/i, '').trim();
          out.push({ name: name, value: val, important: imp });
        }
        start = i + 1;
      }
    }
    return out;
  }
  // 규칙 하나 → 바꿀 것 목록 [{name, from, to, prio}]
  function planRule(sel, text) {
    if (!/#|rgb/.test(text)) return [];
    if (sel && KEEP_SEL.test(sel)) return [];
    var list = [];
    decls(text).forEach(function (d) {
      if (KEEP_PROP.test(d.name)) return;
      var to = tintValue(d.value);
      if (to) list.push({ name: d.name, from: d.value, to: to, prio: d.important ? 'important' : '' });
    });
    return list;
  }

  // ---- 브라우저: 겨울(html.tw)일 때만 규칙 값을 바꾸고, 성운이면 되돌림 ----
  function start(doc) {
    if (!doc || !doc.documentElement) return;
    var done = typeof WeakSet === 'function' ? new WeakSet() : null, edits = [], on = false;
    function walk(rules) {
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (r.style && r.style.cssText) {
          var plan = planRule(r.selectorText || r.keyText || '', r.style.cssText);
          for (var j = 0; j < plan.length; j++) { plan[j].rule = r; edits.push(plan[j]); if (on) r.style.setProperty(plan[j].name, plan[j].to, plan[j].prio); }
        }
        if (r.cssRules && !r.style) walk(r.cssRules);
      }
    }
    function scan() {
      var sheets = doc.styleSheets;
      for (var i = 0; i < sheets.length; i++) {
        var sh = sheets[i], own = sh.ownerNode;
        if (done && done.has(sh)) continue;
        if (done) done.add(sh);
        if (own && SKIP_SHEET[own.id]) continue;
        var rules; try { rules = sh.cssRules; } catch (e) { continue; }   // 다른 곳 글꼴 CSS 는 읽을 수 없음
        walk(rules);
      }
    }
    function set(want) {
      if (want === on) return;
      on = want;
      for (var i = 0; i < edits.length; i++) { var e = edits[i]; e.rule.style.setProperty(e.name, on ? e.to : e.from, e.prio); }
      if (on) scan();
    }
    function check() { set(doc.documentElement.classList.contains('tw')); if (on) scan(); }
    // 머리에서 읽혀서 아직 게임 CSS 가 없음 → 문서가 다 읽힌 뒤 한 번, 그 뒤 새 <style>(메뉴 CSS 를 나중에 넣는 파일들)마다 그것만
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', check); else check();
    if (typeof MutationObserver === 'function') {
      new MutationObserver(check).observe(doc.documentElement, { attributes: true, attributeFilter: ['class'] });
      var watchHead = function () { if (doc.head) new MutationObserver(function () { if (on) scan(); }).observe(doc.head, { childList: true, subtree: true }); };
      if (doc.head) watchHead(); else doc.addEventListener('DOMContentLoaded', watchHead);
    }
  }
  return { tintValue: tintValue, planRule: planRule, decls: decls, isNebColor: function (r, g, b) { return isNeb(hsl(r, g, b)); }, start: start };
});

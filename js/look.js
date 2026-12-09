// Equipment changes how the wizard looks: the hat and the robe take the item grade's colour, and the
// necklace, belt, earrings and rings are painted onto the picture. Higher grades shine more.
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var SLOTS = ['hat', 'staff', 'robe', 'belt', 'necklace', 'ear1', 'ear2', 'ring1', 'ring2'];
  var KIND_OF = { hat: 'hat', staff: 'staff', robe: 'robe', belt: 'belt', necklace: 'necklace', ear1: 'ear', ear2: 'ear', ring1: 'ring', ring2: 'ring' };
  function lookOf(state) {
    var out = {};
    SLOTS.forEach(function (k) {
      var key = state.equip && state.equip[KIND_OF[k]];
      out[k] = key && state.bag && state.bag[key] ? Math.floor(+String(key).split(':')[1] / 4) : -1;
    });
    return out;
  }
  function lookKey(l) { return SLOTS.map(function (k) { return l[k]; }).join(','); }

  // grade colours as hue/saturation for recolouring, and a hex for jewels
  var GRADE = [
    { h: 215, s: 0.1, gem: 0xc8ccd4 }, { h: 135, s: 0.62, gem: 0x5ce07a }, { h: 214, s: 0.78, gem: 0x4f9bff },
    { h: 282, s: 0.72, gem: 0xb46cff }, { h: 32, s: 0.9, gem: 0xffa21c }, { h: 352, s: 0.8, gem: 0xff4d6d },
    // 태초·불멸·혼돈·멸망 (2026-11-15)
    { h: 168, s: 0.78, gem: 0x2fd6b3 }, { h: 45, s: 0.9, gem: 0xffc21a }, { h: 262, s: 0.8, gem: 0x7b3cff }, { h: 356, s: 0.88, gem: 0xff2a3a }
  ];
  function rgb2hsv(r, g, b) {
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return [h, mx ? d / mx : 0, mx / 255];
  }
  function hsv2rgb(h, s, v) {
    var c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }
  function css(c) { return '#' + ('000000' + c.toString(16)).slice(-6); }

  // paints a new picture of the wizard; art = { canvas, crop } from the art loader (1254px source coords)
  function paintHero(art, look) {
    var src = art.canvas, crop = art.crop, W = src.width, H = src.height;
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    var k = W / crop.cw;
    function P(x, y) { return [(x - crop.x0) * k, (y - crop.y0) * k]; }
    // recolour the purple hat (top) and the purple cape (middle)
    // the four side views of the plain wizard (2026-11-15) have their hat and cape at other heights (1254 units)
    var VZ = { 'hero-v0': [650, 700, 1090], 'hero-v1': [650, 700, 1090], 'hero-v2': [690, 720, 1080], 'hero-v3': [690, 720, 1100] }[art.id] || [480, 610, 1010];
    var OUT = look.outfit, zoned = !OUT && (!art.id || art.id === 'hero' || /^hero-v/.test(art.id));
    if (OUT || (zoned && (look.hat >= 0 || look.robe >= 0))) {
      var img = g.getImageData(0, 0, W, H), d = img.data;
      for (var y = 0; y < H; y++) {
        var Y = crop.y0 + y / k, part = OUT ? 'all' : Y < VZ[0] ? 'hat' : Y > VZ[1] && Y < VZ[2] ? 'robe' : null;
        if (!part || (!OUT && look[part] < 0)) continue;
        var T = OUT || GRADE[look[part]], shine = OUT ? 1.04 : look[part] >= 4 ? 1.12 : 1;
        for (var x = 0; x < W; x++) {
          var o = (y * W + x) * 4; if (d[o + 3] < 20) continue;
          var hsv = rgb2hsv(d[o], d[o + 1], d[o + 2]);
          if (hsv[0] < 250 || hsv[0] > 325 || hsv[1] < 0.22 || hsv[2] < 0.12) continue;
          var out = hsv2rgb(T.h, Math.min(1, hsv[1] * (T.s / 0.6)), Math.min(1, hsv[2] * shine * (T.v || 1)));
          d[o] = out[0]; d[o + 1] = out[1]; d[o + 2] = out[2];
        }
      }
      g.putImageData(img, 0, 0);
    }
    if(OUT && OUT.compass){
      var gy=(VZ[1]-crop.y0)*k+H*.07, gx=W*(art.id==='hero-v3'?.54:.46), size=Math.max(3,W*.037);
      g.save();g.translate(gx,gy);g.fillStyle='#654729';g.strokeStyle='#f4cd7f';g.lineWidth=size*.18;g.beginPath();g.arc(0,0,size,0,Math.PI*2);g.fill();g.stroke();
      g.fillStyle='#a6fff2';g.beginPath();g.moveTo(0,-size*.83);g.lineTo(size*.32,size*.22);g.lineTo(0,size*.06);g.lineTo(-size*.32,size*.22);g.closePath();g.fill();g.restore();
    }
    if (art.id && art.id !== 'hero') return c;
    var FX = look.fx;
    // costume horns and glowing eyes, painted on the wizard until the costume has its own drawn picture
    if (FX && FX.horns) [-1, 1].forEach(function (sd) {
      var bi = P(615 + sd * 175, 250), bo = P(615 + sd * 310, 275), co = P(615 + sd * 445, 215), tip = P(615 + sd * 405, 30), ci = P(615 + sd * 265, 140);
      var gr = g.createLinearGradient(bi[0], bi[1], tip[0], tip[1]); gr.addColorStop(0, '#1a0a14'); gr.addColorStop(0.55, '#4a1a2a'); gr.addColorStop(1, css(FX.col2 || FX.col));
      g.beginPath(); g.moveTo(bi[0], bi[1]); g.lineTo(bo[0], bo[1]); g.quadraticCurveTo(co[0], co[1], tip[0], tip[1]); g.quadraticCurveTo(ci[0], ci[1], bi[0], bi[1]); g.closePath();
      g.fillStyle = gr; g.fill(); g.lineWidth = 9 * k; g.strokeStyle = '#140810'; g.stroke();
      var m = P(615 + sd * 330, 150);
      [0.3, 0.55, 0.78].forEach(function (t) { var a = P(615 + sd * (175 + t * 210), 250 - t * 190), b = P(615 + sd * (310 + t * 110), 275 - t * 230); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineWidth = 5 * k; g.strokeStyle = '#140810'; g.stroke(); });
      var b0 = bi;
      g.globalCompositeOperation = 'lighter'; g.lineWidth = 4 * k; g.strokeStyle = css(FX.col) + '88';
      g.beginPath(); g.moveTo(b0[0] + sd * 12 * k, b0[1] - 20 * k); g.quadraticCurveTo(m[0] - sd * 8 * k, m[1] + 18 * k, tip[0] - sd * 4 * k, tip[1] + 14 * k); g.stroke(); g.globalCompositeOperation = 'source-over';
    });
    if (FX && FX.eyes) [[510, 455], [735, 452]].forEach(function (q) {
      var p = P(q[0], q[1]), R = 62 * k, e = css(FX.eyes);
      g.globalCompositeOperation = 'lighter';
      var gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); gr.addColorStop(0, '#ffffffcc'); gr.addColorStop(0.25, e + 'cc'); gr.addColorStop(1, e + '00');
      g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], R, 0, 6.3); g.fill(); g.globalCompositeOperation = 'source-over';
    });
    function gem(x, y, r, grade) {
      var col = GRADE[grade].gem, p = P(x, y), R = r * k;
      if (grade >= 3) { var gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * 2.6); gr.addColorStop(0, css(col) + 'aa'); gr.addColorStop(1, css(col) + '00'); g.fillStyle = gr; g.fillRect(p[0] - R * 3, p[1] - R * 3, R * 6, R * 6); }
      g.beginPath(); g.moveTo(p[0], p[1] - R); g.lineTo(p[0] + R * 0.85, p[1]); g.lineTo(p[0], p[1] + R); g.lineTo(p[0] - R * 0.85, p[1]); g.closePath();
      g.fillStyle = css(col); g.fill(); g.lineWidth = Math.max(1.5, R * 0.28); g.strokeStyle = '#3a2430'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(p[0] - R * 0.25, p[1] - R * 0.35, R * 0.25, R * 0.15, -0.5, 0, 6.3); g.fill();
    }
    function gold(points, w) { g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); points.forEach(function (q, i) { var p = P(q[0], q[1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.lineWidth = (w + 5) * k; g.strokeStyle = '#3a2430'; g.stroke(); g.lineWidth = w * k; g.strokeStyle = '#ffcf4a'; g.stroke(); }
    if (look.belt >= 0) {
      var b0 = P(470, 905), b1 = P(762, 905), bh = 30 * k, bc = look.belt >= 3 ? GRADE[look.belt].gem : 0x8a5a3c;
      g.fillStyle = '#3a2430'; g.fillRect(b0[0], b0[1] - bh / 2 - 3 * k, b1[0] - b0[0], bh + 6 * k);
      g.fillStyle = css(bc); g.fillRect(b0[0], b0[1] - bh / 2, b1[0] - b0[0], bh);
      var bk = P(615, 905); g.lineWidth = 8 * k; g.strokeStyle = '#3a2430'; g.strokeRect(bk[0] - 30 * k, bk[1] - 24 * k, 60 * k, 48 * k); g.lineWidth = 6 * k; g.strokeStyle = '#ffcf4a'; g.strokeRect(bk[0] - 30 * k, bk[1] - 24 * k, 60 * k, 48 * k);
      if (look.belt >= 2) gem(615, 905, 13, look.belt);
    }
    if (look.necklace >= 0) { gold([[540, 700], [578, 752], [615, 770], [652, 752], [690, 700]], 7); gem(615, 792, 20 + look.necklace * 2, look.necklace); }
    if (look.ear1 >= 0) { gold([[322, 292], [318, 312]], 5); gem(318, 328, 13 + look.ear1, look.ear1); }
    if (look.ear2 >= 0) { gold([[908, 318], [912, 338]], 5); gem(912, 354, 13 + look.ear2, look.ear2); }
    if (look.ring1 >= 0) { gold([[305, 752], [355, 742]], 9); gem(332, 738, 11 + look.ring1, look.ring1); }
    if (look.ring2 >= 0) { gold([[808, 700], [858, 694]], 9); gem(834, 684, 11 + look.ring2, look.ring2); }
    if (look.staff >= 0) {
      var sp = P(222, 492), sr = (60 + look.staff * 10) * k, sc = GRADE[look.staff].gem;
      var sg = g.createRadialGradient(sp[0], sp[1], sr * 0.2, sp[0], sp[1], sr); sg.addColorStop(0, css(sc) + '00'); sg.addColorStop(0.55, css(sc) + '66'); sg.addColorStop(1, css(sc) + '00');
      g.globalCompositeOperation = 'destination-over'; g.fillStyle = sg; g.fillRect(sp[0] - sr, sp[1] - sr, sr * 2, sr * 2); g.globalCompositeOperation = 'source-over';
      if (look.staff >= 2) gem(300, 590, 12, look.staff);
    }
    return c;
  }
  function staffColor(look) { return look.staff >= 0 ? GRADE[look.staff].gem : 0xffe14a; }
  // ---------- costume preview (browser only) ----------
  // card picture: a soft glow and the costume's aura around the outline, a few sparkles
  function costumePreview(hero, fx) {
    if (!fx) return hero;
    var hw = hero.width, hh = hero.height, W = Math.round(hw * 1.3), H = Math.round(hh * 1.14);
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    var cx = W / 2, top = H - hh - hh * 0.03, A = css(fx.col), B = css(fx.col2 || fx.col);
    var bg = g.createRadialGradient(cx, top + hh * 0.5, 0, cx, top + hh * 0.5, W * 0.6); bg.addColorStop(0, A + '55'); bg.addColorStop(0.6, A + '18'); bg.addColorStop(1, A + '00');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (fx.sheen) {
      // quiet costumes: no coloured halo — a thin white edge light and one diagonal glint across the picture, three small twinkles
      g.drawImage(hero, cx - hw / 2, top);
      var sh = document.createElement('canvas'); sh.width = hw; sh.height = hh; var q = sh.getContext('2d');
      var gr = q.createLinearGradient(hw * 0.1, hh * 0.15, hw * 0.75, hh * 0.85);
      gr.addColorStop(0.36, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.42)'); gr.addColorStop(0.5, B + '33'); gr.addColorStop(0.58, 'rgba(255,255,255,0)');
      q.fillStyle = gr; q.fillRect(0, 0, hw, hh); q.globalCompositeOperation = 'destination-in'; q.drawImage(hero, 0, 0);
      g.globalCompositeOperation = 'lighter'; g.drawImage(sh, cx - hw / 2, top);
      [[-0.18, 0.3], [0.2, 0.52], [-0.05, 0.72]].forEach(function (p, i) {
        var x = cx + p[0] * hw, y = top + p[1] * hh, R = hw * (0.03 - i * 0.006);
        g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = Math.max(1, hw * 0.004);
        g.beginPath(); g.moveTo(x - R, y); g.lineTo(x + R, y); g.moveTo(x, y - R); g.lineTo(x, y + R); g.stroke();
        var pg = g.createRadialGradient(x, y, 0, x, y, R * 0.6); pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, B + '00'); g.fillStyle = pg; g.fillRect(x - R, y - R, R * 2, R * 2);
      });
      g.globalCompositeOperation = 'source-over';
      return c;
    }
    var sil = document.createElement('canvas'); sil.width = hw; sil.height = hh; var sg = sil.getContext('2d');
    sg.drawImage(hero, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = A; sg.fillRect(0, 0, hw, hh);
    g.save(); g.globalCompositeOperation = 'lighter'; g.shadowColor = A; g.shadowBlur = hw * (0.05 + fx.aura * 0.06); g.globalAlpha = 0.35 + fx.aura * 0.45;
    var s1 = 1.06; g.drawImage(sil, cx - hw * s1 / 2, top + hh * (1 - s1), hw * s1, hh * s1);
    g.shadowColor = B; g.shadowBlur = hw * 0.03; g.globalAlpha = 0.25 + fx.aura * 0.3; g.drawImage(sil, cx - hw * 1.02 / 2, top + hh * (1 - 1.02), hw * 1.02, hh * 1.02);
    g.restore();
    g.drawImage(hero, cx - hw / 2, top);
    g.globalCompositeOperation = 'lighter';
    for (var s = 0; s < 9; s++) {
      var x = cx + Math.sin(s * 2.7) * W * 0.38, y = top + hh * (0.1 + (s * 0.37 % 1) * 0.85), R = hw * (0.008 + (s % 3) * 0.006);
      var pg = g.createRadialGradient(x, y, 0, x, y, R * 3); pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.3, B); pg.addColorStop(1, B + '00');
      g.fillStyle = pg; g.fillRect(x - R * 3, y - R * 3, R * 6, R * 6);
    }
    g.globalCompositeOperation = 'source-over';
    return c;
  }
  // 프레임 애니메이션 (2026-11-25): the plain wizard's drawn frames (an atlas, js/hero-frames.js layout L) get the same hat
  // and cape colours as its pictures. In every cell the purple above the middle of the standing figure is the hat, below it
  // the cape (the face lies between them in every view).
  function paintFrames(img, L, look) {
    var W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    var OUT = look.outfit;
    if (!OUT && !(look.hat >= 0 || look.robe >= 0)) return img;   // nothing to paint: the sheet itself (no copy to make, 2026-12-08)
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'); g.drawImage(img, 0, 0);
    var px = g.getImageData(0, 0, W, H), d = px.data, ch = H / L.rows;
    for (var y = 0; y < H; y++) {
      var fromFoot = (ch - (y % ch)) / (ch * L.stand), part = OUT ? 'all' : fromFoot > 0.47 ? 'hat' : 'robe';
      if (!OUT && look[part] < 0) continue;
      var T = OUT || GRADE[look[part]], shine = OUT ? 1.04 : look[part] >= 4 ? 1.12 : 1;
      for (var x = 0; x < W; x++) {
        var o = (y * W + x) * 4; if (d[o + 3] < 20) continue;
        var hsv = rgb2hsv(d[o], d[o + 1], d[o + 2]);
        if (hsv[0] < 250 || hsv[0] > 325 || hsv[1] < 0.22 || hsv[2] < 0.12) continue;
        var out = hsv2rgb(T.h, Math.min(1, hsv[1] * (T.s / 0.6)), Math.min(1, hsv[2] * shine * (T.v || 1)));
        d[o] = out[0]; d[o + 1] = out[1]; d[o + 2] = out[2];
      }
    }
    g.putImageData(px, 0, 0);
    return c;
  }
  // 정찰대 냥법사(cos31, 형꺼 기본 냥이 2026-12-09): 얼룩무늬 옷은 그대로, 지팡이 별만 지팡이 등급 색으로 — 기본 냥법사의
  // 모자·망토 등급 색 대신. 별은 옅은 주황인데 눈 아랫부분·지팡이 나무·모자 무늬도 비슷한 색이라(처음엔 같이 칠해졌음)
  // 별 자리 둘레(stars: [[x, y, r], …] 그림 픽셀) 안만 칠한다. 칠할 게 없으면 그대로 돌려줌
  function paintWand(img, look, stars) {
    if (!look || !(look.staff >= 0) || !stars || !stars.length) return img;
    var W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'); g.drawImage(img, 0, 0);
    var T = GRADE[look.staff], shine = look.staff >= 4 ? 1.08 : 1;
    stars.forEach(function (s) {
      var x0 = Math.max(0, Math.floor(s[0] - s[2])), y0 = Math.max(0, Math.floor(s[1] - s[2])), x1 = Math.min(W, Math.ceil(s[0] + s[2])), y1 = Math.min(H, Math.ceil(s[1] + s[2]));
      if (x1 <= x0 || y1 <= y0) return;
      var px = g.getImageData(x0, y0, x1 - x0, y1 - y0), d = px.data, w = x1 - x0, r2 = s[2] * s[2];
      for (var o = 0, n = 0; o < d.length; o += 4, n++) {
        var xx = x0 + n % w - s[0], yy = y0 + Math.floor(n / w) - s[1];
        if (xx * xx + yy * yy > r2 || d[o + 3] < 20) continue;
        var hsv = rgb2hsv(d[o], d[o + 1], d[o + 2]);
        if (hsv[0] < 15 || hsv[0] > 65 || hsv[1] < 0.15 || hsv[2] < 0.6) continue;
        var out = hsv2rgb(T.h, Math.min(1, 0.3 + hsv[1] * (T.s / 0.45)), Math.min(1, hsv[2] * shine));
        d[o] = out[0]; d[o + 1] = out[1]; d[o + 2] = out[2];
      }
      g.putImageData(px, x0, y0);
    });
    return c;
  }
  return { lookOf: lookOf, lookKey: lookKey, paintHero: paintHero, paintFrames: paintFrames, paintWand: paintWand, staffColor: staffColor, LOOK_GRADE: GRADE, costumePreview: costumePreview };
});

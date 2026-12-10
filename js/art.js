(function (root) {
  var CW = root.CW = root.CW || {};
  // hero-v0..v3: the plain wizard seen from four sides (2026-11-15), used while no costume is worn (scene.js setHeroViews)
  var AVAILABLE = ['hero', 'hero-cheese', 'hero-v0', 'hero-v1', 'hero-v2', 'hero-v3'];
  // monster and boss pictures (js/bestiary.js): fetched when their region is reached, never all at the start
  var BEST = CW.BESTIARY || (typeof module !== 'undefined' && module.exports ? require('./bestiary.js').BESTIARY : {});
  var MON_ART = Object.keys(BEST);
  var cache = {};

  // the picture arrives decoded: decode() unpacks it off the main thread, so drawing it next does not stop the game
  // (an undecoded picture is unpacked on the spot by the first drawImage, 2026-12-08)
  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image(), done = false;
      function ok() { if (!done) { done = true; res(im); } }
      im.onload = function () { if (!im.decode) ok(); };
      im.onerror = function (e) { if (!done) { done = true; rej(e); } };
      im.src = src;
      if (im.decode) im.decode().then(ok, function () { if (im.complete && im.naturalWidth) ok(); });
    });
  }
  // 미리 지운 그림 (2026-12-08, tools/bake-cutouts.cjs → art/ct-<id>.webp, js/art-cut.js): the white background was taken
  // away and the picture cropped and shrunk on this computer, the same way cutout() below does it, so a phone only draws it
  // (cutting it out on the phone stopped the opening screen for seconds). CW.ART_CUT[id] = [w, h, x0, y0, cw, ch, W, H]
  // (the crop in 1254 px source units, as cutout() gives it); an id without a baked picture is still cut out here.
  function fromBaked(img, b, maxSide) {
    var s = Math.min(1, maxSide / Math.max(b[0], b[1]));
    var out = document.createElement('canvas'); out.width = Math.round(b[0] * s); out.height = Math.round(b[1] * s);
    var og = out.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(img, 0, 0, out.width, out.height);
    out.crop = { x0: b[2], y0: b[3], cw: b[4], ch: b[5], W: b[6], H: b[7] };
    return out;
  }
  // Remove the flat white background by flood-filling from the border, then crop and shrink.
  function cutout(img, maxSide) {
    var w = img.naturalWidth, h = img.naturalHeight;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    var d = g.getImageData(0, 0, w, h), p = d.data;
    // flood fill: each white pixel joined to the border is marked when it is first reached, so it goes on the stack
    // once (a typed stack, no array growth). Same pixels as before, several times faster: the opening screen stays
    // smooth while this runs (2026-12-08)
    var n = w * h, seen = new Uint8Array(n), stack = new Int32Array(n), sp = 0;
    function reach(i) {
      if (seen[i]) return;
      var o = i << 2;
      if (p[o] >= 232 && p[o + 1] >= 232 && p[o + 2] >= 232) { seen[i] = 1; p[o + 3] = 0; stack[sp++] = i; }
    }
    for (var x = 0; x < w; x++) { reach(x); reach((h - 1) * w + x); }
    for (var y = 0; y < h; y++) { reach(y * w); reach(y * w + w - 1); }
    while (sp) {
      var i = stack[--sp], px = i % w;
      if (px > 0) reach(i - 1); if (px < w - 1) reach(i + 1);
      if (i >= w) reach(i - w); if (i < n - w) reach(i + w);
    }
    // soften the light fringe next to removed pixels
    for (var j = 0; j < w * h; j++) {
      if (seen[j]) continue;
      var jx = j % w, jy = (j / w) | 0, near = false;
      if ((jx > 0 && seen[j - 1]) || (jx < w - 1 && seen[j + 1]) || (jy > 0 && seen[j - w]) || (jy < h - 1 && seen[j + w])) near = true;
      if (near) { var o = j * 4, lum = (p[o] + p[o + 1] + p[o + 2]) / 3; if (lum > 200) p[o + 3] = Math.max(0, 255 - (lum - 200) * 4.6); }
    }
    g.putImageData(d, 0, 0);
    var x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (var yy = 0; yy < h; yy += 2) for (var xx = 0; xx < w; xx += 2) if (p[(yy * w + xx) * 4 + 3] > 20) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
    var cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, maxSide / Math.max(cw, ch));
    var out = document.createElement('canvas'); out.width = Math.round(cw * s); out.height = Math.round(ch * s);
    var og = out.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(c, x0, y0, cw, ch, 0, 0, out.width, out.height);
    var u = 1254 / w;
    out.crop = { x0: x0 * u, y0: y0 * u, cw: cw * u, ch: ch * u, W: w * u, H: h * u };
    return out;
  }
  function loadArt(ids, maxSide) {
    var T = root.THREE;
    return Promise.all(ids.map(function (id) {
      // 몸·다리 층 그림 (js/part-puppet.js): 있으면 그걸로. CW.PARTS_OFF: 한 장 그림으로 (걸음 시험장에서 견주어 보기)
      var parts = !CW.PARTS_OFF && CW.partAtlases && CW.partPuppet && CW.partAtlases[id], key = parts ? id + '|parts' : id;
      if (cache[key]) return cache[key];
      var puppet = CW.expeditionAtlases && CW.expeditionAtlases[id];
      var field = CW.fieldMotionAtlases && CW.fieldMotionAtlases[id];
      var baked = !field && !puppet && CW.ART_CUT && CW.ART_CUT[id];
      var imageId = parts ? 'pp-' + id : field ? 'motion-' + id : puppet ? id.replace('exmob-', 'exparts-') : baked ? 'ct-' + id : id;
      cache[key] = loadImage((CW.ART_BASE || 'art/') + imageId + '.webp').then(function (img) {
        if (parts) return CW.partPuppet.art(id, parts, img, T, CW.ART_CUT && CW.ART_CUT[id]);
        if (field) {
          var art = CW.expeditionPuppet.atlasArt(id, field, img, T);
          art.fieldMotion = id;
          return art;
        }
        if (puppet) return CW.expeditionPuppet.atlasArt(id, puppet, img, T);
        var cv = baked ? fromBaked(img, baked, maxSide || 512) : cutout(img, maxSide || 512);
        var tex = new T.CanvasTexture(cv); tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 2;
        if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
        return { id: id, tex: tex, aspect: cv.width / cv.height, canvas: cv, crop: cv.crop, rig: (CW.RIGS || {})[id] || (CW.BODY_RIGS || {})[id] || null };
      }).catch(function () { if(field || id.indexOf('exmob-')===0)delete cache[id]; return null; });
      return cache[key];
    })).then(function (list) { var m = {}; list.forEach(function (a) { if (a) m[a.id] = a; }); return m; });
  }
  function hasArt(id) { return AVAILABLE.indexOf(id) >= 0 || MON_ART.indexOf(id) >= 0; }
  // every monster and boss now has its own picture; kind and region stay for older callers
  function resolveArt(id) { return { id: hasArt(id) ? id : MON_ART[0], tint: null }; }
  CW.artCutout = cutout;   // (tools/bake-cutouts.cjs bakes with this very function)
  CW.loadArt = loadArt; CW.resolveArt = resolveArt; CW.ART_IDS = AVAILABLE; CW.MON_ART = MON_ART;
  // gear pictures (white background already removed, 256px)
  CW.GEAR_IMG = {};
  ['hat', 'staff', 'robe', 'belt', 'necklace', 'ear', 'ring'].forEach(function (k) { CW.GEAR_IMG[k] = (CW.ART_BASE || 'art/') + 'g-' + k + '.webp'; });
  // costume pictures load only when a costume is worn or its card is shown
  CW.COSTUME_ART = ['cos1', 'cos2', 'cos3', 'cos4', 'cos5', 'cos6', 'cos7', 'cos8', 'cos9', 'cos10', 'cos11', 'cos12', 'cos13', 'cos14', 'cos15', 'cos16', 'cos17', 'cos18', 'cos19', 'cos20', 'cos21', 'cos22', 'cos23', 'cos24', 'cos25', 'cos26', 'cos27', 'cos28', 'cos29', 'cos30', 'cos31', 'cos32'];
  // 네 방향 중 같은 그림을 쓰는 자리: 멸망 코스튬 2차 아홉 벌은 옆(v2)도 앞 사선(v1) 그림을 쓴다 (원화에 옆모습이 없다)
  // 네 방향 그림을 더 크게 그리는 옷 (2026-12-02, 형: 너무 찌그러져 보인다): 성야의 파수꾼은 별 왕관이 키의 20%라 같은 키에 맞추면 몸이 작아 보임
  CW.COSTUME_VIEW_SCALE = { cos29: 1.2 };
  CW.COSTUME_VIEW_SAME = {};
  ['cos20', 'cos21', 'cos22', 'cos23', 'cos24', 'cos25', 'cos26', 'cos27', 'cos28'].forEach(function (c) { CW.COSTUME_VIEW_SAME[c] = { 2: 1 }; });
})(this);

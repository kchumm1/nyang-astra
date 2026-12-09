// 몸·다리 층 그림 (2026-12-09, 형: 다리가 관절이 없는 것처럼 → 사람처럼 자연스럽게 → 견본 만들어 줘).
// 그림 한 장을 휘면 다리 뒤에 가려져 있던 몸이 없어서 크게 움직일 수 없음 → tools/part-split.py가 다리를 따로 잘라 둔 층
// (art/pp-<id>.webp, js/part-atlases.js)을 여기서 한 그림판으로 엮음: 몸은 촘촘한 판(머리·턱·귀·꼬리는 관절 표시 그대로),
// 다리는 저마다 한 줄 판이 그 다리 뼈에 통째로 실리고 무릎에서 굽음. 움직임은 관절 표시 그림과 같은 코드(scene.js poseMarked).
(function (CW) {
  'use strict';
  // 한 그림: 층 모음 그림(img)과 자리표(P) → 게임이 쓰는 그림 묶음. b: 미리 지운 그림의 자른 자리(js/art-cut.js)
  function art(id, P, img, T, b) {
    var W = P.size[0], H = P.size[1];
    var atlas = document.createElement('canvas'); atlas.width = P.atlas[0]; atlas.height = P.atlas[1];
    atlas.getContext('2d').drawImage(img, 0, 0);
    // 서 있는 모습 그대로의 한 장 (도감 등 그림 한 장을 바라는 곳)
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d');
    P.layers.forEach(function (l) { g.drawImage(atlas, l[5], l[6], l[3], l[4], l[1], l[2], l[3], l[4]); });
    cv.crop = b ? { x0: b[2], y0: b[3], cw: b[4], ch: b[5], W: b[6], H: b[7] } : { x0: 0, y0: 0, cw: 1254, ch: 1254 * H / W, W: 1254, H: 1254 * H / W };
    var tex = new T.CanvasTexture(atlas); tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 2;
    if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    // 다리는 이 그림의 층에 맞춘 자리로 (관절 표시의 다리 대신)
    var mk = {}, base = (CW.MOB_MARKS || {})[id] || { v: 'F' }; for (var k in base) mk[k] = base[k]; mk.L = P.L;
    return { id: id, tex: tex, aspect: W / H, canvas: cv, crop: cv.crop, rig: CW.markedRig(mk), parts: P };
  }
  function geometry(a, T) {
    var P = a.parts, W = P.size[0], H = P.size[1], AW = P.atlas[0], AH = P.atlas[1], rig = a.rig, legCh = rig.legCh || [];
    var pos = [], uv = [], w0 = [], w1 = [], k0 = [], k1 = [], idx = [];
    P.layers.forEach(function (l, order) {
      var leg = l[0], left = l[1], top = l[2], w = l[3], h = l[4], sx = l[5], sy = l[6], ch = leg >= 0 ? legCh[leg] : -1;
      var cols = leg >= 0 ? 4 : Math.max(8, Math.round(40 * w / W)), rows = leg >= 0 ? 14 : Math.max(8, Math.round(56 * h / H)), first = pos.length / 3;
      for (var r = 0; r <= rows; r++) for (var c = 0; c <= cols; c++) {
        var px = left + w * c / cols, py = top + h * r / rows, u = px / W, v = 1 - py / H;
        // (층마다 아주 조금 앞으로: 같은 깊이에 겹쳐 깜빡이지 않게)
        pos.push((u - 0.5) * a.aspect, v, order * 0.002);
        uv.push((sx + px - left) / AW, 1 - (sy + py - top) / AH);
        var ws = [0, 0, 0, 0, 0, 0, 0, 0], ks = [0, 0, 0, 0, 0, 0, 0, 0];
        if (ch >= 0) { ws[ch] = 1; ks[ch] = CW.rigKneeAt(rig, a.crop, u, v)[ch]; }
        else { ws = CW.rigWeightsAt(rig, a.crop, u, v).slice(); for (var q = 0; q < legCh.length; q++) ws[legCh[q]] = 0; }
        for (var j = 0; j < 4; j++) { w0.push(ws[j]); w1.push(ws[j + 4]); k0.push(ks[j]); k1.push(ks[j + 4]); }
      }
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) { var p0 = first + r * (cols + 1) + c, p1 = p0 + cols + 1; idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
    });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aW0', new T.Float32BufferAttribute(w0, 4)); geo.setAttribute('aW1', new T.Float32BufferAttribute(w1, 4));
    geo.setAttribute('aK0', new T.Float32BufferAttribute(k0, 4)); geo.setAttribute('aK1', new T.Float32BufferAttribute(k1, 4));
    geo.setIndex(idx); geo.userData.cached = true;
    return geo;
  }
  CW.partPuppet = { art: art, geometry: geometry };
})(window.CW = window.CW || {});

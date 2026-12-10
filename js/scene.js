(function (root) {
  var CW = root.CW = root.CW || {};
  var T = root.THREE;

  function glowTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
    var r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  }
  CW.GLOW = null;
  // Billboard shader: puppet bones (head, arms, legs, tail, wings bend their own part of the picture),
  // jelly bend from the feet, squash/stretch, white hit flash, ice tint, spell light and a burning dissolve.
  var BB_VS = [
    'uniform float uBend; uniform vec2 uScale; uniform float uH; uniform float uBendLin;',
    'uniform vec2 uBP[8]; uniform float uBA[8]; uniform vec2 uBT[8];',
    // 무릎 (2026-12-09): 다리 뼈의 무릎 아래 몫(aK)은 엉덩이에서 돈 뒤 무릎(uKP, 함께 따라 돈 자리)에서 uKA만큼 한 번 더 돎
    'uniform vec2 uKP[8]; uniform float uKA[8];',
    'attribute vec4 aW0; attribute vec4 aW1; attribute vec4 aK0; attribute vec4 aK1; varying vec2 vUv;',
    // 몸·다리 층 그림 (js/part-puppet.js): uv는 층 모음 안 자리라, 타오르며 사라지는 무늬는 그림 안 자리(vPic)로 — 아니면 다리마다 따로 사라짐
    '#ifdef PART_LAYERS',
    'uniform float uAspect; varying vec2 vPic;',
    '#endif',
    '#ifdef MONSTER_WING_FLEX',
    'uniform float uWingFlex;',
    '#endif',
    // 얼굴 돌리기 (2026-12-09, 형: 보스 쳐다보는 방향도 걸음걸이처럼 — 나오는 방향이 왼쪽인데 얼굴은 아래를 봄): 정면 그림의 머리 타원
    // 안을 공처럼 돌림 — 가운데(눈·코·입)는 보는 쪽으로 많이, 테두리는 그대로라 윤곽이 안 찢어짐. 몸통도 조금 같이(앞쪽 x로).
    // uHead: 머리 타원(그림판 단위 가운데 x·y, 반지름 x·y) · uLook: x 돌림(+ 그림이 보는 쪽 = 그림판 -x), y 들기(+ 위), z 몸통 돌림, w 그림 가로/세로
    '#ifdef FACE_RIG',
    'uniform vec4 uHead; uniform vec4 uLook;',
    '#endif',
    'vec2 rot2(vec2 r, float a) { float c = cos(a), s = sin(a); return vec2(r.x * c - r.y * s, r.x * s + r.y * c); }',
    'void main() { vUv = uv; vec3 p = position; vec2 q = p.xy, d = vec2(0.0); float w[8]; float kn[8];',
    '#ifdef PART_LAYERS',
    '  vPic = vec2(position.x / uAspect + 0.5, position.y);',
    '#endif',
    '  w[0] = aW0.x; w[1] = aW0.y; w[2] = aW0.z; w[3] = aW0.w; w[4] = aW1.x; w[5] = aW1.y; w[6] = aW1.z; w[7] = aW1.w;',
    '  kn[0] = aK0.x; kn[1] = aK0.y; kn[2] = aK0.z; kn[3] = aK0.w; kn[4] = aK1.x; kn[5] = aK1.y; kn[6] = aK1.z; kn[7] = aK1.w;',
    '  for (int i = 0; i < 8; i++) { if (w[i] > 0.001) { vec2 r = q - uBP[i], e = rot2(r, uBA[i]) + uBP[i] + uBT[i];',
    '    if (kn[i] > 0.001 && uKA[i] != 0.0) { vec2 kp = rot2(uKP[i] - uBP[i], uBA[i]) + uBP[i] + uBT[i]; e = mix(e, rot2(e - kp, uKA[i]) + kp, kn[i]); }',
    '    d += w[i] * (e - q); } }',
    '#ifdef MONSTER_WING_FLEX',
    '  float leftReach = length(q - uBP[6]), rightReach = length(q - uBP[7]);',
    '  d.y += uWingFlex * (w[6]*leftReach*leftReach + w[7]*rightReach*rightReach);',
    '#endif',
    '#ifdef FACE_RIG',
    // 머리: x 자리 n이 n + k(1-n²)로 — k가 0.5 아래면 접히지 않음 (돌림 1에서 0.46 — 0.34는 폰·PC 크기에서 거의 안 보였음)
    '  vec2 hn = (q - uHead.xy) / uHead.zw; float hx2 = hn.x * hn.x, hy2 = hn.y * hn.y;',
    '  if (hx2 + hy2 < 1.0) { d.x -= uLook.x * uHead.z * 0.46 * (1.0 - hx2) * sqrt(1.0 - hy2); d.y += uLook.y * uHead.w * 0.24 * (1.0 - hy2) * sqrt(1.0 - hx2); }',
    // 몸통: 그림 전체 타원(발끝은 0이라 발은 땅에 그대로)
    '  vec2 bn = vec2(q.x / (0.5 * uLook.w), (q.y - 0.5) / 0.5); float bx2 = bn.x * bn.x, by2 = bn.y * bn.y;',
    '  if (bx2 + by2 < 1.0) d.x -= uLook.z * 0.5 * uLook.w * 0.16 * (1.0 - bx2) * sqrt(1.0 - by2);',
    '#endif',
    '  p.xy = q + d; float k = clamp(p.y / uH, 0.0, 1.0);',
    '  p.x = p.x * uScale.x + uBend * mix(k * k, k * 0.7, uBendLin) * uH; p.y *= uScale.y;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }'].join('\n');
  var BB_FS = [
    'uniform sampler2D map; uniform vec3 uTint; uniform float uFlash; uniform vec3 uFlashCol; uniform float uFreeze; uniform float uDissolve; uniform vec3 uEdge; uniform vec3 uLight; uniform float uOpacity;',
    'uniform float uArtRole,uDesert; varying vec2 vUv;',
    '#ifdef PART_LAYERS',
    'varying vec2 vPic;',
    '#define DUV vPic',
    '#else',
    '#define DUV vUv',
    '#endif',
    'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }',
    // 표정 (2026-12-09, 형: 얼굴 방향·표정도 자유자재로): 눈 타원(js/face-marks.js, 그림 좌표 y 아래로) 안에서
    //  · 눈꺼풀: 윗꺼풀이 내려오고(깜빡임·졸림) 화나면 안쪽이 더 내려옴, 아랫꺼풀이 둥글게 올라옴(웃음 ^^) — 꺼풀 색은 눈 위·아래 털에서
    //  · 놀람: 눈 안쪽을 크게 · 시선: 눈 안쪽을 보는 쪽으로 (테두리는 그대로)
    // uLid: x 윗꺼풀(0 뜸 ~ 1 감음) y 아랫꺼풀(웃음) z 화남(+)·슬픔(-) w 놀람 · uGaze: 시선 xy(그림 좌표), 눈 A·B의 안쪽 방향 zw
    // uPicMap: 그림 좌표 → 텍스처 자리 (층 그림은 몸 층의 자리)
    '#ifdef FACE_RIG',
    'uniform vec4 uEyeA; uniform vec4 uEyeB; uniform vec4 uLid; uniform vec4 uGaze; uniform vec4 uPicMap; uniform vec4 uPaint;',
    'void eyeFx(vec2 pic, vec4 E, float inner, inout vec2 uv, inout float cov, inout vec2 lidPic, inout vec2 lidUp, inout vec2 lidDn, inout float lash, inout float sk, inout vec2 skinPic, inout vec4 pe) {',
    '  vec2 r = (pic - E.xy) / E.zw; float l = length(r); if (l > 1.6) return;',
    // 눈을 감고(^^) 그려진 그림(js/face-marks.js FACE_PAINT, uPaint): 그려진 눈을 눈가 털 색으로 덮고(sk) 뜬 눈을 그림(pe) — 눈동자는
    // 시선을 따르고 놀라면 커지며, 아래쪽이 밝은 둥근 눈동자에 흰 반짝임 둘(다른 슬라임 보스들의 눈처럼). 꺼풀은 그 위에 그대로
    '  if (uPaint.w > 0.5 && l < 1.1) { float pm = 1.0 - smoothstep(0.86, 1.06, l); vec2 g = (r - uGaze.xy * 0.35) / (1.0 + uLid.w * 0.25); float pr = length(g * vec2(1.05, 0.9));',
    '    vec3 ec = mix(uPaint.rgb * 1.3, uPaint.rgb * 0.3, smoothstep(-0.2, 0.75, pr - g.y * 0.45));',
    '    ec = mix(ec, vec3(1.0), max(1.0 - smoothstep(0.15, 0.21, length(g - vec2(-0.2, -0.3))), 0.8 * (1.0 - smoothstep(0.05, 0.09, length(g - vec2(0.2, 0.24))))));',
    '    float body = (1.0 - smoothstep(0.62, 0.7, pr)) * pm; if (pm > sk) { sk = pm; skinPic = E.xy + vec2(-inner * 1.6, 0.0) * E.zw; } if (body > pe.a) pe = vec4(ec, body); }',
    '  float k = 1.0 - smoothstep(0.0, 1.45, l);',
    '  vec2 rs = r * (1.0 - uLid.w * 0.28 * k) - uGaze.xy * 0.3 * k;',
    '  uv = (E.xy + rs * E.zw) * uPicMap.xy + uPicMap.zw;',
    '  float m = 1.0 - smoothstep(0.92, 1.12, l); if (m <= 0.0) return;',
    '  float ix = r.x * inner, up = clamp(uLid.x + max(0.0, uLid.z) * 0.3, 0.0, 1.0);',
    // 윗꺼풀 선: 뜨면 눈 위 바깥(-1.15), 감으면 가운데 조금 아래(0.2) · 가운데가 처지게 둥글게 · 화나면 안쪽이 내려감, 슬프면 바깥이 내려감
    '  float lidY = -1.15 + 1.35 * up + 0.28 * up * (1.0 - r.x * r.x) + uLid.z * 0.62 * ix;',
    '  float lowY = 1.15 - 2.2 * max(uLid.y, up * 0.43) * (1.0 - 0.45 * r.x * r.x);',
    // (거의 감으면 아랫꺼풀이 윗꺼풀 선까지 올라와 만남 — 눈꼬리 쪽에 틈이 남아 감은 눈이 반쯤 뜬 눈처럼 보였음)
    '  lowY = mix(lowY, lidY + 0.03, smoothstep(0.6, 0.95, up));',
    '  float cu = (up > 0.003 || uLid.z > 0.003 || uLid.z < -0.003) ? 1.0 - smoothstep(lidY - 0.08, lidY + 0.08, r.y) : 0.0;',
    '  float cl = (uLid.y > 0.003 || up > 0.003) ? smoothstep(lowY - 0.08, lowY + 0.08, r.y) : 0.0;',
    // 꺼풀 색: 눈 바깥 옆(같은 높이의 눈가 털)에서 — 눈 위는 눈썹·왕관, 눈 아래는 부리·입이 걸리는 그림이 많았음 (옆이 그림 밖이면 눈 위에서)
    // (세 곳 — 바깥 옆·위·아래 — 중 가장 밝은 살색을 main에서 고름: 눈가에 굵은 테·눈썹이 그려진 그림은 한 곳만 보면 검은 선을 집어 꺼풀이 검게 되어
    // 감아도 뜬 눈처럼 보였음)
    '  float c = max(cu, cl) * m; if (c > cov) { cov = c; lidPic = E.xy + vec2(-inner * 1.9, r.y * 0.2) * E.zw; lidUp = E.xy + vec2(r.x * 1.05, -1.75) * E.zw; lidDn = E.xy + vec2(r.x * 0.9, 1.75) * E.zw; }',
    '  float lw = 0.13 * m * step(-1.0, lidY) * step(lidY, 1.1);',
    '  lash = max(lash, (1.0 - smoothstep(0.0, lw + 0.001, abs(r.y - lidY))) * step(0.003, abs(up) + abs(uLid.z)) * m);',
    '  if (uLid.y > 0.05) lash = max(lash, 0.6 * (1.0 - smoothstep(0.0, 0.1, abs(r.y - lowY))) * m * step(lowY, 1.05));',
    '}',
    '#endif',
    'void main() {',
    '  vec2 tuv = vUv;',
    '#ifdef FACE_RIG',
    '#ifdef PART_LAYERS',
    '  vec2 pic = vec2(vPic.x, 1.0 - vPic.y);',
    '#else',
    '  vec2 pic = vec2(vUv.x, 1.0 - vUv.y);',
    '#endif',
    '  float cov = 0.0, lash = 0.0, sk = 0.0; vec2 lidPic = pic, lidUp = pic, lidDn = pic, skinPic = pic; vec4 pe = vec4(0.0);',
    '  if (uEyeA.z > 0.0) eyeFx(pic, uEyeA, uGaze.z, tuv, cov, lidPic, lidUp, lidDn, lash, sk, skinPic, pe);',
    '  if (uEyeB.z > 0.0) eyeFx(pic, uEyeB, uGaze.w, tuv, cov, lidPic, lidUp, lidDn, lash, sk, skinPic, pe);',
    '  vec4 t = texture2D(map, tuv);',
    '  if (sk > 0.001) { vec4 S = texture2D(map, skinPic * uPicMap.xy + uPicMap.zw); t.rgb = mix(t.rgb, S.rgb, sk); } if (pe.a > 0.001) t.rgb = mix(t.rgb, pe.rgb, pe.a);',
    '  if (cov > 0.001) { vec4 L1 = texture2D(map, lidPic * uPicMap.xy + uPicMap.zw), L2 = texture2D(map, lidUp * uPicMap.xy + uPicMap.zw), L3 = texture2D(map, lidDn * uPicMap.xy + uPicMap.zw);',
    '    vec3 Y = vec3(0.3, 0.59, 0.11); float y1 = dot(L1.rgb, Y) * step(0.85, L1.a), y2 = dot(L2.rgb, Y) * step(0.85, L2.a), y3 = dot(L3.rgb, Y) * step(0.85, L3.a);',
    '    vec3 L = y1 >= y2 && y1 >= y3 ? L1.rgb : y2 >= y3 ? L2.rgb : L3.rgb; t.rgb = mix(t.rgb, L * (uPaint.w > 1.5 ? 0.28 : 0.94), cov); }',
    '  t.rgb = mix(t.rgb, vec3(0.13, 0.07, 0.12), lash * 0.9);',
    '#else',
    '  vec4 t = texture2D(map, tuv);',
    '#endif',
    '  if (t.a < 0.06) discard;',
    '  vec3 c = t.rgb * uTint; float lum = dot(c, vec3(0.3, 0.59, 0.11));',
    '  c = mix(c, vec3(lum * 0.55 + 0.25, lum * 0.8 + 0.38, lum * 0.6 + 0.62), uFreeze * 0.75);',
    '  if(uDesert>.5 && uArtRole>.5){',
    '    float up=texture2D(map,vUv+vec2(-.0035,.007)).a, down=texture2D(map,vUv+vec2(.004,-.005)).a;',
    '    float ink=smoothstep(.10,.69,t.a-min(up,down)); c=mix(c,vec3(.17,.083,.14),ink*.56);',
    '    c=mix(c,vec3(1.,.885,.66),smoothstep(.20,.78,t.a-up)*.66);',
    '    if(uArtRole>1.5){vec2 p=vUv; float mask=max(max(1.-smoothstep(.06,.16,length(p-vec2(.24,.18))),1.-smoothstep(.06,.17,length(p-vec2(.67,.20)))),1.-smoothstep(.05,.14,length(p-vec2(.36,.79))));',
    '      float ruby=mask*smoothstep(.08,.32,t.r-t.g)*smoothstep(.12,.45,t.b); c+=ruby*vec3(.12,.008,.036);',
    '      c+=ruby*smoothstep(.43,.76,t.r)*smoothstep(.29,.61,t.b)*vec3(.18,.084,.095);}',
    '  }',
    '  c += uLight * (0.25 + 0.75 * lum);',
    '  c = mix(c, uFlashCol, uFlash);',
    '#ifdef EXPEDITION_MOB',
    '  if (uFlash > .02) {',
    '    vec2 offset = vec2(.004, .004);',
    '    float rim = min(min(texture2D(map, vUv + vec2(offset.x,0.)).a, texture2D(map, vUv - vec2(offset.x,0.)).a),',
    '                    min(texture2D(map, vUv + vec2(0.,offset.y)).a, texture2D(map, vUv - vec2(0.,offset.y)).a));',
    '    c = mix(c, vec3(1.,.96,.79), (1. - rim) * min(1., uFlash * 3.));',
    '  }',
    '#endif',
    '  if (uDissolve > 0.0) { float v = vn(DUV * vec2(10.0, 16.0)) * 0.5 + vn(DUV * vec2(27.0, 31.0)) * 0.12 + DUV.y * 0.42;',
    '    if (v < uDissolve) discard; float e = 1.0 - smoothstep(uDissolve, uDissolve + 0.07, v); c = mix(c, uEdge * 1.6 + vec3(0.25), e); }',
    '  gl_FragColor = vec4(min(c, vec3(1.0)), t.a * uOpacity); }'].join('\n');
  // costume aura: a slightly larger copy of the picture behind it, blurred, coloured and rising like flames
  var AURA_FS = [
    'uniform sampler2D map; uniform vec3 uCol; uniform vec3 uCol2; uniform float uTime; uniform float uAmt; uniform float uAdd;',
    'varying vec2 vUv;',
    'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'void main() {',
    '  float n = vn(vUv * vec2(6.0, 8.0) + vec2(0.0, -uTime * 1.2)) * 0.65 + vn(vUv * vec2(14.0, 18.0) + vec2(uTime * 0.3, -uTime * 2.1)) * 0.35;',
    '  vec2 uv = vUv + vec2((n - 0.5) * 0.03, -n * 0.035);',
    '  float a = 0.0;',
    '  for (int i = 0; i < 8; i++) { float g = float(i) * 0.785; a += texture2D(map, uv + vec2(cos(g), sin(g)) * 0.024).a; }',
    '  a = a * 0.075 + texture2D(map, uv).a * 0.4;',
    '  float f = a * (0.35 + 0.85 * n) * (0.7 + 0.45 * vUv.y);',
    '  vec3 c = mix(uCol, uCol2, smoothstep(0.45, 0.9, n));',
    '  gl_FragColor = uAdd > 0.5 ? vec4(c * f * uAmt * 2.4, min(1.0, f * uAmt * 1.3)) : vec4(c * (0.75 + 0.35 * n), min(1.0, f * uAmt * 1.15)); }'].join('\n');
  // Quiet costume finish (the 멸망 costumes added 2026-11-14): instead of a thick coloured halo, light lives ON the armour —
  // a thin rim of light at the edges, a narrow glint that sweeps over the costume now and then, and a few jewel twinkles
  // on its brightest spots. Additive, only where the costume picture is.
  var SHEEN_FS = [
    'uniform sampler2D map; uniform vec3 uCol; uniform vec3 uCol2; uniform float uTime; uniform float uRim; uniform float uSweep; uniform float uGlint; uniform float uPeriod; uniform float uRainbow;',
    'varying vec2 vUv;',
    'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'vec3 hue(float t) { return clamp(abs(mod(t * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }',
    'void main() {',
    '  vec4 t = texture2D(map, vUv); float a = t.a; if (a < 0.02) discard;',
    '  float ring = 0.0;',
    '  for (int i = 0; i < 8; i++) { float g = float(i) * 0.785; ring += texture2D(map, vUv + vec2(cos(g), sin(g)) * 0.014).a; }',
    '  float rim = a * clamp(1.0 - ring * 0.125, 0.0, 1.0);',
    '  float lum = dot(t.rgb, vec3(0.3, 0.59, 0.11));',
    '  float ph = fract(uTime / uPeriod); float pos = -0.35 + ph * 2.6;',
    '  float d = vUv.y * 0.9 + vUv.x * 0.45;',
    '  float band = exp(-pow((d - pos) / 0.045, 2.0)) + 0.5 * exp(-pow((d - pos + 0.11) / 0.018, 2.0));',
    '  float sweep = band * a * smoothstep(0.2, 0.85, lum);',
    '  vec2 gg = vUv * 13.0; vec2 cell = floor(gg); vec2 fp = fract(gg) - 0.5; float r = h(cell);',
    '  float on = step(0.72, r) * smoothstep(0.35, 0.7, lum);',
    '  float bl = pow(max(0.0, sin(uTime * (0.9 + r * 1.2) + r * 40.0)), 10.0);',
    '  float crs = max(exp(-abs(fp.x) * 26.0) * exp(-abs(fp.y) * 4.0), exp(-abs(fp.y) * 26.0) * exp(-abs(fp.x) * 4.0));',
    '  float glint = on * bl * (crs + exp(-dot(fp, fp) * 90.0)) * a * 1.6;',
    '  vec3 tint = mix(uCol2, hue(fract(vUv.y * 0.8 + vUv.x * 0.3 + uTime * 0.05)), uRainbow);',
    '  vec3 c = mix(vec3(1.0), uCol, 0.45) * rim * uRim + (t.rgb * 1.35 + mix(vec3(0.25), tint * 0.3, 0.5)) * sweep * uSweep + mix(vec3(1.0), tint, 0.3) * glint * uGlint;',
    '  gl_FragColor = vec4(c, 1.0); }'].join('\n');


  function spring(k, c) { return { x: 0, v: 0, target: 0, k: k, c: c }; }
  function stepSpring(s, dt) { var a = -s.k * (s.x - s.target) - s.c * s.v; s.v += a * dt; s.x += s.v * dt; }

  // 안티앨리어싱 (설정, 2026-11-17): chosen when the 3D picture is made, so a change takes effect after the game is opened
  // again. Not chosen: off on a phone with a sharp screen (2× and more, edges are fine without it there), on elsewhere.
  CW.aaOn = function () {
    var v = null; try { v = localStorage.getItem('cw-aa'); } catch (e) { /* storage blocked */ }
    if (v === 'on') return true; if (v === 'off') return false;
    return !(CW.PHONE && (window.devicePixelRatio || 1) >= 2);
  };
  function createScene(canvas, overlay) {
    var GLOW = CW.GLOW = CW.GLOW || glowTexture();
    // 발열 (2026-11-17): a phone draws at most 1.5× its CSS size (see size()), and on a sharp screen (2× and more) the
    // edges are already fine without smoothing, which costs the most at that size
    var PHONE = !!CW.PHONE;
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: CW.aaOn(), alpha: true, powerPreference: PHONE ? 'default' : 'high-performance' });
    if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
    // 셰이더 오류 기록을 읽지 않음 (2026-12-08, 형: 아직도 업데이트 화면 버벅여): 읽으면 셰이더를 만들 때마다 GPU가 다 엮을 때까지
    // 메인 스레드가 멈춰 기다림(접속 화면 동안 가장 긴 멈춤). 셰이더를 고칠 때는 주소에 ?shaderlog
    if (renderer.debug && !/[?&]shaderlog/.test(location.search)) renderer.debug.checkShaderErrors = false;
    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(38, 1, 0.5, 140);
    var lookAt = new T.Vector3(0, 0.55, -0.4), PITCH = 0.87, CAM_D = 16, H_HALF = 0.185, baseFov = 44;
    var camBase = new T.Vector3(0, lookAt.y + CAM_D * Math.sin(PITCH), lookAt.z + CAM_D * Math.cos(PITCH));
    var viewShift = 0, viewShiftT = 0, vw = 360, vh = 640, shiftX = false;
    // The two lane views frame the field by width. Centered hunting keeps its upright movement bounds.
    // LAND_UP of the screen's height the fight sits higher there, so the wizard (low in the field) stays clear of the
    // skills at the bottom right
    var laneActive = false, centeredHunt = false, fieldAspect = 1, fieldFov = 38, LAND_FX = 1.3, LAND_UP = 0.1;
    // PC 무대 (2026-12-06, docs/PC판-설계.md 1단계, 형: 모바일 게임을 PC화 — 화면이 크니까 보이는 구조부터 PC에 맞게).
    // On a computer (html.pc, js/display-host.js) the fight is a wide arena seen from above at a slant: the wizard in the
    // middle, monsters all round it across the whole width of the screen (not the phone's narrow column, not the phone's
    // sideways lane). PC_FX widens the ground monsters may use; the screen's own edges (viewBox) still keep them in sight.
    // Upright phones never get this (pcArena false); a phone held sideways does in its usual view (below, 2026-12-09).
    var pcArena = false, pcHost = false, PC_FX = 2.8, PC_VIEW_X = 0.86;
    // (2026-12-09, 형: 휴대폰 가로화면도 지금 PC처럼, 36도로 똑같이) a phone held sideways in its usual view (설정 › 가로 시점 넓게,
    // landView 'center') fights on the same wide arena: pcArena is the arena, pcHost only the computer itself (its kept wheel
    // zoom, the middle button, its wide pictures)
    // 넓은 시야 (2026-12-08, 형: PC판 스킬이 카메라 구도 때문에 잘 안 보여 → 더 넓게, 편안한 시야, 자연스러운 움직임, 화면 전체에서
    // 우르르). The lens was about 22° tall (the phone's width of ground across a wide screen's height): the wizard filled a
    // fifth of the screen and pillars, trees and what falls from the sky ran off its top. PC_FOV opens it to 33° (12/08,
    // then 36° the same day: 형 「시야를 조금 더 넓게」): the field's depth (FIELD z -4.6 … 3.8) fills the screen, room above for tall
    // spells, and the ground monsters may use is widened to the screen's edges (PC_FX). Monsters keep PC_SPREAD further
    // apart and from the wizard, and come in from beyond the screen's real edges (edgeStart).
    var PC_FOV = 36, PC_SPREAD = 1.15, PC_VIEW_TOP = 0.62, PC_VIEW_BOT = -0.55;
    // (폰 가로 넓은 무대 2026-12-09) a phone held sideways is only 375-412 of the page's pixels tall and its bars are about
    // as tall as the computer's 900-tall layout's: the top bar (stage, 전투력) and the skills each take a quarter of the
    // height there. A monster's middle keeps PH_TOP / PH_BOT pixels from the top and the bottom instead of a share
    // (at 667×375 a bat stood under 전투력 and a cobra on the stage's star line).
    var PH_TOP = 112, PH_BOT = 108;
    function arenaTop() { return pcHost ? PC_VIEW_TOP : Math.max(0.3, 1 - 2 * PH_TOP / Math.max(240, cssH)); }
    function arenaBot() { return pcHost ? PC_VIEW_BOT : -Math.max(0.3, 1 - 2 * PH_BOT / Math.max(240, cssH)); }
    // 가로 시점 (2026-11-17, 형: 세로는 xy축이 잘 구별돼 스킬이 어디서 나오는지 보이는데 가로는 안 보이고 좁다 → 옆에서·멀리서
    // 둘 다, 멀리서도 방향이 애매하지 않게). Sideways the fight runs along the screen, a lane: the wizard keeps to the left
    // third, every monster stays to its right and comes in from the right edge, so each spell visibly flies left → right.
    // 'side': the camera turned a quarter (LANE_YAW) and a little lower (PITCH_SIDE), so the field's long depth runs
    // across the wide screen and what rises or falls has more height; 'far': the front view, further back (LAND_HALF_FAR).
    // Upright nothing of this applies (laneActive false).
    var landView = 'center', LANE_YAW = Math.PI / 2, PITCH_SIDE = 0.66, LAND_HALF_SIDE = 5.6, LAND_HALF_FAR = 6.6, LANE_GAP = 0.9;
    var LcY = 1, LsY = 0, laneFrame = 0;
    function sideView() { return laneActive && landView === 'side'; }
    function homeYaw() { return sideView() ? LANE_YAW : 0; }
    function pitchNow() { return sideView() ? PITCH_SIDE : PITCH; }
    // along the lane (u, + toward the monsters = the screen's right) and across it (v, + toward the camera)
    function laneU(x, z) { return x * LcY - z * LsY; }
    function laneV(x, z) { return x * LsY + z * LcY; }
    function fromLane(u, v) { return { x: u * LcY + v * LsY, z: -u * LsY + v * LcY }; }
    // the canvas's size on the page, kept up to date by the browser (ResizeObserver) instead of being read for every
    // damage number: reading it right after numbers were added makes the browser lay the page out again each time,
    // and a spell that hits the whole crowd at once did that once per monster (a stall on phones)
    var cssW = 360, cssH = 640;
    if (window.ResizeObserver) new window.ResizeObserver(function () { cssW = canvas.clientWidth; cssH = canvas.clientHeight; }).observe(canvas);
    camera.position.copy(camBase); camera.lookAt(lookAt);
    // ---------- turning the camera by hand (the user, 2026-11-17: 360도 회전 + 확대, 3초 뒤 원래 자리로, 둘 다) ----------
    // One finger dragged across the fight turns the camera round it (a whole turn and more); two fingers pinch the
    // lens in and out (ORB_ZMIN..ORB_ZMAX of the usual view's width). ORB_BACK seconds after the last finger lifts, both ease back
    // to the usual view, so a fight left running (방치, auto hunting) always looks as it was made to.
    // Pictures standing on the field (the wizard, monsters, the little ones, props) turn with the camera (yaw), and
    // left/right facing is worked out on the screen (scrX), not along the field's x.
    // Monsters are still kept inside the USUAL view (homeCam), so turning the camera never moves the fight about.
    var ORB_ZMIN = 0.62, ORB_ZMAX = 1.45, ORB_BACK = 3;
    var orb = { yaw: 0, zoom: 1, idle: 99, ptr: {}, n: 0, moved: false, x0: 0, y0: 0, yaw0: 0, d0: 0, z0: 1, back: 0 };
    // PC (pcArena): the wheel's zoom is the player's own and stays (kept in storage, 'cw-pc-zoom2' — a new key with the wider lens of 2026-12-08, so an old zoom does not stack on it); only a turn by hand
    // goes back after ORB_BACK. The middle button puts both back at once. Phones: zoom goes back as before.
    var pcZoom = 1;
    try { pcZoom = Math.max(ORB_ZMIN, Math.min(ORB_ZMAX, +localStorage.getItem('cw-pc-zoom2') || 1)); } catch (e) { /* no storage */ }
    function homeZoom() { return pcHost ? pcZoom : 1; }
    function savePcZoom(z) { pcZoom = z; try { localStorage.setItem('cw-pc-zoom2', String(Math.round(z * 1000) / 1000)); } catch (e) { /* no storage */ } }
    var cY = 1, sY = 0;   // cos / sin of orb.yaw, kept for this frame
    var homeCam = new T.PerspectiveCamera(38, 1, 0.5, 140), homeInv = new T.Matrix4();
    // where a field direction (dx, dz) goes across the screen: + is to the right
    function scrX(dx, dz) { return dx * cY - dz * sY; }
    // a point of a standing picture — px across it, py up it (tilted back by TILT), plus toward the camera — as an
    // offset on the field, with the picture turned to the camera
    function bbPt(px, py, toward) { var a = px, c = -py * SIN_T + (toward || 0); return new T.Vector3(a * cY + c * sY, py * COS_T, -a * sY + c * cY); }
    function orbPtrs() { var a = []; for (var k in orb.ptr) a.push(orb.ptr[k]); return a; }
    function orbDown(e) {
      // the middle button: the usual view again, at once (a computer)
      if (e.pointerType === 'mouse' && e.button === 1 && pcHost) { savePcZoom(1); orb.idle = ORB_BACK; orb.back = 0; if (e.cancelable) e.preventDefault(); return; }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      orb.ptr[e.pointerId] = { x: e.clientX, y: e.clientY }; orb.n = orbPtrs().length; orb.idle = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* an old browser */ }
      var p = orbPtrs();
      if (orb.n === 1) { orb.moved = false; orb.x0 = e.clientX; orb.y0 = e.clientY; orb.yaw0 = orb.yaw; }
      else if (orb.n === 2) { orb.d0 = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1; orb.z0 = orb.zoom; orb.moved = true; }
      if (e.cancelable) e.preventDefault();
    }
    function orbMove(e) {
      var q = orb.ptr[e.pointerId]; if (!q) return;
      q.x = e.clientX; q.y = e.clientY; orb.idle = 0;
      var p = orbPtrs();
      if (p.length >= 2) {
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
        orb.zoom = Math.max(ORB_ZMIN, Math.min(ORB_ZMAX, orb.z0 * orb.d0 / d));
      } else if (p.length === 1) {
        var dx = e.clientX - orb.x0;
        // a small wobble of the finger is a tap, not a turn
        if (!orb.moved && Math.abs(dx) + Math.abs(e.clientY - orb.y0) < 7) return;
        orb.moved = true;
        orb.yaw = orb.yaw0 - dx / Math.max(200, cssW) * Math.PI * 1.6;
      }
      if (e.cancelable) e.preventDefault();
    }
    function orbUp(e) {
      if (!orb.ptr[e.pointerId]) return;
      delete orb.ptr[e.pointerId]; orb.n = orbPtrs().length; orb.idle = 0;
      // one finger left after a pinch: carry on turning from where it is now
      var p = orbPtrs(); if (p.length === 1) { orb.x0 = p[0].x; orb.y0 = p[0].y; orb.yaw0 = orb.yaw; }
    }
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', orbDown);
    canvas.addEventListener('pointermove', orbMove);
    canvas.addEventListener('pointerup', orbUp);
    canvas.addEventListener('pointercancel', orbUp);
    canvas.addEventListener('lostpointercapture', orbUp);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // iPhone Safari: its own pinch (page zoom) must not start on the fight
    canvas.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    // a computer: the wheel zooms too
    canvas.addEventListener('wheel', function (e) {
      orb.zoom = Math.max(ORB_ZMIN, Math.min(ORB_ZMAX, orb.zoom * Math.exp(e.deltaY * 0.0012))); orb.back = 0;
      if (pcHost) savePcZoom(orb.zoom); else orb.idle = 0;
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('auxclick', function (e) { if (e.button === 1 && e.cancelable) e.preventDefault(); });
    function orbTick(rdt) {
      if (orb.n > 0) { orb.idle = 0; orb.back = 0; } else orb.idle += rdt;
      // back to the usual turn: 0, or a quarter turn in the sideways side view (가로 시점)
      var hY = homeYaw(), hZ = homeZoom();
      if (orb.n === 0 && orb.idle > ORB_BACK && (orb.yaw !== hY || orb.zoom !== hZ)) {
        if (!orb.back) {
          // the long way round is never taken: from 350° it comes back the last 10°. A slow start and a soft landing,
          // longer for a bigger turn (0.7 s … 1.6 s)
          var y = (orb.yaw - hY) % (Math.PI * 2); if (y > Math.PI) y -= Math.PI * 2; if (y < -Math.PI) y += Math.PI * 2;
          orb.back = { y: y, z: orb.zoom, t: 0, d: 0.7 + Math.max(Math.abs(y) / Math.PI, Math.abs(orb.zoom - hZ) * 1.5) * 0.9 };
        }
        var B = orb.back; B.t += rdt; var k = Math.min(1, B.t / B.d), e = k * k * (3 - 2 * k);
        orb.yaw = hY + B.y * (1 - e); orb.zoom = B.z + (hZ - B.z) * e;
        if (k >= 1) { orb.yaw = hY; orb.zoom = hZ; orb.back = 0; }
      }
      cY = Math.cos(orb.yaw); sY = Math.sin(orb.yaw);
    }
    // Zoom is the lens (field of view), so zooming in is the same picture made bigger (the painted backdrop is scaled with it)
    homeCam.position.copy(camBase); homeCam.lookAt(lookAt); homeCam.updateMatrixWorld(); homeInv.copy(homeCam.matrixWorld).invert(); homeCam.projectionMatrix.copy(camera.projectionMatrix);
    scene.add(new T.HemisphereLight(0xffffff, 0x666688, 0.85));
    var sun = new T.DirectionalLight(0xffffff, 0.7); sun.position.set(3, 8, 6); scene.add(sun);

    var world = new T.Group(); scene.add(world);
    var heroGroup = new T.Group(); heroGroup.position.set(-1.3, 0, 0.3); scene.add(heroGroup);
    var auraGroup = new T.Group(); heroGroup.add(auraGroup);
    var cosGroup = new T.Group(); heroGroup.add(cosGroup);
    var cos = { fx: null, aura: null, glow: null };
    var mobGroup = new T.Group(); scene.add(mobGroup);
    var fxGroup = new T.Group(); scene.add(fxGroup);

    var quality = 'high', phoneLite = false, pixel = false, time = 0, region = -1;
    var hero = null, mobs = [], dying = [], ambient = null, ambientVel = null;
    var hooks = { land: null, die: null };

    // the pixel ratio the full 높음 draws at here (a phone 1.5×; a computer 2×, 3× on the 컴퓨터 화면): also the size the
    // test drawing measures at (js/gfx-probe.js, 2026-12-09)
    function topRatio() {
      var dpr = window.devicePixelRatio || 1;
      return Math.min(dpr, PHONE ? 1.5 : document.documentElement.classList.contains('pc') ? 3 : 2);
    }
    function size() {
      var w = canvas.clientWidth || 360, h = canvas.clientHeight || 420;
      var dpr = window.devicePixelRatio || 1;
      // (PC판 5단계) the computer's page is zoomed (js/display-host.js), so the game sees its screen's pixels times that
      // zoom: 2.4 on a 4K screen at 150 %. At 높음 it draws every one of them there (capped at 2 it was 83 % of the screen,
      // a little soft); 자동 still steps down to 중간 (1.5) when the frames slow.
      var pr = quality === 'high' ? (PHONE && phoneLite ? Math.min(dpr, 1.25) : topRatio())
        : quality === 'mid' ? Math.min(dpr, PHONE ? 1.25 : 1.5) : 1;
      if (pixel) { renderer.setPixelRatio(1); renderer.setSize(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3)), false); canvas.style.imageRendering = 'pixelated'; }
      else { renderer.setPixelRatio(pr); renderer.setSize(w, h, false); canvas.style.imageRendering = 'auto'; }
      camera.aspect = w / h; vw = w; vh = h; cssW = canvas.clientWidth; cssH = canvas.clientHeight;
      // keep the same width of ground on every phone; tall screens simply see more ground above and below
      var wasLane = laneActive, wasPc = pcArena;
      var wide = CW.isLand ? CW.isLand() : w / h >= 1.2;
      pcHost = document.documentElement.classList.contains('pc');
      pcArena = wide && (pcHost || landView === 'center');
      if (pcArena !== wasPc && bgEl.dataset.backdrop) showBackdrop(bgEl.dataset.backdrop);   // (PC판 5단계) its own wide picture, or back to the phone's
      centeredHunt = !pcArena && wide && landView === 'center';
      // laneActive enables the two original lane formations. Centered hunting uses the upright field.
      laneActive = !pcArena && landView !== 'center' && w / h > 1.1;
      if (laneActive !== wasLane) laneTurn();
      bgEl.classList.toggle('center-hunt', centeredHunt);
      // The reference camera constrains movement. Keep its upright frustum independent of the wide drawing camera.
      fieldAspect = centeredHunt ? h / w : w / h;
      fieldFov = pcArena ? PC_FOV : Math.max(22, Math.min(60, 2 * Math.atan(Math.tan(H_HALF) / Math.min(fieldAspect, 0.95)) * 180 / Math.PI));
      var half = landView === 'far' ? LAND_HALF_FAR : LAND_HALF_SIDE;
      baseFov = laneActive ? Math.max(8, 2 * Math.atan(half / (CAM_D * w / h)) * 180 / Math.PI)
        : centeredHunt ? 24 : fieldFov;
      camera.fov = baseFov; applyShift(); camera.updateProjectionMatrix();
      homeCam.fov = centeredHunt ? fieldFov : baseFov; homeCam.aspect = fieldAspect; homeCam.updateProjectionMatrix();
      if (bgEl.dataset.backdrop) fitGround();   // the picture's ground line moves with the screen's size
    }

    // a menu over part of the fight pushes the view away from it: up from a sheet below (upright), left from a drawer at
    // the right (sideways, ax 'x')
    function applyShift() {
      var s = viewShift > 0.002 ? viewShift : 0, ox = shiftX ? s * vw : 0, oy = (shiftX ? 0 : s * vh) + (laneActive ? LAND_UP * vh : 0);
      if (ox || oy) camera.setViewOffset(vw, vh, ox, oy, vw, vh); else camera.clearViewOffset();
    }
    function setViewShift(f, ax) { viewShiftT = f; if (ax) shiftX = ax === 'x'; }
    // the lane's direction follows the camera's usual turn; the camera goes straight to it (turning the phone, or picking
    // the other view in 설정)
    function laneTurn() { var h = homeYaw(); LcY = Math.cos(h); LsY = Math.sin(h); LB.f = -9; if (orb.n === 0) { orb.yaw = h; orb.back = 0; } }
    function setLandView(v) {
      v = v === 'far' || v === 'side' ? v : 'center';
      if (v === landView) return;
      var wasLane = laneActive;
      landView = v; size();
      if (wasLane && laneActive) laneTurn();
    }
    // ---------- region dressing ----------
    function lambert(c) { return new T.MeshLambertMaterial({ color: c }); }
    function add(geo, mat, x, y, z, s, parent) { var m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (s) m.scale.setScalar(s); (parent || world).add(m); return m; }
    function rnd(seed) { var a = seed; return function () { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; }; }
    var PROPS = [
      function flowers(R, acc) { for (var i = 0; i < 26; i++) { var x = -7 + R() * 14, z = -1.6 - R() * 5; add(new T.CylinderGeometry(0.02, 0.02, 0.3, 5), lambert(0x4f9a3c), x, 0.15, z); add(new T.SphereGeometry(0.11, 8, 6), lambert([0xff9fc8, 0xfff27a, 0xffffff, 0xb58cff][i % 4]), x, 0.33, z); } },
      function mushrooms(R) { for (var i = 0; i < 14; i++) { var x = -7 + R() * 14, z = -1.6 - R() * 5, s = 0.6 + R() * 1.2; add(new T.CylinderGeometry(0.12, 0.15, 0.5, 8), lambert(0xfff0d8), x, 0.25 * s, z, s); var cap = add(new T.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert(i % 3 ? 0xe8544e : 0xb06bd8), x, 0.5 * s, z, s); cap.scale.y *= 0.7; } },
      function desert(R) { for (var i = 0; i < 12; i++) { var x = -7 + R() * 14, z = -1.8 - R() * 5, s = 0.7 + R(); add(new T.CylinderGeometry(0.16, 0.18, 0.9, 8), lambert(0x5cae5c), x, 0.45 * s, z, s); add(new T.SphereGeometry(0.16, 8, 6), lambert(0x5cae5c), x, 0.9 * s, z, s); } add(new T.ConeGeometry(2.2, 2.2, 4), lambert(0xe2b866), -4.5, 1.1, -8).rotation.y = 0.6; add(new T.ConeGeometry(1.5, 1.5, 4), lambert(0xd9a95a), 4.8, 0.75, -7).rotation.y = 0.3; },
      function ice(R) { for (var i = 0; i < 16; i++) { var x = -7 + R() * 14, z = -1.6 - R() * 5, s = 0.5 + R() * 1.4; var m = add(new T.OctahedronGeometry(0.35, 0), new T.MeshLambertMaterial({ color: 0xbfe6ff, emissive: 0x335577 }), x, 0.35 * s, z, s); m.scale.y *= 1.8; m.rotation.y = R() * 3; } },
      function volcano(R) { add(new T.ConeGeometry(4, 4.5, 10), lambert(0x3a1c18), 0, 2.2, -10); for (var i = 0; i < 14; i++) { var x = -7 + R() * 14, z = -1.6 - R() * 5, s = 0.5 + R(); add(new T.DodecahedronGeometry(0.35, 0), new T.MeshLambertMaterial({ color: 0x2a1512, emissive: i % 3 ? 0x000000 : 0x661a00 }), x, 0.25 * s, z, s); } },
      function lake(R) { var w = add(new T.CircleGeometry(4.5, 32), new T.MeshLambertMaterial({ color: 0x3a5dbb, emissive: 0x101a40 }), 0, 0.02, -4.5); w.rotation.x = -Math.PI / 2; for (var i = 0; i < 10; i++) { var p = add(new T.CircleGeometry(0.35, 12), lambert(0x4fae7a), -3 + R() * 6, 0.03, -2.8 - R() * 3); p.rotation.x = -Math.PI / 2; } },
      function moon(R) { for (var i = 0; i < 10; i++) { var x = -7 + R() * 14, z = -1.8 - R() * 5; add(new T.SphereGeometry(0.45, 10, 8), lambert(0x2f5a46), x, 0.35, z); if (i % 2) { add(new T.CylinderGeometry(0.03, 0.03, 0.9, 5), lambert(0x333344), x + 0.5, 0.45, z); add(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ color: 0xfff2b0 }), x + 0.5, 0.95, z); } } add(new T.SphereGeometry(1.2, 20, 14), new T.MeshBasicMaterial({ color: 0xf2f2ff }), 4.5, 6, -14); },
      function temple(R) { for (var i = 0; i < 8; i++) { var x = -6 + i * 1.7, z = -3.5 - (i % 2) * 1.2; add(new T.CylinderGeometry(0.28, 0.32, 2.6, 10), lambert(0xf0dca0), x, 1.3, z); add(new T.BoxGeometry(0.8, 0.2, 0.8), lambert(0xe8c87a), x, 2.65, z); } add(new T.SphereGeometry(1.4, 20, 14), new T.MeshBasicMaterial({ color: 0xffe14a }), -4, 6.5, -14); },
      function galaxy(R) { for (var i = 0; i < 12; i++) { var m = add(new T.DodecahedronGeometry(0.4 + R() * 0.5, 0), lambert(0x4a3f7a), -7 + R() * 14, 0.6 + R() * 3, -3 - R() * 6); m.rotation.set(R() * 3, R() * 3, 0); } add(new T.SphereGeometry(1.6, 24, 16), lambert(0xb58cff), 4.5, 5, -13); var ring = add(new T.TorusGeometry(2.4, 0.08, 6, 48), new T.MeshBasicMaterial({ color: 0xffd0ff }), 4.5, 5, -13); ring.rotation.x = 1.2; },
      function castle(R) { for (var i = 0; i < 7; i++) { var x = -6 + i * 2, z = -6 - (i % 2) * 2, h = 2 + R() * 3; add(new T.CylinderGeometry(0.5, 0.6, h, 8), lambert(0x2a2038), x, h / 2, z); add(new T.ConeGeometry(0.7, 1.2, 8), lambert(0x4a1f3a), x, h + 0.6, z); add(new T.SphereGeometry(0.08, 6, 4), new T.MeshBasicMaterial({ color: 0xff3b5c }), x, h * 0.7, z + 0.6); } }
    ];
    var painted = null;
    // 겨울 전투 눈 (2026-11-25, js/snow3d.js): 개수는 설정(main.js applySettings → setSnow), 실내·얼음 지역은 setRegion 이 숨김
    var snow = CW.createSnow3D ? CW.createSnow3D(T, scene) : null;
    function setSnow(n) { if (snow) snow.setCount(n); }
    // the region's picture (data.js bg, the user's art) stretched to fill the screen behind the see-through canvas: nothing
    // cut off, no empty band. Fetched when the region is reached; until then (or without one: 화산) the drawn ground shows.
    renderer.setClearColor(0x000000, 0);
    var bgEl = document.createElement('div'); bgEl.className = 'stagebg'; canvas.parentNode.insertBefore(bgEl, canvas);
    bgEl.innerHTML = '<i class="wfrost" aria-hidden="true"></i>';   // 겨울 전투 바닥 서리 (2026-11-25, js/winter-css.js: 겨울에만 보임)
    var bgReady = {}, desertLight = {value:0};
    function showBackdrop(id) {
      bgEl.classList.toggle('expedition-bg',!!id && id.indexOf('expedition-')===0);
      bgEl.dataset.backdrop = id || '';
      // (PC판 5단계, 2026-12-07) the computer's wide stage takes the region drawn again sideways (art/pc/, js/pc.js
      // CW.PC_ART.bg) where there is one: the phone's upright picture cut to its middle was 2-4 times stretched there
      // (2026-12-10) a phone on its side on the same wide arena (넓게) takes it too: the upright picture's middle was cut and stretched there as well
      var pcPic = !!(pcArena && id && CW.PC_ART && CW.PC_ART.bg[id]);
      bgEl.classList.toggle('pcbg', pcPic);
      bgEl.style.backgroundImage = id ? 'url(' + (CW.ART_BASE || 'art/') + (pcPic ? 'pc/' : '') + id + '.webp)' : '';
      bgEl.style.setProperty('--field-art', bgEl.style.backgroundImage);
      bgEl.classList.toggle('desert', id === 'bg-desert');
      if (id === 'bg-desert') {
        // Reduce saturation and value in the sand; the skyline retains the scene's sunlight.
        bgEl.style.backgroundImage = 'linear-gradient(to bottom,transparent 12%,rgba(128,128,128,.12) 42%),linear-gradient(to bottom,transparent 12%,rgba(0,0,0,.11) 42%),' + bgEl.style.backgroundImage;
        bgEl.style.backgroundBlendMode = 'saturation,multiply,normal';
      } else bgEl.style.backgroundBlendMode = '';
      bgEl.style.display = id ? 'block' : 'none';
      document.documentElement.classList.toggle('picbg', !!id);
      if (window.CWDisplay && window.CWDisplay.showBackdrop) window.CWDisplay.showBackdrop(bgEl);
      fitGround();   // 배경 그림의 땅 (below)
    }
    function setRegion(r, regionData) {
      if (r === region) return; region = r;
      if (!faceWarm) setTimeout(warmFace, 4000);   // 보스 얼굴 셰이더 미리 (2026-12-09)
      if (snow) snow.setBlocked(CW.theme.snowBlocked(regionData.bg));
      if (!painted) painted = CW.createWorld(scene, { tilt: TILT, halfX: halfX, field: FIELD });
      var id = regionData.bg;
      desertLight.value = id === 'bg-desert' ? 1 : 0;
      if (hero) dressShadow(hero);
      mobs.forEach(function(m){dressShadow(m.group);});
      if (id && bgReady[id]) { painted.build(r, regionData, quality, true); showBackdrop(id); return; }
      painted.build(r, regionData, quality, false); showBackdrop(null);
      if (!id) return;
      var img = new Image();
      img.onload = function () { bgReady[id] = 1; if (region === r) { painted.build(r, regionData, quality, true); showBackdrop(id); } };
      img.src = (CW.ART_BASE || 'art/') + id + '.webp';
    }


    // ---------- billboards with puppet bones ----------
    function rr(a, b) { return a + Math.random() * (b - a); }
    var geoCache = {};
    // one shared mesh per picture, 1 unit tall; each vertex knows how much every bone moves it.
    // mode 'body' / 'staff': the wizard drawn as two pictures (staff-split.js) — the body without the staff bone, and the
    // staff, which moves with the staff bone only, as one stiff piece
    function rigGeometry(art, mode) {
      var key = (art.id || 'x') + (art.parts ? '|parts' : '') + (mode ? '|' + mode : ''); if (geoCache[key]) return geoCache[key];
      if (art.puppet) return (geoCache[key] = CW.expeditionPuppet.geometry(art, T));
      if (art.parts && !mode) return (geoCache[key] = CW.partPuppet.geometry(art, T));   // 몸·다리 층 그림 (js/part-puppet.js)
      var fine = !!(art.rig && art.rig.armL && art.rig.armL.cap && !art.rig.marked), mk = !!(art.rig && art.rig.marked), geo = new T.PlaneGeometry(art.aspect, 1, fine ? 48 : mk ? 40 : 14, fine ? 72 : mk ? 56 : 22); geo.translate(0, 0.5, 0);
      var n = geo.attributes.position.count, uv = geo.attributes.uv.array, w0 = new Float32Array(n * 4), w1 = new Float32Array(n * 4), k0 = new Float32Array(n * 4), k1 = new Float32Array(n * 4);
      if (art.rig && art.crop && CW.rigWeightsAt) for (var i = 0; i < n; i++) {
        var ws = mode === 'staff' ? [0, 1, 0, 0, 0, 0, 0, 0] : CW.rigWeightsAt(art.rig, art.crop, uv[i * 2], uv[i * 2 + 1]);
        if (mode === 'body') ws = ws.slice(), ws[1] = 0;
        var ks = mk && CW.rigKneeAt ? CW.rigKneeAt(art.rig, art.crop, uv[i * 2], uv[i * 2 + 1]) : null;
        for (var j = 0; j < 4; j++) { w0[i * 4 + j] = ws[j]; w1[i * 4 + j] = ws[j + 4]; if (ks) { k0[i * 4 + j] = ks[j]; k1[i * 4 + j] = ks[j + 4]; } }
      }
      geo.setAttribute('aW0', new T.BufferAttribute(w0, 4)); geo.setAttribute('aW1', new T.BufferAttribute(w1, 4));
      // 무릎 몫 (관절 표시 그림의 다리만, 나머지는 0 — 셰이더가 빈 속성을 (0,0,0,1)로 읽지 않게 늘 채움)
      geo.setAttribute('aK0', new T.BufferAttribute(k0, 4)); geo.setAttribute('aK1', new T.BufferAttribute(k1, 4));
      geo.userData.cached = true;
      return (geoCache[key] = geo);
    }
    function bbMaterial(tex, tint) {
      var bp = [], bt = [], kp = []; for (var i = 0; i < 8; i++) { bp.push(new T.Vector2()); bt.push(new T.Vector2()); kp.push(new T.Vector2()); }
      return new T.ShaderMaterial({
        uniforms: { uDesert:desertLight, uArtRole:{value:0}, map: { value: tex }, uTint: { value: new T.Color(tint === undefined || tint === null ? 0xffffff : tint) }, uFlash: { value: 0 }, uFlashCol: { value: new T.Color(0xffffff) },
          uFreeze: { value: 0 }, uDissolve: { value: 0 }, uEdge: { value: new T.Color(0xffd84a) }, uLight: { value: new T.Color(0) }, uOpacity: { value: 1 },
          uBend: { value: 0 }, uBendLin: { value: 0 }, uScale: { value: new T.Vector2(1, 1) }, uH: { value: 1 }, uBP: { value: bp }, uBA: { value: new Float32Array(8) }, uBT: { value: bt }, uKP: { value: kp }, uKA: { value: new Float32Array(8) } },
        vertexShader: BB_VS, fragmentShader: BB_FS, transparent: true, depthWrite: true, side: T.DoubleSide
      });
    }
    function newAnim(seed) { return { t: seed, ph: seed, walk: 0, brace: 0, airborne: 0, armFollow: 0, aR: spring(150, 11), aL: spring(150, 11), hd: spring(120, 10), lastS: 1 }; }
    // The existing shadow draw carries the soft cast shadow and the sharply grounded paw/claw marks.
    var sandPrints = {};
    function sandPrint(role) {
      if (sandPrints[role]) return sandPrints[role];
      var c=document.createElement('canvas'); c.width=c.height=128;
      var g=c.getContext('2d');
      function oval(x,y,w,h,center,edge,angle) {
        g.save(); g.translate(x,y); g.rotate(angle || 0); g.scale(w,h);
        var shade=g.createRadialGradient(0,0,0,0,0,1);shade.addColorStop(0,center);shade.addColorStop(.54,edge);shade.addColorStop(1,'rgba(76,43,49,0)');
        g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
      }
      oval(64,63,47,31,'rgba(79,43,48,.36)','rgba(89,52,52,.18)',-.13);
      var feet=role===2?[[18,72,-.5],[28,56,-.65],[36,47,-.5],[109,72,.5],[101,56,.65],[93,47,.5],[39,83,-.35],[89,83,.35]]:[[48,74,-.15],[78,74,.15]];
      feet.forEach(function(f){
        oval(f[0]+1,f[1]+2,role===2?13:11,5,'rgba(255,213,149,.57)','rgba(193,128,78,.31)',f[2]);
        oval(f[0],f[1],role===2?13:11,4,'rgba(52,28,45,.90)','rgba(80,43,49,.63)',f[2]);
      });
      var tex=new T.CanvasTexture(c); sandPrints[role]=tex;return tex;
    }
    function dressShadow(g) {
      var d=g.userData, sh=d.shadow;
      if(!d.printRole || !sh)return;
      var desert=!!desertLight.value;
      sh.geometry=desert?d.printPlane:d.shadowDisk;
      sh.position.z=desert ? -d.w*.065 : 0; sh.material.map=desert?sandPrint(d.printRole):null;
      sh.material.color.setHex(desert?0xffffff:0x000000);
      sh.material.opacity=desert?.89:.22;sh.material.needsUpdate=true;
    }
    function billboard(art, height, tint, role) {
      var w = height * art.aspect, mat = bbMaterial(art.tex, tint);
      mat.uniforms.uBendLin.value = art.rig && art.rig.stiff ? 1 : 0;   // 곧은 소품을 든 옷은 곧게 기운다
      mat.uniforms.uArtRole.value=role || 0;
      var expeditionMob = /^exmob-/.test(art.id);
      if (expeditionMob) mat.defines = Object.assign({}, mat.defines, { EXPEDITION_MOB: 1 });
      if (art.puppet) CW.expeditionPuppet.prepare(art, mat);
      if (art.parts) { mat.defines = Object.assign({}, mat.defines, { PART_LAYERS: 1 }); mat.uniforms.uAspect = { value: art.aspect }; }
      var m = new T.Mesh(rigGeometry(art), mat); m.scale.setScalar(height); m.renderOrder = 3; m.rotation.x = -TILT;
      var g = new T.Group(); g.add(m); g.rotation.order = 'YXZ'; g.rotation.y = orb.yaw;
      var sh = new T.Mesh(new T.CircleGeometry(w * 0.32, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
      if (expeditionMob) { sh.material.map = GLOW; sh.material.opacity = 0.76; }
      sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; sh.renderOrder = 1; g.add(sh);
      for (var i = 0; i < 8; i++) { var pv = art.rig && CW.rigPivotOf(art.rig, art.crop, CW.RIG_BONES[i], art.aspect, 1); if (pv) mat.uniforms.uBP.value[i].set(pv[0], pv[1]); }
      for (var ki = 0; ki < 8; ki++) { var kv = art.rig && CW.rigKneeOf && CW.rigKneeOf(art.rig, art.crop, CW.RIG_BONES[ki], art.aspect, 1); if (kv) mat.uniforms.uKP.value[ki].set(kv[0], kv[1]); }
      var seed = Math.random() * 6;
      g.userData = { body: m, u: mat.uniforms, shadow: sh, h: height, w: w, aspect: art.aspect, rig: art.rig, crop: art.crop, seed: seed, face: 1, expeditionMob: expeditionMob,
        bend: spring(170, 10), sq: spring(230, 13), lift: spring(95, 10), slide: spring(70, 11), light: new T.Color(0), anim: newAnim(seed) };
      if (art.fieldMotion) g.userData.motion = art.fieldMotion;
      else if (art.puppet) g.userData.puppet = art.puppet;
      if (art.parts) g.userData.parts = true;
      if (role === 1) g.userData.motion = 'wizard';
      if(role){
        g.userData.printRole=role;g.userData.shadowDisk=sh.geometry;
        g.userData.printPlane=new T.PlaneGeometry(w*1.12,w*.80);dressShadow(g);
      }
      return g;
    }
    // where a point of the picture is right now (bones, bend, squash and facing applied), in the group's own space
    function pointOn(g, u, v) {
      var d = g.userData, x = (u - 0.5) * d.aspect, y = v, dx = 0, dy = 0;
      if (d.rig && d.crop) {
        var ws = CW.rigWeightsAt(d.rig, d.crop, u, v), P = d.u.uBP.value, A = d.u.uBA.value, TT = d.u.uBT.value;
        var ks = d.rig.marked && CW.rigKneeAt ? CW.rigKneeAt(d.rig, d.crop, u, v) : null, KP = d.u.uKP && d.u.uKP.value, KA = d.u.uKA && d.u.uKA.value;
        for (var i = 0; i < 8; i++) if (ws[i] > 0.001) {
          var rx = x - P[i].x, ry = y - P[i].y, c = Math.cos(A[i]), s = Math.sin(A[i]);
          var ex = rx * c - ry * s + P[i].x + TT[i].x, ey = rx * s + ry * c + P[i].y + TT[i].y;
          // 무릎 아래 몫은 (같이 돈) 무릎에서 한 번 더 — 셰이더와 같은 계산
          if (ks && ks[i] > 0.001 && KA[i]) {
            var kx0 = KP[i].x - P[i].x, ky0 = KP[i].y - P[i].y, kx = kx0 * c - ky0 * s + P[i].x + TT[i].x, ky = kx0 * s + ky0 * c + P[i].y + TT[i].y;
            var c2 = Math.cos(KA[i]), s2 = Math.sin(KA[i]), qx = ex - kx, qy = ey - ky;
            ex += ks[i] * (qx * c2 - qy * s2 + kx - ex); ey += ks[i] * (qx * s2 + qy * c2 + ky - ey);
          }
          dx += ws[i] * (ex - x); dy += ws[i] * (ey - y);
        }
      }
      x += dx; y += dy;
      var k = Math.max(0, Math.min(1, y)), sc = d.u.uScale.value;
      return new T.Vector3((x * sc.x + d.u.uBend.value * (d.u.uBendLin.value ? k * 0.7 : k * k)) * d.h, y * sc.y * d.h, 0);
    }
    // Animates the bones: walk cycle, arm swing, breathing, tail wag, wing flaps. Returns true on a footstep.
    function animRig(g, dt, P, sharedPose) {
      var d = g.userData, an = d.anim, A = d.u.uBA.value, TT = d.u.uBT.value;
      // Directional wizard art uses the same stride and cast springs as its parent.
      if (!sharedPose) {
        an.t += dt; an.walk += ((P.walk || 0) - an.walk) * Math.min(1, dt * 10);
        if (P.distance !== undefined) {
          if (an.walk > .02 && !P.air) an.ph += P.distance * Math.PI * 2 / (P.strideLen || Math.max(.22, d.h * (P.heavy ? .60 : .48)));
        } else if (an.walk > 0.02) an.ph += dt * (P.speed !== undefined ? Math.max(4, P.speed / (P.stride || 0.32) * Math.PI) : (5 + 9 * an.walk) * (P.stepRate || 1));
        var cheer = P.cheer || 0;
        an.aR.target = (P.armR || 0) + cheer * (0.35 + Math.sin(an.t * 15) * 0.4);
        an.aL.target = (P.armL || 0) - cheer * (0.35 + Math.sin(an.t * 15 + 1.6) * 0.4);
        an.hd.target = (P.head || 0) - (P.hurt || 0) * 0.24 + cheer * Math.sin(an.t * 7.5) * 0.1;
        stepSpring(an.aR, dt); stepSpring(an.aL, dt); stepSpring(an.hd, dt);
        if (d.motion) {
          var follow = 1 - Math.exp(-dt * 10);
          an.brace += ((P.windup || 0) - an.brace) * follow;
          an.airborne += ((P.air ? 1 : 0) - an.airborne) * follow;
          an.armFollow += (an.aR.x - an.armFollow) * follow;
        }
      }
      var wk = an.walk, s = Math.sin(an.ph), t = an.t, air = d.motion ? an.airborne : P.air ? 1 : 0;
      var br = Math.sin(t * 2.3 + d.seed);
      A[0] = an.hd.x + Math.sin(t * 1.7 + d.seed) * 0.05 + wk * s * 0.07; TT[0].set(0, br * 0.012 - wk * Math.abs(s) * 0.012);
      // the staff arm: a long staff (most costumes) only tips a little toward the monsters, or it would cross the face (fwd),
      // and rises a little as it does (lift); backward it swings freely
      // (when the staff is its own picture in front of the body it swings fully: it no longer drags the face along)
      var sr = d.rig && d.rig.armL, sa = an.aL.x, fwd = d.split ? 1 : sr && sr.fwd !== undefined ? sr.fwd : 1;
      A[1] = (sa > 0 ? sa * fwd : sa) + wk * s * 0.3 + br * 0.04 - air * 0.4;
      if (sr && sr.lift && !d.split) TT[1].set(0, Math.max(0, sa) * sr.lift); else TT[1].set(0, 0);
      A[2] = an.aR.x + wk * s * 0.3 - br * 0.04 + air * 0.4;
      A[3] = wk * s * 0.32 - air * 0.3; TT[3].set(0, Math.max(0, s) * 0.075 * wk + air * 0.04);
      A[4] = wk * s * 0.32 + air * 0.3; TT[4].set(0, Math.max(0, -s) * 0.075 * wk + air * 0.04);
      A[5] = Math.sin(t * (3.2 + wk * 6) + d.seed) * (0.2 + 0.14 * wk) + (P.wag || 0);
      var fl = Math.sin(t * (P.flapF || 6) + d.seed) * (P.flap === undefined ? 0.1 : P.flap) + (P.wingOpen || 0);
      A[6] = -(fl + 0.03); A[7] = fl + 0.03;
      if (d.rig && d.rig.marked) poseMarked(d, P, wk, t);
      else {
        if (d.motion) poseFieldParts(d, P, wk, s, t, br);
        if (d.monsterArt) poseMonster(d, P, wk, t);
      }
      var sg = s >= 0 ? 1 : -1, step = wk > 0.35 && sg !== an.lastS; an.lastS = sg;
      return step;
    }
    // 그림마다 표시한 관절로 움직이기 (2026-12-06, 형: 다리가 전혀 안 움직이고 표정이 그대로 → 포효·꼬리까지 리얼하게, js/rig-marks.js)
    //  다리: 엉덩이에서 통째로 앞뒤로 흔들고, 앞으로 내딛는 동안만 발을 듦(디딘 발은 바닥에 붙어 뒤로 밀림) — 박자 0·1이 번갈아(네 발은 대각선끼리)
    //  정면 그림은 제자리에서 발을 번갈아 들어 올림 · 머리: 걸음마다 끄덕, 포효 때 젖힘 · 턱: 포효·준비·할퀴기·맞을 때 벌어짐, 가끔 으르렁
    //  꼬리: 늘 살랑이고 걸으면 크게, 화나면(포효·준비) 빠르고 세게 · 팔: 걸음과 반대로 흔들고 공격 때 치켜듦 · 날개: 날갯짓
    function poseMarked(d, P, wk, t) {
      var A = d.u.uBA.value, TT = d.u.uBT.value, R = d.rig.roles, an = d.anim, fwd = d.rig.fwd, air = an.airborne || (P.air ? 1 : 0);
      var roar = P.roar || 0, brace = an.brace || 0, hurt = P.hurt || 0, atk = P.atk || 0, angry = Math.max(roar, brace), heavy = P.heavy ? 0.8 : 1;
      var breath = Math.sin(t * 2.1 + d.seed), headA = 0, KA = d.u.uKA ? d.u.uKA.value : null;
      for (var i = 0; i < 8; i++) {
        var r = R[i]; A[i] = 0; TT[i].set(0, 0); if (KA) KA[i] = 0; if (!r) continue;
        if (r.k === 'head') {
          var nod = Math.sin(an.ph * 2) * 0.045 * wk, look = an.hd.x * 0.5;
          headA = (fwd ? fwd * nod - fwd * roar * 0.22 - fwd * hurt * 0.12 : Math.sin(an.ph) * 0.04 * wk) + look + breath * 0.012;
          // 머리는 발이 땅에 닿을 때(걸음 박자 sin 0) 살짝 내려앉고, 한 발을 들고 지나갈 때 올라감
          A[i] = headA; TT[i].set(0, breath * 0.004 + roar * 0.02 - (1 - Math.abs(Math.sin(an.ph))) * 0.012 * wk);
        } else if (r.k === 'jaw') {
          var open = Math.max(roar * 0.42, brace * 0.22, hurt * 0.18, atk * 0.3, P.growl || 0);
          A[i] = headA + (fwd < 0 ? 1 : fwd > 0 ? -1 : 0) * open;
          TT[i].set(0, fwd ? -open * 0.012 : -open * (r.h || 0.06) * 0.9);
        } else if (r.k === 'leg') {
          // 다리 (2026-12-09, 형: 그림처럼 두 발이 붙어서 뒤뚱뒤뚱 — 자연스럽게 걷게): 걸음 박자의 sin이 0을 지날 때 한 발이 땅에
          // 닿음(냥법사 다리·발 디딜 때 눌림·보스 「쿵」과 같은 박자). 예전엔 cos 박자라 발이 가장 높이 들렸을 때 쿵 했고,
          // 드는 높이가 다리 길이의 0.3~0.4(폰에서 2~5px)라 안 보였음 → 키의 8~13%를 들고, 든 발은 살짝 바깥으로 벌어짐.
          // 옆모습은 엉덩이에서 뒤→앞으로 크게 차고 나가는 동안만 들고, 디딘 발은 땅에 붙은 채 뒤로 밀림.
          // 무릎 (같은 날, 형: 여기가 거의 움직임이 없잖아, 다리가 관절이 없는 것처럼 — 사람 움직임처럼): 다리를 허벅지·정강이 두
          // 마디로(rig.js kneeAt). 옆모습: 발을 떼기 직전부터 무릎을 뒤로 접기 시작해 차고 나가는 중간(약 40%)에 가장 많이(54°, 보스
          // 43°) 접고, 발이 닿을 때 쭉 폄 · 디딘 뒤엔 체중을 받으며 살짝 굽힘 · 허벅지는 뒤→앞 ±22°(보스 ±17°).
          // 정면: 든 다리 허벅지가 바깥으로, 정강이는 안으로 접혀 무릎이 꺾여 보임. 뛰어오르면 무릎을 접음.
          var p = an.ph + (r.ph ? Math.PI : 0), up = Math.max(0, Math.sin(p)), lift = up * Math.sqrt(up) * wk, sw = -Math.cos(p) * wk;
          var bend = Math.pow(Math.max(0, Math.sin(p + 0.3)), 1.2) * wk + Math.max(0, -Math.sin(p)) * Math.max(0, Math.cos(p - Math.PI * 1.2)) * 0.15 * wk;
          if (fwd) {
            // (몸·다리 층 그림은 다리 뒤에 몸이 있어 더 크게 내디딤: 허벅지 ±28°, 보스 ±23°)
            A[i] = fwd * (d.parts ? 0.5 : 0.38) * heavy * sw - fwd * 0.3 * air; TT[i].set(0, lift * 0.03 + air * r.len * 0.1);
            if (KA) KA[i] = -fwd * (0.95 * heavy * bend + 0.7 * air);
          } else {
            A[i] = r.side * 0.2 * lift; TT[i].set(r.side * 0.01 * lift, lift * Math.min(0.13, Math.max(0.08, r.len * 0.9)) * heavy + air * r.len * 0.12);
            if (KA) KA[i] = -r.side * (0.5 * lift + 0.5 * air);
          }
        } else if (r.k === 'tail') {
          var tf = 2.2 + 3.2 * wk + 7 * angry, ta = 0.13 + 0.12 * wk + 0.28 * angry;
          A[i] = Math.sin(t * tf + d.seed) * ta + Math.sin(an.ph) * 0.06 * wk + (fwd ? -fwd * 0.1 * air : 0) + r.side * 0.12 * roar;
        } else if (r.k === 'wing') {
          var fl = Math.sin(t * (P.flapF || 6) * 1.2 + d.seed) * (0.18 + (P.flap || 0.1) + 0.2 * air) + roar * 0.35;
          A[i] = r.side * fl;
        } else if (r.k === 'arm') {
          A[i] = (fwd ? fwd * 0.28 * Math.cos(an.ph) * wk : -r.side * 0.12 * Math.cos(an.ph) * wk) + r.side * (atk * 0.9 + roar * 0.5) + breath * 0.02;   // 다리(-cos 박자)와 반대로
        } else if (r.k === 'lid') {
          A[i] = headA * 0.5 + Math.sin(t * 1.7 + d.seed) * 0.03 + Math.sin(an.ph) * 0.03 * wk;
          TT[i].set(0, roar * 0.035 + Math.abs(Math.sin(an.ph)) * 0.008 * wk + breath * 0.004);
        } else if (r.k === 'ear') {
          // 귀·뿔·더듬이: 머리를 따라가며 걸음마다 바깥으로 살짝 출렁, 가끔 파르르, 포효 때 뒤로 젖힘
          var tw = Math.pow(Math.max(0, Math.sin(t * 0.8 + d.seed * 3 + r.side)), 30) * Math.sin(t * 40) * 0.18;
          A[i] = headA - r.side * (Math.abs(Math.sin(an.ph)) * 0.09 * wk + roar * 0.22 + breath * 0.015) + tw;
        }
      }
    }
    // ---------- 얼굴 (2026-12-09, 형: 보스 쳐다보는 방향도 걸음걸이처럼 똑같이 — 나오는 방향이 왼쪽인데 얼굴은 아래를 보고 있음,
    // 얼굴 방향·표정도 자유자재로) ----------
    // 보스 그림 148장 중 121장이 정면 그림이라, 옆으로 걸어 들어와도 얼굴은 화면 앞(아래)을 봤음 → 셰이더(FACE_RIG)가 머리 타원 안을
    // 공처럼 돌려 고개를 돌리고(몸통도 조금), 눈 타원(js/face-marks.js) 안에 눈꺼풀을 그려 표정을 만듦.
    //  고개: 걸을 땐 가는 쪽(화면 가로로 가는 만큼), 서 있으면 냥법사 쪽으로 반쯤, 스킬 준비 땐 냥법사를 노려봄, 울 땐 정면에서 고개를 듦
    //  눈: 2~5초마다 깜빡(가끔 두 번), 준비·할퀴기·돌진은 화난 눈, 울음은 크게 뜬 성난 눈, 휘청이면 질끈, 체력이 적으면 지친 눈,
    //      이기면 비웃는 눈, 쓰러지면 감음. 눈동자는 냥법사 쪽으로
    //  sc.mobFace(보스, 표정, 초, { turn, pitch, gx, gy }) 로 덮어쓸 수 있음 (표정: FACE_MOODS)
    var FACE_MOODS = { neutral: {}, angry: { z: 0.85 }, furious: { z: 1, big: 0.35 }, happy: { low: 0.85, z: -0.15 }, laugh: { low: 1, up: 0.15 },
      smug: { low: 0.55, z: 0.35 }, sad: { z: -0.8, up: 0.3 }, sleepy: { up: 0.62 }, tired: { up: 0.3, z: -0.25 }, closed: { up: 1 },
      wince: { up: 0.88, z: 0.45 }, surprised: { big: 1, z: -0.3 } };
    function setupFace(g, art) {
      var d = g.userData, mk = (CW.MOB_MARKS || {})[art.id], eyes = (CW.FACE_MARKS || {})[art.id];
      if (!d.rig || !d.rig.marked || !mk || !mk.h || d.puppet) return;
      var mat = d.body.material, u = mat.uniforms, A = art.aspect, h = mk.h, V4 = function (a) { return a ? new T.Vector4(a[0], a[1], a[2], a[3]) : new T.Vector4(0, 0, 0, 0); };
      mat.defines = Object.assign({}, mat.defines, { FACE_RIG: 1 }); mat.needsUpdate = true;
      u.uHead = { value: new T.Vector4((h[0] - 0.5) * A, 1 - h[1], h[2] * A, h[3]) };
      u.uLook = { value: new T.Vector4(0, 0, 0, A) };
      // (눈 자리는 원본 그림 기준 — 게임은 흰 테두리를 잘라 낸 그림을 써서 78장이 2~3% 어긋났음: 잘린 그림 기준으로 옮김)
      var cr = art.crop && art.crop.W ? art.crop : null;
      function cropEye(e) { if (!e || !cr) return e; return [(e[0] * cr.W - cr.x0) / cr.cw, (e[1] * cr.H - cr.y0) / cr.ch, e[2] * cr.W / cr.cw, e[3] * cr.H / cr.ch]; }
      var e0 = cropEye(eyes && eyes[0]), e1 = cropEye(eyes && eyes[1]);
      // 눈마다 얼굴 가운데 쪽(화난 눈꺼풀이 내려가는 쪽): 다른 눈 쪽, 눈이 하나면 머리 가운데 쪽
      var inA = e0 ? (e1 ? (e1[0] > e0[0] ? 1 : -1) : (h[0] >= e0[0] ? 1 : -1)) : 1;
      u.uEyeA = { value: V4(e0) }; u.uEyeB = { value: V4(e1) };
      u.uLid = { value: new T.Vector4(0, 0, 0, 0) }; u.uGaze = { value: new T.Vector4(0, 0, inA, -inA) };
      // 그림 좌표 → 텍스처: 보통 그림은 위아래만 뒤집힘, 층 그림(js/part-puppet.js)은 몸 층의 자리로
      var pm = new T.Vector4(1, -1, 0, 1), P = art.parts;
      if (P) { var L = P.layers.filter(function (l) { return l[0] < 0; })[0]; if (L) pm.set(P.size[0] / P.atlas[0], -P.size[1] / P.atlas[1], (L[5] - L[1]) / P.atlas[0], 1 - (L[6] - L[2]) / P.atlas[1]); }
      u.uPicMap = { value: pm };
      var pc = (CW.FACE_PAINT || {})[art.id]; u.uPaint = { value: pc === undefined ? new T.Vector4(0, 0, 0, (CW.FACE_DARK || {})[art.id] ? 2 : 0) : new T.Vector4((pc >> 16 & 255) / 255, (pc >> 8 & 255) / 255, (pc & 255) / 255, 1) };   // (w: 1 뜬 눈 그리기 · 2 어두운 꺼풀)
      d.faceRig = { eyes: !!e0, turn: 0, pitch: 0, up: 0, low: 0, z: 0, big: 0, gx: 0, gy: 0, bt: rr(1.5, 4), bk: 0, b2: 0, ov: null, ovT: 0 };
    }
    // 얼굴 셰이더는 보스가 처음 나올 때 새로 만들어져 폰에서 그 순간 멈칫할 수 있어서, 게임을 연 뒤 틈틈이 미리 만들어 둠
    // (보통 그림·층 그림 × 날개 휘기 있음·없음 네 가지 — compileSoon이 몇 개씩 나눠 만듦)
    var faceWarm = false;
    function warmFace() {
      if (faceWarm || !renderer || !renderer.compile) return; faceWarm = true;
      var objs = [{}, { PART_LAYERS: 1 }, { MONSTER_WING_FLEX: 1 }, { PART_LAYERS: 1, MONSTER_WING_FLEX: 1 }].map(function (df) {
        var mat = bbMaterial(null); mat.defines = Object.assign({ FACE_RIG: 1 }, df);
        ['uHead', 'uLook', 'uEyeA', 'uEyeB', 'uLid', 'uGaze', 'uPicMap', 'uPaint'].forEach(function (k) { mat.uniforms[k] = { value: new T.Vector4() }; });
        if (df.PART_LAYERS) mat.uniforms.uAspect = { value: 1 }; if (df.MONSTER_WING_FLEX) mat.uniforms.uWingFlex = { value: 0 };
        return new T.Mesh(new T.PlaneGeometry(1, 1), mat);
      });
      compileSoon(objs);
    }
    function mobFace(m, mood, sec, o) {
      var F = m && m.group && m.group.userData.faceRig; if (!F) return false;
      F.ov = { mood: FACE_MOODS[mood] ? mood : 'neutral', o: o || {} }; F.ovT = sec === undefined ? 1.2 : sec; return true;
    }
    // how: undefined (살아 있음) · 'won' (이기고 물러남, t: 지난 초) · 'down' (쓰러짐)
    function driveFace(m, dt, how, t) {
      var d = m.group.userData, F = d.faceRig; if (!F || !(dt > 0)) return;
      var front = !d.rig.fwd, s = (d.face || 1) * (d.flip || 1), hx = scrX(HB.x - m.x, HB.z - m.z), hz = HB.z - m.z;
      var tg = { turn: 0, pitch: 0, up: 0, low: 0, z: 0, big: 0, gx: 0, gy: 0 }, mood = null;
      if (how === 'won') { mood = t > 0.35 && t < 1.3 ? 'furious' : 'smug'; tg.pitch = t > 0.35 && t < 1.3 ? 0.35 : 0; }
      else if (how === 'down') { mood = 'closed'; tg.z = -0.5; tg.pitch = -0.35; }
      else {
        var sp = Math.sqrt((m.vx || 0) * (m.vx || 0) + (m.vz || 0) * (m.vz || 0)), sx = scrX(m.vx || 0, m.vz || 0);
        var ck = m.castT > 0 ? 1 - m.castT / m.castAll : -1;
        if (m.walk > 0.3 && sp > 0.25) { tg.turn = Math.min(1, Math.abs(sx) / sp + 0.15); tg.gx = (sx > 0 ? 1 : -1) * s * 0.5; }
        else {
          tg.turn = Math.min(0.7, 0.28 + Math.abs(hx) * 0.15); tg.pitch = hz > 0.6 ? -0.3 : hz < -0.6 ? 0.18 : 0;
          tg.gx = (hx > 0.25 ? 1 : hx < -0.25 ? -1 : 0) * s * 0.6; tg.gy = hz > 0.4 ? 0.45 : hz < -0.4 ? -0.3 : 0;
          // 두리번 (2026-12-09): 서 있으면 4~8초마다 0.9초쯤 반대쪽을 흘끗 — 고개 돌리는 게 폰 세로에서도 보이게
          F.glT = (F.glT === undefined ? rr(3, 6) : F.glT) - dt; if (F.glT < 0) { tg.turn = -0.45; tg.gx = -tg.gx; tg.pitch = 0.1; if (F.glT < -0.9) F.glT = rr(4, 8); }
        }
        if (m.state === 'roar' || m.state === 'unseal' || m.state === 'surface') { mood = 'furious'; tg.turn = 0; tg.pitch = 0.32; }
        else if (ck >= 0) { mood = 'angry'; tg.turn = 0.55; tg.pitch = -0.15; }
        else if (m.state === 'windup' || m.state === 'swipe' || m.state === 'charge') mood = 'angry';
        else if (m.stun > 0) mood = 'wince';
        else if (m.maxHp && m.hp / m.maxHp < 0.25) mood = 'tired';
      }
      if (F.ovT > 0) { F.ovT -= dt; mood = F.ov.mood; var oo = F.ov.o; ['turn', 'pitch', 'gx', 'gy'].forEach(function (k) { if (oo[k] !== undefined) tg[k] = oo[k]; }); }
      var M = FACE_MOODS[mood] || {}; for (var k in M) tg[k] = M[k];
      if (!how) tg.up = Math.max(tg.up, (m.hurt || 0) * 0.85);
      var kh = 1 - Math.exp(-dt * (m.boss ? 5 : 7)), kl = 1 - Math.exp(-dt * 12);
      F.turn += (tg.turn - F.turn) * kh; F.pitch += (tg.pitch - F.pitch) * kh; F.gx += (tg.gx - F.gx) * kl; F.gy += (tg.gy - F.gy) * kl;
      F.up += (tg.up - F.up) * kl; F.low += (tg.low - F.low) * kl; F.z += (tg.z - F.z) * kl; F.big += (tg.big - F.big) * kl;
      // 깜빡임: 0.16초에 감았다 뜸, 다섯 번에 한 번은 두 번 (감은 눈·질끈 감을 땐 쉼)
      var bl = 0;
      if (how !== 'down') {
        F.bt -= dt; if (F.bt <= 0) { F.bk = 0.16; F.bt = rr(2.2, 5.2); if (Math.random() < 0.2) F.b2 = 0.3; }
        if (F.b2 > 0) { F.b2 -= dt; if (F.b2 <= 0) F.bk = 0.16; }
        if (F.bk > 0) { F.bk -= dt; bl = Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - F.bk / 0.16))); }
      }
      var u = d.u;
      u.uLook.value.set(front ? F.turn : 0, F.pitch, front ? F.turn * 0.55 : 0, d.aspect);
      u.uLid.value.set(Math.min(1, Math.max(F.up, bl)), F.low, F.z, F.big); u.uGaze.value.x = F.gx; u.uGaze.value.y = F.gy;
    }
    // 걸음 정보 (2026-12-09): 관절 표시 그림의 다리 묶음(박자 0·1)마다 발끝 가로 자리(그림 너비 0..1) — 디딘 발을 축으로 무게 옮기기.
    // 땅을 걷는 관절 표시 그림이면 { legs, front, x0, x1 }, 아니면 null (냥법사·펫·원정 인형·표시 없는 그림은 예전 그대로)
    function gaitInfo(d) {
      if (d.gaitInfo !== undefined) return d.gaitInfo;
      var R = d.rig && d.rig.marked ? d.rig.roles : null, x = [0, 0], n = [0, 0];
      if (R) R.forEach(function (r) { if (r && r.k === 'leg') { var k = r.ph ? 1 : 0; x[k] += r.fx === undefined ? 0.5 : r.fx; n[k]++; } });
      return (d.gaitInfo = R ? { legs: n[0] + n[1], front: !d.rig.fwd, x0: n[0] ? x[0] / n[0] : 0.5, x1: n[1] ? x[1] / n[1] : 0.5 } : null);
    }
    function poseMonster(d, pose, walk, time) {
      var u = d.u, angles = u.uBA.value, shifts = u.uBT.value, phase = d.anim.ph;
      var body = d.bodyType, brace = d.anim.brace, follow = d.anim.armFollow;
      var stride = Math.sin(phase), shoulder = Math.sin(phase - .36);
      angles[0] += .065 * brace - .045 * follow;
      if (d.winged || d.feathered) {
        var beat = time * (pose.heavy ? 5.6 : 9.4) + d.seed;
        var sweep = beat + .32 * Math.sin(beat);
        var effort = .24 + .76 * (.5 + .5 * Math.cos(time * 1.65 + d.seed));
        var amplitude = d.winged ? (.28 + .10 * walk) * effort : .04 + .06 * walk + .12 * brace;
        u.uWingFlex.value = Math.cos(sweep - .45) * amplitude * .72;
        angles[6] = -.10 - Math.sin(sweep) * amplitude;
        angles[7] = .10 + Math.sin(sweep - .045) * amplitude;
        if ((d.monsterArt === 'b139' || d.monsterArt === 'h94')) {
          angles[1] = -.04 - Math.sin(sweep - .30) * amplitude * .79;
          angles[2] = -angles[1];
          angles[3] = -.025 - Math.sin(sweep - .52) * amplitude * .60;
          angles[4] = -angles[3];
          for (var i=1;i<=4;i++) shifts[i].set(0,0);
        }
        angles[0] *= .55;
        d.anim.flightLift = Math.cos(sweep - .45) * effort * .075;
      }
      if (d.winged) return;
      if (body === 'snake' || body === 'cobra' || body === 'fish' || body === 'seahorse') {
        var wave = time * 2.4 + phase * .35 + d.seed;
        angles[0] += Math.sin(wave)*.06;
        angles[5] += Math.sin(wave - .95)*(.09 + walk*.12);
      } else if (d.motion === 'float') {
        angles[0] *= .65;
        angles[1] += .055*Math.sin(time*2.2+d.seed-.55);
        angles[2] -= .055*Math.sin(time*2.2+d.seed-.75);
      } else {
        angles[0] -= .045*shoulder*walk + .06*brace;
        angles[1] -= shoulder*walk*.13;
        angles[2] += shoulder*walk*.13 + follow*.08;
        shifts[0].x += .009*stride*walk;
        if (d.rig && d.rig.legL && d.rig.legR && d.motion !== 'hop') {
          var step = .06 * walk * (pose.heavy ? .75 : 1);
          shifts[3].x += Math.cos(phase)*step;
          shifts[4].x -= Math.cos(phase)*step;
        }
      }
    }
    // Keep the planted foot low; the other foot swings through before it takes weight.
    function poseFieldParts(d, P, walk, stride, time, breath) {
      var angles = d.u.uBA.value, shifts = d.u.uBT.value;
      // Ease into and out of contact. At footfall the sole has zero vertical speed.
      var positive = Math.max(0, stride), negative = Math.max(0, -stride);
      var liftL = positive * positive * walk, liftR = negative * negative * walk;
      var air = d.anim.airborne;
      var lag = Math.sin(d.anim.ph - 0.55) * walk;
      if (d.motion === 'b44') {
        var phase = time * 12 + d.seed + 0.17 * breath;
        var wing = Math.sin(phase + 0.18 * Math.sin(phase));
        angles[6] = -0.15 - wing * 0.24;
        angles[7] = 0.15 + Math.sin(phase - 0.07 + 0.18 * Math.sin(phase)) * 0.24;
        angles[0] *= 0.65;
        angles[1] = 0.075 * breath + 0.23 * d.anim.brace + 0.32 * d.anim.aL.x;
        angles[2] *= 0.45;
        shifts[0].set(0, breath * 0.004 - 0.002 * wing);
        return;
      }
      var bear = d.motion === 'b41', cat = d.motion === 'c01';
      var reach = cat ? 0.028 : bear ? 0.018 : 0.023;
      var sweep = Math.cos(d.anim.ph) * walk;
      // (2026-12-09, 형: 두 발이 붙어서 뒤뚱뒤뚱) 데이지 고양이·가시덤불 곰은 발을 키의 3%만 들어 폰에서 1~2px — 고양이 7%·곰 6%로
      var footUp = cat ? 0.07 : bear ? 0.06 : 0.027;
      shifts[3].set(reach * sweep, liftL * footUp);
      shifts[4].set(-reach * sweep, liftR * footUp);
      shifts[3].y += 0.023 * air; shifts[4].y += 0.018 * air;
      angles[3] = 0.20 * liftL - 0.09 * liftR - 0.16 * air;
      angles[4] = -0.20 * liftR + 0.09 * liftL + 0.13 * air;
      if (cat) {
        angles[0] = angles[0] * 0.65 + 0.035 * lag;
        shifts[0].set(0.004 * lag, breath * 0.003);
        angles[5] = Math.sin(time * 2.8 + d.seed - 0.6) * 0.15 + lag * 0.07;
      } else if (bear) {
        var brace = d.anim.brace;
        angles[0] *= 0.45;
        angles[1] = d.anim.aL.x * 0.33 + lag * 0.16 - 0.18 * brace;
        angles[2] = d.anim.aR.x * 0.45 - lag * 0.16 + 0.18 * brace;
        shifts[0].set(0, -stride * stride * walk * 0.006 - brace * 0.008);
      } else if (d.motion !== 'wizard') {
        var floating = d.motion === 'float', hopping = d.motion === 'hop';
        var heavy = d.motion === 'stomp', shortStep = heavy || d.motion === 'skitter';
        var stepSize = floating ? 0.12 : shortStep ? 0.55 : 0.8;
        shifts[3].multiplyScalar(stepSize); shifts[4].multiplyScalar(stepSize);
        angles[3] *= stepSize; angles[4] *= stepSize;
        if (hopping) {
          // Both feet tuck under the body together during a jump.
          shifts[3].set(0, 0.026 * air); shifts[4].set(0, 0.026 * air);
          angles[3] = -0.12 * air; angles[4] = 0.12 * air;
        }
        var sway = floating ? Math.sin(time * 2.2 + d.seed) : lag;
        angles[0] = angles[0] * 0.42 + sway * 0.025;
        shifts[0].set(0, 0.003 * breath - 0.005 * d.anim.brace);
        angles[1] = angles[1] * 0.68 - 0.075 * sway - 0.09 * d.anim.brace;
        angles[2] = angles[2] * 0.68 + 0.075 * sway + 0.09 * d.anim.brace;
        angles[5] = angles[5] * 0.7 + sway * 0.06;
      } else {
        angles[0] += lag * 0.06 - 0.07 * d.anim.armFollow;
        angles[2] -= lag * 0.20;
        if (d.split || d.staff) angles[1] += lag * 0.09;
      }
    }
    function setHero(art) {
      if (views) setHeroViews(null);
      if (hero) heroGroup.remove(hero);
      hero = billboard(art, HERO_H, undefined, 1); hero.userData.seed = 0.5; hero.userData.art = art; heroGroup.add(hero); cos.aura = null; if (cos.fx) attachAura();
      ghosts.forEach(function (gh) { heroGroup.remove(gh.mesh); }); ghosts.length = 0;
      for (var i = 0; i < 3; i++) {
        var gm = new T.Mesh(hero.userData.body.geometry, bbMaterial(art.tex)); gm.renderOrder = 2; gm.visible = false; gm.scale.setScalar(HERO_H); gm.rotation.order = 'YXZ'; gm.rotation.x = -TILT;
        gm.material.depthWrite = false; heroGroup.add(gm); ghosts.push({ mesh: gm, t: 1, life: 0.35 });
      }
    }
    // a second, stiff piece drawn just in front of a billboard: the staff cut out of its picture (sharing every setting
    // of the body — bones, bend, flash, tint — but its own picture)
    function staffPiece(body, art, map) {
      var su = {}, bu = body.material.uniforms; for (var k in bu) su[k] = bu[k];
      su.map = { value: map };
      var sm = new T.Mesh(rigGeometry(art, 'staff'), new T.ShaderMaterial({ uniforms: su, vertexShader: BB_VS, fragmentShader: BB_FS, transparent: true, depthWrite: body.material.depthWrite, side: T.DoubleSide }));
      sm.renderOrder = body.renderOrder + 1; sm.position.z = 0.004; body.add(sm);
      return sm;
    }
    // swap the hero's picture (equipment changes how the wizard looks).
    // split = { body, staff } (staff-split.js): the staff cut out of the picture is drawn as its own piece just in front of
    // the body and turns stiffly at the paw, so the wizard can really swing it (2026-11-15). The afterimages do the same.
    function setHeroTexture(tex, split) {
      if (!hero) return;
      var d = hero.userData, art = d.art, old = [d.u.map.value, d.staffMesh && d.staffMesh.material.uniforms.map.value, d.fullTex];
      var on = !!(split && art && art.rig);
      d.body.geometry = rigGeometry(art, on ? 'body' : null);
      if (cos.aura) cos.aura.geometry = d.body.geometry;
      d.u.map.value = on ? split.body : tex; d.fullTex = tex; d.split = on;
      if (on && !d.staffMesh) d.staffMesh = staffPiece(d.body, art, split.staff);
      if (d.staffMesh) { d.staffMesh.visible = on; if (on) d.staffMesh.material.uniforms.map.value = split.staff; }
      ghosts.forEach(function (gh) {
        gh.mesh.geometry = d.body.geometry; gh.mesh.material.uniforms.map.value = on ? split.body : tex;
        if (on && !gh.staff) gh.staff = staffPiece(gh.mesh, art, split.staff);
        if (gh.staff) { gh.staff.visible = on; if (on) gh.staff.material.uniforms.map.value = split.staff; }
      });
      var now = [d.u.map.value, d.staffMesh && d.staffMesh.material.uniforms.map.value, tex];
      old.forEach(function (o) { if (o && o._look && now.indexOf(o) < 0) o.dispose(); });
    }
    // ---------- the plain wizard seen from four sides (2026-11-15, the user's turnaround) ----------
    // While no costume is worn the wizard is drawn from one of four pictures (art/hero-v0..v3: front, three-quarter,
    // side, back), picked from where it is looking: at its target while it fights, otherwise where it walks — toward the
    // camera the front, across the side, away the back, in between the three-quarter — and mirrored for the left.
    // The front-facing picture (hero) still runs the brain, springs and spell poses, unseen; the shown view copies its
    // bend, squash, flash and light and moves its own bones with the same walk and arm settings. The staff is the piece
    // cut out of the plain wizard's picture (staff-split.js), held at the paw (rig armL.grip) and turned with the arm.
    var views = null;
    // which way the staff leans in each view for a wizard looking right (the cut-out staff leans up and to the left)
    var VIEW_STAFF = [1, -1, -1, -1];
    function setHeroViews(arts, texs, staff) {
      if (views) views.list.forEach(function (g) { heroGroup.remove(g); });
      views = null;
      if (hero) hero.userData.body.visible = true;
      if (!arts || !hero) return;
      var vkey = arts[0] && arts[0].id ? String(arts[0].id).replace(/-v\d$/, '') : '', vs = (CW.COSTUME_VIEW_SCALE || {})[vkey] || 1;   // 옷마다 그림 크기
      var list = arts.map(function (a, i) {
        var g = billboard(a, HERO_H * vs); g.userData.motion = 'wizard'; g.userData.anim = hero.userData.anim; g.userData.seed = hero.userData.seed; g.userData.u.uArtRole.value=1; g.userData.art = a; g.userData.u.map.value = texs[i]; g.userData.shadow.visible = false; g.visible = false;
        // a costume's views have the staff drawn in (it bends with the arm bone, rig armL.cap); the plain wizard's get the
        // staff cut out of its picture, in front of the body (behind it in the back view)
        if (staff) {
          var sg = new T.PlaneGeometry(staff.w, staff.h); sg.translate(staff.w / 2 - staff.gx, staff.h / 2 - staff.gy, 0);
          var sm = new T.Mesh(sg, new T.MeshBasicMaterial({ map: staff.tex, transparent: true, depthWrite: false, side: T.DoubleSide }));
          sm.renderOrder = i === 3 ? 2 : 4; g.userData.body.add(sm); g.userData.staff = sm;
        }
        heroGroup.add(g);
        return g;
      });
      views = { list: list, cur: 0, want: 0, wantT: 0, hold: 0, face: 1, staff: staff, vs: vs };
      hero.userData.body.visible = false;
      viewAuras();
      frameMeshes();
    }
    // ---------- 프레임 애니메이션 (2026-11-25, 형: 캐릭터도 프레임으로 — GPT가 장마다 그린 걷기 8장·마법 6장) ----------
    // frames = { view index: { walk|cast: { tex, n, cols, rows, cw, ch, ax, stand } } } (js/hero-frames.js + the textures
    // main.js made, painted with the look's hat and cape colours). Each view gets one flat mesh per act, standing where the
    // view's picture stands: feet on the ground, the head point (ax) over the middle, as tall as the picture when standing.
    // While the wizard walks the walk frames step with the distance it covers (the same stride clock as its legs had), and
    // while a spell pose runs the cast frames follow it; otherwise the jointed picture shows as before. A view or a look
    // without frames keeps the jointed picture.
    var heroFrames = null, WALK_ON = 0.1;
    // 뛰기 정도 0..1 (2026-12-09, 형: 뛰기도 걷기도 상황에 맞게): 걸음 속도 1.3 아래는 걷기, 2.5 위는 다 뛰기. 멀리 있는 몬스터에게
    // 갈 때(최대 2.9)·장판 피할 때(2.2)는 저절로 뛰고, 자리 잡고 돌 때는 걸음. 걷기 그림 한 벌을 보폭을 넓혀 빨리 넘기고
    // 몸을 더 기울이고 더 튀게 해서 뛰는 걸로 보이게 함 — 넘기는 빠르기는 늘 간 거리/보폭이라 발은 땅에 붙어 있음.
    // 그림 속 보폭: 기본·cos31 옆·비스듬 걷기에서 두 발 사이를 재 보니 한 바퀴(두 걸음) 약 0.45~0.51 (키 1.02 기준)
    function runK() { return Math.max(0, Math.min(1, (HB.sp - 1.3) / 1.2)); }
    function setHeroFrames(fr) { heroFrames = fr || null; frameMeshes(); }
    // how much of a standing picture's height is the figure itself (from the first row drawn wide — helmet, hood, plume — to
    // the feet): a costume's picture has its staff held up over the head, so the whole picture is taller than the figure,
    // and the frames (measured the same way by tools/cut-hero-frames.py) would otherwise show it bigger than when it stands.
    // The plain wizard's views have the staff cut out: the whole picture.
    function figureFrac(art, plain) {
      if (plain || !art || !art.canvas) return 1;
      if (art.figFrac) return art.figFrac;
      var cv = art.canvas, w = cv.width, h = cv.height, px = cv.getContext('2d').getImageData(0, 0, w, h).data, wid = [], top = 0, mx = 0, y, x;
      for (y = 0; y < h; y++) { var a = -1, b = -1; for (x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 24) { if (a < 0) a = x; b = x; } wid.push(a < 0 ? 0 : b - a + 1); if (wid[y] > mx) mx = wid[y]; }
      for (y = 0; y < h; y++) if (wid[y] > 0.3 * mx) { top = y; break; }
      return (art.figFrac = (h - top) / h);
    }
    function frameMeshes() {
      if (!views) return;
      views.list.forEach(function (g, i) {
        var d = g.userData;
        if (d.fm) Object.keys(d.fm).forEach(function (k) { d.body.parent.remove(d.fm[k].mesh); d.fm[k].mesh.material.dispose(); d.fm[k].mesh.geometry.dispose(); });
        d.fm = null; d.fmAct = null; d.body.visible = true;
        var vf = heroFrames && heroFrames[i]; if (!vf) return;
        d.fm = {};
        Object.keys(vf).forEach(function (act) {
          var L = vf[act], aspect = L.cw / L.ch, geo = new T.PlaneGeometry(aspect, 1, 6, 10);
          geo.translate((0.5 - L.ax) * aspect, 0.5, 0);
          var n = geo.attributes.position.count;
          geo.setAttribute('aW0', new T.BufferAttribute(new Float32Array(n * 4), 4)); geo.setAttribute('aW1', new T.BufferAttribute(new Float32Array(n * 4), 4));
          var mat = bbMaterial(L.tex); mat.uniforms.uArtRole.value = 1; mat.uniforms.uH.value = 1;
          var mesh = new T.Mesh(geo, mat); mesh.scale.setScalar(HERO_H * (views.vs || 1) * figureFrac(d.art, !!views.staff) / L.stand); mesh.rotation.x = -TILT; mesh.renderOrder = 3; mesh.visible = false;
          d.body.parent.add(mesh);
          d.fm[act] = { mesh: mesh, L: L, uv0: Float32Array.from(geo.attributes.uv.array), cur: -1 };
        });
      });
    }
    function showFrame(F, idx) {
      if (F.cur === idx) return; F.cur = idx;
      var L = F.L, col = idx % L.cols, row = Math.floor(idx / L.cols), uv = F.mesh.geometry.attributes.uv, a = uv.array, b = F.uv0;
      for (var k = 0; k < a.length; k += 2) { a[k] = (col + b[k]) / L.cols; a[k + 1] = 1 - (row + 1 - b[k + 1]) / L.rows; }
      uv.needsUpdate = true;
    }
    // returns the act shown (or null); called by viewsTick after the view and its uniforms are set.
    // A spell pose plays its own drawn act when this look and view has it (12차 바람: 'gale' swings, 'bow' draws — js/hero-acts.js),
    // else the six spell frames; the frame for where the pose is comes from CW.actFrame
    function framesTick(g, d, u, hd) {
      if (!d.fm) return null;
      var act = null, idx = 0, pa = pose ? CW.heroAct(pose.type, d.fm) : null;
      // 걸으면서 싸우기 (2026-12-09, 형: 미끄러지듯 움직이지 말고 다리도 제대로 — 사람처럼 걸으면서 싸우게): 움직이는 중에
      // 마법을 쓰면 시전 그림 대신 걷기 그림을 계속 넘김(마법은 걷기 그림 속 지팡이 별에서 나감, tips). 서 있을 때만 시전 그림.
      // 걷기 그림은 조금만 움직여도 켬(예전 0.3: 천천히 돌거나 서서히 멈출 때 서 있는 그림이 미끄러짐)
      var stepping = d.fm.walk && hd.anim.walk > WALK_ON && HB.y <= 0.08;
      if (pa && !(pa === 'cast' && stepping && hd.anim.walk > 0.35)) {   // 칼바람·활 같은 특별한 동작은 걸으면서도 그대로
        act = pa; idx = CW.actFrame(pa, pose.P, pose.t, pose.a, d.fm[pa].L.n); }
      else if (stepping) { act = 'walk'; var ph = hd.anim.ph / (Math.PI * 2); idx = Math.floor((ph - Math.floor(ph)) * d.fm.walk.L.n) % d.fm.walk.L.n; }
      d.body.visible = !act;
      d.fmAct = act ? { F: d.fm[act], idx: idx } : null;
      Object.keys(d.fm).forEach(function (k) {
        var F = d.fm[k], on = k === act; F.mesh.visible = on; if (!on) return;
        showFrame(F, idx);
        var fu = F.mesh.material.uniforms;
        // the drawn frames carry their own swing and bob: only a little of the jelly lean is kept
        fu.uBend.value = u.uBend.value * (0.3 + 0.35 * runK()); fu.uScale.value.copy(u.uScale.value);
        fu.uLight.value.copy(u.uLight.value); fu.uFlash.value = u.uFlash.value; fu.uFlashCol.value.copy(u.uFlashCol.value);
        fu.uFreeze.value = u.uFreeze.value; fu.uOpacity.value = u.uOpacity.value; fu.uDissolve.value = u.uDissolve.value; fu.uTint.value.copy(u.uTint.value);
      });
      return act;
    }
    // ---------- 월드 보스 동료 (2026-12-03, js/wboss-mates.js) ----------
    // One flat frame mesh a mate, made like frameMeshes (the same plane and the same material): feet on the ground, the head
    // point over the middle, turned to the camera with the others (turnToCam). setFrame shows one cell of the sheet (only
    // when it changes), setFace mirrors it toward the boss. A small shared shadow, and the name tag (a canvas) as a sprite
    // over the head. Nothing new is made a frame; remove() takes it off and lets go of what it made (the sheet's texture
    // belongs to js/wboss-mates.js, shared by the mates who wear the same look). The shadows of all mates are one
    // instanced mesh (one draw call for all of them — 발열 측정 2026-12-03: three mates added ~9 draw calls).
    var mateGroup = new T.Group(); scene.add(mateGroup);
    var mateList = [], mateShadow = null, mateM4 = new T.Matrix4();
    function mateShadows() {
      if (!mateShadow) return;
      for (var i = 0; i < mateList.length && i < 3; i++) { var p = mateList[i].position; mateM4.makeRotationX(-Math.PI / 2); mateM4.setPosition(p.x, 0.012, p.z); mateShadow.setMatrixAt(i, mateM4); }
      mateShadow.count = Math.min(3, mateList.length); mateShadow.instanceMatrix.needsUpdate = true;
      mateShadow.visible = mateList.length > 0;   // no mates: not drawn at all (최종 검토 B11)
    }
    function addMate(tex, L, opts) {
      opts = opts || {};
      var aspect = L.cw / L.ch, geo = new T.PlaneGeometry(aspect, 1, 6, 10);
      geo.translate((0.5 - L.ax) * aspect, 0.5, 0);
      var n = geo.attributes.position.count;
      geo.setAttribute('aW0', new T.BufferAttribute(new Float32Array(n * 4), 4)); geo.setAttribute('aW1', new T.BufferAttribute(new Float32Array(n * 4), 4));
      var mat = bbMaterial(tex); mat.uniforms.uArtRole.value = 1; mat.uniforms.uH.value = 1;
      var tall = HERO_H * (opts.scale || 1), mesh = new T.Mesh(geo, mat);
      mesh.scale.setScalar(tall / (L.stand || 1)); mesh.rotation.x = -TILT; mesh.renderOrder = 3;
      var g = new T.Group(); g.rotation.order = 'YXZ'; g.rotation.y = orb.yaw; g.add(mesh);
      if (!mateShadow) {
        mateShadow = new T.InstancedMesh(new T.CircleGeometry(0.3, 16), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }), 3);
        mateShadow.count = 0; mateShadow.renderOrder = 1; mateShadow.frustumCulled = false; mateGroup.add(mateShadow);
      }
      var tag = null;
      if (opts.label) {
        var lt = new T.CanvasTexture(opts.label); if (T.sRGBEncoding) lt.encoding = T.sRGBEncoding;
        tag = new T.Sprite(new T.SpriteMaterial({ map: lt, transparent: true, depthWrite: false, depthTest: false }));
        var th = 0.24; tag.scale.set(th * opts.label.width / opts.label.height, th, 1);
        tag.position.set(0, tall * COS_T + 0.2, -tall * SIN_T); tag.renderOrder = 8; g.add(tag);
      }
      mateGroup.add(g); mateList.push(g);
      var F = { mesh: mesh, L: L, uv0: Float32Array.from(geo.attributes.uv.array), cur: -1 };
      showFrame(F, 0);
      return {
        setPos: function (x, z) { g.position.set(x, 0, z); },
        setFrame: function (i) { showFrame(F, Math.max(0, Math.min((L.n || 1) - 1, i | 0))); },
        setFace: function (f) { mat.uniforms.uScale.value.set(f < 0 ? -1 : 1, 1); },
        remove: function () {
          var at = mateList.indexOf(g); if (at < 0) return;
          mateList.splice(at, 1); mateGroup.remove(g);
          mateShadows();
          geo.dispose(); mat.dispose();
          if (tag) { tag.material.map.dispose(); tag.material.dispose(); }
        }
      };
    }
    var heroAt = { x: 0, z: 0 };
    function heroPos() { heroAt.x = HB.x; heroAt.z = HB.z; return heroAt; }
    // 월드 보스 「처치됨」 (2026-12-03): the day's boss already beaten is drawn fallen — slumped down and to the left (the
    // buttons are down the right side), darkened, on its spot — and is still hit (the damage still counts toward the week).
    // It stands still from then on (stun). A small lean and a low squash: a lying-down picture of a boss this big would
    // leave the screen (검토 R9 — measured at iPhone 393·375 and Galaxy 412·360 wide).
    // 월드 보스 (수정 C3): a standing picture made another height in place — its body (the 처치됨 squash kept), its ground shadow
    // and glow, and the height its top and middle are read from (mobTop · mobPos · the boss framing)
    function resizeMob(mob, h) {
      if (!mob || !mob.group || !(h > 0)) return;
      var d = mob.group.userData, k = h / d.h;
      if (!(k > 0) || Math.abs(k - 1) < 0.005) return;
      d.body.scale.multiplyScalar(k);
      if (d.shadow && d.shadow.geometry && !d.printPlane) d.shadow.geometry.scale(k, k, 1);
      if (d.glow) { d.glow.scale.multiplyScalar(k); d.glow.position.y *= k; }
      d.h = h; d.w *= k;
    }
    function downMob(mob) {
      if (!mob || !mob.group) return;
      var d = mob.group.userData;
      if (mob.state === 'enter' || !mob.arrived) { mob.x = mob.tx; mob.z = mob.tz; mob.arrived = true; mob.state = 'idle'; mob.group.position.set(mob.x, 0, mob.z); }
      mob.stun = 1e9; mob.down = true;
      d.u.uTint.value.setRGB(0.5, 0.46, 0.56);
      d.body.rotation.z = 0.35;
      d.body.scale.y = d.body.scale.x * 0.75;
      if (d.glow) d.glow.visible = false;
    }
    // ---------- a costume's drawn moment (js/doom-costumes.js, 2026-11-23) ----------
    // Up to two flat pictures stand in for the wizard — same spot, size and facing, and they squash with it — so one can
    // cross-fade into the next. pic = { tex, w, h, x, y }: size and middle in wizard heights, x from the middle of the
    // feet, y up from them. A shown picture hides the wizard's own (unless its userData.hide is false: fading out over it).
    var actRoot = null, actPics = [], actWas = false, actNoise = null;
    // 컷이 바뀔 때 통째로 바뀌지 않고, 효과가 시작되는 자리(center, 정면 그림의 u·v)에서 얼룩지며 번져 나온다(reveal 0 → 1).
    // 번지는 가장자리에는 그 옷 색(edge)의 빛 테두리가 지나간다. 텍스처는 sRGB 그대로 읽어 그대로 내보낸다(빌보드와 같은 방식).
    var ACT_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    var ACT_FS = ['uniform sampler2D map; uniform sampler2D uNoise; uniform float uOpacity; uniform float uReveal; uniform vec2 uCenter; uniform vec3 uEdge; uniform float uAsp; varying vec2 vUv;',
      'void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.004) discard;',
      '  float n = texture2D(uNoise, vUv * 1.7).r; float d = length((vUv - uCenter) * vec2(uAsp, 1.0)) + (n - 0.5) * 0.32;',
      '  float r = uReveal * 1.35 - 0.08; float m = smoothstep(r + 0.015, r - 0.05, d); float e = (1.0 - smoothstep(0.0, 0.032, abs(d - r + 0.012))) * step(uReveal, 0.999);',
      '  gl_FragColor = vec4(c.rgb + uEdge * e * 0.9, max(c.a * m, e * 0.55 * c.a) * uOpacity); }'].join('\n');
    function noiseTex() {
      var S = 128, data = new Uint8Array(S * S * 4), g = [], i, x, y;
      for (i = 0; i < 17 * 17; i++) g.push(Math.random());
      for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
        var v = 0, amp = 0.6, f = 1;
        for (var o = 0; o < 3; o++) { var gx = (x / S) * 16 * f % 16, gy = (y / S) * 16 * f % 16, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
          tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
          var a = g[y0 * 17 + x0], b = g[y0 * 17 + x0 + 1], c2 = g[(y0 + 1) * 17 + x0], d2 = g[(y0 + 1) * 17 + x0 + 1];
          v += amp * (a + (b - a) * tx + (c2 - a) * ty + (a - b - c2 + d2) * tx * ty); amp *= 0.5; f *= 2; }
        var k = (y * S + x) * 4; data[k] = data[k + 1] = data[k + 2] = Math.min(255, v / 1.05 * 255); data[k + 3] = 255;
      }
      var t = new T.DataTexture(data, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
    }
    function heroActPic(slot, pic) {
      if (!hero) return null;
      if (!actRoot) { actRoot = new T.Group(); actRoot.rotation.x = -TILT; }
      if (actRoot.parent !== hero) hero.add(actRoot);
      var m = actPics[slot];
      if (!pic) { if (m) m.visible = false; return null; }
      if (!m) {
        if (!actNoise) actNoise = noiseTex();
        m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ vertexShader: ACT_VS, fragmentShader: ACT_FS, transparent: true, depthWrite: false, side: T.DoubleSide,
          uniforms: { map: { value: null }, uNoise: { value: actNoise }, uOpacity: { value: 1 }, uReveal: { value: 1 }, uCenter: { value: new T.Vector2(0.5, 0.5) }, uEdge: { value: new T.Color(0) }, uAsp: { value: 1 } } }));
        m.renderOrder = 4 + slot * 0.1; actPics[slot] = m; actRoot.add(m);
        // 예전처럼 material.opacity로도 쓸 수 있게
        Object.defineProperty(m.material, 'opacity', { get: function () { return this.uniforms.uOpacity.value; }, set: function (v) { if (this.uniforms) this.uniforms.uOpacity.value = v; }, configurable: true });
      }
      var U = m.material.uniforms; U.map.value = pic.tex; U.uOpacity.value = 1; U.uReveal.value = pic.reveal === undefined ? 1 : pic.reveal;
      // 번지기 시작하는 자리: 정면 그림의 (u, v) → 이 그림의 uv
      var asp = hero.userData.aspect || 1, at = pic.at || [0.5, 0.5], X = (at[0] - 0.5) * asp, Y = at[1];
      U.uCenter.value.set((X - (pic.x - pic.w / 2)) / pic.w, (Y - (pic.y - pic.h / 2)) / pic.h); U.uAsp.value = pic.w / pic.h;
      U.uEdge.value.setHex(pic.edge === undefined ? 0xffffff : pic.edge);
      m.userData = { pic: pic, k: 1, hide: true }; m.visible = true;
      return m;
    }
    function actTick(hd) {
      var on = false, hide = false;
      for (var i = 0; i < actPics.length; i++) {
        var m = actPics[i]; if (!m || !m.visible) continue;
        var p = m.userData.pic, k = m.userData.k || 1; on = true; if (m.userData.hide !== false) hide = true;
        m.scale.set(p.w * k, p.h * k, 1); m.position.set(p.x * k, p.y * k, 0.02 + i * 0.004);
      }
      actRoot.visible = on;
      if (on) { var s = hd.u.uScale.value; actRoot.scale.set(HERO_H * s.x, HERO_H * s.y, HERO_H); }
      if (hide) { hd.body.visible = false; if (views) views.list.forEach(function (g) { g.visible = false; }); }
      else if (actWas) { if (!views || frontT > 0) hd.body.visible = true; }
      actWas = hide;
    }
    var frontT = 0;
    function viewsTick(dt, arms) {
      var V = views, hd = hero.userData, f = HB.focus, lx = 0, lz = 0, want = V.cur;
      // a costume's one big moment (js/doom-costumes.js) is played on the front picture, whose staff is its own stiff piece:
      // in a side view the staff only bends with the arm, which smears when it is swung all the way down
      if (frontT > 0) { frontT -= dt; for (var fi = 0; fi < V.list.length; fi++) V.list[fi].visible = false; hd.body.visible = true; V.front = true; return; }
      if (V.front) { V.front = false; hd.body.visible = false; hd.sq.v -= 0.5; }
      if (f && f.alive && HB.cheer <= 0 && f.arrived) { lx = f.x - HB.x; lz = f.z - HB.z; }
      else if (HB.sp > 0.35) { lx = HB.vx; lz = HB.vz; }
      // seen from where the camera is now: lx across the screen, lz toward the camera
      var vlx = scrX(lx, lz), vlz = lx * sY + lz * cY; lx = vlx; lz = vlz;
      if (HB.cheer > 0) want = 0;
      else if (lx * lx + lz * lz > 0.02) {
        var a = Math.atan2(-lz, Math.abs(lx)) * 57.3;   // + is up the screen (away from the camera)
        want = a < -55 ? 0 : a < -20 ? 1 : a < 40 ? 2 : 3;
        // 옆모습도 바로 뒤집지 않음 (2026-12-05): 0.12초 넘게 그쪽이고 지난번 뒤 0.45초가 지났을 때만, 살짝 움츠리며
        if (Math.abs(lx) > 0.15) { var nf = lx < 0 ? -1 : 1; if (nf !== V.face) { V.flipT = (V.flipT || 0) + dt; if (V.flipT > 0.12 && !(V.faceHold > 0)) { V.face = nf; V.faceHold = 0.45; V.flipT = 0; hd.sq.v -= 0.6; } } else V.flipT = 0; }
      } else { want = f ? V.cur : 1; V.face = HB.faceT; }   // standing and looking around: three-quarter, the way it turned
      V.hold -= dt; V.faceHold = (V.faceHold || 0) - dt;
      if (want !== V.cur) { V.wantT += dt; if (V.wantT > 0.1 && V.hold <= 0) { V.cur = want; V.hold = 0.22; V.wantT = 0; hd.sq.v -= 0.5; } }
      else V.wantT = 0;
      var g = V.list[V.cur], d = g.userData, u = d.u, hu = hd.u;
      for (var i = 0; i < V.list.length; i++) V.list[i].visible = i === V.cur;
      u.uBend.value = hu.uBend.value; u.uScale.value.set(Math.abs(hu.uScale.value.x) * V.face, hu.uScale.value.y);
      u.uLight.value.copy(hu.uLight.value); u.uFlash.value = hu.uFlash.value; u.uFlashCol.value.copy(hu.uFlashCol.value);
      u.uFreeze.value = hu.uFreeze.value; u.uOpacity.value = hu.uOpacity.value; u.uDissolve.value = hu.uDissolve.value; u.uTint.value.copy(hu.uTint.value);
      animRig(g, dt, arms, true);
      g.position.copy(hero.position);
      // drawn frames (프레임 애니메이션): the walk frames rise and sink by themselves, so the stride bounce is taken back out
      var fAct = framesTick(g, d, u, hd);
      if (fAct === 'walk' && HB.y <= 0.01) g.position.y -= Math.abs(Math.sin(hd.anim.ph)) * (0.025 + 0.035 * Math.min(1, HB.sp / 2.2)) * (1 + 0.8 * runK()) * hd.anim.walk;
      var st = d.staff; if (!st) return;
      var gr = d.rig.armL.grip, c = d.crop, p = pointOn(g, (gr[0] - c.x0) / c.cw, 1 - (gr[1] - c.y0) / c.ch);
      var s = VIEW_STAFF[V.cur] * V.face;
      st.position.set(p.x / HERO_H, p.y / HERO_H, V.cur === 3 ? -0.006 : 0.006);
      st.scale.set(s * Math.abs(u.uScale.value.x), u.uScale.value.y, 1);
      st.rotation.z = u.uBA.value[1] * s;
    }
    var tipV = new T.Vector3();
    function viewTip() {
      // 프레임 애니메이션: while a drawn frame shows, spells leave from the star of the staff drawn in it (tips, js/hero-frames.js)
      var fa = views.list[views.cur].userData.fmAct, ft = fa && fa.F.L.tips && fa.F.L.tips[fa.idx];
      if (ft) {
        var FL = fa.F.L, fm = fa.F.mesh, fu = fm.material.uniforms, asp = FL.cw / FL.ch;
        fm.updateMatrixWorld(true);
        return fm.localToWorld(tipV.set((ft[0] - FL.ax) * asp * fu.uScale.value.x, ft[1] * fu.uScale.value.y, 0.02)).clone();
      }
      if (!views.staff) { var vg = views.list[views.cur], vd = vg.userData, q = vd.rig.armL.tip, c = vd.crop, p = pointOn(vg, (q[0] - c.x0) / c.cw, 1 - (q[1] - c.y0) / c.ch), o = bbPt(p.x, p.y, 0.1); return new T.Vector3(heroGroup.position.x + vg.position.x + o.x, heroGroup.position.y + vg.position.y + o.y, heroGroup.position.z + vg.position.z + o.z); }
      var st = views.list[views.cur].userData.staff, S = views.staff;
      st.updateMatrixWorld(true); return tipV.set(S.tx - S.gx, S.ty - S.gy, 0).applyMatrix4(st.matrixWorld).clone();
    }
    var HERO_H = 1.02, CUTE = HERO_H / 1.45, TILT = 0.6, COS_T = Math.cos(TILT), SIN_T = Math.sin(TILT);
    auraGroup.scale.setScalar(CUTE);
    // Staff star position inside the hero art (fraction of width from the left, of height from the feet).
    var TIP_U = 0.16, TIP_V = 0.61;
    function heroLocal(u, v) {
      var p = pointOn(hero, u, v), o = bbPt(p.x, p.y, 0.1);
      return new T.Vector3(heroGroup.position.x + hero.position.x + o.x, heroGroup.position.y + hero.position.y + o.y, heroGroup.position.z + hero.position.z + o.z);
    }
    // a point of the front picture either as part of the body (the staff arm left out) or as part of the staff cut out of it
    // (turned stiffly at the paw, like the staff piece itself) — for a chain that hangs between the two (js/doom-costumes.js)
    function heroPart(u, v, staff, toward) {
      var d = hero.userData, x = (u - 0.5) * d.aspect, y = v, dx = 0, dy = 0;
      if (d.rig && d.crop) {
        var ws = CW.rigWeightsAt(d.rig, d.crop, u, v), P = d.u.uBP.value, A = d.u.uBA.value, TT = d.u.uBT.value;
        for (var i = 0; i < 8; i++) {
          var w = i === 1 ? (staff ? 1 : 0) : (staff ? 0 : ws[i]); if (w <= 0.001) continue;
          var rx = x - P[i].x, ry = y - P[i].y, c = Math.cos(A[i]), sn = Math.sin(A[i]);
          dx += w * (rx * c - ry * sn - rx + TT[i].x); dy += w * (rx * sn + ry * c - ry + TT[i].y);
        }
      }
      x += dx; y += dy;
      var k = Math.max(0, Math.min(1, y)), sc = d.u.uScale.value, o = bbPt((x * sc.x + d.u.uBend.value * (d.u.uBendLin.value ? k * 0.7 : k * k)) * d.h, y * sc.y * d.h, toward === undefined ? 0.16 : toward);
      return new T.Vector3(heroGroup.position.x + hero.position.x + o.x, heroGroup.position.y + hero.position.y + o.y, heroGroup.position.z + hero.position.z + o.z);
    }
    // The staff's head in the picture now worn: the rig's tip (rig.js armL.tip), else the top of its staff strip. (It used
    // to be the plain wizard's star for every picture, which in a costume is beside the helmet — the staff's twinkles and
    // its swing trail came from there, 2026-11-15.)
    function tipUV() {
      var d = hero.userData, a = d.rig && d.rig.armL, c = d.crop, q = a && (a.tip || a.cap);
      return q && c ? [(q[0] - c.x0) / c.cw, 1 - (q[1] - c.y0) / c.ch] : [TIP_U, TIP_V];
    }
    function heroTip() { if (!hero) return new T.Vector3(-1.85, 1.1, 0.35); if (views) return viewTip(); var t = tipUV(); return heroLocal(t[0], t[1]); }
    // spells leave from just in front of the raised paw so they never cross the face
    function heroPaw() { var p = hero ? heroLocal(0.86, 0.5) : new T.Vector3(-0.75, 0.9, 0.35); p.z += 0.12; return p; }
    function heroCenter() { var h = HERO_H * 0.5, o = bbPt(0, h, 0); return new T.Vector3(heroGroup.position.x + (hero ? hero.position.x : 0) + o.x, o.y + (hero ? hero.position.y : 0), heroGroup.position.z + (hero ? hero.position.z : 0) + o.z); }

    // ---------- hero cast poses ----------
    // a* = anticipation (lean/crouch), r* = release kick, hb/hs = pose kept for a moment after release,
    // aR/rR = paw arm (+ up, - out toward the monsters), aL/rL = staff arm (- lifts the staff over the head).
    var POSES = {
      thrust: { ab: -0.14, as: -0.06, ax: -0.03, rb: 2.4, rs: 2.0, rl: 0.4, rx: 0.8, hb: 0.06, hs: 0, aR: 0.55, rR: -1.05, aL: -0.35, rL: 0.7, kick: 0.6 },
      raise: { ab: -0.03, as: -0.12, ax: 0, rb: 1.0, rs: 4.0, rl: 2.4, rx: 0, hb: 0, hs: 0.07, aR: -0.2, rR: 0.95, aL: -0.3, rL: 0.8, kick: 0.2, hold: 0.55 },
      swipe: { ab: -0.17, as: -0.05, ax: -0.05, rb: 3.6, rs: 1.4, rl: 0.8, rx: 2.0, hb: 0.12, hs: 0, aR: 1.0, rR: -1.35, aL: -0.45, rL: 0.8, kick: -0.9 },
      toss: { ab: -0.19, as: -0.09, ax: -0.03, rb: 3.0, rs: 2.6, rl: 0.9, rx: 0.6, hb: 0.07, hs: 0, aR: 1.15, rR: -0.95, aL: -0.35, rL: 0.65, kick: 0.4 },
      spin: { ab: 0, as: -0.12, ax: 0, rb: 0.5, rs: 3.0, rl: 2.0, rx: 0, hb: 0, hs: 0.05, hop: 3.1, aR: 0.3, rR: 0.9, aL: -0.3, rL: 0.85 },
      // the big moment of a spell (2026-11-15): the staff comes down hard as it bursts, the body ducks into it
      // 검은 종의 파수꾼 (2026-11-23): 종추를 머리 위로 들었다가 발밑에 내려친다
      toll: { ab: -0.1, as: 0.07, ax: -0.02, rb: 3.2, rs: -3.2, rl: -0.6, rx: 0.6, hb: 0.1, hs: -0.09, aR: 0.35, rR: -0.5, aL: -1.4, rL: 2.0, kick: 0.3 },
      slam: { ab: 0.04, as: 0.05, ax: 0, rb: 3.0, rs: -2.6, rl: -0.6, rx: 1.0, hb: 0.08, hs: -0.06, aR: 0.2, rR: -0.9, aL: -0.15, rL: 1.15, kick: 0.3 },
      // 12차 바람 (2026-11-25): 칼바람 일섬 swings the staff sideways (drawn frames 'swing' when the look has them, else this
      // swipe), 소닉붐 화살 holds it out like a bow and pulls the paw arm back, then lets go (frames 'bow')
      gale: { ab: -0.17, as: -0.05, ax: -0.05, rb: 3.6, rs: 1.4, rl: 0.8, rx: 2.0, hb: 0.12, hs: 0, aR: 1.0, rR: -1.35, aL: -0.45, rL: 0.8, kick: -0.9 },
      bow: { ab: -0.12, as: -0.05, ax: -0.04, rb: 2.2, rs: 1.6, rl: 0.5, rx: 1.2, hb: 0.08, hs: 0, aR: 1.25, rR: -1.2, aL: 0.25, rL: 0.3, kick: 0.5 }
    };
    var pose = null, heroGlow = 0, heroGlowCol = new T.Color();
    function heroPose(type, antic, color) {
      pose = { type: type, P: POSES[type] || POSES.thrust, t: 0, a: Math.max(0.03, antic || 0.12), rel: false };
      if (color !== undefined) { heroGlowCol.setHex(color); }
      HB.lock = Math.max(HB.lock, (antic || 0.12) + 0.14);
    }
    var beatT = -9;
    function heroBeat() {
      if (!hero || (pose && !pose.rel) || time - beatT < 0.35) return;
      beatT = time; heroPose('slam', 0.03);
    }
    function heroGlowPulse(color, amt) { heroGlowCol.setHex(color); heroGlow = Math.max(heroGlow, amt === undefined ? 1 : amt); }
    var ghosts = [];
    function ghost(color, still) {
      if (!hero) return;
      var gh = null; for (var i = 0; i < ghosts.length; i++) if (ghosts[i].t >= ghosts[i].life) { gh = ghosts[i]; break; }
      if (!gh) return;
      var u = gh.mesh.material.uniforms, hu = hero.userData.u;
      u.uBend.value = hu.uBend.value; u.uBendLin.value = hu.uBendLin.value; u.uScale.value.copy(hu.uScale.value); u.uH.value = hu.uH.value;
      for (var b = 0; b < 8; b++) { u.uBP.value[b].copy(hu.uBP.value[b]); u.uBT.value[b].copy(hu.uBT.value[b]); u.uBA.value[b] = hu.uBA.value[b]; }
      if (views) { var vd = views.list[views.cur].userData; gh.mesh.geometry = vd.body.geometry; u.map.value = vd.u.map.value; u.uScale.value.copy(vd.u.uScale.value); for (var vb = 0; vb < 8; vb++) { u.uBP.value[vb].copy(vd.u.uBP.value[vb]); u.uBT.value[vb].copy(vd.u.uBT.value[vb]); u.uBA.value[vb] = vd.u.uBA.value[vb]; } if (gh.staff) gh.staff.visible = false; }
      u.uFlash.value = 0.55; u.uFlashCol.value.setHex(color); u.uOpacity.value = 0.55;
      gh.wx = HB.x + hero.position.x; gh.wy = hero.position.y; gh.wz = HB.z + hero.position.z - 0.05; gh.vx = still ? 0 : -0.9 * HB.faceT * cY; gh.vz = still ? 0 : 0.9 * HB.faceT * sY; gh.life = still ? 0.26 : 0.35;
      gh.mesh.position.set(hero.position.x, gh.wy, -0.05); gh.mesh.visible = true; gh.t = 0;
    }
    // hero state: a battle mage that hunts on the move — runs to the nearest monster, keeps casting range,
    // circles while it casts, steps back from the recoil and dashes out of the way of a claw
    var HB = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, face: 1, faceT: 1, turnT: 0, aim: 0, lock: 0, walk: 0, sp: 0,
      focus: null, focusT: 0, orbit: 1, orbitT: 3, px: 0, pz: 0, pt: 0, dash: 0, dvx: 0, dvz: 0, dashCd: 0, ghostT: 0, kx: 0, kz: 0, cheer: 0,
      // hunting like a person (the user, 2026-11-15): with nobody around the wizard looks around (look, lookT); a monster it
      // newly spots makes it stop, turn to it and start ("!" mark, spot); a moving boss is followed, not circled
      look: 0, lookT: 0, lookS: 0, spot: 0, spotM: null, lost: 9, seen: null, lean: 0,
      // 서서 쏘기 → 짧게 옮기기 (2026-12-05 밸런스·움직임 정비): plantT 동안 한 자리에 서 있고, 0 밑으로 moveDur 만큼 옮김
      plantT: 1, moveDur: 0.6, hurtT: 0, down: 0 };
    var HERO_ZONE = { x0: -2.0, x1: 1.8, z0: -3.0, z1: 2.2 };
    // (넓은 시야 2026-12-08) on the computer's wide field the wizard may wander a little further sideways, still in the middle
    var PC_HERO_ZONE = { x0: -2.8, x1: 2.6, z0: -3.0, z1: 2.0 };
    // turning: one quick snap with a little squash, at most every 0.8 s, so the wizard does not keep flipping in a fight
    function heroTurn(dir) { if (dir === HB.faceT || HB.turnT > 0) return; HB.faceT = dir; HB.turnT = 0.8; if (hero) hero.userData.sq.v -= 0.8; }
    function heroFaceTo(x, z) { HB.aim = 0.75; var s = scrX(x - HB.x, z === undefined ? 0 : z - HB.z); if (Math.abs(s) > 0.3) heroTurn(s < 0 ? -1 : 1); }
    function heroCheer(sec) { HB.cheer = Math.max(HB.cheer, sec || 1.2); }
    // 보스 예고를 봄 (js/boss-fight.js cast): list [{ at, boom, shape, hit }] 지금부터 초. 늘 알아채지는 않음(dodge.notice) — 마법에 빠져 있으면 맞음
    function heroAvoid(list) {
      var D = CW.DATA && CW.DATA.balance.bossSkill.dodge || {}, R = D.react || [0.35, 0.6];
      if (!list || !list.length || Math.random() >= (D.notice === undefined ? 1 : D.notice)) return;
      var end = 0; list.forEach(function (q) { end = Math.max(end, q.boom); });
      HB.threat = { t: 0, wait: rr(R[0], R[1]), zones: list, esc: null, safe: false, end: end + 0.05 };
    }
    // 보스 스킬에 맞음 (2026-12-05 밸런스·움직임 정비): 맞은 쪽 반대로 몸이 젖혀지고 반 걸음 밀림, 하얗게 번쩍, 아주 짧은 히트 스톱 —
    // power = 이번 피해 ÷ 최대 체력 (0~1), 클수록 더 크게
    function heroHurt(dx, dz, power) {
      if (!hero) return;
      var p = Math.max(0.15, Math.min(1, power || 0)), l = Math.sqrt(dx * dx + dz * dz) || 1, sx = scrX(dx / l, dz / l);
      HB.hurtT = 0.38; HB.hurtDir = sx >= 0 ? 1 : -1; HB.hurtP = p;
      HB.kx += dx / l * (0.8 + 1.4 * p); HB.kz += dz / l * (0.8 + 1.4 * p);
      hero.userData.bend.v += HB.hurtDir * (2 + 3 * p); hero.userData.sq.v -= 1 + 1.6 * p;
      heroGlowPulse(0xffffff, 0.7 + 0.3 * p); hitStop(0.03 + 0.05 * p);
    }
    // 체력이 다 떨어짐: 무릎 꿇듯 주저앉아 잠깐 있다가(1.7초) 털고 일어남. 다음 보스가 나오면 바로 일어남(heroRevive)
    // 보스가 스킬을 준비함 (js/boss-fight.js cast): sec 초 뒤 첫 예고가 터짐
    // 걸어 들어오는 중(아직 도착 전)이면 자세를 잡지 않음 — 도착 처리가 끊기면 겨누지도 못함 (검토 C1)
    function bossWindup(mob, sec) { if (mob && mob.alive && mob.arrived && sec > 0.2 && ['enter', 'roar', 'unseal', 'burrow', 'surface'].indexOf(mob.state) < 0) { mob.castT = mob.castAll = sec; if (mob.state === 'charge' || mob.state === 'swipe') mob.state = 'idle'; } }
    function heroDown() { if (!hero) return; HB.down = 1.7; HB.threat = null; HB.hurtT = 0; HB.dash = 0; HB.vx = HB.vz = 0; hero.userData.sq.v -= 3; }
    function heroRevive() { if (HB.down > 0) { HB.down = 0; if (hero) hero.userData.sq.v += 2.2; } }
    // 보스가 이김 (지거나 시간이 끝남): 쓰러지지 않고 한 번 크게 울고 천천히 흐려지며 물러남
    function bossVictory(mob) {
      if (!mob || !mob.alive) return;
      var at = mobs.indexOf(mob); mob.alive = false; if (at >= 0) mobs.splice(at, 1); if (HB.focus === mob) HB.focus = null;
      mob.won = true; mob.deadT = 0; mob.deadLife = 2.4; mob.fadeAt = 1.5; mob.roared = false;
      var dx = mob.x - HB.x, dz = mob.z - HB.z, dl = Math.sqrt(dx * dx + dz * dz) || 1; mob.fvx = dx / dl * 0.5; mob.fvz = dz / dl * 0.5; mob.fvy = 0;
      mob.y = Math.max(0, mob.group.position.y); mob.group.userData.face = scrX(-dx, -dz) > 0 ? 1 : -1;
      dying.push(mob);
    }
    function heroDodge(from) {
      if (!hero || HB.dash > 0 || HB.dashCd > 0 || HB.cheer > 0 || HB.down > 0) return;
      var ax = from ? HB.x - from.x : rr(-1, 1), az = from ? HB.z - from.z : rr(-1, 1), al = Math.sqrt(ax * ax + az * az) || 1, Z = heroZone();
      ax /= al; az /= al;
      // 휘두를 때마다 홱 피하던 것 (2026-12-05): 작은 몬스터는 대개 몸만 뒤로 젖히며 반 걸음 물러남, 대시는 가끔·보스만 자주
      if (!(from && from.boss) && Math.random() < 0.65) {
        HB.dashCd = rr(0.7, 1.3); hero.userData.bend.v += scrX(ax, az) * 2.2; hero.userData.sq.v -= 0.7; HB.kx += ax * 1.5; HB.kz += az * 1.5; return;
      }
      // slip out sideways, toward whichever side has more room
      var side = Math.random() < 0.5 ? 1 : -1, dx = ax * 0.5 - az * side * 0.87, dz = az * 0.5 + ax * side * 0.87, tx = HB.x + dx * 1.3, tz = HB.z + dz * 1.3;
      if (tx < Z.x0 || tx > Z.x1 || tz < Z.z0 || tz > Z.z1) { dx = ax * 0.5 + az * side * 0.87; dz = az * 0.5 - ax * side * 0.87; }
      HB.dash = 0.2; HB.dvx = dx * 6.4; HB.dvz = dz * 6.4; HB.dashCd = rr(2.2, 3.5); HB.ghostT = 0; HB.vy = Math.max(HB.vy, 2.4);
      hero.userData.sq.v -= 2.4; hero.userData.bend.v += scrX(dx, dz) * 3;
      if (hooks.land) hooks.land(new T.Vector3(HB.x, 0.03, HB.z), false);
    }

    // ---------- monsters ----------
    var FIELD = { z0: -4.6, z1: 3.8 };
    function halfX(z) { return (2.2 + (3.8 - z) * 0.16) * (laneActive ? LAND_FX : pcArena ? PC_FX : 1); }
    // Where a monster may go is also kept inside what the camera shows now: on a tall phone the painted field is wider
    // than the picture, and the camera follows the wizard a little, so a monster (or a boss) could walk out past the edge,
    // or under the skill bar, and every spell aimed at it flew off the screen with it. The limits are for a monster's
    // middle (0.6 above the ground): left/right VIEW_X of the picture's half width, below the top bar, above the skills.
    // (2026-11-23, 형: 몬스터를 보고 때려야 하는데 이상한 지점을 공격해) upright, the right side stops short of the column of
    // buttons down the right edge (펫·룬·…·방치, from about 0.73 of the half width): monsters stood under it and the spells
    // burst behind the buttons
    var VIEW_X = 0.8, VIEW_XR = 0.6, VIEW_TOP = 0.62, VIEW_BOT = -0.42, MID_Y = 0.6, VM = new T.Matrix4();
    function viewBox(z, edge) {   // edge (PC): the screen's own left/right edge, not where monsters may stand
      VM.multiplyMatrices(homeCam.projectionMatrix, homeInv); var e = VM.elements;
      // clip = VM * (x, MID_Y, z, 1); ndc.x = (e0 x + b) / (e3 x + d) solved for x at ±VIEW_X; ndc.y the same for z
      var b = e[4] * MID_Y + e[8] * z + e[12], d = e[7] * MID_Y + e[11] * z + e[15];
      var xAt = function (t) { return (t * d - b) / (e[0] - t * e[3]); };
      var zAt = function (t) { return (t * (e[7] * MID_Y + e[15]) - (e[5] * MID_Y + e[13])) / (e[9] - t * e[11]); };
      // (PC 무대: no button column at the right; the column of shortcuts at the left is narrow on a wide screen)
      // (넓은 시야 2026-12-08) the side margin is the shortcut column's own width (about 115 of the page's pixels), not a
      // share of the screen: on a 4:3 window 0.86 of the half width put monsters under the column
      if (pcArena) { var pvx = edge ? 1 : Math.max(0.7, Math.min(PC_VIEW_X + 0.04, 1 - 115 / Math.max(300, cssW / 2)));
        return { x0: xAt(-pvx), x1: xAt(pvx), zFar: onGround(zAt(arenaTop()), zAt(arenaBot())), zNear: zAt(arenaBot()) }; }
      return { x0: xAt(-VIEW_X), x1: xAt(!laneActive && !centeredHunt ? VIEW_XR : VIEW_X), zFar: onGround(zAt(VIEW_TOP), zAt(VIEW_BOT)), zNear: zAt(VIEW_BOT) };
    }
    // ---- 배경 그림의 땅 (2026-12-10, 형: 던전 보면 밑에가 길인데 몬스터가 하늘에서 싸워 — 배경은 배경일 뿐이니 길 위에서만) ----
    // The region's picture behind the canvas is flat art: its top is walls, stairs, trees and sky, the open ground starts
    // lower down. GROUND (the phone's upright pictures) and GROUND_PC (art/pc/, the wide ones) give, for each picture, the
    // share of its height where that ground starts. The far limit of where monsters and the wizard may stand is kept
    // below that line as the picture is drawn now (its size and place on this screen), so nobody walks on a wall or in the
    // sky. A picture whose ground starts too low for the field (the dungeons' wide pictures) is shown larger from its
    // bottom (fitGround), so the ground fills the lower part of the screen instead.
    var GROUND = { 'bg-castle': .19, 'bg-desert': .12, 'bg-flower': .14, 'bg-galaxy': .21, 'bg-ice': .23, 'bg-lake': .2, 'bg-moon': .23, 'bg-mushroom': .22,
      'bg-temple': .21, 'bg-volcano': .2, 'bg-winter-boss': .21, 'bg-sky1': .2, 'bg-sky2': .21, 'bg-sky3': .21, 'bg-sky4': .16, 'bg-sky5': .23, 'bg-sky6': .23,
      'bg-sky7': .19, 'bg-sky8': .27, 'bg-sky9': .23, 'bg-sky10': .28, 'bg-tower-normal': .46, 'bg-tower-elite': .36, 'bg-tower-curse': .33,
      'bg-tower-boss': .33, 'bg-tower-big': .36, 'expedition-gold': .6, 'expedition-mana': .75, 'expedition-gem': .74, 'expedition-rune': .72 };
    var GROUND_PC = { 'bg-castle': .31, 'bg-desert': .28, 'bg-flower': .23, 'bg-galaxy': .31, 'bg-ice': .33, 'bg-lake': .2, 'bg-moon': .33, 'bg-mushroom': .28,
      'bg-temple': .22, 'bg-volcano': .2, 'bg-winter-boss': .45, 'bg-sky1': .38, 'bg-sky2': .38, 'bg-sky3': .33, 'bg-sky4': .3, 'bg-sky5': .41, 'bg-sky6': .43,
      'bg-sky7': .33, 'bg-sky8': .41, 'bg-sky9': .42, 'bg-sky10': .39, 'bg-tower-normal': .46, 'bg-tower-elite': .38, 'bg-tower-curse': .36,
      'bg-tower-boss': .36, 'bg-tower-big': .6 };
    // GZOOM: the ground line is brought up to this share of the screen at most (only when it is lower), GZOOM_MAX: how much
    // larger than its usual size a picture may get for that (more is too soft), GPAD: the feet keep this far below the line
    var GZOOM = { up: .44, wide: .42 }, GZOOM_MAX = 1.9, GPAD = 6, GR = { ndc: 1 }, bgDims = {};
    function groundFrac() {
      var id = (bgEl.dataset.backdrop || '').replace(/^w-/, ''); if (!id || centeredHunt) return null;
      var g = (bgEl.classList.contains('pcbg') ? GROUND_PC : GROUND)[id]; return g === undefined ? null : g;
    }
    // where the picture (its last layer) is drawn in the element: computed background-size / -position, the image's own size
    function bgBox(W, H, d) {
      var cs = getComputedStyle(bgEl), sz = cs.backgroundSize.split(',').pop().trim(), ps = cs.backgroundPosition.split(',').pop().trim().split(/\s+/);
      var w, h, ar = d.w / d.h;
      if (sz === 'cover' || sz === 'contain') { var k = sz === 'cover' ? Math.max(W / d.w, H / d.h) : Math.min(W / d.w, H / d.h); w = d.w * k; h = d.h * k; }
      else {
        var p = sz.split(/\s+/), len = function (v, full) { return v === 'auto' || v === undefined ? NaN : /%$/.test(v) ? parseFloat(v) / 100 * full : parseFloat(v); };
        w = len(p[0], W); h = len(p[1], H);
        if (isNaN(w) && isNaN(h)) { w = d.w; h = d.h; } else if (isNaN(w)) w = h * ar; else if (isNaN(h)) h = w / ar;
      }
      var py = ps[1] || '50%', top = /%$/.test(py) ? (H - h) * parseFloat(py) / 100 : parseFloat(py) || 0;
      return { top: top, h: h, w: w };
    }
    function fitGround() {
      bgEl.style.removeProperty('background-size'); bgEl.style.removeProperty('background-position');
      GR.ndc = 1; if (LB) LB.f = -9;
      var g = groundFrac(), url = (bgEl.style.backgroundImage.match(/url\(["']?([^"')]+)/) || [])[1], d = url && bgDims[url];
      if (g === null || !url) return;
      if (!d) { var im = new Image(); im.onload = function () { bgDims[url] = { w: im.naturalWidth, h: im.naturalHeight }; if ((bgEl.style.backgroundImage || '').indexOf(url) >= 0) fitGround(); }; im.src = url; return; }
      var W = bgEl.clientWidth || cssW, H = bgEl.clientHeight || cssH; if (!W || !H) return;
      var b = bgBox(W, H, d), gy = b.top + g * b.h, want = H * (pcArena || laneActive ? GZOOM.wide : GZOOM.up);
      if (gy > want + 2) {
        // larger, kept at the bottom: the ground line rises to want (or as far as GZOOM_MAX allows)
        var nh = Math.min(b.h * GZOOM_MAX, Math.max(b.h, (H - want) / (1 - g))), nw = Math.max(W, b.w * nh / b.h);
        nh = Math.max(nh, nw * b.h / b.w);
        bgEl.style.setProperty('background-size', Math.round(nw) + 'px ' + Math.round(nh) + 'px', 'important');
        bgEl.style.setProperty('background-position', '50% 100%', 'important');
        gy = H - nh + g * nh;
      }
      GR.ndc = Math.max(-0.9, 1 - 2 * (gy + GPAD) / H);
    }
    // the field's far z whose ground (the feet) is drawn on the picture's ground line; zFar never closer than zNear - 1.1
    function onGround(zFar, zNear) {
      if (GR.ndc >= 0.999) return zFar;
      VM.multiplyMatrices(homeCam.projectionMatrix, homeInv); var e = VM.elements, t = GR.ndc;
      var zg = (t * e[15] - e[13]) / (e[9] - t * e[11]) + (pan && !laneActive ? pan.z : 0);   // 카메라가 냥법사를 따라 앞뒤로 옮긴 만큼 (그림은 그대로)
      if (!isFinite(zg) || zg <= zFar) return zFar;
      return isFinite(zNear) ? Math.min(zg, zNear - 1.1) : zg;
    }
    // ---- the sideways lane (가로 시점) ----
    // What the usual view shows of the ground (at a monster's middle, inside VIEW_X / VIEW_TOP / VIEW_BOT), in lane terms:
    // its left and right ends at the far and the near side, and its far and near limits. Worked out once a frame.
    var LB = { f: -9 }, LBp = new T.Vector3(), LBd = new T.Vector3(), LANE_BOT = -0.28;
    function laneBox() {
      if (LB.f === laneFrame) return LB; LB.f = laneFrame;
      homeCam.updateMatrixWorld();
      var at = function (nx, ny, py) {
        LBp.set(nx, ny, 0.5).unproject(homeCam); LBd.copy(LBp).sub(homeCam.position);
        var t = Math.abs(LBd.y) > 1e-6 ? ((py === undefined ? MID_Y : py) - homeCam.position.y) / LBd.y : 0, x = homeCam.position.x + LBd.x * t, z = homeCam.position.z + LBd.z * t;
        return { u: laneU(x, z), v: laneV(x, z) };
      };
      // (the low limit a little higher than upright: the skills sit at the bottom right, over the monsters' half)
      var fl = at(-VIEW_X, VIEW_TOP), fr = at(VIEW_X, VIEW_TOP), nl = at(-VIEW_X, LANE_BOT), nr = at(VIEW_X, LANE_BOT);
      LB.uLf = fl.u; LB.uRf = fr.u; LB.uLn = nl.u; LB.uRn = nr.u;
      LB.vFar = Math.max(fl.v, fr.v); LB.vNear = Math.min(nl.v, nr.v);
      // (배경 그림의 땅 2026-12-10) the feet not above the picture's ground line, leaving at least 1.1 of lane
      if (GR.ndc < 0.999) { var gl = at(-VIEW_X, GR.ndc, 0), gr = at(VIEW_X, GR.ndc, 0); LB.vFar = Math.min(Math.max(LB.vFar, gl.v, gr.v), LB.vNear - 1.1); }
      LB.uL = Math.max(LB.uLf, LB.uLn); LB.uR = Math.min(LB.uRf, LB.uRn);
      return LB;
    }
    // a spot kept on the field and in the usual view; a monster ('mob', the default) also kept LANE_GAP to the wizard's
    // right, so they never stand behind it; the little ones ('free') go anywhere in view
    function clampLane(p, who) {
      p.z = Math.max(FIELD.z0, Math.min(FIELD.z1, p.z)); var hx = halfX(p.z); p.x = Math.max(-hx, Math.min(hx, p.x));
      var B = laneBox(), u = laneU(p.x, p.z), v = laneV(p.x, p.z), span = B.vNear - B.vFar;
      if (span > 0) v = Math.max(B.vFar, Math.min(B.vNear, v));
      var k = span > 0 ? (v - B.vFar) / span : 0.5, uL = B.uLf + (B.uLn - B.uLf) * k, uR = B.uRf + (B.uRn - B.uRf) * k;
      if (who !== 'free') uL = Math.max(uL, Math.min(laneU(HB.x, HB.z) + LANE_GAP, uR - 0.6));
      if (uR > uL) u = Math.max(uL, Math.min(uR, u));
      var q = fromLane(u, v); p.x = q.x; p.z = q.z; return p;
    }
    // where the wizard keeps: the left third of the lane, inside the view (as a box on the field: the lane runs along
    // the field's x (멀리서) or its z (옆에서))
    function laneHeroZone() {
      var B = laneBox(), a = B.uL + 0.3, b = B.uL + (B.uR - B.uL) * 0.34, p1 = fromLane(a, B.vFar + 0.4), p2 = fromLane(b, B.vNear - 0.3);
      return { x0: Math.min(p1.x, p2.x), x1: Math.max(p1.x, p2.x), z0: Math.min(p1.z, p2.z), z1: Math.max(p1.z, p2.z) };
    }
    // (폰 가로 넓은 무대 2026-12-09) the phone's short screen: PC_HERO_ZONE's far end put the wizard's health bar on the boss's
    // (667×375). There the wizard keeps its middle PH_HERO_UP pixels below where monsters may stand, and clear of the skills
    var PH_HERO_UP = 84, PH_HERO_DN = 24, PHZ = { x0: PC_HERO_ZONE.x0, x1: PC_HERO_ZONE.x1, z0: 0, z1: 0 };
    function phoneHeroZone() {
      VM.multiplyMatrices(homeCam.projectionMatrix, homeInv); var e = VM.elements, h = Math.max(240, cssH);
      var zAt = function (t) { return (t * (e[7] * MID_Y + e[15]) - (e[5] * MID_Y + e[13])) / (e[9] - t * e[11]); };
      var a = zAt(1 - 2 * (PH_TOP + PH_HERO_UP) / h), b = zAt(-(1 - 2 * (PH_BOT + PH_HERO_DN) / h));
      PHZ.z0 = isFinite(a) ? Math.max(PC_HERO_ZONE.z0, a) : PC_HERO_ZONE.z0; PHZ.z1 = isFinite(b) ? Math.min(PC_HERO_ZONE.z1, b) : PC_HERO_ZONE.z1;
      if (PHZ.z1 - PHZ.z0 < 0.8) { var m = (PHZ.z0 + PHZ.z1) / 2; PHZ.z0 = m - 0.4; PHZ.z1 = m + 0.4; }
      return PHZ;
    }
    function heroZone0() { return laneActive ? laneHeroZone() : pcArena ? (pcHost ? PC_HERO_ZONE : phoneHeroZone()) : HERO_ZONE; }
    // (배경 그림의 땅 2026-12-10) the wizard too stands on the picture's ground, a little nearer than the monsters' far limit
    var HZG = { x0: 0, x1: 0, z0: 0, z1: 0 };
    function heroZone() {
      var Z = heroZone0(); if (laneActive || GR.ndc >= 0.999) return Z;
      var zg = onGround(-1e9, Z.z1 + 1.1) + 0.5; if (!(zg > Z.z0)) return Z;
      HZG.x0 = Z.x0; HZG.x1 = Z.x1; HZG.z1 = Z.z1; HZG.z0 = Math.min(zg, Z.z1 - 0.8); return HZG;
    }
    // how much further apart things keep on the computer's wide field (1 on a phone)
    function spread() { return pcArena && pcHost ? PC_SPREAD : 1; }
    // (넓은 시야) PC and an upright phone: where a monster heading for spot starts — beyond the screen's real edge on the side of spot as seen
    // from the wizard (left, right, the far top or the near bottom), so every one runs in across the screen and none
    // appears out of nothing at its edge. Worked out from the usual view (homeCam): the ray through that point of the
    // screen's edge meets the ground (for the bottom edge: at head height, so the head is hidden too), then a step further.
    var EDp = new T.Vector3(), EDd = new T.Vector3();
    function edgeStart(spot, extra) {
      homeCam.updateMatrixWorld();
      EDp.set(spot.x, MID_Y, spot.z).project(homeCam); var sx = EDp.x, sy = EDp.y;
      EDp.set(HB.x, MID_Y, HB.z).project(homeCam);
      var dx = sx - EDp.x, dy = sy - EDp.y; if (Math.abs(dx) + Math.abs(dy) < 1e-3) { var a0 = rr(0, Math.PI * 2); dx = Math.cos(a0); dy = Math.sin(a0); }
      var k = 1 / Math.max(Math.abs(dx), Math.abs(dy)), ex = dx * k, ey = dy * k;
      // a little along the edge either way, so a crowd from one side does not come in single file
      if (Math.abs(ex) >= 0.999) ey = Math.max(-0.95, Math.min(0.95, ey + rr(-0.18, 0.18))); else ex = Math.max(-0.95, Math.min(0.95, ex + rr(-0.12, 0.12)));
      // (배경 그림의 땅 2026-12-10) not down from the top over the picture's walls and sky: from the side, at the ground's height
      if (GR.ndc < 0.999 && ey > GR.ndc - 0.04) { ex = dx > 0 || (dx === 0 && Math.random() < 0.5) ? 1 : -1; ey = Math.max(-0.7, Math.min(GR.ndc - 0.12, sy + rr(-0.1, 0.1))); }
      if (GR.ndc < 0.999 && Math.abs(ex) >= 0.999) ey = Math.min(ey, GR.ndc - 0.12);   // 옆에서 와도 땅 높이에서
      var hy = ey < -0.99 ? 1.6 : 0;
      EDp.set(ex, ey, 0.5).unproject(homeCam); EDd.copy(EDp).sub(homeCam.position);
      var t = EDd.y < -1e-4 ? (hy - homeCam.position.y) / EDd.y : 30;
      var gx = homeCam.position.x + EDd.x * t, gz = homeCam.position.z + EDd.z * t;
      // a step further out, away from the middle of the view
      var ox = gx - (lookAt.x + pan.x), oz = gz - (lookAt.z + pan.z), ol = Math.sqrt(ox * ox + oz * oz) || 1, push = (pcArena && !pcHost ? rr(0.55, 0.9) : rr(0.9, 1.6)) + (extra || 0);   // (폰 가로: just past the edge, the walk in is short)
      return { x: gx + ox / ol * push, z: gz + oz / ol * push };
    }
    // 월드 보스 가로 옆에서·멀리서 (최종 검토 I3): a spot on the lane, fu of the way from its left end to its right end and fv from
    // its far side to its near side (null when the fight is not on a lane: upright, or sideways 세로처럼)
    function laneSpot(fu, fv) { if (!laneActive) return null; var B = laneBox(), p = fromLane(B.uL + (B.uR - B.uL) * fu, B.vFar + (B.vNear - B.vFar) * fv); return { x: p.x, z: p.z }; }
    // PC 무대: a boss is two or three times a monster's height, so where a monster may stand at the far side its head went
    // off the top of the screen, under the top bar and the boss's own health bar (2026-12-06). There a boss keeps near
    // enough that the top of its head (the picture leans back by TILT) stays below PC_BOSS_TOP of the screen.
    var PC_BOSS_TOP = 0.5;
    function bossFar(m) {
      var h = (m.group && m.group.userData.h) || 2, hy = h * COS_T;
      VM.multiplyMatrices(homeCam.projectionMatrix, homeInv); var e = VM.elements, t = pcHost ? PC_BOSS_TOP : Math.max(0.25, 1 - 2 * (PH_TOP + 12) / Math.max(240, cssH));   // (폰 가로: the boss's health bar ends about 118 px down)
      return (t * (e[7] * hy + e[15]) - (e[5] * hy + e[13])) / (e[9] - t * e[11]) + h * SIN_T;
    }
    function clampField(p, who, m) {
      if (laneActive) return clampLane(p, who);
      var z0 = FIELD.z0, z1 = FIELD.z1, v = viewBox(0);
      if (isFinite(v.zFar) && isFinite(v.zNear) && v.zFar < v.zNear) { z0 = Math.max(z0, v.zFar); z1 = Math.min(z1, v.zNear); }
      if (pcArena && m && m.boss) { var bf = bossFar(m); if (isFinite(bf)) z0 = Math.min(z1 - 0.3, Math.max(z0, bf)); }
      if (m && m.boss && GR.ndc < 0.999) z0 = Math.min(z1 - 0.3, z0 + 0.7);   // (2026-12-10) 큰 보스는 그림 땅의 맨 끝(벽·계단 바로 앞)이 아니라 조금 앞에 — 끝에 서면 떠 보였음
      p.z = Math.max(z0, Math.min(z1, p.z));
      var hx = halfX(p.z), x0 = -hx, x1 = hx; v = viewBox(p.z);
      if (isFinite(v.x0) && isFinite(v.x1) && v.x0 < v.x1) { x0 = Math.max(x0, v.x0); x1 = Math.min(x1, v.x1); }
      p.x = Math.max(x0, Math.min(x1, p.x)); return p;
    }
    function inView(m) { var p = clampField({ x: m.x, z: m.z }, null, m); return Math.abs(p.x - m.x) + Math.abs(p.z - m.z) < 0.05; }
    // bossG: the boss's picture (its height decides how near it must stand on a computer)
    function ringSpot(r0, r1, boss, bossG) {
      // sideways: only on the wizard's right (the half circle facing the monsters' side)
      if (laneActive) { var la = rr(-1.2, 1.2), lr = rr(r0, r1), q = fromLane(laneU(HB.x, HB.z) + Math.cos(la) * lr, laneV(HB.x, HB.z) + Math.sin(la) * lr); return clampLane(q); }
      var a = rr(0, Math.PI * 2), r = rr(r0, r1);
      // PC 무대: the boss stands beside the wizard (left or right, a little behind) — the wide screen has the room, and its
      // head stays clear of the top bar. Elsewhere: behind it, up the screen.
      if (boss && pcArena) { a = rr(-0.45, 0.12); r += 0.5; if (Math.random() < 0.5) a = Math.PI - a; }
      else if (boss) a = rr(-Math.PI * 0.85, -Math.PI * 0.15);
      return clampField({ x: HB.x + Math.cos(a) * r, z: HB.z + Math.sin(a) * r * 1.15 }, null, boss && bossG ? { boss: true, group: bossG } : null);
    }
    var FLYERS = {}, GAITS = {};
    Object.keys(CW.BESTIARY || {}).forEach(function (id) { var b = CW.BESTIARY[id]; if (b.flyer) FLYERS[id] = 1; if (b.gait && b.gait !== 'walk') GAITS[id] = b.gait; });
    // how each kind of monster gets about: slimes and bunnies hop, penguins and mushrooms waddle, golems and knights stomp,
    // spiders dart and stop, ghosts and dragons glide. Pictures with arms and legs simply walk.
    function freeSpot(boss, bossG) {
      var best = null, bestS = -1e9;
      for (var k = 0; k < 16; k++) {
        var p;
        if (boss) p = ringSpot(1.9, 2.6, true, bossG);
        else if (laneActive) {
          // sideways: anywhere between a step right of the wizard and the right of the view, near or far
          var LBx = laneBox(), lu0 = Math.min(laneU(HB.x, HB.z) + 1.8, LBx.uR - 0.8);
          p = clampLane(fromLane(rr(lu0, LBx.uR - 0.2), rr(LBx.vFar + 0.2, LBx.vNear - 0.2)));
        }
        else { var z = rr(FIELD.z0 + 0.6, 2.7), hx = halfX(z) - 0.4; p = clampField({ x: rr(-hx, hx), z: z }); }
        var dh = Math.hypot(p.x - HB.x, p.z - HB.z), dmin = 9;
        if (!boss && dh < 1.3) continue;
        mobs.forEach(function (m) { var dd = Math.hypot(m.tx - p.x, m.tz - p.z); if (dd < dmin) dmin = dd; });
        // keep apart from each other, and do not hide too far from the wizard
        // (PC: spread() further on both — the crowd takes up the wide screen, not a knot round the wizard)
        var sp0 = spread(), sc0 = Math.min(dmin, 1.5 * sp0) * 2 - Math.max(0, dh - 3.4 * sp0) * 0.8 + Math.random() * 0.3;
        if (sc0 > bestS) { bestS = sc0; best = p; }
      }
      return best || ringSpot(1.6, 3.0, boss, bossG);
    }
    // def.entry: 'run' (rush in from the right), 'leap' (jump in), 'drop' (fall from the sky)
    function spawnMob(def) {
      var g = billboard(def.art, def.height || 1.25, def.tint, def.art.id === 'b49' ? 2 : 0), boss = !!def.boss, spot = def.pin ? { x: def.pin.x, z: def.pin.z } : freeSpot(boss, g);
      if (def.elite && !def.pin) spot = freeSpot(true, g);   // 정예: 보스처럼 냥법사 둘레의 잘 보이는 자리로 (먼 구석·위쪽 줄 뒤에 서면 안 보였음)
      var entry = boss ? 'run' : def.entry === 'drop' ? 'run' : def.entry || 'run';   // (2026-12-10, 형: 하늘에서 날아서 와) 하늘에서 떨어지기 없음
      var mob = { group: g, hp: def.hp, maxHp: def.hp, boss: boss, regionBoss: !!def.regionBoss, alive: true, name: def.name, id: def.id,
        x: 0, z: 0, y: 0, vy: 0, tx: spot.x, tz: spot.z,
        state: 'enter', st: 0, speed: boss ? 1.5 : rr(2.6, 3.6), entry: entry, arrived: false, stun: 0, atk: 0, struck: false,
        flash: 0, frozen: 0, shocked: 0, freezeV: 0, phase: g.userData.seed, kx: spring(80, 9), face: 1, walk: 0, hurt: 0,
        flyer: !!def.flyer || !!FLYERS[def.art.id], cheer: 0, vx: 0, vz: 0, sp: 0, pin: def.pin ? { x: def.pin.x, z: def.pin.z } : null, stand: def.stand || 0,
        gait: def.gait || GAITS[def.art.id] || 'walk', hopCd: 0, pvx: 0, pvz: 0, tilt: spring(120, 9), dartT: 0, dartOn: true, orbDir: 1, orbR: 2.4 };
      var species = (CW.BESTIARY || {})[def.art.id];
      g.userData.bodyType = species && species.body;
      g.userData.monsterArt = def.art.id;
      g.userData.feathered = g.userData.rig && g.userData.rig.marked ? false : !!(g.userData.rig && (g.userData.rig.wingL || g.userData.rig.wingR)) &&
        g.userData.bodyType !== 'fish' && g.userData.bodyType !== 'seahorse';
      g.userData.winged = g.userData.feathered && (mob.flyer || mob.gait === 'float');
      if (g.userData.motion === 'b44') g.userData.winged = true;
      if (g.userData.winged || g.userData.feathered) {
        var wingMaterial = g.userData.body.material;
        wingMaterial.defines = Object.assign({},wingMaterial.defines,{MONSTER_WING_FLEX:1});
        wingMaterial.uniforms.uWingFlex = { value:0 };
      }
      if (!g.userData.motion && !g.userData.puppet) g.userData.motion = mob.flyer ? 'float' : mob.gait;
      // 그림이 보는 쪽 (2026-12-09, 형: 걷는 방향들이 자연스럽게, 보스도 나올 때 그 방향에 맞게, 몬스터들도). 예전엔 모든 그림이 왼쪽을
      // 보고 그려졌다고 여겨서 오른쪽을 보는 그림 17장(아기 그리핀·돌풍 늑대·해마 여왕 …)은 뒷걸음질로 걷고 냥법사 반대쪽을 봤음.
      // look: 관절 표시의 방향 -1 왼쪽 옆모습 · 1 오른쪽 옆모습 · 0 정면 · null 모름. flip: 오른쪽을 보는 그림은 좌우를 반대로 뒤집음
      // (m.face·d.face는 그대로 「화면에서 왼쪽을 봄 = 1」, 그림을 실제로 뒤집는 부호만 d.face * d.flip)
      var look = g.userData.rig && g.userData.rig.marked ? g.userData.rig.fwd : null, sideView = look === -1 || look === 1;
      g.userData.flip = look === 1 ? -1 : 1;
      setupFace(g, def.art);   // 얼굴 돌리기·표정 (2026-12-09 보스, 같은 날 형 「일반 몬스터에도」 → 관절 표시가 있는 모든 몬스터)
      // 옆모습 그림은 옆 끝에서 들어옴(위·아래에서 오면 옆을 본 채 미끄러짐) — 가까운 쪽 끝에서, 가려는 자리와 같은 깊이로
      // (화면의 그 옆 끝에서, 가려는 자리와 같은 화면 높이 = 같은 깊이 → 옆으로 곧게 걸어 들어옴. side: 1 오른쪽 끝 · -1 왼쪽 끝)
      function sideEdge(side, extra) {
        homeCam.updateMatrixWorld();
        EDp.set(spot.x, MID_Y, spot.z).project(homeCam); var sy = Math.max(-0.95, Math.min(0.95, EDp.y));
        EDp.set(side, sy, 0.5).unproject(homeCam); EDd.copy(EDp).sub(homeCam.position);
        var t = EDd.y < -1e-4 ? -homeCam.position.y / EDd.y : 30;
        return { x: homeCam.position.x + EDd.x * t + side * ((pcArena && !pcHost ? rr(0.55, 0.9) : rr(0.9, 1.6)) + (extra || 0)), z: spot.z + rr(-0.35, 0.35) };
      }
      // come in from the nearest screen edge: left, right, the far side or the near side
      var ang = Math.atan2((spot.z - HB.z) / 1.15, spot.x - HB.x), cx = Math.cos(ang), cz = Math.sin(ang), rushSp = 0;
      // sideways every one (the boss too) comes in from the right edge, at about the depth it is heading for
      if (laneActive) { var LBe = laneBox(), qe = fromLane(Math.max(LBe.uRf, LBe.uRn) + rr(1.2, 2), laneV(spot.x, spot.z) + rr(-0.6, 0.6)); mob.x = qe.x; mob.z = qe.z; }
      // (PC 무대: the boss beside the wizard comes in from that side's edge)
      // (넓은 시야 2026-12-08: from beyond the screen's real side edge — halfX + 2 showed half of a big boss at the edge)
      else if (boss && pcArena) { var eb = edgeStart({ x: HB.x + (spot.x >= HB.x ? 30 : -30), z: HB.z }, 1.2); mob.x = eb.x; mob.z = spot.z - 0.6; mob.speed = Math.max(1.5, Math.abs(spot.x - mob.x) / 3.6); }
      // (옆모습 보스: 먼 쪽 옆 끝에서 화면을 가로질러 걸어 들어옴 — 위에서 내려오면 옆을 본 채 미끄러져 내려왔음)
      // (2026-12-09, 형: 폰 세로에서도 고개 돌리는 게 보이게) 고개를 돌릴 수 있는 정면 그림 보스(얼굴 장치)도 옆모습처럼 먼 쪽 옆 끝에서
      // 가로질러 들어옴 — 예전엔 위쪽 멀리서 화면 앞으로 내려와 늘 정면만 보였음
      else if (boss && !centeredHunt && (sideView || (look === 0 && g.userData.faceRig))) { var ebS = sideEdge(spot.x >= HB.x ? -1 : 1, 1.0); mob.x = ebS.x; mob.z = spot.z; mob.speed = Math.max(1.5, Math.abs(spot.x - mob.x) / 3.3); }
      else if (boss && !centeredHunt) { var ebG = sideEdge(spot.x >= HB.x ? -1 : 1, 1.0); mob.x = ebG.x; mob.z = spot.z; mob.speed = Math.max(1.5, Math.abs(spot.x - mob.x) / 3.3); }   // (2026-12-10 배경 그림의 땅) 위쪽 너머(벽·하늘)에서 내려오지 않고 옆 끝에서 땅을 따라
      else if (boss && !centeredHunt) { var et = edgeStart({ x: HB.x + (spot.x * 0.4 - HB.x) * 0.1, z: HB.z - 30 }, 0.6); mob.x = spot.x * 0.4; mob.z = Math.min(FIELD.z0 - 2.5, et.z); mob.speed = Math.max(1.5, Math.hypot(spot.x - mob.x, spot.z - mob.z) / 3.3); }
      else if (boss && sideView) { mob.x = (spot.x >= HB.x ? -1 : 1) * (halfX(spot.z) + 2.2); mob.z = spot.z; }
      else if (boss) { mob.x = spot.x * 0.4; mob.z = FIELD.z0 - 2.5; }
      // (넓은 시야 2026-12-08) PC and an upright phone: from beyond the screen's real edge (on a phone the ones from the far
      // side used to appear out of nothing just under the top bar), quick enough to be in within about 1.8 s however far
      // that is (a crowd rushing in from everywhere; it slows as it nears its spot, see 'enter' in mobBrain)
      else if (pcArena || !centeredHunt) {
        var nearSide = spot.x >= HB.x ? 1 : -1, es = sideView ? sideEdge(nearSide, 0) : edgeStart(spot, 0);
        // (정면 그림이 아래쪽 끝에서 오면 얼굴을 보인 채 뒷걸음으로 올라감 → 옆 끝에서)
        if (look === 0 && es.z - spot.z > Math.abs(es.x - spot.x)) es = sideEdge(nearSide, 0);
        mob.x = es.x; mob.z = es.z; rushSp = Math.hypot(spot.x - es.x, spot.z - es.z) / 1.9;
        mob.speed = Math.max(rr(3.6, 4.8), Math.hypot(spot.x - es.x, spot.z - es.z) / (pcArena && !pcHost ? rr(1.2, 1.45) : rr(1.6, 1.9)));
      }
      else if (Math.abs(cx) > Math.abs(cz) * 0.8 || sideView || (look === 0 && cz >= 0)) { mob.x = (spot.x >= HB.x ? 1 : -1) * (halfX(spot.z) + rr(1.2, 2)); mob.z = spot.z + rr(-0.6, 0.6); }
      else if (cz < 0) { mob.x = spot.x + rr(-1, 1); mob.z = FIELD.z0 - rr(1.5, 2.5); }
      else { mob.x = spot.x + rr(-1, 1); mob.z = FIELD.z1 + rr(1.6, 2.4); }
      if (entry === 'leap') { mob.vy = rr(3.4, 4.2); mob.speed = Math.max(rr(3.2, 4.2), rushSp); }   // 낮게 깡충 (예전 5.5~7.5: 키의 1.5배 넘게 날아올랐음)
      // 처음부터 가는 쪽을 보고 들어옴 (예전엔 늘 왼쪽을 보고 나타나 들어오다 돌아섰음)
      var isx = scrX(spot.x - mob.x, spot.z - mob.z); if (Math.abs(isx) > 0.3) mob.face = g.userData.face = isx < 0 ? 1 : -1;
      if (entry === 'drop') { mob.x = spot.x; mob.z = spot.z; mob.y = rr(4.5, 6.5); mob.speed = 0; }
      if (def.id === 'exmob-gecko') mob.gait = 'crawl';
      if (def.id === 'exmob-tablet') {
        mob.gait = 'stomp'; mob.entry = 'unseal'; mob.state = 'unseal';
        mob.x = spot.x; mob.z = spot.z; mob.y = mob.vy = 0;
        mob.st = 0.85; g.userData.u.uBuried.value = 1.1;
        if (hooks.burrowDust) hooks.burrowDust(mob, false);
      }
      if (def.id === 'exmob-mole') {
        mob.x = spot.x; mob.z = spot.z;
        mob.entry = 'burrow'; mob.state = 'burrow'; mob.st = 0.55;
        g.visible = false;
        if (hooks.burrowDust) hooks.burrowDust(mob, false);
      }
      g.position.set(mob.x, mob.y, mob.z);
      if (def.regionBoss || boss || def.elite) {
        var glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW, color: def.regionBoss ? 0xff4f7a : def.elite ? 0xff9a3a : 0xffd84a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: def.regionBoss ? 0.75 : 0.45 }));
        glow.scale.setScalar(g.userData.h * 1.6); glow.position.set(0, g.userData.h * 0.5, -0.1); glow.renderOrder = 2; g.add(glow); g.userData.glow = glow;
      }
      // 정예 몬스터 (2026-12-09, 형: 때려잡는 재미 3번 — 스킬 4개를 다 맞아야 죽는 큰 상대): a big one of the crowd with a warm glow
      // and a small bar of its health under its feet (mobBar), so it reads as "this one takes a few" among monsters that fall at once
      if (def.elite) {
        mob.elite = true;
        // 2026-12-09 형: 정예 체력바 작게·빨갛게·깔끔하게 밑으로 → 머리 위 큰 주황 막대 대신 발밑에 얇은 빨간 막대
        var bw = Math.max(0.5, g.userData.w * 0.48), bh = 0.055, by = -0.12;
        var back = new T.Mesh(new T.PlaneGeometry(bw + 0.03, bh + 0.03), new T.MeshBasicMaterial({ color: 0x2a0508, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, toneMapped: false }));
        var fill = new T.Mesh(new T.PlaneGeometry(bw, bh), new T.MeshBasicMaterial({ color: 0xe8192c, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
        back.position.set(0, by * COS_T, -by * SIN_T); back.rotation.x = -TILT; back.renderOrder = 9; fill.renderOrder = 10; fill.position.z = 0.002; back.add(fill); g.add(back);
        g.userData.bar = { back: back, fill: fill, w: bw };
      }
      mobGroup.add(g); mobs.push(mob);
      return mob;
    }
    // power: 0.5 small poke … 2 huge blast. Pushes away from the hero, bends the top back, snaps the head.
    // from (2026-12-08): where the blow came from ({x, z}, a wide spell's blast centre); the hero when not given
    function hitMob(mob, crit, power, from) {
      var p = (power || 1) * (crit ? 1.5 : 1), d = mob.group.userData, heavy = mob.boss ? 0.45 : 1;
      var SRC = from && Math.hypot(mob.x - from.x, mob.z - from.z) > 0.45 ? from : HB;
      mob.hitFrom = SRC === HB ? null : { x: SRC.x, z: SRC.z };
      // 타격감 (2026-12-08, 형: 스킬 타격 부분이 전체적으로 이상해, 타격감 더): the white flash used to fade in 1/14 s — about one
      // frame on a phone, so a hit hardly showed. Now it stays full white a moment and fades over ~0.12 s, and the body
      // jolts in place (a quick shiver, mob.jolt) as the blow lands
      mob.flashHold = Math.max(mob.flashHold || 0, mob.boss ? 0.05 : 0.09);
      mob.jolt = Math.max(mob.jolt || 0, mob.boss ? 0.12 : 0.16);
      // A boss staggers now and then, not under every spell (the user 2026-11-17): a big hit (crit) at most every 1.8 s
      // makes it reel back, stop for a moment and straighten up again. Before, every hit of a barrage stunned it again and
      // bent it the same way, so it stood still bent over, slid to the edge on the knockback, and walked about still bent.
      // The hits in between only flash and shiver it.
      var stag = false;
      if (mob.boss) { if (p > 1.4 && !(mob.stunCd > 0)) { stag = true; mob.stun = Math.max(mob.stun, 0.35); mob.stunCd = 1.8; } heavy = stag ? 0.6 : 0.05; }
      else if (mob.elite) heavy = 0.4;   // 정예: 네 스킬을 연달아 맞는 동안 화면 끝까지 밀려나지 않게
      mob.flash = Math.max(mob.flash, Math.min(mob.boss ? 0.7 : 0.95, 0.6 + 0.15 * p));
      // 맞은 쪽 반대로 휘청 (2026-12-06): 예전엔 어느 쪽에서 맞아도 늘 화면 오른쪽으로 휘었음
      var hside = scrX(mob.x - SRC.x, mob.z - SRC.z) >= 0 ? 1 : -1;
      d.bend.v += 2.6 * p * heavy * hside; d.sq.v -= 2.2 * p * heavy;
      mob.kx.v += 2.2 * p * heavy * hside;
      if (mob.pull === undefined && mob.arrived && !mob.pin) {   // a pinned boss (월드 보스) is not shoved off its spot
        var hx = mob.x - SRC.x, hz = mob.z - SRC.z, hl = Math.sqrt(hx * hx + hz * hz) || 1, push = 1.7 * p * heavy;
        mob.pvx += hx / hl * push; mob.pvz += hz / hl * push * 0.8;
        // a boss is only nudged: the shoves of many spells in a row would otherwise add up and carry it off to the edge
        var pl = Math.sqrt(mob.pvx * mob.pvx + mob.pvz * mob.pvz), pmax = mob.boss ? 0.9 : 3.6; if (pl > pmax) { mob.pvx *= pmax / pl; mob.pvz *= pmax / pl; }
        mob.tilt.v -= (scrX(hx, hz) > 0 ? 1 : -1) * 2.6 * p * heavy;
      }
      if (!mob.boss || stag) mob.hurt = Math.min(1, mob.hurt + 0.6 * p);
      if (!mob.boss) mob.stun = Math.max(mob.stun, 0.22 + 0.08 * p);
      if (!mob.boss && p >= 1.6 && mob.y <= 0.01) mob.vy = Math.max(mob.vy, 2 + p);
      if (crit) shake(0.18 * p);
    }
    // 쓰러지기 (2026-11-25, 형: 몬스터 죽을 때 그림처럼 사라지는 거 자연스럽게 → 더 자연스럽게). It used to fly off spinning like
    // a flat card and burn away at the edges; lying flat on its side still looked like a cardboard cut-out. Now it is a faint:
    // the hit jolts it (a white flash, a jump of the body, a little shove back from the hero), it shudders, its strength goes —
    // knees give, the body sags and slumps a little to the side away from the hit, head and arms hang — and while the sparkles
    // of js/fx.js rise from it the body goes soft and see-through, sinking into the ground. A boss trembles on its knees first,
    // then slumps with a thud. A flyer drops from where it was.
    function killMob(mob, edge, big) {
      if (!mob.alive) return;
      mob.alive = false; mobs.splice(mobs.indexOf(mob), 1); mob.deadT = 0; mob.deadLife = big ? 1.6 : 0.9;
      var d = mob.group.userData; d.u.uEdge.value.setHex(edge || 0xffd84a); d.sq.v += big ? 1.5 : 2.6;
      if (d.glow) d.glow.visible = false;
      if (d.bar) d.bar.back.visible = false;
      // knocked back away from where the blow came from (the blast's centre for a wide spell, else the wizard)
      var SRC = mob.hitFrom || HB, dx = mob.x - SRC.x, dz = mob.z - SRC.z, dl = Math.sqrt(dx * dx + dz * dz) || 1, push = big ? 0.2 : rr(1.2, 1.6);
      mob.fvx = dx / dl * push; mob.fvz = dz / dl * push;
      mob.y = Math.max(0, mob.group.position.y); mob.fvy = big ? 0 : mob.y > 0.1 ? 0.3 : rr(1.3, 1.8);
      var away = scrX(dx, dz) >= 0 ? 1 : -1;
      mob.away = away; mob.lean = -away * (big ? rr(0.3, 0.38) : rr(0.36, 0.5));
      mob.slumpAt = big ? 0.4 : 0.16; mob.slumpDur = big ? 0.45 : 0.28; mob.fadeAt = big ? 0.85 : 0.3;
      mob.rot0 = mob.group.rotation.z; mob.bounced = false; mob.big = !!big; mob.thud = false;
      dying.push(mob);
      if (hooks.die) hooks.die(mob, mobPos(mob), big);
    }
    // a monster quietly taken off the field (no death, no reward): the field is over its size after the quality dropped
    function dismissMob(mob) {
      if (!mob.alive) return;
      mob.alive = false; mobs.splice(mobs.indexOf(mob), 1); if (HB.focus === mob) HB.focus = null;
      mobGroup.remove(mob.group); disposeGroup(mob.group);
    }
    // the little ones milling round the fight (js/minions.js): cheap stiff pictures that burst in crowds where spells land
    var minions = CW.createMinions ? CW.createMinions({ T: T, group: mobGroup, tilt: TILT, yaw: function () { return orb.yaw; }, scrX: scrX, clampField: function (p) { return clampField(p, 'free'); }, halfX: halfX, field: FIELD,
      // (넓은 시야 2026-12-08) PC: the little ones too come in from beyond the screen's real left/right edge
      outX: function (z) { if (!pcArena) return halfX(z); var v = viewBox(z, true), e = Math.max(Math.abs(v.x0), Math.abs(v.x1)); return isFinite(e) ? Math.max(halfX(z), e + 0.3) : halfX(z); },
      hero: function () { return HB; }, mobs: function () { return mobs; } }) : null;
    function disposeGroup(g) { var d=g.userData; if(d.printPlane){var spare=d.shadow.geometry===d.printPlane?d.shadowDisk:d.printPlane;spare.dispose();} g.traverse(function (x) { if (x.geometry && !x.geometry.userData.cached) x.geometry.dispose(); if (x.material && x.material.dispose) x.material.dispose(); }); }
    function clearMobs() { if (minions) minions.clear(); HB.focus = null; mobs.slice().forEach(function (m) { m.alive = false; mobGroup.remove(m.group); disposeGroup(m.group); }); mobs.length = 0; dying.forEach(function (m) { mobGroup.remove(m.group); disposeGroup(m.group); }); dying.length = 0; }
    // 정예 몬스터의 체력 막대 (k: 남은 몫 0..1): it empties from the right
    function mobBar(mob, k) { var b = mob.group.userData.bar; if (!b) return; k = Math.max(0, Math.min(1, k)); b.fill.scale.x = Math.max(0.001, k); b.fill.position.x = -(1 - k) * b.w / 2; }
    function mobPos(mob) { var g = mob.group, o = bbPt(0, g.userData.h * 0.5, 0.15); return new T.Vector3(g.position.x + o.x, o.y + g.position.y, g.position.z + o.z); }
    function mobTop(mob) { var g = mob.group, o = bbPt(0, g.userData.h * 0.92, 0.15); return new T.Vector3(g.position.x + o.x, o.y + g.position.y, g.position.z + o.z); }

    // ---------- tier aura ----------
    var AURA = [null, 0xff6a2b, 0x9fd8ff, 0xbfefff, 0xffe14a, 0xe6e6ff, 0xffd84a, 0xb04bff, 0xffffff, 0xff8a3a, 0x3fb8e8, 0xc8d6ff];   // (11th: water, 12th: wind — silver since 2026-12-02, 형 chose 은빛+남색)
    var aura = { ring: null, orbs: [], wings: [] };
    function setTierAura(tier) {
      while (auraGroup.children.length) auraGroup.remove(auraGroup.children[0]);
      aura = { ring: null, orbs: [], wings: [] };
      var col = tier < 2 ? 0xffe9a0 : AURA[tier - 1];
      var ring = new T.Mesh(new T.RingGeometry(0.62, 0.7, 48), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.renderOrder = 2; auraGroup.add(ring); aura.ring = ring;
      if (tier < 2) { ring.material.opacity = 0.7; return; }
      if (tier >= 3) { var r2 = ring.clone(); r2.material = ring.material.clone(); r2.scale.setScalar(0.72); auraGroup.add(r2); aura.ring2 = r2; }
      if (tier >= 5) for (var i = 0; i < (tier >= 7 ? 5 : 3); i++) { var o = new T.Sprite(new T.SpriteMaterial({ map: GLOW, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); o.scale.setScalar(0.32); o.renderOrder = 4; auraGroup.add(o); aura.orbs.push(o); }
      // (the 9th tier's halo over the head is gone, 2026-11-15: it sat on the head with a light as big as the head and
      // washed the hat or helmet out white — the user asked to drop it)
    }

    // ---------- worn costume: an aura hugging the wizard's outline and a soft light behind ----------
    // on: the billboard that gets it (the wizard, or one of its side views); the wizard's own is cos.aura
    function attachAura(on) {
      var f = cos.fx; if (!hero || !f) return;
      if (f.sheen) return attachSheen(on);
      var tg = on || hero, hu = tg.userData.u, body = tg.userData.body, dark = /shadow|void|doom/.test(f.parts || '');
      var mat = new T.ShaderMaterial({
        uniforms: { map: hu.map, uBend: hu.uBend, uBendLin: hu.uBendLin, uScale: hu.uScale, uH: hu.uH, uBP: hu.uBP, uBA: hu.uBA, uBT: hu.uBT,
          uCol: { value: new T.Color(f.col) }, uCol2: { value: new T.Color(f.col2 || f.col) }, uTime: { value: 0 }, uAmt: { value: f.aura }, uAdd: { value: dark ? 0 : 1 } },
        vertexShader: BB_VS, fragmentShader: AURA_FS, transparent: true, depthWrite: false, blending: dark ? T.NormalBlending : T.AdditiveBlending, side: T.DoubleSide });
      var am = new T.Mesh(body.geometry, mat); am.scale.set(1.2, 1.12, 1); am.position.z = -0.03; am.renderOrder = 2;
      body.add(am); if (!on) cos.aura = am;
      return am;
    }
    function attachSheen(on) {
      var f = cos.fx, s = f.sheen, tg = on || hero, hu = tg.userData.u, body = tg.userData.body;
      var mat = new T.ShaderMaterial({
        uniforms: { map: hu.map, uBend: hu.uBend, uBendLin: hu.uBendLin, uScale: hu.uScale, uH: hu.uH, uBP: hu.uBP, uBA: hu.uBA, uBT: hu.uBT,
          uCol: { value: new T.Color(f.col) }, uCol2: { value: new T.Color(f.col2 || f.col) }, uTime: { value: 0 },
          uRim: { value: s.rim === undefined ? 0.35 : s.rim }, uSweep: { value: s.sweep === undefined ? 0.55 : s.sweep },
          uGlint: { value: s.glint === undefined ? 0.9 : s.glint }, uPeriod: { value: s.period || 3.6 }, uRainbow: { value: s.rainbow || 0 } },
        vertexShader: BB_VS, fragmentShader: SHEEN_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
      var am = new T.Mesh(body.geometry, mat); am.position.z = 0.004; am.renderOrder = (body.renderOrder || 0) + 1;
      body.add(am); if (!on) cos.aura = am; cos.sheen = true;
      return am;
    }
    // the costume's aura or sheen on each side view as well (they show instead of the front-facing picture)
    function viewAuras() {
      if (!views) return;
      views.list.forEach(function (g) {
        var d = g.userData; if (d.aura && d.aura.parent) d.aura.parent.remove(d.aura);
        d.aura = cos.fx ? attachAura(g) : null;
      });
    }
    function setCostumeFx(f) {
      while (cosGroup.children.length) cosGroup.remove(cosGroup.children[0]);
      if (cos.aura && cos.aura.parent) cos.aura.parent.remove(cos.aura);
      cos = { fx: f, aura: null, glow: null };
      if (!f) { viewAuras(); return; }
      attachAura(); viewAuras();
      var gl = new T.Sprite(new T.SpriteMaterial({ map: GLOW, color: f.col, transparent: true, opacity: f.glow, depthWrite: false, blending: T.AdditiveBlending }));
      gl.scale.set(1.9 * CUTE, 2.3 * CUTE, 1); gl.position.set(0, 0.85 * CUTE, -0.4 * CUTE); gl.renderOrder = 1; cosGroup.add(gl); cos.glow = gl;
      if (f.sheen) gl.scale.set(1.3 * CUTE, 1.7 * CUTE, 1);
    }
    function costumeTick(dt) {
      if (!cos.fx) return;
      var aus = [cos.aura]; if (views) views.list.forEach(function (g) { aus.push(g.userData.aura); });
      aus.forEach(function (a) {
        if (!a) return; var u = a.material.uniforms; u.uTime.value = time;
        if (!cos.sheen) u.uAmt.value = cos.fx.aura * (0.82 + Math.sin(time * 2.2) * 0.18);
      });
      if (cos.glow) { cos.glow.material.opacity = cos.fx.glow * (0.8 + Math.sin(time * 2.2) * 0.2); if (hero) cos.glow.position.set(hero.position.x - 0.4 * CUTE * sY, 0.85 * CUTE + hero.position.y, hero.position.z - 0.4 * CUTE * cY); }
    }

    // ---------- damage numbers (DOM overlay) ----------
    var pool = [];
    // a number that is not showing is taken out of the page (display none): with only opacity 0 each of the 40 (64 since the little ones show numbers too, 2026-11-16) kept its
    // own drawing layer (will-change) all the time, which phones pay for on every frame
    for (var p = 0; p < 64; p++) { var d = document.createElement('div'); d.className = 'dmg'; d.style.display = 'none'; overlay.appendChild(d); pool.push({ el: d, t: 0, x: 0, y: 0, live: false, crit: false, dir: 1 }); }
    // the player's choice in 설정: size and see-through of the numbers (fractions of the drawn size and of full colour)
    var dmgSize = 0.6, dmgAlpha = 0.85;
    function setDamageStyle(size, alpha) { dmgSize = Math.max(0.3, Math.min(1.5, size)); dmgAlpha = Math.max(0.05, Math.min(1, alpha)); }
    var tmpV = new T.Vector3();
    function screenPos(pos) {
      tmpV.copy(pos).project(camera);
      return { x: (tmpV.x * 0.5 + 0.5) * cssW, y: (-tmpV.y * 0.5 + 0.5) * cssH };
    }
    var damageHidden = false;
    function setDamageHidden(hidden) {
      damageHidden = hidden;
      if (hidden) pool.forEach(function (slot) {
        if (slot.live) { slot.live = false; slot.el.style.display = 'none'; }
      });
    }
    function damageText(pos, text, crit, color) {
      if (damageHidden) return;
      var slot = null; for (var i = 0; i < pool.length; i++) if (!pool[i].live) { slot = pool[i]; break; }
      if (!slot) { slot = pool[0]; for (var j = 1; j < pool.length; j++) if (pool[j].t > slot.t) slot = pool[j]; }
      var sp = screenPos(pos);
      slot.x = sp.x + (Math.random() - 0.5) * 34; slot.y = sp.y - 14 - Math.random() * 12;
      var tier = crit === true ? 1 : (+crit || 0), TT = CW.DATA && CW.DATA.critTiers;
      slot.t = 0; slot.live = true; slot.crit = tier > 0; slot.tier = tier; slot.dir = Math.random() < 0.5 ? -1 : 1;
      var html = (tier >= 2 && TT ? '<small>' + TT[tier - 1].name + '</small>' : '') + text;
      if (slot.html !== html) { slot.html = html; slot.el.innerHTML = html; }
      var cls = 'dmg' + (tier ? ' crit c' + tier : '');
      if (slot.el.className !== cls) slot.el.className = cls;
      slot.el.style.color = tier ? '' : (color || '');
      slot.el.style.display = '';
    }

    // ---------- screen effects ----------
    function layer(bg) { var el = document.createElement('div'); el.style.cssText = 'position:absolute;inset:0;opacity:0;pointer-events:none;background:' + bg; overlay.appendChild(el); return el; }
    // darkening drawn inside the scene: after the world and the characters, before the spell effects (the painted ones, order 9 and up, and the 3D ones, 6 and up)
    var dimMat = new T.ShaderMaterial({ uniforms: { uDim: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform float uDim; varying vec2 vUv; void main(){ vec2 p = (vUv - vec2(0.55, 0.45)) * vec2(1.0, 1.25); float v = smoothstep(0.15, 0.75, length(p)); vec3 c = mix(vec3(0.07, 0.03, 0.15), vec3(0.02, 0.0, 0.06), v); gl_FragColor = vec4(c, uDim * (0.72 + 0.28 * v)); }' });
    var dimMesh = new T.Mesh(new T.PlaneGeometry(2, 2), dimMat); dimMesh.frustumCulled = false; dimMesh.renderOrder = 5.95;   // under the 3D spell parts (fx3d, order 6 and up): drawn after them it turned their light grey (2026-11-15). Smoke and chips (4, 5) stay under it with the world dimMesh.visible = false; scene.add(dimMesh);
    var flashEl = layer('#fff'); flashEl.className = 'screen-flash';
    var flashA = 0, dimA = 0, dimTarget = 0, dimT = 0;
    function flash(color, amount) { flashEl.style.background = color; flashA = Math.max(flashA, Math.min(0.42, amount)); }
    function dim(amount, dur) { dimTarget = Math.max(dimTarget, Math.min(0.32, amount)); dimT = Math.max(dimT, dur || 0.5); }
    var trauma = 0, punchV = 0, punch = 0, kick = new T.Vector3(), pan = { x: 0, z: 0, vx: 0, vz: 0 };
    // 화면 떨림 끄기 (2026-11-23, the user: 어지러운 사람도 있으니 설정에서 끄고 켜게): off, the camera neither shakes nor
    // jolts in and out; the hero's own beat, hit stops and slow motion stay
    var shakeOn = true;
    function setShake(on) { shakeOn = !!on; if (!shakeOn) { trauma = 0; punch = 0; punchV = 0; kick.set(0, 0, 0); } }
    function shake(a) { if (shakeOn) trauma = Math.min(1, trauma + a * 1.8); if (a >= 0.5) heroBeat(); }
    function camPunch(a, dir) { if (!shakeOn) return; punchV += a * 14; if (dir) kick.add(dir.clone().multiplyScalar(a * 0.3)); }

    // ---------- lights from spells (tint the billboards) ----------
    var lights = [];
    function light(pos, color, intensity, life) { if (lights.length > 12) lights.shift(); lights.push({ p: pos.clone(), c: new T.Color(color), i: intensity || 1, t: 0, life: life || 0.3 }); }
    function lightAt(pos, out) {
      out.setRGB(0, 0, 0);
      for (var i = 0; i < lights.length; i++) {
        var L = lights[i], k = L.t / L.life; if (k >= 1) continue;
        var dx = L.p.x - pos.x, dy = L.p.y - pos.y, dz = L.p.z - pos.z, f = L.i * (1 - k) * (1 - k) / (1 + 1.3 * (dx * dx + dy * dy + dz * dz));
        out.r += L.c.r * f; out.g += L.c.g * f; out.b += L.c.b * f;
      }
      out.r = Math.min(out.r, 0.32); out.g = Math.min(out.g, 0.32); out.b = Math.min(out.b, 0.32);
      return out;
    }

    // ---------- time control (hit-stop / slow motion) ----------
    // js/timescale.js: hits and big skills only dip the speed and let it come back smoothly; the game never freezes
    // (a freeze, or a slow part ending with a jump, reads as the game stopping on a phone)
    var timeScale = CW.createTimeScale();
    // a spell's slow motion and its single big moment are where it bursts: the wizard's staff comes down right then
    var hitStop = timeScale.hitStop, scaleDt = timeScale.scaleDt;
    function slowmo() { heroBeat(); return timeScale.slowmo.apply(null, arguments); }
    function climax() { heroBeat(); return timeScale.climax.apply(null, arguments); }


    var tmpC = new T.Color();
    // every standing picture turns to the camera (only round the upright: they still lean back by TILT)
    function turnToCam() {
      var y = orb.yaw, i;
      if (hero) hero.rotation.y = y;
      if (views) for (i = 0; i < views.list.length; i++) views.list[i].rotation.y = y;
      for (i = 0; i < mobs.length; i++) mobs[i].group.rotation.y = y;
      for (i = 0; i < dying.length; i++) dying[i].group.rotation.y = y;
      for (i = 0; i < ghosts.length; i++) ghosts[i].mesh.rotation.y = y;
      for (i = 0; i < mateList.length; i++) mateList[i].rotation.y = y;
      if (mateList.length || (mateShadow && mateShadow.count)) mateShadows();
      if (painted && painted.turn) painted.turn(y);
    }
    // soft (0~1): 눌림·기울기를 그만큼만 — 코스튬 입은 냥법사는 0.35 (형 12/06 「코스튬 입혀 놓으면 찌그러져 보여」: 마법 · 착지 ·
    // 방향 바꿀 때 키가 35%까지 줄고 옆으로 19% 넓어졌음 — 단순한 기본 옷은 젤리처럼 귀여웠지만 그림이 자세한 옷은 찌그러져 보였음)
    function driveBillboard(g, dt, rest, face, soft) {
      var d = g.userData, k = soft === undefined ? 1 : soft;
      d.bend.target = rest.bend || 0; d.sq.target = rest.sq || 0; d.lift.target = rest.lift || 0; d.slide.target = rest.slide || 0;
      stepSpring(d.bend, dt); stepSpring(d.sq, dt); stepSpring(d.lift, dt); stepSpring(d.slide, dt);
      var sq = Math.max(-0.35, Math.min(0.45, d.sq.x)) * k;
      d.u.uBend.value = Math.max(-0.5, Math.min(0.5, d.bend.x)) * (0.4 + 0.6 * k);
      d.u.uScale.value.set((1 - sq * 0.55) * (face === undefined ? 1 : face), 1 + sq);
    }

    // ---------- hero brain ----------
    function heroBrain(dt) {
      var hd = hero.userData, Z = heroZone(), i, m;
      HB.lock = Math.max(0, HB.lock - dt); HB.turnT -= dt; HB.aim = Math.max(0, HB.aim - dt); HB.dashCd -= dt; HB.orbitT -= dt; HB.focusT -= dt; HB.cheer = Math.max(0, HB.cheer - dt); HB.plantT -= dt; HB.fidgetT = (HB.fidgetT === undefined ? rr(5, 12) : HB.fidgetT) - dt;
      // 살아 있는 서 있기 (2026-12-05): 서서 쏘는 틈에 5~12초마다 지팡이를 고쳐 잡듯 몸을 한 번 추스름
      if (HB.fidgetT <= 0) { HB.fidgetT = rr(5, 12); if (hero && HB.plantT > 0.3 && HB.lock <= 0 && !(HB.down > 0) && HB.sp < 0.3) { hero.userData.sq.v += 0.9; hero.userData.bend.v -= 0.6 * HB.face; } }
      // who to hunt: the nearest monster, kept for a moment so the wizard does not dither between two
      var f = HB.focus;
      if (!f || !f.alive || HB.focusT <= 0) {
        var best = null, bd = 1e9;
        for (i = 0; i < mobs.length; i++) {
          // one still on its way in counts from the spot it is heading for, so the wizard goes to meet it there
          m = mobs[i]; var ox = (m.arrived ? m.x : m.tx) - HB.x, oz = (m.arrived ? m.z : m.tz) - HB.z, od = ox * ox + oz * oz + (m.arrived ? 0 : 9) - (m === f ? 0.8 : 0);
          if (od < bd) { bd = od; best = m; }
        }
        f = HB.focus = best; HB.focusT = rr(0.7, 1.2);
      }
      // spotting: a monster seen after a while with nobody around (a new wave), or a boss coming in, makes the wizard
      // stop for a moment, turn to it with a little start, and then go for it
      if (f && f !== HB.seen) {
        if (HB.lost > 0.7 || (f.boss && (!HB.seen || !HB.seen.boss))) {
          HB.spot = 0.42; HB.spotM = f; hd.sq.v += 1.6; hd.bend.v -= 0.9 * HB.face;
          if (HB.y <= 0.01 && HB.vy === 0) HB.vy = 1.7;
        }
        HB.seen = f;
      }
      HB.lost = f ? 0 : HB.lost + dt; if (!f) HB.seen = null;
      HB.spot = Math.max(0, HB.spot - dt);
      var wx = 0, wz = 0, top = 1.4;
      HB.hurtT = Math.max(0, HB.hurtT - dt);
      if (HB.down > 0) {
        // 주저앉아 있는 동안은 그 자리에 (다 지나면 털고 일어남)
        HB.down -= dt; if (HB.down <= 0) { HB.down = 0; hero.userData.sq.v += 2.2; }
      } else if (HB.cheer > 0) {
        // a win: stop and bounce for joy
        if (HB.y <= 0.01 && HB.vy === 0) HB.vy = 3.6;
      } else if (HB.spot > 0 && HB.spotM) {
        // "there it is": stand still, eyes on it
        var sm = HB.spotM, ssx = scrX((sm.arrived ? sm.x : sm.tx) - HB.x, (sm.arrived ? sm.z : sm.tz) - HB.z); if (ssx) heroTurn(ssx < 0 ? -1 : 1);
      } else if (f) {
        var fx = f.arrived ? f.x : f.tx, dx = fx - HB.x, dz = (f.arrived ? f.z : f.tz) - HB.z, d = Math.sqrt(dx * dx + dz * dz) || 1, nx = dx / d, nz = dz / d;
        var r0 = f.boss ? 2.1 : 1.45, r1 = f.boss ? 2.9 : 2.25;
        // 월드 보스 (2026-12-03): a big boss pinned to one spot keeps the wizard as far off as it is big (stand), and in front of it
        // (nearer the camera), so the picture never covers the wizard or the mates beside it
        if (f.stand) { r0 = f.stand; r1 = f.stand + 0.7; if (f.pin && HB.z < f.z + f.stand * 0.5) wz += (f.z + f.stand * 0.5 - HB.z) * 3; }
        // 가로 옆에서·멀리서 (최종 검토 I3): the near quarter of the lane — the far side (and a name tag over a head) is under the band at the top left
        if (f.pin && laneActive) { var LBw = laneBox(), vMin = LBw.vFar + (LBw.vNear - LBw.vFar) * 0.75, hv = laneV(HB.x, HB.z); if (hv < vMin) { var qv = fromLane(0, (vMin - hv) * 3); wx += qv.x; wz += qv.z; } }
        // a boss on the move is chased: the wizard closes in further and keeps up with it instead of circling
        var fsp = f.arrived && f.px !== undefined && dt > 0 ? Math.sqrt((f.x - f.px) * (f.x - f.px) + (f.z - f.pz) * (f.z - f.pz)) / dt : 0;
        var chase = f.boss && fsp > 0.35;
        if (chase) r1 = 2.4;
        if (d > r1) { var a = Math.min(chase ? 3.3 : 2.9, (d - r1) * 2.4 + 0.9); wx += nx * a; wz += nz * a; top = chase ? 3.3 : 2.9; }
        else if (d < r0) { var b = Math.min(2.4, (r0 - d) * 3 + 0.8); wx -= nx * b; wz -= nz * b; top = 2.4; }
        // 서서 쏘기 → 짧게 옮기기 (2026-12-05 밸런스·움직임 정비, 형: 모바일 게임처럼 자연스럽게): 예전엔 늘 옆걸음으로 돌아 미끄러져 보였음 —
        // 사정거리 안이면 한 자리에 0.9~2.2초 서서 쏘고, 0.45~0.85초 옆으로 자리를 옮김(가끔 반대쪽으로)
        if (HB.plantT <= -HB.moveDur) { HB.plantT = rr(0.9, 2.2); HB.moveDur = rr(0.45, 0.85); if (Math.random() < 0.35) HB.orbit = -HB.orbit; }
        var ob = chase ? 0.25 : d > r1 + 0.8 ? 0.35 : HB.plantT <= 0 ? 1 : 0;
        wx += -nz * HB.orbit * 0.95 * ob; wz += nx * HB.orbit * 0.95 * ob;
        // eyes stay on the target: it turns to face it, whichever way the feet go (unless a spell aims elsewhere)
        var fsx = scrX(dx, dz); if (HB.aim <= 0 && Math.abs(fsx) > 0.8) heroTurn(fsx < 0 ? -1 : 1);
      } else {
        // nobody to fight yet: walk a little, stop, look around one way and the other, walk on
        HB.pt -= dt; HB.lookT -= dt; var gx = HB.px - HB.x, gz = HB.pz - HB.z, gd = Math.sqrt(gx * gx + gz * gz);
        if (HB.pt <= 0) { HB.px = rr(Z.x0, Z.x1) * (laneActive ? 1 : 0.6); HB.pz = rr(Z.z0, Z.z1) * (laneActive ? 1 : 0.5); HB.pt = rr(2.2, 3.6); HB.pace = Math.random() < 0.25 ? rr(1.6, 2.1) : rr(0.6, 1.2); HB.lookS = 2; HB.lookT = 0; gx = HB.px - HB.x; gz = HB.pz - HB.z; gd = Math.sqrt(gx * gx + gz * gz); }
        if (gd < 0.2 && HB.lookS > 0 && HB.lookT <= 0) { heroTurn(-HB.faceT); HB.lookS--; HB.lookT = rr(0.55, 0.9); }
        if (gd > 0.2) { var gs = Math.min(HB.pace || 1.1, gd * 1.8); top = Math.max(top, gs); wx = gx / gd * gs; wz = gz / gd * gs; }
      }
      mobs.forEach(function (mm) { mm.px = mm.x; mm.pz = mm.z; });
      // give way to anything that gets too close
      for (i = 0; i < mobs.length; i++) {
        m = mobs[i]; if (!m.arrived) continue;
        var qx = HB.x - m.x, qz = HB.z - m.z, qd = Math.sqrt(qx * qx + qz * qz), need = m.stand ? m.stand * 0.9 : m.boss ? 1.7 : 1.05;
        if (qd < need && qd > 1e-3) { var pk = (need - qd) / need * 3.2; wx += qx / qd * pk; wz += qz / qd * pk; top = Math.max(top, 2.6); }
      }
      // stay on the hunting ground, and turn the circling around at its edges
      var ex = 0, ez = 0;
      if (HB.x < Z.x0 + 0.4) ex = (Z.x0 + 0.4 - HB.x) * 4; else if (HB.x > Z.x1 - 0.4) ex = (Z.x1 - 0.4 - HB.x) * 4;
      if (HB.z < Z.z0 + 0.4) ez = (Z.z0 + 0.4 - HB.z) * 4; else if (HB.z > Z.z1 - 0.4) ez = (Z.z1 - 0.4 - HB.z) * 4;
      if ((ex || ez) && HB.orbitT < 1.5) { HB.orbit = -HB.orbit; HB.orbitT = rr(2.5, 5); }
      if (HB.orbitT <= 0) { HB.orbit = -HB.orbit; HB.orbitT = rr(2.5, 5.5); }
      wx += ex; wz += ez;
      // 장판 피하기 (2026-12-05 밸런스·움직임 정비, js/boss-skills.js bossEscape): 알아챈 예고면 반응 시간 뒤(마법 쓰는 중이면 끝나고)
      // 그 안에 서 있을 때 가장 가까운 밖으로 걸어 나감 — 터지기 전에 못 닿으면 그냥 맞음. 나간 뒤엔 터질 때까지 그 자리에서 쏨
      var TH = HB.threat;
      if (TH && hero) {
        TH.t += dt;
        var live = TH.zones.filter(function (q) { return q.at <= TH.t && q.boom > TH.t; });
        if (TH.t > TH.end) HB.threat = null;
        else if (live.length && TH.t >= TH.wait && !(HB.down > 0)) {   // 마법을 쓰는 중에도 계속 나감 (검토 I2: 시전마다 멈추면 맞는 몫이 51% 넘게 늘어남)
          var D = CW.DATA.balance.bossSkill.dodge || {}, spd = D.speed || 2.2;
          if (!TH.esc || live.some(function (q) { return q.hit > 0 && CW.inBossZone(q.shape, TH.esc.x, TH.esc.z); })) {
            TH.esc = CW.bossEscape(live, HB.x, HB.z, { ok: function (x, z) { return x > Z.x0 + 0.3 && x < Z.x1 - 0.3 && z > Z.z0 + 0.3 && z < Z.z1 - 0.3; } });
            if (TH.esc) { var left = 9; live.forEach(function (q) { if (q.hit > 0 && CW.inBossZone(q.shape, HB.x, HB.z)) left = Math.min(left, q.boom - TH.t); }); if (TH.esc.d / spd > left + 0.15) TH.esc = null; }
          }
          if (TH.esc) {
            var gx = TH.esc.x - HB.x, gz = TH.esc.z - HB.z, gd = Math.sqrt(gx * gx + gz * gz);
            if (gd > 0.05) { wx = gx / gd * spd; wz = gz / gd * spd; top = spd; TH.going = true; HB.plantT = Math.max(HB.plantT, 0.4); if (gx) heroTurn(scrX(gx, gz) < 0 ? -1 : 1); }
            else { TH.esc = null; TH.safe = true; }
          }
          if (!TH.esc && TH.safe) { wx = 0; wz = 0; }
        }
      }
      var wl = Math.sqrt(wx * wx + wz * wz); if (wl > top) { wx *= top / wl; wz *= top / wl; }
      // 마법을 쓰는 동안은 발을 멈춤 (2026-12-05: 예전엔 30% 속도로 미끄러지며 시전)
      // 그린 걷기 그림이 있는 모습(기본·코스튼 모두, js/hero-frames.js)은 마법을 쓰면서도 걸음을 반쯤 유지 — 걷기 그림이 발을 옮겨서
      // 미끄러져 보이지 않음 (2026-12-09, 형: 걸으면서 싸우게)
      if (HB.lock > 0 && !(HB.threat && HB.threat.going && HB.threat.esc)) { var keep = heroFrames ? 0.55 : 0.05; wx *= keep; wz *= keep; }
      if (HB.dash > 0) {
        HB.dash -= dt; HB.vx = HB.dvx; HB.vz = HB.dvz; var dk = Math.exp(-dt * 4); HB.dvx *= dk; HB.dvz *= dk;
        // 대시가 끝나는 순간 발은 서고 윗몸은 가던 쪽으로 쏠렸다 돌아옴 (2026-12-06)
        if (HB.dash <= 0) { hd.bend.v += Math.max(-1.6, Math.min(1.6, scrX(HB.dvx, HB.dvz) * 0.4)); hd.sq.v -= 0.6; }
        HB.ghostT -= dt; if (HB.ghostT <= 0) { HB.ghostT = 0.055; ghost(0xbfe9ff, true); }
      } else {
        // 무게감 (2026-12-05): 출발은 조금 천천히, 멈춤은 조금 빨리 — 초 단위라 30·60fps 같음. 속도가 바뀐 만큼 몸이 반대로 쏠림(멈출 때 앞으로)
        var ovx = HB.vx, ovz = HB.vz, speedUp = wx * wx + wz * wz > ovx * ovx + ovz * ovz, acc = 1 - Math.exp(-dt * (speedUp ? 6 : 9.5));
        HB.vx += (wx - HB.vx) * acc; HB.vz += (wz - HB.vz) * acc;
        if (dt > 0) HB.inert = Math.max(-0.09, Math.min(0.09, -scrX(HB.vx - ovx, HB.vz - ovz) / dt * 0.011));
      }
      HB.x += (HB.vx + HB.kx) * dt; HB.z += (HB.vz + HB.kz) * dt;
      var kd = Math.exp(-dt * 7); HB.kx *= kd; HB.kz *= kd;
      HB.x = Math.max(Z.x0 - 0.25, Math.min(Z.x1 + 0.25, HB.x)); HB.z = Math.max(Z.z0 - 0.25, Math.min(Z.z1 + 0.25, HB.z));
      HB.sp = Math.sqrt(HB.vx * HB.vx + HB.vz * HB.vz); var moving = HB.sp > 0.12;
      HB.walk = Math.min(1, HB.sp / 1.1);
      // look where the spell goes; between spells, look where the feet go
      // with no target the eyes follow the feet (with a target they stay on it, above)
      var vsx = scrX(HB.vx, HB.vz); if (!f && HB.aim <= 0 && Math.abs(vsx) > 0.6) heroTurn(vsx < 0 ? -1 : 1);
      // facing changes in one go (the picture is drawn from the front: a narrowing "turn" only looks like a card being
      // flipped, the user 2026-11-15), and rarely: see heroTurn
      HB.face = HB.faceT;
      // the body leans toward the monster it is fighting (more while it runs at it), like a fighter, not a picture
      var lt = 0; if (f && HB.cheer <= 0) { var ldx = scrX((f.arrived ? f.x : f.tx) - HB.x, (f.arrived ? f.z : f.tz) - HB.z); lt = Math.max(-1, Math.min(1, ldx / 1.6)) * (0.07 + 0.05 * Math.min(1, HB.sp / 2)); }
      lt += HB.inert || 0;
      HB.lean += (lt - HB.lean) * (1 - Math.exp(-dt * 6));
      HB.y += HB.vy * dt; HB.vy -= 17 * dt;
      // 착지 (2026-12-06): 작은 뜀·대시 끝에도 떨어진 속도만큼 무릎을 굽혀 받음 (예전엔 큰 점프만)
      if (HB.y <= 0) { if (HB.vy < -3.2) { hd.sq.v -= 2.4; if (hooks.land) hooks.land(new T.Vector3(HB.x, 0.03, HB.z), false); } else if (HB.vy < -1) hd.sq.v -= 0.5 * -HB.vy; HB.y = 0; HB.vy = 0; }
      heroGroup.position.set(HB.x, 0, HB.z);
      return moving;
    }

    // ---------- monster brain ----------
    var KEEP = 0.78;
    function chargers() { var n = 0; mobs.forEach(function (m) { if (m.state === 'charge' || m.state === 'swipe' || m.state === 'windup') n++; }); return n; }
    // m.st: how long it may try to get there (a walk that keeps being shoved off its goal gives up and picks something else)
    function setGoal(m, x, z, speed, state) { var p = clampField({ x: x, z: z }, null, m); m.tx = p.x; m.tz = p.z; m.speed = speed; m.state = state; m.st = 3.5; }
    // 빈자리 찾기 (2026-12-05 밸런스·움직임 정비): 예전엔 늘 온 방향 그대로 냥법사 옆에 서서 같은 쪽에서 온 몬스터들이 한 자리에 겹쳤다가
    // 서로 밀려났음 → 그 방향에서 양옆으로 조금씩 돌려 보며, 다른 몬스터(가는 곳 포함)와 0.85 넘게 떨어진 첫 자리로
    function nearHero(m, dist) {
      var dx = m.x - HB.x, dz = (m.z - HB.z) / 1.15, a0 = Math.atan2(dz, dx), first = null;
      for (var k = 0; k < 7; k++) {
        var a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.38, p = { x: HB.x + Math.cos(a) * dist, z: HB.z + Math.sin(a) * dist * 1.15 };
        if (!first) first = p;
        var free = true;
        for (var i = 0; free && i < mobs.length; i++) { var o = mobs[i]; if (o === m || !o.alive) continue; if (Math.hypot(o.x - p.x, o.z - p.z) < 0.85 || (o.tx !== undefined && o.state !== 'idle' && Math.hypot(o.tx - p.x, o.tz - p.z) < 0.85)) free = false; }
        if (free) return p;
      }
      return first;
    }
    function fleeMouse(m) {
      var angle = Math.atan2(m.z - HB.z, m.x - HB.x);
      var turns = [0, 0.95, -0.95, 1.6, -1.6], best, farthest = -1;
      for (var i = 0; i < turns.length; i++) {
        var a = angle + turns[i];
        var p = clampField({ x: m.x + Math.cos(a) * 2.5, z: m.z + Math.sin(a) * 2.5 });
        var distance = Math.hypot(p.x - HB.x, p.z - HB.z);
        if (distance > farthest) { best = p; farthest = distance; }
      }
      setGoal(m, best.x, best.z, 3.4, 'flee');
      m.arrived = true; m.st = 0.72; m.fleeReady = time + 2.4;
      m.trailX = m.x; m.trailZ = m.z; m.coinsLeft = 2;
      m.vx = m.vz = 0;
    }
    function nextAction(m) {
      // left outside the picture (the camera moved with the wizard): walk back in first
      if (m.arrived && !inView(m)) { var cb = clampField({ x: m.x, z: m.z }, null, m); setGoal(m, cb.x * 0.9, cb.z, m.boss ? 1.5 : rr(1.5, 2.0), 'wander'); return; }
      if (m.id === 'exmob-core' || m.id === 'exmob-bat') {
        m.state = 'orbit'; m.orbR = m.id === 'exmob-core' ? 2.2 : rr(1.7, 2.8);
        m.st = rr(1.4, 2.7); m.speed = m.id === 'exmob-core' ? 1.1 : 2.4;
        if (Math.random() < 0.25) m.orbDir *= -1;
        return;
      }
      if (m.id === 'exmob-gecko' || m.id === 'exmob-fox' || m.id === 'exmob-tablet') {
        var isFox = m.id === 'exmob-fox', isStone = m.id === 'exmob-tablet';
        var path = ringSpot(isFox ? 1.35 : 1.8, isStone ? 2.5 : 3.4, false);
        setGoal(m, path.x, path.z, isStone ? 1.15 : isFox ? 3.2 : 2.3, 'wander');
        return;
      }
      if (m.boss) return bossAction(m);
      if (m.id === 'exmob-mouse') {
        var forage = ringSpot(1.6, 2.4, false);
        setGoal(m, forage.x, forage.z, 1.65, 'wander'); return;
      }
      var r = Math.random(), dH = Math.hypot(m.x - HB.x, m.z - HB.z), run = m.gait === 'skitter' ? 1.3 : m.gait === 'stomp' ? 0.75 : 1, S = spread();
      if (dH > 4.3 * S) { var c0 = nearHero(m, rr(2.0, 3.1) * S); setGoal(m, c0.x, c0.z, rr(1.7, 2.3) * run, 'wander'); }   // the wizard ran off: go after it
      else if (r < 0.28) { var w = freeSpot(false); setGoal(m, (m.x + w.x) / 2, (m.z + w.z) / 2, rr(0.9, 1.4) * run, 'wander'); }
      else if (r < 0.55 && chargers() < 3) { m.state = 'windup'; m.st = rr(0.24, 0.34); m.face = scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1; }
      else if (r < 0.8) { m.state = 'orbit'; m.st = rr(1.2, 2.6); m.speed = rr(0.9, 1.4) * run; m.orbDir = Math.random() < 0.5 ? 1 : -1; m.orbR = Math.max(1.6, Math.min(3.2 * S, dH)); }
      else if (r < 0.9) { m.state = 'hop'; m.st = 0.05; m.jumped = false; }
      else if (r < 0.96) { m.state = 'taunt'; m.st = rr(0.7, 1.2); }
      else { m.state = 'idle'; m.st = rr(0.3, 0.7); }
    }
    function bossAction(m) {
      var r = Math.random();
      if (r < 0.34) { var w = ringSpot(1.6, 2.6, true); setGoal(m, w.x, w.z, m.flyer ? 1.6 : 1.25, 'wander'); }
      else if (r < 0.56) { m.state = 'roar'; m.st = 1.3; m.roared = false; }
      else if (r < 0.8) { m.state = 'windup'; m.st = 0.45; }
      else { m.state = 'slam'; m.st = 0.3; m.jumped = false; }
    }
    function mobBrain(m, dt) {
      var g = m.group, d = g.userData, gait = m.gait;
      m.atk = Math.max(0, m.atk - dt * 3); m.cheer = 0; m.hopCd -= dt;
      if (m.stunCd > 0) m.stunCd -= dt; if (m.frzCd > 0) m.frzCd -= dt;
      // 얼거나 기절·끌려가는 동안에도 예고 시간은 흘러감 (2026-12-06): 장판은 제때 터지는데 풀린 뒤에야 내리치던 것 — 묶인 채 끝나면 내리치지 않고 넘어감
      if (m.castT > 0 && (m.frozen > 0 || m.pull !== undefined || m.stun > 0)) m.castT = Math.max(0, m.castT - dt);
      if (m.frozen > 0 || m.pull !== undefined) { m.walk = 0; m.vx = m.vz = m.sp = 0; return; }
      // 초 단위 (2026-12-05): 예전엔 프레임마다 ×0.8이라 30fps 폰에서 두 배 천천히 멈춤
      if (m.stun > 0) { m.stun -= dt; var sk = Math.pow(0.8, dt * 60); m.walk *= sk; m.vx *= sk; m.vz *= sk; m.sp = 0; return; }
      m.st -= dt;
      var st = m.state, moving = false, grounded = m.y <= 0.01;
      // 보스 스킬 준비 (2026-12-05 밸런스·움직임 정비, bossWindup): 예고가 차는 동안 제자리에서 냥법사를 보고 몸을 낮췄다 들어 올리고,
      // 터지는 순간 내리침 — 그동안은 걷거나 덤비지 않음
      if (m.castT > 0) {
        m.castT -= dt; m.vx = m.vz = 0; m.sp = 0; m.walk = 0; m.face = scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1;
        if (m.castT <= 0) { m.castT = 0; d.sq.v -= 3.2; shake(0.14); m.state = 'idle'; m.st = rr(0.5, 0.9); }
        return;
      }
      // 월드 보스 (2026-12-03, js/main.js wbEnter): pinned to one spot in the upper middle — once in (and done roaring) it
      // neither walks nor rushes; it stands, faces the wizard and eases back to its spot if anything moved it
      if (m.pin && m.arrived && st !== 'roar') {
        var pk = Math.min(1, dt * 3); m.x += (m.pin.x - m.x) * pk; m.z += (m.pin.z - m.z) * pk;
        m.state = 'idle'; m.st = 1; m.vx = m.vz = 0; m.sp = 0; m.walk = 0; m.face = scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1;
        return;
      }
      if (st === 'unseal') {
        var reveal = Math.min(1, Math.max(0, (0.76 - m.st) / 0.68));
        d.u.uBuried.value = 1.1 * (1 - reveal * reveal * (3 - 2 * reveal));
        if (m.st <= 0) {
          m.arrived = true; m.state = 'idle'; m.st = 0.24; m.vy = 2.4;
          if (hooks.burrowDust) hooks.burrowDust(m, true);
        }
        return;
      }
      if (st === 'burrow') {
        if (m.st <= 0) {
          g.visible = true; g.scale.y = 0.2;
          m.vy = 4.6; m.state = 'surface'; m.st = 0.15;
          if (hooks.burrowDust) hooks.burrowDust(m, true);
        }
        return;
      }
      if (st === 'surface') {
        g.scale.y = Math.min(1, 1 - 0.8 * Math.max(0, m.st) / 0.15);
        if (m.st <= 0) { m.arrived = true; m.state = 'idle'; m.st = 0.4; }
        return;
      }
      if (m.id === 'exmob-mouse' && time >= (m.fleeReady || 0) &&
          Math.hypot(m.x - HB.x, m.z - HB.z) < 2.7 && (m.arrived || inView(m))) {
        fleeMouse(m); st = m.state;
      }
      if (st === 'orbit') {
        // circle the wizard at about the distance it already keeps: the goal is always one step ahead on the circle
        var ox = HB.x - m.x, oz = HB.z - m.z, od = Math.sqrt(ox * ox + oz * oz) || 1, rad = (od - m.orbR) * 1.2;
        var gx = m.x + (-oz / od * m.orbDir + ox / od * rad), gz = m.z + (ox / od * m.orbDir + oz / od * rad), cp = clampField({ x: gx, z: gz }, null, m);
        if (Math.abs(cp.x - gx) + Math.abs(cp.z - gz) > 0.02) m.orbDir = -m.orbDir;
        m.tx = cp.x; m.tz = cp.z;
        if (m.st <= 0) { nextAction(m); st = m.state; }
      }
      if (st === 'enter' || st === 'wander' || st === 'flee' || st === 'charge' || st === 'back' || st === 'orbit') {
        var dx = m.tx - m.x, dz = m.tz - m.z, dist = Math.sqrt(dx * dx + dz * dz);
        // a boss under fire is nudged by every hit and never lands right on the spot: near enough counts, and so does
        // having tried long enough (it used to stay stuck walking "back" a step short of its goal for the whole fight)
        if ((st === 'wander' || st === 'back') && ((m.boss && dist < 0.35) || m.st <= 0)) dist = 0;
        if (st === 'flee' && m.st <= 0) dist = 0;
        var want = m.speed > 0 && dist > 0.05 ? Math.min(m.speed, dist * (st === 'charge' ? 6 : 2.5) + 0.3) : 0;
        var acc = Math.min(1, dt * (st === 'charge' ? 9 : gait === 'float' ? 2.6 : gait === 'skitter' ? 12 : 4.5));
        m.vx += ((dist > 1e-4 ? dx / dist * want : 0) - m.vx) * acc; m.vz += ((dist > 1e-4 ? dz / dist * want : 0) - m.vz) * acc;
        if (dist > 0.05 && m.speed > 0) {
          var mul = 1;
          if (gait === 'hop') {
            // hoppers only travel while they are in the air
            if (grounded) { mul = 0; if (m.hopCd <= 0 && m.vy === 0) { m.vy = st === 'charge' ? 3.4 : rr(3.6, 4.6) * (m.boss ? 1.25 : 1); d.sq.v += 2.2; var hsx = scrX(dx, dz); if (Math.abs(hsx) > 0.2) m.face = hsx < 0 ? 1 : -1; } }
            else mul = 1.45;
          } else if (gait === 'stomp') mul = 0.4 + 1.15 * Math.abs(Math.sin(d.anim.ph));
          else if (gait === 'skitter') {
            m.dartT -= dt; if (m.dartT <= 0) { m.dartOn = !m.dartOn; m.dartT = m.dartOn ? rr(0.22, 0.42) : rr(0.1, 0.28); }
            mul = m.dartOn || st === 'charge' || st === 'flee' ? 1.7 : 0;
          } else if (!m.flyer && gait !== 'float' && st !== 'charge') {
            // 발로 밀며 걷기 (2026-12-06, 형: 그림 한 장이 두둥실 떠다니는 느낌): 예전엔 같은 속도로 쭉 미끄러졌음 —
            // 발이 땅에 닿는 순간(걸음 박자 0)엔 느리고, 발을 내딛는 동안 빨라짐. 평균 속도는 그대로(≈1), 보스일수록 차이가 큼
            var sa = Math.abs(Math.sin(d.anim.ph));
            mul = m.boss ? 0.5 + 0.78 * sa : gait === 'waddle' ? 0.6 + 0.63 * sa : 0.72 + 0.44 * sa;
          }
          // 방향을 바꿀 때는 잠깐 멈칫했다가 다시 감 (보스는 더 오래)
          if (m.turnHold > 0 && gait !== 'hop') mul *= 0.2;
          m.x += m.vx * mul * dt; m.z += m.vz * mul * dt; moving = mul > 0;
          if (gait === 'skitter' && moving) { var zz = Math.sin(time * 13 + m.phase) * 0.9 * dt; m.x += -dz / dist * zz; m.z += dx / dist * zz; }
          if (st === 'flee' && m.coinsLeft && Math.hypot(m.x - m.trailX, m.z - m.trailZ) >= 0.5) {
            if (hooks.mouseCoin) hooks.mouseCoin(m.trailX, m.trailZ);
            m.trailX = m.x; m.trailZ = m.z; m.coinsLeft--;
          }
          var msx = scrX(m.vx, m.vz); if (gait !== 'hop' && Math.abs(msx) > 0.25) m.face = msx < 0 ? 1 : -1;
          if (st === 'enter' && dist < 1.2 && m.boss) m.speed = Math.max(0.9, m.speed * Math.pow(0.98, dt * 60));
        } else if (grounded || m.flyer || gait === 'float') {
          var fh = scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1;
          if (st === 'enter') { m.arrived = true; m.face = fh; m.state = 'idle'; m.st = rr(0.15, 0.6); if (m.boss && hooks.roar) { m.state = 'roar'; m.st = 1.3; m.roared = false; } }
          else if (st === 'charge') { m.state = 'swipe'; m.st = m.boss ? 0.55 : 0.4; m.struck = false; m.face = fh; }
          else if (st !== 'orbit') { m.state = 'idle'; m.st = rr(0.2, 0.8); m.face = fh; }
        }
      } else if (st === 'idle') {
        if (m.st <= 0) nextAction(m);
      } else if (st === 'swipe') {
        m.atk = 1;
        if (!m.struck && m.st < (m.boss ? 0.3 : 0.22)) { m.struck = true; d.bend.v -= (m.boss ? 3 : 2.5) * (scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1); if (hooks.swipe) hooks.swipe(m); heroDodge(m); if (m.boss) shake(0.2); }
        if (m.st <= 0) { var bk = m.boss ? ringSpot(1.7, 2.5, true) : nearHero(m, rr(1.9, 3.0 * spread())); setGoal(m, bk.x, bk.z, m.boss ? 2.2 : rr(2.0, 2.8), 'back'); }
      } else if (st === 'hop') {
        if (!m.jumped && grounded) { m.jumped = true; m.vy = rr(3.2, 4.2); d.sq.v += 2.5; }   // 제자리 깡충 (예전 4.5~6.2: 키만큼 날아올랐음)
        else if (m.jumped && grounded && m.vy === 0) { m.state = 'idle'; m.st = rr(0.2, 0.6); }
      } else if (st === 'taunt') {
        m.cheer = 1; if (grounded && Math.random() < dt * 3) m.vy = 2.6;
        if (m.st <= 0) { m.state = 'idle'; m.st = rr(0.2, 0.5); }
      } else if (st === 'roar') {
        m.cheer = 0.6;
        if (!m.roared && m.st < 1.0) { m.roared = true; d.sq.v += 3.5; shake(0.35); if (hooks.roar) hooks.roar(m); }
        if (m.st <= 0) { m.state = 'idle'; m.st = rr(0.6, 1.2); }
      } else if (st === 'windup') {
        // crouch and lean back before the rush, so the attack can be seen coming
        m.atk = 0.4; m.face = scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1;
        if (m.st <= 0) { var bc = nearHero(m, KEEP + (m.boss ? 0.7 : 0.1)); setGoal(m, bc.x, bc.z, m.boss ? 5.2 : rr(3.6, 4.4), 'charge'); }
      } else if (st === 'slam') {
        if (!m.jumped && m.st <= 0) { m.jumped = true; m.vy = m.flyer ? 4.6 : 5.6; d.sq.v += 3; }   // 쿵 찍기 (예전 6·7.5: 보스가 하늘로 솟았음)
        else if (m.jumped && grounded && m.vy === 0) { m.state = 'idle'; m.st = rr(0.6, 1.1); }
      }
      if (m.pull === undefined) { var ddx = m.x - HB.x, ddz = (m.z - HB.z) / 1.15, dd = Math.sqrt(ddx * ddx + ddz * ddz), keep = m.boss ? KEEP + 0.6 : KEEP; if (dd < keep && dd > 1e-3) { var pushK = Math.min(1, dt * 8) * (keep - dd) / dd; m.x += ddx * pushK; m.z += ddz * 1.15 * pushK; } }
      if (m.state === 'idle' || m.state === 'taunt' || m.state === 'roar') m.face = scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1;
      if (!moving) { m.vx *= Math.max(0, 1 - dt * 8); m.vz *= Math.max(0, 1 - dt * 8); }
      m.sp = Math.sqrt(m.vx * m.vx + m.vz * m.vz); m.walk = gait === 'hop' || !moving ? 0 : Math.min(1, m.sp / 1.4);
    }
    function separate() {
      for (var i = 0; i < mobs.length; i++) for (var j = i + 1; j < mobs.length; j++) {
        var a = mobs[i], b = mobs[j], need = (a.boss || b.boss) ? 0.9 : 0.5, dx = b.x - a.x, dz = (b.z - a.z) * 1.4, dd = Math.sqrt(dx * dx + dz * dz);
        if (a.state === 'burrow' || b.state === 'burrow' || a.state === 'unseal' || b.state === 'unseal') continue;
        if (dd < need && dd > 1e-4) {
          var push = (need - dd) * 0.5, nx = dx / dd, nz = dz / dd;
          var wa = a.boss ? 0.15 : (b.boss ? 1.85 : 1), wb = 2 - wa;
          if (a.pull === undefined) { a.x -= nx * push * wa * 0.6; a.z -= nz * push * wa * 0.4; }
          if (b.pull === undefined) { b.x += nx * push * wb * 0.6; b.z += nz * push * wb * 0.4; }
        }
      }
    }

    function update(dt, realDt, drawNumbers) {
      var rdt = realDt === undefined ? dt : realDt;
      time += dt; laneFrame++;
      orbTick(rdt);
      // hero
      if (hero) {
        var moving = heroBrain(dt);
        var hd = hero.userData, fs = HB.faceT, hbw = time * 2.0, rest = { bend: scrX(HB.vx, HB.vz) * 0.036 + HB.lean + (HB.dash > 0 ? scrX(HB.dvx, HB.dvz) * 0.03 : 0), sq: Math.sin(hbw + 0.45 * Math.sin(hbw)) * 0.016 * (1 - Math.min(1, hd.anim.walk * 1.5)) - (HB.dash > 0 ? 0.12 : 0), lift: 0, slide: 0 };
        // 가만히 서 있을 때 (2026-12-06): 예전엔 늘 좌우로 흔들려 그림이 떠 보였음 → 발은 두고 숨만 쉼(걸으면 줄어듦)
        if (actRoot && actRoot.visible) rest.bend *= 0.1;   // 그려진 컷을 보여 주는 동안은 기울지 않게 (그림이 비스듬해 보인다)
        // 걸음 박자는 움직인 거리로 (2026-12-05): 예전엔 초당 박자 바닥(4)이 있어 천천히 갈 때 발이 몸보다 빨랐음
        var arms = { walk: HB.walk, speed: HB.sp, stride: 0.4, distance: HB.sp * dt, strideLen: heroFrames ? (heroFrames.stride || 0.5) * (1 + 0.58 * runK()) : 0.8, air: HB.y > 0.08, armR: 0, armL: 0, head: 0, wag: 0, cheer: HB.cheer > 0 ? 1 : 0 };
        if (pose) {
          var P = pose.P; pose.t += dt;
          if (pose.t < pose.a) { var k = pose.t / pose.a, e = k * k * (3 - 2 * k); rest.bend += P.ab * e * fs; rest.sq += P.as * e; rest.slide = P.ax * e * fs; arms.armR = P.aR * e; arms.armL = P.aL * e; }
          else {
            if (!pose.rel) {
              pose.rel = true; hd.bend.v += P.rb * fs; hd.sq.v += P.rs; hd.lift.v += P.rl; hd.slide.v += P.rx * fs;
              // the shot pushes the wizard back a step (a slash steps in instead); the big ones come with a hop
              if (P.kick) { HB.kx -= fs * P.kick * cY; HB.kz += fs * P.kick * sY; }
              if (P.hop && HB.y <= 0.01) HB.vy = P.hop;
              hd.anim.aR.v += (P.rR - P.aR) * 9; hd.anim.aL.v += (P.rL - P.aL) * 7;
              heroGlow = Math.max(heroGlow, 0.8);
              if (hooks.swing) hooks.swing(heroGlowCol.getHex());
            }
            var kk = Math.min(1, Math.max(0, pose.t - pose.a - (P.hold || 0)) / 0.42); rest.bend += P.hb * (1 - kk) * fs; rest.sq += P.hs * (1 - kk);
            arms.armR = P.rR * (1 - kk * kk); arms.armL = P.rL * (1 - kk * kk);
            if (pose.t > pose.a + (P.hold || 0) + 0.6) pose = null;
          }
        }
        var stepped = animRig(hero, dt, arms);
        if (stepped && hooks.step) hooks.step(new T.Vector3(HB.x, 0.03, HB.z), false);
        rest.bend += Math.sin(hd.anim.ph) * 0.035 * hd.anim.walk;
        // 맞음: 맞은 반대쪽으로 젖혀졌다 돌아옴 / 쓰러짐: 낮게 웅크리고 앞으로 수그림 (부드럽게 들어가고 나옴)
        if (HB.hurtT > 0) { var hk = HB.hurtT / 0.38; rest.bend += HB.hurtDir * 0.2 * HB.hurtP * hk * hk; rest.sq -= 0.06 * HB.hurtP * hk; }
        HB.downK = (HB.downK || 0) + ((HB.down > 0 ? 1 : 0) - (HB.downK || 0)) * (1 - Math.exp(-dt * (HB.down > 0 ? 7 : 4)));
        if (HB.downK > 0.001) { rest.bend = rest.bend * (1 - HB.downK) + 0.2 * HB.face * HB.downK; rest.sq -= 0.3 * HB.downK; arms.walk = 0; }
        driveBillboard(hero, dt, rest, HB.face, views && !views.staff ? 0.35 : 1);
        var bounce = HB.y <= 0.01 ? Math.abs(Math.sin(hd.anim.ph)) * (0.025 + 0.035 * Math.min(1, HB.sp / 2.2)) * hd.anim.walk : 0;
        hero.position.y = Math.max(0, hd.lift.x) * 0.12 + HB.y + bounce; hero.position.x = hd.slide.x * 0.12 * cY; hero.position.z = -hd.slide.x * 0.12 * sY;
        hd.shadow.position.y = 0.012 - hero.position.y;
        hd.shadow.scale.setScalar(1 - Math.min(0.5, hero.position.y * 0.6));
        lightAt(heroCenter(), hd.light); hd.light.r += heroGlowCol.r * heroGlow * 0.22; hd.light.g += heroGlowCol.g * heroGlow * 0.22; hd.light.b += heroGlowCol.b * heroGlow * 0.22;
        hd.u.uLight.value.copy(hd.light);
        if (views) viewsTick(dt, arms);
        if (actRoot) actTick(hd);
        heroGlow = Math.max(0, heroGlow - dt * 2.6);
      }
      ghosts.forEach(function (gh) {
        if (gh.t >= gh.life) { gh.mesh.visible = false; return; }
        gh.t += dt; var k = gh.t / gh.life; gh.wx += gh.vx * dt; gh.wz += (gh.vz || 0) * dt; gh.mesh.position.set(gh.wx - HB.x, gh.wy, gh.wz - HB.z); gh.mesh.material.uniforms.uOpacity.value = 0.5 * (1 - k);
        gh.mesh.material.uniforms.uScale.value.multiplyScalar(1 + dt * 0.25);
      });
      if (aura.ring) { aura.ring.rotation.z += dt * 0.8; aura.ring.material.opacity = 0.6 + Math.sin(time * 3) * 0.25; }
      if (aura.ring2) aura.ring2.rotation.z -= dt * 1.4;
      aura.orbs.forEach(function (o, i) { var a = time * 1.6 + i * Math.PI * 2 / aura.orbs.length; o.position.set(Math.cos(a) * 0.75, 1.0 + Math.sin(time * 2 + i) * 0.25, Math.sin(a) * 0.45); });
      aura.wings.forEach(function (w, i) { w.rotation.y = (i ? -1 : 1) * (0.25 + Math.sin(time * 2.2) * 0.18); });
      costumeTick(dt);
      turnToCam();
      // monsters
      mobs.forEach(function (m) { mobBrain(m, dt); });
      separate();
      // (2026-12-10 배경 그림의 땅) 서로 밀치거나 빙빙 돌다가 땅 선 너머(벽·계단·하늘)로 밀려난 몬스터는 부드럽게 땅으로 돌려놓음
      if (GR.ndc < 0.999 && !laneActive) {
        var gz0 = viewBox(0).zFar;
        if (isFinite(gz0)) mobs.forEach(function (m) { if (!m.alive || m.pin) return; if (m.tz < gz0) m.tz = gz0; if (m.z < gz0) m.z += (gz0 - m.z) * Math.min(1, dt * 10); });   // 들어오는 중이어도 (그림 크기를 늦게 알아도)
      }
      mobs.forEach(function (m) {
        var g = m.group, d = g.userData, u = d.u, frozen = m.frozen > 0;
        if (m.state === 'burrow') return;
        if (frozen) m.frozen -= dt;
        if (m.shocked > 0) m.shocked -= dt;
        // vertical motion: jumps, falls, flyers hover
        if (!frozen) {
          var grav = m.boss ? 22 : 18;
          m.y += m.vy * dt; m.vy -= grav * dt;
          if (m.y <= 0) {
            if (m.vy < -1 && m.gait === 'hop') m.hopCd = rr(0.05, 0.16);
            if (m.vy < -3) { d.sq.v -= m.boss ? 3.2 : 2.6; if (hooks.land) hooks.land(new T.Vector3(m.x, 0.03, m.z), m.boss || m.vy < -9); if (m.boss) shake(m.state === 'slam' ? 0.55 : 0.12); if (m.boss && m.state === 'slam' && hooks.slam) hooks.slam(m); }
            m.y = 0; m.vy = 0;
          }
        }
        var hopper = m.gait === 'hop', floaty = m.flyer || m.gait === 'float', rest;
        if (floaty) rest = { bend: Math.sin(time * 1.7 + m.phase) * (d.rig ? 0.02 : 0.03), sq: Math.sin(time * 2.6 + m.phase) * (d.rig ? 0.02 : 0.03) };
        else {
          // 땅에 선 몸 (2026-12-06, 형: 그림 한 장이 두둥실 떠다니는 느낌): 예전엔 가만히 있어도 온몸이 사인파로 좌우로 휘고
          // 늘었다 줄었다 해서 풍선처럼 보였음 — 이제 발은 바닥에 두고 숨만 쉼(들이쉬기 길게·내쉬기 짧게, 걸으면 줄어듦),
          // 2~5초마다 무게를 한쪽 발로 옮겨 실음. 말랑한 뛰는 몬스터는 늘 조금 출렁임
          var bw = time * (m.boss ? 1.5 : 2.1) + m.phase, br = Math.sin(bw + 0.45 * Math.sin(bw)), still = 1 - Math.min(1, d.anim.walk * 1.5);
          if (!(m.shiftT > 0)) { m.shiftT = rr(2.2, 5); m.shiftTo = Math.random() < 0.4 ? 0 : (Math.random() < 0.5 ? -1 : 1) * rr(0.02, 0.045); }
          m.shiftT -= dt; m.shiftV = (m.shiftV || 0) + ((m.shiftTo || 0) * still - (m.shiftV || 0)) * (1 - Math.exp(-dt * 3));
          rest = { bend: m.shiftV, sq: br * (hopper ? 0.04 : m.boss ? 0.026 : 0.02) * (hopper ? 1 : still) };
        }
        // knocked back by a hit: a real shove over the ground that dies away
        if (m.pull === undefined && (m.pvx || m.pvz)) {
          m.x += m.pvx * dt; m.z += m.pvz * dt; var pd = Math.max(0, 1 - dt * 6.5); m.pvx *= pd; m.pvz *= pd;
          if (Math.abs(m.pvx) + Math.abs(m.pvz) < 0.03) m.pvx = m.pvz = 0;
          if (m.arrived) { var cl = clampField({ x: m.x, z: m.z }, null, m); m.x = cl.x; m.z = cl.z; }
        }
        stepSpring(m.tilt, dt);
        if (m.pull !== undefined) { m.x += (m.pull - m.x) * Math.min(1, dt * 5); if (m.pullZ !== undefined) m.z += (m.pullZ - m.z) * Math.min(1, dt * 5); rest.bend = Math.sin(time * 18 + m.phase) * 0.18; rest.sq = -0.12; }
        // Shells and slimes without joints settle as a whole after leaving the ground.
        if (!d.rig && !d.puppet && !frozen) {
          rest.sq += 0.045 * (Math.min(1, m.y * 4) - d.anim.airborne);
          rest.bend += 0.014 * Math.sin(d.anim.ph - 0.55) * d.anim.walk;
        }
        if (!d.rig && !d.puppet && !frozen) {
          // Raw art with no articulated parts: compress about the contact point
          // during landing, stretch only while rising; keep rigid objects stiff.
          var rigid = ['b11','b28','b46','k03','l08','h17','s10','h79'].includes(m.id);
          if (rigid) {
            rest.sq *= .22;
            rest.bend += .025 * Math.sin(d.anim.ph) * d.anim.walk;
          } else if (m.gait === 'hop') {
            rest.sq += Math.max(-.10, Math.min(.085, m.vy * .018));
          }
        }
        // 걸음마다 윗몸이 옮겨 가는 쪽 (2026-12-09): 다리 있는 정면 그림은 디딘 발 쪽으로(예전엔 그림 방향과 상관없이 늘 같은 쪽),
        // 옆모습은 거의 그대로, 다리 없는 그림(뱀·달팽이·슬라임)은 몸을 휘며 나아감 — 그림을 통째로 기울이지 않음(아래 gz)
        var gi = gaitInfo(d), walker = !!gi && !floaty && !hopper && !d.puppet && !d.expeditionMob, sep = gi ? (gi.x0 - gi.x1) * d.face * (d.flip || 1) : 0;
        rest.bend += scrX(m.vx, m.vz) * 0.035 + Math.sin(d.anim.ph) * d.anim.walk * (!walker ? 0.04 : !gi.legs ? 0.055 : gi.front ? -(sep > 0 ? 1 : sep < 0 ? -1 : 0) * 0.025 : 0.008);
        if (m.state === 'windup') { rest.sq = -0.17; rest.bend = (scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1) * 0.14; }
        // 할퀴기 3단계 (2026-12-06): 팔을 들며 뒤로 젖혀 힘을 모았다가 → 냥법사 쪽으로 몸을 뻗으며 내리치고 반 걸음 들어감 → 천천히 제자리
        d.lungeK = 0;
        if (m.state === 'swipe' && !frozen) {
          var sAll = m.boss ? 0.55 : 0.4, sk = 1 - Math.max(0, m.st) / sAll, hitAt = 1 - (m.boss ? 0.3 : 0.22) / sAll, sdir = scrX(HB.x - m.x, HB.z - m.z) > 0 ? 1 : -1;
          if (sk < hitAt) { var pa = sk / hitAt; pa = pa * pa * (3 - 2 * pa); rest.bend = -sdir * 0.09 * pa; rest.sq = -0.1 * pa; }
          else { var pr = (sk - hitAt) / (1 - hitAt), pk = pr < 0.2 ? pr / 0.2 : 1 - (pr - 0.2) / 0.8; pk = Math.max(0, pk); rest.bend = sdir * 0.16 * pk; rest.sq = 0.08 * pk; d.lungeK = pk * (m.boss ? 0.26 : 0.18); }
        }
        // 스킬 준비: 앞 45%는 숨 들이켜듯 웅크리고, 그 뒤 몸을 펴며 뒤로 젖힘 (내리치기 직전이 가장 높음)
        var ck = m.castT > 0 ? 1 - m.castT / m.castAll : -1;
        if (ck >= 0) { var cu = ck < 0.45 ? ck / 0.45 : 1, cr = ck < 0.45 ? 0 : Math.min(1, (ck - 0.45) / 0.4), ce = cr * cr * (3 - 2 * cr); rest.sq = -0.16 * cu * (1 - ce) + 0.12 * ce; rest.bend = (scrX(m.x - HB.x, m.z - HB.z) > 0 ? 1 : -1) * 0.1 * ce; if (d.glow) d.glow.material.opacity = Math.min(1, d.glow.material.opacity + 0.4 * ce); }
        m.hurt = Math.max(0, m.hurt - dt * 3);
        var px0 = d.lastStrideX ?? m.x, pz0 = d.lastStrideZ ?? m.z, travel = Math.hypot(m.x - px0, m.z - pz0);
        d.lastStrideX = m.x; d.lastStrideZ = m.z;
        if (!floaty && !frozen && m.pull === undefined && dt > 0) {
          // 무게 (2026-12-06): 실제로 움직인 속도가 바뀐 만큼 윗몸이 뒤처지거나(출발) 앞으로 쏠림(멈춤) — 무거울수록 덜 흔들림
          var svx = Math.max(-6, Math.min(6, scrX(m.x - px0, m.z - pz0) / dt)), ov = d.svx || 0; d.svx = ov + (svx - ov) * (1 - Math.exp(-dt * 10));
          d.inert = (d.inert || 0) + (Math.max(-0.08, Math.min(0.08, -(d.svx - ov) / dt * (m.boss ? 0.006 : 0.01))) - (d.inert || 0)) * (1 - Math.exp(-dt * 8));
          rest.bend += d.inert;
          // 발이 땅에 닿는 순간(걸음 박자 0) 몸무게가 실려 살짝 눌림
          if (!hopper && m.y <= 0.01) { var c2 = Math.cos(d.anim.ph); c2 *= c2; c2 *= c2; rest.sq -= (m.boss ? 0.05 : 0.035) * c2 * c2 * d.anim.walk; }
        }
        // 포효 정도 (2026-12-06): 보스 울음·스킬 준비·할퀴는 순간엔 입을 벌리고 고개를 젖힘, 턱이 있는 몬스터는 가끔 으르렁
        if (d.rig && d.rig.marked) {
          var rt = m.state === 'roar' ? 1 : m.state === 'windup' ? 0.6 : ck >= 0 ? Math.min(1, ck * 1.6) : d.lungeK > 0 ? 0.8 : 0;
          if (m.won) rt = 1;
          d.roarK = (d.roarK || 0) + (rt - (d.roarK || 0)) * (1 - Math.exp(-dt * (rt > (d.roarK || 0) ? 12 : 5)));
          m.growlT = (m.growlT === undefined ? rr(2, 7) : m.growlT) - dt;
          if (m.growlT <= 0) m.growlT = rr(4, 9);
          d.growl = m.growlT < 0.7 && !frozen ? Math.sin(m.growlT / 0.7 * Math.PI) * 0.22 : 0;
        }
        // 걸음 박자 (2026-12-09): 보폭이 키에 묶여 있어서 화면 끝에서 달려 들어올 때(초당 3~4.5) 발 박자가 초당 5~9번 — 발이 떨리듯
        // 지나가 안 보였음. 빨리 갈수록 보폭을 늘려 박자는 초당 2.4번(보스 1.5번, 거미 3.5번)까지만
        var strideLen = Math.max(Math.max(0.22, d.h * (m.boss ? 0.6 : 0.48)), m.sp / (m.boss ? 1.5 : m.gait === 'skitter' ? 3.5 : 2.4));
        var P = { atk: m.atk, roar: d.roarK || 0, growl: d.growl || 0, distance: m.stun || m.pull !== undefined ? 0 : travel, strideLen: strideLen, heavy: m.boss, walk: frozen ? 0 : m.walk, speed: m.sp, stride: m.boss ? 0.42 : 0.22, air: m.y > 0.12, armL: -m.atk * 1.15, armR: m.atk * 0.3, hurt: m.hurt, cheer: m.cheer, stepRate: m.boss ? 0.65 : 1,
          flap: m.flyer ? 0.32 : m.boss ? 0.16 : 0.1, flapF: m.flyer ? 9 : 6, wingOpen: m.state === 'roar' ? 0.25 : 0, windup: m.state === 'windup' ? 1 : 0 };
        if (m.pull !== undefined) { P.cheer = 1; P.hurt = 0.8; }
        if (ck >= 0) { P.walk = 0; P.distance = 0; P.armL = -1.25 * Math.min(1, ck * 2); P.armR = 0.9 * Math.min(1, ck * 2); P.wingOpen = 0.3 * ck; }
        var stepped = d.puppet ? CW.expeditionPuppet.pose(m, frozen ? 0 : dt, cY, sY, SIN_T) : !frozen && animRig(g, dt, P);
        if (stepped && m.boss && !m.flyer) { shake(0.05); d.sq.v -= 1.3; if (hooks.step) hooks.step(new T.Vector3(m.x, 0.03, m.z), true); }
        else if (stepped && m.gait === 'stomp') { d.sq.v -= 1.5; if (hooks.step) hooks.step(new T.Vector3(m.x, 0.03, m.z), false); }
        if (frozen) { var fk = Math.pow(0.5, dt * 60); d.bend.v *= fk; d.sq.v *= fk; }
        m.freezeFace = m.face;
        // monsters also turn in one clean flip, and not more than a few times a second
        m.flipHold = (m.flipHold || 0) - dt;
        m.turnHold = (m.turnHold || 0) - dt;
        if (m.face !== d.face && m.flipHold <= 0) { d.face = m.face; m.flipHold = 0.3; d.sq.v -= m.boss ? 0.9 : 0.5; if (m.arrived && !floaty) m.turnHold = m.boss ? 0.3 : 0.12; }
        // (2026-12-10, 형: 무한의 탑 보스가 처음 등장할 때부터 찌그러져 나와) → 「아예 안 눌리게」: 보스는 눌림 0 (휨은 40%) — 걸음마다 키가 10%, 공격 준비 때 20% 줄고
        // 옆으로 넓어졌음. 자세한 큰 그림은 젤리처럼 눌리면 찌그러져 보임 (코스튬 입은 냥법사와 같은 까닭, 12/06)
        driveBillboard(g, frozen ? dt * 0.15 : dt, rest, d.face * (d.flip || 1), m.boss ? 0 : 1);   // (오른쪽을 보고 그려진 그림은 반대로 뒤집음)
        if (d.faceRig && !frozen) driveFace(m, dt);
        // 걸으며 출렁임 (2026-12-09): 그림을 통째로 들어 올리면 디딘 발까지 땅에서 떠서, 발은 바닥에 둔 채 발끝을 축으로 몸만 늘었다
        // (한 발 들고 지나갈 때) 줄었다(발이 닿을 때) 함. 다리 없는 그림은 더 크게 — 움츠렸다 늘어나며 나아감
        if (walker && !frozen && !m.boss) {   // (2026-12-10 「아예 안 눌리게」) 보스는 출렁임도 없음
          var sb = Math.sin(d.anim.ph); sb = (2 * sb * sb - 1) * d.anim.walk * (!gi.legs ? 0.05 : m.boss ? 0.022 : 0.03);
          d.u.uScale.value.x *= 1 - sb * 0.5; d.u.uScale.value.y *= 1 + sb;
        }
        stepSpring(m.kx, dt);
        var hover = m.flyer ? 0.4 + Math.sin(time * 2.4 + m.phase) * 0.12 : m.gait === 'float' ? 0.2 + Math.sin(time * 2.2 + m.phase) * 0.08 : 0;
        var bounce = m.y <= 0.01 && !walker ? Math.abs(Math.sin(d.anim.ph)) * (m.boss ? 0.035 : 0.035 + 0.06 * Math.min(1, m.sp / 3)) * d.anim.walk : 0;
        if (d.winged) hover += d.anim.flightLift || 0;
        if (d.puppet) {
          if (m.id === 'exmob-bat') hover += Math.cos(d.anim.t * 9.5) * 0.075;
          bounce = 0;  // The planted limb holds the floor; shift the torso above it.
          if (m.id === 'exmob-core') hover += Math.sin(d.anim.t * 2.8) * .07;
        }
        var lgx = 0, lgz = 0;
        if (d.lungeK > 0) { var lgd = Math.hypot(HB.x - m.x, HB.z - m.z) || 1; lgx = (HB.x - m.x) / lgd * d.lungeK; lgz = (HB.z - m.z) / lgd * d.lungeK; }
        // the shiver of a blow (hitMob's jolt): a few quick side-to-side jerks that die out in about 0.1 s
        var jit = 0; if (m.jolt > 0) { m.jolt = Math.max(0, m.jolt - dt); jit = Math.sin(m.jolt * 95) * (m.boss ? 0.05 : 0.1) * Math.min(1, m.jolt / 0.08); }
        g.position.set(m.x + lgx + (m.kx.x * 0.12 + jit) * cY, m.y + hover + bounce, m.z + lgz - (m.kx.x * 0.12 + jit) * sY);
        // the body rocks with the way it moves: waddlers sway from foot to foot, heavy ones lurch, gliders bank into their turns
        var gz = 0, wkA = d.anim.walk, phA = d.anim.ph, piv = 0;
        if (m.pull !== undefined) gz = Math.sin(time * 9 + m.phase) * 0.12;
        else {
          // 무게 옮기기 (2026-12-09, 형: 그림처럼 두 발이 붙어서 뒤뚱뒤뚱): 예전엔 발 가운데를 축으로 그림 전체를 좌우로 기울였음
          // (뒤뚱 ±10°·쿵쿵 ±4°·모두 ±2°, 폰에서 머리가 3~33px 흔들림) — 다리보다 기우는 게 먼저 보였음. 이제 걷는 관절 표시 그림은
          // 다리 있는 정면 그림만 디딘 발을 축으로 1.7~3°(든 발 쪽이 올라감), 옆모습·다리 없는 그림은 기울지 않음
          if (walker) {
            if (gi.front && gi.legs && sep) {
              var lf = Math.sin(phA), w0 = 1 - Math.max(0, lf), w1 = 1 - Math.max(0, -lf);
              gz = (sep > 0 ? 1 : -1) * (m.gait === 'waddle' ? 0.052 : m.gait === 'stomp' ? 0.04 : 0.03) * Math.min(1, Math.abs(sep) / 0.2) * lf * wkA;
              piv = ((gi.x0 - 0.5) * w0 + (gi.x1 - 0.5) * w1) / (w0 + w1) * d.aspect * d.h * d.face * (d.flip || 1) * wkA;
            }
            if (m.gait === 'skitter') gz += Math.sin(time * 34 + m.phase) * 0.02 * wkA;
          }
          else if (m.gait === 'waddle') gz = Math.sin(phA) * 0.17 * wkA;
          else if (m.gait === 'stomp') gz = Math.sin(phA) * 0.07 * wkA;
          else if (m.gait === 'skitter') gz = Math.sin(time * 34 + m.phase) * 0.05 * wkA;
          else if (m.gait === 'float') gz = -m.vx * 0.06 + Math.sin(time * 1.8 + m.phase) * 0.04;
          if (m.y > 0.2 && !m.boss) gz += -m.vy * 0.015 * d.face;
          gz += Math.max(-0.45, Math.min(0.45, m.tilt.x));
        }
        if (m.id === 'exmob-fox') gz += Math.sin(d.anim.ph) * d.anim.walk * 0.075;
        if (m.id === 'exmob-bat') gz += Math.sin(d.anim.t*2.3) * 0.11;
        if (!frozen && !d.expeditionMob) {
          var lean = m.flyer ? -.035 * scrX(m.vx,m.vz) : walker || d.motion === 'c01' || d.motion === 'b41' ? 0 : .038 * Math.sin(d.anim.ph-.32)*d.anim.walk;
          gz += lean + d.anim.brace * .045 * d.face;
          if (!m.flyer && m.gait !== 'hop') bounce *= .38;
          g.position.y = m.y + hover + bounce;
        }
        g.rotation.z = d.expeditionMob && !m.flyer ? gz * .35 : gz;
        // 디딘 발이 그 자리에 있도록 축을 발끝으로 옮김 (그룹은 발 가운데를 축으로 돎)
        if (piv) { var pc = piv * (1 - Math.cos(gz)); g.position.x += pc * cY; g.position.z -= pc * sY; g.position.y -= piv * Math.sin(gz); }
        d.shadow.position.y = 0.012 - g.position.y;
        // 땅에 붙은 그림자 (2026-12-06): 떠오르면 빨리 작아지고 옅어짐, 몸이 눌리면 옆으로 퍼짐 — 몸이 바닥을 딛고 있는 게 보이게
        var shy = Math.max(0, g.position.y), shs = Math.max(0.3, 1 - shy * 0.6), shw = 1 + Math.max(0, -d.sq.x) * 0.5;
        d.shadow.scale.set(shs * shw, shs, 1);
        if (!(d.printRole && desertLight.value) && !d.expeditionMob) d.shadow.material.opacity = 0.27 / (1 + shy * 2.5);
        if (d.expeditionMob) {
          const height = Math.max(0, g.position.y);
          const spread = 1.24 + Math.min(.24, height * .2);
          d.shadow.scale.set(spread, spread * .68, 1);
          d.shadow.material.opacity = .76 / (1 + height * 1.8);
        }
        m.freezeV += ((frozen ? 1 : 0) - m.freezeV) * Math.min(1, dt * 10);
        u.uFreeze.value = m.freezeV;
        u.uFlash.value = m.flash;
        if (m.flashHold > 0) m.flashHold -= dt; else m.flash = Math.max(0, m.flash - dt * (d.expeditionMob ? 3.2 : 5));
        u.uFlashCol.value.setHex(m.shocked > 0 && Math.random() < 0.3 ? 0xbfe6ff : 0xffffff);
        if (m.shocked > 0 && Math.random() < dt * 6) u.uFlash.value = Math.max(u.uFlash.value, 0.5);
        u.uLight.value.copy(lightAt(mobPos(m), tmpC));
        if (d.glow) d.glow.material.opacity = (m.regionBoss ? 0.6 : 0.35) + Math.sin(time * 3) * 0.15;
      });
      for (var i = dying.length - 1; i >= 0; i--) {
        var m = dying[i], g = m.group, dd = g.userData; m.deadT += dt; var k2 = m.deadT / m.deadLife, t = m.deadT;
        if (m.won) {
          // 이긴 보스: 숨 들이켜며 웅크림 → 크게 울음 → 뒤로 천천히 물러나며 흐려짐 (쓰러지는 모습·반짝이 없음)
          if (!m.roared && t > 0.35) { m.roared = true; dd.sq.v += 3.5; shake(0.3); if (hooks.roar) hooks.roar(m); }
          var wq = Math.max(0, Math.min(1, (t - m.fadeAt) / (m.deadLife - m.fadeAt))), wf = wq * wq * (3 - 2 * wq);
          driveBillboard(g, dt, { bend: 0, sq: t < 0.35 ? -0.14 * t / 0.35 : t < 1.2 ? 0.06 : 0 }, dd.face * (dd.flip || 1));
          if (dd.faceRig) driveFace(m, dt, 'won', t);
          if (!dd.puppet) animRig(g, dt, { cheer: t > 0.35 && t < 1.3 ? 1 : 0, walk: t > m.fadeAt ? 0.5 : 0, distance: t > m.fadeAt ? 0.5 * dt : 0, air: false });
          if (t > m.fadeAt) { m.x += m.fvx * dt; m.z += m.fvz * dt; }
          g.position.set(m.x, m.y, m.z);
          dd.u.uOpacity.value = 1 - wf; dd.u.uFlash.value = 0;
          dd.shadow.position.y = 0.012 - m.y; dd.shadow.material.opacity = 0.2 * (1 - wf);
          if (k2 >= 1) { mobGroup.remove(g); disposeGroup(g); dying.splice(i, 1); }
          continue;
        }
        var sp = Math.max(0, Math.min(1, (t - m.slumpAt) / m.slumpDur)), slump = 1 - Math.pow(1 - sp, 3), done = sp >= 1;
        var fq = Math.max(0, Math.min(1, (t - m.fadeAt) / (m.deadLife - m.fadeAt))), fade = fq * fq * (3 - 2 * fq);
        // the jolt, then the strength goes: knees give, the body sags toward the side it slumps to, head and arms hang
        var rest = t < m.slumpAt ? (m.big ? { bend: Math.sin(t * 40) * 0.05, sq: -0.2 } : { bend: m.away * 0.16, sq: 0.06 })
          : { bend: m.lean * 0.45 * slump, sq: done ? -0.26 : -0.2 * slump };
        driveBillboard(g, dt, rest, dd.face * (dd.flip || 1));
        if (dd.faceRig) driveFace(m, dt, 'down', t);
        if (!dd.puppet) animRig(g, dt, { hurt: 1, cheer: 0, air: m.y > 0.05, walk: 0 });
        // a step back, not a flight: the shove dies away over the ground
        var fr = Math.max(0, 1 - dt * 7); m.fvx *= fr; m.fvz *= fr;
        m.x += m.fvx * dt; m.z += m.fvz * dt; m.y += m.fvy * dt; m.fvy -= 15 * dt;
        if (m.y < 0) { m.y = 0; if (!m.bounced && m.fvy < -1.5) { m.bounced = true; m.fvy = -m.fvy * 0.2; } else m.fvy = 0; }
        // a shudder right after the hit (a boss trembles on its knees), then it slumps over a little, easing to a stop
        var shud = t < m.slumpAt ? Math.sin(t * (m.big ? 46 : 58)) * (m.big ? 0.045 : 0.08) * (1 - t / m.slumpAt) : 0;
        // (2026-12-08 타격감) the body also jerks side to side as the blow lands, not only rocks
        var djit = t < m.slumpAt && !m.big ? Math.sin(t * 95) * 0.1 * (1 - t / m.slumpAt) : 0;
        g.position.set(m.x + djit * cY, m.y, m.z - djit * sY); g.rotation.z = m.rot0 + m.lean * slump + shud;
        if (done && !m.thud) { m.thud = true; dd.sq.v -= m.big ? 1.4 : 0.8; if (m.big) shake(0.12); }
        // fading while the sparkles rise: soft and see-through, sinking a little into the ground (no burnt edge)
        // (2026-12-08, 형: 더 세게) the body puffs out for an instant as the blow lands, then gives way
        var pop = !m.big && t < 0.12 ? 1 - t / 0.12 : 0;
        g.scale.set(1 + slump * 0.05 + fade * 0.05 + 0.2 * pop, 1 - slump * 0.12 - fade * 0.2 + 0.08 * pop, 1);
        dd.u.uDissolve.value = 0;
        dd.u.uOpacity.value = 1 - fade;
        // white as it is struck: held full a moment, then fading (it was 0.8 fading in 0.13 s — hardly a frame or two on a phone)
        dd.u.uFlash.value = t < 0.09 ? 1 : Math.max(0, 1 - (t - 0.09) * 4);
        dd.shadow.position.y = 0.012 - m.y; dd.shadow.material.opacity = 0.2 * (1 - fade);
        if (k2 >= 1) { mobGroup.remove(g); disposeGroup(g); dying.splice(i, 1); }
      }
      if (minions) minions.update(dt);
      lights.forEach(function (L) { L.t += dt; }); while (lights.length && lights[0].t >= lights[0].life) lights.shift();
      if (painted) painted.update(dt, vh * renderer.getPixelRatio());
      if (snow) snow.update(time, vh * renderer.getPixelRatio());
      // numbers
      pool.forEach(function (s) {
        if (!s.live) return; s.t += rdt; var dur = s.crit ? 1.05 + 0.15 * (s.tier || 0) : 0.8, k = s.t / dur;
        if (k >= 1) { s.live = false; s.alpha = 0; s.el.style.opacity = 0; s.el.style.display = 'none'; return; }
        // Intermediate simulation steps have no visible frame.
        if (drawNumbers === false) return;
        var pop = s.crit ? (k < 0.12 ? 0.3 + k / 0.12 * 1.2 : k < 0.24 ? 1.5 - (k - 0.12) / 0.12 * 0.4 : 1.1) : (k < 0.1 ? 0.5 + k / 0.1 * 0.7 : 1.2 - Math.min(0.2, k - 0.1));
        var rise = s.crit ? k * 38 : (k * 52 - k * k * 10), side = s.crit ? Math.sin(k * 40) * 3 * (1 - k) : s.dir * k * 14;
        var alpha = (k > 0.72 ? (1 - k) / 0.28 : 1) * dmgAlpha;
        if (s.alpha !== alpha) { s.alpha = alpha; s.el.style.opacity = alpha; }
        var transform = 'translate(' + (s.x + side * dmgSize) + 'px,' + (s.y - rise * dmgSize) + 'px) translate(-50%,-50%) scale(' + pop * dmgSize + ')';
        if (s.transform !== transform) { s.transform = transform; s.el.style.transform = transform; }
      });
      // camera: smooth trauma shake, punch zoom, slow drift
      trauma = Math.max(0, trauma - rdt * 1.25);
      var tq = trauma * trauma, st = time * 1.0 + performance.now() * 0.001;
      var sx = (Math.sin(st * 37.1) + Math.sin(st * 23.7 + 1.3) * 0.6) * 0.3 * tq, sy = (Math.sin(st * 41.3 + 2.1) + Math.sin(st * 29.9) * 0.6) * 0.26 * tq;
      punchV += (-punch * 140 - punchV * 16) * rdt; punch += punchV * rdt;
      kick.multiplyScalar(Math.max(0, 1 - rdt * 7));
      if (Math.abs(viewShift - viewShiftT) > 0.001) { viewShift += (viewShiftT - viewShift) * Math.min(1, rdt * 9); applyShift(); }
      // the picture moves up with the ground when a menu sheet pushes the view up
      // the region's painted backdrop stays on the screen however the camera is turned (the user, 2026-11-17: 돌려도 정면
      // 배경이 똑같이) — the camera keeps its height and lean, so from any side it is the same field seen the same way;
      // only the fight on it turns. Zooming in makes the picture bigger with the fight; zooming out leaves it filling the screen
      var bgY = shiftX ? 0 : -Math.round(viewShift * cssH), bgX = shiftX ? -Math.round(viewShift * cssW) : 0, bgS = Math.round(1000 / Math.min(1, orb.zoom)) / 1000, bgK = bgX + '|' + bgY + '|' + bgS;
      if (bgK !== bgEl._k) { bgEl._k = bgK; bgEl.style.transform = (bgX ? 'translateX(' + bgX + 'px)' : '') + (bgY ? ' translateY(' + bgY + 'px)' : '') + (bgS !== 1 ? ' scale(' + bgS + ')' : ''); }
      // (sideways the camera stays put: the lane is laid out on the screen, the wizard at its left)
      if (pcArena) {
        // (넓은 시야 2026-12-08) PC: the wide view needs to follow the wizard less, and softly — a damped spring that sets
        // off slowly and settles without a jolt (the plain catch-up started at full speed the moment the wizard moved)
        var pdt = Math.min(rdt, 0.05), PW = 2.1, ptx = HB.x * 0.2 - pan.x, ptz = HB.z * 0.14 - pan.z;
        pan.vx += (ptx * PW * PW - pan.vx * 2 * PW) * pdt; pan.vz += (ptz * PW * PW - pan.vz * 2 * PW) * pdt;
        pan.x += pan.vx * pdt; pan.z += pan.vz * pdt;
      } else { var fk = Math.min(1, rdt * 2.2); pan.x += ((laneActive ? 0 : HB.x * 0.3) - pan.x) * fk; pan.z += ((laneActive ? 0 : HB.z * 0.22) - pan.z) * fk; pan.vx = pan.vz = 0; }
      // the usual view (kept for where monsters may go), then the one turned and zoomed by hand; the shake and the slow
      // drift go along the screen's left/right, whichever way the camera looks. The usual view is the usual turn (a
      // quarter in the sideways side view) at the usual lean
      var hP = pitchNow(), hYw = homeYaw(), hzz = CAM_D * Math.cos(hP);
      homeCam.position.set(lookAt.x + pan.x + hzz * Math.sin(hYw), lookAt.y + CAM_D * Math.sin(hP), lookAt.z + pan.z + hzz * Math.cos(hYw)); homeCam.lookAt(lookAt.x + pan.x, lookAt.y, lookAt.z + pan.z);
      homeCam.updateMatrixWorld(); homeInv.copy(homeCam.matrixWorld).invert();
      homeCam.fov = (centeredHunt ? fieldFov : baseFov) * (1 - Math.max(-0.2, Math.min(0.2, punch))); homeCam.aspect = fieldAspect;
      if (!centeredHunt && camera.view && camera.view.enabled) homeCam.setViewOffset(camera.view.fullWidth, camera.view.fullHeight, camera.view.offsetX, camera.view.offsetY, camera.view.width, camera.view.height); else homeCam.clearViewOffset();
      homeCam.updateProjectionMatrix();
      var hz = CAM_D * Math.cos(hP), hy = CAM_D * Math.sin(hP), dr = sx + Math.sin(time * 0.35) * 0.06;
      camera.position.set(lookAt.x + pan.x + hz * sY + dr * cY + kick.x, lookAt.y + hy + sy + kick.y + Math.sin(time * 0.5) * 0.03, lookAt.z + pan.z + hz * cY - dr * sY + kick.z);
      camera.lookAt(lookAt.x + pan.x + sx * 0.3 * cY, lookAt.y + sy * 0.3, lookAt.z + pan.z - sx * 0.3 * sY);
      camera.rotation.z += (Math.sin(st * 19.3) * 0.012) * tq;
      orbFit(rdt);
      var zk = orb.zoom * fitK, zFov = zk === 1 ? baseFov : 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) * zk) * 180 / Math.PI;
      camera.fov = zFov * (1 - Math.max(-0.2, Math.min(0.2, punch))); camera.updateProjectionMatrix();
      flashEl.style.opacity = flashA; flashA = Math.max(0, flashA - rdt * 2.8);
      if (dimT > 0) { dimT -= rdt; dimA += (dimTarget - dimA) * Math.min(1, rdt * 9); } else { dimTarget = 0; dimA += (0 - dimA) * Math.min(1, rdt * 4); }
      dimMat.uniforms.uDim.value = dimA; dimMesh.visible = dimA > 0.01;
    }
    // Turned, the field is long across the screen (seen from the side it is twice as deep as it is wide), so monsters at
    // its ends walked off the screen (2026-11-17). The lens opens just enough to keep the wizard and every monster on it,
    // clear of the top bar, the skill bar and the buttons at the side — quickly when one would leave, slowly back. From
    // the front nothing changes (fitK 1: the usual view already keeps them inside).
    var fitK = 1, fitInv = new T.Matrix4(), fitP = new T.Vector3();
    function orbFit(rdt) {
      var want = 1;
      var turned = orb.yaw !== homeYaw();
      if (turned || centeredHunt) {
        camera.updateMatrixWorld(); fitInv.copy(camera.matrixWorld).invert();
        var tn = Math.tan(baseFov * Math.PI / 360), tx = tn * (camera.aspect || 1);
        var see = function (x, z, height, topLimit) {
          fitP.set(x, height, z).applyMatrix4(fitInv); var d = -fitP.z; if (d < 0.5) return;
          var nx = fitP.x / d / tx, ny = fitP.y / d / tn;
          want = Math.max(want, Math.abs(nx) / 0.8, ny / (topLimit || 0.72), -ny / 0.6);
        };
        see(HB.x, HB.z, MID_Y);
        // (one still coming in from beyond the edge is not waited for)
        for (var i = 0; i < mobs.length; i++) {
          var m = mobs[i];
          if (m.arrived && turned) see(m.x, m.z, MID_Y);
          if (centeredHunt && m.boss && m.alive) {
            // Frame the landing spot before the boss arrives, leaving room for the stage and health bars.
            var bx = m.arrived ? m.x : m.tx, bz = m.arrived ? m.z : m.tz;
            var head = m.group.userData.h, lean = -head * SIN_T;
            see(bx + lean * sY, bz + lean * cY, head * COS_T + m.y, 0.48);
            see(bx, bz, 0);
          }
        }
        want = Math.min(centeredHunt ? 2 : 1.6, want);
      }
      fitK += (want - fitK) * Math.min(1, rdt * (want > fitK ? 5 : 1.2)); if (Math.abs(fitK - want) < 0.0005) fitK = want;
    }
    // ---------- bending the picture around a black hole ----------
    // While a lens is open the scene is drawn into a texture first and then onto the screen through a pass that pulls
    // the picture round the hole (and lets a ripple of bent space run out). With no lens open nothing changes.
    // A lens is { pos (world), r (radius of the hole, world), k (how hard it bends, 0..1), wr (ripple radius, world),
    // wa (ripple strength) }; set lens.dead = true (or call lens(null) to drop them all) when it is over.
    var lenses = [], lensRT = null, lensMat = null, lensScene = null, lensCam = null, lensBuf = new T.Vector2(), lp = new T.Vector3(), lq = new T.Vector3(), camRight = new T.Vector3();
    var LENS_FS = 'uniform sampler2D tDiffuse;uniform vec2 uC[2];uniform vec4 uP[2];uniform float uAspect;varying vec2 vUv;\n' +
      'void main(){vec2 uv=vUv;\n' +
      // nothing is pulled in from beyond the edge of the screen (that would smear the border)
      ' float edge=smoothstep(0.0,0.12,min(min(vUv.x,1.0-vUv.x),min(vUv.y,1.0-vUv.y)));\n' +
      ' for(int i=0;i<2;i++){vec4 P=uP[i];if(P.y<=0.0&&P.w<=0.0)continue;\n' +
      '  vec2 d=uv-uC[i];d.x*=uAspect;float r=length(d)+1e-5;vec2 n=d/r;float R=P.x;\n' +
      // outside the hole the picture is taken from further out and turned a little: space is pulled in and round
      '  float k=P.y*smoothstep(R*0.95,R*1.35,r)*edge;float bend=k*R*R/r;float sw=k*0.8*exp(-(r-R)/(R*1.8));\n' +
      '  float ca=cos(sw),sa=sin(sw);vec2 rn=vec2(n.x*ca-n.y*sa,n.x*sa+n.y*ca);vec2 off=rn*(r+bend)-d;\n' +
      '  if(P.w>0.0){float x=(r-P.z)/max(0.02,R*0.6);off+=n*P.w*edge*exp(-x*x)*(-x);}\n' +
      '  off.x/=uAspect;uv+=off;}\n' +
      ' gl_FragColor=texture2D(tDiffuse,clamp(uv,0.0,1.0));}';
    function lens(o) {
      if (o === null) { lenses.length = 0; return; }
      if (lenses.indexOf(o) < 0) { lenses.push(o); if (lenses.length > 2) lenses.shift(); }
    }
    // build the bending pass's program while the game loads (the texture itself is made the first time it is needed)
    function warmLens() { lensMatReady(); renderer.compile(lensScene, lensCam); }
    // 셰이더 나눠 만들기 (2026-12-08): the programs for the given objects are built a few at a time, with the game's frames
    // going on between (renderer.compile on the whole scene at once stopped the opening screen 4-6 s on a 4×-slowed phone
    // emulation). Each object is compiled with this scene's fog and lights as they are now (a stand-in scene that only
    // holds that object: three r128 compiles a non-Scene with no fog, hence isScene), so the programs are the ones the
    // scene draws with. An object already taken out of the scene still gets its program (it stays for the next copy).
    var compileQ = [], compileOn = false;
    function compileSoon(objs) {
      if (!renderer || !renderer.compile) return;
      var lights = []; scene.traverseVisible(function (o) { if (o.isLight) lights.push(o); });
      var stand = { isScene: true, fog: scene.fog, environment: scene.environment || null, overrideMaterial: null, one: null,
        traverseVisible: function (cb) { lights.forEach(cb); }, traverse: function (cb) { cb(stand.one); } };
      objs.forEach(function (o) { if (o && o.material) compileQ.push([stand, o]); });
      if (!compileOn) { compileOn = true; setTimeout(compileSlice, 0); }
    }
    // (2026-12-10, 형: 처음 열 때 몬스터 얼굴 셰이더 미리 만드는 동안 0.3초씩 멈춤 → 고쳐) renderer.compile asks the driver to
    // build a program and then, in the same call, asks whether it is done (the link check, then the list of its uniforms)
    // — the game waited there 50-470 ms a program, about 85 stops over the ~170 programs built after the game opened.
    // Now each one is built in two steps: the first starts the build and stops before those questions (NOT_READY); the
    // game goes on drawing while the driver builds it on its own (KHR_parallel_shader_compile says when it is done; where
    // that is missing, it is asked after WAIT_MS, by then mostly done); the second step finishes it in a moment.
    var NOT_READY = {}, PAR = null, IN_FLIGHT = 6, WAIT_MS = 400, GIVE_UP_MS = 4000;
    function compileJob(job, gl) {
      var gp = gl.getProgramParameter, dbg = renderer.debug.checkShaderErrors, started = null;
      if (!job.prog) {
        renderer.debug.checkShaderErrors = false;   // (three's link check right after starting the build: the wait)
        gl.getProgramParameter = function (p, n) {
          if (n === 35718 && !started && !(PAR && gp.call(gl, p, PAR.COMPLETION_STATUS_KHR))) { started = p; throw NOT_READY; }   // 35718: ACTIVE_UNIFORMS
          return gp.call(gl, p, n);
        };
      }
      job[0].one = job[1];
      try { renderer.compile(job[0], camera); } catch (e) { if (e !== NOT_READY) started = null; }
      finally { gl.getProgramParameter = gp; renderer.debug.checkShaderErrors = dbg; job[0].one = null; }
      if (started) { job.prog = started; job.at = performance.now(); return false; }
      // finished: the link check three skipped in the first step (35714: LINK_STATUS)
      if (job.prog && gl.getProgramParameter(job.prog, 35714) === false) console.error('THREE.WebGLProgram: shader error (compileSoon)', gl.getProgramInfoLog(job.prog));
      return true;
    }
    function compileSlice() {
      var gl = renderer.getContext(), t0 = performance.now(), waiting = [];
      if (PAR === null) PAR = gl.getExtension('KHR_parallel_shader_compile') || false;
      while (compileQ.length && performance.now() - t0 < 10) {
        var job = compileQ.shift(), now = performance.now();
        if (job.prog) {
          if (!gl.isProgram(job.prog)) continue;   // its material was let go meanwhile: nothing to finish
          var done = PAR ? gl.getProgramParameter(job.prog, PAR.COMPLETION_STATUS_KHR) : now - job.at >= WAIT_MS;
          if (!done && now - job.at < GIVE_UP_MS) { waiting.push(job); continue; }
        } else if (waiting.length >= IN_FLIGHT) { compileQ.unshift(job); break; }   // a few at a time in the driver
        if (!compileJob(job, gl)) waiting.push(job);
      }
      compileQ = waiting.concat(compileQ);
      if (compileQ.length) setTimeout(compileSlice, waiting.length && waiting.length === compileQ.length ? 30 : 20); else compileOn = false;
    }
    function lensMatReady() {
      if (lensMat) return;
      lensMat = new T.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uC: { value: [new T.Vector2(), new T.Vector2()] }, uP: { value: [new T.Vector4(), new T.Vector4()] }, uAspect: { value: 1 } },
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}', fragmentShader: LENS_FS, depthTest: false, depthWrite: false });
      lensScene = new T.Scene(); var q = new T.Mesh(new T.PlaneGeometry(2, 2), lensMat); q.frustumCulled = false; lensScene.add(q);
      lensCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    function lensReady() {
      lensMatReady();
      renderer.getDrawingBufferSize(lensBuf);
      var w = Math.max(1, lensBuf.x | 0), h = Math.max(1, lensBuf.y | 0);
      if (!lensRT || lensRT.width !== w || lensRT.height !== h) {
        if (lensRT) lensRT.dispose();
        var RT = renderer.capabilities.isWebGL2 && T.WebGLMultisampleRenderTarget ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget;
        lensRT = new RT(w, h, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat });
        // the scene is written into the texture exactly as it would be onto the screen, so it looks the same
        if (T.sRGBEncoding) lensRT.texture.encoding = T.sRGBEncoding;
      }
    }
    function render() {
      for (var i = lenses.length - 1; i >= 0; i--) if (lenses[i].dead) lenses.splice(i, 1);
      var on = lenses.filter(function (L) { return L.k > 0.001 || L.wa > 0.001; });
      if (!on.length) { renderer.render(scene, camera); return; }
      lensReady(); camera.updateMatrixWorld(); camRight.setFromMatrixColumn(camera.matrixWorld, 0);
      var u = lensMat.uniforms, asp = camera.aspect || 1;
      u.uAspect.value = asp;
      for (var j = 0; j < 2; j++) {
        var L = on[j];
        if (!L) { u.uP.value[j].set(0, 0, 0, 0); continue; }
        lp.copy(L.pos).project(camera); lq.copy(L.pos).addScaledVector(camRight, 1).project(camera);
        var unit = Math.abs(lq.x - lp.x) * 0.5 * asp;   // one world unit, in screen heights
        u.uC.value[j].set((lp.x + 1) / 2, (lp.y + 1) / 2);
        u.uP.value[j].set(Math.max(0.001, L.r * unit), L.k || 0, (L.wr || 0) * unit, L.wa || 0);
      }
      renderer.setRenderTarget(lensRT); renderer.render(scene, camera); renderer.setRenderTarget(null);
      u.tDiffuse.value = lensRT.texture; renderer.render(lensScene, lensCam);
    }
    function setPixel(v) { pixel = !!v; size(); }
    function setQuality(q, lite) { quality = q; phoneLite = !!lite; size(); }
    size();
    return {
      pointOn: pointOn,   // (점검 도구 dev/gait-sheet.cjs: 그림 위 한 점이 지금 어디 있는지)
      THREE: T, scene: scene, camera: camera, renderer: renderer, fxGroup: fxGroup, desertLight: desertLight, glow: GLOW, hooks: hooks,
      size: size, setRegion: setRegion, setHero: setHero, setHeroTexture: setHeroTexture, setHeroViews: setHeroViews, setHeroFrames: setHeroFrames, setCostumeFx: setCostumeFx, heroTip: heroTip, heroActPic: heroActPic, heroPart: function (u, v, staff, toward) { return hero ? heroPart(u, v, staff, toward) : heroCenter(); }, heroFront: function (sec) { frontT = Math.max(0, sec || 0); if (hero) hero.userData.sq.v -= 0.5; }, heroShadow: function (on) { if (hero) hero.userData.shadow.visible = !!on; }, heroPaw: heroPaw, heroCenter: heroCenter, heroPose: heroPose, heroBeatAt: function () { return beatT; }, heroGlow: heroGlowPulse, ghost: ghost,
      castPulse: function () { heroGlow = 1; }, heroState: function () { return HB; }, heroFaceTo: heroFaceTo, heroCheer: heroCheer, heroHurt: heroHurt, heroAvoid: heroAvoid, bossWindup: bossWindup, heroDown: heroDown, heroRevive: heroRevive, bossVictory: bossVictory, mobFace: mobFace, faceMoods: function () { return Object.keys(FACE_MOODS); }, setViewShift: setViewShift, setLandView: setLandView, landView: function () { return pcArena ? 'pc' : landView; }, pcArena: function () { return pcArena; },
      // (PC판 3단계) how many times a phone's field the ground is across on the computer's wide stage — 1 everywhere else
      fieldFX: function () { return pcArena ? PC_FX : 1; },
      minions: minions, spawnMob: spawnMob, hitMob: hitMob, killMob: killMob, dismissMob: dismissMob, clearMobs: clearMobs, mobs: function () { return mobs; }, groundNdc: function () { return GR.ndc; }, mobPos: mobPos, mobTop: mobTop, mobBar: mobBar, inView: inView,
      addMate: addMate, heroPos: heroPos, downMob: downMob, resizeMob: resizeMob, homeYaw: homeYaw, laneSpot: laneSpot,   // 월드 보스 동료·처치됨 (js/wboss-mates.js, js/main.js); the camera's usual turn
      setTierAura: setTierAura, setDamageHidden: setDamageHidden, damageText: damageText, screenPos: screenPos, flash: flash, dim: dim, shake: shake, punch: camPunch, light: light,
      hitStop: hitStop, slowmo: slowmo, climax: climax, scaleDt: scaleDt, update: update, render: render, lens: lens, warmLens: warmLens, compileSoon: compileSoon, compilePending: function () { return compileQ.length; },
      scrX: function (dx, dz) { return scrX(dx, dz); },
      // a step u across the screen (+ right) and w toward the camera, as a step on the field
      fromScreen: function (u, w) { return { x: u * cY + w * sY, z: -u * sY + w * cY }; },
      camView: function () { return { yaw: orb.yaw, zoom: orb.zoom, fit: fitK, idle: orb.idle, fingers: orb.n }; },
      setPixel: setPixel, setShake: setShake, setDamageStyle: setDamageStyle, setQuality: setQuality, getQuality: function () { return quality; }, topRatio: topRatio,
      setSnow: setSnow, snowCount: function () { return snow ? snow.count() : 0; }
    };
  }
  CW.createScene = createScene;
})(this);

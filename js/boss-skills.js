// 보스 스킬 (2026-12-05, 형: 보스마다 스킬을 써서 — 던전 보스·월드 보스도, 보스마다 다 다르게).
// 냥법사 체력(economy stats().hpMax)은 보스전에서만 깎인다. 보스는 몇 초마다 자기 스킬을 쓴다: 바닥에 빨간 예고가
// 먼저 깔리고(warn 초) 그 자리가 터진다. 냥법사가 예고 안에 서 있으면 맞는다 (지금은 피하는 조작이 없어 늘 맞는 몫만 hit).
// 이 파일은 그림 없이 돌아간다(시험·시뮬): 스킬 표, 모양(예고 자리), 피해 크기. 그림은 js/fx-boss.js, 싸움은 js/main.js.
(function (root, factory) {
  var m = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = m;
  else { root.CW = root.CW || {}; Object.assign(root.CW, m); }
})(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  function dep(file) { return isNode ? require('./' + file + '.js') : root.CW; }
  var DATA = dep('data').DATA;

  // ---------- 보스마다 스킬 ----------
  // 그림 번호|스킬 이름|모양|기운|색 — 지역 보스(*)와 월드 보스는 둘째 스킬(|이름|모양)도.
  // 모양: slam 발밑 쾅 · rain 쏟아짐 · chase 세 번 쫓아옴 · line 돌진·광선 · cross 십자 · star 다섯 줄기 · ring 퍼지는 고리 ·
  // ring2 겹고리 · fan 부채꼴 숨결 · spiral 소용돌이 · pool 남는 장판 · rows 줄줄이 기둥 · combo 연타 · meteor 큰 낙하
  // 기운(fx-boss.js 의 입자 모양): petal thorn sting leaf feather wind fire ice crystal poison gold sand water bubble ink
  // star moon sun shadow bolt gear ghost rock light cloud rainbow paper chain time blood
  // 색 (2026-12-09, 형: 색깔이 잘 안 보이는 것): 지역 바탕과 같은 색 계열이라 묻히던 27개는 비켜난 색으로 바꿈(b41 b43 b23 b49 b14 b48 b76
  // b03 b47 b20 b99 b46 b24 b37 b51 b61 b08 b70 b19 b45 b38 b78 b09 b127 b128 b129 b88). 흰색·회색이던 구름 거인 양·신들의 왕·돌다리
  // 골렘은 예전 그림 코드가 색조 없는 색을 빨강으로 칠해 분홍·빨강으로 나왔는데, 형이 그게 더 잘 보이고 좋았다고 해서 그 색으로 정함
  var TABLE = [
    // 꽃밭
    'b22|가시 장미 폭풍|spiral|petal|ff5d8f', 'b41|가시덤불 내려찍기|slam|thorn|d2561e', 'b44|여왕의 독침 세례|rain|sting|ffc21a',
    'b43|정령의 숲 고리|ring|leaf|12c8b4', 'b67|오팔 부리 찌르기|line|crystal|9ff0ff', 'b54|구름요새 급강하|meteor|feather|d8e6ff',
    'b01*|불독 몸통 박치기|line|rock|c48a4a|이빨 연타|combo',
    // 버섯 숲
    'b42|포자 장판|pool|poison|b07ad8', 'b23|세 머리 독숨|fan|poison|ff3ab0', 'b21|비취 똬리 조이기|ring2|crystal|3fc48a',
    'b28|탐욕의 금화 비|rain|gold|ffd84a', 'b66|가시철갑 돌진|chase|thorn|a86a3a', 'b63|망각의 등껍질 쿵|slam|rock|6a8a7a',
    'b02*|박쥐 떼 습격|star|shadow|6a3a9a|핏빛 초음파|ring',
    // 사막
    'b49|전갈 꼬리 세 번 찌르기|chase|sting|d81e48', 'b14|황금 독니 뱉기|fan|gold|6ad81e', 'b13|번개 뿔 돌진|line|bolt|bfe0ff',
    'b48|심판의 저울 낙인|cross|sun|a050ff', 'b57|붉은보석 수수께끼|star|crystal|ff4d6d', 'b76|태엽 지네 줄달음|rows|gear|3ab8e0',
    'b03*|모래 폭풍 날갯짓|fan|sand|b8401a|하늘에서 낚아채기|meteor',
    // 얼음 동굴
    'b25|얼음 송곳니 내려찍기|slam|ice|bfefff', 'b47|수정 파편 비|rain|crystal|8a4aff', 'b32|서리 땅울림|ring2|ice|dff4ff',
    'b20|수정 드래곤 숨결|fan|crystal|3a5aff', 'b59|북극성 별빛 화살|rows|star|e6f0ff', 'b71|얼음정원 낫 베기|cross|ice|8fe0d8',
    'b04*|눈보라 늑대 질주|chase|ice|cfe6ff|설원의 울부짖음|ring',
    // 화산
    'b27|도깨비 방망이 연타|combo|fire|ff6a2b', 'b18|번개 악어 턱 물기|slam|bolt|9fd0ff', 'b31|불사조 깃털 비|rain|feather|ff9a3a',
    'b50|용암 분출|pool|fire|ff4a1a', 'b69|불꽃심장 폭발|ring|fire|ffb04a', 'b68|종말의 성가|ring2|sun|ffe08a',
    'b05*|불꽃 도마뱀 꼬리 휘두르기|fan|fire|ff7a2a|용암 운석|meteor',
    // 별빛 호수
    'b17|해마 물기둥|rows|water|7fd8ff', 'b26|유령 해적 포격|rain|ghost|a8b8d8', 'b16|왕관 아귀 등불 유혹|chase|light|fff0a0',
    'b35|진주 거북 껍질 회전|ring|bubble|f0e8ff', 'b34|심연 문어 먹물 촉수|star|ink|3a2a6a', 'b53|심해등불 고래 물대포|line|water|4fa8ff',
    'b06*|악어 소용돌이|spiral|water|3f9fd8|호수 늪 장판|pool',
    // 달의 정원
    'b15|판다 장군 대나무 창|cross|leaf|7ac84a', 'b30|진주 용 구슬 낙하|meteor|bubble|f8f0ff', 'b29|거울 가면 반사광|star|light|e8e8ff',
    'b36|달빛 깃털 화살|rain|moon|d8d8ff', 'b56|월식 그림자 고리|ring2|shadow|5a4a8a', 'b65|황혼 달팽이 점액 길|pool|poison|c89a6a',
    'b07*|공포의 눈빛|fan|shadow|7a5aaa|부엉이 급강하|chase',
    // 태양 신전
    'b12|태엽 공작 깃털 부채|fan|gear|5fd1c8', 'b46|미믹 보물 덥석|slam|gold|c83aff', 'b24|파라오 풍뎅이 모래 굴리기|line|sand|1ab89a',
    'b37|태양 사자 포효|ring|sun|ff4a1a', 'b51|천문시계 바늘|cross|time|3a6aff', 'b61|킹크랩 집게 연타|combo|water|e82a2a',
    'b08*|하이에나 황금 웃음|spiral|gold|9a3aff|태양 창 세례|rows',
    // 은하
    'b19|별자리 양 별똥 비|rain|star|ffc21a', 'b45|수정 거미줄|star|crystal|2ad8ff', 'b33|잿빛 늑대 그림자 습격|chase|shadow|8a8a9a',
    'b38|우주 나가 은하 고리|ring2|star|ff3ac8', 'b74|별먹는아귀 블랙홀|pool|shadow|4a2a8a', 'b78|폭풍비늘 해일|rows|water|1ae0d0',
    'b09*|우주 뱀 똬리 혜성|meteor|star|ff8a2a|은하수 숨결|fan',
    // 마왕성
    'b11|사슬 마도서 결박|cross|chain|b0a0c8', 'b39|흡혈 박쥐 핏빛 날개|fan|blood|d82a4a', 'b40|어둠 기사 대검 베기|line|shadow|4a3a6a',
    'b55|거울미궁 미로 광선|rows|light|d8d0ff', 'b75|대왕오징어 먹물 폭발|ring|ink|2a1a4a', 'b80|공허사서 금서 낙하|rain|paper|e8dcc0',
    'b10*|늑대 왕 달빛 울음|ring2|moon|e6e6ff|왕의 발톱 연타|combo',
    // 하늘 세계·후반에만 나오는 보스
    'b77|바늘왕 실 꿰매기|chase|thorn|ff9ad8', 'b52|흑장미 사슴 뿔 돌진|line|petal|8a1a3a', 'b79|흑오팔 코뿔소 땅 가르기|cross|rock|3a4a5a',
    'b62|유리장막 촉수 비|rain|bubble|b8f0ff', 'b58|폭풍연 회오리|spiral|wind|a8e0ff', 'b60|그림자산호 여섯 목|star|shadow|6a3a6a',
    'b72|밤바다 진주 폭탄|meteor|bubble|e0e8ff', 'b73|새벽 유니콘 뿔빛|line|rainbow|ffd8f0', 'b70|심판의 독수리 창|rows|sun|2aa8ff',
    'b64|바실리스크 석화 눈빛|fan|crystal|9ad8a0',
    // 구름 언덕
    'b91|양털 구름 덮치기|slam|cloud|f4f8ff', 'b92|구름 토끼 깡충 연타|combo|cloud|e8f0ff', 'b93|하늘 그리핀 바람 발톱|cross|wind|bfe6ff',
    'b94|바람개비 회전 칼날|spiral|wind|9fd8ff', 'b95|솜사탕 달콤 장판|pool|cloud|ffc8e8',
    'b81*|구름 거인 양 하늘 밟기|meteor|cloud|f0506e|양털 폭풍|ring2',
    // 무지개 폭포
    'b96|무지개 물고기 물방울 비|rain|rainbow|8ae0ff', 'b97|수정 개구리 혓바닥|line|crystal|8affc8', 'b98|무지개 뱀 일곱 빛|star|rainbow|ff9af0',
    'b99|폭포 수달 물살 타기|chase|water|10e0c0', 'b100|진주 조개 입 다물기|ring|bubble|fff0f8',
    'b82*|무지개 용 오색 숨결|fan|rainbow|ffb0ff|무지개 다리 낙하|rows',
    // 회오리 협곡
    'b101|회오리 군주 돌개바람|spiral|wind|c8f0ff', 'b102|바람 여우 꼬리 베기|fan|wind|ffd0a0', 'b103|떠돌이 골렘 바위 던지기|meteor|rock|9a8a7a',
    'b104|깃털 매 깃털 칼날|rows|feather|e0d0b0', 'b105|돌풍 늑대 바람 질주|chase|wind|b0d8ff',
    'b83*|폭풍 그리핀 번개 발톱|cross|bolt|d0e8ff|폭풍 눈|ring',
    // 천둥 고원
    'b106|번개 양 정전기 방출|ring|bolt|fff0a0', 'b107|천둥 북 연타|combo|bolt|ffd06a', 'b108|구름 고래 소나기|rain|water|9fc8ff',
    'b109|폭풍 늑대 번개 송곳니|line|bolt|e0f0ff', 'b110|번개 거미 전기 그물|star|bolt|c8e8ff',
    'b84*|천둥 신수 낙뢰|meteor|bolt|ffffaa|천둥 고리|ring2',
    // 금서 도서관
    'b111|금서 대장 책장 넘기기|rows|paper|f0e0c0', 'b112|잉크 슬라임 번짐|pool|ink|3a3a7a', 'b113|양초 유령 촛농|rain|ghost|ffe0a0',
    'b114|대도서관 부엉이 눈빛 낙인|cross|light|fff0c0', 'b115|고블린 대마법 폭발|ring|star|c89aff',
    'b85*|금지된 주문|spiral|ink|7a4aff|마도사의 광선|line',
    // 태엽 공방
    'b116|태엽 쥐 떼 질주|chase|gear|c8a878', 'b117|톱니 거미 톱날|star|gear|a8a8b8', 'b118|모래시계 슬라임 시간 장판|pool|time|ffe8a0',
    'b119|증기 골렘 증기 분사|fan|cloud|dfe8f0', 'b120|큰종 요괴 종소리|ring2|gold|ffd890',
    'b86*|시간 정지 일격|slam|time|ffe6a8|태엽 기사 연속 베기|combo',
    // 별꽃 들판
    'b121|별꽃 여왕 꽃잎 별|rain|petal|ffd0f0', 'b122|달토끼 떡방아|slam|moon|f8f0e0', 'b123|반딧불 여우 불빛 쫓기|chase|light|f0ff8a',
    'b124|성운 해파리 촉수 고리|ring|bubble|d0a8ff', 'b125|별자리 사슴 뿔 별자리|cross|star|bfc8ff',
    'b87*|나방 날개 가루|fan|star|e8c8ff|별을 먹는 낙하|meteor',
    // 천사의 성채
    'b126|날개 방패 밀치기|line|feather|f0f0ff', 'b127|후광 슬라임 빛 장판|pool|light|40d8ff', 'b128|황금 사자 갈기 불꽃|fan|sun|ff3a2a',
    'b129|천사 고양이 성검|cross|light|3a7aff', 'b130|페가수스 하늘 돌진|chase|feather|e8f4ff',
    'b88*|대천사 심판의 빛|rows|sun|c03aff|사자 기사 포효|ring',
    // 심판의 다리
    'b131|대저울 기울이기|ring2|gold|e8c878', 'b132|돌다리 골렘 무너뜨리기|meteor|rock|d84860', 'b133|쇠사슬 뱀 휘감기|spiral|chain|9a9ab0',
    'b134|여우 가면 처형 낙인|star|blood|ff4a5a', 'b135|붉은 그리핀 화염 급강하|line|fire|ff5a3a',
    'b89*|심판의 거인 망치|slam|rock|c8b890|거인의 땅 가르기|cross',
    // 신들의 정원
    'b136|황금 수호 거인 방패 내려찍기|slam|gold|ffd84a', 'b137|왕관 슬라임 국왕 칙령|rain|gold|ffe070', 'b138|구름갈기 사자 포효|ring|cloud|fff0d8',
    'b139|여섯 날개 빛 깃털|star|feather|fffae0', 'b140|황금 용 황금 숨결|fan|gold|ffc21a',
    'b90*|신들의 왕 천벌|meteor|light|e8403a|창세의 빛줄기|rows'
  ];
  // 월드 보스 (js/wboss.js WB_BOSSES, 요일마다 하나) · 던전 보스 (마력의 탑 · 겨울 눈사람): 스킬 셋
  var EXTRA = [
    'wb:tg01|별을 삼킨 숨결|fan|star|c8a2ff|탑 무너뜨리기|meteor|용의 별 고리|ring2',
    'wb:tg02|그림자 발톱|cross|shadow|6a3a9a|마왕의 눈빛|chase|어둠 장판|pool',
    'wb:tg03|달빛 날개 베기|line|moon|e6e6ff|대천사 창 세례|rows|날개 폭풍|spiral',
    'wb:tg04|수정 몸 짓밟기|slam|crystal|9fe8ff|수정 파편 폭발|ring|거인의 연타|combo',
    'wb:tg05|천 개의 눈빛|star|light|fff0a0|문지기 시선 추적|chase|봉인 고리|ring2',
    'wb:b140|황금 용 황금 숨결|fan|gold|ffc21a|황금 운석|meteor|보물 비|rain',
    'wb:b136|황금 방패 내려찍기|slam|gold|ffd84a|수호 거인 연타|combo|황금 고리|ring',
    'exmob-golem|장갑 골렘 주먹|slam|rock|8a9ab8|마력 땅울림|ring',
    'exmob-core|마력핵 광선|line|crystal|7fd3ff|마력 구슬 비|rain',
    'xmasBoss|눈덩이 굴리기|line|ice|eef6ff|눈보라 소용돌이|spiral|고드름 비|rain',
    'tb01|눈덩이 굴리기|line|ice|eef6ff|눈보라 소용돌이|spiral|고드름 비|rain'
  ];
  var PATTERNS = ['slam', 'rain', 'chase', 'line', 'cross', 'star', 'ring', 'ring2', 'fan', 'spiral', 'pool', 'rows', 'combo', 'meteor'];
  var MOTIFS = ['petal', 'thorn', 'sting', 'leaf', 'feather', 'wind', 'fire', 'ice', 'crystal', 'poison', 'gold', 'sand', 'water', 'bubble', 'ink',
    'star', 'moon', 'sun', 'shadow', 'bolt', 'gear', 'ghost', 'rock', 'light', 'cloud', 'rainbow', 'paper', 'chain', 'time', 'blood'];
  var BY = {};
  function parse(line, kind) {
    var f = line.split('|'), key = f[0].replace('*', ''), region = f[0].indexOf('*') >= 0, col = parseInt(f[4], 16);
    var list = [{ name: f[1], pat: f[2], motif: f[3], col: col }];
    for (var i = 5; i + 1 < f.length; i += 2) list.push({ name: f[i], pat: f[i + 1], motif: f[3], col: col });
    BY[key] = { key: key, kind: kind, region: region, skills: list };
  }
  TABLE.forEach(function (l) { parse(l, 'stage'); });
  EXTRA.forEach(function (l) { parse(l, l.indexOf('wb:') === 0 ? 'world' : 'dungeon'); });

  // 보스의 스킬 묶음: 그림 번호(스테이지 · 던전) 또는 'wb:' + 월드 보스 번호. 표에 없는 보스는 null (스킬 없음)
  function bossSkillsOf(key) { return BY[key] || null; }

  // ---------- 모양: 예고 자리들 ----------
  // hero, boss: {x, z}. rnd: 0~1 (Math.random). 돌려주는 것: [{ at, warn, shape, hit }] — at 초 뒤 예고가 깔리고, warn 초 뒤
  // 터짐. hit 은 이 스킬 피해 중 이 자리의 몫 (냥법사를 겨눈 자리만, 합이 1). shape: { k: 'circle', x, z, r } ·
  // { k: 'line', x1, z1, x2, z2, w } · { k: 'ring', x, z, r0, r1 } · { k: 'fan', x, z, dir, ang, r }
  function circle(x, z, r) { return { k: 'circle', x: x, z: z, r: r }; }
  function line(x1, z1, x2, z2, w) { return { k: 'line', x1: x1, z1: z1, x2: x2, z2: z2, w: w }; }
  function zonesFor(pat, hero, boss, rnd) {
    rnd = rnd || Math.random;
    var hx = hero.x, hz = hero.z, dx = hx - boss.x, dz = hz - boss.z, d = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / d, uz = dz / d;
    var Z = [], i, a;
    function add(at, warn, shape, hit) { Z.push({ at: at, warn: warn, shape: shape, hit: hit || 0 }); }
    switch (pat) {
      case 'slam': add(0, 1.1, circle(hx, hz, 1.6), 1); break;
      case 'meteor': add(0, 1.6, circle(hx, hz, 2.3), 1); break;
      case 'rain':
        for (i = 0; i < 7; i++) { a = rnd() * 6.283; var rr0 = 1.2 + rnd() * 2.2; add(i * 0.14, 0.9, circle(hx + Math.cos(a) * rr0, hz + Math.sin(a) * rr0 * 0.8, 0.75), 0); }
        add(0.5, 0.9, circle(hx, hz, 0.85), 1); break;
      case 'chase': for (i = 0; i < 3; i++) add(i * 0.55, 0.75, circle(hx, hz, 1.0), 1 / 3); break;
      case 'combo': add(0, 0.7, circle(hx, hz, 0.9), 0.25); add(0.45, 0.7, circle(hx, hz, 0.9), 0.25); add(0.9, 1.0, circle(hx, hz, 1.7), 0.5); break;
      case 'line': add(0, 1.0, line(boss.x, boss.z, hx + ux * 2.5, hz + uz * 2.5, 1.3), 1); break;
      case 'cross': add(0, 1.1, line(hx - 3.2, hz, hx + 3.2, hz, 1.0), 1); add(0, 1.1, line(hx, hz - 3.2, hx, hz + 3.2, 1.0), 0); break;
      case 'star':
        for (i = 0; i < 5; i++) { a = Math.atan2(uz, ux) + i * 6.283 / 5; add(i * 0.08, 1.0, line(boss.x, boss.z, boss.x + Math.cos(a) * (d + 3), boss.z + Math.sin(a) * (d + 3), 0.9), i ? 0 : 1); }
        break;
      case 'ring': add(0, 1.2, { k: 'ring', x: boss.x, z: boss.z, r0: Math.max(0, d - 0.9), r1: d + 0.9 }, 1); break;
      case 'ring2':
        add(0, 1.0, { k: 'ring', x: boss.x, z: boss.z, r0: Math.max(0, d - 0.8), r1: d + 0.8 }, 0.5);
        add(0.6, 1.0, { k: 'ring', x: boss.x, z: boss.z, r0: d + 1.6, r1: d + 3.0 }, 0);
        add(1.0, 1.0, { k: 'ring', x: boss.x, z: boss.z, r0: Math.max(0, d - 0.8), r1: d + 0.8 }, 0.5); break;
      case 'fan': add(0, 1.2, { k: 'fan', x: boss.x, z: boss.z, dir: Math.atan2(uz, ux), ang: 1.05, r: d + 2.2 }, 1); break;
      case 'spiral':
        for (i = 0; i < 8; i++) { a = i * 0.9; var sr = 3.2 - i * 0.4; add(i * 0.12, 0.8, circle(hx + Math.cos(a) * sr, hz + Math.sin(a) * sr * 0.8, 0.8), i === 7 ? 1 : 0); }
        break;
      case 'pool': add(0, 1.0, circle(hx, hz, 1.5), 0.4); for (i = 1; i <= 3; i++) add(1.0 + i * 0.5 - 0.3, 0.3, circle(hx, hz, 1.5), 0.2); break;
      case 'rows':
        for (i = -2; i <= 2; i++) add(Math.abs(i) * 0.15, 1.0, line(hx - 4, hz + i * 1.4, hx + 4, hz + i * 1.4, 0.9), i ? 0 : 1);
        break;
    }
    return Z;
  }
  // 냥법사(x, z)가 그 자리 안에 있는지
  function inZone(sh, x, z) {
    if (sh.k === 'circle') return (x - sh.x) * (x - sh.x) + (z - sh.z) * (z - sh.z) <= sh.r * sh.r;
    if (sh.k === 'ring') { var r = Math.sqrt((x - sh.x) * (x - sh.x) + (z - sh.z) * (z - sh.z)); return r >= sh.r0 && r <= sh.r1; }
    if (sh.k === 'fan') {
      var fx = x - sh.x, fz = z - sh.z, fr = Math.sqrt(fx * fx + fz * fz); if (fr > sh.r) return false; if (fr < 1e-6) return true;
      var da = Math.atan2(fz, fx) - sh.dir; while (da > Math.PI) da -= 6.283185; while (da < -Math.PI) da += 6.283185; return Math.abs(da) <= sh.ang / 2;
    }
    if (sh.k === 'line') {
      var lx = sh.x2 - sh.x1, lz = sh.z2 - sh.z1, L2 = lx * lx + lz * lz || 1, t = Math.max(0, Math.min(1, ((x - sh.x1) * lx + (z - sh.z1) * lz) / L2));
      var px = sh.x1 + lx * t - x, pz = sh.z1 + lz * t - z; return px * px + pz * pz <= (sh.w / 2) * (sh.w / 2);
    }
    return false;
  }

  // 장판 피하기 (2026-12-05 밸런스·움직임 정비): zones [{shape, hit}] 안에 (x, z)가 있으면 가장 가까운 밖 {x, z, d}, 밖이면 null.
  // 다른 예고(맞아도 안 아픈 장식 포함)에도 안 들어가는 자리를 먼저 찾고, 없으면 아픈 예고만 피함. 같은 거리면 이미 서 있던 쪽(가운데에서 먼 쪽).
  // o.ok(x, z): 갈 수 있는 땅인지 (scene 의 필드 경계)
  function escape(zones, x, z, o) {
    var ok = o && o.ok, any = function (list, px, pz) { for (var i = 0; i < list.length; i++) if (inZone(list[i].shape, px, pz)) return true; return false; };
    var hurt = zones.filter(function (q) { return q.hit > 0; });
    if (!any(hurt.length ? hurt : zones, x, z)) return null;
    var cx = 0, cz = 0; zones.forEach(function (q) { var s = q.shape; cx += s.x !== undefined ? s.x : (s.x1 + s.x2) / 2; cz += s.z !== undefined ? s.z : (s.z1 + s.z2) / 2; });
    cx /= zones.length; cz /= zones.length;
    var lean = Math.atan2(z - cz, x - cx), best = null;
    for (var pass = 0; pass < 2 && !best; pass++) {
      var avoid = pass ? hurt : zones;
      for (var r = 0.25; r <= 4.5 && !best; r += 0.15) for (var k = 0; k < 24; k++) {
        var a = lean + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (ok && !ok(px, pz)) continue;
        if (!any(avoid, px, pz)) { best = { x: px, z: pz, d: r }; break; }
      }
    }
    return best;
  }

  // ---------- 피해 크기 ----------
  // 그 자리 평균 플레이어의 체력 배율(사냥 골드 곡선과 같은 표 — 예전 골드 배율의 평균 = 지금 체력 배율의 평균, tools/sim.cjs)에
  // 맞춰서, 평균 체력이면 제한 시간 내내 맞아도 fightShare 만 깎임 (지역 보스·월드 보스는 조금 더 아픔)
  var BC = function () { return DATA.balance.bossSkill; };
  function refHpMul(p) {
    // 곡선 끝(슬레이어 킹 끝) 뒤로도 economy 가 난이도마다 huntGrow 배씩 키움 (평균 체력도 허리띠 등급으로 그만큼 오름)
    var E = dep('economy'); return E.huntGoldMul ? E.huntGoldMul(p) : 1;
  }
  // 초당 들어오는 피해: p 전체 스테이지 번호 (난이도 × 310 + 스테이지), kind 'mini' | 'region' | 'world' | 'dungeon'
  // 기대 체력 (2026-12-05 밸런스·움직임 정비): balance.refHp 표([전체 번호 p, log10 체력])가 있으면 그 값, 없으면 예전 곡선
  function refHp(p) {
    var T = DATA.balance.refHp;
    if (!T || T.length < 2) return DATA.balance.heroHp * refHpMul(p);
    if (p <= T[0][0]) return Math.pow(10, T[0][1]);
    for (var k = 1; k < T.length; k++) if (p <= T[k][0]) { var a = T[k - 1], b = T[k], f = (p - a[0]) / (b[0] - a[0]); return Math.pow(10, a[1] + f * (b[1] - a[1])); }
    var l = T[T.length - 1], m = T[T.length - 2], g = (l[1] - m[1]) / (l[0] - m[0]);   // 표 끝 뒤로는 마지막 기울기
    return Math.pow(10, l[1] + g * (p - l[0]));
  }
  // 항상 조금 위협적 (형 2026-12-05): 기대보다 센 냥법사는 기준 체력이 (내 체력 ÷ 기대)^hpExp 만큼만 따라 올라감 —
  // 키운 만큼 덜 아프지만 0이 되지는 않음. 기대보다 약하면 기대 체력 그대로(지금처럼 아픔). hp 를 안 주면 기대 체력
  function baseHp(p, hp) {
    var e = refHp(p), x = BC().hpExp || 0;
    return hp > e && x ? e * Math.pow(hp / e, x) : e;
  }
  function bossHeroDps(p, kind, timeLimit, hp) {
    var c = BC(), share = c.share[kind] || c.share.mini;
    return baseHp(p, hp) * share / (c.taken || 1) / Math.max(1, timeLimit || 30);   // 피하는 만큼 한 번은 더 아프게 (taken)
  }
  // 한 번 쓰는 스킬의 피해 = 초당 피해 × 스킬 사이 시간
  function everyOf(kind) { var e = BC().every; return typeof e === 'number' ? e : e[kind] || e.mini; }
  // 보스 손맛 (2026-12-07): 아무리 키워도 한 스킬은 내 최대 체력의 hitPct 만큼은 아픔 — 물약을 먹으며 싸우게
  function castDamage(p, kind, timeLimit, hp) {
    var c = BC(), pct = c.hitPct ? c.hitPct[kind] || c.hitPct.mini : 0;
    return Math.max(bossHeroDps(p, kind, timeLimit, hp) * everyOf(kind), hp > 0 ? hp * pct : 0);
  }
  // 냥법사가 버티는 초 (시뮬 · 자동 재도전): 체력 ÷ 초당 피해
  // 스킬은 firstAt 초에 처음, 그 뒤 every 초마다 — 한 번에 최대 체력의 maxHit 까지만 깎이므로 적어도 1/maxHit 번은 맞아야 쓰러짐
  // heal: 물약으로 더 채울 수 있는 몫 (최대 체력의 배수, 예: 3병 × 40% = 1.2)
  function surviveSec(hpMax, p, kind, timeLimit, heal) {
    var c = BC(), cast = castDamage(p, kind, timeLimit, hpMax); if (!(cast > 0) || !(hpMax > 0)) return Infinity;
    var hits = Math.ceil(hpMax * (1 + (heal || 0)) / Math.min(cast, hpMax * (c.maxHit || 1)) - 1e-9);
    hits = Math.ceil(hits / (c.taken || 1) - 1e-9);   // 절반쯤은 피하므로 그만큼 더 많이 써야 쓰러짐 (평균)
    return (c.firstAt || 0) + (hits - 1) * everyOf(kind) + 1;
  }

  return { BOSS_SKILL_TABLE: BY, BOSS_PATTERNS: PATTERNS, BOSS_MOTIFS: MOTIFS, bossSkillsOf: bossSkillsOf, bossZones: zonesFor, inBossZone: inZone, bossEscape: escape,
    bossRefHpMul: refHpMul, bossRefHp: refHp, bossHeroDps: bossHeroDps, bossCastDamage: castDamage, bossSkillEvery: everyOf, bossSurviveSec: surviveSec };
});

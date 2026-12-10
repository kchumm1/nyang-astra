(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function () {
  var DATA = {
    // monsters: every kind that roams the region (art/<id>.webp, names and bodies in js/bestiary.js); a crowd mixes a few of them.
    // minis: the bosses of stages 5, 10, 15, 20, 25 and 30 in turn; boss: the region boss at stage 31.
    // bg: the user's picture behind the fight (art/<bg>.webp, 2026-11-15; a region without one keeps the drawn ground)
    regions: [
      { name: '꽃밭', bg: 'bg-flower', sky: 0xbfe8ff, ground: 0x8fd16a, accent: 0xff9fc8, monsters: ['c01', 'c02', 'f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f08', 'f09', 'f10', 'm104', 'm105', 'm107', 'm108'], minis: ['b22', 'b41', 'b44', 'b43', 'b67', 'b54', 'b77'], weak: ['paw', 'fire'], boss: { art: 'b01', name: '사나운 불독' } },
      { name: '버섯 숲', bg: 'bg-mushroom', sky: 0xa8dcc8, ground: 0x5f9f62, accent: 0xff6b5b, monsters: ['c03', 'c04', 'v01', 'v02', 'v03', 'v04', 'v05', 'v06', 'v07', 'v08', 'v09', 'v10', 'k02', 'm106', 'm109', 'm138', 'm140'], minis: ['b42', 'b23', 'b21', 'b28', 'b66', 'b63', 'b52'], weak: ['fire', 'star', 'wind'], boss: { art: 'b02', name: '박쥐 백작' } },
      { name: '사막', bg: 'bg-desert', sky: 0xffe2b0, ground: 0xe8c27a, accent: 0xffb347, monsters: ['c05', 'c06', 'd01', 'd02', 'd03', 'd04', 'd08', 'd10', 'm103', 'm112', 'm113', 'm114'], minis: ['b49', 'b14', 'b13', 'b48', 'b57', 'b76', 'b79'], weak: ['bolt', 'ice', 'wood', 'water'], boss: { art: 'b03', name: '거대 독수리' } },
      { name: '얼음 동굴', bg: 'bg-ice', sky: 0xcfe6ff, ground: 0xeef6ff, accent: 0x7fd3ff, monsters: ['c07', 'c08', 'i01', 'i02', 'i03', 'i04', 'i05', 'k01', 'k04', 'k06', 'k08', 'm117', 'm124', 'm127', 'm128'], minis: ['b25', 'b47', 'b32', 'b20', 'b59', 'b71', 'b62'], weak: ['fire', 'sun'], boss: { art: 'b04', name: '설원 늑대' } },
      { name: '화산', bg: 'bg-volcano', sky: 0x4a1e1e, ground: 0x5a2a20, accent: 0xff6a2b, monsters: ['c09', 'c10', 'd05', 'd06', 'd07', 'd09', 'g03', 'm115', 'm133', 'm136', 'm139'], minis: ['b27', 'b18', 'b31', 'b50', 'b69', 'b68', 'b58'], weak: ['ice', 'moon', 'water'], boss: { art: 'b05', name: '불꽃 도마뱀' } },
      { name: '별빛 호수', bg: 'bg-lake', sky: 0x1d2550, ground: 0x34407a, accent: 0x9fd8ff, monsters: ['c11', 'c12', 'l06', 'l07', 'l08', 'k10', 'o03', 'o04', 'o05', 'o07', 'o08', 'o09', 'o10', 'm102', 'm110', 'm116', 'm125'], minis: ['b17', 'b26', 'b16', 'b35', 'b34', 'b53', 'b60', 'b72'], weak: ['bolt', 'moon', 'wind'], boss: { art: 'b06', name: '호수 악어' } },
      { name: '달의 정원', bg: 'bg-moon', sky: 0x2c2448, ground: 0x4a6a5a, accent: 0xe6e6ff, monsters: ['c13', 'c14', 'l09', 'l10', 'g04', 'o01', 'o02', 'o06', 'm101', 'm122', 'm123', 'm134'], minis: ['b15', 'b30', 'b29', 'b36', 'b56', 'b65', 'b73'], weak: ['sun', 'star', 'wind'], boss: { art: 'b07', name: '공포의 부엉이' } },
      { name: '태양 신전', bg: 'bg-temple', sky: 0xfff1c9, ground: 0xe8c27a, accent: 0xffd84a, monsters: ['c15', 'c16', 'g05', 's01', 's02', 's03', 's04', 's05', 's06', 'm111', 'm118', 'm120', 'm130'], minis: ['b12', 'b46', 'b24', 'b37', 'b51', 'b61', 'b70'], weak: ['moon', 'void', 'wood'], boss: { art: 'b08', name: '황금 하이에나' } },
      { name: '은하', bg: 'bg-galaxy', sky: 0x120f2a, ground: 0x2a2650, accent: 0xb58cff, monsters: ['c17', 'c18', 'g01', 'g02', 's07', 's08', 's09', 'm119', 'm121', 'm129', 'm135'], minis: ['b19', 'b45', 'b33', 'b38', 'b74', 'b78', 'b64'], weak: ['sun', 'void', 'water'], boss: { art: 'b09', name: '우주 뱀' } },
      { name: '마왕성', bg: 'bg-castle', sky: 0x1e1530, ground: 0x3a2a50, accent: 0xff3b5c, monsters: ['c19', 'c20', 'k03', 'k05', 'k07', 'k09', 'g06', 'g07', 'g08', 'g09', 'g10', 's10', 'm126', 'm131', 'm132', 'm137'], minis: ['b11', 'b39', 'b40', 'b55', 'b75', 'b80'], weak: ['sun', 'star', 'wood'], boss: { art: 'b10', name: '늑대 왕' } }
    ],
    // monster codex (2026-11-15, js/dex.js): a region whose every entry is found adds this, for good
    dexConf: { regionBonus: { atkPct: 0.02 } },   // 골드 몫 뺌 (2026-12-05 체력: 골드는 사냥 기본 양으로만)
    // titles (2026-11-14): earned by playing, one worn (js/titles.js); bonus = what the worn title adds
    titles: [
      { id: 'tNovice', name: '견습 냥법사', need: { kind: 'start' } },
      { id: 'tBoss', name: '보스 사냥꾼', need: { kind: 'boss', n: 100 }, bonus: { bossDmg: 0.05 } },
      { id: 'tRune', name: '룬의 주인', need: { kind: 'runes', n: 7 }, bonus: { finalPct: 0.03 } },
      { id: 'tStar', name: '별을 삼킨 자', need: { kind: 'tier', n: 9 }, bonus: { hyperDmg: 0.05 } },
      { id: 'tSlayer', name: '슬레이어', need: { kind: 'slayer' }, bonus: { finalPct: 0.1 } }
    ],
    // After the last boss, a harder difficulty opens: stages start again at 1-1 with far tougher monsters
    difficulties: [
      { name: '일반', hpMul: 1, bossMul: 1, extraMobs: 0, gemMul: 1 },
      { name: '슬레이어 킹', hpMul: 2, bossMul: 30, extraMobs: 2, gemMul: 2 },
      { name: '루나틱', hpMul: 4, bossMul: 900, extraMobs: 4, gemMul: 3 },
      { name: '어드밴스', hpMul: 8, bossMul: 27000, extraMobs: 6, gemMul: 4 },
      { name: '엘리멘탈', hpMul: 16, bossMul: 810000, extraMobs: 8, gemMul: 5 },
      // the second world (2026-11-17, the user: 엘리멘탈까지는 마왕성, 그다음부터는 완전 다른 지역 → 하늘 위 신들의 세계):
      // world 1 = DATA.skyRegions. The numbers go on by the same rule (health ×2, bosses ×30, diamonds +1); the crowd stays
      // at eight more (phones heat up — docs/superpowers/specs/2026-11-17-sky-world-design.md)
      { name: '에테르', hpMul: 32, bossMul: 24300000, extraMobs: 8, gemMul: 6, world: 1 },
      { name: '아크', hpMul: 64, bossMul: 729000000, extraMobs: 8, gemMul: 7, world: 1 },
      { name: '헤븐', hpMul: 128, bossMul: 21870000000, extraMobs: 8, gemMul: 8, world: 1 },
      { name: '세라핀', hpMul: 256, bossMul: 656100000000, extraMobs: 8, gemMul: 9, world: 1 },
      { name: '디바인', hpMul: 512, bossMul: 19683000000000, extraMobs: 8, gemMul: 10, world: 1 }
    ],
    tiers: [
      { name: '견습 냥법사', skill: null, aura: 0 },
      { name: '불꽃 냥법사', skill: 'fireball', aura: 0 },
      { name: '번개 냥법사', skill: 'chainLightning', aura: 1 },
      { name: '얼음 냥법사', skill: 'iceStorm', aura: 1 },
      { name: '별빛 냥법사', skill: 'meteorRain', aura: 2 },
      { name: '달빛 냥법사', skill: 'moonLaser', aura: 2 },
      { name: '태양 냥법사', skill: 'solarBurst', aura: 3 },
      { name: '은하 냥법사', skill: 'blackHole', aura: 3 },
      { name: '전설의 대마법냥', skill: 'elementNova', aura: 4 },
      // 10th job and on: a second round of elements, nature's (2026-11-16, the user: 10차부터 나무 물 바람 태풍) — 10 wood,
      // then water, wind and the typhoon. The legendary beasts (phoenix, dragon, sky whale, white tiger) wait for later:
      // the phoenix job and its skills are on branch phoenix (commit 97ca114), js/fx-beasts.js is kept but not loaded.
      { name: '나무 냥법사', skill: 'rootSpikes', aura: 4 },
      // 11차 물 (2026-11-17): the boss of 10-31 on 루나틱 (js/progress.js TIER11), docs/superpowers/specs/2026-11-17-tier11-water-design.md
      { name: '물 냥법사', skill: 'tidalWave', aura: 4 },
      // 12차 바람 (2026-11-25): the boss of 10-31 on 어드밴스 (js/progress.js TIER12), docs/superpowers/specs/2026-11-25-tier12-wind-design.md
      { name: '바람 냥법사', skill: 'galeSlash', aura: 4 }
    ],
    // the next jobs, not in the game yet (shown as "준비 중" in the job list): the boss of 10-31 on that difficulty
    tierSoon: [
      { n: 13, name: '태풍 냥법사', diff: 4 }
    ],
    // Every job tier brings four skills of its own kind (the first job has its four starters plus three).
    // mult = the whole damage one monster takes from one cast, however many hits it arrives in.
    // targets 99 = every monster on the field · splash = share of the damage for monsters standing next to the target.
    // how = one short line for the skill list. The effect for each shape is in js/fx.js (first twelve) and js/fx-more.js.
    skills: [
      { id: 'starShot', name: '별 탄환', tier: 1, el: 'star', dur: 0.6, mult: 1, targets: 1, shape: 'bolt3', status: null, color: 0xfff27a, how: '별 세 발을 연달아 쏴요' },
      { id: 'magicClaw', name: '마법 발톱', tier: 1, el: 'paw', dur: 0.55, mult: 1.2, targets: 1, shape: 'slash', status: null, color: 0xff8fd8, how: '빠르게 세 번 할퀴어요' },
      { id: 'furBomb', name: '털뭉치 폭탄', tier: 1, el: 'paw', dur: 0.8, mult: 1.3, targets: 2, shape: 'bounceBomb', status: null, color: 0xffb36b, how: '통통 튀다가 터져요' },
      { id: 'sparkRing', name: '반짝 고리', tier: 1, el: 'star', dur: 0.7, mult: 0.84, targets: 3, shape: 'orbitRing', status: null, color: 0x9fe8ff, how: '빛 구슬 여섯 개가 날아가요' },
      { id: 'pawStamp', name: '젤리 발도장', tier: 1, el: 'paw', dur: 0.65, mult: 1.5, targets: 1, shape: 'stamp', status: null, color: 0xffa8c8, how: '하늘에서 큰 발바닥이 쿵 찍어요' },
      { id: 'yarnBall', name: '실뭉치 굴리기', tier: 1, el: 'paw', dur: 0.75, mult: 0.77, targets: 4, shape: 'roll', status: null, color: 0x7fd8a0, how: '실뭉치가 몬스터 사이를 굴러다녀요' },
      { id: 'starDust', name: '별가루 소나기', tier: 1, el: 'star', dur: 0.75, mult: 0.5, targets: 5, shape: 'sprinkle', status: null, color: 0xc8b8ff, how: '작은 별이 우수수 떨어져요' },

      { id: 'fireball', name: '화염구', tier: 2, el: 'fire', dur: 0.75, mult: 2.3, targets: 2, shape: 'fireball', status: null, color: 0xff6a2b, how: '불덩이가 날아가 터져요' },
      { id: 'flamePillar', name: '불기둥', tier: 2, el: 'fire', dur: 0.8, mult: 1.9, targets: 3, shape: 'pillars', status: null, color: 0xff7a2b, how: '발밑에서 불기둥이 솟아요' },
      { id: 'flameWave', name: '불의 회오리', tier: 2, el: 'fire', dur: 0.85, mult: 1.7, targets: 99, shape: 'flameWave', status: null, color: 0xff8a3a, how: '불 회오리가 몬스터 사이를 휩쓸고 다녀요' },
      { id: 'inferno', name: '폭염탄', tier: 2, el: 'fire', dur: 0.9, mult: 4.3, targets: 1, splash: 0.3, shape: 'inferno', status: null, color: 0xff4a1a, how: '커다란 불덩이 한 방' },

      { id: 'chainLightning', name: '연쇄 번개', tier: 3, el: 'bolt', dur: 0.7, mult: 3.3, targets: 4, shape: 'chain', status: 'shock', color: 0x9fd8ff, how: '번개가 옮겨 다니고 하늘에서 또 내리쳐요' },
      { id: 'thunderStrike', name: '벼락', tier: 3, el: 'bolt', dur: 0.8, mult: 6.1, targets: 1, splash: 0.25, shape: 'thunder', status: 'shock', color: 0xbfe4ff, how: '먹구름에서 큰 벼락 한 줄기' },
      { id: 'stormCloud', name: '뇌우', tier: 3, el: 'bolt', dur: 0.9, mult: 2.9, targets: 99, shape: 'storm', status: 'shock', color: 0x8fc0ff, how: '번개가 몬스터마다 내리쳐요' },
      { id: 'ballLightning', name: '구슬 번개', tier: 3, el: 'bolt', dur: 0.85, mult: 2.8, targets: 5, shape: 'orb', status: 'shock', color: 0x7fe8ff, how: '번개 구슬이 통통 튀며 지져요' },

      { id: 'iceStorm', name: '얼음 폭풍', tier: 4, el: 'ice', dur: 0.9, mult: 4.3, targets: 99, shape: 'blizzard', status: 'freeze', color: 0xbfefff, how: '얼음 조각이 몬스터마다 꽂혀요' },
      { id: 'iceLance', name: '얼음 창', tier: 4, el: 'ice', dur: 0.75, mult: 8.1, targets: 1, shape: 'lance', status: 'freeze', color: 0x9fe4ff, how: '큰 얼음 창을 던져 꿰뚫어요' },
      { id: 'frostNova', name: '서리 고리', tier: 4, el: 'ice', dur: 0.7, mult: 3.5, targets: 99, shape: 'frostRing', status: 'freeze', color: 0xd8f6ff, how: '서리가 발밑에서 화면 끝까지 퍼져요' },
      { id: 'glacierSpikes', name: '빙하 가시', tier: 4, el: 'ice', dur: 0.85, mult: 5.5, targets: 4, shape: 'spikes', status: 'freeze', color: 0x7fd0ff, how: '땅을 타고 가시가 솟아올라요' },

      { id: 'meteorRain', name: '별똥별 비', tier: 5, el: 'star', dur: 0.95, mult: 6.1, targets: 99, shape: 'meteors', status: null, color: 0xffe14a, how: '떨어지는 별똥별이 전부 맞아요' },
      { id: 'cometStrike', name: '대혜성', tier: 5, el: 'star', dur: 0.95, mult: 11, targets: 1, splash: 0.3, shape: 'comet', status: null, color: 0xffc84a, how: '거대한 혜성 하나가 내리꽂혀요' },
      { id: 'starBarrage', name: '별빛 연사', tier: 5, el: 'star', dur: 0.8, mult: 7.8, targets: 3, shape: 'barrage', status: null, color: 0xfff0a0, how: '별 열두 발을 쉬지 않고 쏴요' },
      { id: 'constellation', name: '별자리', tier: 5, el: 'star', dur: 0.9, mult: 4.9, targets: 99, shape: 'constel', status: null, color: 0xa8c8ff, how: '별을 이어 그린 뒤 한꺼번에 떨어뜨려요' },

      { id: 'moonLaser', name: '달빛 레이저', tier: 6, el: 'moon', dur: 0.9, mult: 8.5, targets: 99, shape: 'beam', status: null, color: 0xd8d8ff, how: '레이저를 쏘아 화면을 훑어요' },
      { id: 'crescentWave', name: '초승달 베기', tier: 6, el: 'moon', dur: 0.75, mult: 7.1, targets: 99, shape: 'crescents', status: null, color: 0xe0d8ff, how: '커다란 초승달 칼날 세 개가 지나가요' },
      { id: 'moonFall', name: '보름달 낙하', tier: 6, el: 'moon', dur: 1.0, mult: 15, targets: 1, splash: 0.35, shape: 'moonfall', status: null, color: 0xf4f0d8, how: '보름달이 떠올랐다가 내려찍어요' },
      { id: 'moonOrbs', name: '달빛 구슬', tier: 6, el: 'moon', dur: 0.85, mult: 9.9, targets: 5, shape: 'moonOrbs', status: null, color: 0xc8c0ff, how: '작은 달 다섯 개가 빛줄기를 쏴요' },

      { id: 'solarBurst', name: '태양 폭발', tier: 7, el: 'sun', dur: 1.0, mult: 11, targets: 99, shape: 'flash', status: null, color: 0xffd84a, how: '빛기둥이 위에서 쏟아져 터져요' },
      { id: 'sunSpear', name: '태양의 창', tier: 7, el: 'sun', dur: 0.85, mult: 20, targets: 1, shape: 'sunspear', status: null, color: 0xffc23a, how: '빛의 창이 꿰뚫고 나서 터져요' },
      { id: 'sunArrows', name: '햇살 화살비', tier: 7, el: 'sun', dur: 0.95, mult: 10, targets: 99, shape: 'sunArrows', status: null, color: 0xffe07a, how: '빛 화살이 몬스터마다 꽂혀요' },
      { id: 'coronaRing', name: '홍염 고리', tier: 7, el: 'sun', dur: 0.75, mult: 8.1, targets: 99, shape: 'corona', status: null, color: 0xff9a3a, how: '불의 고리가 화면 끝까지 퍼져요' },

      { id: 'blackHole', name: '블랙홀', tier: 8, el: 'void', dur: 1.0, mult: 15, targets: 99, shape: 'vortex', status: 'gather', color: 0xb04bff, how: '전부 끌어당긴 뒤 한 번에 터뜨려요' },
      { id: 'voidRift', name: '차원 균열', tier: 8, el: 'void', dur: 0.85, mult: 13, targets: 99, shape: 'rift', status: null, color: 0xc86bff, how: '하늘을 찢어 열었다가 닫으며 터져요' },
      { id: 'gravityCrush', name: '중력 붕괴', tier: 8, el: 'void', dur: 1.0, mult: 16, targets: 99, shape: 'crush', status: null, color: 0x9a5bff, how: '전부 띄웠다가 땅에 내리꽂아요' },
      { id: 'darkStar', name: '암흑 별', tier: 8, el: 'void', dur: 0.95, mult: 28, targets: 1, splash: 0.3, shape: 'darkStar', status: null, color: 0x8a3bff, how: '어둠의 구슬이 파고들어 터져요' },

      { id: 'elementNova', name: '원소 합체 궁극기', tier: 9, el: 'all', dur: 1.0, mult: 22, targets: 99, shape: 'nova', status: null, color: 0xffffff, how: '원소를 모아 화면 전체를 터뜨려요' },
      { id: 'elementStorm', name: '원소 폭풍', tier: 9, el: 'all', dur: 0.9, mult: 19, targets: 99, shape: 'elemStorm', status: null, color: 0xffe0f0, how: '다섯 원소가 번갈아 쏟아져요' },
      { id: 'prismBeam', name: '오색 광선', tier: 9, el: 'all', dur: 0.9, mult: 37, targets: 1, shape: 'prism', status: null, color: 0xfff0ff, how: '다섯 빛줄기를 한 곳에 모아 터뜨려요' },
      { id: 'elementWheel', name: '원소의 수레바퀴', tier: 9, el: 'all', dur: 0.8, mult: 18, targets: 99, shape: 'wheel', status: null, color: 0xe8f0ff, how: '원소 구슬이 돌며 화면 끝까지 퍼져요' },
      // 10차 나무 (2026-11-16): the phoenix skills' places with their numbers (rootSpikes ← 불사조 날개, leafBlades ← 불꽃
      // 깃털비, flytrap ← 재탄생의 불꽃 (덩굴 조이기 until the user turned it down twice), worldTree ← 불사조 강림; old saves move over in js/state.js). Real 3D: shapes made
      // in Blender (js/mesh-wood.js), the scenes in js/fx-wood.js (docs/superpowers/specs/2026-11-16-tier10-wood-scenes.md)
      // 10·11·12차 스킬 배율 ×1.39·×1.45·×1.55 (2026-12-03 공개 전 점검, 형: 「10~12차 스킬 세게」): 9차(모든 원소, 어디서나 약점)가 다 키운 10·11차보다 셌음 — 형 저장 지역 평균 9차를 1로 10차 1.15·11차 1.39·12차 1.65
      { id: 'rootSpikes', name: '뿌리 가시', tier: 10, el: 'wood', dur: 0.9, mult: 37.5, targets: 99, shape: 'rootSpikes', status: null, color: 0x7a5230, how: '땅속을 기어간 뿌리가 몬스터마다 가시로 솟아요' },
      { id: 'flytrap', name: '수호목의 흰 울림', tier: 10, el: 'wood', dur: 0.95, mult: 79.2, targets: 1, splash: 0.3, shape: 'flytrap', status: null, color: 0xe6efcf, how: '수호 순록이 나무 앞에 서서 흰 반원 충격파를 한 번 쏴요' },
      { id: 'leafBlades', name: '나뭇잎 칼날 폭풍', tier: 10, el: 'wood', dur: 0.95, mult: 36.1, targets: 99, shape: 'leafBlades', status: null, color: 0x3fa83a, how: '칼날 같은 잎이 소용돌이치다 쏟아져 베어요' },
      { id: 'worldTree', name: '세계수 열매 폭탄', tier: 10, el: 'wood', dur: 1.0, mult: 41.7, targets: 99, shape: 'worldTree', status: null, color: 0x6fbf3a, how: '세계수가 솟아 금빛 열매를 떨어뜨려요' },

      // 11차 물 (2026-11-17): about 1.09× the wood numbers; real 3D like the wood — shapes from Blender (js/mesh-water.js),
      // the scenes in js/fx-water.js. Deep sea blue with a heavy outline, never pale ice
      { id: 'tidalWave', name: '대해일', tier: 11, el: 'water', dur: 0.9, mult: 44.9, targets: 99, shape: 'tidalWave', status: null, color: 0x2f7fe0, how: '거대한 파도가 덮쳐 부서져요' },
      { id: 'bubblePrison', name: '물방울 감옥', tier: 11, el: 'water', dur: 0.95, mult: 95.7, targets: 1, splash: 0.3, shape: 'bubblePrison', status: null, color: 0x3fb0e8, how: '물방울에 가둬 조인 뒤 펑 터뜨려요' },
      { id: 'waterBurst', name: '물폭발', tier: 11, el: 'water', dur: 0.95, mult: 43.5, targets: 99, shape: 'waterBurst', status: null, color: 0x2fb8d8, how: '몬스터마다 발밑에서 물기둥이 솟구쳐 터져요' },
      { id: 'skyFalls', name: '하늘 폭포', tier: 11, el: 'water', dur: 1.0, mult: 50.8, targets: 99, shape: 'skyFalls', status: null, color: 0x1f6fd6, how: '하늘에서 폭포가 쏟아져 물벽이 퍼져요' },

      // 12차 바람 (2026-11-25): about 1.09× the water numbers; light ribbons and particles, sharp, fast and see-through
      // mint wind with a deep teal edge — no tornado, storm cloud, rain or lightning (those are the 13th, the typhoon's).
      // The scenes in js/fx-wind.js (docs/superpowers/specs/2026-11-25-tier12-wind-design.md)
      { id: 'galeSlash', name: '칼바람 일섬', tier: 12, el: 'wind', dur: 0.9, mult: 52.7, targets: 99, shape: 'galeSlash', status: null, color: 0xc8d8ff, how: '바람결이 지나간 뒤 한꺼번에 베여요' },
      { id: 'sonicArrow', name: '소닉붐 화살', tier: 12, el: 'wind', dur: 0.9, mult: 111.6, targets: 1, splash: 0.3, shape: 'sonicArrow', status: null, color: 0xeef2ff, how: '바람 화살이 소닉붐을 남기며 꿰뚫어요' },
      { id: 'downdraft', name: '짓누르는 바람', tier: 12, el: 'wind', dur: 0.95, mult: 51.2, targets: 99, shape: 'downdraft', status: null, color: 0xa9c0ff, how: '위에서 바람이 쿵 내려찍어 납작하게 눌러요' },
      { id: 'airBomb', name: '응축공기폭탄', tier: 12, el: 'wind', dur: 1.0, mult: 58.9, targets: 99, shape: 'airBomb', status: null, color: 0xb4c8ff, how: '바람 발바닥을 응축해 쏘면 발바닥 모양으로 터져요' }
    ],
    // relics: each copy raises the level; per = bonus per level (fractions, 0.05 = +5%)
    relics: [
      { id: 'pawHammer', name: '말랑 발바닥 망치', stat: 'atkPct', per: 0.0007, icon: '🔨', desc: '공격력' },
      { id: 'catEye', name: '고양이 눈 구슬', stat: 'critRate', per: 0.00035, icon: '🔮', desc: '치명타 확률' },
      { id: 'clawRing', name: '은빛 발톱 반지', stat: 'critDmg', per: 0.000525, icon: '💍', desc: '치명타 피해' },
      { id: 'starFeather', name: '별가루 깃털', stat: 'superRate', per: 0.00035, icon: '🪶', desc: '테라 크리티컬 확률' },
      { id: 'moonBell', name: '달빛 방울', stat: 'superDmg', per: 0.000525, icon: '🔔', desc: '테라 크리티컬 피해' },
      { id: 'hunterBadge', name: '사냥꾼 휘장', stat: 'bossDmg', per: 0.0007, icon: '🎖️', desc: '보스 피해' },
      { id: 'grassCharm', name: '풀잎 부적', stat: 'normalDmg', per: 0.00175, icon: '🍀', desc: '일반 몬스터 피해' },
      { id: 'bookmark', name: '마도서 책갈피', stat: 'skillDmg', per: 0.0007, icon: '📖', desc: '스킬 피해' },
      { id: 'piggyBank', name: '튼튼 저금통', stat: 'hp', per: 0.02, icon: '🐷', desc: '최대 체력' },
      { id: 'sleepyPillow', name: '졸린 베개', stat: 'xpMul', per: 0.01, icon: '🛏️', desc: '경험치 획득' },
      { id: 'windChime', name: '바람 풍경', stat: 'speed', per: 0.001, icon: '🎐', desc: '공격 속도' },
      { id: 'cometShard', name: '고대 혜성 조각', stat: 'ultraRate', per: 0.0007, icon: '☄️', desc: '루나 크리티컬 확률', divine: true },
      { id: 'galaxyDaggers', name: '은하 쌍단검', stat: 'ultraDmg', per: 0.00105, icon: '🗡️', desc: '루나 크리티컬 피해', divine: true },
      { id: 'dawnCrystal', name: '태초의 수정', stat: 'hyperRate', per: 0.0007, icon: '💎', desc: '솔라 크리티컬 확률', divine: true },
      { id: 'hourglass', name: '시간의 모래시계', stat: 'hyperDmg', per: 0.00105, icon: '⏳', desc: '솔라 크리티컬 피해', divine: true },
      { id: 'kingScepter', name: '고양이 왕의 홀', stat: 'atkPct', per: 0.0028, icon: '👑', desc: '공격력', divine: true }
    ],
    // costumes change the wizard's look; owning one (and levelling it) gives a bonus whether worn or not
    // eleven grades used by sigils, runes and costumes (gear keeps its own six)
    hiGrades: [
      { name: '일반', color: '#a3a7ad' }, { name: '희귀', color: '#3d8bfd' }, { name: '영웅', color: '#a259ff' }, { name: '전설', color: '#ff9f1c' },
      { name: '신화', color: '#ff4d6d' }, { name: '고대', color: '#c8a25a' }, { name: '태초', color: '#2fd6b3' }, { name: '불멸', color: '#ffc21a' },
      { name: '천상', color: '#e45cff' }, { name: '혼돈', color: '#7b3cff' }, { name: '멸망', color: '#ff2a3a' }
    ],
    // costumes change the wizard's look; owning one (and levelling it) gives a bonus whether worn or not. One per grade, in grade order.
    costumes: [
      // fx: the costume's own aura while worn — col/col2 colours, aura (strength of the glow that hugs the outline), glow (soft light behind),
      // parts + rate (gentle particles); horns/eyes are painted only while the drawn picture is still loading
      { id: 'basic', name: '별빛 견습복', desc: '처음 받은 견습 마법사 옷', art: 'hero', outfit: null, grade: 0, stat: 'atkPct', per: 0.000462, price: 0, fx: null },
      { id: 'blossom', name: '서리 기사단', desc: '은빛 갑옷 둘레로 서리 기운이 은은하게 피어올라요', art: 'cos1', outfit: { h: 205, s: 0.55, v: 1 }, grade: 1, stat: 'xpMul', per: 0.04, price: 300,
        fx: { col: 0x9fe0ff, col2: 0xffffff, aura: 0.45, glow: 0.2, parts: 'frost', rate: 4 } },
      { id: 'forest', name: '그림자 추적자', desc: '붉은 그림자 기운이 몸을 감싸는 암살자', art: 'cos2', outfit: { h: 255, s: 0.3, v: 0.45 }, grade: 2, stat: 'normalDmg', per: 0.0014, price: 700,
        fx: { col: 0xff3355, col2: 0x7a3acf, aura: 0.5, glow: 0.22, parts: 'shadow', rate: 4 } },
      { id: 'cheese', name: '화염 군주', desc: '몸 둘레로 불꽃 기운이 일렁이는 진홍 갑옷', art: 'cos3', outfit: { h: 358, s: 0.85, v: 0.85 }, grade: 3, stat: 'hp', per: 0.08, price: 1500,
        fx: { col: 0xff6a1a, col2: 0xffd84a, aura: 0.55, glow: 0.25, parts: 'ember', rate: 5 } },
      { id: 'midnight', name: '뇌신의 갑주', desc: '푸른 번개 기운이 감도는 갑주', art: 'cos4', outfit: { h: 222, s: 0.9, v: 0.8 }, grade: 4, stat: 'critDmg', per: 0.0007, price: 3000,
        fx: { col: 0x6fd8ff, col2: 0xffffff, aura: 0.6, glow: 0.25, parts: 'spark', rate: 5 } },
      { id: 'ember', name: '고대 룬 수호자', desc: '황금빛 룬 기운이 흐르는 청동 갑옷', art: 'cos5', outfit: { h: 32, s: 0.55, v: 0.6 }, grade: 5, stat: 'bossDmg', per: 0.00117, price: 6000,
        fx: { col: 0xffc24a, col2: 0x5ff4ff, aura: 0.65, glow: 0.28, parts: 'rune', rate: 5 } },
      { id: 'aurora', name: '태초의 정령왕', desc: '초록 생명의 기운이 피어오르는 정령 로브', art: 'cos6', outfit: { h: 158, s: 0.8, v: 0.75 }, grade: 6, stat: 'skillDmg', per: 0.000931, price: 12000,
        fx: { col: 0x3ff0b0, col2: 0xd8ffe8, aura: 0.7, glow: 0.3, parts: 'leaf', rate: 6 } },
      { id: 'royal', name: '불멸의 황제', desc: '황금 불꽃 기운을 두른 황제의 갑옷', art: 'cos7', outfit: { h: 44, s: 0.95, v: 0.6 }, grade: 7, stat: 'atkPct', per: 0.00233, price: 22000,
        fx: { col: 0xffb02e, col2: 0xff4a1a, aura: 0.75, glow: 0.32, parts: 'ember', rate: 6 } },
      { id: 'celestial', name: '천상의 대천사', desc: '성스러운 빛이 은은하게 감싸는 흰 갑옷', art: 'cos8', outfit: { h: 48, s: 0.12, v: 1.25 }, grade: 8, stat: 'superDmg', per: 0.0007, price: 40000,
        fx: { col: 0xfff2b0, col2: 0xffffff, aura: 0.8, glow: 0.3, parts: 'light', rate: 7 } },
      { id: 'chaos', name: '혼돈의 마왕', desc: '보랏빛 혼돈의 기운이 소용돌이치는 마왕 갑옷', art: 'cos9', outfit: { h: 275, s: 0.9, v: 0.42 }, grade: 9, stat: 'finalPct', per: 0.00014, price: 70000,
        fx: { col: 0xa04bff, col2: 0xff6bf0, aura: 0.85, glow: 0.35, parts: 'void', rate: 7, horns: true, eyes: 0xd27bff } },
      { id: 'doom', name: '멸망의 군주', desc: '핏빛 지옥 기운이 타오르는 악마 갑옷', art: 'cos10', outfit: { h: 356, s: 0.95, v: 0.38 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xff2a2a, col2: 0xff8a2a, aura: 0.9, glow: 0.38, parts: 'doom', rate: 8, horns: true, eyes: 0xff3030 } },
      // four more 멸망 costumes (user's pictures, 2026-11-14), the same grade and strength as 멸망의 군주.
      // Their look is quiet on purpose (user, 2026-11-14: no thick coloured halo): sheen = light on the armour (scene.js SHEEN_FS),
      // parts = one small sign of each costume (fx.js quietParticle)
      { id: 'doomHoly', name: '순백의 대성기사', desc: '분홍 보석과 진주로 꾸민 순백·황금 성당 갑주', art: 'cos11', outfit: { h: 40, s: 0.35, v: 1.15 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xffd6e6, col2: 0xfff0c0, aura: 0.3, glow: 0.1, parts: 'holy', rate: 3, sheen: { rim: 0.48, sweep: 0.90, glint: 1.20, period: 4.2 } } },
      { id: 'doomDragon', name: '청룡의 군주', desc: '황금 용이 감아 오르는 비취빛 용린 갑주', art: 'cos12', outfit: { h: 150, s: 0.8, v: 0.5 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0x3ae0a0, col2: 0xffd86a, aura: 0.3, glow: 0.1, parts: 'qi', rate: 2.4, sheen: { rim: 0.40, sweep: 0.83, glint: 0.96, period: 3.8 } } },
      { id: 'doomFrost', name: '서리 성채의 기사', desc: '얼음 결정이 빛나는 은빛 성채 갑옷과 진주 망토', art: 'cos13', outfit: { h: 220, s: 0.6, v: 0.55 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xcfeaff, col2: 0xffffff, aura: 0.3, glow: 0.1, parts: 'rime', rate: 2.6, sheen: { rim: 0.51, sweep: 0.90, glint: 1.20, period: 3.4 } } },
      { id: 'doomPlume', name: '진홍 깃털 기사', desc: '붉은 깃털과 호박 보석의 진홍 기사 갑주', art: 'cos14', outfit: { h: 355, s: 0.85, v: 0.5 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xc8202a, col2: 0xffc060, aura: 0.3, glow: 0.1, parts: 'feather', rate: 2.2, sheen: { rim: 0.35, sweep: 0.75, glint: 0.96, period: 4.0 } } },
      { id: 'doomPrism', name: '오색 별빛 마녀', desc: '무지갯빛 수정 깃과 별 모자를 두른 밤하늘 마녀', art: 'cos15', outfit: { h: 268, s: 0.6, v: 0.85 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xd8c0ff, col2: 0xbff0ff, aura: 0.3, glow: 0.1, parts: 'prism', rate: 3, sheen: { rim: 0.45, sweep: 0.90, glint: 1.20, period: 3.6, rainbow: 0.75 } } },
      { id: 'doomRose', name: '루비 장미 마녀', desc: '루비 결정 날개와 붉은 장미의 검붉은 마녀 드레스', art: 'cos16', outfit: { h: 350, s: 0.85, v: 0.6 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xb0102e, col2: 0xffb0c0, aura: 0.3, glow: 0.1, parts: 'petal', rate: 2.2, sheen: { rim: 0.35, sweep: 0.75, glint: 1.08, period: 4.4 } } },
      { id: 'doomNight', name: '밤하늘 수정 마녀', desc: '은빛 거미줄 수정과 별이 박힌 검은 마녀 망토', art: 'cos17', outfit: { h: 240, s: 0.5, v: 0.45 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xb4b0ff, col2: 0xeef0ff, aura: 0.3, glow: 0.1, parts: 'stars', rate: 2.4, sheen: { rim: 0.45, sweep: 0.75, glint: 1.20, period: 4.6 } } },
      { id: 'doomClock', name: '시계태엽 가면 백작', desc: '호박빛 시계 지팡이와 비취 보석의 태엽 백작 옷', art: 'cos18', outfit: { h: 168, s: 0.7, v: 0.45 }, grade: 10, stat: 'finalPct', per: 0.000145, price: 120000,
        fx: { col: 0xffb24a, col2: 0x6af0c0, aura: 0.3, glow: 0.1, parts: 'tick', rate: 2.6, sheen: { rim: 0.38, sweep: 0.83, glint: 0.96, period: 3.0 } } },
      // 겨울 이벤트 한정 (2026-12-02, js/winter-event.js 눈송이 상점에서만 — 가격 없음, 다이아로 못 삼). 멸망 자리(grade 10)·강화는 멸망과
      // 같지만 능력 줄(per)은 0: 「눈꽃의 가호」 = 모든 피해에 따로 곱하는 배율 1 + base + perLv × (Lv - 1) (js/costume.js costumeWinterMul,
      // economy.js hitParts의 situ). 그림: 형 GPT D1·D2 (tools/cut-winter-art.py → art/cos29·cos29-v0~v3·cos-winterNoel).
      { id: 'winterNoel', name: '성야의 파수꾼', desc: '별 왕관과 전나무 망토를 두르고 작은 트리 등불을 든 성탄 밤의 파수꾼', art: 'cos29', outfit: { h: 140, s: 0.6, v: 0.45 }, grade: 10, stat: 'finalPct', per: 0,
        event: 'winter1', winter: { base: 0.03, perLv: 0.00245 },
        fx: { col: 0xffd879, col2: 0xcfe6ff, aura: 0.3, glow: 0.1, parts: 'stars', rate: 2.4, sheen: { rim: 0.45, sweep: 0.85, glint: 1.10, period: 3.8 } } }
    ],
    // enhance with diamonds: cost = upBase × upGrowth^grade × (1 + lv × upLv); a star every starEvery levels (+starBonus each);
    // 멸망 외형 (2026-11-23, 형: 외형만·다이아로 사기·3만): 능력치도 수집 보너스도 없이 모습과 발동 효과만. 산 것은 코스튬과 같은 칸
    // (costume.owned[id] = 1)에 남고, 강화는 없다. 그림·발동 효과는 js/doom-costumes.js가 붙인다. 형꺼만 — 친구꺼에서는 보이지 않는다.
    looks: [
      { id: 'doomBell', name: '검은 종의 파수꾼', desc: '종추를 내려치면 발밑 그림자가 둥근 웅덩이로 갈라져요', art: 'cos19', grade: 10, price: 30000, look: true },
      { id: 'doomDiver', name: '침몰선의 잠수사', desc: '잠수창의 눈이 켜지면 바닷물과 뱀장어가 창 안으로 빨려 들어요', art: 'cos20', grade: 10, price: 30000, look: true },
      { id: 'doomPuppet', name: '무너진 극장의 인형사', desc: '붉은 실이 당겨지면 도자기 가면이 뜯기고 안쪽의 웃음이 드러나요', art: 'cos21', grade: 10, price: 30000, look: true },
      { id: 'doomPotter', name: '금간 대지의 도공', desc: '검은 소매가 터지며 하얗게 달아오른 속이 드러나요', art: 'cos22', grade: 10, price: 30000, look: true },
      { id: 'doomBinder', name: '마지막 장의 제본사', desc: '책 투구가 턱처럼 벌어져 먹귀를 물고 책장에 눌러 찍어요', art: 'cos23', grade: 10, price: 30000, look: true },
      { id: 'doomTailor', name: '백야를 삼킨 재단사', desc: '흰 봉합실을 당기면 그림자의 솔기가 한 땀씩 뜯겨 벌어져요', art: 'cos24', grade: 10, price: 30000, look: true },
      { id: 'doomConductor', name: '마지막 열차의 차장', desc: '레버를 내리면 붉은 선로가 달려 나가 유령 그림자를 갈라요', art: 'cos25', grade: 10, price: 30000, look: true },
      { id: 'doomPilgrim', name: '말라붙은 바다의 순례자', desc: '유령 물고기의 물기를 끌어내 꼬리부터 소금뼈로 바스러뜨려요', art: 'cos26', grade: 10, price: 30000, look: true },
      { id: 'doomSurveyor', name: '지워진 왕국의 측량사', desc: '발밑에 등고선이 그려지고 땅이 지도처럼 접혀 그림자를 가둬요', art: 'cos27', grade: 10, price: 30000, look: true },
      { id: 'doomProjector', name: '최후의 영사기사', desc: '렌즈가 필름을 비추면 마지막 칸에서 긴 발톱의 귀신이 기어 나와요', art: 'cos28', grade: 10, price: 30000, look: true },
      // 금빛 원수 (2026-12-10, 형 GPT 군인 코스튬 — 형: 이거 하나만 멸망): 다른 멸망 외형과 같이 외형만·다이아 3만·형꺼만
      { id: 'doomMarshal', name: '금빛 원수', desc: '태양 지팡이를 높이 들면 금빛이 모였다가 쨍 터지고 발밑에 금빛 고리가 퍼져요', art: 'cos32', grade: 10, price: 30000, look: true }
    ],
    // every owned costume adds collect to all damage
    costumeConf: { maxLv: 50, upBase: 20, upGrowth: 1.6, upLv: 0.15, starEvery: 10, starBonus: 0.1, collect: 0.00171 },
    // shop packages (practice only, no real payment)
    // Packages (practice only, no real payment). cat = the shop section; need.tier = only after that job; limit = how
    // many times it can be bought. give: gems, goldMin (minutes of hunting gold at the current stage), potionMin (every
    // potion runs that much longer), pulls (free gear pulls), daily { days, gems } (claimed once a day), runeStone,
    // sigils, sigilStone. The plain gem shop is DATA.shop.
    // gems (2026-11-15, the user: "119,000원이 너무 짜, 5만으로, 전체 다이아 수정"): every package and the gem shop give gems
    // on one curve — 0.30 a won at 1,200원 rising to 0.42 at 119,000원 (bigger buys a little kinder), rounded.
    // 마력석 (mana) packages are new: 꾸러미 ≈ 60 stage-boss wins at 6-x, 상자 ≈ 400.
    packs: [
      // 겨울 신규 냥법사 (2026-11-17, the user: 곧 겨울, 신규로 오는 사람들을 위한 패키지 — 있는 것들 조합해서): once each, until
      // the end of February (until, KST). Gems stay on the shop curve; the rest (pulls, gold, potions, mana, runes, sigils —
      // the user: 겨울 패키지에 신성력하고 룬도) is the bonus. Runes and sigils wait in their bags until 3차 / 5차 opens them.
      { id: 'winterS', cat: 'winter', name: '첫눈 선물', won: 1200, icon: '❄️', limit: 1, cal: true, give: { gems: 480, pulls: 10, goldMin: 60, runes: [{ grade: 2, n: 1 }], sigils: [{ grade: 2, n: 1 }] } },
      { id: 'winterM', cat: 'winter', name: '눈사람 성장 상자', won: 9900, icon: '⛄', limit: 1, cal: true, give: { gems: 4000, pulls: 30, goldMin: 300, potionMin: 180, runes: [{ grade: 3, n: 2 }], runeStone: 1500, sigils: [{ grade: 3, n: 2 }] } },
      { id: 'winterL', cat: 'winter', name: '겨울왕국 대모험', won: 29900, icon: '🎄', limit: 1, cal: true, give: { gems: 12000, pulls: 100, goldMin: 600, potionMin: 360, mana: 100000, runes: [{ grade: 4, n: 2 }], runeStone: 5000, sigils: [{ grade: 4, n: 2 }], sigilStone: 3000 } },
      // off: kept for old saves and tests, not shown in 더보기 (2026-11-17, the user: 성장은 골드 꾸러미·마력석 꾸러미만, 룬하고 장비 뽑기는 빼)
      { id: 'dailyGem', cat: 'daily', name: '매일 다이아 7일', won: 6900, icon: '📅', give: { daily: { days: 7, gems: 340 } } },
      { id: 'goldS', cat: 'grow', name: '골드 꾸러미', won: 3300, icon: '💰', give: { goldMin: 120, gems: 1100 } },
      { id: 'goldL', off: true, cat: 'grow', name: '골드 금고', won: 12000, icon: '💰', give: { goldMin: 600, gems: 4500 } },
      { id: 'potion', off: true, cat: 'grow', name: '물약 꾸러미', won: 4900, icon: '🧪', give: { potionMin: 120, gems: 1700 } },
      { id: 'grow', off: true, cat: 'grow', name: '성장 한 번에', won: 15000, icon: '🎁', give: { goldMin: 300, potionMin: 180, gems: 5500 } },
      { id: 'manaS', cat: 'grow', name: '마력석 꾸러미', won: 5900, icon: '🔷', give: { mana: 30000, gems: 2000 } },
      { id: 'manaL', off: true, cat: 'grow', name: '마력석 상자', won: 33000, icon: '🔷', give: { mana: 200000, gems: 13000 } },
      { id: 'gear10', off: true, cat: 'gear', name: '장비 뽑기 10번', won: 3300, icon: '🎰', give: { pulls: 10, gems: 1100 } },
      { id: 'gear30', off: true, cat: 'gear', name: '장비 뽑기 30번', won: 8900, icon: '🎰', give: { pulls: 30, gems: 3100 } },
      { id: 'gear100', off: true, cat: 'gear', name: '장비 뽑기 100번', won: 27000, icon: '🎰', give: { pulls: 100, gems: 10300 } },
      { id: 'tier5', cat: 'tier', name: '5차 전직 축하', won: 9900, icon: '🎉', need: { tier: 5 }, limit: 1, give: { gems: 3500, runeStone: 3000 } },
      { id: 'tier8', cat: 'tier', name: '8차 전직 축하', won: 19900, icon: '🎉', need: { tier: 8 }, limit: 1, give: { gems: 7400, sigils: [{ grade: 4, n: 2 }], sigilStone: 5000 } },
      { id: 'tier10', cat: 'tier', name: '나무 전직 축하', won: 29900, icon: '🌳', need: { tier: 10 }, limit: 1, give: { gems: 11500, runeStone: 10000, sigils: [{ grade: 6, n: 1 }] } },
      { id: 'tier11', cat: 'tier', name: '물 전직 축하', won: 29900, icon: '💧', need: { tier: 11 }, limit: 1, give: { gems: 11500, runeStone: 10000, sigils: [{ grade: 6, n: 1 }] } },
      { id: 'tier12', cat: 'tier', name: '바람 전직 축하', won: 29900, icon: '🍃', need: { tier: 12 }, limit: 1, give: { gems: 11500, runeStone: 10000, sigils: [{ grade: 6, n: 1 }] } },
      { id: 'runeS', off: true, cat: 'rune', name: '룬석 꾸러미', won: 5900, icon: '🔮', give: { runeStone: 1500, gems: 2000 } },
      { id: 'runeL', off: true, cat: 'rune', name: '룬 승급 상자', won: 33000, icon: '🔮', give: { runeStone: 12000, gems: 13000 } },
      { id: 'sigilA', off: true, cat: 'rune', name: '신성력 전설 패키지', won: 12000, icon: '💠', give: { sigils: [{ grade: 3, n: 3 }], sigilStone: 2000, gems: 4500 } },
      { id: 'sigilB', off: true, cat: 'rune', name: '신성력 고대 패키지', won: 33000, icon: '💠', give: { sigils: [{ grade: 5, n: 2 }, { grade: 4, n: 2 }], sigilStone: 8000, gems: 13000 } },
      { id: 'sigilC', off: true, cat: 'rune', name: '신성력 불멸 패키지', won: 59000, icon: '💠', give: { sigils: [{ grade: 7, n: 1 }, { grade: 6, n: 2 }], sigilStone: 20000, gems: 24000 } },
      { id: 'sigilD', off: true, cat: 'rune', name: '신성력 멸망 패키지', won: 119000, icon: '💠', give: { sigils: [{ grade: 10, n: 1 }, { grade: 8, n: 2 }], sigilStone: 60000, gems: 50000 } },
      { id: 'mixed', off: true, cat: 'rune', name: '룬·신성력 성장 세트', won: 22000, icon: '🎁', give: { runeStone: 5000, sigils: [{ grade: 4, n: 1 }], sigilStone: 5000, gems: 8300 } }
    ],
    // 운영 달력 (2026-11-23, 형: 달력에 「패키지 2달」이라고 적으면 그 기간만 팔리고 끝나면 자동으로 안 팔리게): cal: true 패키지는
    // 서버 표 ops_calendar에 열린 기간에만 팔린다(서버 act가 확인). 이 목록은 그 표를 한 번도 못 받은 기기가 쓰는 처음 기간(KST 날짜).
    packCalDefault: [{ id: 'winterS', from: '2026-11-17', until: '2027-02-28' }, { id: 'winterM', from: '2026-11-17', until: '2027-02-28' }, { id: 'winterL', from: '2026-11-17', until: '2027-02-28' }],
    // the three star items (staff, cape, charm): level with gold, stars from boss shards
    divine: [
      { id: 'staff', name: '별무리 지팡이', desc: '별똥별 천 개를 묶어 만든 지팡이', stat: 'atkPct', per: 0.000333, icon: '🪄', kind: '무기' },
      { id: 'robe', name: '은하수 망토', desc: '밤하늘을 통째로 접어 만든 망토', stat: 'critDmg', per: 0.00005, icon: '🧥', kind: '방어구' },
      { id: 'charm', name: '태양 고양이 방울', desc: '울리면 보스가 움찔하는 황금 방울', stat: 'bossDmg', per: 0.000166, icon: '🔔', kind: '장신구' }
    ],
    divineConf: { unlockTier: 4, maxLv: 500, costBase: 5e5, costGrowth: 1.35, starMax: 20, starBonus: 0.25, shardBoss: 1, shardRegion: 5 },
    // training: talent tree (points from player level), marks + rank (mana stones), mana circle
    talents: [
      { id: 'tSkill', name: '마력 집중', row: 0, stat: 'skillDmg', per: 0.0067, max: 5, icon: '✨' },
      { id: 'tBoss', name: '보스 사냥꾼', row: 0, stat: 'bossDmg', per: 0.015, max: 5, icon: '🎯' },
      { id: 'tCrit', name: '발톱 갈기', row: 0, stat: 'critDmg', per: 0.0067, max: 5, icon: '🐾' },
      { id: 'tChain', name: '약점 공략', row: 1, stat: 'weakDmg', per: 0.0133, max: 10, icon: '🎯' },
      { id: 'tGold', name: '강철 수염', row: 2, stat: 'hp', per: 0.1, max: 5, icon: '💰' },
      { id: 'tXp', name: '호기심 많은 눈', row: 2, stat: 'xpMul', per: 0.06, max: 5, icon: '📚' },
      { id: 'tChain3', name: '폭주 증폭', row: 2, stat: 'surgeDmg', per: 0.02, max: 5, icon: '💥' },
      // 초월 row (2026-11-14). 이름은 성장 초월 줄과 겹치지 않게 (2026-12-04, 공개 전 점검 C6)
      { id: 'tManaBurst', name: '마력의 씨앗', row: 3, stat: 'hyperDmg', per: 0.0133, max: 5, icon: '⚡' },
      { id: 'tRift', name: '균열 걷기', row: 3, stat: 'ultimateDmg', per: 0.0133, max: 5, icon: '🌀' },
      { id: 'tOrigin', name: '태초의 숨결', row: 3, stat: 'finalPct', per: 0.0067, max: 5, icon: '🌟' },
      // 크리티컬 row (2026-11-16): a rate talent and a damage talent per crit tier, 2 levels each (+5%p rate / +5% damage a
      // level), open once that tier is open; they do not go past their max. stat/per are filled in below.
      { id: 'tcCritR', name: '매서운 눈빛', row: 4, crit: 0, kind: 'rate', max: 2, icon: '🎯' }, { id: 'tcCritD', name: '날카로운 발톱', row: 4, crit: 0, kind: 'dmg', max: 2, icon: '🐾' },
      { id: 'tcCriticalR', name: '연속 포착', row: 4, crit: 1, kind: 'rate', max: 2, icon: '🔆' }, { id: 'tcCriticalD', name: '이어치기', row: 4, crit: 1, kind: 'dmg', max: 2, icon: '🔥' },
      { id: 'tcSuperR', name: '번뜩이는 감각', row: 4, crit: 2, kind: 'rate', max: 2, icon: '✨' }, { id: 'tcSuperD', name: '빛나는 발톱', row: 4, crit: 2, kind: 'dmg', max: 2, icon: '☀️' },
      { id: 'tcUltraR', name: '약점 간파', row: 4, crit: 3, kind: 'rate', max: 2, icon: '👁️' }, { id: 'tcUltraD', name: '한계 돌파', row: 4, crit: 3, kind: 'dmg', max: 2, icon: '💢' },
      { id: 'tcHyperR', name: '초감각', row: 4, crit: 4, kind: 'rate', max: 2, icon: '💡' }, { id: 'tcHyperD', name: '천둥의 일격', row: 4, crit: 4, kind: 'dmg', max: 2, icon: '⚡' },
      { id: 'tcMegaR', name: '별의 인도', row: 4, crit: 5, kind: 'rate', max: 2, icon: '🌠' }, { id: 'tcMegaD', name: '은하의 힘', row: 4, crit: 5, kind: 'dmg', max: 2, icon: '🌌' },
      { id: 'tcUltiR', name: '운명 포착', row: 4, crit: 6, kind: 'rate', max: 2, icon: '🎲' }, { id: 'tcUltiD', name: '최후의 심판', row: 4, crit: 6, kind: 'dmg', max: 2, icon: '⚖️' },
      { id: 'tcAlphaR', name: '기원의 눈', row: 4, crit: 7, kind: 'rate', max: 2, icon: '🌱' }, { id: 'tcAlphaD', name: '태초의 일격', row: 4, crit: 7, kind: 'dmg', max: 2, icon: '☄️' },
      { id: 'tcOmegaR', name: '종언의 예감', row: 4, crit: 8, kind: 'rate', max: 2, icon: '🔚' }, { id: 'tcOmegaD', name: '종극의 일격', row: 4, crit: 8, kind: 'dmg', max: 2, icon: '🩸' },
      { id: 'tcEterR', name: '불변의 의지', row: 4, crit: 9, kind: 'rate', max: 2, icon: '♾️' }, { id: 'tcEterD', name: '영원의 마력', row: 4, crit: 9, kind: 'dmg', max: 2, icon: '💠' },
      { id: 'tcGenR', name: '창세의 계시', row: 4, crit: 10, kind: 'rate', max: 2, icon: '🌅' }, { id: 'tcGenD', name: '창세의 권능', row: 4, crit: 10, kind: 'dmg', max: 2, icon: '🌞' }
    ],
    // row 4 (크리티컬) needs no points above it: each talent opens with its crit tier
    talentConf: { levelsPerPoint: 20, rowLevel: [10, 120, 300, 300, 10], rowNeed: [0, 8, 13, 14, 0], critPer: { rate: 0.05, dmg: 0.05 } },
    marks: [
      { id: 'mStar', name: '별의 징표', stat: 'atkPct', per: 0.0022, icon: '⭐' },
      { id: 'mClaw', name: '발톱의 징표', stat: 'critRate', per: 0.001, icon: '🐾' },
      { id: 'mMoon', name: '달의 징표', stat: 'critDmg', per: 0.00037, icon: '🌙' },
      { id: 'mComet', name: '혜성의 징표', stat: 'superRate', per: 0.0008, icon: '☄️' },
      { id: 'mCrown', name: '왕관의 징표', stat: 'bossDmg', per: 0.000425, icon: '👑' },
      { id: 'mBook', name: '마도서의 징표', stat: 'skillDmg', per: 0.000185, icon: '📕' },
      // extra marks (2026-11-14): open at openRank, not needed for rank up
      { id: 'mArcane', name: '비전의 징표', stat: 'alphaDmg', per: 0.00037, icon: '🔮', extra: true, openRank: 3 },
      { id: 'mJudge', name: '심판의 징표', stat: 'surgeDmg', per: 0.000466, icon: '⚖️', extra: true, openRank: 3 }   // 폭주 피해 (2026-12-04 공개 전 점검 C5: 왕관의 징표와 효과가 똑같았음 — 형 저장 보스 DPS 그대로인 값)
    ],
    // 2026-11-15 (user): 6 → 10 steps, the four new ones packed between Lv.745 and 800 (the level cap stays 800)
    rankConf: { names: ['견습 마법사', '정식 마법사', '숙련 마법사', '상급 마법사', '대마법사', '현자', '천상 마법사', '성좌 마법사', '별빛 군주', '시공의 지배자', '태초의 마법왕'], capPerRank: 20, rankLevel: [0, 60, 150, 260, 400, 560, 720, 745, 765, 785, 800], rankCost: [0, 300, 1500, 6000, 25000, 100000, 400000, 1600000, 6400000, 25000000, 100000000], rankFinal: 0.005, overMarks: 100, markBase: 5, markGrowth: 1.07 },
    circleConf: { base: 20, growth: 1.06, perLv: 0.00019, tierEvery: 25, tierFinal: 0.0055, maxLv: 225, capLv: 300 },   // capLv: 한계점 (2026-12-02)
    manaConf: { bossBase: 2, bossPerStage: 0.3, bossGrowth: 1.012, regionMul: 5 },
    // element weakness: a skill whose element the region is weak to hits ×weak (×(1 + 약점 피해) on top)
    // mana surge: every cast fills the gauge by 1 (×(1 + 충전 속도)); when it reaches charge the next cast hits ×mul (×(1 + 폭주 피해))
    elements: { paw: { name: '냥냥', color: '#ff8fd8' }, fire: { name: '불', color: '#ff6a2b' }, bolt: { name: '번개', color: '#7fc8ff' }, ice: { name: '얼음', color: '#9fe8ff' },
      star: { name: '별', color: '#ffe14a' }, moon: { name: '달', color: '#c8c0ff' }, sun: { name: '태양', color: '#ffb02e' }, void: { name: '어둠', color: '#b04bff' }, wood: { name: '나무', color: '#5cbf3a' }, water: { name: '물', color: '#3a8cff' }, wind: { name: '바람', color: '#4fe3b8' }, all: { name: '모든 원소', color: '#ffffff' } },
    weakConf: { mul: 1.6 },
    surgeConf: { charge: 10, mul: 4, spillDmg: 0.05 },   // spillDmg (2026-12-02): 충전 10 넘친 1마다 폭주 피해 +5%
    // 성장 예산표 (2026-12-02): 줄 값은 gear.potValue 가 q·등급으로 매번 셈. 멸망 줄 최대 = max × (1 + 9 × 0.15) = max × 2.35,
    // 21줄(3줄 × 7칸)이 다 약점 피해여도 +30% 안
    potConf: { cost: 40, lines: 3, gradeMul: 0.15, stats: [
      { stat: 'atkPct', min: 0.0042, max: 0.0179 }, { stat: 'critRate', min: 0.00042, max: 0.00179 }, { stat: 'critDmg', min: 0.00315, max: 0.0126 },
      { stat: 'superRate', min: 0.000315, max: 0.00136 }, { stat: 'bossDmg', min: 0.0042, max: 0.0179 }, { stat: 'skillDmg', min: 0.0042, max: 0.0179 }, { stat: 'weakDmg', min: 0.0015, max: 0.00598 },
      // 초월 crit damages (2026-11-14)
      { stat: 'hyperDmg', min: 0.0042, max: 0.0179 }, { stat: 'megaDmg', min: 0.00315, max: 0.0137 }, { stat: 'alphaDmg', min: 0.00263, max: 0.0084 }] },
    gearCodex: { gradePoints: 5, max: 0.105, k: 30000 },   // 2026-12-02: 공격력 % = max × (1 − e^(−보유 레벨 합/k))
    // bag: subMul = power step between I~IV of one grade; ownedFrac = owned effect as a share of the worn effect
    // starMax/starLv/starMul/starFinal: transcend stars (each needs max level and copies of the same item)
    // oldLvPer: 성장 예산표 전 레벨 한 칸 몫 — 가방 생기기 전 아주 옛 저장의 장비 레벨을 예전과 같은 칸 수로 옮길 때만 (gear.migrateBag)
    bagConf: { ringBoss: 1.0, subMul: 1.06, lvPer: 0.003, oldLvPer: 0.01, maxLvBase: 100, lvCostBase: 120, lvCostGrowth: 1.035, lvCostTier: 0.4, mergeCount: 3, ownedFrac: 0.04, tierPoints: 5,
      starMax: 5, starLv: 50, starMul: 0.15, starFinal: 0.00007, starGold: 20,
      // 골드 허리띠는 예전 값 그대로 (2026-12-02 성장 예산표 — 골드 경제 안 건드림)
      gold: { subMul: 1.22, lvPer: 0.01, starMul: 0.3, ownedFrac: 0.25 } },
    // runes: six stones levelled with rune stones; resonance = lowest rune level / resEvery
    runes: [
      // w = how often the kind comes from drops and summons (among the kinds that are open)
      { id: 'rFire', name: '불꽃 룬', stat: 'atkPct', per: 0.000361, icon: '🔥', color: '#ff6a2b', w: 13 },
      { id: 'rWind', name: '바람 룬', stat: 'surgeRate', per: 0.000665, icon: '🍃', color: '#5fe39a', w: 13 },
      { id: 'rEarth', name: '대지 룬', stat: 'bossDmg', per: 0.000179, icon: '🪨', color: '#c99a5b', w: 13 },
      { id: 'rDark', name: '어둠 룬', stat: 'skillDmg', per: 0.000115, icon: '🌑', color: '#a77bff', w: 13 },
      { id: 'rOrigin', name: '태초 룬', stat: 'finalPct', per: 0.000035, icon: '🌟', color: '#ffffff', w: 4 },
      // crit runes. crit = the tier it is about (it only drops once that tier is open), kind = 'rate' or 'dmg'.
      // 기존 계열 (치명타~알파): the old runes keep their names and numbers (2026-11-16, the user: keep what was invested);
      // the new ones of this family work the same way — rate in %p, damage in 배, nothing capped.
      { id: 'rWave', name: '물결 룬', stat: 'critDmg', per: 0.000136, crit: 0, kind: 'dmg', icon: '🌊', color: '#3fb6ff', w: 13 },
      { id: 'rLight', name: '빛의 룬', stat: 'superDmg', per: 0.000091, crit: 2, kind: 'dmg', icon: '☀️', color: '#ffe14a', w: 13 },
      { id: 'rBolt', name: '천둥 룬', stat: 'hyperDmg', per: 0.000091, crit: 4, kind: 'dmg', icon: '⚡', color: '#5ff4ff', w: 6 },
      { id: 'rNebula', name: '성운 룬', stat: 'megaDmg', per: 0.000091, crit: 5, kind: 'dmg', icon: '🌌', color: '#ff4fa8', w: 6 },
      { id: 'rComet', name: '혜성 룬', stat: 'alphaDmg', per: 0.000091, crit: 7, kind: 'dmg', icon: '☄️', color: '#7dff6a', w: 6 },
      { id: 'rUltraD', name: '격파의 룬', stat: 'ultraDmg', per: 0.000091, crit: 3, kind: 'dmg', icon: '💢', color: '#b05bff', w: 4 },
      { id: 'rUltiD', name: '심판의 룬', stat: 'ultimateDmg', per: 0.000091, crit: 6, kind: 'dmg', icon: '⚖️', color: '#e6e6ff', w: 4 },
      { id: 'rCritR', name: '예리함의 룬', stat: 'critRate', per: 0.00007, crit: 0, kind: 'rate', icon: '🎯', color: '#ffd84a', w: 4 },
      { id: 'rCriticalR', name: '집중의 룬', stat: 'criticalRate', per: 0.00007, crit: 1, kind: 'rate', icon: '🔆', color: '#ffc870', w: 4 },
      { id: 'rCriticalD', name: '연격의 룬', stat: 'criticalDmgPct', per: 0.000136, crit: 1, kind: 'dmg', icon: '🔥', color: '#ffb84a', w: 6 },
      { id: 'rSuperR', name: '섬광의 룬', stat: 'superRate', per: 0.00007, crit: 2, kind: 'rate', icon: '✨', color: '#ff9a5a', w: 4 },
      { id: 'rUltraR', name: '통찰의 룬', stat: 'ultraRate', per: 0.00007, crit: 3, kind: 'rate', icon: '👁️', color: '#d07bff', w: 4 },
      { id: 'rHyperR', name: '직감의 룬', stat: 'hyperRate', per: 0.00007, crit: 4, kind: 'rate', icon: '💡', color: '#8ff9ff', w: 4 },
      { id: 'rMegaR', name: '별무리의 룬', stat: 'megaRate', per: 0.00007, crit: 5, kind: 'rate', icon: '🌠', color: '#ff86c8', w: 4 },
      { id: 'rUltiR', name: '운명의 룬', stat: 'ultimateRate', per: 0.00007, crit: 6, kind: 'rate', icon: '🎲', color: '#f3f3f8', w: 4 },
      { id: 'rAlphaR', name: '기원의 룬', stat: 'alphaRate', per: 0.00007, crit: 7, kind: 'rate', icon: '🌱', color: '#a6ff8f', w: 4 },
      // 각성 계열 (오메가·이터널·제네시스): awaken = worn only in the awakening slots (runeConf.awakenSlots), opened with 오메가.
      // Rate in %p, damage in % (×(1+%)), per level runeConf.critPer; all awakened runes worn add at most
      // critConf.caps.rune to one tier. stat/per are filled in below.
      { id: 'rOmegaR', name: '종언의 룬', crit: 8, kind: 'rate', awaken: true, icon: '🔚', color: '#ff7a6a', w: 5 },
      { id: 'rOmegaD', name: '종극의 룬', crit: 8, kind: 'dmg', awaken: true, icon: '🩸', color: '#ff4a3a', w: 5 },
      { id: 'rEterR', name: '불변의 룬', crit: 9, kind: 'rate', awaken: true, icon: '♾️', color: '#8fb0ff', w: 5 },
      { id: 'rEterD', name: '영원의 룬', crit: 9, kind: 'dmg', awaken: true, icon: '💠', color: '#5a8cff', w: 5 },
      { id: 'rGenR', name: '여명의 룬', crit: 10, kind: 'rate', awaken: true, icon: '🌅', color: '#fff0b0', w: 5 },
      { id: 'rGenD', name: '창세의 룬', crit: 10, kind: 'dmg', awaken: true, icon: '🌞', color: '#ffe27a', w: 5 }
    ],
    // each rune has a grade (hiGrades): the level cap is lvPerGrade × (grade + 1), promoting needs the cap and rune stones,
    // and each grade adds gradeStep to the rune's effect
    // 합성 확률 (2026-11-17, the user: 천상 50 · 혼돈 20 · 멸망 10, 실패하면 합성하려던 것 1개만 돌려주기, 천장 보험): fusing INTO these grades
    // (DATA.hiGrades index) of runes and sigils may fail; below 천상 it always works. Each failure in a row adds pityStep to the next
    // try (천상 100 % after 5, 혼돈 after 10, 멸망 after 18), kept apart for runes and sigils and for each grade; a success resets it.
    fuseConf: { rate: { 8: 0.5, 9: 0.2, 10: 0.1 }, pityStep: { 8: 0.1, 9: 0.08, 10: 0.05 } },
    fieldLoot: {
      runeChance: 0.0005, sigilChance: 0.0005,
      earlyGrades: [0, 50, 40, 10], lateGrades: [0, 38, 35, 20, 4, 3],
      earlyFlash: 3, lateFlash: 4
    },
    runeConf: { unlockTier: 3, costBase: 3, costGrowth: 1.045, lvPerGrade: 20, gradeStep: 0.25, gradeCostBase: 150, gradeCostGrowth: 2.4,
      resEvery: 10, resFinal: 0.00105, bossStone: 1, regionStone: 6, dungeonPerKill: 0.6,
      // rune items (2026-11-14): seven slots, a bag, drops, summons; three of a kind and grade fuse into the next grade
      slots: 7, awakenSlots: 2, cap: 300, reserveMax: 100, critPer: { rate: 0.00025, dmg: 0.0005 }, dropRate: 0.25, regionDrops: 1, dungeonPerRune: 20,
      summon: { 5: 200, 10: 380 }, summonTable: [40, 32, 18, 7, 2.4, 0.5, 0.1, 0, 0, 0, 0],
      dropTable: [[70, 25, 5, 0, 0, 0, 0, 0, 0, 0, 0], [50, 32, 14, 4, 0, 0, 0, 0, 0, 0, 0], [35, 33, 20, 9, 3, 0, 0, 0, 0, 0, 0], [25, 30, 25, 13, 6, 1, 0, 0, 0, 0, 0]],
      dismantleBase: [10, 24, 58, 138, 332, 796, 1911, 4586, 11007, 26417, 63400] },
    // sigils (신성력): random gems with a grade, a quality and one stat; only equipped ones count
    // 2026-11-16: the old options keep their numbers (base × the grade table, nothing capped); the gaps of 치명타~알파 are
    // filled the same way. crit = the tier (only rolls once it is open). The 각성 options (오메가·이터널·제네시스,
    // awaken) are worn only in the awakening slots, grow gently (sigilConf.critRate / critDmg), add % damage (×(1+%)) and
    // add at most critConf.caps.sigil to one tier.
    sigilStats: [
      { stat: 'superRate', base: 0.00497, crit: 2, icon: '✴️' }, { stat: 'ultraRate', base: 0.00497, crit: 3, icon: '💫' }, { stat: 'hyperRate', base: 0.00497, crit: 4, icon: '🌀' },
      { stat: 'megaRate', base: 0.00497, crit: 5, icon: '🌟' }, { stat: 'critDmg', base: 0.01, crit: 0, icon: '🗡️' }, { stat: 'criticalDmgPct', base: 0.00749, crit: 1, icon: '🔥' }, { stat: 'criticalRate', base: 0.00497, crit: 1, icon: '🔆' }, { stat: 'superDmg', base: 0.005, crit: 2, icon: '⚡' },
      { stat: 'skillDmg', base: 0.007, icon: '📜' }, { stat: 'bossDmg', base: 0.0125, icon: '👹' }, { stat: 'weakDmg', base: 0.00997, icon: '🎯' },
      { stat: 'surgeDmg', base: 0.015, icon: '💥' }, { stat: 'atkPct', base: 0.03, icon: '🐾' },
      { stat: 'hyperDmg', base: 0.005, crit: 4, icon: '🌀' }, { stat: 'megaDmg', base: 0.005, crit: 5, icon: '🌟' }, { stat: 'alphaDmg', base: 0.005, crit: 7, icon: '☄️' },
      { stat: 'ultimateRate', base: 0.00497, crit: 6, icon: '🎲' }, { stat: 'alphaRate', base: 0.00497, crit: 7, icon: '🌱' },
      { stat: 'ultraDmg', base: 0.005, crit: 3, icon: '💢' }, { stat: 'ultimateDmg', base: 0.005, crit: 6, icon: '⚖️' },
      { stat: 'omegaRate', crit: 8, kind: 'rate', awaken: true, icon: '🔚' }, { stat: 'omegaDmg', crit: 8, kind: 'dmg', awaken: true, icon: '🩸' },
      { stat: 'eternalRate', crit: 9, kind: 'rate', awaken: true, icon: '♾️' }, { stat: 'eternalDmg', crit: 9, kind: 'dmg', awaken: true, icon: '💠' },
      { stat: 'genesisRate', crit: 10, kind: 'rate', awaken: true, icon: '🌅' }, { stat: 'genesisDmg', crit: 10, kind: 'dmg', awaken: true, icon: '🌞' }
    ],
    // critRate/critDmg: an awakened option = base × (1 + step × grade) × (0.85 + 0.15 × quality); awakenSlots: its own slots
    sigilConf: { unlockTier: 5, cap: 300, reserveMax: 100, awakenSlots: 2, critRate: { base: 0.015, step: 0.25 }, critDmg: { base: 0.025, step: 0.6 }, slotsBase: 4, slotsPer: 10, slotsMax: 20, lvCostBase: 20, lvCostGrowth: 1.09, lvFinal: 0.00014, lvMax: 300,
      dropRate: 0.3, regionDrops: 1, summon: { 5: 200, 10: 380 },
      // 신성석 from bosses (2026-11-17, the user: 보스한테 룬석 + 신성석도 — 강화할 때 필요): as rune stones, +25 % a region × the
      // difficulty's gemMul; twice the rune stones (more pushed the 일반 final boss too early, tests/balance)
      bossStone: 2, regionStone: 12,
      gradeMul: [1, 1.3, 1.7, 2.2, 2.9, 3.8, 4.9, 6.4, 8.3, 10.8, 14], stones: [2, 5, 12, 30, 75, 180, 420, 1000, 2400, 5600, 13000],
      dropTable: [[70, 25, 5, 0, 0, 0, 0, 0, 0, 0, 0], [50, 32, 14, 4, 0, 0, 0, 0, 0, 0, 0], [35, 33, 20, 9, 3, 0, 0, 0, 0, 0, 0], [25, 30, 25, 13, 6, 1, 0, 0, 0, 0, 0]],
      summonTable: [40, 32, 18, 7, 2.4, 0.5, 0.1, 0, 0, 0, 0] },
    // alchemy: timed potions; levels come from brewing
    potions: [
      { id: 'rage', name: '분노의 물약', stat: 'potion', val: 0.3, icon: '🧪', desc: '모든 피해' },
      { id: 'luck', name: '체력 물약', stat: 'potionHp', val: 1, icon: '🍯', desc: '최대 체력' },
      { id: 'wisdom', name: '지혜의 물약', stat: 'potionXp', val: 1, icon: '📘', desc: '경험치 획득' }
    ],
    alchConf: { unlockTier: 2, minutes: 20, minPerLv: 1, effPerLv: 0.03, brewsPerLv: 5, maxLv: 30, capLv: 60, costSec: 120, stackCap: 2 },   // capLv: 한계점 (2026-12-02)
    dungeons: [
      { id: 'gold', name: '황금 고양이 굴', desc: '30초 동안 몰려오는 황금 몬스터를 잡은 만큼 골드', icon: '💰', time: 30 },
      { id: 'mana', name: '마력의 탑', desc: '30초 동안 마력 골렘에게 준 피해만큼 마력석', icon: '🔷', time: 30 },
      { id: 'gem', name: '보석 동굴', desc: '30초 동안 잡은 보석 몬스터만큼 다이아', icon: '💎', time: 30 },
      { id: 'rune', name: '룬의 신전', desc: '30초 동안 잡은 룬 정령만큼 룬석, 20마리마다 룬 1개', icon: '🔮', time: 30, unlockTier: 3 }
    ],
    dungeonConf: { tickets: 3, unlockTier: 2, goldPerKill: 5, gemPerKill: 1, gemCap: 150, golemHpMul: 40, golemGrowth: 1.6, manaLvMul: 0.25 },
    relicSummon: { cost: { 5: 150, 10: 280, 100: 2500 }, divineRate: 0.08, maxLv: 100, divineMaxLv: 50, refund: 8 },
    // ten crit tiers (2026-11-16 정비): each one is rolled only after the one below it lands. Every tier has a rate
    // (rate: the stat key, 0~1, at most 100%) and a damage multiplier (dmg: the stat key; base + '배' bonuses, then
    // × (1 + dmgPct) — the '%' bonuses of runes, sigils, talents and the rate past 100%). rateRow/dmgRow: the 성장 rows.
    critTiers: [
      { id: 'crit', short: '치명타', name: '치명타', color: '#ffd84a', rate: 'critRate', dmg: 'critDmg', rateRow: 'crit', dmgRow: 'critDmg' },
      // 크리티컬 (2026-11-17, 형: 치명타 다음 단계): 2차부터, 확률은 처음부터 100% (뒤 단계가 줄지 않게), 피해는 ×1부터 성장·룬·신성력·특성으로
      { id: 'critical', short: '크리티컬', name: '크리티컬', color: '#ffb84a', rate: 'criticalRate', dmg: 'criticalDmg', rateRow: 'criticalCrit', dmgRow: 'criticalDmg' },
      { id: 'super', short: '테라', name: '테라 크리티컬', color: '#ff7a3a', rate: 'superRate', dmg: 'superDmg', rateRow: 'superCrit', dmgRow: 'superDmg' },
      { id: 'ultra', short: '루나', name: '루나 크리티컬', color: '#d07bff', rate: 'ultraRate', dmg: 'ultraDmg', rateRow: 'ultraCrit', dmgRow: 'ultraDmg' },
      { id: 'hyper', short: '솔라', name: '솔라 크리티컬', color: '#5ff4ff', rate: 'hyperRate', dmg: 'hyperDmg', rateRow: 'hyperCrit', dmgRow: 'hyperDmg' },
      { id: 'mega', short: '노바', name: '노바 크리티컬', color: '#ff4fa8', rate: 'megaRate', dmg: 'megaDmg', rateRow: 'megaCrit', dmgRow: 'megaDmg' },
      { id: 'ultimate', short: '오라', name: '오라 크리티컬', color: '#ffffff', rate: 'ultimateRate', dmg: 'ultimateDmg', rateRow: 'ultimateCrit', dmgRow: 'ultimateDmg' },
      { id: 'alpha', short: '제로', name: '제로 크리티컬', color: '#7dff6a', rate: 'alphaRate', dmg: 'alphaDmg', rateRow: 'alphaCrit', dmgRow: 'alphaDmg' },
      { id: 'omega', short: '오메가', name: '오메가 크리티컬', color: '#ff4a3a', rate: 'omegaRate', dmg: 'omegaDmg', rateRow: 'omegaCrit', dmgRow: 'omegaDmg' },
      { id: 'eternal', short: '이터널', name: '이터널 크리티컬', color: '#5a8cff', rate: 'eternalRate', dmg: 'eternalDmg', rateRow: 'eternalCrit', dmgRow: 'eternalDmg' },
      { id: 'genesis', short: '에온', name: '에온 크리티컬', color: '#ffe27a', rate: 'genesisRate', dmg: 'genesisDmg', rateRow: 'genesisCrit', dmgRow: 'genesisDmg' }
    ],
    // 각성 (2026-11-16): a free rune or sigil of grade 'from' (불멸) or higher gives shards[grade - from] 각성 파편 when it is
    // taken apart; craftCost shards make one awakened rune or sigil of the chosen kind at craftGrade (불멸)
    awakenConf: { from: 7, shards: [1, 3, 9, 27], craftCost: 30, craftGrade: 7 },
    // 넘침 사슬 (2026-12-02): a tier's rate past 100% flows into the next open tier's rate, carry for each 1%p; the last open
    // tier turns what it can not use into its damage %, lastPer for each 1%p (economy.js chainRates).
    // caps: what runes, sigils and talents can add to ONE tier at most, summed over everything worn (rate in %p, dmg in %)
    // overScale (성장 예산표 2026-12-02): 크리 단계 피해 %로 가는 한계 돌파 몫에 곱함 — 크리 줄은 단계마다 확률·피해 둘이라
    critConf: { carry: 1, lastPer: 0.5, overScale: 0.1,
      caps: { rune: { rate: 0.10, dmg: 0.20 }, sigil: { rate: 0.10, dmg: 0.20 }, talent: { rate: 0.10, dmg: 0.10 } } },
    upgrades: {
      atk: { name: '공격력', costBase: 10, costGrowth: 1.12, max: null },
      speed: { name: '공격 속도', costBase: 50, costGrowth: 1.16, max: 100 },
      crit: { name: '치명타 확률', costBase: 40, costGrowth: 1.14, max: 140 },
      critDmg: { name: '치명타 피해', costBase: 60, costGrowth: 1.1, max: 4500, noOver: true },   // 최대 (2026-12-03, 형: 「최대 레벨 두기」): 효과가 95% 찬 곳 — 그 뒤로는 한 번에 +0.007% 밑이었음
      gold: { name: '체력', costBase: 30, costGrowth: 1.1, max: null },   // 2026-12-05: 골드 획득 → 체력 (저장 칸 이름 gold 그대로, 키운 레벨이 그대로 체력)
      mastery: { name: '마법 숙련', costBase: 200, costGrowth: 1.12, max: 2400, noOver: true },   // 최대 (2026-12-03, 형): 효과 95% (1 - e^-3)
      // 크리티컬 (2026-11-17): 확률은 기본 100% — 올린 만큼은 100% 를 넘어 크리티컬 피해로 (critConf.overPer), 피해 ×1 + 레벨당 0.003 (최대 ×1.9)
      criticalCrit: { name: '크리티컬 확률', costBase: 2e7, costGrowth: 1.14, max: 100, tier: 2 },
      criticalDmg: { name: '크리티컬 피해', costBase: 1e7, costGrowth: 1.1, max: 300, tier: 2, per: 0.003 },   // 밸런스 시뮬 (tools/sim.cjs, 시드 6개): 원래보다 약 5% 빠름
      superCrit: { name: '테라 크리티컬 확률', costBase: 2e6, costGrowth: 1.14, max: 100, tier: 3 },
      // 2026-11-16: every tier has a damage row too (슈퍼·울트라·하이퍼 had none); it opens with the tier's rate row.
      // per = '배' a level for the new damage rows: at the max they double the tier's base (the old ones keep highDmgPerLevel)
      superDmg: { name: '테라 크리티컬 피해', costBase: 1e6, costGrowth: 1.1, max: 300, tier: 3, per: 0.0013 },
      ultraCrit: { name: '루나 크리티컬 확률', costBase: 2e11, costGrowth: 1.14, max: 100, tier: 5 },
      ultraDmg: { name: '루나 크리티컬 피해', costBase: 1e11, costGrowth: 1.1, max: 300, tier: 5, per: 0.0013 },
      hyperCrit: { name: '솔라 크리티컬 확률', costBase: 1.5e16, costGrowth: 1.14, max: 100, tier: 7 },
      hyperDmg: { name: '솔라 크리티컬 피해', costBase: 7.5e15, costGrowth: 1.1, max: 300, tier: 7, per: 0.0013 },
      // need: [upgrade, level] that must be reached first (the tier below)
      megaCrit: { name: '노바 크리티컬 확률', costBase: 1e20, costGrowth: 1.14, max: 100, need: ['hyperCrit', 50] },
      megaDmg: { name: '노바 크리티컬 피해', costBase: 5e19, costGrowth: 1.1, max: 300, need: ['hyperCrit', 50], per: 0.0013 },
      ultimateCrit: { name: '오라 크리티컬 확률', costBase: 5e24, costGrowth: 1.14, max: 100, need: ['megaCrit', 50] },
      ultimateDmg: { name: '오라 크리티컬 피해', costBase: 2.5e24, costGrowth: 1.1, max: 300, need: ['megaCrit', 50], per: 0.0013 },
      alphaCrit: { name: '제로 크리티컬 확률', costBase: 2e29, costGrowth: 1.14, max: 100, need: ['ultimateCrit', 50] },
      alphaDmg: { name: '제로 크리티컬 피해', costBase: 1e29, costGrowth: 1.1, max: 300, need: ['ultimateCrit', 50], per: 0.0013 },
      // 2026-11-16: three more tiers. Each opens at the tier below's rate Lv.70 plus a late goal (diff: the hardest
      // difficulty reached, 2 = 루나틱, 4 = 엘리멘탈). Their own multiplier is ×2 on top of everything below.
      omegaCrit: { name: '오메가 크리티컬 확률', costBase: 1e34, costGrowth: 1.14, max: 100, need: ['alphaCrit', 70], tier: 10 },
      omegaDmg: { name: '오메가 크리티컬 피해', costBase: 5e33, costGrowth: 1.1, max: 300, need: ['alphaCrit', 70], tier: 10, per: 0.0013 },
      eternalCrit: { name: '이터널 크리티컬 확률', costBase: 5e38, costGrowth: 1.14, max: 100, need: ['omegaCrit', 70], tier: 10, diff: 2 },
      eternalDmg: { name: '이터널 크리티컬 피해', costBase: 2.5e38, costGrowth: 1.1, max: 300, need: ['omegaCrit', 70], tier: 10, diff: 2, per: 0.0013 },
      genesisCrit: { name: '에온 크리티컬 확률', costBase: 2e43, costGrowth: 1.14, max: 100, need: ['eternalCrit', 70], tier: 10, diff: 4 },
      genesisDmg: { name: '에온 크리티컬 피해', costBase: 1e43, costGrowth: 1.1, max: 300, need: ['eternalCrit', 70], tier: 10, diff: 4, per: 0.0013 },
      // 초월 (2026-11-14): open when the stat before is maxed; adds = bonus per level (same keys as gear/relic bonuses).
      // costBase = the needed stat's last level cost. judge/origin/doomClaw/elemRule open inside the main story (user 2026-11-14).
      catEye: { name: '고양이의 눈빛', costBase: 3.25e9, costGrowth: 1.1, max: 200, need: ['crit', 140], adds: { superDmg: 0.001 }, ascend: true },
      manaBurst: { name: '마력 해방', costBase: 8.6e11, costGrowth: 1.1, max: 200, need: ['superCrit', 100], adds: { hyperDmg: 0.001 }, ascend: true },
      resonance: { name: '극한 공명', costBase: 8.6e16, costGrowth: 1.1, max: 200, need: ['ultraCrit', 100], adds: { megaDmg: 0.001 }, ascend: true },
      rift: { name: '차원 파열', costBase: 6.45e21, costGrowth: 1.1, max: 200, need: ['hyperCrit', 100], adds: { ultimateDmg: 0.001 }, ascend: true },
      arcane: { name: '비전 폭발', costBase: 4.3e25, costGrowth: 1.1, max: 200, need: ['megaCrit', 100], adds: { alphaDmg: 0.001 }, ascend: true },
      judge: { name: '왕의 심판', costBase: 2.23e26, costGrowth: 1.1, max: 200, need: ['ultimateCrit', 30], adds: { bossDmg: 0.0015 }, ascend: true },
      origin: { name: '태초의 섭리', costBase: 2e29, costGrowth: 1.1, max: 200, need: ['alphaCrit', 1], adds: { finalPct: 0.001 }, ascend: true },
      haste: { name: '시간 가속', costBase: 1.2e8, costGrowth: 1.1, max: 200, need: ['speed', 100], adds: { skillDmg: 0.0015 }, ascend: true },
      doomClaw: { name: '파멸의 발톱', costBase: 7.35e25, costGrowth: 1.1, max: 200, need: ['megaDmg', 150], adds: { finalPct: 0.00214 }, ascend: true },   // 모든 피해 (2026-12-04 C5: 왕의 심판과 똑같이 보스 +0.15%였음 — 형 저장 보스 DPS 그대로인 값)
      elemRule: { name: '원소 지배', costBase: 2.67e26, costGrowth: 1.1, max: 200, need: ['ultimateDmg', 50], adds: { weakDmg: 0.001, surgeDmg: 0.0015 }, ascend: true }
    },
    slots: [
      { id: 'hat', kind: 'hat', name: '마법 모자', stat: 'critRate' },
      { id: 'staff', kind: 'staff', name: '지팡이', stat: 'atk' },
      { id: 'robe', kind: 'robe', name: '로브', stat: 'atkPct' },
      { id: 'belt', kind: 'belt', name: '벨트', stat: 'hp' },
      { id: 'necklace', kind: 'necklace', name: '목걸이', stat: 'skillDmg' },
      { id: 'ear1', kind: 'ear', name: '귀걸이', stat: 'critDmg' },
      { id: 'ear2', kind: 'ear', name: '귀걸이', stat: 'critDmg' },
      { id: 'ring1', kind: 'ring', name: '반지', stat: 'speed' },
      { id: 'ring2', kind: 'ring', name: '반지', stat: 'bossDmg' }
    ],
    kinds: ['hat', 'staff', 'robe', 'belt', 'necklace', 'ear', 'ring'],
    kindStat: { hat: 'critRate', staff: 'atk', robe: 'atkPct', belt: 'hp', necklace: 'skillDmg', ear: 'critDmg', ring: 'speedBoss' },
    kindName: { hat: '마법 모자', staff: '지팡이', robe: '로브', belt: '벨트', necklace: '목걸이', ear: '귀걸이', ring: '반지' },
    grades: [
      { id: 0, name: '일반', color: '#a3a7ad', mainMul: 1, goldMul: 1, subs: 0 },
      { id: 1, name: '고급', color: '#4fc46a', mainMul: 1.25, goldMul: 2.5, subs: 0 },
      { id: 2, name: '희귀', color: '#3d8bfd', mainMul: 1.56, goldMul: 6, subs: 1 },
      { id: 3, name: '영웅', color: '#a259ff', mainMul: 1.95, goldMul: 15, subs: 1 },
      { id: 4, name: '전설', color: '#ff9f1c', mainMul: 2.44, goldMul: 40, subs: 2 },
      { id: 5, name: '신화', color: '#ff4d6d', mainMul: 3.05, goldMul: 110, subs: 3 },
      // 2026-11-15 (user): four more grades after 신화, I~IV each like the others. Same colours as the sigil grades of the
      // same name; the power keeps the step of the grades below (about ×2.75). Merging 신화 IV makes 태초 I.
      { id: 6, name: '태초', color: '#2fd6b3', mainMul: 3.81, goldMul: 300, subs: 3 },
      { id: 7, name: '불멸', color: '#ffc21a', mainMul: 4.77, goldMul: 820, subs: 3 },
      { id: 8, name: '혼돈', color: '#7b3cff', mainMul: 5.96, goldMul: 2250, subs: 3 },
      { id: 9, name: '멸망', color: '#ff2a3a', mainMul: 7.45, goldMul: 6200, subs: 3 }
    ],
    gacha: {
      // levels 11-13 (2026-11-15): past 3000 pulls the new grades (태초…멸망) can come, very rarely; rows are % per grade
      levels: [0, 50, 150, 300, 500, 800, 1200, 1700, 2300, 3000, 4000, 5500, 7500],
      table: [
        [60, 30, 8, 1.8, 0.2, 0], [55, 31, 11, 2.6, 0.4, 0], [50, 32, 14, 3.4, 0.6, 0], [45, 32, 17, 5, 1, 0], [40, 32, 20, 6.5, 1.5, 0],
        [35, 31, 23, 8.5, 2.4, 0.1], [30, 30, 26, 10.6, 3.1, 0.3], [25, 29, 28, 13, 4.5, 0.5], [20, 28, 30, 15.5, 5.8, 0.7], [15, 27, 31, 18, 8, 1],
        [12, 26, 31, 20, 8, 2, 0.8, 0.2, 0, 0], [10, 25, 31, 21, 8.5, 3, 1, 0.4, 0.1, 0], [8, 24, 31, 22, 9, 4, 1.3, 0.5, 0.15, 0.05]
      ],
      cost: { 1: 30, 10: 280, 30: 800, 100: 2500, 500: 12000 },   // 500회 (2026-11-16, the user: 500회 뽑기도 넣자) 1회당 24
      pity: 200
    },
    shop: [
      { name: '다이아 한 줌', won: 1200, gems: 400 },
      { name: '다이아 주머니', won: 5900, gems: 2000 },
      { name: '다이아 상자', won: 12000, gems: 4500 },
      { name: '다이아 궤짝', won: 33000, gems: 13000 },
      { name: '다이아 보물상자', won: 59000, gems: 24000 },
      { name: '다이아 산더미', won: 119000, gems: 50000 }
    ],
    balance: {
      startGems: 300,
      killsPerStage: 10,
      hpBase: 30, hpGrowth: 1.12, regionStep: 1, bossMul: 9, regionBossMul: 22,
      // each difficulty's own stage growth from 어드밴스 on (economy.js curveMul; null = hpGrowth); set by tools/sky-curve.cjs
      diffGrowth: [null, null, null, null, null, null, null, null, null, null],
      // difficulty modes keep the walls they had before 초월 (2026-11-14)
      diffWallMul: [1,19169.38,5566798.08,22820341.73,178880696.24,1691557414.71,8489733214.33,95531878018.25,176986468430.32,294004021895.86],
      wallMul: [1,18089.69,10335053.86,96503451.56,762058875.2,1750507849.35,12374981423.27,359382769354.56,247984443986.51,710772058448.84], wallShare: 0.7,
      wallRaise: [1,1,1.7,2.3,3.6,3.9,33.9,94.4,155.7,502.8],
      // 크리티컬 정비 (2026-11-16, tools/crit-walls.cjs): every boss of region r is raised by how much stronger the same player
      // got there with the ten crit tiers (economy.bossHp; the mini bosses go from the region before's raise to this one's).
      // wallRaise = 일반, diffWallBoost[d - 1] = each harder difficulty on its own. Measured on the average player; lowered where
      // the player with little gear or the one who buys packages would get there later. 엘리멘탈 and 루나틱 7지역 / 어드밴스
      // 6지역부터는 no simulated player got there in a year (or the one that did would have been later), so they take an
      // earlier region's raise.
      diffWallBoost: [[528.4,609.7,935.4,1472.5,1601.3,1611.6,1438,1198.6,1124.1,1122.9],[1122.9,1123,1123,1123,1098.3,1336.1,850,850,850,850],[850,850,850,850,850,850,850,850,850,850],[850,850,850,850,850,850,850,850,850,850],[850,850,850,850,850,850,850,850,850,850],[850,850,850,850,850,850,850,850,850,850],[850,850,850,850,850,850,850,850,850,850],[850,850,850,850,850,850,850,850,850,850],[850,850,850,850,850,850,850,850,850,850]],
      goldBase: 3, goldGrowth: 1.2,
      // on a harder difficulty a monster gives at most 1/goldCapKills of the next attack level (economy.js stageGold);
      // 400 until 2026-11-15 (the user: 골드 버는 게 너무 약하다 — with four at a time and killPay that was ~2000 kills a level)
      goldCapKills: 200,
      // 상한에 걸려도 골드 배율이 log 로 조금 (2026-12-02, 형: 「조금 빨라지게」): × (1 + 0.1 × log10 배율), 배율 ×5,521 → ×1.37
      goldCapBonus: 0.15,   // 0.1 → 0.15 (2026-12-05 체력): 형 저장(어드밴스, 곡선 ×326)이 예전(배율 ×5,521 → ×1.374)과 같은 골드 ×1.377
      huntGrow: 1.48,   // 사냥 골드 곡선 끝 뒤로 난이도마다 (economy huntGoldMul) — 보스 스킬 피해의 평균 체력도 같은 곡선
      // 사냥 골드 곡선 (2026-12-05, 형: 골드 획득 능력치는 빼고 사냥 획득량만 조절해서): 예전 평균 플레이어(tools/sim.cjs)가
      // 지역마다 가졌던 골드 배율(가운데 값)을 사냥 기본 골드에 넣음 — [전체 지역 번호(난이도 × 10 + 지역), 배율], 사이는 로그로 잇고
      // 끝 점 뒤로는 그대로. 몬스터·보스·던전·쉬는 동안 골드가 다 stageGold 를 거쳐 같이 바뀜
      huntGold: [[0, 1], [0.25, 1.1], [0.5, 1.4], [0.75, 1.8], [1, 2], [1.42, 9.0], [1.5, 9.3], [1.75, 12.3], [2, 13.2], [2.75, 18.4], [3, 19.7], [3.75, 24.8], [4, 26.3], [4.75, 33.2], [5, 35], [5.75, 43.3], [6, 46.8], [6.75, 57.3], [7, 62.8], [7.75, 72.5], [8, 73.8], [8.75, 78.8], [9, 79.6], [9.75, 86.8], [10, 87.6], [12.75, 90.2], [13, 92.9], [13.75, 96.4], [14, 100.2], [14.75, 105.6], [15, 113.5], [15.75, 120.7], [16, 127.9], [16.75, 138.4], [17, 139.4], [17.75, 144.1], [18, 145.2], [18.75, 152.8], [19, 155.7], [19.75, 159.9]],
      // a plain monster pays this share of its gold and experience (user 2026-11-15: too much came in) — not bosses, not dungeons
      killPay: 0.8,
      // 사냥 몰이 (2026-12-09, 형: 때려잡는 재미 1번 — 몬스터 더 빨리·미리 채우기; js/main.js tick): when the wizard stands with no one
      // to aim at more than hotOn of the time (every monster falls at once, the field cannot keep up), the next ones come
      // sooner — the field fills again at "refill" of its size (not 40–55 %), "gap" s after (not 0.2), one every "rate" of the
      // usual time — until that share falls under hotOff. payKeep: gold, experience and the count toward the stage per second
      // stay what the old field could bring at most (each kill pays that much less while they fall faster than that);
      // lag: the seconds a wave took to walk in and fall, in that old most, [phone, computer] — fitted to the kills a second
      // measured before (5.38 on a phone with a field of 13, 8.0–8.3 on a computer with 19), a little on the low side: with the fit itself the pay came 3–5 % over
      hunt: { hotOn: 0.15, hotOff: 0.04, refill: 0.8, gap: 0.05, rate: 0.5, payKeep: true, lag: [1.05, 0.82] },
      // 정예 몬스터 (재미 3번): one big one of the crowd every "every" seconds of plain hunting, from stage "from" on. Its health:
      // hpMul monsters, or "secs" seconds of the slotted skills on one monster when that is more (about four casts);
      // it pays as many kills as its health is monsters, at most "pay"
      elite: { every: [20, 28], from: 4, hpMul: 3, secs: 2.6, pay: 4, size: 1.5 },
      // 사냥 몬스터 체력·보상 (2026-12-09, 형: 「세질수록 몬스터가 너무 쉽게 녹는다 → 모든 몬스터·보스 체력 다시, 쌔지는 재미, 경험치·골드도
      // 같이」): fieldLift = 필드 몬스터 체력 배율 표 [전체 번호 p, log10] (economy.huntHp, tools/field-lift.cjs 가 맞춤),
      // huntPay = 필드에서 실제로 잡은 몬스터의 골드·경험치 배율(단단해져 덜 잡는 만큼 한 마리가 더 줌 — 쉬는 동안·「사냥 N분치」는 그대로).
      //   형 저장 실제 게임: 그 자리 초당 처치 1.87 → 0.83칸(몬스터 = 스킬 시전 2번)이라 ×2 면 사냥 중 분당 수입이 예전과 비슷하고, 세져서
      //   한 방에 잡으면 예전의 2배쯤(키운 티). 씨앗 6개 평균 진행 날짜는 ×1.2·×2 모두 바꾸기 전 ±5% 안(tools/grow-pace.cjs),
      // miniRef = 그 자리에 막 온 평균 플레이어의 보스 딜 표 [p, log10] (tools/field-lift.cjs), miniSec = 하위 보스 = 그 딜로 [지역 처음, 끝] 초
      // (miniCap: 지역 보스의 이 몫까지), miniPay = 하위 보스 골드·경험치 배율
      fieldLift: [[0,0],[31,0],[46,2.194],[77,2.117],[108,2.52],[139,2.563],[170,2.583],[201,2.521],[232,2.64],[263,2.692],[294,2.503],[325,2.628],[356,2.733],[387,2.698],[418,2.563],[449,2.555],[480,2.563],[511,2.528],[542,2.624],[573,2.521],[604,2.469],[635,2.534],[666,2.635],[697,2.635],[728,2.677],[759,2.495],[790,2.505],[821,2.546],[852,2.645],[883,2.348],[914,2.6],[945,2.338],[976,2.623],[1007,2.831],[1038,2.254],[1069,2.648],[1100,2.169],[1131,2.177],[1162,2.186],[1193,2.195],[1224,2.204],[1255,2.213],[1286,2.222],[1317,2.231],[1348,2.239],[1379,2.248],[1410,2.257],[1441,2.266],[1472,2.275],[1503,2.284],[1534,2.292],[1565,2.301],[1596,2.31],[1627,2.319],[1658,2.328],[1689,2.337],[1720,2.345],[1751,2.354],[1782,2.354],[1813,2.354],[1844,2.354],[1875,2.354],[1906,2.354],[1937,2.354],[1968,2.354],[1999,2.354],[2030,2.354],[2061,2.354],[2092,2.354],[2123,2.354],[2154,2.354],[2185,2.354],[2216,2.354],[2247,2.354],[2278,2.354],[2309,2.354],[2340,2.354],[2371,2.354],[2402,2.354],[2433,2.354],[2464,2.354],[2495,2.354],[2526,2.354],[2557,2.354],[2588,2.354],[2619,2.354],[2650,2.354],[2681,2.354],[2712,2.354],[2743,2.354],[2774,2.354],[2805,2.354],[2836,2.354],[2867,2.354],[2898,2.354],[2929,2.354],[2960,2.354],[2991,2.354],[3022,2.354],[3053,2.354],[3084,2.354]], huntPay: 2, miniRef: [[0,-99],[30,-99],[31,2.425],[46,2.425],[77,3.031],[108,3.632],[139,4.103],[170,4.525],[201,4.854],[232,5.256],[263,5.591],[294,5.781],[325,6.038],[356,6.159],[387,6.186],[418,6.26],[449,6.47],[480,6.604],[511,6.745],[542,6.978],[573,7.065],[604,7.114],[635,7.204],[666,7.302],[697,7.317],[728,7.383],[759,7.383],[790,7.546],[821,7.765],[852,7.985],[883,7.985],[914,8.17],[945,8.17],[976,8.296],[1007,8.529],[1038,8.529],[1069,8.572],[1100,8.572],[1131,8.603],[1162,8.762],[1193,8.881],[1224,8.948],[1255,8.986],[1286,8.997],[1317,9.007],[1348,9.038],[1379,9.114],[1410,9.218],[1441,9.317],[1472,9.417],[1503,9.507],[1534,9.575],[1565,9.613],[1596,9.624],[1627,9.634],[1658,9.665],[1689,9.74],[1720,9.844],[1751,9.943],[1782,10.033],[1813,10.112],[1844,10.169],[1875,10.197],[1906,10.197],[1937,10.197],[1968,10.217],[1999,10.283],[2030,10.376],[2061,10.464],[2092,10.554],[2123,10.633],[2154,10.69],[2185,10.718],[2216,10.718],[2247,10.718],[2278,10.738],[2309,10.803],[2340,10.897],[2371,10.985],[2402,11.075],[2433,11.154],[2464,11.211],[2495,11.24],[2526,11.24],[2557,11.24],[2588,11.26],[2619,11.325],[2650,11.417],[2681,11.506],[2712,11.597],[2743,11.675],[2774,11.732],[2805,11.76],[2836,11.76],[2867,11.76],[2898,11.78],[2929,11.846],[2960,11.939],[2991,12.027],[3022,12.117],[3053,12.197],[3084,12.253]], miniSec: [12, 18], miniCap: 0.8, miniPay: 1.5,
      bossGemsBase: 10, bossGemsPerRegion: 6, regionBossGems: 25, firstClearMul: 2,
      // 체력 다시 맞추기 (2026-11-17 대미지 계산식 정비, tools/hp-rescale.cjs): [진행 위치(난이도×310+스테이지), log10 배율]
      fieldOfBoss: 5000, fieldMin: 30, bossOverField: 5, regionChain: [1.0, 1.15], miniOfRegion: [0.06, 0.1],   // bossOverField: 보스는 그 자리 필드 몬스터의 5배 이상   // 보이고 싸우는 몬스터 = 지역 보스 체력의 1/5000 쯤 (평균 플레이어가 한 방에 잡음) (economy.fieldHp, 2026-12-02)
      wallFix: [1.5,0.145,-0.356,0.018,0.906,1.11,1.038,-0.285,0.457,-0.34],   // 벽 고르게 (tools/wall-even.cjs): 일반 지역 보스 체력 log10 조정
      hpRescale: [[0,0],[30,-2.416],[61,-5.579],[92,-8.959],[123,-11.576],[154,-14.658],[185,-16.371],[216,-19.232],[247,-21.084],[278,-23.067],[309,-24.504],[340,-18.024],[371,-22.387],[402,-25.965],[433,-28.026],[464,-30.344],[495,-32.715],[526,-34.718],[557,-37.073],[588,-38.705],[619,-40.388],[650,-32.611],[681,-37.824],[712,-41.756],[743,-43.782],[774,-46.024],[805,-48.377],[836,-50.282],[867,-52.685],[898,-54.4],[929,-56.008],[960,-48.134],[991,-53.498],[1022,-57.266],[1053,-59.276],[1084,-61.552],[1115,-63.906],[1146,-65.992],[1177,-68.412],[1208,-70.147],[1239,-71.838],[1270,-63.849],[1301,-69.389],[1332,-73.205],[1363,-75.268],[1394,-77.597],[1425,-80.002],[1456,-82.148],[1487,-84.626],[1518,-86.361],[1549,-88.051],[1580,-80.062],[1611,-85.604],[1642,-89.419],[1673,-91.481],[1704,-93.811],[1735,-96.216],[1766,-98.362],[1797,-100.839],[1828,-102.575],[1859,-104.265],[1890,-96.277],[1921,-101.817],[1952,-105.633],[1983,-107.695],[2014,-110.024],[2045,-112.43],[2076,-114.576],[2107,-117.053],[2138,-118.788],[2169,-120.479],[2200,-112.491],[2231,-118.031],[2262,-121.846],[2293,-123.909],[2324,-126.238],[2355,-128.644],[2386,-130.789],[2417,-133.267],[2448,-135.002],[2479,-136.692],[2510,-128.704],[2541,-134.245],[2572,-138.06],[2603,-140.122],[2634,-142.452],[2665,-144.858],[2696,-147.003],[2727,-149.48],[2758,-151.216],[2789,-152.906],[2820,-144.918],[2851,-150.458],[2882,-154.274],[2913,-156.336],[2944,-158.665],[2975,-161.071],[3006,-163.217],[3037,-165.694],[3068,-167.429],[3099,-169.12]],
      // 성장 예산표 (2026-12-02, 형: 대미지가 말도 안 되게 세다): 10 × (1 + 0.012·Lv) × 1.0008^Lv — Lv.1 +1.3% … Lv.1613 +0.14%,
      // Lv.1613 10^1.87 (예전 1.035^Lv 10^25). 골드 값(upgrades.atk costGrowth)은 그대로
      atkBase: 10, atkPerLevel: 0.012, atkCompound: 1.0008,
      // 한계 돌파 (2026-12-02, 형: 한계 돌파도 한계점): 최대를 넘은 처음 overSoft 레벨은 +1%씩, 그 뒤 overSoftPer씩, 최대 + overCap 에서 멈춤
      overCap: 300, overSoft: 100, overSoftPer: 0.0025,
      // overMul (2026-12-02 예산 맞추기): 돌파 몫에 곱함 — 줄마다 돌파 최대 +15% (크리 단계 피해 %는 critConf.overScale)
      overMul: 0.1,
      speedSpill: 0.5,   // 공격 속도 ×2 넘친 몫 × 0.5 → 폭주 충전 (2026-12-02)
      speedPerLevel: 0.004, critPerLevel: 0.005, critDmgBase: 1.5, critDmgPerLevel: 0.02,
      // 보스 스킬 (2026-12-05, js/boss-skills.js): every[종류] 초마다 한 번(첫 스킬은 firstAt 초), 예고 시간 × warnMul. 그 자리 평균
      // 체력이면 제한 시간 내내 맞아도 share[종류] 만큼 깎임. 한 번에는 최대 체력의 maxHit 까지만 (체력이 모자라도 한 방에 쓰러지지 않게)
      // 조정 (2026-12-05, 형: 적정하게 다들 조정해봐): 평균보다 체력이 낮아도 버틸 여유 — 55/70% → 50/65%, 지역·월드 보스는 더 자주, 예고 1.2배
      // 보스 손맛 (2026-12-07, 형: 보스·월드 보스 피해가 너무 약해서 몇 방에 죽고 재미없다 → 물약 먹으면서 싸우게, 한 방 40~50%):
      // 한 스킬 전부 맞으면 내 최대 체력의 hitPct[종류] (위 share 계산보다 크면 이쪽). 더 자주(every), 첫 스킬은 보스가 서자마자(firstAt).
      // 보스 체력은 지금 내 보스 딜로 minSec[종류] 초는 버티게 (js/main.js startBoss — 원래 체력보다 낮아지지는 않음)
      // 보스전 물약 (js/boss-fight.js drink): 한 판 free 병 공짜 + 연금술 회복 물약(state.alch.heal, 최대 carryCap, 한 판에 carryPerFight 병까지 — 형: 몇 병 제한, 대신 한 방 40~50%) — 한 병에 heal 만큼,
      // 마신 뒤 cool 초 기다림, 자동 먹기(settings.autoPotion)는 체력이 autoAt 밑일 때
      bossSkill: { every: { mini: 3.2, region: 5.0, world: 3.4, dungeon: 3.4 }, firstAt: 0.8, warnMul: 1.2, maxHit: 0.55, hpExp: 0.75, share: { mini: 0.5, region: 0.65, world: 0.7, dungeon: 0.55 },
        hitPct: { mini: 0.4, region: 0.45, world: 0.5, dungeon: 0.38 }, minSec: { mini: 8, region: 12 },   // minSec 15/20 → 8/12 (2026-12-09, 형: 세져도 티가 안 남): 처음 만난 보스는 체력 자체로 12~18초·지역 보스 벽, 바닥은 키운 뒤 다시 만날 때만
        potion: { free: 3, carryPerFight: 3, heal: 0.4, cool: 2, autoAt: 0.55, carryCap: 30, brewMake: 3 },
        // 장판 피하기 (2026-12-05 밸런스·움직임 정비): 냥법사가 예고를 알아채는 확률·반응 초·걸어 나가는 빠르기(js/scene.js heroAvoid),
        // 그래서 실제로 맞는 몫 taken (tools/dodge-probe.cjs 로 잰 값) — 한 번 피해는 share ÷ taken 로 키워서 한 판 실제 깎임은 share 그대로
        dodge: { notice: 0.6, react: [0.35, 0.6], lockP: 0.45, lock: [0.05, 0.4], speed: 2.2 }, taken: 0.51 },
      // 기대 체력 (2026-12-05 밸런스·움직임 정비): [전체 번호 p, log10 체력] — 그때까지 쓰던 사냥 골드 곡선 × heroHp 를 지역마다 떠 둔 것.
      // 골드 곡선을 고쳐도 보스 피해가 같이 바뀌지 않게 따로 둠 (js/boss-skills.js refHp)
      refHp: [[0,3],[31,3.301],[62,4.1206],[93,4.2945],[124,4.42],[155,4.5441],[186,4.6702],[217,4.798],[248,4.8681],[279,4.9009],[310,4.9425],[341,4.9471],[372,4.9517],[403,4.968],[434,5.0009],[465,5.055],[496,5.1069],[527,5.1443],[558,5.162],[589,5.1923],[620,5.2081],[651,5.2251],[682,5.2422],[713,5.2592],[744,5.2762],[775,5.2932],[806,5.3103],[837,5.3273],[868,5.3443],[899,5.3613],[930,5.3784],[961,5.3954],[992,5.4124],[1023,5.4294],[1054,5.4465],[1085,5.4635],[1116,5.4805],[1147,5.4975],[1178,5.5146],[1209,5.5316],[1240,5.5486],[1271,5.5657],[1302,5.5827],[1333,5.5997],[1364,5.6167],[1395,5.6338],[1426,5.6508],[1457,5.6678],[1488,5.6848],[1519,5.7019],[1550,5.7189],[1581,5.7359],[1612,5.7529],[1643,5.77],[1674,5.787],[1705,5.804],[1736,5.821],[1767,5.8381],[1798,5.8551],[1829,5.8721],[1860,5.8892],[1891,5.9062],[1922,5.9232],[1953,5.9402],[1984,5.9573],[2015,5.9743],[2046,5.9913],[2077,6.0083],[2108,6.0254],[2139,6.0424],[2170,6.0594],[2201,6.0764],[2232,6.0935],[2263,6.1105],[2294,6.1275],[2325,6.1445],[2356,6.1616],[2387,6.1786],[2418,6.1956],[2449,6.2126],[2480,6.2297],[2511,6.2467],[2542,6.2637],[2573,6.2808],[2604,6.2978],[2635,6.3148],[2666,6.3318],[2697,6.3489],[2728,6.3659],[2759,6.3829],[2790,6.3999],[2821,6.417],[2852,6.434],[2883,6.451],[2914,6.468],[2945,6.4851],[2976,6.5021],[3007,6.5191],[3038,6.5361],[3069,6.5532],[3100,6.5702],[3131,6.5872],[3162,6.6043],[3193,6.6213],[3224,6.6383],[3255,6.6553],[3286,6.6724],[3317,6.6894],[3348,6.7064],[3379,6.7234],[3410,6.7405],[3441,6.7575],[3472,6.7745],[3503,6.7915],[3534,6.8086],[3565,6.8256],[3596,6.8426],[3627,6.8596],[3658,6.8767],[3689,6.8937],[3720,6.9107]],
      heroHp: 1000,   // 냥법사 기본 체력 (2026-12-05) — 보스 스킬 피해는 이 값 × 그 자리 평균 체력 배율로 셈 (js/boss-skills.js)
      goldPerLevel: 0.03, masteryPerLevel: 0.06,
      // 갈수록 덜 오름 (2026-12-02): 숙련 = 1 + masteryMax × (1 − e^(−Lv/masteryK)), 치명타 피해 줄 = 1.5 + critDmgMax × (1 − e^(−Lv/critDmgK))
      masteryMax: 3, masteryK: 800, critDmgMax: 1, critDmgK: 1500,
      gap: 0.25, freezeTaken: 1.3, shockBonus: 1.25,
      offlineRate: 0.5, offlineCapSec: 8 * 3600,
      // 룬 가루 · 신성력 가루 (2026-11-17, the user: 필드 사냥과 방치는 다이아 대신 가루, 모아서 룬·신성력을 만들게 — 보스는 다이아 그대로):
      // each of the two dusts, per stage kill in the field and per 30 min away, × (1 + region) × the difficulty's gemMul.
      // Playing pays twice what being away does (the user: 4배 말고 2배): 30 min at the kill cap ≈ 2880 stage kills × 1/1440 = 2.
      // the region's specialty (2026-11-17, the user: 잘 나오는 지역도 표시 — 라이트 유저는 그 지역에서 파밍): regions 1, 3, 5 … are good
      // for 룬 가루, 2, 4, 6 … for 신성력 가루, in both worlds; there that dust comes specialMul times
      dust: { killPer: 1 / 1440, awayPer30: 1, specialMul: 2 },
      // boss rune stones (runeConf.bossStone / regionStone) grow this much per region (the user: 지역이 올라갈수록 조금 더)
      runeStoneRegionStep: 0.25,
      // 성장 예산표 (2026-12-02): 멸망 IV 다 키운 착용+보유 = 공격력 +250%(도감 포함)·스킬 +100%·보스 +150%·속도 +35%·치명타 피해 +2배·확률 +30%p,
      // goldMul(허리띠)은 예전 그대로
      gearMainBase: { critRate: 0.00091, atk: 0.00336, atkPct: 0.00336, hp: 0.03, skillDmg: 0.00304, critDmg: 0.00367, speedBoss: 0.0044 },
      gearLevelPerLv: 0.12, enhanceBase: 200, enhanceGrowth: 1.6,
      mergeCount: 5,
      // 2026-11-16: every rate row reaches 70% at its max (치명타 140 × 0.5%); runes, sigils and talents bring the last 30%p
      superPerLevel: 0.007, ultraPerLevel: 0.007, hyperPerLevel: 0.007, superDmg: 1.3, ultraDmg: 1.35, hyperDmg: 1.4,
      criticalPerLevel: 0.007, criticalRateBase: 1, criticalDmg: 1,   // 크리티컬 (2026-11-17): 확률 기본 100%, 피해 기본 ×1
      megaPerLevel: 0.007, ultimatePerLevel: 0.007, alphaPerLevel: 0.007, megaDmg: 1.45, ultimateDmg: 1.5, alphaDmg: 1.55, highDmgPerLevel: 0.0013,
      omegaPerLevel: 0.007, eternalPerLevel: 0.007, genesisPerLevel: 0.007, omegaDmg: 1.6, eternalDmg: 1.6, genesisDmg: 1.6,
      skillUpBase: 150, skillOwnedPer: 0.00016, skillUpGrowth: 1.6, skillLvBonus: 0.1, skillMaxLv: 50,
      levelMax: 800, levelXpBase: 40, levelXpPow: 2, levelXpStage: 1.004, levelXpPerDiff: 85, levelAtk: 0.004, levelBossXp: 30, levelGems: 20
    },
    // 펫 (2026-11-23, 형: 펫으로 기준 잡자 · 전설까지 · 전설은 크고 무섭고 웅장하게): 5 groups × grades 0-3 (hiGrades 일반~전설).
    // Pictures: the user's GPT art (art/pet-*.webp). js/pets.js keeps the rules, the codex page is js/pet-dex-ui.js.
    petGroups: [
      // fam: the skill family of the group (docs/펫기술-업적-GPT-문구.md 1장): 응원 · 묶기 · 한 방 · 번개 · 별비
      { id: 'forest', name: '숲', tint: '#dbe5cf', fam: 'cheer' }, { id: 'sea', name: '바다', tint: '#cfe4e9', fam: 'bubble' }, { id: 'fire', name: '불꽃', tint: '#f2dfcf', fam: 'flame' },
      { id: 'sky', name: '하늘', tint: '#d8e2f2', fam: 'bolt' }, { id: 'star', name: '별빛', tint: '#e3d8f1', fam: 'star' },
      // 겨울 한정 (2026-12-02, 겨울 이벤트 눈송이 상점에서만): limited 묶음은 도감 수·세트·전부 모으기·부화에 안 셈 (js/pets.js)
      { id: 'winter', name: '겨울 한정', tint: '#dbe8f4', fam: 'snow', limited: true }
    ],
    pets: [
      { id: 'quokka', name: '클로버 쿼카', short: '쿼카', group: 'forest', grade: 0, art: 'pet-quokka', skill: '행운 클로버' },
      { id: 'redpanda', name: '새싹 레서판다', short: '레서판다', group: 'forest', grade: 1, art: 'pet-redpanda', skill: '새싹 응원' },
      { id: 'sloth', name: '꽃방울 나무늘보', short: '나무늘보', group: 'forest', grade: 2, art: 'pet-sloth', skill: '꽃향기 노래' },
      { id: 'behemoth', name: '고대 숲의 베헤모스', short: '베헤모스', group: 'forest', grade: 3, art: 'pet-behemoth', skill: '고대의 포효' },
      { id: 'dolphin', name: '물방울 아기 돌고래', short: '돌고래', group: 'sea', grade: 0, art: 'pet-dolphin', skill: '물방울 감옥' },
      { id: 'flamingo', name: '거품 홍학', short: '홍학', group: 'sea', grade: 1, art: 'pet-flamingo', skill: '거품 춤' },
      { id: 'narwhal', name: '진주 일각고래', short: '일각고래', group: 'sea', grade: 2, art: 'pet-narwhal', skill: '진주 소용돌이' },
      { id: 'leviathan', name: '심연의 리바이어던', short: '리바이어던', group: 'sea', grade: 3, art: 'pet-leviathan', skill: '심연의 소용돌이' },
      { id: 'capybara', name: '불씨 카피바라', short: '카피바라', group: 'fire', grade: 0, art: 'pet-capybara', skill: '불씨 톡' },
      { id: 'meerkat', name: '숯불 미어캣', short: '미어캣', group: 'fire', grade: 1, art: 'pet-meerkat', skill: '숯불 던지기' },
      { id: 'bonghwang', name: '아기 봉황', short: '봉황', group: 'fire', grade: 2, art: 'pet-bonghwang', skill: '불씨 한 방' },
      { id: 'blackdragon', name: '업화의 흑룡', short: '흑룡', group: 'fire', grade: 3, art: 'pet-blackdragon', skill: '업화 브레스' },
      { id: 'lamb', name: '솜구름 아기 양', short: '아기 양', group: 'sky', grade: 0, art: 'pet-lamb', skill: '정전기 솜뭉치' },
      { id: 'hummingbird', name: '바람 벌새', short: '벌새', group: 'sky', grade: 1, art: 'pet-hummingbird', skill: '번개 깃털' },
      { id: 'giraffe', name: '천둥 구름 기린', short: '기린', group: 'sky', grade: 2, art: 'pet-giraffe', skill: '천둥 뿔' },
      { id: 'thunderbird', name: '폭풍의 천둥새', short: '천둥새', group: 'sky', grade: 3, art: 'pet-thunderbird', skill: '폭풍 낙뢰' },
      { id: 'guinea', name: '별사탕 기니피그', short: '기니피그', group: 'star', grade: 0, art: 'pet-guinea', skill: '별사탕 비' },
      { id: 'koala', name: '달빛 코알라', short: '코알라', group: 'star', grade: 1, art: 'pet-koala', skill: '달빛 가루' },
      { id: 'haetae', name: '은하 아기 해태', short: '아기 해태', group: 'star', grade: 2, art: 'pet-haetae', skill: '별 구슬 비' },
      { id: 'nebulahaetae', name: '성운의 대해태', short: '대해태', group: 'star', grade: 3, art: 'pet-nebula-haetae', skill: '성운 강림' },
      // 겨울 이벤트 한정 (2026-12-02): 전설로 치고 장착 효과 equipMul배(1.3), 알에서 안 나옴. 그림: 형 GPT C1 (tools/cut-winter-art.py)
      { id: 'reindeer', name: '눈꽃 순록', short: '순록', group: 'winter', grade: 3, art: 'pet-reindeer', skill: '눈꽃 축복', limited: true, equipMul: 1.3 }
    ],
    // setBonus: each full group claimed in the codex (펫의 힘, multiplied apart like a potion — 형 결정 6-0); allBonus: all 20
    // eggs: about one per 15 minutes of hunting (a chance every frame, dt / eggEverySec), 10% a boss, one sure from a
    // region boss (x-31); none from away time (형: 쉬었다 오면 받는 구조 싫음). Hatch grade by job: gradeEarly at 1차 →
    // gradeLate at lateTier. Level cap lvBase + lvPerStar × ★; cost levelFood × levelGrowth^(lv−1) × gradeFood[grade].
    // ★n → ★n+1 takes n shards; a shard past ★5 is fragFood snacks. Effect (펫의 힘): equip[grade] × (1 + perLevel ×
    // (lv−1)) × (1 + perStar × (★−1)) for the worn pet, ownedFrac of it for every other pet.
    // 펫 기술 (2026-11-23, 처음 값 — 해 보고 맞춤): every [일반 희귀 영웅 전설] seconds, perStar / perLv faster (above ★1 / Lv.1), never under
    // minSec; n = surge steps (응원) or enemies trapped / chained (묶기 · 번개), a legend all (Infinity); gold = seconds of hunting gold (별비)
    // power: 세기 = seconds of the hero's own boss damage (CW.bossDps) per cast, by grade, +powLv a level, +powStar a star — the same
    // share of the hero at 2차 or 11차 (an average hero hit was +382% of the hero at 6차 for a top legend and 0% at the 11차 end:
    // 2026-11-23 measure, dev/testsave.json · dev/ops-max-save.json). share = the part each target takes by family (한 방 all of
    // it, 번개 · 별비 spread over many), shareBig for the legends' big skills. A fresh common pet ≈ +5% of the hero, a top legend ≈ +85%
    petSkill: { every: [12, 11, 10, 9], perStar: 0.4, perLv: 0.02, minSec: 6, n: [2, 3, 4], gold: [3, 5, 8, 15],
      power: [0.6, 1.0, 1.6, 2.6], powLv: 0.005, powStar: 0.1, share: { flame: 1, bolt: 0.5, star: 0.3 }, shareBig: { flame: 1, bolt: 0.6, star: 0.5 },
      // 펫 버프 (2026-11-23, 형: 펫 스킬을 버프 형식으로, 물약 먹으면 나오는 것처럼): what each family raises for buffSecs seconds,
      // by grade (일반 · 희귀 · 영웅 · 전설), then +0.5% a level and +10% a star like the old 세기 (powLv, powStar)
      buff: { cheer: { stat: 'surge', label: '폭주 충전', val: [0.4, 0.6, 0.9, 1.5] }, bubble: { stat: 'boss', label: '보스 피해', val: [0.12, 0.18, 0.27, 0.45] },
        flame: { stat: 'all', label: '모든 피해', val: [0.1, 0.15, 0.22, 0.35] }, bolt: { stat: 'crit', label: '치명타 피해', val: [0.12, 0.18, 0.27, 0.45] },
        star: { stat: 'heal', label: '체력 회복', val: [0.08, 0.12, 0.18, 0.3] },
        // 겨울 한정 눈꽃 축복 (2026-12-02): 보스 피해(val)와 모든 피해(val2)를 같이 — 전설 버프 각각의 65%, 합쳐 전설 하나의 약 1.1~1.2배
        snow: { stat: 'bossAll', label: '보스·모든 피해', val: [0.13, 0.19, 0.29, 0.3], val2: [0.1, 0.15, 0.22, 0.23] } },
      buffSecs: [6, 7, 8, 9], buffSecStar: 0.5, upGap: 1.6 },   // upGap (2026-12-02): 재사용 ≥ 지속 × 1.6
    // 성장 예산표 (2026-12-02): 다 모아 다 키워도 펫의 힘 ×2 이하 (예전 ×3.6)
    // maxMul (2026-12-02 겨울 이벤트 합치기): 펫의 힘은 무슨 펫을 모아도 ×2에서 멈춤 — 성장 예산표 「×2 이하」를 한정 순록(전설 × 1.3)이
    // 들어와도 지키게. 다 모아 다 키운 끝에서만 걸리고, 그 전에는 순록이 그대로 더 셈
    petConf: { maxStar: 5, setBonus: 0.03, allBonus: 0.05, dexFood: 20, maxMul: 2,
      eggEverySec: 900, bossEggChance: 0.10, regionBossEggs: 1, foodPerWave: 1, foodBoss: 30, foodRegionBoss: 120,
      gradeEarly: [70, 25, 5, 0], gradeLate: [45, 30, 18, 7], lateTier: 11,
      lvBase: 30, lvPerStar: 10, levelFood: 8, levelGrowth: 1.1, gradeFood: [1, 1.3, 1.7, 2.4], fragFood: 50,
      equip: [0.013, 0.024, 0.038, 0.063], perLevel: 0.02, perStar: 0.15, ownedFrac: 0.2 }
  };
  // 하늘 세계 (2026-11-17): the ten regions of the second world, on the difficulties with world: 1. Same slots as DATA.regions
  // (stages 0-309, walls by slot). Until the user's pictures come (docs/하늘세계-GPT-그림-문구.md) each one borrows the
  // monsters and minis of a first-world region of a like mood (from) and the picture of its boss; the boss has its own name.
  // monsters: the region's own (h01-), once their sheet is in.
  // A region without its bg picture keeps the drawn ground, in its own colours.
  DATA.skyRegions = [
    { name: '구름 섬', bg: 'bg-sky1', sky: 0xcfeaff, ground: 0xbfe6a8, accent: 0x9fd8ff, weak: ['paw', 'bolt', 'fire'], from: 0, boss: '구름 거인 양', bossArt: 'b81', monsters: ['h01', 'h02', 'h03', 'h04', 'h05', 'h06', 'h07', 'h08', 'h09', 'h10'], minis: ['b91', 'b92', 'b93', 'b94', 'b95'] },
    { name: '무지개 폭포', bg: 'bg-sky2', sky: 0xbde8ff, ground: 0x8fc8e0, accent: 0xff9fe0, weak: ['bolt', 'wood'], from: 5, boss: '무지개 용', bossArt: 'b82', monsters: ['h11', 'h12', 'h13', 'h14', 'h15', 'h16', 'h17', 'h18', 'h19', 'h20'], minis: ['b96', 'b97', 'b98', 'b99', 'b100'] },
    { name: '바람의 계곡', bg: 'bg-sky3', sky: 0xa8d0d0, ground: 0x8a9aa0, accent: 0x7fe0c8, weak: ['ice', 'moon'], from: 2, boss: '폭풍 그리핀 왕', bossArt: 'b83', monsters: ['h21', 'h22', 'h23', 'h24', 'h25', 'h26', 'h27', 'h28', 'h29', 'h30'], minis: ['b101', 'b102', 'b103', 'b104', 'b105'] },
    { name: '천둥 구름', bg: 'bg-sky4', sky: 0x23203f, ground: 0x3a3560, accent: 0xffe14a, weak: ['wood', 'void', 'wind'], from: 1, boss: '천둥 신수', bossArt: 'b84', monsters: ['h31', 'h32', 'h33', 'h34', 'h35', 'h36', 'h37', 'h38', 'h39', 'h40'], minis: ['b106', 'b107', 'b108', 'b109', 'b110'] },
    { name: '천공 도서관', bg: 'bg-sky5', sky: 0x3a2a40, ground: 0x6a4a32, accent: 0xffd27a, weak: ['fire', 'sun', 'water'], from: 6, boss: '금지된 책의 마도사', bossArt: 'b85', monsters: ['h41', 'h42', 'h43', 'h44', 'h45', 'h46', 'h47', 'h48', 'h49', 'h50'], minis: ['b111', 'b112', 'b113', 'b114', 'b115'] },
    { name: '시계탑', bg: 'bg-sky6', sky: 0xffcf9a, ground: 0x9a6a3a, accent: 0xffa040, weak: ['ice', 'bolt', 'water'], from: 7, boss: '시간의 태엽 기사', bossArt: 'b86', monsters: ['h51', 'h52', 'h53', 'h54', 'h55', 'h56', 'h57', 'h58', 'h59', 'h60'], minis: ['b116', 'b117', 'b118', 'b119', 'b120'] },
    { name: '별의 정원', bg: 'bg-sky7', sky: 0x141a3a, ground: 0x24305a, accent: 0xc8b8ff, weak: ['sun', 'fire', 'wind'], from: 8, boss: '별을 먹는 거대 나방', bossArt: 'b87', monsters: ['h61', 'h62', 'h63', 'h64', 'h65', 'h66', 'h67', 'h68', 'h69', 'h70'], minis: ['b121', 'b122', 'b123', 'b124', 'b125'] },
    { name: '천사의 성채', bg: 'bg-sky8', sky: 0xfff1d8, ground: 0xd8c8a0, accent: 0xffd84a, weak: ['void', 'moon'], from: 3, boss: '대천사 사자 기사', bossArt: 'b88', monsters: ['h71', 'h72', 'h73', 'h74', 'h75', 'h76', 'h77', 'h78', 'h79', 'h80'], minis: ['b126', 'b127', 'b128', 'b129', 'b130'] },
    { name: '심판의 다리', bg: 'bg-sky9', sky: 0x4a2030, ground: 0x6a5048, accent: 0xff7a4a, weak: ['ice', 'star'], from: 4, boss: '심판의 거인', bossArt: 'b89', monsters: ['h81', 'h82', 'h83', 'h84', 'h85', 'h86', 'h87', 'h88', 'h89', 'h90'], minis: ['b131', 'b132', 'b133', 'b134', 'b135'] },
    { name: '신들의 왕좌', bg: 'bg-sky10', sky: 0x1a1438, ground: 0x2c2450, accent: 0xffd84a, weak: ['void', 'wood', 'star'], from: 9, boss: '신들의 왕', bossArt: 'b90', monsters: ['h91', 'h92', 'h93', 'h94', 'h95', 'h96', 'h97', 'h98', 'h99', 'h100'], minis: ['b136', 'b137', 'b138', 'b139', 'b140'] }
  ].map(function (s) {
    var F = DATA.regions[s.from];
    return { name: s.name, bg: s.bg, sky: s.sky, ground: s.ground, accent: s.accent, weak: s.weak, world: 1, look: s.from,
      monsters: (s.monsters || F.monsters).slice(), minis: (s.minis || F.minis).slice(), boss: { art: s.bossArt || F.boss.art, name: s.boss } };
  });
  // awakened runes: their stat and per-level effect come from the tier (critTiers) and runeConf.critPer
  DATA.runes.forEach(function (r) {
    if (!r.awaken) return;
    var t = DATA.critTiers[r.crit]; r.stat = r.kind === 'rate' ? t.rate : t.dmg + 'Pct'; r.per = DATA.runeConf.critPer[r.kind];
  });
  DATA.talents.forEach(function (x) {
    if (x.crit === undefined) return;
    var t = DATA.critTiers[x.crit]; x.stat = x.kind === 'rate' ? t.rate : t.dmg + 'Pct'; x.per = DATA.talentConf.critPer[x.kind];
  });
  return { DATA: DATA };
});

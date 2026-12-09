(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  var DATA = (isNode ? require('./data.js') : root.CW).DATA;

  function byId(id) { for (var i = 0; i < DATA.skills.length; i++) if (DATA.skills[i].id === id) return DATA.skills[i]; return null; }
  // busy(skill) (선택): 그 스킬의 앞 장면이 아직 화면에 남아 있으면 참 — 그 스킬은 건너뛰고 준비된 다음 스킬을 쓰고, 건너뛴
  // 스킬은 장면이 끝나면 차례를 기다리지 않고 바로 먼저 나감(밀린 차례). 그래서 순서가 가끔 1→2→3→1처럼 바뀜
  // (2026-12-10, 형: 하늘폭포가 엄청 겹쳐 보여 → 넘친 공격 속도는 피해가 아니라 횟수로, 순서 바뀌는 것도 괜찮아).
  // 넷 다 기다리는 중이면 null 이고 allBusy() 가 참
  function rotation(state) {
    var idx = -1, last = -1, owed = [], allBusy = false;
    return {
      next: function (busy) {
        var n = state.slots.length; allBusy = false;
        if (busy) for (var o = 0; o < owed.length; o++) {
          var at = state.slots.indexOf(owed[o]), so = at >= 0 ? byId(owed[o]) : null;
          if (!so) { owed.splice(o--, 1); continue; }
          if (!busy(so)) { owed.splice(o, 1); last = at; return so; }
        }
        var any = false;
        for (var k = 0; k < n; k++) {
          idx = (idx + 1) % n;
          var s = state.slots[idx] && byId(state.slots[idx]);
          if (!s) continue;
          any = true;
          if (busy && busy(s)) { if (owed.indexOf(s.id) < 0) owed.push(s.id); continue; }
          last = idx; return s;
        }
        allBusy = any;
        return null;
      },
      index: function () { return last; },
      allBusy: function () { return allBusy; }
    };
  }
  function castTime(skill, speedMul) { return (skill.dur + DATA.balance.gap) / (speedMul || 1); }
  // 원소(9차) 스킬은 크게 모았다가 한 번에 터지는 장면이라, 공격 속도가 빨라도 다음 스킬은 그 터지는 순간(SHOW 초: 시전부터
  // 크게 터지는 순간까지, js/fx-more.js 의 장면 시간)까지 기다림 — 기다린 만큼(이 배수) 한 방이 세져서 초당 피해는 그대로
  // (2026-12-09, 형: 원소 스킬이 하나씩 써지는 게 보여야 하는데 잘 안 보여 — 공격 속도 ×1.7에서 0.63~0.74초마다 다음 스킬이
  // 나가 두세 개가 같은 다섯 색으로 겹쳤음). js/data.js 는 서버 지갑 규칙 지문(tools/wallet-rules.cjs)에 들어가서 여기 둠
  var SHOW = { elementNova: 1.5, elementStorm: 1.5, prismBeam: 1.25, elementWheel: 0.8 };
  function castHold(skill, speedMul) { var t = castTime(skill, speedMul), s = SHOW[skill.id] || 0; return s > t ? s / t : 1; }
  function unlockedSkills(tier) { return DATA.skills.filter(function (s) { return s.tier <= tier; }); }
  function equipSkill(state, slot, id) {
    var s = byId(id);
    if (!s || s.tier > state.tier || slot < 0 || slot >= state.slots.length) return false;
    var at = state.slots.indexOf(id);
    if (at === slot) return true;
    if (at >= 0) state.slots[at] = state.slots[slot];
    state.slots[slot] = id;
    return true;
  }
  function autoSlotNew(state, id) {
    if (state.slots.indexOf(id) >= 0) return;
    var at = state.slots.indexOf(null);
    if (at < 0) { var low = Infinity; state.slots.forEach(function (sid, i) { var sc = skillScore(state, byId(sid)); if (sc < low) { low = sc; at = i; } }); }
    state.slots[at] = id;
  }
  // ---------- skill enhancing: gold buys levels, each level adds damage to that one skill ----------
  var B = DATA.balance;
  function skillLevel(state, id) { return (state.skillLv && state.skillLv[id]) || 0; }
  // state (optional): the price never falls under SKILL_PRICE of the next attack level, growing SKILL_GROW a level
  // (2026-11-15, the user: late skills read "1" — almost free next to what one earns)
  var SKILL_PRICE = 0.5, SKILL_GROW = 1.08;
  function skillUpCost(skill, lv, state) {
    var c = B.skillUpBase * Math.pow(B.goldGrowth, 31 * (skill.tier - 1)) * Math.pow(B.skillUpGrowth, lv);
    if (state) { var u = DATA.upgrades.atk; c = Math.max(c, u.costBase * Math.pow(u.costGrowth, (state.up && state.up.atk) || 0) * SKILL_PRICE * Math.pow(SKILL_GROW, lv)); }
    return isFinite(c) ? Math.min(Math.ceil(c), 1e300) : 1e300;
  }
  function trySkillUp(state, id) {
    var s = byId(id); if (!s || s.tier > state.tier) return false;
    if (!state.skillLv) state.skillLv = {};
    var lv = skillLevel(state, id); if (lv >= B.skillMaxLv) return false;
    var c = skillUpCost(s, lv, state); if (!(state.gold >= c)) return false;
    state.gold = Math.max(0, state.gold - c); state.skillLv[id] = lv + 1;
    return true;
  }
  // ---------- free slots: any unlocked skill in any slot, slots may be empty (never all of them) ----------
  function unequipSkill(state, slot) {
    if (!state.slots[slot]) return false;
    // 마지막 하나도 뺄 수 있음 (사용자 2026-11-16: 「1개 남겨야 한대」 불편 → 전부 뺐다 넣었다). 다 비면 전투는 스킬 없이 기다림 (main.js castNext)
    state.slots[slot] = null; return true;
  }
  // returns the slot used, or -1 when the skill is locked
  function placeSkill(state, id, slot) {
    var s = byId(id); if (!s || s.tier > state.tier) return -1;
    if (slot === undefined || slot === null || slot < 0) { slot = state.slots.indexOf(null); if (slot < 0) slot = state.slots.length - 1; }
    var at = state.slots.indexOf(id); if (at >= 0) state.slots[at] = null;
    state.slots[slot] = id; return slot;
  }
  // every skill level you own adds a little damage to all skills (collection bonus)
  function skillOwnedStats(state) {
    var n = 0, lv = state.skillLv || {};
    for (var k in lv) if (byId(k)) n += lv[k] || 0;
    return { skillDmg: n * (B.skillOwnedPer || 0) };
  }
  // keeps buying the cheapest affordable skill level; returns how many levels were bought
  function skillUpAll(state) {
    var bought = 0;
    for (var guard = 0; guard < 2000; guard++) {
      var best = null, bestCost = Infinity;
      unlockedSkills(state.tier).forEach(function (s) {
        var lv = skillLevel(state, s.id); if (lv >= B.skillMaxLv) return;
        var c = skillUpCost(s, lv, state); if (c < bestCost) { bestCost = c; best = s; }
      });
      if (!best || !trySkillUp(state, best.id)) break;
      bought++;
    }
    return bought;
  }
  // 열린 스킬이 모두 최대 레벨 (2026-12-02 공개 전 점검: 일괄 강화가 「골드가 부족해요」라고 했음)
  function skillsAllMax(state) { return unlockedSkills(state.tier).every(function (s) { return skillLevel(state, s.id) >= B.skillMaxLv; }); }
  // three saved slot layouts; switching keeps the current layout in the preset it came from
  function switchPreset(state, i) {
    if (!(i >= 0 && i < 3)) return false;
    if (!state.presets) state.presets = [null, null, null];
    state.presets[state.preset || 0] = state.slots.slice();
    var saved = state.presets[i], n = state.slots.length;
    if (saved) {
      var next = []; for (var k = 0; k < n; k++) { var s = saved[k] && byId(saved[k]); next.push(s && s.tier <= state.tier && next.indexOf(s.id) < 0 ? s.id : null); }
      state.slots = next;   // 다 빈 프리셋도 그대로 (사용자 2026-11-16: 스킬을 전부 뺐다 넣었다 자유롭게)
    }
    state.preset = i; state.presets[i] = state.slots.slice();
    return true;
  }
  function skillScore(state, s) { return s.mult * (1 + B.skillLvBonus * skillLevel(state, s.id)) * Math.min(s.targets, 3) / (s.dur + B.gap); }
  function autoFillSkills(state) {
    var list = unlockedSkills(state.tier).sort(function (a, b) { return skillScore(state, b) - skillScore(state, a); });
    for (var i = 0; i < state.slots.length; i++) state.slots[i] = list[i] ? list[i].id : null;
  }
  // 추천 장착 (형 2026-11-23: 자동 배치와 다르게 — 약점 스킬 우선): the skills weak to where the player is now first (isWeak(skill)),
  // the rest by the same score as 자동 배치. Returns how many weak ones went in.
  function autoFillWeak(state, isWeak) {
    var list = unlockedSkills(state.tier).sort(function (a, b) { return (isWeak(b) ? 1 : 0) - (isWeak(a) ? 1 : 0) || skillScore(state, b) - skillScore(state, a); });
    var n = 0;
    for (var i = 0; i < state.slots.length; i++) { state.slots[i] = list[i] ? list[i].id : null; if (list[i] && isWeak(list[i])) n++; }
    return n;
  }
  // the skill menu says who a skill hits (2026-11-15)
  function skillTargetText(n) { return n >= 99 ? '전체 공격' : n <= 1 ? '단일 공격' : '여러 마리 공격'; }
  return { skillsAllMax: skillsAllMax, skillOwnedStats: skillOwnedStats, skillTargetText: skillTargetText, skillUpAll: skillUpAll, switchPreset: switchPreset, unequipSkill: unequipSkill, placeSkill: placeSkill, autoFillSkills: autoFillSkills, autoFillWeak: autoFillWeak, skillScore: skillScore, skillLevel: skillLevel, skillUpCost: skillUpCost, trySkillUp: trySkillUp, rotation: rotation, castTime: castTime, castHold: castHold, unlockedSkills: unlockedSkills, equipSkill: equipSkill, autoSlotNew: autoSlotNew, skillById: byId };
});

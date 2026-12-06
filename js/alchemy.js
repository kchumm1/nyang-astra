// Alchemy: brew timed potions with gold (about two minutes of income). Each brew counts toward the
// alchemy level, which makes potions stronger and longer. Brewing again adds time, up to stackCap durations.
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  var DATA = (isNode ? require('./data.js') : root.CW).DATA;
  function econ() { return isNode ? require('./economy.js') : root.CW; }
  var C = DATA.alchConf;
  function potionById(id) { for (var i = 0; i < DATA.potions.length; i++) if (DATA.potions[i].id === id) return DATA.potions[i]; return null; }
  function box(state) { if (!state.alch) state.alch = { brews: 0, until: {} }; if (!state.alch.until) state.alch.until = {}; return state.alch; }
  function alchemyOpen(state) { return (state.tier || 1) >= C.unlockTier; }
  // 한계 돌파 (2026-11-15): the level keeps going past maxLv (stronger, longer potions); maxLv is now just the old top
  // 한계점 (2026-12-02, 형: 한계 돌파도 한계점): 레벨은 capLv 에서 멈춤 (끓이면 물약 시간은 늘어남)
  function alchLevel(state) { return Math.min(C.capLv, Math.floor(((state.alch && state.alch.brews) || 0) / C.brewsPerLv)); }
  function potionMinutes(state) { return C.minutes + alchLevel(state) * C.minPerLv; }
  function potionPower(state, id) { var p = potionById(id); return p ? p.val * (1 + alchLevel(state) * C.effPerLv) : 0; }
  function potionCost(state) { return Math.max(100, econ().goldPerSecond(state) * C.costSec); }
  function buffLeft(state, id, now) { var u = (state.alch && state.alch.until && state.alch.until[id]) || 0; return Math.max(0, (u - (now || Date.now())) / 1000); }
  // 끓여도 더해질 시간이 없음 (쌓는 한도까지 차 있음, 우편·패키지로 그보다 길 수도 있음)
  function brewRoom(state, id, now) { var dur = potionMinutes(state) * 60000, u = (state.alch && state.alch.until && state.alch.until[id]) || 0; return now + dur * C.stackCap - Math.max(now, u); }
  // 「가득」 (2026-12-02 공개 전 점검): 시간이 차 있고 연금술 레벨도 끝이면 끓여 봐야 골드만 씀 — 버튼을 끔. 한 번 끓일 시간의
  // 10%보다 적게 빈 것도 가득 (몇 초 더하려고 값을 다 받지 않게)
  function brewFull(state, id, now) { return alchemyOpen(state) && brewRoom(state, id, now || Date.now()) < potionMinutes(state) * 60000 * 0.1 && alchLevel(state) >= C.capLv; }
  function brew(state, id, now) {
    now = now || Date.now();
    if (!potionById(id) || !alchemyOpen(state) || brewFull(state, id, now)) return false;
    var c = potionCost(state); if (!(state.gold >= c)) return false;
    var a = box(state), dur = potionMinutes(state) * 60000, old = a.until[id] || 0, start = Math.max(now, old);
    state.gold = Math.max(0, state.gold - c);
    // 이미 쌓는 한도보다 긴 시간(우편·패키지 물약)은 깎지 않음 (2026-12-02 공개 전 점검: 600분 → 52분이 됐었음)
    a.until[id] = Math.max(old, Math.min(start + dur, now + dur * C.stackCap)); a.brews++;
    return true;
  }
  // 회복 물약 (2026-12-07, 형: 연금술로 만들어 들고 가는 물약): 보스전에서 꺼내 먹는 병. 한 번에 brewMake 병, 최대 carryCap 병,
  // 값은 다른 물약과 같고 연금술 레벨(끓인 수)에도 셈. 보스전에서는 한 판에 carryPerFight 병까지만 (js/boss-fight.js)
  function healConf() { var b = DATA.balance && DATA.balance.bossSkill; return (b && b.potion) || { carryCap: 30, brewMake: 3 }; }
  function healCount(state) { return (state.alch && state.alch.heal) || 0; }
  function brewHealFull(state) { return healCount(state) >= healConf().carryCap; }
  function brewHeal(state) {
    if (!alchemyOpen(state) || brewHealFull(state)) return false;
    var c = potionCost(state); if (!(state.gold >= c)) return false;
    var a = box(state), P = healConf();
    state.gold = Math.max(0, state.gold - c);
    a.heal = Math.min(P.carryCap, healCount(state) + P.brewMake); a.brews++;
    return true;
  }
  // a short text of the potions that are running, so the game knows when to refresh its numbers
  function buffKey(state, now) { return DATA.potions.map(function (p) { return buffLeft(state, p.id, now) > 0 ? p.id : ''; }).join(','); }
  function alchemyStats(state) {
    var b = {}, now = Date.now();
    if (!state.alch) return b;
    DATA.potions.forEach(function (p) { if (buffLeft(state, p.id, now) > 0) b[p.stat] = (b[p.stat] || 0) + potionPower(state, p.id); });
    return b;
  }
  return { potionById: potionById, alchemyOpen: alchemyOpen, alchLevel: alchLevel, potionMinutes: potionMinutes, potionPower: potionPower, potionCost: potionCost,
    buffLeft: buffLeft, brew: brew, brewFull: brewFull, buffKey: buffKey, alchemyStats: alchemyStats, healCount: healCount, brewHeal: brewHeal, brewHealFull: brewHealFull };
});

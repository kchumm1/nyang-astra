// Keep the hunting quality separate from the cost of drawing a phone battle.
(function (root) {
  // tier (js/device-tier.js, 2026-12-09): 화질 자동 draws the step the device is on — 'top' is the full 높음 on a phone too,
  // 'good' the phone's light 높음 (smaller picture, fewer sparks), then 보통, 낮음. A chosen 화질 is drawn as it is.
  function drawPlan(setting, phone, tier) {
    var auto = setting === 'auto';
    var quality = auto ? (tier === 'top' || tier === 'good' ? 'high' : tier === 'low' ? 'low' : 'mid') : setting;
    var lite = !!(auto && phone && tier === 'good');
    return { quality: quality, phoneLite: lite,
      fxKey: lite ? 'lite' : quality, minionQuality: lite ? 'mid' : quality };
  }
  var CW = root.CW = root.CW || {};
  CW.drawPlan = drawPlan;
  if (typeof module !== 'undefined' && module.exports) module.exports = drawPlan;
})(this);

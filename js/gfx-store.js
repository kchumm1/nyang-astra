(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  // 화질은 기기마다 (2026-12-09, docs/기기별-화질-설계.md 7번). The drawing choices used to ride in the account's save, so a
  // phone turned down because it ran hot turned the computer down too. Now each device keeps its own:
  //   cw-gfx-set  { quality: auto|high|mid|low, fpsCap: 30|40|50|60|120 (phone) or 30|40|50|60|'auto' (computer) }
  //   cw-gfx      what the device was found to manage: { tier, div, gpu, ram, why, probeMs, ver, at } (js/device-tier.js)
  // A device with nothing kept takes the account's choice once. A computer starts at 'auto' (its monitor's rate) unless
  // the account chose to save power (30/40/50): the account's 60 is nearly always just the old default.
  // None of these ever throws: a browser that blocks site data plays on the defaults.
  var TIERS = typeof module !== 'undefined' && module.exports ? require('./device-tier.js').GFX_TIERS : root.CW.GFX_TIERS;
  var VER = 1, KEY_SET = 'cw-gfx-set', KEY_MEM = 'cw-gfx';
  var QUALITY = ['auto', 'high', 'mid', 'low'], SAVER = [30, 40, 50];
  function rates(phone) { return phone ? [30, 40, 50, 60, 120] : [30, 40, 50, 60, 'auto']; }
  function read(store, key) {
    try { var raw = store && store.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function write(store, key, v) { try { if (store) store.setItem(key, JSON.stringify(v)); } catch (e) { /* blocked: kept for this run only */ } }
  function gfxLoadSet(store, account, phone) {
    var F = rates(phone), own = read(store, KEY_SET), a = account || {};
    if (own && typeof own === 'object') {
      return { quality: QUALITY.indexOf(own.quality) >= 0 ? own.quality : 'auto', fpsCap: F.indexOf(own.fpsCap) >= 0 ? own.fpsCap : phone ? 60 : 'auto' };
    }
    var set = {
      quality: QUALITY.indexOf(a.quality) >= 0 ? a.quality : 'auto',
      fpsCap: phone ? (F.indexOf(a.fpsCap) >= 0 ? a.fpsCap : 60) : (SAVER.indexOf(a.fpsCap) >= 0 ? a.fpsCap : 'auto')
    };
    write(store, KEY_SET, set);
    return set;
  }
  function gfxSaveSet(store, set) { write(store, KEY_SET, { quality: set.quality, fpsCap: set.fpsCap }); }
  function gfxLoadMem(store) {
    var m = read(store, KEY_MEM);
    return m && typeof m === 'object' && TIERS.indexOf(m.tier) >= 0 && m.ver === VER ? m : null;
  }
  function gfxSaveMem(store, mem) {
    var o = {}; for (var k in mem) o[k] = mem[k];
    o.ver = VER; o.at = Date.now();
    write(store, KEY_MEM, o);
  }
  return { GFX_VER: VER, gfxLoadSet: gfxLoadSet, gfxSaveSet: gfxSaveSet, gfxLoadMem: gfxLoadMem, gfxSaveMem: gfxSaveMem };
});

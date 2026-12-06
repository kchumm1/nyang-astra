// 운영 바로 적용 (2026-12-06, 형: 바로바로 선물 줄 수 있게, 바로 적용되는 시스템). The operator page writes letters and
// notices on the server (Supabase, private.ops_feed); each write broadcasts {name, rev} on the public Realtime topic
// 'ops-feed'. This file keeps one small WebSocket to Supabase Realtime (the Phoenix protocol, no library) while the game is
// on screen and calls whoever listens for that name (js/mail-ui.js 'mail', js/notice-ui.js 'notice'), so a letter shows
// up in a second or two. The socket is closed while the game is hidden (battery) and opened again when it comes back; the
// mailbox and the notices still look every minute and on coming back, so nothing is lost if the socket cannot open.
// Also the server reads: mailFor(pid) and noticeFeed() (Postgres functions mail_for / notice_feed, public key).
(function (root, f) { var m = f(root); if (typeof module !== 'undefined' && module.exports) module.exports = m; else { root.CW = root.CW || {}; Object.assign(root.CW, m); } })(this, function (root) {
  var BASE = 'https://ifqlrmenlyzmxojwspya.supabase.co';
  var ANON = 'sb_publishable_SOyPUpNNkACwLWJbUX-H_A_p-Y-Iwbe';   // the public key (safe in the site's code)
  var TOPIC = 'realtime:ops-feed';

  // one message from the socket → {name, rev} when it is a feed broadcast, else null
  function feedMsg(text) {
    var m; try { m = JSON.parse(text); } catch (e) { return null; }
    if (!m || m.topic !== TOPIC || m.event !== 'broadcast' || !m.payload || m.payload.event !== 'feed') return null;
    var p = m.payload.payload || {};
    return typeof p.name === 'string' && p.name ? { name: p.name, rev: +p.rev || 0 } : null;
  }
  // how long to wait before opening the socket again after it closed n times in a row: 1 s, 2 s, 4 s … up to 60 s
  function retryMs(n) { return Math.min(60000, 1000 * Math.pow(2, Math.max(0, n | 0))); }

  // the server reads (anyone with the public key; mail_for gives only the letters to everyone and to that postal code)
  function rpc(name, args) {
    return fetch(BASE + '/rest/v1/rpc/' + name, { method: 'POST', headers: { 'content-type': 'application/json', apikey: ANON }, body: JSON.stringify(args || {}), cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('rpc ' + name + ' ' + r.status); return r.json(); });
  }
  function mailFor(pid) { return rpc('mail_for', { p_pid: pid || '' }); }
  function noticeFeed() { return rpc('notice_feed', {}); }

  var subs = {}, ws = null, beat = 0, again = 0, fails = 0, ref = 0, started = false;
  function opsLiveOn(name, fn) { (subs[name] = subs[name] || []).push(fn); opsLiveStart(); }
  function fire(msg) { (subs[msg.name] || []).forEach(function (fn) { try { fn(msg); } catch (e) { /* one listener never stops the others */ } }); }
  function send(o) { if (ws && ws.readyState === 1) { o.ref = String(++ref); ws.send(JSON.stringify(o)); } }
  function open() {
    if (ws || typeof WebSocket !== 'function' || (root.document && root.document.hidden)) return;
    clearTimeout(again);
    var s;
    try { s = new WebSocket(BASE.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(ANON) + '&vsn=1.0.0'); } catch (e) { later(); return; }
    ws = s;
    s.onopen = function () {
      send({ topic: TOPIC, event: 'phx_join', join_ref: '1', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } } });
      clearInterval(beat); beat = setInterval(function () { send({ topic: 'phoenix', event: 'heartbeat', payload: {} }); }, 25000);
    };
    s.onmessage = function (e) {
      var t = String(e.data || '');
      if (t.indexOf('"phx_reply"') >= 0 && t.indexOf('"ok"') >= 0) fails = 0;   // joined (or a heartbeat answered)
      var m = feedMsg(t); if (m) fire(m);
    };
    s.onclose = function () { if (ws !== s) return; ws = null; clearInterval(beat); later(); };
    s.onerror = function () { try { s.close(); } catch (e) { /* closing */ } };
  }
  function later() { clearTimeout(again); if (root.document && root.document.hidden) return; again = setTimeout(open, retryMs(fails++)); }
  function shut() { clearTimeout(again); clearInterval(beat); var s = ws; ws = null; if (s) { try { s.close(); } catch (e) { /* closing */ } } }
  function opsLiveStart() {
    if (started || !root.document || typeof WebSocket !== 'function') return;
    started = true;
    root.document.addEventListener('visibilitychange', function () { if (root.document.hidden) shut(); else { fails = 0; open(); } });
    open();
  }
  function opsLiveOpen() { return !!(ws && ws.readyState === 1); }

  return { opsLiveOn: opsLiveOn, opsLiveStart: opsLiveStart, opsLiveOpen: opsLiveOpen, opsFeedMsg: feedMsg, opsRetryMs: retryMs, mailFor: mailFor, noticeFeed: noticeFeed };
});

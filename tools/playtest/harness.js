// tinydesktop playtest harness.
// Runs before the page's own scripts: injected into index.html by run.py, and loaded first by stage.html.
//   ?seed=N   Math.random becomes a seeded generator (same seed, same run)
//   ?pump=1   requestAnimationFrame stops and frames advance only through _td.pump(n) (stage.html)
// It also gives every game the same test interface: window._td.games.<id>
(function () {
  var P = new URLSearchParams(location.search);
  var td = window._td = window._td || {};
  td.games = td.games || {};

  // ---- seeded random (mulberry32) ----
  var seed = (parseInt(P.get('seed') || '1', 10) >>> 0) || 1;
  Math.random = function () {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---- frame pump ----
  var FRAME = 1000 / 60;
  if (P.get('pump') === '1') {
    var q = [], simT = 0;
    window.requestAnimationFrame = function (cb) { q.push(cb); return q.length; };
    window.cancelAnimationFrame = function () {};
    Element.prototype.requestPointerLock = function () {};
    td.pump = function (n, each) {
      for (var i = 0; i < n; i++) {
        var cbs = q; q = [];
        simT += FRAME;
        for (var j = 0; j < cbs.length; j++) cbs[j](simT);
        if (each && each(i) === false) return i + 1;
      }
      return n;
    };
  }

  // ---- the same test interface for every game ----
  // A game may register td.games.<id> itself; these adapters wrap the older per-game hooks.
  var DEFS = {
    skyholm: { title: 'SKYHOLM', win: 'window-fps', body: 'fps-body', canvas: 'fps-canvas', script: 'js/fps.js',
               hook: '_gekkoTest', dead: 'gameover', revives: false, dash: 'KeyQ' },
    kage:    { title: 'KAGE', win: 'window-kage', body: 'kage-body', canvas: 'kage-canvas', script: 'js/kage.js',
               hook: '_kageTest', dead: 'dead', revives: false, dash: 'KeyQ' },
    kage2:   { title: 'KAGE II', win: 'window-kage2', body: 'kage2-body', canvas: 'kage2-canvas', script: 'js/kage2.js',
               hook: '_kage2Test', dead: 'dead', revives: true, dash: 'doubletap' },
    kage3:   { title: 'KAGE III', win: 'window-kage3', body: 'kage3-body', canvas: 'kage3-canvas', script: 'js/kage3.js',
               hook: '_kage3Test', dead: 'dead', revives: true, dash: 'doubletap' },
    // no hook: registers td.games.pinball itself. dead is a drained ball, and the AI keeps serving new ones
    pinball: { title: 'Pinball', win: 'window-pinball', body: 'pinball-body', canvas: 'pinball-canvas', script: 'js/pinball.js',
               dead: 'drain', revives: true }
  };
  td.defs = DEFS;
  Object.keys(DEFS).forEach(function (id) {
    if (td.games[id] || !DEFS[id].hook) return;
    var d = DEFS[id];
    function h() {
      var x = window[d.hook];
      if (!x) throw new Error(d.hook + ' is missing');
      return x;
    }
    td.games[id] = {
      meta: d,
      ready: function () { return !!window[d.hook]; },
      start: function () {
        var c = document.getElementById(d.canvas);
        c.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
        c.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
        h().lock(true);
      },
      state: function () { return h().state(); },
      bot: function (on) { h().ai(on); },
      key: function (code, down) { h().key(code, down); },
      lock: function (v) { h().lock(v); },
      warp: function (x, y, z) { h().warp(x, y, z); },
      aim: function (yaw, pitch) { h().aim(yaw, pitch); }
    };
  });

  // ---- capture the game's canvases (WebGL + HUD) as one PNG data URL ----
  td.capture = function (id) {
    var body = document.getElementById(td.games[id].meta.body);
    var cs = body ? body.querySelectorAll('canvas') : [];
    if (!cs.length) return null;
    var out = document.createElement('canvas');
    out.width = cs[0].width; out.height = cs[0].height;
    var ctx = out.getContext('2d');
    for (var i = 0; i < cs.length; i++) {
      try { ctx.drawImage(cs[i], 0, 0, out.width, out.height); } catch (e) {}
    }
    return out.toDataURL('image/png');
  };

  // ---- full run: let the game's AI play until it wins, dies for good, or time runs out ----
  td.fullrun = function (id, maxSeconds) {
    var g = td.games[id], m = g.meta;
    var maxF = Math.round((maxSeconds || 660) * 60);
    g.bot(true);
    var f = 0, deaths = 0, deadFor = 0;
    var s = g.state(), prev = s;
    var zones = [{ zone: s.zone, t: 0 }], shots = [], trace = [];
    var last = { x: s.x, y: s.y, z: s.z, t: 0 }, stall = { secs: 0 };
    shots.push({ label: 'start', png: td.capture(id) });
    while (f < maxF) {
      td.pump(1); f++;
      s = g.state();
      var t = f / 60;
      if (s.gameState === m.dead && prev.gameState !== m.dead) deaths++;
      deadFor = s.gameState === m.dead ? deadFor + 1 : 0;
      if (s.zone !== prev.zone) {
        zones.push({ zone: s.zone, t: +t.toFixed(1) });
        shots.push({ label: 'zone ' + s.zone + ' @' + t.toFixed(0) + 's', png: td.capture(id) });
      }
      var dx = s.x - last.x, dy = s.y - last.y, dz = s.z - last.z;
      if (dx * dx + dy * dy + dz * dz > 1) {
        if (t - last.t > stall.secs) stall = { secs: +(t - last.t).toFixed(1), x: +last.x.toFixed(1), y: +last.y.toFixed(1), z: +last.z.toFixed(1), zone: s.zone, wp: s.aiWp };
        last = { x: s.x, y: s.y, z: s.z, t: t };
      }
      if (f % 600 === 0) trace.push({ t: t, zone: s.zone, wp: s.aiWp, hp: s.hp, x: +s.x.toFixed(1), y: +s.y.toFixed(1), z: +s.z.toFixed(1), state: s.gameState });
      prev = s;
      if (s.gameState === 'win') break;
      if (!m.revives && deadFor > 300) break;
    }
    var t2 = f / 60;
    if (t2 - last.t > stall.secs) stall = { secs: +(t2 - last.t).toFixed(1), x: +last.x.toFixed(1), y: +last.y.toFixed(1), z: +last.z.toFixed(1), zone: s.zone, wp: s.aiWp };
    shots.push({ label: 'end @' + t2.toFixed(0) + 's', png: td.capture(id) });
    g.bot(false);
    return {
      result: s.gameState === 'win' ? 'win' : (s.gameState === m.dead ? 'dead' : 'timeout'),
      seconds: +t2.toFixed(1), deaths: deaths, zones: zones, longestStall: stall, trace: trace, shots: shots,
      final: { zone: s.zone, hp: s.hp, kills: s.kills, alerts: s.alerts, wave: s.wave, state: s.gameState }
    };
  };

  // ---- feel: measure movement the same way every time ----
  function hspeed(a, b) { var dx = b.x - a.x, dy = b.y - a.y; return Math.sqrt(dx * dx + dy * dy) * 60; }
  function hold(g, code, frames) { g.key(code, true); var r = sample(g, frames); g.key(code, false); return r; }
  function sample(g, frames) {
    var out = [g.state()];
    td.pump(frames, function () { out.push(g.state()); });
    return out;
  }
  function tap(g, code) { g.key(code, true); td.pump(1); g.key(code, false); }
  function settle(g) { td.pump(90); }
  function jumpArc(g, second) {
    settle(g);
    var z0 = g.state().z;
    tap(g, 'Space');
    var zs = [z0], up = false, f = 0;
    td.pump(240, function (i) {
      if (second && i === 14) tap(g, 'Space');
      var z = g.state().z; zs.push(z); f = i + 1;
      if (z > z0 + 0.05) up = true;
      if (up && z <= z0 + 0.01) return false;
    });
    return { apex: Math.max.apply(null, zs) - z0, air: f / 60 };
  }
  var r3 = function (v) { return Math.round(v * 1000) / 1000; };

  td.feel = function (id) {
    var g = td.games[id];
    if (g.feel) return g.feel();   // a game that does not walk measures its own feel
    g.start();
    td.pump(300);
    var out = {};
    // walk: the fastest of four directions, so a nearby wall does not hide the speed
    var best = 0, reach = 0;
    for (var k = 0; k < 4; k++) {
      g.aim(k * Math.PI / 2, 0);
      td.pump(2);
      var ss = hold(g, 'KeyW', 45);
      var sp = 0, at = 0;
      for (var i = 1; i < ss.length; i++) { var v = hspeed(ss[i - 1], ss[i]); if (v > sp) { sp = v; at = i; } }
      if (sp > best) { best = sp; reach = at / 60; }
      td.pump(30);
    }
    out.walk_speed = r3(best);
    out.walk_time_to_top = r3(reach);
    var j = jumpArc(g, false);
    out.jump_apex = r3(j.apex);
    out.jump_air_s = r3(j.air);
    var dj = jumpArc(g, true);
    out.double_jump_apex = r3(dj.apex);
    out.double_jump_air_s = r3(dj.air);
    // dash
    settle(g);
    var ds;
    if (g.meta.dash === 'doubletap') {
      g.key('KeyW', true); td.pump(2); g.key('KeyW', false); td.pump(2);
      ds = hold(g, 'KeyW', 18);
    } else {
      g.key('KeyW', true); td.pump(2);
      tap(g, g.meta.dash);
      ds = sample(g, 18);
      g.key('KeyW', false);
    }
    var peak = 0;
    for (var n = 1; n < ds.length; n++) peak = Math.max(peak, hspeed(ds[n - 1], ds[n]));
    var a = ds[0], b = ds[ds.length - 1];
    out.dash_peak_speed = r3(peak);
    out.dash_dist_0_3s = r3(Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)));
    return out;
  };

  // ---- real-time helpers for index.html ----
  td.desktopReady = function () {
    var b = document.getElementById('boot-screen');
    return !!b && b.style.display === 'none';
  };
  td.apps = function () {
    var seen = {}, out = [];
    document.querySelectorAll('[data-target]').forEach(function (el) {
      var t = el.getAttribute('data-target');
      if (seen[t] || !document.getElementById(t)) return;
      seen[t] = 1;
      out.push({ id: t, label: (el.textContent || '').trim().replace(/\s+/g, ' ') });
    });
    return out;
  };
  td.openApp = function (target) {
    var icon = document.querySelector('[data-target="' + target + '"]');
    icon.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    var el = document.getElementById(target);
    return !!el && !el.classList.contains('closed');
  };
  td.closeApp = function (target) {
    var el = document.getElementById(target);
    if (!el) return;
    var btn = el.querySelector('.btn-close, .widget-close');
    if (btn) btn.click();
    if (!el.classList.contains('closed')) el.classList.add('closed');
  };
  td.screenRect = function () {
    var r = document.getElementById('screen').getBoundingClientRect();
    return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: r.width, height: r.height };
  };
  td.frameStats = function (ms) {
    return new Promise(function (resolve) {
      var ts = [], t0 = performance.now();
      (function tick(t) {
        ts.push(t);
        if (t - t0 < ms) requestAnimationFrame(tick);
        else {
          var d = [];
          for (var i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]);
          d.sort(function (a, b) { return a - b; });
          var pick = function (p) { return d.length ? d[Math.min(d.length - 1, Math.floor(p * d.length))] : 0; };
          resolve({ frames: d.length, p50_ms: +pick(0.5).toFixed(1), p95_ms: +pick(0.95).toFixed(1),
                    max_ms: +(d[d.length - 1] || 0).toFixed(1), over20: d.filter(function (x) { return x > 20; }).length });
        }
      })(performance.now());
    });
  };
})();

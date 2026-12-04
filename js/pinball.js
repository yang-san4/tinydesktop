// ===== Pinball: TinyWeb table (Canvas 2D, 240x270 at 1x: table 160 + score panel 80) =====
// Physics and drawing share one coordinate space: 1 unit = 1 pixel, y grows downward, 60 steps/s.
// Narrow passages (the loop and the ramp) are rails: the ball is picked up at the mouth when fast enough.
// Test interface: window._td.games.pinball (state, bot, key, start, feel).

(function () {
  var canvas = document.getElementById('pinball-canvas');
  if (!canvas) return;
  var W = 240, H = 270, TW = 160;
  canvas.width = W; canvas.height = H;
  var ctx = canvas.getContext('2d');
  var winEl = document.getElementById('window-pinball');

  // ===== Tuning (index.html?dev) =====
  var T = {
    GRAVITY: 0.075,       // px/frame^2 down the table
    MAX_SPEED: 7.5,       // px/frame; above the ball's diameter it looks like it skips
    FLIP_SPEED: 0.34,     // rad/frame going up
    FLIP_POWER: 1.0,      // how much of the flipper's surface speed goes into the ball
    FLIP_BOUNCE: 0.25,    // restitution of the flipper rubber
    WALL_BOUNCE: 0.4,
    BUMPER_KICK: 3.4,
    SLING_KICK: 2.8,
    PLUNGE_MAX: 6.9,
    SHOT_MIN: 2.6,        // the slowest ball a rail still picks up
    KICKBACK: 7.2,
    BALL_SAVE: 8,         // seconds at the start of each ball
    WIZ_BALLS: 3,
    JACKPOTS: 3,          // jackpots in the wizard mode to clear the table
    SHOT_RULE: 'a',       // a: one lit shot moves around / b: all three lit, fill them
    NUDGE: 0.7,
    TILT_LIMIT: 3,
    HITSTOP_BUMPER: 2,
    HITSTOP_SLING: 1,
    SHAKE_NUDGE: 2,
    TRAIL: 1,
    VOLUME: 0.3
  };
  if (window._td && window._td.tune) {
    window._td.tune('pinball', {
      GRAVITY: [T.GRAVITY, 0.03, 0.16, 0.005],
      MAX_SPEED: [T.MAX_SPEED, 4, 10, 0.1],
      FLIP_SPEED: [T.FLIP_SPEED, 0.12, 0.6, 0.01],
      FLIP_POWER: [T.FLIP_POWER, 0.4, 1.6, 0.05],
      FLIP_BOUNCE: [T.FLIP_BOUNCE, 0, 0.8, 0.05],
      WALL_BOUNCE: [T.WALL_BOUNCE, 0, 0.9, 0.05],
      BUMPER_KICK: [T.BUMPER_KICK, 1, 6, 0.1],
      SLING_KICK: [T.SLING_KICK, 0.5, 5, 0.1],
      PLUNGE_MAX: [T.PLUNGE_MAX, 5, 9, 0.1],
      SHOT_MIN: [T.SHOT_MIN, 0.5, 6, 0.1],
      KICKBACK: [T.KICKBACK, 3, 9, 0.1],
      BALL_SAVE: [T.BALL_SAVE, 0, 20, 1],
      WIZ_BALLS: [T.WIZ_BALLS, 2, 4, 1],
      JACKPOTS: [T.JACKPOTS, 1, 8, 1],
      SHOT_RULE: [T.SHOT_RULE, ['a', 'b']],
      NUDGE: [T.NUDGE, 0, 2, 0.05],
      TILT_LIMIT: [T.TILT_LIMIT, 1, 6, 1],
      HITSTOP_BUMPER: [T.HITSTOP_BUMPER, 0, 6, 1],
      HITSTOP_SLING: [T.HITSTOP_SLING, 0, 6, 1],
      SHAKE_NUDGE: [T.SHAKE_NUDGE, 0, 4, 1],
      TRAIL: [T.TRAIL, 0, 3, 1],
      VOLUME: [T.VOLUME, 0, 1, 0.05]
    }, function (t) {
      for (var k in t) T[k] = t[k];
      if (master) master.gain.value = T.VOLUME;
    });
  }

  var SUB = 8;
  var BALL_R = 3.5;
  var DT = 1 / SUB;

  // ===== 3x5 LED font =====
  var FONT = {
    '0': [7,5,5,5,7], '1': [2,6,2,2,7], '2': [7,1,7,4,7], '3': [7,1,7,1,7],
    '4': [5,5,7,1,1], '5': [7,4,7,1,7], '6': [7,4,7,5,7], '7': [7,1,1,1,1],
    '8': [7,5,7,5,7], '9': [7,5,7,1,7], 'A': [2,5,7,5,5], 'B': [6,5,6,5,6],
    'C': [3,4,4,4,3], 'D': [6,5,5,5,6], 'E': [7,4,6,4,7], 'F': [7,4,6,4,4],
    'G': [3,4,5,5,3], 'H': [5,5,7,5,5], 'I': [7,2,2,2,7], 'J': [1,1,1,5,2],
    'K': [5,5,6,5,5], 'L': [4,4,4,4,7], 'M': [5,7,7,5,5], 'N': [6,5,5,5,5],
    'O': [2,5,5,5,2], 'P': [6,5,6,4,4], 'Q': [2,5,5,7,3], 'R': [6,5,6,5,5],
    'S': [3,4,2,1,6], 'T': [7,2,2,2,2], 'U': [5,5,5,5,7], 'V': [5,5,5,5,2],
    'W': [5,5,7,7,5], 'X': [5,5,2,5,5], 'Y': [5,5,2,2,2], 'Z': [7,1,2,4,7],
    ' ': [0,0,0,0,0], '+': [0,2,7,2,0], ':': [0,2,0,2,0], '!': [2,2,2,0,2],
    '-': [0,0,7,0,0], '.': [0,0,0,0,2], ',': [0,0,0,2,4], '/': [1,1,2,4,4],
    '?': [6,1,2,0,2], '(': [1,2,2,2,1], ')': [4,2,2,2,4], "'": [2,2,0,0,0],
    '*': [0,5,2,5,0], '#': [5,7,5,7,5], '>': [4,2,1,2,4], '<': [1,2,4,2,1],
    '=': [0,7,0,7,0], 'x': [0,5,2,5,0], '%': [5,1,2,4,5], '_': [0,0,0,0,7],
    '^': [2,5,0,0,0], '~': [0,0,3,6,0]
  };
  var textCache = {}, textCacheN = 0;
  function text(c, x, y, str, color, sz) {
    sz = sz || 1;
    str = String(str).toUpperCase().replace(/X(?=\d)/g, 'x');
    var k = str + '|' + color + '|' + sz, im = textCache[k];
    if (!im) {
      if (++textCacheN > 400) { textCache = {}; textCacheN = 0; }
      im = textCache[k] = document.createElement('canvas');
      im.width = Math.max(1, str.length * 4 * sz); im.height = 5 * sz;
      var o = im.getContext('2d');
      o.fillStyle = color;
      for (var i = 0; i < str.length; i++) {
        var d = FONT[str[i]];
        if (!d) continue;
        for (var r = 0; r < 5; r++) for (var q = 0; q < 3; q++) {
          if (d[r] & (4 >> q)) o.fillRect(i * 4 * sz + q * sz, r * sz, sz, sz);
        }
      }
    }
    c.drawImage(im, x, y);
  }
  function textW(str, sz) { return String(str).length * 4 * (sz || 1) - (sz || 1); }
  function textC(c, cx, y, str, color, sz) { text(c, Math.round(cx - textW(str, sz) / 2), y, str, color, sz); }

  // ===== Sound (own AudioContext, made on the first input; follows window._tinyDesktopSound) =====
  var ac = null, master = null, _noise = null;
  function ensureAudio() {
    if (ac) { if (ac.state === 'suspended') try { ac.resume(); } catch (e) {} return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      var comp = ac.createDynamicsCompressor();
      master = ac.createGain();
      master.gain.value = T.VOLUME;
      master.connect(comp); comp.connect(ac.destination);
    } catch (e) { ac = null; }
  }
  function sOK() { return ac && ac.state === 'running' && window._tinyDesktopSound !== false && running; }
  function out(pan) {
    if (!pan || !ac.createStereoPanner) return master;
    var p = ac.createStereoPanner(); p.pan.value = pan; p.connect(master); return p;
  }
  function env(g, t0, peak, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  function osc(type, f0, f1, t0, dur, peak, dest, vib) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    if (vib) {
      var l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = 6; lg.gain.value = f0 * 0.02;
      l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.02);
    }
    env(g, t0, peak, dur);
    o.connect(g); g.connect(dest || master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(t0, dur, peak, fc, type, dest) {
    if (!_noise) {
      var len = ac.sampleRate * 0.5 | 0;
      _noise = ac.createBuffer(1, len, ac.sampleRate);
      var ch = _noise.getChannelData(0);
      var s = 12345;
      for (var i = 0; i < len; i++) { s = (s * 16807) % 2147483647; ch[i] = s / 1073741823.5 - 1; }
    }
    var n = ac.createBufferSource(); n.buffer = _noise; n.loop = true;
    var f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = fc;
    var g = ac.createGain();
    env(g, t0, peak, dur);
    n.connect(f); f.connect(g); g.connect(dest || master);
    n.start(t0); n.stop(t0 + dur + 0.02);
  }
  var lastBumpSnd = [0, 0, 0];
  function sfx(name, a, b) {
    if (!sOK()) return;
    try {
      var t = ac.currentTime, o;
      switch (name) {
        case 'flipUp':
          o = out(a < 0 ? -0.3 : 0.3);
          noise(t, 0.035, 0.10, 800, 'lowpass', o);
          osc('square', 120, 60, t, 0.045, 0.06, o);
          break;
        case 'flipDown':
          noise(t, 0.015, 0.03, 2400, 'bandpass', out(a < 0 ? -0.3 : 0.3));
          break;
        case 'bumper':
          if (t - lastBumpSnd[a] < 0.04) return;
          lastBumpSnd[a] = t;
          var k = [1, 1.26, 1.5][a];
          osc('square', 600 * k, 300 * k, t, 0.06, 0.08);
          osc('sine', 180 * k, 90 * k, t, 0.09, 0.10);
          noise(t, 0.02, 0.05, 3500, 'highpass');
          break;
        case 'sling':
          noise(t, 0.03, 0.08, 1800, 'bandpass');
          osc('square', 300, 200, t, 0.05, 0.05);
          break;
        case 'wall':
          noise(t, 0.012, Math.min(0.05, a * 0.012), 3000, 'bandpass');
          break;
        case 'target':
          osc('square', 880, 660, t, 0.05, 0.05);
          noise(t, 0.02, 0.05, 2500, 'bandpass');
          break;
        case 'lane':
          osc('sine', 1320, 1320, t, 0.18, 0.06);
          break;
        case 'spin':
          noise(t, 0.01, 0.025, 4200, 'bandpass');
          break;
        case 'charge':
          noise(t, 0.05, 0.02 + a * 0.03, 300 + a * 1600, 'bandpass');
          break;
        case 'launch':
          noise(t, 0.08, 0.10, 900, 'lowpass');
          osc('triangle', 140, 420, t, 0.12, 0.05);
          break;
        case 'rail':
          osc('triangle', 330, 660, t, 0.25, 0.04);
          osc('triangle', 495, 990, t + 0.05, 0.25, 0.03);
          break;
        case 'hole':
          osc('sine', 220, 110, t, 0.2, 0.08);
          noise(t, 0.08, 0.04, 500, 'lowpass');
          break;
        case 'eject':
          noise(t, 0.05, 0.08, 1200, 'bandpass');
          osc('square', 200, 400, t, 0.06, 0.05);
          break;
        case 'visit':
          [659, 784, 988].forEach(function (f, i) { osc('square', f, f, t + i * 0.07, 0.09, 0.035); osc('triangle', f, f, t + i * 0.07, 0.12, 0.05); });
          break;
        case 'jackpot':
          [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { osc('square', f, f, t + i * 0.06, 0.08, 0.035); });
          break;
        case 'clear':
          [523, 659, 784, 1047].forEach(function (f, i) {
            var last = i === 3;
            osc('triangle', f, f, t + i * 0.06, last ? 0.4 : 0.07, 0.05, null, last);
            osc('square', f, f, t + i * 0.06, last ? 0.4 : 0.07, 0.03, null, last);
          });
          break;
        case 'drain':
          osc('triangle', 392, 98, t, 0.7, 0.07);
          noise(t + 0.15, 0.25, 0.04, 300, 'lowpass');
          break;
        case 'save':
          osc('square', 523, 784, t, 0.12, 0.04);
          osc('square', 784, 1047, t + 0.1, 0.12, 0.04);
          break;
        case 'nudge':
          osc('sine', 70, 45, t, 0.12, 0.12);
          break;
        case 'tilt':
          osc('square', 98, 98, t, 0.6, 0.06);
          break;
        case 'kevin':
          var notes = [392, 440, 494, 587, 494, 440, 392, 330, 392, 440, 494, 440, 392, 330, 294, 330];
          notes.forEach(function (f, i) { osc('square', f, f, t + i * 0.2, 0.18, 0.03); });
          break;
        case 'start':
          [392, 523, 659].forEach(function (f, i) { osc('square', f, f, t + i * 0.08, 0.1, 0.03); });
          break;
      }
    } catch (e) {}
  }

  // ===== Table geometry =====
  // Walls are capsules (a segment with a radius). One-way walls only block from the side their normal points to.
  var walls = [];
  function wall(ax, ay, bx, by, o) {
    o = o || {};
    var w = { ax: ax, ay: ay, bx: bx, by: by, r: o.r == null ? 1.5 : o.r, e: o.e, kick: o.kick || 0,
              tag: o.tag || null, one: o.one || null, on: true, draw: o.draw !== false, col: o.col || 'rail' };
    walls.push(w);
    return w;
  }
  function poly(pts, o) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) out.push(wall(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o));
    return out;
  }
  function arcPts(cx, cy, rx, ry, a0, a1, n) {
    var p = [];
    for (var i = 0; i <= n; i++) {
      var a = a0 + (a1 - a0) * i / n;
      p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return p;
  }

  // The playfield is x 3..145; the shooter lane is x 146..157.
  var PF_L = 3, PF_R = 145, PF_C = 74;
  var ARCH = { cx: 80, cy: 62, rx: 77, ry: 58 };
  var archPts = arcPts(ARCH.cx, ARCH.cy, ARCH.rx, ARCH.ry, Math.PI, Math.PI * 2, 28);

  // outer frame
  poly(archPts, { r: 2, col: 'frame' });
  wall(PF_L, ARCH.cy, PF_L, 270, { r: 2, col: 'frame' });                // left wall
  wall(157, ARCH.cy, 157, 272, { r: 2, col: 'frame' });                  // right wall (shooter lane outer)
  wall(145, 268, 145, 98, { r: 1.5, col: 'frame' });                     // shooter lane inner wall
  wall(156, 84, 145.5, 97, { r: 1.2, one: [-0.77, -0.64], col: 'gate' }); // one-way gate at the lane top

  // flippers
  var FL_LEN = 21;
  var FL_REST = 0.52, FL_UP = -0.44;
  var flippers = [
    { side: -1, x: 49, y: 238, a: FL_REST, rest: FL_REST, up: FL_UP, w: 0, on: false, r0: 2.8, r1: 1.6 },
    { side: 1, x: 99, y: 238, a: Math.PI - FL_REST, rest: Math.PI - FL_REST, up: Math.PI - FL_UP, w: 0, on: false, r0: 2.8, r1: 1.6 }
  ];

  // lower playfield: outlanes, inlanes, slings (left side, mirrored for the right)
  function mx(x) { return 148 - x; }
  function both(fn) { fn(function (x) { return x; }, -1); fn(mx, 1); }
  var slings = [];
  both(function (X, side) {
    // outlane / inlane separator
    wall(X(15), 196, X(15), 272, { r: 1.5 });
    // inlane floor: from the separator down to the flipper pivot
    wall(X(15), 214, X(48.6), 236.4, { r: 1.5 });   // its top meets the flipper's top at the pivot
    // slingshot above the inlane floor: the face toward the middle kicks
    var A = [X(29), 184], B = [X(29), 206], C = [X(43), 217];
    wall(A[0], A[1], B[0], B[1], { r: 1.5, col: 'rubber' });
    wall(B[0], B[1], C[0], C[1], { r: 1.5, col: 'rubber' });
    slings.push(wall(A[0], A[1], C[0], C[1], { r: 1.8, kick: 1, tag: 'sling', col: 'sling' }));
  });

  // left lane mouth (the WEBRING loop) and right ramp mouth
  wall(17, 118, 17, 100, { r: 1.5 });                      // loop lane inner guide (short, so a cross shot reaches the wall below it)
  wall(PF_L, 88, 17, 100, { r: 1.5 });                     // loop lane back wall (a slow ball bounces out)
  wall(90, 118, 104, 92, { r: 1.5 });                      // ramp funnel left guide
  wall(131, 116, 132, 92, { r: 1.5 });                     // ramp funnel right guide
  wall(104, 92, 132, 92, { r: 1.5 });                      // ramp back wall

  // top lanes (rollovers between the posts)
  var TOPLANE_X = [58, 74, 90];
  [50, 66, 82, 98].forEach(function (x) { wall(x, 21, x, 34, { r: 1.5 }); });

  // pop bumpers: spam ad windows
  var bumpers = [
    { x: 56, y: 62, r: 8, flash: 0, ad: 0 },
    { x: 92, y: 62, r: 8, flash: 0, ad: 1 },
    { x: 74, y: 86, r: 8, flash: 0, ad: 2 }
  ];

  // drop targets: three spam mails along the right wall
  var drops = [];
  [[138, 128], [138, 140], [138, 152]].forEach(function (p, i) {
    var w = wall(p[0], p[1] - 4.5, p[0], p[1] + 4.5, { r: 1.5, tag: 'drop', col: 'drop' });
    w.idx = i;
    drops.push(w);
  });

  // under-construction sign (hit it 7 times)
  var sign = wall(24, 44, 34, 38, { r: 1.5, tag: 'sign', col: 'sign' });

  // 404 hole
  var HOLE = { x: 74, y: 148, r: 4.5, held: null, timer: 0, cool: 0 };

  // spinner across the loop lane mouth
  var SPIN = { ax: PF_L + 2, ay: 126, bx: 15.5, by: 126, angle: 0, vel: 0 };

  // rails: picked up when crossing the mouth line inward fast enough
  function railPath(pts) {
    var len = [0];
    for (var i = 1; i < pts.length; i++) {
      var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      len.push(len[i - 1] + Math.sqrt(dx * dx + dy * dy));
    }
    return { pts: pts, len: len, total: len[len.length - 1] };
  }
  var rails = {
    loop: {
      name: 'loop',
      // a ball still rising along the left wall is picked up anywhere in this box
      zone: [PF_L, 102, 14.5, 152], dir: [0, -1],
      // up the left lane and along the arch; it lets go at the top right and rides the arch down to the gate
      path: railPath([[10.5, 152], [10.5, 66]].concat(arcPts(ARCH.cx, ARCH.cy, ARCH.rx - 7, ARCH.ry - 7, Math.PI, Math.PI * 1.80, 20)))
    },
    ramp: {
      name: 'ramp',
      mouth: [96, 108, 129, 108], dir: [0.38, -0.92],
      // up the right, across above the bumpers, down the left into the left inlane
      path: railPath([[113, 106], [121, 84], [123, 56], [116, 46], [100, 42], [48, 42], [32, 48], [25, 62], [24, 110], [22, 170], [22, 192]])
    }
  };

  // ===== Game state =====
  var state = 'title';        // title | playing | drain | gameover | win
  var balls = [];
  var ballsLeft = 3, ballNum = 1, score = 0, hiScore = 0;
  var plunger = 0, charging = false;
  var keys = {};
  var ballSave = 0, tilted = false, tiltWarn = 0, nudgeCool = 0, nudgeT = 0;
  var hitstop = 0, shake = 0, shakeX = 0, shakeY = 0;
  var frame = 0, stateTimer = 0;
  var aiMode = false, ai = { hold: [0, 0], plan: null, pull: 0 };
  var drains = 0;

  // rules
  var SITES = ['NEWS', 'FISH', 'WEATHER', 'GUESTBOOK', 'MART', 'KEVIN'];
  var FAV = {
    NEWS:      ['PPPPP', 'P W P', 'PWWWP', 'P W P', 'PPPPP'],
    FISH:      ['  O O', ' OOO ', 'OOOOO', ' OOO ', '  O O'],
    WEATHER:   ['  Y  ', ' YYY ', 'YYYYY', ' YYY ', '  Y  '],
    GUESTBOOK: ['WWWWW', 'W   W', 'W W W', 'W   W', 'WWWWW'],
    MART:      [' Y Y ', 'YYYYY', 'Y Y Y', 'YYYYY', ' YYY '],
    KEVIN:     ['C C C', ' CCC ', 'CCCCC', ' CCC ', 'C C C'],
    PRIZE:     ['Y Y Y', ' YYY ', 'YYYYY', ' YYY ', '  Y  ']
  };
  var FAVPAL = { P: '#ff9ad0', O: '#ffb066', Y: '#ffe066', W: '#e8e8f0', C: '#7affc8' };
  var SHOTS = ['loop', 'hole', 'ramp'];
  var visited = 0;            // webring sites visited (0..6)
  var lit = {};               // shot -> true when lit for the next site
  var litSeq = 0;
  var wizard = false, jackpots = 0, cleared = 0;
  var topLit = [false, false, false], skillLane = -1, mult = 1;
  var dropsDown = [false, false, false], dropReset = 0;
  var kickback = true, kickFlash = 0;
  var signHits = 0, signDown = false;
  var spinCount = 0;
  var msgs = [], adIdx = 0;
  var lampFlash = 0;
  var pops = [];              // floating score text on the table
  var ADS = ['YOU WON 1,000,000 PIXELS', 'INVISIBLE PIXELS 50% OFF', 'ONE WEIRD TRICK (CAT)', 'ENLARGE YOUR ICONS NOW'];
  var MAILS = ['WINNER-DEPT', 'PRINCE PIXELTON III', 'FREE PIXELS INC'];

  function say(a, b, frames, col) {
    if (msgs.length && msgs[0].a === a && msgs[0].b === (b || '')) { msgs[0].t = frames || 120; return; }
    msgs.unshift({ a: a, b: b || '', t: frames || 120, col: col || null });
    if (msgs.length > 4) msgs.length = 4;
  }
  function addScore(n, x, y) {
    if (tilted) return;
    score += n;
    if (x != null) pops.push({ x: x, y: y, s: String(n), t: 36 });
  }

  function newBall(x, y, vx, vy) {
    var b = { x: x, y: y, vx: vx || 0, vy: vy || 0, r: BALL_R, mode: 'play', rail: null, s: 0, sp: 0,
              trail: [], inHole: false, side: {}, lastHit: 0, lane: false };
    balls.push(b);
    return b;
  }
  function serveBall() {
    var b = newBall(151, 250, 0, 0);
    b.mode = 'lane';
    b.lane = true;
    plunger = 0;
    skillLane = Math.floor(Math.random() * 3);
    return b;
  }
  function resetTable() {
    visited = 0; lit = {}; litSeq = 0; wizard = false; jackpots = 0;
    topLit = [false, false, false]; mult = 1;
    dropsDown = [false, false, false]; drops.forEach(function (d) { d.on = true; });
    kickback = true;
    signHits = 0; signDown = false; sign.on = true;
    lightNext();
  }
  function startGame() {
    ensureAudio();
    releaseAll();
    HOLE.held = null; HOLE.cool = 0;
    balls = []; score = 0; ballsLeft = 3; ballNum = 1; drains = 0;
    cleared = 0; tilted = false; tiltWarn = 0;
    resetTable();
    msgs = [];
    say('WELCOME TO', 'THE TINYWEB', 150);
    state = 'playing'; stateTimer = 0;
    ballSave = 0;
    serveBall();
    sfx('start');
  }

  // which shots carry the next webring site
  function lightNext() {
    lit = {};
    if (wizard) { SHOTS.forEach(function (s) { lit[s] = true; }); return; }
    if (visited >= SITES.length) return;
    if (T.SHOT_RULE === 'b') {
      SHOTS.forEach(function (s) { lit[s] = true; });
    } else {
      lit[SHOTS[(litSeq * 2 + 1) % 3]] = true;   // hole, loop, ramp, hole ...
    }
  }
  var lastShot = null, stats = { drains: [], fired: [], made: [] };
  function shotMade(name, x, y, b) {
    lastShot = { name: name, frame: frame };
    if (b && b.free) { addScore(100, x, y); return; }
    if (aiMode) stats.made.push(name + (lit[name] ? '*' : ''));
    if (tilted) return;
    if (wizard) {
      if (!lit[name]) { addScore(5000, x, y); return; }
      jackpots++;
      addScore(250000, x, y);
      sfx('jackpot');
      lampFlash = 40;
      lit[name] = false;
      if (jackpots >= T.JACKPOTS) { clearTable(); return; }
      say('JACKPOT ' + jackpots + '/' + T.JACKPOTS, 'PRIZE WAITING', 120, '#ffe066');
      if (!lit.loop && !lit.hole && !lit.ramp) lightNext();
      return;
    }
    if (!lit[name]) {
      addScore(name === 'hole' ? 1000 : 3000, x, y);
      return;
    }
    visitSite(x, y, name);
  }
  function visitSite(x, y, name) {
    var site = SITES[visited];
    visited++;
    addScore(10000 * visited, x, y);
    sfx('visit');
    lampFlash = 24;
    say('VISITED', 'TINY://' + site, 140, '#7affc8');
    if (T.SHOT_RULE === 'b' && name) {
      lit[name] = false;
      if (!lit.loop && !lit.hole && !lit.ramp) lightNext();
    } else {
      litSeq++;
      lightNext();
    }
    if (visited >= SITES.length) startWizard();
  }
  function startWizard() {
    wizard = true; jackpots = 0;
    say('YOU ARE THE', '1,000,000TH VISITOR!!', 220, '#ffe066');
    lightNext();
    lampFlash = 60;
    // add balls from the shooter lane until there are WIZ_BALLS in play
    var need = T.WIZ_BALLS - activeBalls();
    for (var i = 0; i < need; i++) {
      var b = newBall(151, 250 - i * 9, 0, -T.PLUNGE_MAX * 0.95);
      b.mode = 'play';
    }
    ballSave = Math.max(ballSave, 10 * 60);
  }
  function endWizard() {
    wizard = false;
    visited = SITES.length - 1;
    litSeq++;
    lightNext();
    say('CONNECTION LOST', 'ONE MORE SITE', 160, '#ff9a9a');
  }
  function clearTable() {
    wizard = false;
    cleared++;
    addScore(1000000);
    sfx('clear');
    say('PRIZE CLAIMED:', '1 (ONE) PIXEL', 300, '#ffffff');
    msgs.splice(1, 0, { a: 'IT IS YOURS NOW.', b: 'TAKE CARE OF IT.', t: 300 });
    lampFlash = 90;
    state = 'win'; stateTimer = 0;
    visited = 0; litSeq = 0;
    lightNext();
  }
  function activeBalls() {
    var n = 0;
    for (var i = 0; i < balls.length; i++) if (balls[i].mode !== 'gone') n++;
    return n;
  }

  // ===== Physics =====
  function clampSpeed(b) {
    var s = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (s > T.MAX_SPEED) { b.vx *= T.MAX_SPEED / s; b.vy *= T.MAX_SPEED / s; }
  }
  // push the ball out of a capsule; returns the inward speed at impact, or -1 when not touching
  function hitCapsule(b, ax, ay, bx, by, rad, e, one) {
    var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    var t = L2 > 0 ? ((b.x - ax) * dx + (b.y - ay) * dy) / L2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    var cx = ax + t * dx, cy = ay + t * dy;
    var ox = b.x - cx, oy = b.y - cy, d2 = ox * ox + oy * oy, m = b.r + rad;
    if (d2 >= m * m) return -1;
    if (one && ox * one[0] + oy * one[1] < 0) return -1;
    var d = Math.sqrt(d2), nx, ny;
    if (d > 1e-6) { nx = ox / d; ny = oy / d; } else { var L = Math.sqrt(L2) || 1; nx = -dy / L; ny = dx / L; }
    b.x = cx + nx * m; b.y = cy + ny * m;
    var vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return 0;
    var bounce = -vn < 0.35 ? 0 : e;                 // settle instead of jittering when resting
    var tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty;
    vt *= 0.9995;
    b.vx = nx * (-vn * bounce) + tx * vt;
    b.vy = ny * (-vn * bounce) + ty * vt;
    b.nx = nx; b.ny = ny;
    return -vn;
  }
  function hitCircle(b, x, y, rad, e) {
    var ox = b.x - x, oy = b.y - y, d2 = ox * ox + oy * oy, m = b.r + rad;
    if (d2 >= m * m) return -1;
    var d = Math.sqrt(d2) || 1e-6, nx = ox / d, ny = oy / d;
    b.x = x + nx * m; b.y = y + ny * m;
    var vn = b.vx * nx + b.vy * ny;
    b.nx = nx; b.ny = ny;
    if (vn >= 0) return 0;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    return -vn;
  }
  function flipTip(f) { return [f.x + Math.cos(f.a) * FL_LEN, f.y + Math.sin(f.a) * FL_LEN]; }
  function hitFlipper(b, f) {
    var tip = flipTip(f), ax = f.x, ay = f.y, dx = tip[0] - ax, dy = tip[1] - ay, L2 = dx * dx + dy * dy;
    var t = ((b.x - ax) * dx + (b.y - ay) * dy) / L2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    var cx = ax + t * dx, cy = ay + t * dy, rad = f.r0 + (f.r1 - f.r0) * t;
    var ox = b.x - cx, oy = b.y - cy, d2 = ox * ox + oy * oy, m = b.r + rad;
    if (d2 >= m * m) return false;
    var d = Math.sqrt(d2) || 1e-6, nx = ox / d, ny = oy / d;
    b.x = cx + nx * m; b.y = cy + ny * m;
    // surface velocity of the flipper at the contact point (px/frame)
    var w = f.w * SUB;
    var sx = -w * (cy - ay), sy = w * (cx - ax);
    var rvx = b.vx - sx, rvy = b.vy - sy, vn = rvx * nx + rvy * ny;
    b.flipT = t; b.flipF = f; b.free = false; b.skillT = 0;
    if (vn >= 0) return true;
    var moving = Math.abs(w) > 1e-4;
    var e = (-vn < 0.35 && !moving) ? 0 : T.FLIP_BOUNCE;
    var j = -(1 + e) * vn * (moving ? T.FLIP_POWER : 1);
    b.vx += j * nx; b.vy += j * ny;
    return true;
  }

  function stepFlippers() {
    for (var i = 0; i < 2; i++) {
      var f = flippers[i];
      var target = (f.on && !tilted) ? f.up : f.rest;
      var prev = f.a, sp = (f.on ? T.FLIP_SPEED : T.FLIP_SPEED * 0.6) / SUB;
      if (Math.abs(target - f.a) <= sp) f.a = target;
      else f.a += target > f.a ? sp : -sp;
      f.w = f.a - prev;
    }
  }

  function crossed(b, L) {
    // which side of a mouth line the ball's center is on
    var s = (L[2] - L[0]) * (b.y - L[1]) - (L[3] - L[1]) * (b.x - L[0]);
    var dx = L[2] - L[0], dy = L[3] - L[1], len2 = dx * dx + dy * dy;
    var t = ((b.x - L[0]) * dx + (b.y - L[1]) * dy) / len2;
    return { s: s, inside: t >= -0.1 && t <= 1.1 };
  }

  function stepBall(b) {
    if (b.mode === 'held') return;
    if (b.mode === 'rail') { stepRail(b); return; }
    b.vy += T.GRAVITY * DT;
    b.x += b.vx * DT; b.y += b.vy * DT;

    // the plunger tip stops any ball in the shooter lane; a weak shot falls back onto it
    if (b.x > 146) {
      var top = 250 + plunger * 8;
      if (b.y > top && b.vy >= 0) { b.y = top; b.vy = 0; b.vx = 0; b.x = 151; if (b.mode !== 'lane') { b.mode = 'lane'; b.lane = true; } }
      else if (b.mode === 'lane' && b.y < 200) b.mode = 'play';
    }

    for (var i = 0; i < walls.length; i++) {
      var w = walls[i];
      if (!w.on) continue;
      var imp = hitCapsule(b, w.ax, w.ay, w.bx, w.by, w.r, w.e == null ? T.WALL_BOUNCE : w.e, w.one);
      if (imp < 0) continue;
      if (w.tag === 'sling' && imp > 0.6) {
        b.vx += b.nx * T.SLING_KICK; b.vy += b.ny * T.SLING_KICK;
        w.flash = 10;
        hitstop = Math.max(hitstop, T.HITSTOP_SLING);
        addScore(10);
        sfx('sling');
      } else if (w.tag === 'drop' && imp > 0.4) {
        w.on = false; dropsDown[w.idx] = true;
        addScore(500, w.ax - 10, w.ay);
        sfx('target');
        say('SPAM BLOCKED', MAILS[w.idx], 70);
        if (dropsDown[0] && dropsDown[1] && dropsDown[2]) {
          addScore(5000);
          kickback = true;
          say('INBOX ZERO', 'KICKBACK IS LIT', 140, '#7dff8a');
          dropReset = 90;
        }
      } else if (w.tag === 'sign' && imp > 0.4 && b.lastHit <= 0) {
        b.lastHit = 12;
        signHits++;
        addScore(70, w.ax, w.ay);
        sfx('target');
        if (signHits >= 7) {
          w.on = false; signDown = true;
          addScore(77777, w.ax, w.ay + 8);
          say("KEVIN'S PAGE", 'UPDATED (PROBABLY)', 200, '#7affc8');
          sfx('kevin');
        } else {
          say('UNDER CONSTRUCTION', (7 - signHits) + ' MORE', 60);
        }
      } else if (imp > 1.2 && b.lastHit <= 0) {
        sfx('wall', imp);
        b.lastHit = 4;
      }
    }
    for (var j = 0; j < bumpers.length; j++) {
      var bp = bumpers[j];
      var hi = hitCircle(b, bp.x, bp.y, bp.r, 0.5);
      if (hi >= 0) {
        var vn = b.vx * b.nx + b.vy * b.ny;
        var add = Math.max(0, T.BUMPER_KICK - vn);
        b.vx += b.nx * add; b.vy += b.ny * add;
        if (bp.flash < 10) {
          bp.flash = 14;
          adIdx = (adIdx + 1) % ADS.length;
          bp.ad = adIdx;
          addScore(100, bp.x, bp.y - 12);
          hitstop = Math.max(hitstop, T.HITSTOP_BUMPER);
          sfx('bumper', j);
        }
      }
    }
    for (var k = 0; k < 2; k++) hitFlipper(b, flippers[k]);

    // spinner
    var sp = crossed(b, [SPIN.ax, SPIN.ay, SPIN.bx, SPIN.by]);
    if (b.side.spin != null && sp.inside && (sp.s > 0) !== (b.side.spin > 0)) {
      SPIN.vel += Math.min(0.9, Math.abs(b.vy) * 0.12) * (b.vy < 0 ? 1 : -1);
    }
    b.side.spin = sp.s;

    // rails
    for (var rn in rails) {
      var R = rails[rn], inward = b.vx * R.dir[0] + b.vy * R.dir[1], go = false, s0 = 0;
      if (R.zone) {
        go = b.x > R.zone[0] && b.x < R.zone[2] && b.y > R.zone[1] && b.y < R.zone[3] && inward >= T.SHOT_MIN;
        s0 = R.zone[3] - b.y;
      } else {
        var c = crossed(b, R.mouth), key = 'r_' + rn;
        go = b.side[key] != null && c.inside && (c.s > 0) !== (b.side[key] > 0) && inward >= T.SHOT_MIN;
        b.side[key] = c.s;
      }
      if (go) {
        b.mode = 'rail'; b.rail = R; b.s = s0; b.railT = 0; b.sp = Math.min(T.MAX_SPEED, Math.sqrt(b.vx * b.vx + b.vy * b.vy));
        sfx('rail');
        return;
      }
    }

    // top lanes
    if (b.y > 22 && b.y < 32) {
      for (var l = 0; l < 3; l++) {
        if (Math.abs(b.x - TOPLANE_X[l]) < 5 && !b['tl' + l]) {
          b['tl' + l] = true;
          rollTopLane(l, b);
        }
      }
    } else { b.tl0 = b.tl1 = b.tl2 = false; }

    // 404 hole
    var hx = b.x - HOLE.x, hy = b.y - HOLE.y;
    if (HOLE.cool <= 0 && !HOLE.held && hx * hx + hy * hy < HOLE.r * HOLE.r) {
      var spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (spd < 6) {
        b.mode = 'held'; b.x = HOLE.x; b.y = HOLE.y; b.vx = b.vy = 0;
        HOLE.held = b; HOLE.timer = 60;
        sfx('hole');
        if (!lit.hole || b.free) say('404 PAGE FOUND', '(IT WAS RIGHT THERE)', 90);
        shotMade('hole', HOLE.x, HOLE.y - 8, b);
      }
    }

    // kickback at the bottom of the left outlane
    if (kickback && !tilted && b.x < 14 && b.y > 232 && b.vy > 0) {
      b.vy = -T.KICKBACK; b.vx = 0.25; b.free = true;
      kickback = false; kickFlash = 30; shake = 4;
      say('KICKBACK', 'NOT TODAY', 80, '#7dff8a');
      sfx('save');
    }

    clampSpeed(b);
    if (b.lastHit > 0) b.lastHit -= DT;
    if (b.y > 276 || b.x < -10 || b.x > 170) b.mode = 'out';
  }

  function railPos(R, s) {
    var L = R.path.len, P = R.path.pts, i = 1;
    while (i < L.length - 1 && L[i] < s) i++;
    var seg = L[i] - L[i - 1] || 1, u = Math.max(0, Math.min(1, (s - L[i - 1]) / seg));
    var dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: P[i - 1][0] + dx * u, y: P[i - 1][1] + dy * u, tx: dx / dl, ty: dy / dl };
  }
  function stepRail(b) {
    var R = b.rail;
    var p = railPos(R, b.s);
    b.sp += T.GRAVITY * DT * p.ty;          // up the table is uphill
    b.sp *= 1 - 0.0015 * DT;
    // a ball that barely makes the flat top would stop there: keep it rolling the way it was going
    if (Math.abs(b.sp) < 0.3 && Math.abs(p.ty) < 0.3) b.sp = b.sp < 0 ? -0.3 : 0.3;
    if (++b.railT > 600 * SUB) b.s = R.path.total;
    if (b.sp > T.MAX_SPEED) b.sp = T.MAX_SPEED;
    b.s += b.sp * DT;
    if (b.s <= 0) {                           // rolled back out of the mouth
      p = railPos(R, 0);
      b.mode = 'play'; b.x = p.x; b.y = p.y + 2; b.vx = -p.tx * Math.abs(b.sp); b.vy = Math.abs(b.sp) * 0.5 + 0.3;
      b.side = {};
      return;
    }
    if (b.s >= R.path.total) {
      p = railPos(R, R.path.total);
      b.mode = 'play'; b.x = p.x; b.y = p.y; b.vx = p.tx * b.sp; b.vy = p.ty * b.sp;
      b.side = {};
      shotMade(R.name, p.x, p.y - 20, b);
      return;
    }
    p = railPos(R, b.s);
    b.x = p.x; b.y = p.y; b.vx = p.tx * b.sp; b.vy = p.ty * b.sp;
  }

  var lastLane = -1;
  function rollTopLane(l, b) {
    lastLane = l;
    if (tilted) return;
    sfx('lane');
    addScore(300, TOPLANE_X[l], 20);
    if (skillLane === l && b.fromPlunge && b.skillT > 0) {
      addScore(25000, TOPLANE_X[l], 14);
      say('SKILL SHOT', 'BOOKMARKED', 120, '#ffe066');
      if (!wizard && visited < SITES.length) visitSite(TOPLANE_X[l], 14, null);
    }
    skillLane = -1;
    b.fromPlunge = false;
    topLit[l] = true;
    if (topLit[0] && topLit[1] && topLit[2]) {
      mult = Math.min(5, mult + 1);
      topLit = [false, false, false];
      say('BONUS x' + mult, 'FAST CONNECTION', 90);
      lampFlash = 16;
    }
  }

  function laneChange(dir) {
    if (dir < 0) topLit = [topLit[1], topLit[2], topLit[0]];
    else topLit = [topLit[2], topLit[0], topLit[1]];
    if (skillLane >= 0) skillLane = (skillLane + (dir < 0 ? 2 : 1)) % 3;
  }

  function physicsFrame() {
    for (var s = 0; s < SUB; s++) {
      stepFlippers();
      for (var i = 0; i < balls.length; i++) stepBall(balls[i]);
      // ball-ball contacts (multiball)
      for (var a = 0; a < balls.length; a++) for (var c = a + 1; c < balls.length; c++) {
        var p = balls[a], q = balls[c];
        if (p.mode !== 'play' || q.mode !== 'play') continue;
        var dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy, m = p.r + q.r;
        if (d2 >= m * m || d2 < 1e-6) continue;
        var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = (m - d) / 2;
        p.x -= nx * over; p.y -= ny * over; q.x += nx * over; q.y += ny * over;
        var rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        if (rv < 0) { p.vx += rv * nx * 0.9; p.vy += rv * ny * 0.9; q.vx -= rv * nx * 0.9; q.vy -= rv * ny * 0.9; }
      }
    }
  }

  // ===== Update =====
  function update() {
    frame++;
    stateTimer++;
    if (lampFlash > 0) lampFlash--;
    if (kickFlash > 0) kickFlash--;
    for (var i = 0; i < bumpers.length; i++) if (bumpers[i].flash > 0) bumpers[i].flash--;
    slings.forEach(function (s) { if (s.flash > 0) s.flash--; });
    for (var m = msgs.length - 1; m >= 0; m--) if (--msgs[m].t <= 0) msgs.splice(m, 1);
    for (var p = pops.length - 1; p >= 0; p--) { pops[p].y -= 0.3; if (--pops[p].t <= 0) pops.splice(p, 1); }
    if (shake > 0) { shake--; shakeX = shake > 0 ? (frame % 2 ? 1 : -1) * Math.min(T.SHAKE_NUDGE, Math.ceil(shake / 3)) : 0; shakeY = 0; } else shakeX = shakeY = 0;
    SPIN.angle += SPIN.vel; SPIN.vel *= 0.95;
    var spun = Math.floor(Math.abs(SPIN.angle) / Math.PI);
    if (spun !== spinCount) { spinCount = spun; addScore(25); sfx('spin'); }

    if (state === 'title' || state === 'gameover') { if (aiMode && state === 'gameover' && stateTimer > 60) startGame(); return; }
    if (state === 'win') {
      if (stateTimer > 240) { state = 'playing'; stateTimer = 0; }
    }
    if (aiMode) botThink();

    if (hitstop > 0) { hitstop--; return; }

    // plunger
    if (charging) {
      plunger = Math.min(1, plunger + 1 / 50);
      if (frame % 6 === 0) sfx('charge', plunger);
    }

    physicsFrame();

    if (nudgeCool > 0) nudgeCool--;
    if (nudgeT > 0) nudgeT--; else if (tiltWarn > 0 && frame % 240 === 0) tiltWarn--;
    if (ballSave > 0) ballSave--;
    if (dropReset > 0 && --dropReset === 0) {
      drops.forEach(function (d) { d.on = true; });
      dropsDown = [false, false, false];
    }

    // 404 hole kicks the ball back out
    if (HOLE.held) {
      if (--HOLE.timer <= 0) {
        var b = HOLE.held;
        b.mode = 'play';
        var dir = (frame % 2) ? -1 : 1;
        b.x = HOLE.x; b.y = HOLE.y + 3;
        b.vx = dir * 1.6; b.vy = 2.4;
        b.side = {};
        HOLE.held = null; HOLE.cool = 40;
        sfx('eject');
      }
    } else if (HOLE.cool > 0) HOLE.cool--;

    // drains
    for (var k = balls.length - 1; k >= 0; k--) {
      var bl = balls[k];
      if (bl.mode !== 'out') continue;
      balls.splice(k, 1);
      if (aiMode) stats.drains.push(bl.x < 15 ? 'outL' : bl.x > 133 ? 'outR' : 'mid');
      if (ballSave > 0 && !tilted) {
        say('BALL SAVED', 'CAT KICKED IT BACK', 100, '#7dff8a');
        sfx('save');
        var nb = newBall(PF_C, 254, (Math.random() - 0.5) * 0.6, -6.4);
        nb.saved = 20; nb.free = true;
        continue;
      }
      if (activeBalls() > 0) {
        if (wizard && activeBalls() <= 1) endWizard();
        continue;
      }
      // the last ball is gone
      drains++;
      sfx('drain');
      var bonus = (visited * 1000 + 500) * mult;
      addScore(bonus);
      say('BONUS ' + bonus, mult > 1 ? 'x' + mult : '', 120);
      wizard = false;
      if (!aiMode) ballsLeft--;
      if (tilted) msgs = msgs.filter(function (M) { return M.a !== 'TILT'; });
      tilted = false; tiltWarn = 0;
      mult = 1;
      if (ballsLeft <= 0) {
        state = 'gameover'; stateTimer = 0;
        if (score > hiScore) hiScore = score;
        say('GAME OVER', 'SCORE ' + score, 9999);
        return;
      }
      state = 'drain'; stateTimer = 0;
    }
    if (state === 'drain' && stateTimer > 70) {
      state = 'playing'; stateTimer = 0;
      ballNum++;
      if (visited >= SITES.length) { visited = SITES.length - 1; }
      lightNext();
      serveBall();
      ballSave = 0;
      kickback = true;
    }
    // a fresh ball in the lane gets its ball save when it leaves
    for (var n = 0; n < balls.length; n++) {
      var bb = balls[n];
      if (bb.lane && bb.mode === 'play') {
        bb.lane = false; bb.fromPlunge = true; bb.skillT = 300;
        if (ballSave <= 0 && T.BALL_SAVE > 0) ballSave = T.BALL_SAVE * 60;
      }
      if (T.TRAIL > 0) { bb.trail.unshift([bb.x, bb.y]); if (bb.trail.length > T.TRAIL) bb.trail.length = T.TRAIL; }
      if (bb.saved > 0) bb.saved--;
      if (bb.skillT > 0 && --bb.skillT === 0) skillLane = -1;
      // ball search: a ball that has stopped away from the flippers gets a small kick
      var cradled = bb.y > 215 && (flippers[0].on || flippers[1].on);
      if (bb.mode === 'play' && !cradled && bb.vx * bb.vx + bb.vy * bb.vy < 0.01) bb.still = (bb.still || 0) + 1;
      else bb.still = 0;
      if (bb.still > 150) { bb.vy = -2.5; bb.vx = (bb.x < PF_C ? 1 : -1) * 1.2; bb.still = 0; sfx('nudge'); }
    }
  }

  // ===== Input =====
  function flip(i, on) {
    var f = flippers[i];
    if (f.on === on) return;
    f.on = on;
    if (state !== 'playing' && state !== 'win' && state !== 'drain') return;
    if (tilted) return;
    sfx(on ? 'flipUp' : 'flipDown', f.side);
    if (on && !balls.some(function (b) { return b.mode === 'play' && b.y < 200; })) laneChange(f.side);
  }
  function plunge(on) {
    var b = laneBall();
    if (on) {
      if (b && b.y >= 249 && !charging) { charging = true; plunger = 0; }
      return;
    }
    if (!charging) return;
    charging = false;
    if (b && b.y >= 249) {
      b.vy = -(2 + plunger * (T.PLUNGE_MAX - 2));
      sfx('launch');
    }
    plunger = 0;
  }
  function laneBall() {
    for (var i = 0; i < balls.length; i++) if (balls[i].mode === 'lane') return balls[i];
    return null;
  }
  function nudge() {
    if (state !== 'playing' || tilted || nudgeCool > 0) return;
    nudgeCool = 20;
    shake = 8;
    sfx('nudge');
    balls.forEach(function (b) { if (b.mode === 'play') { b.vy -= T.NUDGE; b.vx += (Math.random() - 0.5) * T.NUDGE * 0.6; } });
    if (nudgeT > 0) {
      tiltWarn++;
      if (tiltWarn >= T.TILT_LIMIT) {
        tilted = true;
        shake = 14;
        flippers.forEach(function (f) { f.on = false; });
        say('TILT', 'PAGE NOT RESPONDING', 9999, '#ff7a7a');
        sfx('tilt');
      } else say('WARNING', '', 50, '#ff7a7a');
    }
    nudgeT = 90;
  }
  var CODES = {
    ArrowLeft: 'L', KeyA: 'L', KeyZ: 'L', ShiftLeft: 'L',
    ArrowRight: 'R', KeyD: 'R', Slash: 'R', ShiftRight: 'R',
    Space: 'P', ArrowDown: 'P', KeyS: 'P', Enter: 'P',
    ArrowUp: 'N', KeyW: 'N'
  };
  function key(code, down) {
    var k = CODES[code];
    if (!k) return false;
    if (!down) {
      keys[code] = false;
      if (k === 'L') flip(0, false);
      else if (k === 'R') flip(1, false);
      else if (k === 'P') plunge(false);
      return true;
    }
    if (keys[code]) return true;
    keys[code] = true;
    ensureAudio();
    if (state === 'title' || (state === 'gameover' && stateTimer > 60)) {
      if (k !== 'N') {
        if (state === 'gameover') { state = 'title'; stateTimer = 0; return true; }
        startGame();
      }
      return true;
    }
    if (k === 'L') flip(0, true);
    else if (k === 'R') flip(1, true);
    else if (k === 'P') plunge(true);
    else if (k === 'N') nudge();
    return true;
  }
  // let go of everything held: a lost keyup (another window, the tuning panel) must not leave a flipper up
  function releaseAll() {
    keys = {}; touches = {}; held = [0, 0, 0];
    flippers.forEach(function (f) { f.on = false; });
    charging = false; plunger = 0;
  }
  function visible() { return winEl && !winEl.classList.contains('closed') && !winEl.classList.contains('minimized'); }
  function isTop() {
    if (!winEl) return false;
    var all = document.querySelectorAll('.window:not(.closed):not(.minimized)'), top = null, z = -1;
    all.forEach(function (w) { var v = parseInt(w.style.zIndex) || 0; if (v >= z) { z = v; top = w; } });
    return top === winEl;
  }
  document.addEventListener('keydown', function (e) {
    if (!visible() || !isTop() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.repeat) { if (CODES[e.code]) e.preventDefault(); return; }
    if (key(e.code, true)) e.preventDefault();
  });
  document.addEventListener('keyup', function (e) {
    if (CODES[e.code]) key(e.code, false);
  }, true);
  window.addEventListener('blur', releaseAll);

  // mouse and touch: left half / right half of the table; hold on the right to pull the plunger
  function sideOf(clientX) {
    var r = canvas.getBoundingClientRect();
    var x = (clientX - r.left) / r.width * W;
    return x < TW / 2 ? 0 : 1;
  }
  // held[0], held[1]: fingers (or the mouse) on each flipper; held[2]: on the plunger
  var touches = {}, swipe = {}, held = [0, 0, 0];
  function press(id, side) {
    ensureAudio();
    if (state === 'title' || state === 'gameover') {
      if (state === 'gameover') { if (stateTimer > 60) { state = 'title'; stateTimer = 0; } } else startGame();
      return;
    }
    var what = side === 1 && laneBall() ? 2 : side;
    touches[id] = what;
    if (held[what]++ === 0) { if (what === 2) plunge(true); else flip(what, true); }
  }
  function release(id) {
    var what = touches[id];
    if (what == null) return;
    delete touches[id];
    if (--held[what] > 0) return;
    held[what] = 0;
    if (what === 2) plunge(false); else flip(what, false);
  }
  canvas.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    press('mouse', sideOf(e.clientX));
  });
  document.addEventListener('mouseup', function () { release('mouse'); });
  canvas.style.touchAction = 'none';
  canvas.addEventListener('touchstart', function (e) {
    e.preventDefault(); e.stopPropagation();
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      swipe[t.identifier] = t.clientY;
      press(t.identifier, sideOf(t.clientX));
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', function (e) {
    e.preventDefault(); e.stopPropagation();
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (swipe[t.identifier] != null && swipe[t.identifier] - t.clientY > 24) { nudge(); swipe[t.identifier] = null; }
    }
  }, { passive: false });
  function touchEnd(e) {
    e.preventDefault(); e.stopPropagation();
    for (var i = 0; i < e.changedTouches.length; i++) {
      delete swipe[e.changedTouches[i].identifier];
      release(e.changedTouches[i].identifier);
    }
  }
  canvas.addEventListener('touchend', touchEnd, { passive: false });
  canvas.addEventListener('touchcancel', touchEnd, { passive: false });

  // ===== Auto-play (AI TEST) =====
  // Hits a falling ball, and catches a slow one on a raised flipper (a cradle). From the cradle it drops
  // the flipper and flips again when the ball has rolled to the spot that aims at a lit shot.
  // AIM: where along the flipper (0 pivot .. 1 tip) to hit for each shot; a flipper only reaches the
  // shots across the table and the hole.
  var AIM = [{ hole: 0.32, ramp: 0.53 }, { hole: 0.32, loop: 0.8 }];
  function alongOf(f, b) {
    var dx = b.x - f.x, dy = b.y - f.y, ux = Math.cos(f.rest), uy = Math.sin(f.rest);
    var along = (dx * ux + dy * uy) / FL_LEN, off = -dx * uy + dy * ux;
    return { along: along, off: f.side > 0 ? -off : off };   // off < 0 is above the flipper
  }
  function aimFor(i) {
    var A = AIM[i], want = SHOTS.filter(function (s) { return lit[s] && A[s] != null; });
    if (!want.length) want = Object.keys(A);
    return A[want[(frame >> 4) % want.length]];
  }
  function botThink() {
    var lb = laneBall();
    if (lb && state === 'playing') {
      if (!charging && lb.y >= 249 && lb.mode === 'lane') { plunge(true); ai.pull = 0.6 + Math.random() * 0.35; }
      else if (charging && plunger >= ai.pull) plunge(false);
    }
    if (ai.plan && (balls.indexOf(ai.plan.b) < 0 || ai.plan.b.mode !== 'play')) ai.plan = null;
    for (var i = 0; i < 2; i++) {
      var f = flippers[i], want = false, P = ai.plan && ai.plan.f === i ? ai.plan : null;
      if (P) {
        var q = alongOf(f, P.b), spd = Math.sqrt(P.b.vx * P.b.vx + P.b.vy * P.b.vy);
        P.t++;
        if (P.stage === 'hold') {
          want = true;
          if (spd < 0.15) P.still++;
          if (P.still > 12) { P.stage = 'drop'; P.t = 0; P.at = aimFor(i); }
          if (q.off < -16 || P.t > 240) ai.plan = null;
        } else if (P.stage === 'drop') {
          if (q.along >= P.at || P.t > 40) { P.stage = 'fire'; P.t = 0; want = true; if (aiMode) stats.fired.push(i + ':' + P.at); }
        } else {
          want = P.t < 12;
          if (P.t > 16) ai.plan = null;
        }
        if (want !== f.on) flip(i, want);
        continue;
      }
      for (var j = 0; j < balls.length; j++) {
        var b = balls[j];
        if (b.mode !== 'play') continue;
        var a = alongOf(f, b);
        if (a.along < -1.6 || a.along > 1.15 || a.off < -16 || a.off > 5) continue;
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        // a ball coming down the inlane: raise the flipper so it stops at the pivot
        if (!ai.plan && a.along < 0.12 && b.y > 196 && (f.side < 0 ? b.x > 15 && b.x < f.x : b.x < 133 && b.x > f.x)) {
          want = true;
          continue;
        }
        // a slow ball rolling down the inlane or onto a raised flipper: catch it
        if (sp < 2.2 && a.along < 0.6 && !ai.plan && (f.on || a.along < 0.15)) {
          want = true;
          if (f.on && sp < 0.6 && a.off > -9) ai.plan = { f: i, b: b, stage: 'hold', t: 0, still: 0, at: 0.5 };
          continue;
        }
        // a ball coming down at the flipper: hit it when it is close
        if (b.vy > 0.3 && a.off > -7 - Math.min(5, b.vy * 1.2)) want = true;
        // keep a raised flipper up while a slow ball sits on it
        if (f.on && sp < 1.5 && a.off > -9) want = true;
      }
      if (want !== f.on) flip(i, want);
    }
  }

  // ===== Colors (from the desktop theme) =====
  var C = {};
  // The table stays a dark night table in every theme: light themes (Mac, OSX) get a floor from
  // their accent color, and accents too dark to read on it are lifted.
  function readTheme() {
    var scr = document.getElementById('screen');
    var cs = scr ? getComputedStyle(scr) : null;
    function v(name, d) { var x = cs && cs.getPropertyValue(name).trim(); return x || d; }
    var deep = v('--body-deep', '#0a0520');
    var light = lum(deep) > 0.5;
    C.a1 = v('--accent', '#b967ff');
    C.a2 = v('--accent2', '#ff71ce');
    C.a3 = v('--accent3', '#00fff0');
    C.deep = light ? mix(C.a1, '#000', 0.82) : deep;
    C.floor = mix(C.deep, '#000', light ? 0.3 : 0.5);
    C.rail = v('--item-border', '#4a3a6a');
    C.bright = v('--text-bright', '#ffffff');
    C.text = light ? '#d8dce4' : v('--text', '#c0c0e0');
    C.dim = light ? '#6a7080' : v('--text-dim', '#3a3a5a');
    C.surface = light ? mix(C.floor, '#fff', 0.07) : v('--surface2', '#1a1035');
    ['a1', 'a2', 'a3', 'rail'].forEach(function (k) { if (lum(C[k]) < 0.22) C[k] = mix(C[k], '#fff', 0.55); });
    if (lum(C.dim) < 0.12) C.dim = mix(C.dim, '#fff', 0.2);
  }
  function lum(col) { var c = rgb(col); return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  var rgbCache = {}, mixCache = {}, rgbCtx = document.createElement('canvas').getContext('2d');
  function rgb(col) {
    if (rgbCache[col]) return rgbCache[col];
    rgbCtx.fillStyle = '#000';
    rgbCtx.fillStyle = col;
    var s = rgbCtx.fillStyle, out;
    if (s[0] === '#') out = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    else { var m = s.match(/\d+(\.\d+)?/g) || [0, 0, 0]; out = [+m[0], +m[1], +m[2]]; }
    return (rgbCache[col] = out);
  }
  function mix(a, b, t) {
    var k = a + '|' + b + '|' + t;
    if (mixCache[k]) return mixCache[k];
    var A = rgb(a), B = rgb(b);
    return (mixCache[k] = 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')');
  }

  // ===== Drawing =====
  var bg = document.createElement('canvas');
  bg.width = TW; bg.height = H;
  var g = bg.getContext('2d');

  function px(c, x, y, col) { c.fillStyle = col; c.fillRect(x | 0, y | 0, 1, 1); }
  function line(c, x0, y0, x1, y1, col, thick) {
    c.fillStyle = col;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    var t = thick || 1, o = Math.floor((t - 1) / 2);
    for (;;) {
      c.fillRect(x0 - o, y0 - o, t, t);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function disc(c, cx, cy, r, col) {
    c.fillStyle = col;
    for (var y = -Math.ceil(r); y <= Math.ceil(r); y++) {
      var w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)) + 0.5);
      if (w > 0 || Math.abs(y) < r) c.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1);
    }
  }
  function ring(c, cx, cy, r, col) {
    var n = Math.max(16, Math.round(r * 7));
    c.fillStyle = col;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2;
      c.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
    }
  }
  function capsule(c, ax, ay, bx, by, r0, r1, col) {
    var minx = Math.floor(Math.min(ax, bx) - Math.max(r0, r1) - 1), maxx = Math.ceil(Math.max(ax, bx) + Math.max(r0, r1) + 1);
    var miny = Math.floor(Math.min(ay, by) - Math.max(r0, r1) - 1), maxy = Math.ceil(Math.max(ay, by) + Math.max(r0, r1) + 1);
    var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    c.fillStyle = col;
    for (var y = miny; y <= maxy; y++) {
      var run = -1;
      for (var x = minx; x <= maxx + 1; x++) {
        var inside = false;
        if (x <= maxx) {
          var px0 = x + 0.5, py0 = y + 0.5;
          var t = ((px0 - ax) * dx + (py0 - ay) * dy) / L2;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          var qx = ax + dx * t - px0, qy = ay + dy * t - py0, rr = r0 + (r1 - r0) * t;
          inside = qx * qx + qy * qy <= rr * rr;
        }
        if (inside && run < 0) run = x;
        if (!inside && run >= 0) { c.fillRect(run, y, x - run, 1); run = -1; }
      }
    }
  }
  var sprCache = {};
  function sprite(c, art, pal, x, y, dim) {
    var k = art.join('') + (pal === FAVPAL ? 'F' : JSON.stringify(pal)) + (dim || 0), im = sprCache[k];
    if (!im) {
      im = sprCache[k] = document.createElement('canvas');
      im.width = art[0].length; im.height = art.length;
      var o = im.getContext('2d');
      for (var r = 0; r < art.length; r++) for (var q = 0; q < art[r].length; q++) {
        var ch = art[r][q];
        if (ch === ' ' || ch === '.') continue;
        px(o, q, r, dim ? mix(pal[ch], '#000', dim) : pal[ch]);
      }
    }
    c.drawImage(im, x, y);
  }

  // the static table, baked once per theme
  function bakeTable() {
    readTheme();
    var floor = C.floor;
    g.fillStyle = floor;
    g.fillRect(0, 0, TW, H);
    // faint page grid, like an empty web page
    for (var y = 0; y < H; y += 8) for (var x = (y / 8) % 2 ? 4 : 0; x < TW; x += 8) px(g, x, y, mix(floor, C.rail, 0.25));
    // shooter lane floor
    g.fillStyle = mix(floor, '#000', 0.4);
    g.fillRect(147, 90, 9, 180);
    // apron
    g.fillStyle = mix(C.surface, '#000', 0.3);
    g.beginPath(); g.moveTo(15, 272); g.lineTo(15, 252); g.lineTo(51, 252); g.lineTo(62, 272); g.fill();
    g.beginPath(); g.moveTo(133, 272); g.lineTo(133, 252); g.lineTo(97, 252); g.lineTo(86, 272); g.fill();
    textC(g, 74, 262, 'TINYWEB', mix(C.a1, '#000', 0.4));
    // walls
    walls.forEach(function (w) {
      if (!w.draw || w.tag) return;
      var col = w.col === 'frame' ? C.rail : w.col === 'rubber' ? mix(C.a2, '#000', 0.55) : w.col === 'gate' ? mix(C.a3, '#000', 0.5) : mix(C.rail, C.bright, 0.25);
      capsule(g, w.ax, w.ay, w.bx, w.by, w.r, w.r, col);
    });
    // hole
    disc(g, HOLE.x, HOLE.y, HOLE.r + 1.5, mix(C.rail, '#000', 0.2));
    disc(g, HOLE.x, HOLE.y, HOLE.r, '#000');
    textC(g, HOLE.x, HOLE.y + 8, '404', mix(C.a2, '#000', 0.35));
    // rail mouths
    textC(g, 10, 136, 'RING', mix(C.a3, '#000', 0.45));
    textC(g, 113, 119, 'RAMP', mix(C.a1, '#000', 0.35));
    // inlane arrows
    text(g, 21, 200, 'V', mix(C.rail, '#000', 0.2));
    text(g, 124, 200, 'V', mix(C.rail, '#000', 0.2));
    bakeRamp();
  }

  // lamp positions on the table
  var LAMPS = {
    loop: { x: 10, y: 146 }, hole: { x: 74, y: 166 }, ramp: { x: 113, y: 128 },
    save: { x: 74, y: 236 }, kick: { x: 9, y: 226 }, top: [{ x: 58, y: 14 }, { x: 74, y: 14 }, { x: 90, y: 14 }],
    web: [], pixel: { x: 80, y: 135 }
  };
  for (var wi = 0; wi < 6; wi++) LAMPS.web.push({ x: 49 + wi * 9, y: 182 });

  function lamp(x, y, on, col, rr) {
    rr = rr || 2;
    if (on) {
      ctx.globalCompositeOperation = 'lighter';
      disc(ctx, x, y, rr + 2, mix(col, '#000', 0.85));
      ctx.globalCompositeOperation = 'source-over';
      disc(ctx, x, y, rr, col);
      px(ctx, x - 1, y - 1, '#fff');
    } else {
      disc(ctx, x, y, rr, mix(col, '#000', 0.8));
    }
  }
  function blink(n) { return (frame >> n) & 1; }

  function drawTable() {
    var flashAll = (lampFlash > 0 && blink(3)) || (state === 'title' && blink(5));
    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.drawImage(bg, 0, 0);

    // the white pixel in the middle (after a clear)
    if (cleared > 0) {
      ctx.globalCompositeOperation = 'lighter';
      disc(ctx, LAMPS.pixel.x, LAMPS.pixel.y, 2, 'rgba(255,255,255,0.12)');
      ctx.globalCompositeOperation = 'source-over';
      px(ctx, LAMPS.pixel.x, LAMPS.pixel.y, '#fff');
    }

    // shot lamps: the next webring site's favicon
    SHOTS.forEach(function (s) {
      var L = LAMPS[s], on = lit[s] && (blink(4) || flashAll);
      var name = wizard ? 'PRIZE' : SITES[Math.min(visited, SITES.length - 1)];
      if (lit[s]) {
        if (on) {
          ctx.globalCompositeOperation = 'lighter';
          disc(ctx, L.x, L.y, 6, 'rgba(255,240,160,0.10)');
          ctx.globalCompositeOperation = 'source-over';
        }
        sprite(ctx, FAV[name], FAVPAL, L.x - 2, L.y - 2, on ? 0 : 0.55);
      } else {
        sprite(ctx, FAV.PRIZE, { Y: '#222' }, L.x - 2, L.y - 2);
      }
    });
    // webring progress row
    for (var i = 0; i < 6; i++) {
      var L = LAMPS.web[i], done = i < visited || wizard;
      if (done || flashAll) sprite(ctx, FAV[SITES[i]], FAVPAL, L.x - 2, L.y - 2, done ? 0 : 0.3);
      else sprite(ctx, FAV[SITES[i]], FAVPAL, L.x - 2, L.y - 2, 0.82);
    }
    // top lanes
    for (var t = 0; t < 3; t++) {
      var TL = LAMPS.top[t];
      lamp(TL.x, TL.y, topLit[t] || flashAll || (skillLane === t && blink(3)), skillLane === t ? '#ffe066' : C.a3, 1.5);
    }
    lamp(LAMPS.kick.x, LAMPS.kick.y, (kickback && (blink(4) || kickFlash > 0)) || flashAll, '#7dff8a', 1.5);
    // ball save: the cat from the error page sits on the drain
    if (ballSave > 0 && (ballSave > 120 || blink(3))) drawCat(PF_C - 6, 252);
    else lamp(LAMPS.save.x, LAMPS.save.y, false, '#7dff8a', 1.5);

    // bumpers: spam ad windows
    bumpers.forEach(function (bp, j) {
      var f = bp.flash, col = [C.a1, C.a2, C.a3][j];
      var body = f > 10 ? '#fff' : f > 0 ? col : mix(col, '#000', 0.55);
      disc(ctx, bp.x, bp.y, bp.r, mix(col, '#000', 0.75));
      ring(ctx, bp.x, bp.y, bp.r - 0.5, body);
      // the little window
      ctx.fillStyle = f > 0 ? '#fff' : mix(C.bright, '#000', 0.25);
      ctx.fillRect(bp.x - 5, bp.y - 4, 11, 8);
      ctx.fillStyle = body;
      ctx.fillRect(bp.x - 5, bp.y - 4, 11, 2);
      px(ctx, bp.x + 4, bp.y - 4, '#ff5050');
      ctx.fillStyle = f > 0 ? col : mix(col, '#000', 0.35);
      ctx.fillRect(bp.x - 3, bp.y - 1, 7, 1);
      ctx.fillRect(bp.x - 3, bp.y + 1, 5, 1);
    });
    // slings flash
    slings.forEach(function (s) {
      capsule(ctx, s.ax, s.ay, s.bx, s.by, s.r, s.r, s.flash > 0 ? '#fff' : C.a2);
    });
    // drop targets: envelopes
    drops.forEach(function (d) {
      if (d.on) {
        ctx.fillStyle = '#e8e8f0';
        ctx.fillRect(d.ax - 2, d.ay, 4, 9);
        ctx.fillStyle = '#ff7a7a';
        ctx.fillRect(d.ax - 2, d.ay + 4, 4, 1);
      } else {
        ctx.fillStyle = mix(C.rail, '#000', 0.4);
        ctx.fillRect(d.ax - 1, d.ay + 1, 2, 7);
      }
    });
    // under construction sign
    if (sign.on) {
      capsule(ctx, sign.ax, sign.ay, sign.bx, sign.by, 2, 2, '#222');
      line(ctx, sign.ax, sign.ay, sign.bx, sign.by, '#e6c84a');
      for (var q = 0; q < 7; q++) if (q < signHits) px(ctx, 22 + q * 2, 49, '#e6c84a');
    }
    // spinner: a loading bar
    var sw = Math.abs(Math.cos(SPIN.angle));
    ctx.fillStyle = mix(C.rail, '#000', 0.3);
    ctx.fillRect(SPIN.ax, SPIN.ay - 1, SPIN.bx - SPIN.ax, 3);
    ctx.fillStyle = C.a3;
    ctx.fillRect(SPIN.ax, SPIN.ay - (sw > 0.5 ? 1 : 0), Math.round((SPIN.bx - SPIN.ax) * (0.3 + 0.7 * sw)), sw > 0.5 ? 3 : 1);

    // flippers
    flippers.forEach(function (f) {
      var tip = flipTip(f);
      capsule(ctx, f.x, f.y + 1, tip[0], tip[1] + 1, f.r0, f.r1, 'rgba(0,0,0,0.5)');
      capsule(ctx, f.x, f.y, tip[0], tip[1], f.r0, f.r1, tilted ? '#666' : C.bright);
      capsule(ctx, f.x, f.y, tip[0], tip[1], f.r0 - 1.2, f.r1 - 0.8, tilted ? '#444' : C.a1);
      px(ctx, f.x, f.y, '#000');
    });

    // plunger
    var py0 = 254 + plunger * 8;
    ctx.fillStyle = '#888';
    ctx.fillRect(149, py0, 5, 3);
    ctx.fillStyle = '#555';
    for (var sy = py0 + 3; sy < 270; sy += 2) ctx.fillRect(150, sy, 3, 1);

    // balls on the playfield
    balls.forEach(function (b) { if (b.mode !== 'rail') drawBall(b, 0); });
    // rails (wire ramps over the playfield)
    drawRails();
    balls.forEach(function (b) { if (b.mode === 'rail') drawBall(b, railHeight(b)); });

    // score pops
    pops.forEach(function (p) { if (p.t > 8 || blink(1)) textC(ctx, p.x, Math.round(p.y), p.s, '#fff'); });
    // the table lights dim for a moment when the last ball drains
    if (state === 'drain' && stateTimer < 40) { ctx.fillStyle = 'rgba(0,0,0,' + (0.45 * (1 - stateTimer / 40)).toFixed(3) + ')'; ctx.fillRect(0, 0, TW, H); }
    ctx.restore();
  }
  function railHeight(b) {
    var u = b.s / b.rail.path.total;
    return Math.sin(Math.min(1, u * 1.2) * Math.PI) * 2 + 1;
  }
  // the ramp is clear plastic over the playfield; the loop runs under the arch and needs no drawing
  var ov = document.createElement('canvas');
  ov.width = TW; ov.height = H;
  function bakeRamp() {
    var o = ov.getContext('2d'), P = rails.ramp.path.pts;
    o.clearRect(0, 0, TW, H);
    var edge = mix(C.a1, C.bright, 0.2), fill = rgb(C.a1);
    for (var y = 0; y < H; y++) for (var x = 0; x < TW; x++) {
      var best = 1e9;
      for (var i = 1; i < P.length; i++) {
        var ax = P[i - 1][0], ay = P[i - 1][1], dx = P[i][0] - ax, dy = P[i][1] - ay, L2 = dx * dx + dy * dy;
        var t = ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        var qx = ax + dx * t - x - 0.5, qy = ay + dy * t - y - 0.5, d = qx * qx + qy * qy;
        if (d < best) best = d;
      }
      best = Math.sqrt(best);
      if (best <= 3.6) { o.fillStyle = 'rgba(' + fill[0] + ',' + fill[1] + ',' + fill[2] + ',0.13)'; o.fillRect(x, y, 1, 1); }
      else if (best <= 4.6) { o.fillStyle = edge; o.globalAlpha = 0.75; o.fillRect(x, y, 1, 1); o.globalAlpha = 1; }
    }
  }
  function drawRails() { ctx.drawImage(ov, 0, 0); }
  var ballSpr = null;
  function makeBall(r) {
    var c = document.createElement('canvas'), n = Math.ceil(r) * 2 + 1;
    c.width = c.height = n;
    var x = c.getContext('2d'), m = (n - 1) / 2;
    disc(x, m, m, r, '#5a5e6a');
    disc(x, m - 0.6, m - 0.6, r - 1.1, '#aeb4c2');
    disc(x, m - 1.2, m - 1.2, r - 2.4, '#e4e8f0');
    px(x, m - 1, m - 2, '#fff');
    return c;
  }
  function drawBall(b, h) {
    if (!ballSpr) ballSpr = [makeBall(BALL_R), makeBall(BALL_R + 1)];
    var s = ballSpr[h > 0 ? 1 : 0], o = (s.width - 1) / 2;
    if (h > 0) disc(ctx, b.x + h, b.y + h, BALL_R, 'rgba(0,0,0,0.45)');
    if (T.TRAIL > 0 && b.trail.length) {
      ctx.globalAlpha = 0.25;
      for (var i = b.trail.length - 1; i >= 0; i--) ctx.drawImage(ballSpr[0], Math.round(b.trail[i][0] - BALL_R - 0.5), Math.round(b.trail[i][1] - BALL_R - 0.5));
      ctx.globalAlpha = 1;
    }
    if (b.mode === 'held') return;
    ctx.drawImage(s, Math.round(b.x - o), Math.round(b.y - o));
  }
  function drawCat(x, y) {
    ctx.fillStyle = '#e8e8f0';
    var j = blink(3) ? 1 : 0;
    ctx.fillRect(x, y - 6 - j, 9, 4);
    ctx.fillRect(x + 7, y - 9 - j, 5, 4);
    ctx.fillRect(x + 7, y - 11 - j, 1, 2);
    ctx.fillRect(x + 10, y - 11 - j, 1, 2);
    ctx.fillRect(x - 3, y - 8 - j, 3, 1);
    ctx.fillRect(x + 1, y - 2 - j, 1, 2);
    ctx.fillRect(x + 6, y - 2 - j, 1, 2);
    px(ctx, x + 10, y - 8 - j, '#10101c');
  }

  // the score panel on the right
  function drawPanel() {
    var x0 = TW;
    ctx.fillStyle = mix(C.deep, '#000', 0.6);
    ctx.fillRect(x0, 0, W - TW, H);
    ctx.fillStyle = C.rail;
    ctx.fillRect(x0, 0, 1, H);
    var cx = x0 + 40;
    textC(ctx, cx, 6, 'TINYWEB', C.a2);
    textC(ctx, cx, 13, 'PINBALL', C.a1);
    // visitor counter
    textC(ctx, cx, 28, 'YOU ARE VISITOR', mix(C.text, '#000', 0.3));
    var s = String(score);
    while (s.length < 7) s = '0' + s;
    if (s.length > 7) s = s.slice(-8);
    var cw = s.length * 9 + 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(Math.round(cx - cw / 2), 35, cw, 14);
    for (var i = 0; i < s.length; i++) {
      var dx = Math.round(cx - cw / 2) + 1 + i * 9;
      ctx.fillStyle = '#1c1c24';
      ctx.fillRect(dx, 36, 8, 12);
      text(ctx, dx + 1, 37, s[i], '#7dff8a', 2);
    }
    // balls and multiplier
    if (state !== 'title') {
      text(ctx, x0 + 6, 56, 'BALL', C.dim);
      text(ctx, x0 + 26, 56, aiMode ? '-' : String(Math.min(ballNum, 3 + 9)), C.text);
      for (var k = 0; k < ballsLeft - 1 && k < 6; k++) disc(ctx, x0 + 40 + k * 5, 58, 1.5, '#aeb4c2');
      text(ctx, x0 + 60, 56, 'x' + mult, mult > 1 ? '#ffe066' : C.dim);
    }
    // webring
    textC(ctx, cx, 68, '~ TINY WEBRING ~', mix(C.text, '#000', 0.4));
    for (var w = 0; w < 6; w++) {
      var done = w < visited || wizard, next = w === visited && !wizard;
      sprite(ctx, FAV[SITES[w]], FAVPAL, x0 + 10 + w * 11, 76, done ? 0 : next && blink(4) ? 0.25 : 0.8);
      if (next) { ctx.fillStyle = C.a3; ctx.fillRect(x0 + 9 + w * 11, 83, 7, 1); }
    }
    var label = wizard ? 'PRIZE ' + jackpots + '/' + T.JACKPOTS : visited < 6 ? 'NEXT: ' + SITES[visited] : '';
    textC(ctx, cx, 88, label, wizard ? '#ffe066' : C.text);
    // messages (newest on top)
    ctx.fillStyle = '#000';
    ctx.fillRect(x0 + 3, 100, 74, 72);
    ctx.fillStyle = mix(C.rail, '#000', 0.3);
    ctx.fillRect(x0 + 3, 100, 74, 1);
    if (state === 'title') {
      textC(ctx, cx, 108, 'SURF THE', C.text);
      textC(ctx, cx, 115, 'TINYWEB.', C.text);
      textC(ctx, cx, 128, 'VISIT 6 SITES', mix(C.text, '#000', 0.2));
      textC(ctx, cx, 135, 'TO WIN A PRIZE', mix(C.text, '#000', 0.2));
      if (blink(5)) textC(ctx, cx, 152, 'PRESS SPACE', '#ffe066');
      if (blink(5)) textC(ctx, cx, 159, 'OR TAP', '#ffe066');
    } else {
      if (!msgs.length) {
        var goal = wizard ? ['HIT A PRIZE ICON', 'JACKPOT ' + jackpots + '/' + T.JACKPOTS] :
          visited < SITES.length ? ['SHOOT A LIT ICON', 'TO VISIT', 'TINY://' + SITES[visited]] : [];
        if (laneBall()) goal = ['HOLD SPACE', 'AND LET GO', '', 'LIT LANE =', 'SKILL SHOT'];
        if (tilted) goal = ['TILT'];
        goal.forEach(function (g2, gi) { textC(ctx, cx, 106 + gi * 8, g2, gi === 2 && !laneBall() ? '#7affc8' : mix(C.text, '#000', 0.2)); });
      }
      for (var m = 0; m < msgs.length && m < 4; m++) {
        var M = msgs[m], y = 104 + m * 17, col = M.col || (m === 0 ? C.bright : mix(C.text, '#000', 0.45));
        if (m > 0) col = mix(col, '#000', 0.4);
        textC(ctx, cx, y, M.a, col);
        if (M.b) textC(ctx, cx, y + 7, M.b.length > 19 ? M.b.slice(0, 19) : M.b, col);
      }
    }
    // spam ad (changes with every bumper hit)
    ctx.fillStyle = '#2a0a3a';
    ctx.fillRect(x0 + 3, 178, 74, 14);
    var ad = ADS[adIdx];
    var scroll = Math.floor(frame / 3) % (textW(ad) + 74);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0 + 4, 178, 72, 14); ctx.clip();
    text(ctx, x0 + 76 - scroll, 183, ad, '#ffe066');
    ctx.restore();
    // controls
    var hy = 200, hc = mix(C.text, '#000', 0.45);
    text(ctx, x0 + 5, hy, '< >  FLIPPERS', hc);
    text(ctx, x0 + 5, hy + 8, 'SPACE LAUNCH', hc);
    text(ctx, x0 + 5, hy + 16, '^    NUDGE', hc);
    text(ctx, x0 + 5, hy + 28, 'TAP L/R HALF', hc);
    text(ctx, x0 + 5, hy + 36, 'HOLD R: LAUNCH', hc);
    if (hiScore > 0) textC(ctx, cx, 256, 'BEST ' + hiScore, C.dim);
    if (aiMode) textC(ctx, cx, 263, 'AI TEST', '#ff7a7a');
    if (state === 'gameover') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 110, TW, 40);
      textC(ctx, TW / 2, 118, 'GAME OVER', '#ff7a7a', 2);
      if (stateTimer > 60 && blink(5)) textC(ctx, TW / 2, 136, 'PRESS SPACE', C.text);
    }
  }

  var baked = false;
  function draw() {
    if (!baked) { bakeTable(); baked = true; }
    drawTable();
    drawPanel();
  }

  // ===== Loop =====
  var running = false, raf = 0, last = 0, acc = 0;
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (master) master.gain.value = window._tinyDesktopSound === false ? 0 : T.VOLUME;
    if (!visible() && !aiMode) { last = 0; return; }
    if (!last) { last = ts; draw(); return; }
    var dt = Math.min(0.1, (ts - last) / 1000);
    last = ts;
    acc += dt;
    var n = 0;
    while (acc >= 1 / 60 - 1e-6 && n < 6) { update(); acc -= 1 / 60; n++; }
    if (n === 6) acc = 0;
    draw();
  }
  function start() {
    if (running) return;
    running = true; last = 0; acc = 0;
    if (ac && ac.state === 'suspended') try { ac.resume(); } catch (e) {}
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (ac && ac.state === 'running') try { ac.suspend(); } catch (e) {}
  }

  if (winEl) {
    new MutationObserver(function () {
      if (winEl.classList.contains('closed')) {
        stop();
        if (score > hiScore) hiScore = score;
        state = 'title'; balls = []; msgs = []; aiMode = false; score = 0;
        ballSave = 0; tilted = false; HOLE.held = null; HOLE.cool = 0;
        releaseAll();
        resetTable();
      } else if (!winEl.classList.contains('minimized')) start();
      else stop();
    }).observe(winEl, { attributes: true, attributeFilter: ['class'] });
  }
  var scr = document.getElementById('screen');
  if (scr) new MutationObserver(function () { baked = false; }).observe(scr, { attributes: true, attributeFilter: ['class'] });

  if (visible()) { draw(); start(); }

  // ===== Test interface =====
  var td = window._td = window._td || {};
  td.games = td.games || {};
  function zoneName() {
    if (wizard) return 'prize';
    return 'site' + visited;
  }
  td.games.pinball = {
    meta: (td.defs && td.defs.pinball) || { title: 'Pinball', dead: 'drain', revives: true },
    ready: function () { return true; },
    start: function () { start(); startGame(); },
    state: function () {
      var b = balls[0] || { x: 0, y: 0 };
      return {
        gameState: state, x: b.x, y: b.y, z: 0, hp: ballsLeft, zone: cleared > 0 && state === 'win' ? 'clear' : zoneName(),
        score: score, balls: activeBalls(), visited: visited, wizard: wizard, jackpots: jackpots, cleared: cleared,
        kills: drains, alerts: 0, wave: visited, aiWp: ai.plan ? ai.plan.stage : ''
      };
    },
    bot: function (on) {
      aiMode = !!on;
      if (aiMode) { start(); if (state === 'title' || state === 'gameover') startGame(); }
      else flippers.forEach(function (f) { f.on = false; });
    },
    key: function (code, down) { key(code, down); },
    lock: function () {}, aim: function () {},
    warp: function (x, y) {
      var b = balls[0];
      if (!b) return;
      if (HOLE.held === b) HOLE.held = null;
      b.x = x; b.y = y; b.vx = b.vy = 0; b.mode = 'play'; b.lane = false;
    },
    tune: T,
    // internals for experiments (aiming tables, scenarios)
    dev: {
      balls: function () { return balls; }, flippers: flippers, rails: rails, newBall: newBall,
      clear: function () { balls = []; HOLE.held = null; HOLE.cool = 0; },
      update: update, flip: flip, sign: function () { return { hits: signHits, down: signDown }; }, cleared: function () { return cleared; }, plunger: function () { return plunger; }, lastShot: function () { return lastShot; }, lastLane: function () { return lastLane; }, stats: function () { return stats; },
      setState: function (s) { state = s; tilted = false; ballSave = 0; },
      cradle: function (i) {
        var f = flippers[i]; balls = []; f.a = f.up; f.on = true;
        var b = newBall(f.x + f.side * 10, f.y - 13, 0, 0);
        for (var k = 0; k < 90; k++) update();
        return b;
      }
    },
    // measured the same way every time (run.py feel)
    feel: function () {
      var out = {}, r3 = function (v) { return Math.round(v * 1000) / 1000; };
      var save = { state: state, balls: balls };
      function fresh() {
        balls = []; HOLE.held = null; HOLE.cool = 0; state = 'playing'; tilted = false; ballSave = 0; hitstop = 0;
        flippers.forEach(function (f) { f.on = false; f.a = f.rest; f.w = 0; });
      }
      fresh();
      // flipper swing time
      flip(0, true);
      var n = 0;
      while (flippers[0].a !== flippers[0].up && n < 60 * SUB) { stepFlippers(); n++; }
      out.flip_up_s = r3(n / SUB / 60);
      // a ball resting on the left flipper at three spots, then a full flip
      [0.3, 0.6, 0.85].forEach(function (at) {
        fresh();
        var f = flippers[0], ux = Math.cos(f.rest), uy = Math.sin(f.rest);
        var rad = f.r0 + (f.r1 - f.r0) * at + BALL_R + 0.2;
        var b = newBall(f.x + ux * FL_LEN * at + uy * rad, f.y + uy * FL_LEN * at - ux * rad, 0, 0);
        flip(0, true);
        var best = 0;
        for (var k = 0; k < 12; k++) { update(); best = Math.max(best, Math.sqrt(b.vx * b.vx + b.vy * b.vy)); }
        flip(0, false);
        out['flip_speed_' + Math.round(at * 100)] = r3(best);
      });
      // full plunge: speed at the top of the lane
      fresh(); var lb = serveBall(); charging = true; plunger = 1; plunge(false);
      var top = 0, f0 = 0;
      for (var p = 0; p < 120; p++) { update(); if (lb.y < 100 && !f0) { top = Math.sqrt(lb.vx * lb.vx + lb.vy * lb.vy); f0 = p + 1; } }
      out.plunge_top_speed = r3(top);
      out.plunge_to_top_s = r3(f0 / 60);
      // fall: from rest, down an open strip left of the hole
      fresh(); var fb = newBall(60, 100, 0, 0); var fn = 0;
      while (fb.y < 220 && fn < 600) { update(); fn++; }
      out.fall_s = r3(fn / 60);
      fresh(); balls = save.balls; state = save.state;
      return out;
    }
  };
})();

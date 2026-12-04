// ===== Tiny Desktop - Live Tuning Panel =====
// Open index.html?dev to tune numbers while playing. A game registers what it wants tuned:
//   if (window._td && _td.tune) _td.tune('kage2', {
//     JUMP_VEL: [JUMP_VEL, 3, 12],          // [current, min, max, step?]
//     HOOK: ['a', ['a', 'b']]               // [current, options] for a variant switch
//   }, function (t) { JUMP_VEL = t.JUMP_VEL; HOOK = t.HOOK; });
// The callback runs once with any saved values and again on every change.
// Without ?dev nothing is shown and games keep their own values.

(function () {
  var td = window._td = window._td || {};
  var DEV = /[?&]dev(=|&|$)/.test(location.search);
  td.dev = DEV;
  if (!DEV) {
    td.tune = function () { return null; };
    return;
  }

  var KEY = 'td-tune';
  var groups = {};          // group -> {spec, vals, apply, rows}
  var panel, body, out;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    var all = {};
    Object.keys(groups).forEach(function (g) {
      var ch = changed(g);
      if (Object.keys(ch).length) {
        all[g] = {};
        Object.keys(ch).forEach(function (k) { all[g][k] = ch[k].to; });
      }
    });
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
  }
  function changed(g) {
    var G = groups[g], res = {};
    Object.keys(G.spec).forEach(function (k) {
      if (G.vals[k] !== G.spec[k][0]) res[k] = { from: G.spec[k][0], to: G.vals[k] };
    });
    return res;
  }
  function niceStep(min, max) {
    var raw = (max - min) / 200, p = Math.pow(10, Math.floor(Math.log10(raw)));
    return raw / p < 2 ? p : raw / p < 5 ? 2 * p : 5 * p;
  }
  function fmt(v, step) {
    var d = Math.max(0, Math.min(4, -Math.floor(Math.log10(step))));
    return (+v).toFixed(d);
  }

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '#td-tune{position:fixed;top:8px;right:8px;width:270px;max-height:calc(100vh - 16px);overflow:auto;' +
      'z-index:2147483000;background:rgba(14,14,18,.93);color:#ddd;font:11px/1.45 ui-monospace,Menlo,monospace;' +
      'border:1px solid #444;border-radius:6px;padding:6px 8px;box-shadow:0 4px 20px rgba(0,0,0,.5)}' +
      '#td-tune header{display:flex;gap:6px;align-items:center;margin-bottom:4px}' +
      '#td-tune header b{flex:1;color:#fff}' +
      '#td-tune button{font:inherit;color:#ddd;background:#2a2a32;border:1px solid #555;border-radius:3px;padding:1px 6px;cursor:pointer}' +
      '#td-tune button.on{background:#c90;color:#000;border-color:#c90}' +
      '#td-tune summary{cursor:pointer;color:#9cf;margin-top:4px}' +
      '#td-tune .row{display:grid;grid-template-columns:1fr 46px;gap:0 4px;align-items:center;margin:2px 0}' +
      '#td-tune .row label{grid-column:1/3;color:#aaa}' +
      '#td-tune .row.ch label{color:#fc4}' +
      '#td-tune input[type=range]{width:100%;margin:0}' +
      '#td-tune input[type=number]{width:46px;font:inherit;color:#ddd;background:#222;border:1px solid #444;border-radius:2px}' +
      '#td-tune textarea{width:100%;height:90px;font:inherit;color:#cfc;background:#111;border:1px solid #444;margin-top:6px}' +
      '#td-tune.min .tb{display:none}';
    document.head.appendChild(s);
  }

  function ensurePanel() {
    if (panel) return;
    css();
    panel = document.createElement('div');
    panel.id = 'td-tune';
    panel.innerHTML = '<header><b>調整パネル</b><button data-a="export">書き出し</button>' +
      '<button data-a="reset">元に戻す</button><button data-a="min">_</button></header>' +
      '<div class="tb"></div><textarea class="tb" readonly placeholder="書き出しを押すと、変えた値がここに出る"></textarea>';
    body = panel.querySelector('div.tb');
    out = panel.querySelector('textarea');
    // keep the desktop, the 3D room and the games from reacting to the panel
    ['mousedown', 'mouseup', 'click', 'dblclick', 'wheel', 'keydown', 'keyup', 'pointerdown', 'touchstart'].forEach(function (t) {
      panel.addEventListener(t, function (e) { e.stopPropagation(); });
    });
    panel.querySelector('header').addEventListener('click', function (e) {
      var a = e.target.getAttribute('data-a');
      if (a === 'min') panel.classList.toggle('min');
      if (a === 'export') exportValues();
      if (a === 'reset') {
        Object.keys(groups).forEach(function (g) {
          var G = groups[g];
          Object.keys(G.spec).forEach(function (k) { set(g, k, G.spec[k][0]); });
        });
        out.value = '';
      }
    });
    document.body.appendChild(panel);
  }

  function exportValues() {
    var all = {};
    Object.keys(groups).forEach(function (g) {
      var ch = changed(g);
      if (Object.keys(ch).length) all[g] = ch;
    });
    out.value = JSON.stringify(all, null, 1);
    out.select();
    try { navigator.clipboard.writeText(out.value); } catch (e) {}
  }

  function set(g, k, v) {
    var G = groups[g];
    G.vals[k] = v;
    var r = G.rows[k];
    if (r.range) { r.range.value = v; r.num.value = fmt(v, r.step); }
    if (r.btns) r.btns.forEach(function (b) { b.classList.toggle('on', b.textContent === String(v)); });
    r.el.classList.toggle('ch', v !== G.spec[k][0]);
    try { G.apply && G.apply(G.vals); } catch (e) { console.error(e); }
    save();
  }

  function row(g, k) {
    var G = groups[g], sp = G.spec[k];
    var el = document.createElement('div');
    el.className = 'row';
    el.innerHTML = '<label>' + k + '</label>';
    var r = { el: el };
    if (Array.isArray(sp[1])) {
      var box = document.createElement('div');
      r.btns = sp[1].map(function (o) {
        var b = document.createElement('button');
        b.textContent = String(o);
        b.addEventListener('click', function () { set(g, k, o); });
        box.appendChild(b);
        return b;
      });
      el.appendChild(box);
    } else {
      r.step = sp[3] || niceStep(sp[1], sp[2]);
      r.range = document.createElement('input');
      r.range.type = 'range';
      r.range.min = sp[1]; r.range.max = sp[2]; r.range.step = r.step;
      r.num = document.createElement('input');
      r.num.type = 'number';
      r.num.step = r.step;
      r.range.addEventListener('input', function () { set(g, k, +r.range.value); });
      r.num.addEventListener('change', function () { set(g, k, +r.num.value); });
      el.appendChild(r.range);
      el.appendChild(r.num);
    }
    G.rows[k] = r;
    return el;
  }

  td.tune = function (group, spec, apply) {
    ensurePanel();
    var saved = load()[group] || {};
    var G = groups[group] = { spec: spec, vals: {}, apply: apply, rows: {} };
    var sec = document.createElement('details');
    sec.open = true;
    sec.innerHTML = '<summary>' + group + '</summary>';
    Object.keys(spec).forEach(function (k) {
      G.vals[k] = spec[k][0];
      sec.appendChild(row(group, k));
    });
    body.appendChild(sec);
    Object.keys(spec).forEach(function (k) {
      set(group, k, saved.hasOwnProperty(k) ? saved[k] : spec[k][0]);
    });
    return G.vals;
  };
  td.tuneChanges = function () {
    var all = {};
    Object.keys(groups).forEach(function (g) { all[g] = changed(g); });
    return all;
  };
})();

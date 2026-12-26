#!/usr/bin/env python3
"""Automated playtest for tinydesktop.

usage: python3 tools/playtest/run.py [boot] [mobile] [fullrun] [feel] [perf]
                                     [--games kage3,kage2] [--seeds 1,2,3] [--update-baseline]

With no suite named, all of them run. Results go to .hl/playtest/<time>/ (report.json + index.html).
Exit code: 0 all PASS, 1 something FAILED or CHANGED, 2 Chrome could not start.
"""
import argparse, base64, datetime, html, json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from cdp import Browser  # noqa: E402

BASELINE = os.path.join(HERE, 'baseline.json')
GAMES = ['skyholm', 'kage', 'kage2', 'kage3', 'pinball']
PERF_GAMES = ['kage2', 'kage3']  # measured while their AI plays
HARNESS = open(os.path.join(HERE, 'harness.js')).read()


def url(path, **q):
    s = 'file://' + os.path.join(ROOT, path)
    if q:
        s += '?' + '&'.join('%s=%s' % kv for kv in q.items())
    return s


def save_png(out, name, data_url):
    if not data_url:
        return None
    with open(os.path.join(out, name), 'wb') as f:
        f.write(base64.b64decode(data_url.split(',', 1)[1]))
    return name


def known(err, base):
    for k in base.get('known_errors', []):
        if k['match'] in err['text'] or k['match'] in (err.get('url') or ''):
            return True
    return False


# ---------------------------------------------------------------- suites

def suite_boot(base, out, args):
    return boot_and_open(base, out, 'boot', Browser(size=(1440, 900)))


def suite_mobile(base, out, args):
    return boot_and_open(base, out, 'mobile', Browser(size=(390, 844), dpr=3, mobile=True))


def boot_and_open(base, out, prefix, b):
    try:
        b.inject(HARNESS)
        t0 = time.time()
        b.open(url('index.html', pc3d='home', seed=1))
        ready = b.waitfor('window._td && _td.desktopReady()', 20000)
        boot_s = round(time.time() - t0, 1)
        b.wait(500)
        room3d = bool(b.eval("document.body.classList.contains('pc3d')"))
        b.shot(os.path.join(out, prefix + '-desktop.png'))
        env = b.eval("({innerWidth: innerWidth, touch: 'ontouchstart' in window, coarse: matchMedia('(pointer: coarse)').matches})")
        load_errors = list(b.errors)
        rect = b.eval('_td.screenRect()')
        clip = dict(rect, scale=2)
        apps = []
        for app in b.eval('_td.apps()'):
            n0 = len(b.errors)
            opened = b.eval('_td.openApp(%s)' % json.dumps(app['id']))
            b.wait(900)
            shot = '%s-%s.png' % (prefix, app['id'])
            # an app that lifts itself over the desktop (KAGE III's phone layer) is shot full-screen
            covered = b.eval("(function(r){var e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);"
                             "return !!e&&!document.getElementById('screen').contains(e);})(_td.screenRect())")
            b.shot(os.path.join(out, shot), None if covered else clip)
            b.eval('_td.closeApp(%s)' % json.dumps(app['id']))
            b.wait(150)
            errs = b.errors[n0:]
            apps.append({'id': app['id'], 'label': app['label'], 'opened': opened, 'shot': shot,
                         'errors': errs, 'new_errors': [e for e in errs if not known(e, base)]})
    finally:
        b.close()
    new_load = [e for e in load_errors if not known(e, base)]
    bad = [a for a in apps if a['new_errors'] or not a['opened']]
    status = 'PASS' if ready and not new_load and not bad else 'FAIL'
    notes = []
    if not ready:
        notes.append('デスクトップに着かない（20秒）')
    if not room3d:
        notes.append('3D の部屋が出ず平面モニターで起動した（three.js を読めない環境かもしれない）')
    for e in new_load:
        notes.append('読み込み時の例外: %s' % e['text'][:200])
    for a in bad:
        notes.append('%s: %s' % (a['id'], '開けない' if not a['opened'] else a['new_errors'][0]['text'][:200]))
    return {'status': status, 'boot_s': boot_s, 'room3d': room3d, 'env': env, 'load_errors': load_errors,
            'apps': apps, 'notes': notes, 'prefix': prefix}


def stage(b, game, seed):
    b.open(url('tools/playtest/stage.html', game=game, seed=seed, pump=1))
    if not b.waitfor('window._td && _td.stageReady && _td.games[%s].ready()' % json.dumps(game), 15000):
        raise RuntimeError('%s が読み込めない' % game)


def suite_fullrun(base, out, args):
    b = Browser(size=(800, 600))
    rows = []
    try:
        for game in args.games:
            for seed in args.seeds:
                n0 = len(b.errors)
                stage(b, game, seed)
                r = b.eval('_td.fullrun(%s, %d)' % (json.dumps(game), args.max_seconds))
                shots = []
                for i, s in enumerate(r.pop('shots')):
                    name = save_png(out, 'run-%s-s%d-%02d.png' % (game, seed, i), s['png'])
                    if name:
                        shots.append({'label': s['label'], 'file': name})
                r['shots'] = shots
                r['game'], r['seed'] = game, seed
                r['errors'] = [e for e in b.errors[n0:] if not known(e, base)]
                exp = base.get('fullrun', {}).get(game, {}).get(str(seed))
                if r['errors']:
                    r['status'], r['why'] = 'FAIL', '例外: ' + r['errors'][0]['text'][:200]
                elif not exp:
                    r['status'], r['why'] = 'NEW', '基準値なし'
                elif r['result'] != exp['result']:
                    r['status'], r['why'] = 'FAIL', '結果が %s から %s に変わった' % (exp['result'], r['result'])
                elif exp['result'] == 'win' and abs(r['seconds'] - exp['seconds']) > exp['seconds'] * 0.15:
                    r['status'], r['why'] = 'CHANGED', 'クリア時間が %.0f秒 から %.0f秒' % (exp['seconds'], r['seconds'])
                else:
                    r['status'], r['why'] = 'PASS', ''
                rows.append(r)
                print('  fullrun %-8s seed %d: %-7s %s %.0fs deaths=%d stall=%.0fs %s' % (
                    game, seed, r['status'], r['result'], r['seconds'], r['deaths'], r['longestStall'].get('secs', 0), r['why']))
    finally:
        b.close()
    return {'status': worst(r['status'] for r in rows), 'runs': rows}


def suite_feel(base, out, args):
    b = Browser(size=(800, 600))
    games = {}
    try:
        for game in args.games:
            n0 = len(b.errors)
            stage(b, game, 1)
            m = b.eval('_td.feel(%s)' % json.dumps(game))
            exp = base.get('feel', {}).get(game, {})
            rows = []
            for k, v in m.items():
                e = exp.get(k)
                if e is None:
                    st = 'NEW'
                elif abs(v - e) > max(0.01, abs(e) * 0.01):
                    st = 'CHANGED'
                else:
                    st = 'PASS'
                rows.append({'metric': k, 'value': v, 'baseline': e, 'status': st})
            errs = [e for e in b.errors[n0:] if not known(e, base)]
            games[game] = {'metrics': m, 'rows': rows, 'errors': errs,
                           'status': 'FAIL' if errs else worst(r['status'] for r in rows)}
            for r in rows:
                if r['status'] != 'PASS':
                    print('  feel %-8s %-20s %s → %s  %s' % (game, r['metric'], r['baseline'], r['value'], r['status']))
    finally:
        b.close()
    return {'status': worst(g['status'] for g in games.values()), 'games': games}


def suite_perf(base, out, args):
    lim = base.get('perf', {})
    b = Browser(size=(1440, 900), dpr=lim.get('dpr', 2))
    res = {}
    try:
        b.inject(HARNESS)
        b.open(url('index.html', pc3d='home', seed=1))
        b.waitfor('window._td && _td.desktopReady()', 20000)
        b.wait(1500)
        res['room3d'] = bool(b.eval("document.body.classList.contains('pc3d')"))
        res['idle'] = b.eval('_td.frameStats(5000)')
        for g in PERF_GAMES:
            b.eval("_td.openApp('window-%s')" % g)
            b.wait(500)
            b.eval("_td.games.%s.bot(true)" % g)
            b.wait(1500)
            res[g] = b.eval('_td.frameStats(8000)')
            b.shot(os.path.join(out, 'perf-%s.png' % g))
            b.eval("_td.games.%s.bot(false)" % g)
            b.eval("_td.closeApp('window-%s')" % g)
            b.wait(300)
    finally:
        b.close()
    rows, status = [], 'PASS'
    for k in ['idle'] + PERF_GAMES:
        s = res[k]
        ratio = s['over20'] / float(max(1, s['frames']))
        ok = s['p95_ms'] <= lim.get('p95_ms', 20) and ratio <= lim.get('over20_ratio', 0.05)
        rows.append(dict(s, scene=k, over20_ratio=round(ratio, 3), status='PASS' if ok else 'FAIL'))
        if not ok:
            status = 'FAIL'
        print('  perf %-6s p50=%.1fms p95=%.1fms max=%.1fms over20=%d/%d %s' % (
            k, s['p50_ms'], s['p95_ms'], s['max_ms'], s['over20'], s['frames'], 'PASS' if ok else 'FAIL'))
    return {'status': status, 'room3d': res['room3d'], 'rows': rows, 'shot': 'perf-%s.png' % PERF_GAMES[-1]}


# ---------------------------------------------------------------- report

ORDER = ['PASS', 'NEW', 'CHANGED', 'FAIL']


def worst(statuses):
    w = 'PASS'
    for s in statuses:
        if ORDER.index(s) > ORDER.index(w):
            w = s
    return w


def update_baseline(base, results):
    if 'feel' in results:
        base.setdefault('feel', {})
        for g, r in results['feel']['games'].items():
            base['feel'][g] = r['metrics']
    if 'fullrun' in results:
        base.setdefault('fullrun', {})
        for r in results['fullrun']['runs']:
            base['fullrun'].setdefault(r['game'], {})[str(r['seed'])] = {'result': r['result'], 'seconds': r['seconds']}
    with open(BASELINE, 'w') as f:
        json.dump(base, f, ensure_ascii=False, indent=2)
        f.write('\n')


def write_html(out, stamp, results):
    e = html.escape
    p = ['<!doctype html><meta charset="utf-8"><title>playtest %s</title>' % stamp,
         '<style>body{font:13px/1.5 system-ui,sans-serif;background:#111;color:#ddd;margin:16px}'
         'h2{margin:24px 0 8px}img{image-rendering:pixelated;border:1px solid #333;background:#000}'
         '.g{display:flex;flex-wrap:wrap;gap:8px}.g figure{margin:0}.g figcaption{font-size:11px;color:#999}'
         'table{border-collapse:collapse}td,th{border:1px solid #333;padding:2px 8px;text-align:left}'
         '.PASS{color:#6c6}.NEW{color:#6af}.CHANGED{color:#fc4}.FAIL{color:#f66}</style>',
         '<h1>自動テストプレイ %s</h1>' % e(stamp)]
    for key, title in (('boot', '起動'), ('mobile', 'スマホで起動')):
        if key not in results or 'apps' not in results[key]:
            continue
        r = results[key]
        p.append('<h2>%s <span class="%s">%s</span></h2><p>起動 %s秒 / 3D の部屋 %s / %s</p>' % (
            title, r['status'], r['status'], r['boot_s'], 'あり' if r['room3d'] else 'なし', e(json.dumps(r.get('env')))))
        p += ['<p class="FAIL">%s</p>' % e(n) for n in r['notes']]
        p.append('<img src="%s-desktop.png" width="%d"><div class="g">' % (r['prefix'], 720 if key == 'boot' else 260))
        for a in r['apps']:
            p.append('<figure><img src="%s" width="220"><figcaption class="%s">%s</figcaption></figure>' % (
                a['shot'], 'FAIL' if a['new_errors'] or not a['opened'] else 'PASS', e(a['label'] or a['id'])))
        p.append('</div>')
    if 'fullrun' in results:
        r = results['fullrun']
        p.append('<h2>通しプレイ <span class="%s">%s</span></h2>' % (r['status'], r['status']))
        for run in r.get('runs', []):  # a run that threw has no 'runs'; the error is in report.json
            st = run['longestStall']
            p.append('<h3>%s seed %d <span class="%s">%s</span> %s %.0f秒 死亡%d 最長停止%.0f秒（zone %s, %s,%s）%s</h3><div class="g">' % (
                run['game'], run['seed'], run['status'], run['status'], run['result'], run['seconds'], run['deaths'],
                st.get('secs', 0), st.get('zone'), st.get('x'), st.get('y'), e(run['why'])))
            for s in run['shots']:
                p.append('<figure><img src="%s" width="200"><figcaption>%s</figcaption></figure>' % (s['file'], e(s['label'])))
            p.append('</div>')
    if 'feel' in results:
        r = results['feel']
        p.append('<h2>手触り <span class="%s">%s</span></h2><table><tr><th>作品</th><th>項目</th><th>基準値</th><th>今回</th><th></th></tr>' % (r['status'], r['status']))
        for g, gr in r['games'].items():
            for row in gr['rows']:
                p.append('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td class="%s">%s</td></tr>' % (
                    g, row['metric'], row['baseline'], row['value'], row['status'], row['status']))
        p.append('</table>')
    if 'perf' in results:
        r = results['perf']
        p.append('<h2>処理落ち <span class="%s">%s</span></h2><table><tr><th>場面</th><th>p50</th><th>p95</th><th>最大</th><th>20ms超</th><th></th></tr>' % (r['status'], r['status']))
        for row in r['rows']:
            p.append('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%d/%d</td><td class="%s">%s</td></tr>' % (
                row['scene'], row['p50_ms'], row['p95_ms'], row['max_ms'], row['over20'], row['frames'], row['status'], row['status']))
        p.append('</table><img src="%s" width="720">' % r['shot'])
    with open(os.path.join(out, 'index.html'), 'w') as f:
        f.write('\n'.join(p))


def main():
    ap = argparse.ArgumentParser(description='tinydesktop automated playtest')
    ap.add_argument('suites', nargs='*', help='boot mobile fullrun feel perf (default: all)')
    ap.add_argument('--games', default=','.join(GAMES))
    ap.add_argument('--seeds', default='1,2,3')
    ap.add_argument('--max-seconds', type=int, default=660)
    ap.add_argument('--update-baseline', action='store_true')
    ap.add_argument('--out')
    args = ap.parse_args()
    args.games = [g for g in args.games.split(',') if g]
    args.seeds = [int(s) for s in args.seeds.split(',') if s]
    suites = args.suites or ['boot', 'mobile', 'fullrun', 'feel', 'perf']
    for s in suites:
        if s not in ('boot', 'mobile', 'fullrun', 'feel', 'perf'):
            ap.error('unknown suite: %s' % s)
    base = json.load(open(BASELINE))
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    out = args.out or os.path.join(ROOT, '.hl', 'playtest', stamp)
    os.makedirs(out, exist_ok=True)

    results = {}
    fns = {'boot': suite_boot, 'mobile': suite_mobile, 'fullrun': suite_fullrun, 'feel': suite_feel, 'perf': suite_perf}
    for name in suites:
        print('== %s' % name)
        try:
            results[name] = fns[name](base, out, args)
        except RuntimeError as ex:
            if 'Chrome' in str(ex):
                print('Chrome を起動できない: %s' % ex)
                print('サンドボックスの中では Chrome が動かない。tools/playtest/README.md の「動かす場所」を見る')
                sys.exit(2)
            results[name] = {'status': 'FAIL', 'notes': [str(ex)]}
        print('%s %s' % (results[name]['status'], name))
        for n in results[name].get('notes', []):
            print('  ' + n)

    with open(os.path.join(out, 'report.json'), 'w') as f:
        json.dump(results, f, ensure_ascii=False, indent=1)
    write_html(out, stamp, results)
    if args.update_baseline:
        update_baseline(base, results)
        print('基準値を更新した: %s' % os.path.relpath(BASELINE, ROOT))
    total = worst(r['status'] for r in results.values())
    print('== %s  %s' % (total, os.path.join(os.path.relpath(out, ROOT), 'index.html')))
    sys.exit(0 if total in ('PASS', 'NEW') else 1)


if __name__ == '__main__':
    main()

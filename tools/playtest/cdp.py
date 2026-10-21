# Chrome DevTools Protocol driver (Python standard library only).
#
# As a library:  b = Browser(); b.open(url); b.eval('1+1'); b.shot('a.png'); b.close()
# As a command:  python3 tools/playtest/cdp.py <url> <steps.json>
#   steps: [["wait", ms], ["waitfor", "js expr", timeout_ms], ["eval", "js expr"],
#           ["shot", "out.png"], ["key", "Tab", modifiers], ["trace", "js", ms, "categories", "out.json"],
#           ["viewport", w, h], ["touch", "start"|"move"|"end", [[x, y], ...]], ["tap", x, y],
#           ["touchjs", "start"|"move", "js expr giving [[x, y], ...] in clientX/Y px"]]
#   touch points are CSS px of the visual viewport (what clientX/Y report), not screen px:
#   with index.html's width=1024 viewport a 390 px phone is 1024 px wide here.
#   "end" lifts every finger; "move" with fewer points lifts the missing ones.
# Env: CDP_SIZE=1440,900  CDP_DPR=1  CDP_ARGS="--flag|--flag2"  CDP_MOBILE=1 (touch + phone UA)
import base64, json, os, shutil, socket, struct, subprocess, sys, tempfile, time, urllib.request

MOBILE_UA = ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 '
             '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')


class WS:
    def __init__(self, url):
        host, rest = url[len('ws://'):].split('/', 1)
        h, p = host.split(':')
        self.s = socket.create_connection((h, int(p)))
        key = base64.b64encode(os.urandom(16)).decode()
        req = ('GET /%s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
               'Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n') % (rest, host, key)
        self.s.sendall(req.encode())
        buf = b''
        while b'\r\n\r\n' not in buf:
            buf += self.s.recv(4096)
        self.buf = buf.split(b'\r\n\r\n', 1)[1]

    def _recv(self, n):
        while len(self.buf) < n:
            d = self.s.recv(1 << 20)
            if not d:
                raise EOFError
            self.buf += d
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def send(self, obj):
        data = json.dumps(obj).encode()
        hdr = bytearray([0x81])
        n = len(data)
        if n < 126:
            hdr.append(0x80 | n)
        elif n < 65536:
            hdr.append(0x80 | 126); hdr += struct.pack('>H', n)
        else:
            hdr.append(0x80 | 127); hdr += struct.pack('>Q', n)
        mask = os.urandom(4)
        hdr += mask
        self.s.sendall(bytes(hdr) + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def recv(self):
        msg = b''
        while True:
            b0, b1 = self._recv(2)
            n = b1 & 0x7f
            if n == 126:
                n = struct.unpack('>H', self._recv(2))[0]
            elif n == 127:
                n = struct.unpack('>Q', self._recv(8))[0]
            msg += self._recv(n)
            if b0 & 0x80:
                return json.loads(msg)


class Browser:
    """One headless Chrome with one page. Collects exceptions and console errors in self.errors."""

    def __init__(self, size=(1440, 900), dpr=1, args=(), verbose=False, mobile=False):
        self.size, self.dpr, self.verbose = size, dpr, verbose
        self.errors = []      # {'kind', 'text', 'url', 'line'}
        self.console = []     # every console message as text
        self.id = 0
        self.prof = tempfile.mkdtemp(prefix='td-chrome-')
        self.proc = subprocess.Popen(
            [CHROME, '--headless=new', '--no-first-run', '--no-default-browser-check',
             '--user-data-dir=' + self.prof, '--remote-debugging-port=0', '--hide-scrollbars',
             '--force-device-scale-factor=%s' % dpr, '--window-size=%d,%d' % size,
             '--autoplay-policy=no-user-gesture-required'] + list(args) + ['about:blank'],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        port = self._port()
        page = None
        for _ in range(100):
            try:
                tabs = json.load(urllib.request.urlopen('http://127.0.0.1:%d/json' % port))
                page = [t for t in tabs if t['type'] == 'page'][0]
                break
            except Exception:
                time.sleep(0.1)
        if page is None:
            self.close()
            raise RuntimeError('Chrome did not open a page')
        self.ws = WS(page['webSocketDebuggerUrl'])
        for m in ('Runtime.enable', 'Page.enable', 'Log.enable'):
            self.call(m)
        self.mobile = mobile
        self.viewport(size[0], size[1])
        if mobile:
            self.call('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5})
            self.call('Emulation.setUserAgentOverride', {'userAgent': MOBILE_UA})

    def viewport(self, w, h):
        """Resize the emulated screen (e.g. turn a phone sideways)."""
        self.call('Emulation.setDeviceMetricsOverride',
                  {'width': int(w), 'height': int(h), 'deviceScaleFactor': float(self.dpr), 'mobile': self.mobile})

    def _port(self):
        f = os.path.join(self.prof, 'DevToolsActivePort')
        for _ in range(150):
            if os.path.exists(f):
                lines = open(f).read().split('\n')
                if lines and lines[0].strip().isdigit():
                    return int(lines[0])
            time.sleep(0.1)
        self.close()
        raise RuntimeError('Chrome did not report a DevTools port (is it allowed to run here?)')

    def _event(self, m):
        meth = m.get('method')
        if meth == 'Runtime.exceptionThrown':
            ed = m['params']['exceptionDetails']
            text = (ed.get('exception', {}).get('description') or ed.get('text', ''))
            self.errors.append({'kind': 'exception', 'text': text[:800], 'url': ed.get('url', ''),
                                'line': ed.get('lineNumber')})
        elif meth == 'Runtime.consoleAPICalled':
            p = m['params']
            text = ' '.join(str(a.get('value', a.get('description', ''))) for a in p.get('args', []))
            self.console.append(text[:2000])
            if p.get('type') == 'error':
                self.errors.append({'kind': 'console', 'text': text[:800], 'url': '', 'line': None})
            if self.verbose:
                print('console:', text[:300])
        elif meth == 'Log.entryAdded':
            e = m['params']['entry']
            if e.get('level') == 'error':
                self.errors.append({'kind': 'log', 'text': e.get('text', '')[:800], 'url': e.get('url', ''),
                                    'line': e.get('lineNumber')})

    def call(self, method, params=None):
        self.id += 1
        mid = self.id
        self.ws.send({'id': mid, 'method': method, 'params': params or {}})
        while True:
            m = self.ws.recv()
            if m.get('id') == mid:
                if 'error' in m:
                    raise RuntimeError('%s: %s' % (method, m['error']))
                return m.get('result', {})
            self._event(m)

    def inject(self, source):
        """Run `source` in every new document before the page's own scripts."""
        self.call('Page.addScriptToEvaluateOnNewDocument', {'source': source})

    def open(self, url):
        self.call('Page.navigate', {'url': url})

    def eval(self, expr, await_promise=True):
        r = self.call('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': await_promise})
        if 'exceptionDetails' in r:
            ed = r['exceptionDetails']
            raise RuntimeError('eval failed: %s' % (ed.get('exception', {}).get('description') or ed.get('text')))
        return r.get('result', {}).get('value')

    def wait(self, ms):
        end = time.time() + ms / 1000.0
        while time.time() < end:
            self.call('Runtime.evaluate', {'expression': '0'})   # keeps draining events
            time.sleep(0.05)

    def waitfor(self, expr, timeout_ms=30000):
        end = time.time() + timeout_ms / 1000.0
        while time.time() < end:
            try:
                if self.eval(expr):
                    return True
            except RuntimeError:
                pass
            time.sleep(0.1)
        return False

    def shot(self, path, clip=None):
        params = {'format': 'png'}
        if clip:
            params['clip'] = dict(clip, scale=clip.get('scale', 1))
        r = self.call('Page.captureScreenshot', params)
        if os.path.dirname(path):
            os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as f:
            f.write(base64.b64decode(r['data']))
        return path

    def key(self, k, mods=0):
        code = {'Tab': 9, 'Enter': 13, 'Escape': 27, 'ArrowDown': 40, 'ArrowUp': 38, ' ': 32}.get(k, 0)
        for t in ('rawKeyDown', 'keyUp'):
            self.call('Input.dispatchKeyEvent',
                      {'type': t, 'key': k, 'code': k, 'windowsVirtualKeyCode': code, 'modifiers': mods})

    def touch(self, kind, points):
        """kind: start / move / end. points: [[x, y], ...] in clientX/Y px; the list index is the finger id."""
        tp = [{'x': float(p[0]), 'y': float(p[1]), 'id': i} for i, p in enumerate(points)]
        t = {'start': 'touchStart', 'move': 'touchMove', 'end': 'touchEnd'}[kind]
        self.call('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if kind == 'end' else tp})

    def page_points(self, expr):
        """Evaluate expr: [[x, y], ...] in clientX/Y px (getBoundingClientRect works)."""
        return self.eval('(%s)' % expr)

    def trace(self, start_js, ms, categories, out):
        self.call('Tracing.start', {'categories': categories, 'transferMode': 'ReturnAsStream'})
        self.eval(start_js, await_promise=False)
        self.wait(ms)
        self.id += 1
        self.ws.send({'id': self.id, 'method': 'Tracing.end', 'params': {}})
        handle = None
        while handle is None:
            m = self.ws.recv()
            if m.get('method') == 'Tracing.tracingComplete':
                handle = m['params']['stream']
            else:
                self._event(m)
        data = b''
        while True:
            r = self.call('IO.read', {'handle': handle, 'size': 1 << 20})
            chunk = r.get('data', '')
            data += base64.b64decode(chunk) if r.get('base64Encoded') else chunk.encode()
            if r.get('eof'):
                break
        with open(out, 'wb') as f:
            f.write(data)
        return out

    def close(self):
        try:
            self.proc.terminate()
            self.proc.wait(5)
        except Exception:
            self.proc.kill()
        shutil.rmtree(self.prof, ignore_errors=True)


def main():
    url, steps = sys.argv[1], json.load(open(sys.argv[2]))
    w, h = os.environ.get('CDP_SIZE', '1440,900').split(',')
    args = [x for x in os.environ.get('CDP_ARGS', '').split('|') if x]
    b = Browser(size=(int(w), int(h)), dpr=float(os.environ.get('CDP_DPR', '1')), args=args, verbose=True,
                mobile=os.environ.get('CDP_MOBILE') == '1')
    try:
        b.open(url)
        for step in steps:
            op = step[0]
            if op == 'wait':
                b.wait(step[1])
            elif op == 'waitfor':
                if not b.waitfor(step[1], step[2] if len(step) > 2 else 30000):
                    print('waitfor timed out:', step[1])
            elif op == 'eval':
                try:
                    print('eval:', json.dumps(b.eval(step[1]))[:3000])
                except RuntimeError as e:
                    print(str(e)[:600])
            elif op == 'shot':
                print('shot:', b.shot(step[1]))
            elif op == 'key':
                b.key(step[1], step[2] if len(step) > 2 else 0)
            elif op == 'trace':
                print('trace:', b.trace(step[1], step[2], step[3], step[4]))
            elif op == 'viewport':
                b.viewport(step[1], step[2])
            elif op == 'touch':
                b.touch(step[1], step[2] if len(step) > 2 else [])
            elif op == 'tap':
                b.touch('start', [[step[1], step[2]]])
                b.touch('end', [])
            elif op == 'touchjs':
                try:
                    b.touch(step[1], b.page_points(step[2]))
                except RuntimeError as e:
                    print(str(e)[:600])
        for e in b.errors:
            print('error:', e['kind'], e['text'][:300], e['url'], e['line'])
    finally:
        b.close()


if __name__ == '__main__':
    main()

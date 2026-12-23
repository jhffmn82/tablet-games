#!/usr/bin/env python3
"""Tests Updates.java, the part of the apps that keeps the games current, against a site that misbehaves."""
import hashlib, http.server, os, pathlib, shutil, subprocess, sys, tempfile, threading, time

HERE = pathlib.Path(__file__).resolve().parent
JDK = next((pathlib.Path.home() / 'android-build/jdk').glob('jdk-*')) / 'bin'
T = pathlib.Path(tempfile.mkdtemp())
site, mood = {}, {'now': ''}
sha = lambda s: hashlib.sha256(s.encode()).hexdigest()


def listing(build, files, app=1):
    return f'build {build}\napp {app}\n' + ''.join(f'{sha(v)} {len(v)} {k}\n' for k, v in files.items())


def put(build, files, app=1):
    site.clear()
    site['/g.txt'] = listing(build, files, app)
    site.update({'/files/' + sha(v): v for v in files.values()})


class Web(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        path = self.path.split('?')[0]
        asked.append(path)
        body, m = site.get(path), mood['now']
        if m == 'portal':
            body = '<html>Sign in to Hotel Wi-Fi</html>'
        if body is None:
            return self.send_error(404)
        blob = path.startswith('/files/')
        data = body.encode()
        self.send_response(200)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if m == 'cut' and blob: data = data[:len(data) // 2]
        if m == 'third' and blob and sum(a.startswith('/files/') for a in asked) > 2: data = b''
        if m == 'damaged' and blob: data = b'#' + data[1:]
        self.wfile.write(data)


asked = []
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Web)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/'
subprocess.run([JDK / 'javac', '-d', T / 'c', HERE / 'test/Try.java', HERE.parent / 'android/app/src/main/java/com/hoffman/arcade/Updates.java'], check=True)
java = subprocess.Popen([JDK / 'java', '-Xmx48m', '-XX:+UseSerialGC', '-XX:TieredStopAtLevel=1', '-cp', T / 'c', 'com.hoffman.arcade.Try'],
                        stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
failures = 0


def app(name, build, files):
    d = T / name / 'www'
    for k, v in files.items():
        (d / k).parent.mkdir(parents=True, exist_ok=True)
        (d / k).write_bytes(v.encode())
    (T / name / 'files.txt').write_bytes(listing(build, files).encode())
    return T / name


def check(what, bundle, saved, want, *paths, m='', url=URL):
    global failures
    mood['now'] = m
    asked.clear()
    java.stdin.write('\t'.join(map(str, [bundle, T / saved, url, *paths])) + '\n')
    got = java.stdout.readline().strip().rsplit('|', 1)
    ok = got[0] == want
    failures += not ok
    print('ok  ' if ok else 'FAIL', what, f'({got[-1]} ms)', '' if ok else f'\n     want {want}\n     got  {got[0]}')


V1 = {'index.html': 'one', 'js/a b.js': 'aaaa', 'old.js': 'gone soon'}
V2 = {'index.html': 'two!', 'js/a b.js': 'aaaa', 'copy.js': 'aaaa', 'new.js': 'brand new'}
V3 = {'index.html': 'three', 'js/a b.js': 'bbbb', 'new.js': 'brand new'}
A = app('A', 100, V1)
P = ['js/a b.js', 'new.js', 'old.js', 'copy.js']

check('no connection at all', A, 's0', 'failed|100>100|0|one|aaaa|-|gone soon|-|app0', *P, url='http://127.0.0.1:9/')
put(100, V1)
check('nothing newer', A, 's1', 'same|100>100|0|one|aaaa|-|gone soon|-|app1', *P)
put(200, V2)
check('Wi-Fi sign-in page', A, 's1', 'failed|100>100|0|one|aaaa|-|gone soon|-|app0', *P, m='portal')
check('cut off halfway', A, 's1', 'failed|100>100|13|one|aaaa|-|gone soon|-|app1', *P, m='cut')
check('damaged file', A, 's1', 'failed|100>100|13|one|aaaa|-|gone soon|-|app1', *P, m='damaged')
check('a patch: only changed files, the running game untouched', A, 's1', 'new|100>200|13|one|aaaa|brand new|-|aaaa|app1', *P)
if len(asked) != 3: failures += 1; print('FAIL asked for', asked)
check('offline afterwards: keeps the patch', A, 's1', 'failed|200>200|0|two!|aaaa|brand new|-|aaaa|app0', *P, url='http://127.0.0.1:9/')
put(300, V3, app=2)
check('a second patch, and a newer app', A, 's1', 'new|200>300|9|two!|bbbb|brand new|-|-|app2', *P)
check('next open tidies up', A, 's1', 'same|300>300|0|three|bbbb|brand new|-|-|app2', *P)
left = sorted(p.name for p in (T / 's1').iterdir())
if left != sorted(['files.txt', sha('three'), sha('bbbb'), sha('brand new')]): failures += 1; print('FAIL left over', left)
(T / 's1' / sha('three')).unlink()
check('a saved file went missing: back to the built-in game, then repaired', A, 's1', 'new|100>300|5|one|bbbb|brand new|-|-|app2', *P)
put(350, {**V3, 'x1.js': 'x' * 10, 'x2.js': 'y' * 20, 'x3.js': 'z' * 30})
check('connection lost partway through a patch', A, 's1', 'failed|300>300|60|three|bbbb|brand new|-|-|app1', *P, m='third')
check('next time: only the rest', A, 's1', 'new|300>350|30|three|bbbb|brand new|-|-|app1', *P)
put(360, V3, app=2)
B = app('B', 400, V1)
check('newer app installed over an older patch', B, 's1', 'same|400>400|0|one|aaaa|-|gone soon|-|app2', *P)
java.stdin.close()
java.wait()
server.shutdown()
shutil.rmtree(T)
print('all passed' if not failures else f'{failures} FAILED')
sys.exit(bool(failures))

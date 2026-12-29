"""What each game is made of, and the list of its files that the apps update from (see Updates.java)."""
import hashlib, pathlib, re, tempfile, time, zipfile

HERE = pathlib.Path(__file__).resolve().parent.parent
REPOS = HERE.parent
UPDATES = HERE / 'updates'
GAMES = {   # flavor: (repo, folder in it, what the game loads, name of the finished file)
    'hangman': ('mortal-hangman', '.', ['index.html', 'js', 'data/words.js', 'assets'], 'mortal-hangman.apk'),
    'pelts': ('cozy-pelts', 'docs', ['index.html'], 'cozy-pelts.apk'),
    'canada': ('canadian-healthcare', '.', ['index.html', 'art', 'music', 'sfx', 'stills', 'vo'], 'canadian-healthcare.apk'),
    'math': ('shoulda-listened', '.', ['index.html', 'js'], 'shoulda-listened.apk'),
    'doodle': ('doodle-heat', '.', ['index.html', 'style.css', 'js', 'fonts'], 'doodle-heat.apk'),
    'trucks': ('monster-trucks', 'www', ['index.html', 'ui.css', 'js', 'img', 'fonts'], 'rumble-trucks.apk'),
    'ninjas': ('ninja-survivors', 'www', ['index.html', 'ui.css', 'js', 'img', 'fonts'], 'spirit-ninjas.apk'),
    'fireworks': ('fireworks-game', 'www', ['index.html', 'ui.css', 'js', 'snd', 'art', 'fonts'], 'fireworks-extravaganza.apk'),
}
OWN = {'trucks', 'ninjas', 'fireworks'}    # have their own Android project and version number, in their own folder. The others share android/ here.
                    # They are published from inside a finished app, because their folder may be half-changed
UNPACKED = {}       # game: (folder with the files from inside that app, the app's version number)
# Goes on the install page the first time the game is published. A game that isn't here is written on the page by hand first
CARD = {'fireworks': '''  <div class="game"><div class="pic"><img src="icons/fireworks.png" alt=""></div><div><h3>Fireworks Extravaganza</h3><p>Dance, dodge and set off fireworks on the beat. Eight performers, eight stages. One to four tablets.</p></div>
    <a class="get" href="https://github.com/jhffmn82/tablet-games/releases/latest/download/fireworks-extravaganza.apk">Install <small>39 MB</small></a></div>
''', 'doodle': '''  <div class="game"><div class="pic"><img src="icons/doodle.png" alt=""></div><div><h3>Doodle Heat</h3><p>One draws, the other guesses out loud. Flames mean close, ice means way off. For two tablets.</p></div>
    <a class="get" href="https://github.com/jhffmn82/tablet-games/releases/latest/download/doodle-heat.apk">Install <small>1 MB</small></a></div>
''', 'trucks': '''  <div class="game"><div class="pic"><img src="icons/trucks.png" alt=""></div><div><h3>Rumble Trucks</h3><p>Monster truck racing with tomato cannons, a giant duck and a dragon. One to four tablets.</p></div>
    <a class="get" href="https://github.com/jhffmn82/tablet-games/releases/latest/download/rumble-trucks.apk">Install <small>1 MB</small></a></div>
'''}
HOW = {'fireworks': '<p>In Fireworks Extravaganza, tap <b>Play together</b>, then <b>Invite</b>, and tap the name of the other tablet. It pops up there, even if the game is closed. The game must have been opened once on both tablets, and Bluetooth must be on.</p>\n', 'doodle': '<p>In Doodle Heat, one taps <b>Start a game</b> and the other taps <b>Join a game</b>. Open it once on Wi-Fi first, so the tablet can fetch what it needs to hear guesses.</p>\n', 'trucks': '<p>In Rumble Trucks, tap <b>TOGETHER</b> on every tablet. One taps <b>HOST</b>. The others tap <b>JOIN</b> and pick the host\'s name, then the host taps <b>YES</b>.</p>\n'}


def unpack(game, apk):
    to = pathlib.Path(tempfile.mkdtemp(prefix='tablet-games-'))
    with zipfile.ZipFile(apk) as z:
        z.extractall(to, [n for n in z.namelist() if n.startswith('assets/')])
    listed = (to / 'assets/files.txt').read_text(encoding='utf-8').splitlines()
    www = to / 'assets/www'
    inside = {f.relative_to(www).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest() for f in www.rglob('*') if f.is_file()}
    if inside != {l.split(' ', 2)[2]: l.split(' ', 1)[0] for l in listed[2:]}:
        raise SystemExit(f"{apk}: the files inside don't match its own list")
    UNPACKED[game] = www, int(listed[1].split()[1])


def files(game):
    """{path the game loads it by: where it is on this PC}"""
    if game in OWN:
        www = UNPACKED[game][0]
        return {f.relative_to(www).as_posix(): f for f in sorted(www.rglob('*')) if f.is_file()}
    repo, folder, wanted, _ = GAMES[game]
    src = REPOS / repo / folder
    out = {}
    for name in wanted:
        p = src / name
        if not p.exists():
            raise SystemExit(f'{p} is missing')
        for f in sorted(p.rglob('*')) if p.is_dir() else [p]:
            if f.is_file():
                out[f.relative_to(src).as_posix()] = f
    return out


def app_version(game=None):
    if game in OWN:
        return UNPACKED[game][1]
    gradle = (HERE / 'android/app/build.gradle').read_text(encoding='utf-8')
    own = game and re.search(rf'^\s+{game}\s+\{{ versionCode (\d+)', gradle, re.M)
    return int((own or re.search(r'versionCode (\d+)', gradle))[1])


def published(game):
    """The list on the site: (build, app, {path: sha}, text), or None."""
    p = UPDATES / f'{game}.txt'
    if not p.exists():
        return None
    text = p.read_text(encoding='utf-8')
    lines = text.splitlines()
    return int(lines[0].split()[1]), int(lines[1].split()[1]), {l.split(' ', 2)[2]: l.split(' ', 1)[0] for l in lines[2:]}, text


def listing(game, app=None):
    """({path: sha}, text) for the game as it is now. Unchanged since it was published: the same build number."""
    shas, rows = {}, []
    for path, f in files(game).items():
        data = f.read_bytes()
        shas[path] = hashlib.sha256(data).hexdigest()
        rows.append(f'{shas[path]} {len(data)} {path}')
    old = published(game)
    if app is None:
        app = old[1] if old else app_version(game)
    same = old and old[2] == shas
    build = old[0] if same else max(int(time.strftime('%Y%m%d%H%M%S')), old[0] + 1 if old else 0)
    return shas, '\n'.join([f'build {build}', f'app {app}', *rows]) + '\n'

"""What each game is made of, and the list of its files that the apps update from (see Updates.java)."""
import hashlib, pathlib, re, time

HERE = pathlib.Path(__file__).resolve().parent.parent
REPOS = HERE.parent
UPDATES = HERE / 'updates'
GAMES = {   # flavor: (repo, folder in it, what the game loads, name of the finished file)
    'hangman': ('mortal-hangman', '.', ['index.html', 'js', 'data/words.js', 'assets'], 'mortal-hangman.apk'),
    'pelts': ('cozy-pelts', 'docs', ['index.html'], 'cozy-pelts.apk'),
    'canada': ('canadian-healthcare', '.', ['index.html', 'art', 'music', 'sfx', 'stills', 'vo'], 'canadian-healthcare.apk'),
    'math': ('shoulda-listened', '.', ['index.html', 'js'], 'shoulda-listened.apk'),
}


def files(game):
    """{path the game loads it by: where it is on this PC}"""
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


def app_version():
    return int(re.search(r'versionCode (\d+)', (HERE / 'android/app/build.gradle').read_text(encoding='utf-8'))[1])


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
        app = old[1] if old else app_version()
    same = old and old[2] == shas
    build = old[0] if same else max(int(time.strftime('%Y%m%d%H%M%S')), old[0] + 1 if old else 0)
    return shas, '\n'.join([f'build {build}', f'app {app}', *rows]) + '\n'

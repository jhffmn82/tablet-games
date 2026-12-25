#!/usr/bin/env python3
"""Sends the games, as they are in their repos now, to every tablet that has the apps.

    python tools/publish.py hangman         # patch one game: the apps pick it up the next time they open online
    python tools/publish.py                 # all of them (the ones that didn't change are left alone)
    python tools/publish.py hangman --apps  # also a new app for it, after a change in android/: raise its own versionCode first
    python tools/publish.py --apps          # new apps for all of them: raise the versionCode they share, and drop their own
    python tools/publish.py trucks some.apk         # the trucks: always named, and always taken from inside a finished, tested app
    python tools/publish.py trucks some.apk --apps  # also offer that app itself, after a change in its android/ and versionCode
    python tools/publish.py trucks some.apk --first # put it on the install page for the first time
    python tools/publish.py doodle --first  # put a game on the install page for the first time
    python tools/publish.py --dry ...       # get everything ready and push nothing

It says when the new version is live, usually after a minute or two. This doesn't push the games' own repos, which the web versions
come from.
"""
import re, shutil, subprocess, sys, time, urllib.request
import build
from games import CARD, GAMES, HERE, HOW, OWN, REPOS, UPDATES, app_version, files, listing, published, unpack

SITE = 'https://jhffmn82.github.io/tablet-games/'
LINKED = {   # what two linked tablets must agree on, and the file that has LINK_VERSION
    'hangman': ('js/link.js', ['js/fight.js', 'js/fighter.js', 'js/hangman.js', 'js/link.js']),
    'doodle': ('js/link.js', ['js/rules.js', 'js/paper.js', 'js/app.js', 'js/link.js']),
    'trucks': ('js/net.js', ['js/data.js', 'js/sim.js', 'js/race.js', 'js/ai.js', 'js/tracks.js', 'js/net.js']),
}


def link_version(text):
    return re.search(r'LINK_VERSION = (\d+)', text)[1]


def check_link(game, old, new):
    """Two tablets that run different rules would drift apart, so they compare LINK_VERSION when they meet."""
    if not old or game not in LINKED:
        return
    where, rules = LINKED[game]
    if all(old[2].get(p) == new[p] for p in rules):
        return
    before = link_version((UPDATES / 'files' / old[2][where]).read_text(encoding='utf-8'))
    now = link_version(files(game)[where].read_text(encoding='utf-8'))
    if before == now and '--same-link' not in sys.argv:
        raise SystemExit(f'The rules of a linked game changed. Raise LINK_VERSION in {where}, so a tablet with the old one says so\n'
                         "instead of drifting apart. If this change can't affect linked tablets, add --same-link.")


def own_app(game):
    """The app that the install page has."""
    return HERE / 'dist' / GAMES[game][3]


def run(*cmd):
    subprocess.run(cmd, cwd=HERE, check=True)


def main():
    flags = {a for a in sys.argv[1:] if a.startswith('--')}
    names = [a for a in sys.argv[1:] if not a.startswith('--') and not a.endswith('.apk')]
    apks = [a for a in sys.argv[1:] if a.endswith('.apk')]
    apps, first = '--apps' in flags, '--first' in flags
    shared = [g for g in GAMES if g not in OWN and published(g)]
    if first and not apks and (len(names) != 1 or published(names[0]) or '--dry' in flags):
        raise SystemExit('--first is for one game that is not on the install page yet, without --dry.')
    if not first and [g for g in names if not published(g)]:
        raise SystemExit('Not on the install page yet: use --first.')
    if set(names) & OWN or apks:
        if len(names) != 1 or names[0] not in OWN or len(apks) != 1:
            raise SystemExit('Name one of ' + ', '.join(OWN) + ' and the finished app to take it from.')
        g = names[0]
        if first == bool(published(g)) or (first and '--dry' in flags):
            raise SystemExit(f'{g} is already on the install page.' if published(g) else f'{g} is not on the install page yet: use --first, without --dry.')
        unpack(g, apks[0])
        if not first and not apps and app_version(g) != published(g)[1]:
            raise SystemExit('That app has another version number, so tablets need the app itself: add --apps.')
    own = names if apks and (apps or first) else []
    if own:
        (HERE / 'dist').mkdir(exist_ok=True)
        shutil.copy(apks[0], own_app(own[0]))
    some = apps and not own and bool(names)      # new apps for only the games that were named
    names = names or shared
    (UPDATES / 'files').mkdir(parents=True, exist_ok=True)
    changed = []
    for g in names:
        old = published(g)
        shas, text = listing(g, app_version(g) if apps else None)
        check_link(g, old, shas)
        if old and old[3] == text:
            print(f'{g}: no change')
            continue
        for path, f in files(g).items():
            to = UPDATES / 'files' / shas[path]
            if not to.exists():
                shutil.copy(f, to)
        (UPDATES / f'{g}.txt').write_text(text, encoding='utf-8', newline='\n')
        changed.append(g)
        n = len(shas) if not old else sum(old[2].get(p) != s for p, s in shas.items())
        print(f'{g}: {text.split()[1]}, {n} files new or changed')
    used = {s for g in GAMES if published(g) for s in published(g)[2].values()}
    for f in (UPDATES / 'files').iterdir():
        if f.name not in used:
            f.unlink()

    made = []
    if apps or first:
        if own:
            made = [own_app(g) for g in own]
        else:
            made = build.main(names)
        page = HERE / 'index.html'
        html = page.read_text(encoding='utf-8')
        for g in names if first else []:
            if g in OWN and not (HERE / 'icons' / f'{g}.png').exists(): shutil.copy(REPOS / GAMES[g][0] / 'icons' / f'{g}-432.png', HERE / 'icons' / f'{g}.png')
            html = html.replace('<div class="games">\n', '<div class="games">\n' + CARD.get(g, ''), 1)
            html = html.replace('<h2>Updates</h2>\n', HOW.get(g, '') + '<h2>Updates</h2>\n', 1)
        for apk in made:
            html, n = re.subn(rf'({re.escape(apk.name)}">Install <small>)\d+ MB', rf'\g<1>{max(1, round(apk.stat().st_size / 1e6))} MB', html)
            assert n == 1, apk.name
        page.write_text(html, encoding='utf-8', newline='\n')
    if '--dry' in flags:
        return
    if subprocess.run(['git', 'diff', '--quiet', 'HEAD', '--', 'updates', 'index.html'], cwd=HERE).returncode or subprocess.run(
            ['git', 'ls-files', '--others', '--exclude-standard', 'updates'], cwd=HERE, capture_output=True, text=True).stdout.strip():
        run('git', 'add', 'updates', 'index.html', *(['icons', 'tools', 'android', 'README.md'] if (first or apps) and not own else ['icons', 'tools'] if first else []))
        run('git', 'commit', '-q', '-m', 'Publish ' + ', '.join(changed or ['the page']), '-m', 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>')
    if own or first or some:      # the apps first: the lists tell tablets that a newer app is there
        run('gh', 'release', 'upload', f'v{app_version()}', *map(str, made), '--clobber')
    elif made:   # a release has every app, because the install links point at the newest one
        made += [own_app(g) for g in OWN if published(g)]
        run('gh', 'release', 'create', f'v{app_version()}', *map(str, made), '--title', f'Apps v{app_version()}', '--notes', 'Install from https://jhffmn82.github.io/tablet-games/')
    for n in range(4):
        if subprocess.run(['git', 'push', '-q'], cwd=HERE).returncode == 0:
            break
        print('The connection to GitHub dropped. Trying again.')
        time.sleep(5)
    else:
        raise SystemExit('Not published: could not reach GitHub. Run this again later.')
    wait([g for g in names if published(g)])


def wait(games):
    """Until the site hands out the new lists."""
    end = time.time() + 300
    while games and time.time() < end:
        g = games[0]
        try:
            with urllib.request.urlopen(f'{SITE}updates/{g}.txt?t={time.time()}', timeout=10) as r:
                if r.read().decode() == published(g)[3]:
                    games.pop(0)
                    print(f'{g}: live')
                    continue
        except OSError:
            pass
        time.sleep(4)
    if games:
        print('Pushed, but GitHub has not put it online yet:', ', '.join(games))


if __name__ == '__main__':
    main()

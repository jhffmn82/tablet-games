#!/usr/bin/env python3
"""Builds the games' Android apps into dist/.

    python tools/build.py [game ...]        # hangman, pelts, canada, math, doodle; all that are published by default

The games are read from their own repos, cloned beside this one. The Android tools are in
C:/Users/<you>/android-build (a JDK, Gradle and the SDK). The project is copied to a short path to build, because
Windows' 260-letter limit breaks Gradle in a deep folder.

This only builds. tools/publish.py sends games and apps out.
"""
import os, pathlib, shutil, subprocess, sys, tempfile
from PIL import Image
from games import GAMES, HERE, OWN, files, listing, published

TOOLS = pathlib.Path.home() / 'android-build'
ADAPTIVE = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@android:color/black" />
    <foreground android:drawable="@drawable/icon_art" />
</adaptive-icon>
'''


def stage(game, root):
    app = root / 'app' / 'src' / game
    for path, f in files(game).items():
        to = app / 'assets' / 'www' / path
        to.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(f, to)
    (app / 'assets' / 'files.txt').write_text(listing(game)[1], encoding='utf-8', newline='\n')
    art = Image.open(HERE / 'icons' / f'{game}.png').convert('RGB')      # 432 x 432; launchers show the middle 288
    res = app / 'res'
    for d in ('drawable-xxxhdpi', 'mipmap-anydpi-v26', 'mipmap-xxxhdpi'):
        (res / d).mkdir(parents=True, exist_ok=True)
    art.save(res / 'drawable-xxxhdpi' / 'icon_art.png')
    (res / 'mipmap-anydpi-v26' / 'ic_launcher.xml').write_text(ADAPTIVE, encoding='utf-8')
    art.crop((72, 72, 360, 360)).resize((192, 192), Image.LANCZOS).save(res / 'mipmap-xxxhdpi' / 'ic_launcher.png')


def main(games):
    root = pathlib.Path(tempfile.gettempdir()) / 'tablet-games-build'
    if root.exists():
        for old in (root / 'app' / 'src').glob('*'):
            shutil.rmtree(old)
    shutil.copytree(HERE / 'android', root, dirs_exist_ok=True)
    for g in games:
        stage(g, root)
    (root / 'local.properties').write_text('sdk.dir=' + (TOOLS / 'sdk').as_posix() + '\n')
    env = dict(os.environ, JAVA_HOME=str(next((TOOLS / 'jdk').glob('jdk-*'))))
    gradle = next((TOOLS / 'gradle').glob('gradle-*')) / 'bin' / 'gradle.bat'
    subprocess.run([str(gradle), '--console=plain', '-q'] + [f'assemble{g.capitalize()}Release' for g in games], cwd=root, env=env, check=True)
    dist = HERE / 'dist'
    dist.mkdir(exist_ok=True)
    made = []
    for g in games:
        apk = next((root / 'app' / 'build' / 'outputs' / 'apk' / g / 'release').glob('*.apk'))
        made.append(pathlib.Path(shutil.copy(apk, dist / GAMES[g][3])))
        print(f'{GAMES[g][3]}  {apk.stat().st_size / 1e6:.1f} MB')
    return made


if __name__ == '__main__':
    main(sys.argv[1:] or [g for g in GAMES if g not in OWN and published(g)])

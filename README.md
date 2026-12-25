# Tablet games

Seven web games packed as Android apps, and the page that installs them: https://jhffmn82.github.io/tablet-games/

| App | Game's repo |
|---|---|
| Mortal Hangman | [mortal-hangman](https://github.com/jhffmn82/mortal-hangman) |
| Shoulda Listened | [shoulda-listened](https://github.com/jhffmn82/shoulda-listened) |
| Cozy Pelts | [cozy-pelts](https://github.com/jhffmn82/cozy-pelts) |
| Canadian Healthcare | [canadian-healthcare](https://github.com/jhffmn82/canadian-healthcare) |
| Doodle Heat | its own folder |
| Rumble Trucks | its own folder, with its own Android project |
| Spirit Ninjas | its own folder, with its own Android project |

Each app is a full-screen WebView with the whole game inside, so it plays with no internet and keeps its own saves. `android/` is one
project with a flavor per game. The games themselves live in their own repos.

## How the wrapper and a game talk

- `window.__back()`: a game defines it to handle Android's back button, and returns false when there's nowhere to go back to. Then a second press leaves the app.
- `visibilitychange`: when the app goes to the background the page is hidden. The games pause, go quiet and save.
- `AndroidLink`: only in Mortal Hangman and Doodle Heat, whose flavors have their own `Link.java` and permissions. It connects two tablets with Nearby Connections; the other games get the empty one in `src/alone`.
- `AndroidInvite`: in the same two games, from `src/together`. **Find players** calls out over Bluetooth LE, and a tablet that has the game answers even if the game is closed there. An invitation is a notification that stays at the top of the screen, over any game, until it's answered or taken back; **Play** opens the game and joins. Android listens for these by itself (a scan with a `PendingIntent`), so nothing of ours keeps running. It needs Android 12, and the game opened once on that tablet with a player's name in it. `Needs.java` checks at each opening that everything this needs is allowed, and asks one round of questions at most.
- `AndroidEars`: only in Doodle Heat (`Ears.java`). It listens for spoken guesses.
- `speechSynthesis`: Android's WebView has none, so `assets/speech.js` provides one that uses the tablet's voice.

## Updates

Each app looks for a newer version of its game whenever it opens, or comes back after half an hour away. It reads `updates/<game>.txt` from the
install site (the game's files with their SHA-256), downloads only what changed, checks it, and starts the new version. With no connection, a
slow one or a bad file it starts the version it has. This is in `Updates.java`, apart from the games' own code, so a patch that breaks a game
can be fixed with another patch.

To send out a change to a game:

    python tools/publish.py hangman

To send out a change to the apps themselves (`android/`), raise `versionCode` in `android/app/build.gradle`: the game's own one, or the one they share if it matters to all of them. Then:

    python tools/publish.py hangman --apps     # only this game asks to be installed again
    python tools/publish.py --apps             # all of them

Android won't let an app replace itself quietly, so the old ones show a message that leads to the install page.

Rumble Trucks and Spirit Ninjas (`ninjas`) are always sent from inside a finished, tested app, because their folders may be half-changed:

    python tools/publish.py trucks path/to/rumble-trucks.apk           # a change to the game
    python tools/publish.py trucks path/to/rumble-trucks.apk --apps    # and a new versionCode

Two linked tablets must run the same rules. `publish.py` stops if the rules of Mortal Hangman, Doodle Heat or Rumble Trucks changed and `LINK_VERSION`
(in `js/link.js` or `js/net.js`) didn't.

## Building

    python tools/build.py              # all that share android/, into dist/
    python tools/build.py hangman      # just one
    python tools/test_updates.py       # the updater, against a site that misbehaves

It needs Pillow, the games' repos cloned beside this one, and the Android tools in `~/android-build`.

The apps are signed with `~/.android/debug.keystore` from the PC that built them. Keep a copy: an app signed with another key won't install over
these, and uninstalling loses its saves.

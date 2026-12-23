// Two tablets, one fight. The Android app finds the other tablet over Bluetooth or Wi-Fi with no
// internet (Link.java in the tablet-games repo) and gives the page window.AndroidLink; without it,
// this whole file stays out of sight.
//
// Both tablets run the same fight from the same start: fighters, arena, words and a seed for the coin
// tosses and Toasty. After that only the guesses cross, each sent by the tablet whose turn it is, so
// a slow connection delays a turn but never changes it. Everything sent is numbered and kept, and
// when a dropped connection comes back each side repeats what the other missed.

// Raise this whenever a change to the fight, the words' rules or the messages would make two tablets with
// different versions play different fights. They compare it when they meet.
const LINK_VERSION = 1;
const LINK_WORDS = 40; // sent for each match, more than one can use

const Link = {
  on: !!window.AndroidLink,
  role: null,        // 'host' (player 1) or 'guest' (player 2) once a screen has asked for one
  peer: null,        // the other player's name, while there is one
  key: null,         // tells this match's tablets apart from any others around
  down: false,       // connected before, looking for each other again now
  theirPick: null,
  theirPause: false,
  moves: [],         // their guesses, waiting for this tablet's fight to reach that turn

  get me() {
    return this.role === 'host' ? 0 : 1;
  },
  get name() {
    return Saved.get('name', '');
  },

  begin(role) {
    this.role = role;
    this.key = role === 'host' ? Math.random().toString(36).slice(2, 8) : null;
    this.peer = null;
    this.down = false;
    this.search();
  },

  search() {
    this.trying = false;
    if (this.role === 'host') AndroidLink.host(`${this.name}|${this.key}|${LINK_VERSION}`);
    else AndroidLink.join();
    clearTimeout(this.again);
    if (this.down) this.again = setTimeout(() => { if (this.down) this.search(); }, 30000); // got nowhere: start over
  },

  // Leave: tell the other tablet, give that a moment to go out, and stop.
  end() {
    if (!this.role) return;
    if (this.peer && !this.down) this.send({ t: 'bye' });
    this.role = this.peer = this.key = null;
    this.down = false;
    const stop = this.stopping = {};
    setTimeout(() => { if (this.stopping === stop && !this.role) AndroidLink.stop(); }, 400);
  },

  send(m) {
    this.sent.push({ ...m, s: this.sent.length + 1 });
    if (!this.down) this.raw(this.sent[this.sent.length - 1]);
  },
  raw(m) {
    AndroidLink.send(JSON.stringify(m));
  },

  // Everything Link.java has to say comes through here.
  event(e) {
    if (!this.role) return;
    const [name, key, version] = String(e.name || '').split('|');
    const scene = Game.scene;
    if (e.e === 'found') {
      if (this.down) {
        if (key !== this.key || this.trying) return;
        this.trying = true;
        AndroidLink.connect(e.id, `${this.name}|${key}|${LINK_VERSION}`);
      }
      else if (key && scene.found) scene.found({ id: e.id, name, key, version: +version });
    } else if (e.e === 'gone') {
      if (scene.lostSight) scene.lostSight(e.id);
    } else if (e.e === 'ask') {
      if (this.down) { if (key === this.key) AndroidLink.accept(e.id); else AndroidLink.reject(e.id); }
      else if (scene.asked && key === this.key && +version === LINK_VERSION) scene.asked({ id: e.id, name });
      else AndroidLink.reject(e.id);
    } else if (e.e === 'linked') {
      if (this.down) {
        this.raw({ t: 'sync', got: this.got });
        this.down = false;
        clearTimeout(this.again);
        Game.showPause();
      } else if (scene.pending) {
        Object.assign(this, { peer: scene.pending.name, sent: [], got: 0, moves: [], theirPick: null, theirPause: false });
        if (this.role === 'guest') this.key = scene.pending.key;
        Sound.play('select');
        Game.show(new Select({ ...scene.opts, players: 2, link: true }));
      }
    } else if (e.e === 'lost') {
      if (!this.peer) return;
      this.down = true;
      Game.showPause();
      this.search();
    } else if (e.e === 'msg') {
      this.receive(JSON.parse(e.d));
    } else if (e.e === 'refused' || e.e === 'error') {
      if (this.down) { clearTimeout(this.again); this.again = setTimeout(() => { if (this.down) this.search(); }, 1500); }
      else if (scene.failed) scene.failed(e.why || 'refused', e.code);
    }
  },

  receive(m) {
    if (m.t === 'sync') {
      for (const old of this.sent.slice(m.got)) this.raw(old);
      return;
    }
    if (!this.peer || m.s !== this.got + 1) return; // a repeat; or a gap, which the next sync fills
    this.got = m.s;
    const scene = Game.scene;
    if (m.t === 'bye') {
      const name = this.peer;
      this.peer = null;
      Game.toTitle(`${name} LEFT THE FIGHT`);
    } else if (m.t === 'pause') {
      this.theirPause = m.on;
      Game.showPause();
    } else if (m.t === 'pick') {
      this.theirPick = m.slug;
      if (scene.linkReady) scene.linkReady();
    } else if (m.t === 'start') {
      if (scene.linkStart) scene.linkStart(m);
    } else {
      this.moves.push(m);
    }
  },
  sent: [],
  got: 0,
};
window.__link = e => Link.event(e);

// The same run of chances on both tablets.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A match's words, dealt from the list the host sent. The host's own deck moves along with it, so
// words don't come round again in the next match.
class DealtDeck {
  constructor(list, source) {
    this.words = list;
    this.source = source;
    this.i = 0;
  }
  next() {
    if (this.source) this.source.order.pop();
    return new WordRound(this.words[this.i++ % this.words.length]);
  }
}
WordDeck.prototype.peek = function (n) {
  if (this.order.length < n) this.order = shuffle(this.words.map((_, i) => i));
  return this.order.slice(-n).reverse().map(i => this.words[i].slice(0, 2));
};

// ---- The screens before a match.

// A big button on the canvas.
function plate(ctx, r, label, o = {}) {
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, o.dim ? '#2a0a0a' : '#8a201c');
  g.addColorStop(1, o.dim ? '#140404' : '#3a0a0a');
  ctx.fillStyle = '#000';
  ctx.fillRect(r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 4.5);
  ctx.fillStyle = g;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = o.dim ? '#5a4416' : '#d9a640';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  let size = o.size || 13;
  while (size > 6 && textWidth(ctx, label, size) > r.w - 12) size -= 0.5;
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + size * 0.36 - (o.sub ? 5 : 0), { size, align: 'center', color: o.dim ? '#8a7650' : 'gold' });
  if (o.sub) text(ctx, o.sub, r.x + r.w / 2, r.y + r.h / 2 + 12, { size: 6.5, align: 'center', color: '#e0cfae' });
}
const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

// A screen made of a heading and buttons: [{ r, label, go }].
class LinkScene {
  constructor(opts) {
    this.opts = opts;
    this.t = 0;
  }
  enter() {
    Keyboard.show(!!this.keys);
    if (this.keys) { Keyboard.reset(); Keyboard.enable(true); }
  }
  buttons() {
    return [];
  }
  onClick(x, y) {
    const b = this.buttons().find(q => q.go && inside(q.r, x, y));
    if (!b) return;
    Sound.play('select');
    b.go();
  }
  onKey() {}
  update(dt) {
    this.t += dt;
  }
  draw(ctx) {
    backdrop(ctx, this.t);
    text(ctx, this.title, W / 2, 40, { size: 24, align: 'center', color: 'gold', font: 'MKTitle', shadow: '#600' });
    this.body(ctx);
    for (const b of this.buttons()) plate(ctx, b.r, b.label, b);
  }
  body() {}
}

// What shows on the other tablet. Asked once, then remembered.
class NameScreen extends LinkScene {
  constructor(opts) {
    super(opts);
    this.title = "WHAT'S YOUR NAME?";
    this.keys = true;
    this.name = Link.name;
  }
  buttons() {
    const ready = !!this.name;
    return [
      { r: { x: 84, y: 160, w: 108, h: 34 }, label: 'ERASE', dim: !ready, go: ready && (() => this.onKey('Backspace')) },
      { r: { x: 208, y: 160, w: 108, h: 34 }, label: 'DONE', dim: !ready, go: ready && (() => this.onKey('Enter')) },
    ];
  }
  onKey(k) {
    if (/^[A-Z]$/.test(k) && this.name.length < 10) { this.name += k; Sound.play('cursor'); }
    else if (k === 'Backspace') this.name = this.name.slice(0, -1);
    else if (k === 'Enter' && this.name) { Saved.set('name', this.name); Game.show(new Lobby(this.opts)); }
  }
  back() {
    if (Link.name) Game.show(new Lobby(this.opts));
    else Game.toTitle();
  }
  body(ctx) {
    panel(ctx, 84, 78, 232, 50);
    const cursor = this.name.length < 10 && Math.floor(this.t * 2) % 2 === 0 ? '_' : '';
    const w = textWidth(ctx, this.name, 28);
    text(ctx, this.name + cursor, W / 2 - w / 2, 114, { size: 28, color: 'gold' });
  }
}

class Lobby extends LinkScene {
  constructor(opts) {
    super(opts);
    this.title = 'TWO TABLETS';
  }
  buttons() {
    return [
      { r: { x: 50, y: 74, w: 300, h: 44 }, label: 'START A FIGHT', sub: `YOU PICK THE WORDS: ${wordLevel(this.opts.words).name}`, size: 17, go: () => Game.show(new HostScreen(this.opts)) },
      { r: { x: 50, y: 130, w: 300, h: 44 }, label: 'JOIN A FIGHT', sub: 'AFTER THE OTHER TABLET STARTS ONE', size: 17, go: () => Game.show(new JoinScreen(this.opts)) },
      { r: { x: 110, y: 190, w: 180, h: 30 }, label: `NAME: ${Link.name}`, size: 11, go: () => Game.show(new NameScreen(this.opts)) },
    ];
  }
  back() {
    Game.toTitle();
  }
  body(ctx) {
    text(ctx, 'ONE STARTS, THE OTHER JOINS. NO INTERNET NEEDED.', W / 2, 60, { size: 7.5, align: 'center', color: '#e0cfae' });
    text(ctx, 'ON A PLANE, TURN BLUETOOTH BACK ON AFTER AIRPLANE MODE.', W / 2, 238, { size: 6.5, align: 'center', color: '#a08a68' });
  }
}

const LINK_TROUBLE = {
  permission: ['THE GAME NEEDS PERMISSION TO FIND', 'NEARBY DEVICES. TRY AGAIN AND TAP ALLOW.'],
  bluetooth: ['BLUETOOTH IS OFF.', 'TURN IT ON, THEN TRY AGAIN.'],
  location: ['THIS TABLET NEEDS LOCATION SWITCHED ON', 'TO FIND OTHERS. TURN IT ON, THEN TRY AGAIN.'],
  play: ["THIS TABLET'S GOOGLE PLAY SERVICES", 'IS MISSING OR TOO OLD FOR THIS.'],
  refused: ["THE OTHER TABLET DIDN'T ANSWER YES."],
  version: ['THE TABLETS HAVE DIFFERENT VERSIONS OF THE GAME.', 'OPEN IT ON BOTH WITH WI-FI ON, THEN TRY AGAIN.'],
  other: ["COULDN'T CONNECT. MOVE CLOSER AND TRY AGAIN."],
};

// Waiting with something moving, and what to do when it goes wrong.
class SearchScreen extends LinkScene {
  enter() {
    super.enter();
    this.look();
  }
  look() {
    this.trouble = null;
    this.pending = null;
    Link.begin(this.role);
  }
  failed(why, code) {
    this.pending = null;
    if (why === 'refused' && this.role === 'host') return;
    this.trouble = [...(LINK_TROUBLE[why] || LINK_TROUBLE.other), ...(code ? [`(${code})`.toUpperCase()] : [])];
    Sound.play('buzz');
  }
  back() {
    Link.end();
    Game.show(new Lobby(this.opts));
  }
  dots() {
    return '.'.repeat(1 + (Math.floor(this.t * 2) % 3));
  }
  body(ctx) {
    if (this.trouble) return this.trouble.forEach((l, i) => text(ctx, l, W / 2, 96 + i * 16, { size: 11, align: 'center', color: '#ffb0a0' }));
    this.waiting(ctx);
  }
  buttons() {
    if (this.trouble) return [{ r: { x: 110, y: 150, w: 180, h: 40 }, label: 'TRY AGAIN', size: 15, go: () => this.look() }];
    return this.choices();
  }
}

class HostScreen extends SearchScreen {
  constructor(opts) {
    super(opts);
    this.title = 'START A FIGHT';
    this.role = 'host';
    this.guest = null;
  }
  look() {
    this.guest = null;
    super.look();
  }
  asked(who) {
    if (this.pending || this.guest) return AndroidLink.reject(who.id);
    this.guest = who;
    Sound.play('reveal');
  }
  failed(why, code) {
    this.guest = null;
    super.failed(why, code);
  }
  lostSight(id) {
    if (this.guest && this.guest.id === id) this.guest = this.pending = null;
  }
  choices() {
    if (!this.guest || this.pending) return [];
    const { guest } = this;
    return [
      { r: { x: 60, y: 130, w: 132, h: 46 }, label: 'NO', dim: true, size: 18, go: () => { this.guest = null; AndroidLink.reject(guest.id); } },
      { r: { x: 208, y: 130, w: 132, h: 46 }, label: 'YES', size: 18, go: () => { this.pending = guest; AndroidLink.accept(guest.id); } },
    ];
  }
  waiting(ctx) {
    if (this.pending) return text(ctx, `CONNECTING${this.dots()}`, W / 2 - 50, 120, { size: 14, color: 'gold' });
    if (this.guest) return text(ctx, `FIGHT ${this.guest.name}?`, W / 2, 106, { size: 20, align: 'center', color: 'gold' });
    text(ctx, `WAITING FOR A CHALLENGER${this.dots()}`, W / 2 - 104, 110, { size: 14, color: 'gold' });
    text(ctx, 'ON THE OTHER TABLET, TAP 2 TABLETS, THEN JOIN A FIGHT,', W / 2, 140, { size: 8, align: 'center', color: '#e0cfae' });
    text(ctx, `THEN TAP ${Link.name}`, W / 2, 153, { size: 8, align: 'center', color: '#e0cfae' });
  }
}

class JoinScreen extends SearchScreen {
  constructor(opts) {
    super(opts);
    this.title = 'JOIN A FIGHT';
    this.role = 'guest';
    this.hosts = [];
  }
  look() {
    this.hosts = [];
    super.look();
  }
  found(h) {
    this.hosts = [...this.hosts.filter(o => o.id !== h.id && o.key !== h.key), h].slice(-3);
    Sound.play('reveal');
  }
  lostSight(id) {
    this.hosts = this.hosts.filter(h => h.id !== id);
  }
  choices() {
    if (this.pending) return [];
    return this.hosts.map((h, i) => ({ r: { x: 70, y: 82 + i * 48, w: 260, h: 40 }, label: `FIGHT ${h.name}`, size: 17,
      go: () => {
        if (h.version !== LINK_VERSION) return this.failed('version');
        this.pending = h;
        AndroidLink.connect(h.id, `${Link.name}|${h.key}|${LINK_VERSION}`);
      } }));
  }
  waiting(ctx) {
    if (this.pending) {
      text(ctx, `ASKING ${this.pending.name}${this.dots()}`, W / 2 - 60, 112, { size: 14, color: 'gold' });
      text(ctx, 'SOMEONE HAS TO TAP YES ON THE OTHER TABLET.', W / 2, 140, { size: 8, align: 'center', color: '#e0cfae' });
    } else if (!this.hosts.length) {
      text(ctx, `LOOKING FOR A FIGHT${this.dots()}`, W / 2 - 84, 110, { size: 14, color: 'gold' });
      text(ctx, 'ON THE OTHER TABLET, TAP 2 TABLETS, THEN START A FIGHT.', W / 2, 140, { size: 8, align: 'center', color: '#e0cfae' });
      text(ctx, 'IT CAN TAKE HALF A MINUTE.', W / 2, 153, { size: 8, align: 'center', color: '#e0cfae' });
    }
  }
}

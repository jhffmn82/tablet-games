// Boot, the main loop, scaling the 400x254 screen to the window, keyboard, touch and the pause menu.

const canvas = document.getElementById('screen');
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1; // ?speed=4 for testing
const ctx = canvas.getContext('2d');
const byId = id => document.getElementById(id);

// The letters under the screen, for touch and mouse players.
const Keyboard = {
  el: byId('keys'),
  buttons: {},
  build() {
    for (const c of ALPHABET) {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.innerHTML = `${c}<sub>${SCRABBLE[c]}</sub>`;
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (!b.disabled) Game.key(c);
      });
      this.el.appendChild(b);
      this.buttons[c] = b;
    }
  },
  show(on) {
    this.el.classList.toggle('hidden', !on);
  },
  reset() {
    for (const b of Object.values(this.buttons)) {
      b.className = '';
      b.disabled = false;
    }
  },
  mark(c, right) {
    this.buttons[c].className = right ? 'right' : 'wrong';
    this.buttons[c].disabled = true;
  },
  enable(on) {
    for (const b of Object.values(this.buttons)) if (!b.className) b.disabled = !on;
  },
};

const Game = {
  scene: null,
  scale: 1,
  paused: false,
  myPause: false,

  show(scene) {
    Clock.reset();
    this.scene = scene;
    this.pause(false);
    byId('menuBtn').hidden = scene instanceof Title;
    document.body.classList.toggle('nokeys', !(scene instanceof Fight || scene.keys));
    this.resize();
    if (scene.enter) scene.enter();
  },

  pause(on) {
    if (Link.peer && on !== this.myPause) Link.send({ t: 'pause', on });
    this.myPause = on;
    this.showPause();
  },

  // With two tablets, either one can pause, and so does losing the connection.
  showPause() {
    const away = Link.peer && (Link.down || Link.theirPause);
    this.paused = !!(this.myPause || away);
    byId('pause').hidden = !this.paused;
    byId('pauseTitle').textContent = Link.peer && Link.down ? `LOOKING FOR ${Link.peer}...` : this.myPause || !away ? 'PAUSED' : `${Link.peer} PAUSED`;
    byId('resumeBtn').hidden = !this.myPause || !!(Link.peer && Link.down);
  },

  toTitle(news) {
    Sound.stopMusic();
    Link.end();
    const { words, level } = this.scene.opts || {};
    this.show(new Title(this.scene.opts && !this.scene.opts.link ? { words, level } : {}, news));
  },

  // Esc, the menu button and Android's back button. False when there's nowhere to go back to.
  back() {
    if (this.scene instanceof Fight) this.pause(!this.myPause);
    else if (this.scene.back) this.scene.back();
    else if (this.scene instanceof Select) this.toTitle();
    else return false;
    return true;
  },

  mute() {
    Sound.toggleMute();
    byId('muteBtn').classList.toggle('off', Sound.muted);
  },

  key(k) {
    if (k === '0') return this.mute();
    if (k === 'Escape') return this.back();
    if (this.paused) {
      if (k === 'Enter' && this.myPause) this.pause(false);
      return;
    }
    if (this.scene && this.scene.onKey) this.scene.onKey(k);
  },

  // The menus fill the screen. In a fight the letters keep their space even when hidden, so the
  // picture doesn't jump when they come and go.
  resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tall = vh > vw;
    document.body.classList.toggle('tall', tall);
    const key = tall ? Math.min(96, Math.max(44, vh * 0.07)) : Math.min(76, Math.max(36, vh * 0.095));
    document.body.style.setProperty('--key', `${Math.round(key)}px`);
    const keysH = Keyboard.el.offsetHeight;
    const helpH = byId('help').offsetHeight;
    const cssScale = Math.max(0.6, Math.min(vw / W, (vh - keysH - helpH - 4) / H));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = `${Math.floor(W * cssScale)}px`;
    canvas.style.height = `${Math.floor(H * cssScale)}px`;
    canvas.width = Math.floor(W * cssScale * dpr);
    canvas.height = Math.floor(H * cssScale * dpr);
    this.scale = canvas.width / W;
  },

  frame(dt) {
    if (!this.paused) {
      Clock.tick(dt);
      if (this.scene) this.scene.update(dt);
    }
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (this.scene) this.scene.draw(ctx);
  },
};
window.__back = () => Game.back();

function imagePaths() {
  const paths = [ASSETS.props.image];
  for (const f of Object.values(ASSETS.fighters)) paths.push(f.image);
  for (const a of Object.values(ASSETS.arenas)) {
    paths.push(a.image);
    if (a.anim) paths.push(a.anim);
  }
  return paths;
}

async function boot() {
  document.body.classList.toggle('touch', TOUCH);
  Keyboard.build();
  Game.resize();
  window.addEventListener('resize', () => Game.resize());
  ctx.setTransform(Game.scale, 0, 0, Game.scale, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  await document.fonts.load('10px MK2');
  await document.fonts.load('10px MKTitle');
  Game.resize();
  ctx.setTransform(Game.scale, 0, 0, Game.scale, 0, 0);
  text(ctx, 'LOADING...', W / 2, H / 2, { size: 12, align: 'center', color: 'gold' });
  await loadImages(imagePaths());
  Sound.preload();

  for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown']) window.addEventListener(ev, () => Sound.wake(), true);
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let k = e.key;
    if (k.length === 1) k = k.toUpperCase();
    if (k.startsWith('Arrow') || k === ' ' || k === 'Enter') e.preventDefault();
    Game.key(k);
  });
  canvas.addEventListener('click', e => {
    if (Game.paused) return;
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    if (Game.scene && Game.scene.onClick) Game.scene.onClick(x, y);
    else Game.key('Enter');
  });
  byId('menuBtn').addEventListener('click', () => Game.back());
  byId('muteBtn').addEventListener('click', () => Game.mute());
  byId('muteBtn').classList.toggle('off', Sound.muted);
  byId('resumeBtn').addEventListener('click', () => Game.pause(false));
  byId('quitBtn').addEventListener('click', () => Game.toTitle());
  window.addEventListener('contextmenu', e => e.preventDefault());
  // Switching apps or locking the screen pauses the fight and silences it.
  document.addEventListener('visibilitychange', () => {
    Sound.sleep(document.hidden);
    if (document.hidden && Game.scene instanceof Fight && Game.scene.state !== 'over') Game.pause(true);
  });

  Game.show(new Title());
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000) * SPEED;
    last = now;
    requestAnimationFrame(loop);
    try {
      Game.frame(dt);
    } catch (err) {
      if (!loop.failed) console.error(err);
      loop.failed = true;
    }
  };
  requestAnimationFrame(loop);
}

boot().catch(err => {
  console.error(err);
  ctx.setTransform(Game.scale, 0, 0, Game.scale, 0, 0);
  text(ctx, 'FAILED TO LOAD: ' + err.message, 10, 20, { size: 7, color: '#f44' });
});

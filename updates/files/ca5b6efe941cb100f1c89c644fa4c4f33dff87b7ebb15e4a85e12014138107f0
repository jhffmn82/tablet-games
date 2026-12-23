'use strict';
// Boot: wire up the keyboard, taps and the touch panel, scale the screen, and run a fixed 60 Hz loop.

(function () {
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (touch) document.body.classList.add('touch');
  const pad = document.getElementById('pad');
  // The largest screen that fits, in whole device pixels per arcade pixel when that costs little size.
  const dpr = () => window.devicePixelRatio || 1;
  const snap = s => { const k = s * dpr(), f = Math.floor(k); return f >= 2 && f / k > .88 ? f / dpr() : s; };
  function fit() {
    const land = innerWidth > innerHeight, px = v => pad.style.setProperty('--p', v.toFixed(2) + 'px');
    document.body.classList.toggle('land', touch && land);
    let s;
    if (land || !touch) {
      s = snap(Math.min(innerWidth / W, innerHeight / H));
      px(clamp(s, 1.7, 3.4));                             // the buttons' pixels match the picture's
    } else {
      px(clamp(innerWidth / 200, 1.8, 4.4));
      s = snap(Math.min(innerWidth / W, (innerHeight - pad.offsetHeight - document.getElementById('turn').offsetHeight - 8) / H));
    }
    const scr = document.getElementById('screen'), crt = document.getElementById('crt');
    scr.style.width = W * s + 'px'; scr.style.height = H * s + 'px';
    crt.style.setProperty('--line', s + 'px'); crt.style.setProperty('--half', s / 2 + 'px');
    crt.classList.toggle('off', s < 2);
  }

  // The buttons are pixel art like the rest of the game: a colored cap on a dark base, drawn up and pressed.
  const FACES = {
    left: { w: 46, h: 42, r: 9, bands: ['#6f8cf0', '#4a66d8', '#3450b8', '#263c94'], base: '#141f52', art: (g, x, y) => { g.save(); g.translate(46, 0); g.scale(-1, 1); arrow(g, x, y); g.restore(); } },
    right: { w: 46, h: 42, r: 9, bands: ['#6f8cf0', '#4a66d8', '#3450b8', '#263c94'], base: '#141f52', art: arrow },
    fire: { w: 52, h: 50, r: 23, bands: ['#ff8a6a', '#ee4a3c', '#cc2a28', '#a01a20'], base: '#4e0a12', art: (g, x, y) => word(g, 'KICK', x, y) },
    read: { w: 62, h: 30, r: 9, bands: ['#7be08a', '#3fb45a', '#2a9046', '#1c6c34'], base: '#0b3818', art: (g, x, y) => word(g, 'READ IT', x, y) },
  };
  const word = (g, s, x, y) => Font.draw(g, s, x, y - 4, '#ffffff', { bold: true, align: 'center', outline: '#05060f' });
  function arrow(g, x, y) {
    for (const [c, o] of [['#05060f', 2], ['#ffffff', 0]]) {
      g.fillStyle = c;
      for (let i = -o; i < 11 + o; i++) { const r = Math.max(1, Math.min(9 + o, 11 + o - i)); g.fillRect(x - 5 + i, y - r, 1, 2 * r); }
    }
  }
  function face(F, down) {
    const c = canvas(F.w, F.h), g = c.getContext('2d'), LIP = 5, top = down ? LIP - 1 : 0, ch = F.h - LIP;
    const blob = (y0, h, inset, color) => {               // a rounded box, one row at a time
      const r = Math.max(1, F.r - inset);
      for (let y = 0; y < h - 2 * inset; y++) {
        const e = Math.min(y, h - 2 * inset - 1 - y), k = e >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - e - .5) ** 2));
        g.fillStyle = typeof color === 'function' ? color(y / (h - 2 * inset)) : color;
        g.fillRect(inset + k, y0 + inset + y, F.w - 2 * (inset + k), 1);
      }
    };
    blob(LIP, ch, 0, '#05060f'); blob(LIP, ch, 2, F.base);
    blob(top, ch, 0, '#05060f'); blob(top, ch, 2, down ? F.bands[2] : F.bands[0]);
    blob(top, ch, 4, k => F.bands[Math.min(3, (down ? 1.4 : .9) + k * 2.6 | 0)]);
    F.art(g, F.w >> 1, top + (ch >> 1));
    return `url(${c.toDataURL()})`;
  }
  if (touch) for (const b of pad.querySelectorAll('button')) {
    const F = FACES[b.dataset.act];
    b.style.setProperty('--w', F.w); b.style.setProperty('--h', F.h); b.style.setProperty('--up', face(F, false)); b.style.setProperty('--down', face(F, true));
  }
  addEventListener('resize', fit); fit();

  const STOP = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Backspace']);
  addEventListener('keydown', e => {
    Sound.init();
    if (!e.repeat) { Input.hit.add(e.code); if (e.key.length === 1) Input.typed.push(e.key); Input.any = true; }
    Input.held.add(e.code);
    if (STOP.has(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => Input.held.delete(e.code));
  // Sound may only start on a finished tap or click, so those count as well as a finger going down.
  for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, () => Sound.init(), { capture: true, passive: true });
  addEventListener('blur', () => { Input.held.clear(); Input.vheld.clear(); });
  document.addEventListener('visibilitychange', () => { Sound.sleep(document.hidden); if (document.hidden && Game.scene === Play && !Play.demo && !['over', 'clear'].includes(Play.phase)) Options.show(); });
  cv.addEventListener('pointerdown', e => {
    Sound.init();
    const r = cv.getBoundingClientRect();
    Input.taps.push({ x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H });
    Input.any = true;
  });
  // A pointer over the gear in the corner shows it can be clicked.
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    cv.style.cursor = Options.gearAt((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H) ? 'pointer' : '';
  });
  // Which buttons are up: walking has the arrows and KICK; a question that's read aloud has READ IT, unless a tall
  // panel needs the room (tapping the question does the same). The rest of the game is taps on the screen.
  let shown = '';
  function padState() {
    const live = touch && Game.scene === Play && !Play.demo && !Options.open, E = Play.E;
    const walk = live && Play.phase === 'walk';
    const read = live && E && E.phase === 'quiz' && READ_ALOUD.includes(Play.grade) && (innerWidth < innerHeight || E.L.y + E.L.ph < H - 40);
    const now = walk ? 'left right fire' : read ? 'read' : '';
    if (now === shown) return;
    shown = now;
    for (const b of pad.querySelectorAll('button')) {
      const on = now.includes(b.dataset.act);
      b.classList.toggle('show', on);
      if (!on) { b.classList.remove('on'); Input.vheld.delete(b.dataset.act); }
    }
  }
  for (const b of document.querySelectorAll('#pad button')) {
    const act = b.dataset.act;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); Sound.init();
      Input.vheld.add(act); Input.vhit.add(act); Input.any = true;
      b.classList.add('on'); b.setPointerCapture(e.pointerId);
    });
    const up = () => { Input.vheld.delete(act); b.classList.remove('on'); };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
  }

  // Android's back button: pauses a game, closes Options, leaves the grade picker. False on the title screens.
  window.__back = () => {
    if (Options.open) Options.hide();
    else if (Game.scene === Play && !Play.demo) Options.show();
    else if (Game.scene === Select || Game.scene === Entry) Game.go(Attract, Game.scene === Entry ? 'scores' : 'title');
    else return false;
    return true;
  };

  const STEP = 1 / 60;
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(.1, (now - last) / 1000); last = now;
    let n = 0;
    while (acc >= STEP) {
      Game.update(STEP);
      acc -= STEP;
      if (n++ === 0) Input.endFrame();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    Game.draw(ctx);
    if (touch) padState();
    requestAnimationFrame(frame);
  }
  // The PixelLab atlas is an embedded image: wait for it, then build every sprite.
  Atlas.load().then(() => { buildArt(Game.parent); Game.start(); requestAnimationFrame(frame); });
  window.__game = { Game, Play, Attract, Select, Entry, Questions, Quiz, Input };
})();

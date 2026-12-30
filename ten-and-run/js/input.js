// Fingers, mouse and keys to commands. Owner: run thread. INPUT.take() -> the next command, each once, in order; INPUT.say({ ... }) puts one in (buttons of the ui).
// A swipe counts as soon as the finger has moved far enough, never at its end (Safari reports the wrong end). One swipe = one step, however long it is.
// The same finger counts again only after a clearly new movement: back the other way, off to the side, or on after a short stop.
const SWIPE = (say, width = () => 360) => { // pure: positions and times in, commands out; tested in test/run-input.cjs
  let f = null; const AGAIN = 1.35, REST = 8, STOP = 90;
  return {
    down(x, y, t, id) { f = { x, y, id, d: null, rx: x, ry: y, rt: t, x0: x, y0: y }; }, get id() { return f && f.id; }, drop() { f = null; },
    move(x, y, t) {
      if (!f) return; const far = clamp(width() * .062, 18, 30); if (Math.hypot(x - f.rx, y - f.ry) > REST) { f.rx = x; f.ry = y; f.rt = t; } else if (t - f.rt >= STOP && f.d) { f.d = null; f.x = x; f.y = y; f.again = 1; }
      const D = f.d; if (D) { const a = (x - f.x) * D[0] + (y - f.y) * D[1], b = Math.abs((x - f.x) * D[1]) + Math.abs((y - f.y) * D[0]); if (a >= 0 && a >= b) { f.x = x; f.y = y; return; } } // still the same swipe: the start point comes along
      const dx = x - f.x, dy = y - f.y, m = Math.max(Math.abs(dx), Math.abs(dy)), n = Math.min(Math.abs(dx), Math.abs(dy)), need = far * (f.d || f.again ? AGAIN : 1); if (m < need || (n > m * .8 && m < need * 1.6)) return; // too short, or neither across nor up: wait a little
      const d = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; if (f.d && d[0] === f.d[0] && d[1] === f.d[1]) { f.x = x; f.y = y; return; } f.d = d; f.moved = 1; f.x = x; f.y = y; say(d[0] ? { x: d[0] } : d[1] < 0 ? { up: 1 } : { down: 1 });
    },
    up() { const g = f; f = null; return g && !g.moved ? { x: g.x0, y: g.y0 } : null; }, // a tap, or nothing
  };
};
const INPUT = (() => {
  const Q = [], now = () => performance.now(), say = o => { if (Q.length > 5) Q.shift(); Q.push([now(), o]); }, el = () => document.getElementById('stage'), S = SWIPE(say, () => el().getBoundingClientRect().width);
  const lane = (px, r) => { try { const w = typeof GATELOOK !== 'undefined' && GATELOOK.split && GATELOOK.split(); if (w) return px < w[0] ? -1 : px > w[1] ? 1 : 0; if (typeof APP !== 'undefined' && APP.R && APP.R.S.phase === 'gate') { const z = APP.R.S.s - APP.R.S.gate.at, a = (V.where(-LANE / 2, 1.5, z)[0]) / r.width, b = (V.where(LANE / 2, 1.5, z)[0]) / r.width; if (a > .1 && b < .9 && b > a) return px < a ? -1 : px > b ? 1 : 0; } } catch (e) {} return px < .36 ? -1 : px > .64 ? 1 : 0; };
  const up = () => { const p = S.up(); if (p) { const r = el().getBoundingClientRect(), px = (p.x - r.left) / r.width; say({ tap: lane(px, r), tapX: px, tapY: (p.y - r.top) / r.height }); } };
  const on = () => {
    const E = document, droid = /Android/.test(navigator.userAgent), o = { passive: false }, ui = e => e.target.closest && e.target.closest('button,input,select,a,.scroll'), mine = e => [...e.changedTouches].find(t => t.identifier === S.id);
    E.addEventListener('touchstart', e => { if (ui(e)) return; e.preventDefault(); const t = e.changedTouches[0]; if (t.clientY > innerHeight - 22) return; S.down(t.clientX, t.clientY, e.timeStamp, t.identifier); }, o); // the very bottom belongs to the iPhone
    E.addEventListener('touchmove', e => { if (ui(e)) return; e.preventDefault(); const t = mine(e); if (t) S.move(t.clientX, t.clientY, e.timeStamp); }, o); E.addEventListener('touchend', e => { if (ui(e)) return; e.preventDefault(); const t = mine(e); if (t) { if (droid) S.move(t.clientX, t.clientY, e.timeStamp); up(); } }, o); E.addEventListener('touchcancel', S.drop); // Android drops the movement when a picture is late: there the end counts too (Safari reports the wrong end)
    E.addEventListener('mousedown', e => { if (!ui(e)) S.down(e.clientX, e.clientY, e.timeStamp, 'm'); }); E.addEventListener('mousemove', e => { if (S.id === 'm') S.move(e.clientX, e.clientY, e.timeStamp); }); E.addEventListener('mouseup', e => { if (S.id === 'm') { if (ui(e)) S.drop(); else up(); } }); E.addEventListener('contextmenu', e => e.preventDefault()); E.addEventListener('gesturestart', e => e.preventDefault());
    E.addEventListener('keydown', e => { if (e.repeat) return; const k = { ArrowLeft: { x: -1 }, a: { x: -1 }, ArrowRight: { x: 1 }, d: { x: 1 }, ArrowUp: { up: 1 }, w: { up: 1 }, ' ': { up: 1 }, ArrowDown: { down: 1 }, s: { down: 1 }, 1: { tap: -1, choose: 0 }, 2: { tap: 0, choose: 1 }, 3: { tap: 1, choose: 2 }, Shift: { move: 1 }, e: { pet: 1 } }[e.key]; if (k) { e.preventDefault(); say(k); } });
  };
  return { on, say, take() { while (Q.length) { const [t, o] = Q.shift(); if (now() - t < 350) return o; } return {}; }, peek: () => (Q.length ? Q[0][1] : {}) }; // what waited too long (pause, a screen in between) is forgotten
})();

// The way from one hour of the day into the next: at the start of a new region (and after second eleven in an endless run) the old sky stands across the road as a wall of clouds with a round opening. One sees the new place through it, runs through, and the light turns meanwhile.
// WAY.begin(from, s): from = id of the place behind us, s = where the wall stands. WORLD calls event, light (after its own) and draw
const WAY = (() => {
  const K = KIT, TIME = 2.6; let from = '', at = -1e9, t = 9, stars = []; const P = { bay: ['#dff1ff', '#ffffff', '#9cc4f0'], party: ['#ff9a6a', '#ffe0a0', '#a84a78'], cape: ['#f090a8', '#ffd2a8', '#7a4aa8'], arena: ['#5f86ee', '#c4e2ff', '#2c3a9e'], pop: ['#ff8a86', '#ffe2c4', '#a83068'], clock: ['#a884f0', '#f4d0ff', '#4a2a98'] };
  const LG = () => PLACE[from] && PLACE[from].light;
  // the wall, painted once for each place: sky from top to bottom, rolls of cloud in three tones around a hole
  const wall = id => V.paint('way_' + id, 1024, 1024, (c, w) => { const L = PLACE[id].light, [mid, light, dark] = P[id], m = w / 2, y = w * .56, r = w * .15; c.fillStyle = K.grad(c, 0, 0, 0, w, [[0, L.top], [.42, L.mid], [.62, L.low], [1, L.low]]); c.fillRect(0, 0, w, w); if (id !== 'bay') for (let i = 0; i < 140; i++) { c.globalAlpha = .3 + .7 * hash2(i, 1); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(hash2(i, 2) * w, hash2(i, 3) * w * .45, 1 + hash2(i, 4) * 2.4, 0, TAU); c.fill(); } c.globalAlpha = 1;
    const B = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 26; i++) { const a = (i + j * .5) / 26 * TAU, q = w * (.075 - j * .008) * (.75 + .6 * hash2(i, j + 5)), d = r + w * (.035 + (3 - j) * .055) + w * .02 * hash2(i, j + 9); B.push([m + Math.cos(a) * d * 1.05, y + Math.sin(a) * d, q]); }
    for (const [X, Y, q] of B) { c.fillStyle = dark; c.beginPath(); c.arc(X, Y + q * .12, q * 1.04, 0, TAU); c.fill(); c.save(); c.beginPath(); c.arc(X, Y, q, 0, TAU); c.clip(); c.fillStyle = mid; c.fillRect(X - q, Y - q, q * 2, q * 2); c.fillStyle = light; c.beginPath(); c.arc(X + (m - X) * .1, Y + (y - Y) * .1 - q * .16, q * .8, 0, TAU); c.fill(); c.restore(); }
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; c.moveTo(m, y); c.arc(m + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8, r * .27, 0, TAU); } c.arc(m, y, r * .86, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; });
  return {
    get on() { return t < TIME; },
    begin(id, s) { if (!PLACE[id]) return; from = id; at = s; t = 0; wall(id); },
    event(e, R, old) { const S = R.S; if (e.k === 'go') { t = 9; const i = S.region ? WORLD_ORDER.indexOf(S.world) : 0; if (i > 0 && (R.cfg.step || 1) === 1) WAY.begin(WORLD_ORDER[i - 1], S.s + 30); } else if (e.k === 'world' && PLACE[old] && old !== S.world) WAY.begin(old, S.s + 30); },
    light() { const A = LG(); if (!A) return; const B = V.lights(), k = 1 - smooth(.5, 2.1, t), o = {}; for (const n in A) if (n !== 'rays') { const b = B[n], a = typeof A[n] === 'string' ? rgb(A[n]) : n === 'sun' ? V3.norm(A[n]) : A[n]; o[n] = typeof a === 'number' ? lerp(b, a, k) : V3.lerp(b, a, k); } V.light(o); },
    draw(R, dt) { const S = R.S; if (t >= TIME) return; t += dt * (1 - V.frozen); const z = S.s - at, c = V.view(), y = 3.5; if (z > c.from[2] - .4) return; const size = 78, [mid, light] = P[from];
      V.board(0, y + size * .06, z, size, size, wall(from), {}); if (z > -60) { V.glow(0, y, z - .6, 9, light, (.35 + .2 * Math.sin(V.time * 5)) * smooth(-16, -30, z)); /* gone before the road cuts it off in sight */ const n = V.calm ? 6 : 22; for (let i = 0; i < n; i++) { const a = i / n * TAU + V.time * .5, d = 9.4 + Math.sin(V.time * 3 + i * 2) * .5; K.cross(Math.cos(a) * d, y + Math.sin(a) * d, z + .3, .9 * Math.abs(Math.sin(V.time * 2.4 + i)), '#ffffff', .95); } }
      // scraps of cloud fly past at the sides
      for (let i = 0; i < (V.calm ? 4 : 12); i++) { const u = (t * .9 + hash2(i, 1)) % 1, s = i % 2 ? 1 : -1, q = z + (u - .3) * 26; if (q > 3) continue; V.puff(s * (6 + hash2(i, 2) * 6), .5 + hash2(i, 3) * 8, q, 1.5 + hash2(i, 4) * 1.4, i % 3 ? light : mid, .9 * Math.sin(Math.PI * u), 'cloud', i); } },
  };
})();

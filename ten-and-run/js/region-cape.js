// Countdown Cape: UPSIDE DOWN and the race with Elle on two floors. Owner: run thread. No drawing.
// Under a ceiling there is no jumping: up means UP. Swipe up = you run on the ceiling, swipe down = back on the floor; three lanes times two floors, and again and again one floor is shut in all three. Up there the countdown runs a little slower (.7), but loose Ticks lie only below.
// S.own { f: 0 floor .. 1 ceiling (= S.flip), to: where to, u, uv: hop away from the ceiling, over: 1 while a ceiling is above }      S.y is the height of the feet: 6 on the ceiling, the body hangs below
// Things: ceil { s, len }: the ceiling road over all three lanes, 6 m high      everything with hang: 1 hangs from it (walls, low bars)      flipring { lane, s, y: 3 }: hangs half way; whoever flips right through it gets a second (take: 1)
// Events: flip { up: 1|0 }  flipring { o }  drop off the end of a ceiling: flip { up: 0, end: 1 }
const CEIL = 6, cover = (R, s = R.S.s) => R.S.objs.some(o => o.k === 'ceil' && s >= o.s && s <= o.s + o.len);
const UPSIDE = {
  begin(R) { const S = R.S, up = S.y > 3 && cover(R) ? 1 : 0; S.own = { f: up, to: up, u: 0, uv: 0, over: 0 }; S.flip = up; },
  turn(R, up, end) { const S = R.S, o = S.own; if (o.to === up) return; o.to = up; S.act = S.t; S.air = 0; S.vy = 0; S.roll = 0; S.slam = 0; S.buf = 0; S.guard = Math.max(S.guard, end ? .5 : .16); R.brave(up ? 'jump' : 'roll'); R.tell('flip', { up, end: end ? 1 : 0 }); },
  step(R) { const o = R.S.own; o.over = cover(R, R.S.s + 1) ? 1 : 0; },
  body(R, cmd, dt) {
    const S = R.S, o = S.own; if (!o) return false; const over = cover(R); if (!o.to && o.f <= 0) { if (!cmd.up || !over || S.wallrun) return false; UPSIDE.turn(R, 1); }
    else if (o.to && !over) UPSIDE.turn(R, 0, 1); else if (o.to && cmd.down) UPSIDE.turn(R, 0); else if (!o.to && cmd.up && over) UPSIDE.turn(R, 1); else if (o.to && cmd.up && o.f > .9 && o.u < .1) { o.uv = R.T.jump; S.act = S.t; R.brave('jump'); R.tell('jump'); }
    if (cmd.x) R.side(cmd.x); const d = S.lane * LANE - S.x, k = Math.max(Math.abs(d) * 15, 8) * dt, w = clamp(d, -k, k); S.vx = w / dt; S.x += w; S.bump = Math.abs(S.bump) < .05 ? 0 : S.bump * (1 - 12 * dt);
    o.f = clamp(o.f + (o.to ? dt : -dt) / .3, 0, 1); S.flip = o.f; if (o.to && o.f >= 1) { o.uv -= R.T.grav * dt; o.u = Math.max(0, o.u + o.uv * dt); if (!o.u) o.uv = 0; } else o.u = Math.max(0, o.u - 8 * dt);
    S.y = Math.max(0, CEIL * smooth(0, 1, o.f) - o.u); S.air = o.f > .02 && o.f < .98 ? 1 : 0; S.roll = 0; S.vy = 0; S.grind = 0; if (o.f <= 0) { S.y = 0; S.air = 0; R.tell('land', { v: 7 }); } else if (o.f >= 1 && !o.up) { o.up = 1; R.tell('land', { v: 6 }); } if (o.f < .9) o.up = 0; return true;
  },
  rate: R => (R.S.own && R.S.own.f > .5 ? .7 : 1), rest(R) { R.S.flip = 0; },
  take(R, o) { if (o.k === 'flipring') { R.S.fastT = .8; R.gain(1, o); R.charge(.2); R.tell('flipring', { o }); } },
};
const hang = (R, k, l, s) => R.add(k, l, s, { y: CEIL - SOLID[k][1], hang: 1 });
const shutRow = (R, up, s, list) => list.forEach((k, i) => { if (k) (up ? hang(R, k, i - 1, s) : R.add(k, i - 1, s)); });
// one ceiling from a to b. The safe way starts on the floor; every few rows the floor it is on is shut in all three lanes and it has to change
const deck = (R, a, b, o = {}) => {
  const v = R.base(), Y = up => (up ? CEIL - .8 : .8); R.add('ceil', 0, a, { len: b - a }); let l = o.l || 0, up = 0, rows = 0, s = a + v * 1.05;
  while (s < b - v * .55) {
    const last = s + R.room(1.02) > b - v * .55, shut = rows % (o.every || 3) === 0 && !(last && !up);
    if (shut) { const m = v * .52; way(R, s - m - 1, l, Y(up)); if (o.rings && chance(R, .75)) R.add('flipring', l, s - m + v * .15, { y: 3, take: 1 }); else R.add('gem', l, s - m + v * .15, { y: 3 }); shutRow(R, up, s, up ? ['wall', 'wall', 'wall'] : [0, 0, 0].map(() => R.pick(['wall', 'crack', 'wall']))); up = 1 - up; way(R, s - m + v * .3, l, Y(up)); way(R, s + 2, l, Y(up)); if (up && o.void && s + v < b - v * .6) { for (const q of [-1, 0, 1]) R.add('gap', q, s + 4, { len: v * .7 }); } }
    else { const f = step1(R, l, .8), bad = [-1, 0, 1].filter(q => q !== f); shutRow(R, up, s, [-1, 0, 1].map(q => (q === f ? null : R.pick(up ? ['wall', 'low', 'wall'] : ['wall', 'low', 'high'])))); if (up && o.hop && chance(R, .55)) { for (const q of [-1, 0, 1]) hang(R, 'low', q, s + v * .5); way(R, s + v * .5 - 2.6, f, Y(1)); way(R, s + v * .5, f, 3.9); way(R, s + v * .5 + 2.6, f, Y(1)); }
      way(R, s - 2, f, Y(up)); way(R, s + 2, f, Y(up)); if (chance(R, .7)) { const z = R.pick(bad); shutRow(R, 1 - up, s, [-1, 0, 1].map(q => (q === z ? 'wall' : null))); } l = f; }
    if (up && !o.void) lure(R, R.int(3) - 1, s + v * .3, .8, .6); else if (!up) lure(R, other(R, l), s + v * .35, .8, .45); rows++; s += R.room(shut ? 1.12 : 1.02);
  }
  if (up) way(R, b - 1, l, Y(1)); way(R, b + v * .3, l); return l;
};
TENS.ceiling = { id: 'ceiling', name: 'Upside Down', say: 'Swipe up: run on the ceiling!', pic: 'flip', hidden: 1, own: 1, long: 1.2, start: UPSIDE.begin, step: UPSIDE.step, body: UPSIDE.body, rate: UPSIDE.rate, rest: UPSIDE.rest, take: UPSIDE.take,
  build(R, a, b) { const v = R.base(), n = R.S.step, e = b - v * .75; if (n >= 5) { const m = lerp(a, e, .5), l = deck(R, a - v * .3, m - v * .2, { every: 2, rings: 1, void: 1, hop: 1 }); deck(R, m + v * .25, e, { every: 3, rings: 1, void: 1, hop: 1, l }); } else deck(R, a - v * .3, e, { every: n === 1 ? 3 : 2, rings: n >= 3, void: n >= 3 }); } };
TENS.race2 = { ...TENS.ceiling, id: 'race2', name: 'Race Elle', say: 'One up, one down. Catch her!', race: 1, long: 1, build(R, a, b) { deck(R, a - R.base() * .3, b - R.base() * .3, { every: 2, rings: 1, void: 1 }); } };
// Elle takes the other floor whenever there are two
REGIONS.cape = { ...REGIONS.cape, late: { own: [4.2, 2], end: [3.4, 1] }, ending: { ...ELLERACE, len: R => R.base() * lerp(10.4, 6, R.flaw()), always(R, dt) {
  const S = R.S, q = S.rival; if (!q) return; for (const e of R.out) if (e.k === 'flipring') q.aim -= 1; if (q.home === undefined) { q.home = 0; q.flip = 0; }
  q.other = S.phase === 'run' && S.own && !S.own.to && cover(R, q.s + 2) && cover(R, q.s) ? 1 : 0; q.y = q.home; ELLERACE.always(R, dt); q.home = q.y; q.flip = clamp(q.flip + (q.other ? dt : -dt) / .32, 0, 1); q.y = lerp(q.home, CEIL - q.home, smooth(0, 1, q.flip)); if (q.flip > .05 && q.pose !== 'look' && q.pose !== 'trip') q.pose = q.act = q.flip < .95 ? 'jump' : 'ceiling';
} } };

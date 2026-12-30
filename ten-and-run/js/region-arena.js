// Champion Arena: JUMP SHOT, and Captain Catch at the end. Owner: math thread. Rules only, no drawing: same seed, same run. Interface: docs/regions.md
// You carry a ball. Be in the air in the lane of a hoop (up to .95 s before it) and you throw: every basket is a second back. The ball drops through the net and lies on the road ahead. A defender takes it when you run into him upright; roll and you slip through his legs. There are no loose Ticks here.
// S.own = { ball 1|0, fly (seconds until the thrown ball is in), of (length of that flight), hs, hl (hoop it flies to), worth, row (baskets in a row), n (baskets) }
// Things: hoop { lane, s, y, gold (two seconds), used (thrown at), vl (swings from lane to lane), big } bball { lane, s } guard { lane, s, vl, beat (has just lost or won) }
// Step 1 begins with empty hands: the ball lies on the road, you pick it up, then comes a free hoop. No thief before that is understood (CALM seconds).
// LAST SHOT: after the last right answer the clock stands still and one large hoop stands over the road: jump, from any lane. Missed: the next one comes and forgives more. TENS.lastshot; hoop { last: how far away a jump still counts }, S.own.hit 1 when the ball is in
// Told: ball  shot { o, dunk }  basket { n in a row, o, gold, dunk }  miss { o }  steal { o }     The ending: S.rival = { id 'catch', s, x, lane, y, act: sit | swat | sad | cheer }, S.ending.d = { shots, act, t, miss (large hoops missed), p (the last answer) }
// He only falls to somebody who did something: who never swipes on his road (S.ending.blind, run.js) has the last ball snatched, S.ending.lost = 1. The region is finished all the same
{
  const REACH = .95, level = R => (R.S.step >= 5 ? 2 : R.S.step >= 3 ? 1 : 0), room = (R, s, l) => !R.S.objs.some(o => !o.gone && o.h1 !== undefined && Math.abs(o.lane - l) < .6 && o.s < s + 4 && o.s + o.len > s - 6);
  const loose = (R, l, s) => { const S = R.S, end = S.gate ? S.gate.at - FREEZE - 3 : 1e9; if (s > end) return; const L = [l, ...[0, -1, 1].filter(q => q !== l)], f = L.find(q => room(R, s, q)); R.add('bball', f === undefined ? l : f, s, { y: .5, tmp: 1 }); };
  const patient = R => [1, .92, .84][Math.min(2, R.S.leg.mercy || 0)]; // from the second try of a ten on the clock waits a little
  // Ten seconds are to be felt (as in the party): whoever reached the last gate with more than two seconds gets a longer road now, step 5 and the ending; half of it after one lost rewind, nothing after two
  const felt = (R, n, most, each = .1) => 1 + clamp(((n || 0) - 2) * each, 0, most) * clamp((R.S.rewinds - 1) / 2, 0, 1);
  const CALM = R => (R.S.step === 1 ? 5.5 : 2.5), thief = (R, l, s, o) => (s - R.S.s > R.base() * CALM(R) ? R.add('guard', l, s, o) : R.add('low', l, s));
  const start = R => { R.S.own = { hit: 0, ball: R.S.step === 1 ? 0 : 1, fly: 0, of: 0, hs: 0, hl: 0, worth: 1, dunk: 0, row: 0, n: 0 }; };
  const step = (R, dt) => { const S = R.S, O = S.own; if (!O) return; const v = R.base(), reach = 1 + S.v * dt;
    for (const o of S.objs) { if (o.gone || o.s > S.s + 40 || o.s < S.s - 4) continue; const d = o.s - S.s, dx = Math.abs(o.lane * LANE - S.x);
      if (o.k === 'bball') { if (!O.ball && !O.fly && Math.abs(d) < reach && dx < 1.2 && S.y < 2.2) { o.gone = 1; O.ball = 1; R.tell('ball', { o }); } else if (d < -1 && !o.told && !O.ball && !O.fly) { o.told = 1; if (!S.objs.some(q => q.k === 'bball' && !q.gone && q.s > S.s)) loose(R, S.lane, S.s + v * 1.2); /* missed: another one comes, nobody runs long without a ball */ } }
      else if (o.k === 'hoop') { if (O.ball && !o.used && S.air && S.y > .45 && d > 1 && d < v * REACH * (o.last || 1) && (o.last || Math.abs(o.lane - S.lane) < .6)) { o.used = 1; O.ball = 0; O.fly = O.of = clamp(d / v * .8, .2, .55) + (o.last ? .25 : 0); O.hs = o.s; O.hl = o.lane; O.worth = o.gold ? 2 : 1; O.dunk = o.big ? 1 : 0; R.tell('shot', { o, dunk: O.dunk }); } else if (!o.used && !o.told && d < -1) { o.told = 1; if (O.ball) { O.row = 0; R.tell('miss', { o }); } } }
      else if (o.k === 'guard' && Math.abs(d) < reach * .8 && dx < 1 && !o.done && !S.wallrun) { if (S.burst > 0 || (S.power && S.power.smash)) { o.done = 1; R.smash(o); } else if (S.roll > 0 && !S.slam || S.y > 2.1) { o.done = 1; R.nearly(o, 'roll'); } else if (O.ball && S.guard <= 0) { o.done = o.beat = 1; O.ball = 0; O.row = 0; S.bump = o.lane >= S.lane ? -.6 : .6; R.tell('steal', { o }); loose(R, S.lane, S.s + v * 1.25); } } }
    if (O.fly > 0) { O.fly -= dt; if (O.fly <= 0 && S.leg.kind === 'lastshot') { O.fly = 0; O.hit = 1; } else if (O.fly <= 0) { O.fly = 0; O.n++; O.row++; const o = { lane: O.hl, s: O.hs, y: O.dunk ? 4.6 : 3 }; R.gain(O.worth, o); R.cash(1 + Math.min(O.row, 5)); R.tell('basket', { n: O.row, o, gold: O.worth > 1 ? 1 : 0, dunk: O.dunk }); loose(R, clamp(Math.round(O.hl), -1, 1), Math.max(O.hs + v * .3, S.s + v * .6)); } } };
  // what somebody who wants baskets does now (for bot.js): a command or null
  const wish = R => { const S = R.S, O = S.own; if (!O || S.wallrun) return null; const v = R.base(), to = l => (l !== S.lane ? { x: Math.sign(l - S.lane) } : null), near = (k, d) => S.objs.filter(o => o.k === k && !o.gone && !o.used && !o.done && o.s > S.s + 1.5 && o.s < S.s + v * d).sort((a, b) => a.s - b.s)[0], g = near('guard', .55), h = near('hoop', 1.7), b = near('bball', 1.6);
    if (O.ball && h) { if ((h.last || Math.abs(h.lane - S.lane) < .5) && h.s - S.s < v * .85) return S.air ? null : { up: 1 }; if (!h.last && Math.abs(h.lane - S.lane) >= .5) return to(clamp(Math.round(h.lane), -1, 1)); } if (O.ball && g && Math.abs(g.lane - S.lane) < .5 && !S.air && S.roll <= 0 && g.s - S.s < v * .3) return { down: 1 }; if (!O.ball && b) return to(b.lane); return null; };

  // --- one play: things to get past at s, a hoop behind them. The coin line leads into its lane and up
  const arc = (R, s, l) => { const v = R.base(); way(R, s - v * .3, l); way(R, s, l, 2.2); way(R, s + v * .3, l); };
  const PLAY = {
    open(R, s, l) { const f = step1(R, l), q = other(R, f), z = -f - q || 0, v = R.base(); R.add('wall', z, s); if (chance(R, .5)) R.add('low', q, s); else thief(R, q, s); if (chance(R, .45)) R.add('low', f, s); R.add('hoop', f, s + v * .55, { y: 3 }); arc(R, s, f); return f; },
    hurdles(R, s, l) { const v = R.base(), f = step1(R, l, .6); row(R, s, ['low', 'low', 'low']); R.add('hoop', f, s + v * .5, { y: 3 }); arc(R, s, f); return f; },
    guards(R, s, l) { const v = R.base(), f = step1(R, l); for (const q of [-1, 0, 1]) if (q !== f) thief(R, q, s); R.add('hoop', f, s + v * .6, { y: 3 }); arc(R, s + v * .1, f); return f; },
    swing(R, s, l) { const v = R.base(), f = step1(R, l), q = other(R, f); R.add('wall', q, s); R.add('hoop', f, s + v * .7, { y: 3, vl: R.pick([-1, 1]) * lerp(.55, .8, R.hard()) }); way(R, s - 2, f); way(R, s + 3, f); return f; },
    gold(R, s, l) { const v = R.base(), f = step1(R, l), q = other(R, f), z = -f - q || 0; thief(R, q, s + v * .1); R.add('hoop', q, s + v * .6, { y: 3, gold: 1 }); R.add('wall', z, s); R.add('hoop', f, s + v * .6, { y: 3 }); arc(R, s + v * .1, f); return f; },
    press(R, s, l) { const v = R.base(), f = step1(R, l); thief(R, other(R, f), s, { vl: R.pick([-1, 1]) * lerp(.7, 1.1, R.hard()) }); R.add('hoop', f, s + v * .65, { y: 3 }); way(R, s, f); way(R, s + v * .4, f, 2.2); way(R, s + v * .7, f); return f; },
  };
  const SETS = [['open', 'hurdles', 'open', 'guards'], ['swing', 'open', 'guards', 'swing', 'hurdles'], ['gold', 'press', 'swing', 'hurdles', 'gold']];
  const plays = (R, a, b, set, k) => { let l = 0, i = R.int(set.length), v = R.base(); for (let s = a + v * .35; s < b - v; s += v * .75 + R.room(k), i++) l = PLAY[set[i % set.length]](R, s, l); return l; };
  TENS.shot = { id: 'shot', name: 'Jump Shot', say: 'Jump at the hoop!', pic: 'hoop', hidden: 1, own: 1, long: R => [1.1, 1.16, 1.22][level(R)] * (level(R) > 1 ? felt(R, R.S.brought, .3) : 1), rate: patient, start, step, wish, build(R, a, b) { if (R.S.step === 1) { const v = R.base(), s = R.S.s + v * 1.4; for (const q of [-1, 0, 1]) R.add('bball', q, s, { y: .5 }); way(R, s + 2, 0); R.add('hoop', 0, s + v * 1.6, { y: 3 }); arc(R, s + v * 1.05, 0); a = Math.max(a, s + v * 1.75); } plays(R, a, b, SETS[level(R)], .5); },
    finale(R, a, b) { for (const q of [-1, 0, 1]) R.add('bball', q, a - 1, { y: .5 }); const s = a + 4, d = leap(R, s, 15.5); for (const q of [-1, 0, 1]) R.add('hoop', q, s + d * .7, { y: 5, big: 1 }); } }; // from the trampoline: a slam dunk for everybody
  // the road to Captain Catch: he throws balls down on it, two hoops give seconds back
  TENS.catch = { id: 'catch', name: 'Captain Catch', say: 'Three shots past the big cat!', pic: 'hoop', hidden: 1, rate: patient, start, step, wish, build(R, a, b) { const v = R.base(); let l = 0, i = 0; for (let s = a + v * .3; s < b - v * .6; i++) { if (i % 2) { l = PLAY.open(R, s, l); s += v * .75 + R.room(.45); } else { const f = step1(R, l); for (const q of [-1, 0, 1]) if (q !== f) R.add('drop', q, s, { y: 0, fall: .62, cat: 1 }); way(R, s - 2, f); way(R, s + 2, f); l = f; s += R.room(.7); } } way(R, b - 1, l); /* coins up to the gate: never an empty road */ } };

  // the last shot: no clock, no hurry, one large hoop after the other until the ball is in
  const big = (R, s) => { const E = R.S.ending, m = E && E.d ? E.d.miss || 0 : 0; R.add('hoop', 0, s, { y: 3.3, big: 1, last: m < 3 ? 1.15 + m * .3 : 9 }); };
  TENS.lastshot = { id: 'lastshot', name: 'Last Shot', say: 'Jump! Throw the last ball!', pic: 'hoop', hidden: 1, start(R) { start(R); R.S.own.ball = 1; }, step, wish, rate: () => 0, speed: R => (R.S.air || R.S.own.fly > 0 ? .5 : .8), build(R, a, b) { const v = R.base(); way(R, a, 0); way(R, b, 0); big(R, R.S.s + v * 2.6); } };

  const act = (E, a, t) => { E.d.act = a; E.d.t = t; };
  REGIONS.arena = { ...REGIONS.arena, ending: {
    start(R, E) { E.d = { shots: 0, act: 'sit', t: 0, miss: 0, p: null }; R.S.rival = { id: 'catch', s: R.S.s + 34, x: 0, lane: 0, y: 0, act: 'sit' }; },
    always(R, dt) { const S = R.S, E = S.ending, Q = S.rival; if (!E || !Q) return; E.d.t = Math.max(0, E.d.t - dt); if (!E.d.t) act(E, E.won ? 'cheer' : 'sit', 0); const n = S.phase === 'run' && S.objs.filter(o => o.cat && !o.gone && o.s > S.s && o.s < S.s + 45).sort((p, q) => p.s - q.s)[0]; const H = S.phase === 'run' && S.leg.kind === 'lastshot' && S.objs.find(o => o.last && !o.gone && o.s > S.s - 1), d = H ? H.s - S.s : 0; /* he guards the large hoop and steps aside when you come */ GATES.foe(R, dt, H ? d + 2 : 28, H ? (d < 11 ? (S.lane === 1 ? -1 : 1) : 0) : n ? n.lane : 0, H ? 4 : 9); Q.act = (n || H) && !E.d.t ? 'swat' : E.d.act; },
    len: R => R.base() * 5.5 * felt(R, R.S.left, .75, .16) + 12,
    strike(R, E, h) { if (h.last) return act(E, 'swat', 1.2); E.d.shots++; act(E, 'sad', 1.4); const o = { lane: h.lane.lane || R.S.lane, s: R.S.s + 14, y: 4 }; R.tell('shot', { o, boss: 1, dunk: 0 }); R.tell('basket', { n: E.d.shots, o, boss: 1, dunk: 0 }); },
    last(R, E, p, lead) { E.d.p = p; R.newTen('lastshot', lead, R.base() * 40); R.S.gate = { at: 1e9, p: null, tries: 0 }; E.s0 = R.S.s + lead; E.s1 = E.s0 + R.base() * 3; },
    step(R, dt, E) { const S = R.S, O = S.own; if (S.leg.kind !== 'lastshot' || !O || E.won) return; const end = o => { if (E.lost) R.tell('miss', { o, boss: 1 }); else { E.d.shots++; R.tell('basket', { n: E.d.shots, o, boss: 1, dunk: 1, gold: 1 }); } act(E, 'cheer', 1.4); GATES.win(R, E.d.p); }, spot = { lane: 0, s: S.s + 8, y: 3.3 };
      if (O.hit) return end(spot); if (O.fly > 0 || S.objs.some(o => o.last && !o.gone && !o.used && o.s > S.s - 1.2)) return; E.d.miss++; act(E, 'swat', 1.4);
      if (E.blind && E.d.miss > 2) { E.lost = 1; return end(spot); } /* who never swipes at all: he keeps the ball, the region is done all the same */ if (E.d.miss > 6) return end(spot); /* nobody hangs here: he lets the ball in himself */ big(R, S.s + R.base() * 2.1); },
    wrong(R, E, h) { act(E, 'swat', 1.6); },
    done(R, E) { return E.lost ? 'won' : 'done'; }, // said from his side, as Elle does
  } };
}

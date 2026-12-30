// Cake Street: FREEZE DANCE, and Sir Surprise at the end. Owner: party thread. Rules only, no drawing: same seed, same run. Interface: docs/regions.md, section "Party"
// What the thumb does here and nowhere else: it strikes a pose on the last beat and then LETS GO until the music comes back.
// Three dances in every ten: at 8, about 5, and on the last floor before the gate; the music always stops on a full second. Three or four beats before (.45 s each) a tile lights up ahead: the runner arrives on it exactly when the music stops. Then he stands, the clock stands, cakes land on the dark lanes. Nobody touches anything until the music is back: one second back.
// Whoever swipes on the last beat (any way that ends in the light: hop in, jump, roll) freezes in that pose, in the air too: coins and a charge on top, on the last floor a second more. A touch in the silence only wobbles: no second, nothing lost.
// Step 1: one lane beside you, cakes only splash. Step 3: the light hops one lane on the last beat, an arrow shows it from the start: hop with it. Step 5: cakes all the way, and on the last floor it hops twice.
{
  const BEAT = .45, LAND = .38, LATE = .13, HARD = { low: 1, high: 1, wall: 1, crack: 1, cart: 1, cross: 1, drop: 1 };
  const level = R => (R.S.region && R.S.step >= 5 ? 2 : R.S.step >= 3 ? 1 : 0), again = R => (R.S.leg.mercy || 0) + Math.max(0, (R.cfg.tries || 1) - 1), near = l => [-1, 0, 1].filter(q => Math.abs(q - l) === 1), one = (l, u) => l[Math.floor(u * l.length) % l.length];
  // again: how often this road was begun again. Each time the clock runs 8 % slower, and cakes only splash: nobody is ever stuck
  // Ten seconds are to be felt: whoever reached the last gate with more than two seconds gets a longer road now (a tenth for each second, in the ending a sixth; not in step 3: behind it stands the golden door, which asks for five seconds), whoever just made it, or has used up rewinds, does not. So it gets tight for the quick ones and nobody is worn out
  const felt = (R, n, most, each = .1) => 1 + clamp(((n || 0) - 2) * each, 0, most) * clamp((R.S.rewinds - 1) / 2, 0, 1);
  const light = (O, l) => { for (let i = 0; i < 3; i++) O.lit[i] = i - 1 === l ? 1 : 0; };
  const start = R => { const S = R.S, P = S.leg.floors || [], v = R.base(); let n = 0; while (n < P.length && S.s > P[n] - v * BEAT * 3 + 1) n++; S.pose = null; // floors: where the music is to stop
    S.own = { on: 0, t: 0, of: 0, hold: 0, lit: [0, 0, 0], dir: 0, left: 0, plan: [], lane: 9, at: 0, next: n, no: n, last: 0, ok: 0, moved: 0, beat: 0, pose: 0, air: 0, cmd: 0, ct: -9, n: 0 }; };
  // the lane of the light, beat by beat. It never ends where you are now: whoever does nothing is never right
  const steps = (R, from, k, no) => { const u = R.S.leg.dice[no % 4], w = R.S.leg.dice[(no + 1) % 4]; if (k === 0) return Array(no ? 4 : 3).fill(one(near(from), u)); const to = one([-1, 0, 1].filter(q => q !== from), u), a = one(near(to), w); if (k === 1 || no < 2 || R.S.leg.kind !== 'freeze') return no ? [a, a, a, to] : [a, a, to]; const b = one(near(a), u * 7 % 1); return [b, b, a, to]; };
  const ahead = O => { const P = O.plan.slice(O.plan.length - O.left), next = P.find(l => l !== P[0]); O.dir = next === undefined ? 0 : Math.sign(next - P[0]); if (O.lane === 9 && P.filter((l, i) => i && l !== P[i - 1]).length < 2) O.lane = P[P.length - 1]; return O.lane !== 9 && !O.baked; };
  // from now on it is certain where the light will be: cakes are on their way to the other two lanes
  const bake = (R, O) => { O.baked = 1; for (const l of [-1, 0, 1]) if (l !== O.lane) for (let i = 0; i < 3; i++) R.add('cake', l, O.at + .6 + i * 3.2, { land: LAND + i * .07, tmp: 1 }); };
  const begin = (R, O, last) => { const S = R.S, v = R.base(), L = S.leg, k = level(R); O.plan = steps(R, S.lane, k, O.no); O.left = O.plan.length; O.t = O.of = O.left * BEAT; { const go = (L.floors[O.next] - S.s) / v; let n = Math.round(S.clock - go); while (S.clock - n < O.t - .1) n--; O.t = O.of = S.clock - n; } // the music always stops on a full second
    O.on = 1; O.last = last; O.at = S.s + v * O.t; O.hold = [.8, .95, .7, 1.1][k ? Math.floor(L.dice[(O.no + 2) % 4] * 4) : 0]; O.ok = O.moved = O.beat = O.pose = O.air = 0; O.lane = 9; O.baked = 0; light(O, O.plan[0]); const sure = ahead(O);
    const end = O.at + v * (last ? 9 : .95), off = S.objs.filter(o => !o.gone && o.s < end && (HARD[o.k] ? o.s > S.s + v * .45 : o.k === 'coin' && !o.pay && o.s > S.s + 2 && o.s < O.at + 3)); for (const o of off) o.gone = 1; // the dance floor is free
    R.tell('floor', { s: O.at, last }); R.tell('lit', { n: 1, lane: O.plan[0], left: O.left }); for (let s = S.s + v * .5; s < O.at + 2; s += 2.3) { const b = Math.ceil((O.at - s) / v / BEAT), l = O.plan[clamp(O.plan.length - b, 0, O.plan.length - 1)]; R.add('coin', l, s, { y: .8, tmp: 1 }); }
    if (last && L.jump) { const s = O.at + v * .4 + 1.5, d = flight(R, 12); for (const q of [-1, 0, 1]) { R.add('bounce', q, s, { len: 1.6, v: 12, tmp: 1 }); for (let i = 1; i < 6; i++) R.add(i === 3 ? 'gem' : 'coin', q, s + d * i / 6, { y: 4 * (i / 6) * (1 - i / 6) * 3.1 + .9, tmp: 1 }); } } // the music throws you up when it comes back
    if (sure) bake(R, O); };
  const splat = (R, O) => { const S = R.S; O.ok = 2; if (level(R) < 1 || again(R) > 0) { S.trip = 1; R.tell('splat', { lane: S.lane, soft: 1 }); } else { R.tell('splat', { lane: S.lane, soft: 0 }); R.hit({ k: 'cake', lane: S.lane, s: S.s, y: 0 }); } };
  const reward = (R, O) => { const S = R.S; O.n++; const n = 1 + (O.beat && O.last ? 1 : 0); R.gain(n, { lane: S.lane, s: S.s, y: 1.6 }); R.cash(3 * O.n + (O.beat ? 10 : 0)); R.charge(O.beat ? .35 : .15); R.tell('pose', { n: O.n, beat: O.beat, pose: O.pose, last: O.last }); };
  const step = (R, dt) => { const S = R.S, O = S.own, L = S.leg; if (!O) return; const v = R.base();
    if (level(R) && !L.hop && L.t > .25 && L.kind === 'freeze') { L.hop = 1; R.tell('surprise', { id: 'hop', name: 'Hop with the light' }); }
    if (O.on === 0) { const P = L.floors || [], W = BEAT * (O.no ? 4 : 3); if (O.next < P.length && S.s >= P[O.next] - v * (W + (O.no ? .5 : 0))) { if (S.clock > W + .6) begin(R, O, O.next === P.length - 1 ? 1 : 0); O.next++; } return; }
    O.t -= dt * (O.on === 1 ? R.rate() || 1 : 1);
    if (O.on === 1) { const left = clamp(Math.ceil(O.t / BEAT - 1e-6), 0, O.plan.length); if (left < O.left && left > 0) { const was = O.plan[O.plan.length - O.left]; O.left = left; const l = O.plan[O.plan.length - left]; const sure = ahead(O); R.tell('dance', { left }); if (l !== was) { light(O, l); R.tell('lit', { n: 2, lane: l, left }); } if (sure) bake(R, O); }
      if (O.t > 0) return; O.on = 2; O.t = O.hold; O.left = 0; if (S.wallrun) R.endWall(); S.burst = 0; S.stomp = 0; S.roll = 0; O.air = S.y > .5 && !S.slam ? 1 : 0; S.pose = 'freeze'; O.pose = S.t - O.ct < BEAT + .12 ? O.cmd : 0; R.tell('hush', { on: 1, hold: O.hold, pose: O.pose }); return; }
    S.v = Math.max(0, S.v - 75 * dt); const gone = O.hold - O.t; if (!O.beat && O.pose && O.lit[S.lane + 1] && gone < LATE + dt * 2) O.beat = 1; if (!O.ok && gone > LAND) { if (O.lit[S.lane + 1]) O.ok = 1; else splat(R, O); }
    if (O.t > 0) return; S.pose = null; O.on = 0; O.no++; O.air = 0; light(O, 9); R.tell('hush', { on: 0 }); S.v = Math.max(S.v, v * (O.ok === 1 ? 1.25 : .8)); if (O.ok === 1) S.fastT = Math.max(S.fastT, .5); if (O.ok === 1 && !O.moved) reward(R, O); };
  const kind = { hidden: 1, own: 1, start, step, rate: R => (R.S.own && R.S.own.on === 2 ? 0 : 1 - .08 * Math.min(3, again(R))), rest(R) { const O = R.S.own; O.on = 0; O.dir = 0; light(O, 9); },
    speed(R) { const S = R.S, O = S.own; if (O.on === 2) return 0; if (O.on !== 1) return 1; return clamp((O.at - S.s) / Math.max(.12, O.t) / R.base(), .7, 1.35) / (S.fastT > 0 ? 1.3 : 1) / (S.burst > 0 ? 1.9 : 1); }, // you always arrive on the tile together with the beat
    body(R, cmd, dt) { const S = R.S, O = S.own; if (cmd.x || cmd.up || cmd.down) { const c = cmd.x < 0 ? 1 : cmd.x > 0 ? 2 : cmd.up ? 3 : 4; if (O.on === 2 && O.hold - O.t > LATE) { if (!O.moved) R.tell('wobble', { lane: S.lane }); O.moved = 1; O.air = 0; } else { O.cmd = c; O.ct = S.t; if (O.on === 2) O.pose = c; } }
      if (O.on !== 2 || !O.air) return false; if (cmd.x) R.side(cmd.x); const d = S.lane * LANE - S.x, k = Math.max(Math.abs(d) * 15, 8) * dt; S.x += clamp(d, -k, k); S.vy = 0; S.air = 1; return true; }, // a jump freezes in the air
    trouble(R) { const O = R.S.own; return O && ((!O.lit[R.S.lane + 1] && (O.on === 1 && O.t < .8 || O.on === 2 && !O.ok)) || O.on === 2 && O.moved) ? 1 : 0; },
    wish(R) { const S = R.S, O = S.own; return O && O.on === 1 && !O.dir && O.t < .36 && O.lit[S.lane + 1] && S.t - O.ct > .4 && !S.air && S.roll <= 0 ? (S.leg.dice[O.no % 4] < .6 ? { up: 1 } : { down: 1 }) : null; } };
  const plan = (R, floors, jump) => { const L = R.S.leg; L.floors = floors; L.jump = jump; L.dice = [R.rand(), R.rand(), R.rand(), R.rand()]; };
  // The road between the dances: only one or two rows, the dance floors clear their own place anyway. 
  const between = (R, a, b, set, k) => { if (b - a > 10) mix(R, a, b, k, set); };
  TENS.freeze = { ...kind, id: 'freeze', name: 'Freeze Dance', say: 'Music stops? Onto the light, hold still!', pic: 'note', long: R => [1.18, 1.2, 1.22][level(R)] * (level(R) > 1 ? felt(R, R.S.brought, .3) : 1),
    build(R, a, b) { const S = R.S, v = R.base(), end = S.leg.s1 - FREEZE - 1, last = end - v * 2.05, one = S.s + v * 2, two = lerp(one, last, .53), set = ['gap', 'gap', 'hop', 'duck']; plan(R, [one, two, last], 1); between(R, one + v * .85, two - v * 1.35, set, .8); between(R, two + v * 1.05, last - v * 1.35, set, .8); way(R, end - 4, 0); }, finale() {} };
  // the road behind Sir Surprise: he stands in the light himself. Take it from him, stand like a statue, and he drops presents
  TENS.gift = { ...kind, id: 'gift', name: 'Sir Surprise', say: 'He hogs the light. Take it!', pic: 'note', build(R, a, b) { const S = R.S, v = R.base(), last = b - v * 1.5; plan(R, [S.s + v * 2, last], 0); between(R, S.s + v * 2.85, last - v * 1.35, ['gap', 'hop', 'gap', 'duck'], .8); way(R, b - 4, 0); } };

  // S.rival { id 'surprise', s, x, lane, y, act }   act: strut (runs ahead) | hog (stands in the light) | freeze (statue) | caked (the cake was his) | shocked (a ribbon is off) | laugh (wrong answer) | give (open, happy)     E.d { ribbons left, act, t, gave: presents so far }
  const act = (E, a, t) => { E.d.act = a; E.d.t = t; };
  const presents = (R, E, n, s, gap, o = {}) => { for (let i = 0; i < n; i++) R.add('gem', clamp(Math.round(Math.sin((E.d.gave + i) * 2.1) * 1.4), -1, 1), s + i * gap, { y: .9, gift: 1 + (E.d.gave + i) % 3, ...o }); E.d.gave += n; R.tell('presents', { n }); };
  // close enough to look him in the eye: 6 m ahead, never in your lane (step into his light and he jumps aside), never in front of a hurdle, and beside the road before any number is to be read
  const place = (R, dt, O, on, E, Q) => { const S = R.S, G = S.gate && S.gate.at < 1e8 ? S.gate.at : 1e9, busy = l => S.objs.some(o => !o.gone && o.h1 !== undefined && Math.abs(o.lane - l) < .6 && o.s > S.s && o.s < S.s + 34), aside = S.phase === 'run' && !on && G - FREEZE - S.s < S.v * 1.2; let l = on ? O.lit.indexOf(1) - 1 : Q.lane;
    if (l === S.lane || Math.abs(l - S.lane) > 1 && on !== 1 || (!on && busy(l))) { const L = [...near(S.lane).sort((a, b) => Math.abs(a - Q.lane) - Math.abs(b - Q.lane)), -1, 0, 1].filter(q => q !== S.lane); l = on ? L[0] : L.find(q => !busy(q)); } const off = aside || l === undefined; GATES.foe(R, dt, off ? 9 : on === 2 ? 5 : 6, off ? Q.lane : l, 4.5); if (off && S.phase === 'run' && !E.won) Q.x += clamp(4.3 - Q.x, -29 * dt, 29 * dt); };
  REGIONS.party = { ...REGIONS.party, ending: {
    len: R => R.base() * 7 * felt(R, R.S.left, .75, .16) + 14,
    start(R, E) { E.d = { ribbons: E.steps, act: 'strut', t: 0, gave: 0 }; R.S.rival = { id: 'surprise', s: R.S.s + 26, x: 0, lane: 0, y: 0, act: 'strut' }; },
    always(R, dt) { const S = R.S, E = S.ending, Q = S.rival; if (!E || !Q) return; const O = S.phase === 'run' && S.own && S.own.lit ? S.own : null, on = O ? O.on : 0;
      for (const e of R.out) if (e.k === 'pose' && !E.won) { act(E, 'caked', 1.2); presents(R, E, e.beat ? 3 : 2, S.s + R.base() * .7, 3, { tmp: 1 }); }
      E.d.t = Math.max(0, E.d.t - dt); if (!E.d.t) act(E, E.won ? 'give' : 'strut', 0); place(R, dt, O, on, E, Q);
      Q.act = on === 1 ? 'hog' : on === 2 ? (O.hold - O.t > LAND ? 'caked' : 'freeze') : E.d.act; },
    strike(R, E, h) { E.d.ribbons = Math.max(0, E.d.ribbons - 1); act(E, h.last ? 'give' : 'shocked', 1.5); R.tell('ribbon', { left: E.d.ribbons }); },
    wrong(R, E) { act(E, 'laugh', 1.6); },
    done(R, E) { presents(R, E, 9, R.S.s + 16, 5, { fall: .3 }); return 'done'; },
  } };
}

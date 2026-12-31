// The camera in a run, and how time feels in the picture. Owner: run thread. CAM.set(R, dt) every picture, CAM.event(e, R).
// CAM.pace(dt) -> 0..1, once a picture before the rules step: how much of dt may pass now. 0 = the picture is held (hit-stop), .5 = a breath at the top of a high jump. The rules only get their steps later, so a run stays the same run.
// Low and wide: the runner big in the lower third, a huge sky, three seconds of road still in sight; it rises a little with speed. Tilts into lane changes, drops and pushes in on landing, pulls back and swings when the tenth Tick is there and at the burst. V.calm makes all of it small. While time stands still it does nothing of its own.
const CAM = (() => {
  const nearer = f => Math.atan(Math.tan(f * Math.PI / 360) * .84) * 360 / Math.PI; // lying down the picture is low and has room at the sides: a longer lens, so that the runner is not small
  let x = 0, y = 0, k = 0, fov = 68, back = 0, up = 0, roll = 0, dip = 0, dv = 0, push = 0, pv = 0, kick = 0, side = 0, look = 0, t = 0, hold = 0, slow = 0, wait = 0, swing = 0, dir = 1, leg = null, hung = 0, under = 0, duel = 0, hunt = 0; const to = (a, b, r, dt) => a + (b - a) * ease(r, dt), calm = () => (V.calm ? .3 : 1);
  const stop = s => { if (wait > 0 && s < .1) return; hold = Math.max(hold, V.calm ? s * .4 : s); wait = .5; }, big = s => { swing = 1; dir = -dir; stop(s); };
  return {
    pace(dt) { wait = Math.max(0, wait - dt); if (hold > 0) { hold -= dt; return 0; } if (slow > 0) { slow -= dt; return V.calm ? .85 : .5; } return 1; },
    get held() { return hold > 0; },
    // Nobody stands half outside the picture: moves a camera { from, at, fov } sideways until runner and arms are inside, on any stage; z (of the gate) given: opens it as far as all three lanes there need too
    inside(o, S, z) {
      const n = V.stage, a = n && n.clientHeight ? n.clientWidth / n.clientHeight : .5625, r = S.x + (S.wallrun ? S.wallrun.side * .3 : 0), need = 1.05 * Math.max(1, (S.big || 1) * .8), { from, at } = o; let fov = o.fov, d = 0;
      const off = (x, y, zz) => { const g = at.map((v, i) => v - from[i]), L = Math.hypot(...g), f = g.map(v => v / L), p = [0, y - from[1], zz - from[2]], deep = f[1] * p[1] + f[2] * p[2]; return [x - from[0] - f[0] * deep, Math.max(.5, deep) * Math.tan(fov * Math.PI / 360) * a]; };
      for (let i = 0; i < 14; i++) { const [q, h] = off(r, S.y + 1, 0); d = Math.sign(q) * Math.max(0, Math.abs(q) + need - h); if (z === undefined) break; const s = Math.sign(r) || 1, [u, g] = off(-s * (LANE + .95), 2, z); if (Math.abs(u - d) <= g) break; fov += 1; }
      return { ...o, from: [from[0] + d, from[1], from[2]], at: [at[0] + d, at[1], at[2]], fov };
    },
    event(e, R) {
      const S = R.S; switch (e.k) {
        case 'land': dv -= Math.min(6, e.v * .36); if (e.v > 7) pv += Math.min(7, e.v * .4); break; case 'jump': dv += 1.2; hung = 0; break; case 'bounce': dv += 4; kick += 6; hung = 0; break; case 'move': kick += 9; hung = 0; break;
        case 'hit': kick -= 9; dv -= 3; stop(.09); break; case 'shield': stop(.06); break; case 'smash': kick += 1.5; if (!e.ball) stop(.03); break; case 'shock': dv -= 7; pv += 5; stop(.08); break; case 'boost': kick += 9; break; case 'near': kick += 3; if (e.how === 'saved') stop(.05); break;
        case 'push': if (S.phase === 'run') kick += 5; break; case 'grab': if (e.n > 9 && !e.over && leg !== S.leg && S.phase === 'run') { leg = S.leg; big(.12); } break; // all ten are together, once in a ten
        case 'bonk': side += (e.side || 0) * .25; break; case 'pick': kick += e.early ? 10 : 5; break; case 'strike': kick += 10; stop(.12); break; case 'pass': if (e.more) { kick += 6; break; } kick += 14; big(S.left <= 1 ? .15 : .1); break; case 'eleven': kick += 16; big(.15); break; case 'zero': stop(.12); break; case 'go': case 'world': x = S.x; y = 0; break;
      }
    },
    set(R, dt) {
      const S = R.S, g = S.frozen ? 1 : 0, c = calm(), giant = S.power && S.power.giant ? 1 : 0, run = S.phase === 'run', kind = S.leg.kind, fast = clamp((S.v - 9.7) / 7.4, 0, 1), rush = S.fastT > 0 || S.burst > 0 ? 1 : 0; t += dt * S.v; under = to(under, run && S.own && S.own.over ? 1 : 0, 5, dt); // under a ceiling: low, in the middle between both roads, so that both are in sight
      if (run && S.air && !S.fly && !hung && S.y > 2.1 && S.vy < 1.6 && S.vy > -.5) { hung = 1; slow = .14; } // the held pose at the top
      const Q = run && S.region && S.rival && S.rival.id === 'elle' && Math.abs(S.rival.lead) < 6 ? S.rival : null; duel = to(duel, Q ? 1 - smooth(3.5, 6, Q.lead) * .6 : 0, 3, dt); // side by side with the rival: a little farther back and between the two
      x = to(x, S.x * (S.wallrun ? 1.04 : .74) + (Q ? (Q.x - S.x) * .42 * duel : 0), Q ? 6 : 10, dt); y = to(y, S.y * lerp(S.fly ? .74 : .4, .06, under), S.fly ? 7 : 6, dt); k = to(k, g, 5, dt); if (g) { swing = 0; slow = 0; }
      hunt = to(hunt, run && typeof ZERO !== 'undefined' && ZERO.hunts && ZERO.hunts(S) ? smooth(5.6, 1.2, S.clock) : 0, 2.6, dt); /* Zero is close: a step back, so that he is in the picture */ back = to(back, giant * 3 + hunt * 2.1 + (S.fly ? 1.2 : 0) + (kind === 'roll' && run ? 1.3 : 0) + (S.phase === 'rewind' ? 2 : 0) - (S.burst > 0 ? .7 : 0) - (S.fly || giant ? 0 : fast * 1.1 + rush * .5), 4, dt); up = to(up, fast * -.1 + hunt * .5 + giant * 3.2 + (S.fly ? .1 : 0) + (S.slip ? .8 : 0) + (kind === 'roll' && run ? .9 : 0) + ((kind === 'rails' || kind === 'traffic') && run ? .5 : kind === 'beat' && run ? 1.1 : 0), 4, dt);
      const X = S.lane * LANE - S.x; roll = to(roll, (S.wallrun ? S.wallrun.side * -.17 : 0) + X * -.032 + (S.slip ? S.vx * -.014 : 0) + (S.phase === 'rewind' ? Math.sin(V.time * 9) * .05 : 0), 13, dt); look = to(look, S.lane * LANE * .12, 7, dt);
      const h = Math.min(dt, .03); dv += (-dip * 190 - dv * 17) * h; dip = clamp(dip + dv * h, -.75, .75); pv += (-push * 150 - pv * 20) * h; push = clamp(push + pv * h, -.2, 1.1); kick *= Math.exp(-5 * dt); side *= Math.exp(-14 * dt); swing = Math.max(0, swing - dt / .85); fov = to(fov, 75.5 + clamp(S.v - 11.3, -3.2, 9) + rush * 3 * c, rush ? 9 : 4, dt);
      const w = Math.sin((1 - swing) * Math.PI) * (swing > 0 ? 1 : 0) * c, bob = S.air || S.roll > 0 || S.v < 4 ? 0 : Math.abs(Math.sin(t * .52)) * .035 * c, m = 1 - k;
      const W = typeof WORLD !== 'undefined' && WORLD.view || { back: 0, up: 0, look: 0, fov: 0 };
      const o = { from: [x * (1 - k * .6) + side + w * dir * 1.5, lerp(3.95, 4.5, k) + y + up * m + dip * c + bob + w * .5, lerp(5.6, 6.4, k) + back * m - push * c + w * 1.7], at: [x * (.86 - k * .66) + look * m + side * .5, lerp(2.65, 1.7, k) + y * (S.fly ? .92 : .76) + up * .55 * m + dip * .4 * c, lerp(-8.5, -7, k)], fov: clamp(lerp(fov, 64, k) + clamp(kick, -9, 13) * c, 50, 86), roll: (roll * m + w * dir * .05) * c }; o.from[1] += W.up + duel * .25 * m; o.from[2] += W.back + duel * 1.7 * m; o.at[1] += W.look; o.fov += W.fov; if (under > .01) { const f = under * (1 - k); o.from[1] = lerp(o.from[1], 3.35, f); o.from[2] = lerp(o.from[2], 6.3, f); o.at[1] = lerp(o.at[1], 3.0, f); o.fov = lerp(o.fov, 80, f); } { const n = V.stage; if (n && n.clientWidth > n.clientHeight * 1.25) o.fov = nearer(o.fov); } V.cam(this.inside(o, S)); if (typeof GATELOOK !== 'undefined' && GATELOOK.cam) GATELOOK.cam(R, dt); // the gate has its own camera
    },
  };
})();

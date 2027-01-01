// Pet battles: the rules. Owner: battles. No drawing, no clock, no chance, whole numbers only: the same commands give the same battle on every tablet. Design: docs/battles.md, tables: duel-data.js, duel-gear.js, duel-tal.js (the talents)
//   DUEL.new(a, b, { first }) -> S      a = { pets: [{ id, lv, moves: [ids], charm }], ribbon }; first = side that begins (0)
//   DUEL.moves(S) -> commands the side S.who may give now ('m0'..'m3', 'm1>2' = then pet 2 comes in, 't' Ten-Move, 't+' with the question right, 's2' swap, 'i2' who comes in for a pet that is out)
//   DUEL.play(S, cmd) -> events (changes S), null when not allowed      DUEL.see(S, cmd) -> { n, eff, pop, cost, out, heal, shield, ev } what would happen right now
//   S { t, who, need (side that must send a pet in, or -1), over (-1, 0, 1, 2 = draw), side: [2], field, bombs }      DUEL.sum(S) -> number, both tablets compare it
const DUEL = (() => {
  const D = typeof DUELDATA !== 'undefined' ? DUELDATA : require('./duel-data.js'), G = typeof DUELGEAR !== 'undefined' ? DUELGEAR : require('./duel-gear.js'), TL = typeof DUELTAL !== 'undefined' ? DUELTAL : require('./duel-tal.js');
  const U = {}, N0 = {}, max = Math.max, min = Math.min, rnd = Math.round;
  U.R = { life: .55, strong: 1.6, soft: .6, late: 70, end: 110, rest: 10, spark: 10, right: 1.25, gust: 6, gustRest: 8, second: 1, cap: 14, most: .75, buddy: 1, blast: 4, help: 1, rain: 2, duo: 6 }; // buddy: TEAM POP, the mark came from a friend: its present counts so many times more; blast: what Wind brings then; help: sparks more for a move that helps; rain: sparks more for a team pop with the rainbow bond; duo: next hit of a rested pet that hops in for a good friend (DUELTAL.why); most: no single blow takes more than this part of a pet's life (until the late double time)
 
  const R = U.R, FX = ['cheer', 'gloom', 'wall', 'spring'];
  U.eff = (a, b) => a === 'p' || !a ? 1 : D.EL[a].beats === b ? 2 : D.EL[b].beats === a ? .5 : 1; // 2 strong, .5 soft: a sign, the real factor is in R
  const factor = e => e === 2 ? R.strong : e === .5 ? R.soft : 1, grow = (n, lv) => n ? max(1, rnd(n * D.grow(lv))) : 0;

  // ---- begin
  U.pet = (q, rib) => { const p = D.PETS[q.id], lv = q.lv || 1, ch = G.CHARMS[q.charm] || N0, know = D.knows(q.id, lv), mv = (q.moves || []).filter((m, i, a) => know.includes(m) && a.indexOf(m) === i).slice(0, 4), hp = grow(p.hp * R.life, lv) + (ch.hp || 0) + (rib.hp || 0); for (const m of know.slice().reverse()) if (mv.length < min(4, know.length) && !mv.includes(m)) mv.push(m); if (!q.moves) mv.sort((a, b) => know.indexOf(a) - know.indexOf(b)); return { id: q.id, el: p.el, lv, hp, max: hp, q: p.q, mv, ten: lv >= D.TENAT ? p.ten : '', ch: q.charm && G.CHARMS[q.charm] ? q.charm : '', shield: ch.shield || 0, mark: '', mb: -1, boost: 0, weak: 0, tangle: 0, sting: 0, stings: 0, thorns: 0, guard: 0, left: -99, fresh: 1, used: 0, once: 0, last: '', cnt: 0, combo: 0, low: 0, soft: 1, by: 0, tal: 0 }; };
  const side = q => { const rib = G.RIBBONS[q.ribbon] || N0, pets = q.pets.slice(0, 4).map(p => U.pet(p, rib)), n = {}; for (const p of pets) n[p.el] = (n[p.el] || 0) + 1; const bond = Object.keys(n).filter(k => n[k] > 1).join('') + (Object.keys(n).length > 3 ? 'r' : ''); if (bond.includes('t')) for (const p of pets) p.shield = max(p.shield, grow(D.BOND.t.n, p.lv)); if (rib.start) pets[0].shield = max(pets[0].shield, rib.start); return { next: 0, acted: 0, on: 0, spark: (rib.spark || 0) + (bond.includes('z') ? D.BOND.z.n : 0) + (bond.includes('r') ? D.BOND.r.n : 0), cheer: rib.cheer || 0, cheerT: rib.cheer ? 20 : 0, gloom: 0, gloomT: 0, wall: rib.wall || 0, wallT: rib.wall ? 20 : 0, spring: 0, springT: 0, trap: 0, pushed: 0, was: 0, echo: 0, blown: -99, bond, rib: rib.id || '', swift: rib.swift || 0, pets }; };
  U.new = (a, b, o) => { const f = o && o.first === 1 ? 1 : 0, S = { v: D.VERSION, t: 0, n: 0, who: f, need: -1, over: -1, begun: -1, field: '', fieldT: 0, fieldN: 0, bombs: [], side: [side(a), side(b)] }; S.side[1 - f].next = R.second; S.side[1 - f].spark++; for (const s of S.side) s.pets[s.on].fresh = 1; S.ev0 = []; go(S, S.ev0); return S; };
  U.copy = S => { const c = { v: S.v, t: S.t, n: S.n, who: S.who, need: S.need, over: S.over, begun: S.begun, field: S.field, fieldT: S.fieldT, fieldN: S.fieldN, bombs: S.bombs.length ? S.bombs.map(b => ({ ...b })) : [], side: [null, null] }; for (let i = 0; i < 2; i++) { const s = { ...S.side[i] }; s.pets = s.pets.map(p => ({ ...p })); c.side[i] = s; } return c; };
  U.on = (S, i) => S.side[i].pets[S.side[i].on]; U.alive = s => s.pets.reduce((n, p) => n + (p.hp > 0), 0);
  U.has = (S, s, k) => S.side[s][k + 'T'] > S.t ? S.side[s][k] : 0;
  U.field = S => S.field && S.fieldT > S.t ? S.field : '';
  const late = S => S.t >= R.late, noheal = (S, s) => { if (late(S) || U.field(S) === 'f') return true; const w = U.on(S, 1 - s); return w.hp > 0 && mod(w, 'noheal') > 0; }, charm = p => p.ch ? G.CHARMS[p.ch] : N0;
  // ---- talents: mod = a rule that is always on, fire = something happens now. What a talent does never wakes another talent
  const mod = (p, k) => { const t = TL[p.id], n = t && t.mod[k]; return n ? TL.num(k, n, p.lv) : 0; }, note = (S, s, i, E) => { const l = E[E.length - 1]; if (!l || l.k !== 'talent' || l.s !== s || l.i !== i) E.push({ k: 'talent', s, i, id: S.side[s].pets[i].id }); };
  const safe = (S, s, i, k, E) => { const p = S.side[s].pets[i]; if (charm(p)[k]) { E.push({ k: 'charm', s, i, c: p.ch }); return true; } if (mod(p, k)) { note(S, s, i, E); return true; } return false; };
  U.tenAt = p => R.spark - mod(p, 'early'); U.mod = mod;
  let deep = 0;
  function fire(S, s, i, on, E, c = N0) {
    const q = S.side[s], p = q.pets[i], t = TL[p.id]; if (!t || t.on !== on || deep || S.over >= 0 || (p.hp <= 0 && on !== 'out')) return; const o = 1 - s, f = S.side[o], foe = f.pets[f.on]; if (t.if === 'quick' && !(c.c <= 2) || t.if === 'strong' && c.eff !== 2 || t.if === 'big' && !(c.n >= grow(9, p.lv))) return; deep = 1; let told = 0; const tell = () => { if (!told) { told = 1; note(S, s, i, E); } };
    for (const [w, n0] of t.fx) { const n = TL.num(w, n0, p.lv), to = c.to === undefined ? null : q.pets[c.to], hurtable = foe.hp > 0;
      if (w === 'heal') { if (p.hp < p.max && !noheal(S, s)) { tell(); heal(S, s, i, n, E, 'talent'); } } else if (w === 'shield') { tell(); shield(p, s, i, n, E); } else if (w === 'addshield') { if (p.shield < grow(R.cap, p.lv)) { tell(); shield(p, s, i, p.shield + n, E); } } else if (w === 'boost') { const b = min(p.boost + n, grow(12, p.lv)); if (b > p.boost) { tell(); p.boost = b; E.push({ k: 'boost', s, i, n: b }); } } else if (w === 'spark') { if (q.spark < R.spark) { tell(); spark(S, s, n, E); } } else if (w === 'guard') { tell(); p.guard = 1; E.push({ k: 'guard', s, i }); }
      else if (w === 'team' || w === 'benchheal') { if (!noheal(S, s)) for (let j = 0; j < q.pets.length; j++) if (q.pets[j].hp > 0 && q.pets[j].hp < q.pets[j].max && (w === 'team' || j !== i)) { tell(); heal(S, s, j, n, E, 'talent'); } }
      else if (w === 'cheer') { tell(); team(S, s, 'cheer', n, E); } else if (w === 'tshield') { for (let j = 0; j < q.pets.length; j++) if (q.pets[j].hp > 0 && q.pets[j].shield < n) { tell(); shield(q.pets[j], s, j, n, E); } }
      else if (w === 'trap') { tell(); f.trap = max(f.trap, n); E.push({ k: 'trap', s: o, n: f.trap }); } else if (w === 'bench') { for (let j = 0; j < f.pets.length; j++) if (j !== f.on && f.pets[j].hp > 1) { tell(); lose(S, o, j, min(n, f.pets[j].hp - 1), E, { why: 'bench' }); } }
      else if (w === 'steal') { const k = min(n, f.spark); if (k) { tell(); spark(S, o, -k, E); spark(S, s, k, E); } } else if (w === 'fheal') { if (to && to.hp < to.max && !noheal(S, s)) { tell(); heal(S, s, c.to, n, E, 'talent'); } } else if (w === 'fshield') { if (to) { tell(); shield(to, s, c.to, n, E); } } else if (w === 'fboost') { if (to) { tell(); to.boost = max(to.boost, n); E.push({ k: 'boost', s, i: c.to, n: to.boost }); } }
      else if (!hurtable) continue; else if (w === 'weak') { tell(); weaken(S, o, n, E); } else if (w === 'sting') { tell(); sting(S, o, n, E); } else if (w === 'push') { if (f.pushed < n) { tell(); push(S, o, n, E); } } else if (w === 'poke') { tell(); lose(S, o, f.on, n, E, { why: 'poke' }); } else if (w === 'markfoe') { if (foe.mark !== p.el && !mod(foe, 'nomark')) { tell(); foe.mark = p.el; foe.mb = i; E.push({ k: 'mark', s: o, i: f.on, el: p.el, mb: i }); } } }
    deep = 0;
  }
  const sting = (S, s, n, E, back) => { const q = S.side[s], i = q.on, p = q.pets[i]; if (p.hp <= 0 || safe(S, s, i, 'nosting', E)) return; if (!back && mod(p, 'mirror')) { note(S, s, i, E); return sting(S, 1 - s, n, E, 1); } p.sting = max(p.sting, n); p.stings = 3; E.push({ k: 'sting', s, i, n: p.sting }); };

  // ---- small changes, each with its event: { k: what, s: side, i: pet, n, hp, shield }
  const heal = (S, s, i, n, E, why) => { const p = S.side[s].pets[i]; if (p.hp <= 0 || !n) return 0; if (noheal(S, s)) { if (why !== 'turn') E.push({ k: 'noheal', s, i }); return 0; } const h = min(n, p.max - p.hp); if (h > 0) { p.hp += h; E.push({ k: 'heal', s, i, n: h, hp: p.hp, why }); } if (n > h && mod(p, 'over')) { note(S, s, i, E); shield(p, s, i, p.shield + n - h, E); } return h; };
  const shield = (p, s, i, n, E) => { n = min(max(p.shield, n), grow(R.cap, p.lv)); if (n > p.shield && p.hp > 0) { p.shield = n; E.push({ k: 'shield', s, i, n, shield: n }); } };
  const lose = (S, s, i, n, E, e) => { const p = S.side[s].pets[i]; if (p.hp <= 0) return 0; const b = min(p.shield, n), was = p.hp; p.shield -= b; n -= b; { const m = Math.ceil(p.max * R.most); if (n > m && S.t < R.late && !p.frail /* only in the very first battle: one blow may knock out */) { n = m; if (p.hp > m) e = { ...e, most: 1 }; } } p.hp = max(0, p.hp - n); const c = charm(p); if (!p.hp && !p.tal && mod(p, 'last')) { p.tal = 1; p.hp = 1; note(S, s, i, E); } if (!p.hp && c.last && !p.once && was * 2 > p.max) { p.once = 1; p.hp = 1; E.push({ k: 'charm', s, i, c: p.ch }); } E.push({ k: 'hit', s, i, n, block: b, hp: p.hp, shield: p.shield, ...e }); if (p.hp > 0 && c.snack && !p.once && p.hp * 2 <= p.max) { p.once = 1; E.push({ k: 'charm', s, i, c: p.ch }); heal(S, s, i, c.snack, E, 'charm'); } if (p.hp > 0 && !p.low && p.hp * 2 <= p.max) { p.low = 1; fire(S, s, i, 'low', E); } if (!p.hp) { E.push({ k: 'out', s, i }); wash(p); p.shield = 0; const q = S.side[s]; q.spark = min(R.spark, q.spark + 2); E.push({ k: 'spark', s, n: 2, to: q.spark }); fire(S, s, i, 'out', E); } return was - p.hp; };
  const wash = p => { p.mark = ''; p.mb = -1; p.boost = 0; p.weak = 0; p.tangle = 0; p.sting = 0; p.stings = 0; p.thorns = 0; p.guard = 0; p.last = ''; p.combo = 0; p.el = D.PETS[p.id].el; };
  const better = p => { p.mark = ''; p.mb = -1; p.weak = 0; p.tangle = 0; p.sting = 0; p.stings = 0; };
  const spark = (S, s, n, E) => { const q = S.side[s], to = max(0, min(R.spark, q.spark + n)); if (to !== q.spark) { E.push({ k: 'spark', s, n: to - q.spark, to }); q.spark = to; } };
  const push = (S, s, n, E) => { const q = S.side[s], p = q.pets[q.on]; if (safe(S, s, q.on, 'heavy', E)) return; const add = max(0, n - q.pushed - (q.was ? 1 : 0)); if (!add) return; q.pushed += add; q.next += add; E.push({ k: 'push', s, i: q.on, n: add, next: q.next }); const o = 1 - s, w = U.on(S, o); if (w.hp > 0 && mod(w, 'pushpoke')) { note(S, o, S.side[o].on, E); lose(S, s, q.on, mod(w, 'pushpoke'), E, { why: 'poke' }); } };
  const tangle = (S, s, n, E, back) => { const q = S.side[s], p = q.pets[q.on]; if (q.kind || p.hp <= 0 || safe(S, s, q.on, 'slip', E)) return; if (!back && mod(p, 'mirror')) { note(S, s, q.on, E); return tangle(S, 1 - s, n, E, 1); } p.tangle = max(p.tangle, S.t + n); E.push({ k: 'tangle', s, i: q.on, till: p.tangle }); };
  const team = (S, s, k, n, E, more) => { const q = S.side[s]; q[k] = q[k + 'T'] > S.t ? max(q[k], n) : n; q[k + 'T'] = S.t + D.LASTS + (more || 0); E.push({ k: 'team', s, w: k, n: q[k], till: q[k + 'T'] }); };
  const nextOf = q => { for (let k = 1; k < q.pets.length; k++) { const i = (q.on + k) % q.pets.length; if (q.pets[i].hp > 0) return i; } return -1; };

  // ---- a pet hops in. how: swap, tag, in (for a lost one), gust (blown in: no hello)
  function hop(S, s, i, how, E) {
    const q = S.side[s], from = q.on, old = q.pets[from], p = q.pets[i], d = D.PETS[p.id], o = 1 - s, f = S.side[o], foe = f.pets[f.on];
    if (old.hp > 0) wash(old); old.left = S.t; q.on = i; p.fresh = 1; p.soft = 1; E.push({ k: 'hop', s, i, from, how });
    if (q.trap && mod(p, 'notrap')) { q.trap = 0; note(S, s, i, E); } if (q.trap) { const n = q.trap; q.trap = 0; E.push({ k: 'snap', s, i, n }); lose(S, s, i, n, E, { why: 'trap' }); if (p.hp <= 0) return; }
    if (old.hp > 0 && (how === 'swap' || how === 'tag')) fire(S, s, from, 'leave', E, { to: i }); if (foe.hp > 0) { fire(S, o, f.on, 'foehop', E); if (p.hp <= 0) return; }
    if (U.field(S) === 's' && how !== 'gust') heal(S, s, i, grow(D.FIELD.s.heal, p.lv), E, 'field');
    if (q.bond.includes('s') && how !== 'gust' && S.t - p.left >= R.rest) heal(S, s, i, grow(D.BOND.s.n, p.lv), E, 'bond'); // rested, like the hello
    const c = charm(p); if (c.hopheal) heal(S, s, i, c.hopheal, E, 'charm'); if (c.hopspark && !p.once) { p.once = 1; spark(S, s, c.hopspark, E); }
    if (how === 'gust' || S.t - p.left < R.rest && !mod(p, 'always')) return; // hello: only rested
    if (TL.why(old.id, p.id)) { E.push({ k: 'duo', s, i, from }); p.boost += grow(R.duo, p.lv); E.push({ k: 'boost', s, i, n: p.boost }); }
    fire(S, s, i, 'hop', E); const [w, n0] = d.hello, n = grow(n0, p.lv); E.push({ k: 'hello', s, i, w, n });
    if (w === 'shield') shield(p, s, i, n, E); else if (w === 'heal') heal(S, s, i, n, E, 'hello'); else if (w === 'spark') spark(S, s, n0, E); else if (w === 'boost') { p.boost = max(p.boost, n); E.push({ k: 'boost', s, i, n: p.boost }); } else if (w === 'thorns') { p.thorns = n; E.push({ k: 'thorns', s, i, n }); } else if (w === 'cheer') team(S, s, 'cheer', n, E); else if (w === 'wash') { for (const x of q.pets) better(x); E.push({ k: 'clean', s, i: -1 }); } else if (w === 'pass') { if (old.hp > 0 && how !== 'in') shield(old, s, from, n, E); } else if (w === 'trap') { f.trap = max(f.trap, n); E.push({ k: 'trap', s: o, n: f.trap }); } else if (foe.hp > 0) { if (w === 'mark') { if (mod(foe, 'nomark')) return note(S, o, f.on, E); foe.mark = p.el; foe.mb = i; E.push({ k: 'mark', s: o, i: f.on, el: p.el, mb: i }); } else if (w === 'push') push(S, o, n0, E); else if (w === 'weak') weaken(S, o, n, E); else if (w === 'tangle') tangle(S, o, n0, E); else if (w === 'clean') { if (foe.shield || foe.boost) { foe.shield = 0; foe.boost = 0; E.push({ k: 'strip', s: o, i: f.on }); } } else if (w === 'poke') lose(S, o, f.on, n, E, { why: 'poke' }); }
  }
  const weaken = (S, s, n, E, back) => { const q = S.side[s], p = q.pets[q.on]; if (S.side[s].kind) return; /* taught battles: nothing weakens or tangles */ if (p.hp <= 0 || safe(S, s, q.on, 'cool', E)) return; if (!back && mod(p, 'mirror')) { note(S, s, q.on, E); return weaken(S, 1 - s, n, E, 1); } p.weak = max(p.weak, n); E.push({ k: 'weak', s, i: q.on, n: p.weak }); };

  // ---- one hit of a move on whoever stands there. b: what the hitter brought along (bombs keep it)
  function land(S, s, m, b, E, bomb) {
    const o = 1 - s, f = S.side[o], i = f.on, p = f.pets[i], e = U.eff(m.el, p.el), me = S.side[s]; if (p.hp <= 0) return 0;
    const pop = m.el !== 'p' && !m.soak && p.mark && p.mark !== m.el ? m.el : '', P = pop && D.EL[pop].pop, hit = b.i === undefined ? me.on : b.i, mate = pop && p.mb >= 0 && p.mb !== hit ? 1 : 0, x = (m.pop2 ? 2 : 1) + (mate ? R.buddy : 0), c = charm(p);
    let n = b.n + (P && P[0] === 'more' ? grow(P[1], b.lv) * x : 0) + (pop && b.pop ? b.pop : 0); if (m.finish && p.hp * 2 <= p.max) n += grow(m.finish, b.lv);
    if (e === 2 && b.strong) n += b.strong; n = rnd(n * (b.hard ? max(1, factor(e)) : factor(e))); if (late(S)) n *= 2; if (p.soft && mod(p, 'dodge')) { n = Math.ceil(n / 2); note(S, o, i, E); } p.soft = 0; if (p.guard) n = Math.ceil(n / 2); if (bomb && (c.umbrella || mod(p, 'late'))) n = Math.ceil(n / 2); else if ((m.c > 3 || m.d) && mod(p, 'slowhalf')) { n = Math.ceil(n / 2); note(S, o, i, E); } if (b.crack > 1 && p.shield) n += b.crack; let less = U.has(S, o, 'wall') + mod(p, 'less') + (p.hp >= p.max ? mod(p, 'lessfull') : 0) + (p.hp * 2 <= p.max ? mod(p, 'lesslow') : 0); for (let j = 0; j < f.pets.length; j++) if (j !== i && f.pets[j].hp > 0) less += mod(f.pets[j], 'lookout'); n = max(1, n - less);
    if ((m.crack || b.crack) && p.shield) { p.shield = 0; E.push({ k: 'strip', s: o, i }); }
    const thorns = p.thorns + (c.spike || 0) + mod(p, 'spike'), was = p.mark, nm = m.el !== 'p' && mod(p, 'nomark'); if (nm) note(S, o, i, E); else if (m.el !== 'p') { p.mark = pop && !b.keep ? '' : m.el; p.mb = p.mark ? hit : -1; } p.by |= 1 << me.on;
    const real = lose(S, o, i, n, E, { by: s, el: m.el, eff: e, pop, mark: p.mark, mb: p.mb, bomb: bomb ? 1 : 0, m: m.id });
    const calm = mod(p, 'calm'); if (e === 2 && !calm) spark(S, s, 1, E); if (pop) { E.push({ k: 'pop', s: o, i, el: pop, was, mate }); if (!calm) spark(S, s, 1 + (U.field(S) === 'z' ? 1 : 0) + (mate && me.bond.includes('r') ? R.rain : 0), E); }
    const h = me.on, w = me.pets[h];
    if (P && w.hp > 0) { if (P[0] === 'heal') heal(S, s, h, grow(P[1], b.lv) * x, E, 'pop'); else if (P[0] === 'shield') shield(w, s, h, grow(P[1], b.lv) * x, E); }
    if (P && p.hp > 0) { if (P[0] === 'push') push(S, o, P[1] * x, E); else if (P[0] === 'tangle') tangle(S, o, P[1] * x, E); }
    if (m.drain && w.hp > 0) heal(S, s, h, Math.ceil(real / 2), E, 'drain');
    if (thorns && !bomb && w.hp > 0) lose(S, s, h, thorns, E, { why: 'thorns' }); if (!bomb && w.hp > 0) { const q = { c: m.c, eff: e, n: real }; fire(S, s, h, 'dealt', E, q); if (pop) fire(S, s, h, 'pop', E, q); if (p.hp <= 0) fire(S, s, h, 'ko', E, q); if (p.hp > 0) fire(S, o, i, 'hurt', E, q); }
    if (mate && P[0] === 'gust' && p.hp > 0) lose(S, o, i, grow(R.blast, b.lv), E, { why: 'gust' }); if (P && P[0] === 'gust' || m.gust) blow(S, s, grow(R.gust, b.lv), E);
    return real;
  }
  function blow(S, s, n, E) { const o = 1 - s, f = S.side[o], p = f.pets[f.on], i = nextOf(f); if (p.hp <= 0 || safe(S, o, f.on, 'heavy', E)) return; if (i < 0 || S.t - f.blown < R.gustRest) return lose(S, o, f.on, n, E, { why: 'gust' }); f.blown = S.t; hop(S, o, i, 'gust', E); }

  // ---- the ones who may do something now
  U.cost = (S, s, i) => { const q = S.side[s], F = U.field(S); if (F === 'w' || q.swift || mod(q.pets[i], 'wings') || mod(q.pets[q.on], 'wings')) return 1; const w = U.on(S, 1 - s); return (w.hp > 0 ? mod(w, 'grip') : 0) + max(1, q.pets[i].q - (q.bond.includes('w') ? 1 : 0) - (charm(q.pets[i]).hop || 0)) + (F === 't' ? 1 : 0); };
  U.stuck = (S, s) => U.on(S, s).tangle > S.t;
  U.moves = S => { const L = []; if (S.over >= 0) return L; const s = S.need >= 0 ? S.need : S.who, q = S.side[s], p = q.pets[q.on], bench = []; for (let i = 0; i < q.pets.length; i++) if (i !== q.on && q.pets[i].hp > 0) bench.push(i); if (S.need >= 0) return bench.map(i => 'i' + i); const stuck = U.stuck(S, s); p.mv.forEach((id, k) => { const m = D.MOVES[id]; if (m.tag && bench.length && !stuck) for (const i of bench) L.push('m' + k + '>' + i); else L.push('m' + k); }); if (p.ten && q.spark >= U.tenAt(p)) { if (D.MOVES[p.ten].tag && bench.length && !stuck) for (const i of bench) L.push('t>' + i); else L.push('t'); } if (!stuck) for (const i of bench) L.push('s' + i); return L; };
  U.may = (S, cmd) => U.moves(S).includes(String(cmd).replace('+', ''));

  // what a talent adds to a hit before it flies
  const lift = (S, s, p, m) => { const t = TL[p.id]; if (!t || t.on) return 0; const q = S.side[s], foe = U.on(S, 1 - s), f = S.side[1 - s], M = k => mod(p, k), half = x => x.hp * 2 <= x.max; let n = 0; p.cnt++; p.combo = m.c <= 2 ? p.combo + 1 : 0; const at = k => t.mod[k + 'At'];
    if (p.fresh) n += M('fresh'); if (p.last && p.last !== m.id) n += M('other'); if (M('spark') && q.spark >= at('spark')) n += M('spark'); if (foe.fresh) n += M('foefresh'); if (M('combo')) n += min(5, M('combo') * (p.combo - 1 > 0 ? p.combo - 1 : 0)); if (M('friends')) n += M('friends') * (U.alive(q) - 1); if (M('dead')) n += M('dead') * (q.pets.length - U.alive(q)); if (m.c >= 4) n += M('big'); if (M('count') && p.cnt % at('count') === 0) n += M('count'); if (M('grudge') && p.by & 1 << f.on) n += M('grudge'); if (p.shield) n += M('shielded'); if (half(foe)) n += M('foelow'); if (M('colors')) { const e = {}; for (const x of q.pets) e[D.PETS[x.id].el] = 1; n += M('colors') * (Object.keys(e).length - 1); } if (p.hp >= p.max) n += M('full'); if (!foe.mark) n += M('nomarkhit'); if (half(p)) n += M('low'); if (foe.weak || foe.stings || foe.tangle > S.t) n += M('bad'); return n; };
  // ---- what a side does
  function act(S, cmd, E) {
    const s = S.who, o = 1 - s, q = S.side[s], f = S.side[o], i = q.on, p = q.pets[i], ten = cmd[0] === 't', right = cmd.includes('+'), to = /[>s](\d)$/.exec(cmd);
    q.acted = ++S.n; S.begun = -1; q.was = q.pushed; q.pushed = 0;
    if (cmd[0] === 's') { const j = +to[1], c = U.cost(S, s, j); q.swift = 0; q.hopAt = S.t; q.next += c; spark(S, s, 1, E); hop(S, s, j, 'swap', E); return; }
    const m = D.MOVES[ten ? p.ten : p.mv[+cmd[1]]], lv = p.lv, d = D.PETS[p.id], c = charm(p), rib = G.RIBBONS[q.rib] || N0, x = right ? R.right : 1, g = w => m[w] ? max(1, rnd(m[w] * D.grow(lv) * x)) : 0;
    E.push({ k: 'move', s, i, m: m.id, el: m.el, ten: ten ? 1 : 0, right: right ? 1 : 0, c: m.c }); q.next += m.c - (p.fresh && m.c > 1 ? mod(p, 'start') : 0) - (m.c > 3 ? mod(p, 'time') : 0); if (ten) { const n = q.spark; q.spark = 0; E.push({ k: 'spark', s, n: -n, to: 0 }); } else spark(S, s, 1 + (m.spark || 0) + (m.p ? 0 : R.help), E);
    if (m.clean) { better(p); E.push({ k: 'clean', s, i }); } if (m.cleanall) { for (const y of q.pets) better(y); E.push({ k: 'clean', s, i: -1 }); }
    if (m.p) {
      const base = max(1, rnd(m.p * d.at * D.grow(lv) * x * (q.soft || 1))); let n = (m.echo ? max(base, min(q.echo || 0, grow(18, lv))) : base + (m.hoard ? q.spark : 0)) + p.boost + U.has(S, s, 'cheer') + (c.hit || 0) + (ten && c.ten ? c.ten : 0) + (U.field(S) === m.el ? S.fieldN : 0) + (rib.brave && U.alive(q) === 1 ? rib.brave : 0);
      n += lift(S, s, p, m); if (p.fresh) n += g('fresh') + (q.bond.includes('f') ? grow(D.BOND.f.n, lv) : 0); if (c.first && !p.used) n += c.first; if (m.rage && p.hp * 2 <= p.max) n += g('rage'); if (!c.cool) n -= p.weak + U.has(S, s, 'gloom'); n = max(1, n); if (!m.echo) q.echo = n; if (m.slam && p.shield) { n += p.shield; p.shield = 0; E.push({ k: 'used', s, i, slam: 1 }); }
      if (p.boost || p.weak) { p.boost = 0; p.weak = 0; E.push({ k: 'used', s, i }); } p.used = 1; const fr = p.fresh; p.fresh = 0;
      const b = { n, lv, pop: c.pop || 0, strong: mod(p, 'strong'), hard: mod(p, 'nosoft'), crack: mod(p, 'crackall') || (fr && mod(p, 'freshcrack') ? 1 : 0), keep: mod(p, 'keep') };
      if (m.d) { const k = { ...b, at: S.t + m.d, s, i, m: m.id, id: S.n }; S.bombs.push(k); S.bombs.sort((a, z) => a.at - z.at || a.id - z.id); E.push({ k: 'bomb', s, i, at: k.at, m: m.id, el: m.el }); } else land(S, s, m, b, E);
    } else p.fresh = 0; if (mod(p, 'shift') && m.el !== 'p' && p.hp > 0 && p.el !== m.el) { p.el = m.el; note(S, s, i, E); E.push({ k: 'shift', s, i, el: m.el }); }
    if (p.hp > 0) { if (m.recoil) lose(S, s, i, g('recoil'), E, { why: 'recoil' }); }
    if (p.hp > 0) { if (m.heal) heal(S, s, i, g('heal') + mod(p, 'healer'), E, 'move'); if (m.shield) shield(p, s, i, g('shield'), E); if (m.boost) { p.boost = max(p.boost, g('boost')); E.push({ k: 'boost', s, i, n: p.boost }); } if (m.thorns) { p.thorns = g('thorns'); E.push({ k: 'thorns', s, i, n: p.thorns }); } if (m.guard) { p.guard = 1; E.push({ k: 'guard', s, i }); } }
    if (m.mend) { let j = -1; for (let k = 0; k < q.pets.length; k++) if (q.pets[k].hp > 0 && (j < 0 || q.pets[k].hp * q.pets[j].max < q.pets[j].hp * q.pets[k].max)) j = k; if (j >= 0) heal(S, s, j, g('mend') + mod(p, 'healer'), E, 'team'); }
    if (m.spread && p.hp > 0) for (let j = 0; j < f.pets.length; j++) { const y = f.pets[j]; if (j !== f.on && y.hp > 0 && !mod(y, 'nomark')) { y.mark = m.el; y.mb = i; E.push({ k: 'mark', s: o, i: j, el: m.el, mb: i }); } }
    if (m.even) { const n = Math.ceil((q.spark + f.spark) / 2) - q.spark; if (n) { spark(S, o, -n, E); spark(S, s, n, E); } }
    if (m.team) for (let j = 0; j < q.pets.length; j++) heal(S, s, j, g('team') + mod(p, 'healer'), E, 'team'); if (ten && rib.star) heal(S, s, q.on, rib.star, E, 'charm');
    for (const w of FX) if (m[w]) team(S, w === 'gloom' ? o : s, w, g(w), E, mod(p, 'lasts'));
    if (m.field) { S.field = m.field; S.fieldT = S.t + D.FIELD.ticks; S.fieldN = grow(D.FIELD[m.field].more || D.FIELD.more, lv); E.push({ k: 'field', el: m.field, till: S.fieldT }); }
    if (m.trap) { f.trap = max(f.trap, g('trap')); E.push({ k: 'trap', s: o, n: f.trap }); }
    if (m.steal) { const n = min(m.steal, f.spark); if (n) { spark(S, o, -n, E); spark(S, s, n, E); } }
    if (m.bench) for (let j = 0; j < f.pets.length; j++) if (j !== f.on && f.pets[j].hp > 0) lose(S, o, j, late(S) ? 2 * g('bench') : g('bench'), E, { why: 'bench' });
    if (U.on(S, o).hp > 0) { if (m.push) push(S, o, m.push, E); if (m.tangle) tangle(S, o, m.tangle, E); if (m.weak) weaken(S, o, g('weak'), E); if (m.sting) sting(S, o, g('sting'), E); }
    p.last = m.id; if (p.hp > 0) { if (!m.p) fire(S, s, i, 'support', E, m); if (m.c >= 4) fire(S, s, i, 'big', E, m); }
    if (to && m.tag && q.pets[i].hp > 0) { const j = +to[1]; hop(S, s, j, 'tag', E); if (m.pass) shield(q.pets[j], s, j, g('pass'), E); }
  }

  // ---- time runs on until somebody has to decide
  const total = q => q.pets.reduce((n, p) => n + p.hp / p.max, 0);
  function check(S, E) { const a = U.alive(S.side[0]), b = U.alive(S.side[1]); if (!a || !b) { S.over = a ? 0 : b ? 1 : 2; E.push({ k: 'over', s: S.over }); return true; } for (const s of [S.who, 1 - S.who]) if (U.on(S, s).hp <= 0) { S.need = s; return true; } return false; }
  function go(S, E) {
    for (let k = 0; k < 60; k++) {
      if (S.over >= 0 || check(S, E)) return; const [a, b] = S.side, s = a.next < b.next || a.next === b.next && (a.acted !== b.acted ? a.acted < b.acted : S.who === 0) ? 0 : 1, q = S.side[s], T = max(S.t, q.next);
      if (S.bombs.length && S.bombs[0].at <= T) { const x = S.bombs.shift(); S.t = max(S.t, x.at); if (S.t >= R.end) { T; } E.push({ k: 'boom', s: 1 - x.s, by: x.s, m: x.m, el: D.MOVES[x.m].el }); const w = S.who; S.who = x.s; land(S, x.s, D.MOVES[x.m], x, E, 1); S.who = w; continue; }
      S.t = T; if (T >= R.end) { const x = total(a), y = total(b); S.over = Math.abs(x - y) < 1e-9 ? 2 : x > y ? 0 : 1; E.push({ k: 'over', s: S.over, time: 1 }); return; }
      if (S.field && S.fieldT <= T) { E.push({ k: 'field', el: '', was: S.field }); S.field = ''; }
      S.who = s; if (S.begun === s) return; S.begun = s; const i = q.on, p = q.pets[i]; p.thorns = 0; p.guard = 0; E.push({ k: 'turn', s, t: T });
      const h = U.has(S, s, 'spring') + (U.field(S) === 'b' ? grow(D.FIELD.b.heal, p.lv) : 0) + (q.bond.includes('b') ? grow(D.BOND.b.n, p.lv) : 0); if (h) heal(S, s, i, h, E, 'turn'); fire(S, s, i, 'turn', E); for (let j = 0; j < q.pets.length; j++) if (j !== i && q.pets[j].hp > 0) fire(S, s, j, 'rest', E);
      for (let j = 0; j < q.pets.length; j++) if (j !== i && charm(q.pets[j]).bed) heal(S, s, j, 1, E, 'turn');
      if (p.stings) { p.stings--; lose(S, s, i, p.sting, E, { why: 'sting' }); if (!p.stings) p.sting = 0; }
    }
  }
  U.play = (S, cmd) => { cmd = String(cmd); if (!U.may(S, cmd)) return null; const E = []; deep = 0; if (S.need >= 0) { const s = S.need; S.need = -1; hop(S, s, +cmd[1], 'in', E); } else act(S, cmd, E); go(S, E); return E; };
  U.see = (S, cmd) => { if (!U.may(S, cmd)) return null; const c = U.copy(S), E = [], s = S.need >= 0 ? S.need : S.who; let cost = 0; if (S.need >= 0) hop(c, s, +cmd[1], 'in', E); else { act(c, cmd, E); cost = c.side[s].next - S.side[s].next; } const pk = E.find(e => e.k === 'pop' && e.s !== s), r = { n: 0, eff: 1, mate: pk && pk.mate ? 1 : 0, pop: '', cost, foe: c.side[1 - s].next - S.side[1 - s].next, out: 0, heal: 0, shield: 0, late: 0, ev: E }; deep = 0; const m = cmd[0] === 'm' ? D.MOVES[S.side[s].pets[S.side[s].on].mv[+cmd[1]]] : cmd[0] === 't' ? D.MOVES[S.side[s].pets[S.side[s].on].ten] : null; for (const e of E) if (e.k === 'hit' && e.s !== s && !r.n && e.m) { r.n = e.n + e.block; r.eff = e.eff; r.pop = e.pop; r.out = e.hp ? 0 : 1; } else if (e.k === 'heal' && e.s === s) r.heal += e.n; else if (e.k === 'shield' && e.s === s) r.shield = e.n; if (m && m.d) { r.late = m.d; const b = c.bombs.find(b => b.id === c.n), F = []; if (b) { c.bombs = []; const w = c.side[1 - s].pets[c.side[1 - s].on].hp; land(c, s, m, b, F, 1); const h = F.find(e => e.k === 'hit'), z = F.find(e => e.k === 'pop'); if (h) { r.mate = z && z.mate ? 1 : 0; r.n = h.n + h.block; r.eff = h.eff; r.pop = h.pop; r.out = h.hp ? 0 : 1; } } } return r; };
  U.sum = S => { let h = 7; const add = v => { v = String(v); for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619) >>> 0; }; add([S.v, S.t, S.n, S.who, S.need, S.over, S.field, S.fieldT, S.bombs.map(b => [b.at, b.s, b.m, b.n]).join()].join('/')); for (const q of S.side) { add([q.next, q.was, q.on, q.spark, q.echo, q.cheer, q.gloom, q.wall, q.spring, q.trap].join()); for (const p of q.pets) add([p.id, p.el, p.cnt, p.combo, p.by, p.hp, p.shield, p.mark, p.mb, p.boost, p.weak, p.tangle, p.sting, p.stings, p.thorns, p.guard].join()); } return h; };
  return U;
})();
if (typeof module !== 'undefined') module.exports = DUEL;

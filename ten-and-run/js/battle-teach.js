// Pet battles: the first three battles are lessons. Owner: battles. 1 = green arrow, sparks, Ten-Move and the clock strip (two pets a side); 2 = swap; 3 = mark and pop (three a side). Nothing else happens in them: no tangle, no weakening, no traps.
//   BTEACH.plan(no, ids, lv) -> { n, first, foe: { name, body, wear, say, skill, lv, team }, prep(S) }      ids: my pets in their order      BTEACH.tips(no) -> [{ id, when(q), text(q), at }] in the order they may come, each once a battle, one a turn. Pure rules: test/battle-teach.cjs plays them
const BTEACH = (() => {
  const D = typeof DUELDATA !== 'undefined' ? DUELDATA : require('./duel-data.js'), U = typeof DUEL !== 'undefined' ? DUEL : require('./duel.js'), TM = typeof DUELTEAMS !== 'undefined' ? DUELTEAMS : require('./duel-teams.js'), T = {};
  // rivals that only hit: no trick in their first two moves, none in their talent
  const PLAIN = { s: 'platypus seal narwhal', f: 'drake tiger camel', b: 'squirrel panda cater', t: 'pet10 rhino pet3', z: 'hummer cheetah zebra', w: 'pet2 chick falcon' }, beaten = el => D.EL[el] && D.EL[el].beats, beater = el => D.RING.split('').find(k => D.EL[k].beats === el);
  const WHO = [0, { name: 'Benny', body: 'glide', wear: { hat: 'frog', top: 'tee', bottom: 'shorts', shoes: 'sneakers' }, say: 'My first battle, too!' }, { name: 'Ruby', body: 'wall', wear: { hair: 'buns', top: 'sweater', bottom: 'leggings', shoes: 'boots' }, say: 'My pets love to swap!' }, { name: 'Theo', body: 'dash', wear: { hair: 'mop', top: 'hoodie', bottom: 'joggers', shoes: 'hightops' }, say: 'Pop, pop, pop!' }];
  T.LIFE = [0, .62, .66, .8]; T.SOFT = [0, .6, .6, .72];
  T.plan = (no, ids, lv = 1) => {
    const n = no === 1 ? 2 : 3, my = ids.slice(0, n), els = my.map(id => D.PETS[id].el), F = [], take = el => { const L = (PLAIN[el] || '').split(' '); return L.find(x => D.PETS[x] && !F.includes(x) && !my.includes(x)) || L.find(x => D.PETS[x] && !F.includes(x)) || 'pet10'; }, add = el => F.push(take(el));
    if (no === 2) { // the first one is bad for my first pet and good for a friend on the bench
      const v = e => (beaten(e) === els[0] ? 4 : 0) + (els.slice(1).some(m => beaten(m) === e) ? 6 : 0) - (beaten(els[0]) === e ? 5 : 0); add(D.RING.split('').sort((a, b) => v(b) - v(a))[0]);
      add(beaten(els[1]) || 'f'); add(beaten(els[0]) || 'z');
    } else for (const e of els) add(beaten(e) || 'z');
    const w = { ...WHO[no] }; return { n, first: no === 1 ? 0 : 1, foe: { ...w, skill: 0, lv, team: TM.make(F.slice(0, n).join(' '), lv) }, prep: S => T.prep(S, no) };
  };
  T.prep = (S, no) => { const a = S.side[0], b = S.side[1]; b.soft = T.SOFT[no]; b.spark = 0; a.kind = 1; /* duel.js: my side cannot be weakened or tangled, not by a pop either */ for (const p of b.pets) { p.max = Math.max(4, Math.round(p.max * T.LIFE[no])); p.hp = p.max; }
    if (no === 1) { a.spark = 5; // the first Ten-Move with the right answer always knocks somebody out
      for (const p of b.pets) { p.frail = 1; const most = Math.min(...a.pets.map(q => { const m = D.MOVES[q.ten], e = U.eff(m.el, p.el); return m.p ? D.num(m, 'p', q.lv, D.PETS[q.id].at) * U.R.right * (e === 2 ? U.R.strong : e === .5 ? U.R.soft : 1) : 30; })); p.max = p.hp = Math.min(p.max, Math.max(8, Math.floor(most * .74))); } }
    if (no === 3) { const n = {}; for (const p of a.pets) for (const m of p.mv) n[D.MOVES[m].el] = (n[D.MOVES[m].el] || 0) + 1; for (const p of b.pets) p.mark = D.RING.split('').sort((x, y) => (n[x] || 0) - (n[y] || 0) || (x === p.el) - (y === p.el))[0]; } /* everybody comes in with a mark that all my moves can pop */ };
  const cap = t => t[0].toUpperCase() + t.slice(1);
  // q: { S, me, turn, $ (finds a button), D }. at: what the tip points to
  T.tips = no => [0, [
    { id: 'arrow', at: '.mv.st', text: () => 'Green arrow: strong! Tap it!' }, { id: 'tap', when: q => q.turn < 2, at: '.mv', text: () => 'Your turn! Tap a move!' },
    { id: 'ten', at: '.tn_.rdy', text: () => 'Ten sparks! Tap the Ten-Move!' },
    { id: 'clock', when: q => q.turn > 1, at: '#bst', text: () => 'Who is at the left goes next!' },
    { id: 'spark', when: q => q.turn > 2, at: '.tn_:not(.rdy)', text: () => 'Moves give sparks. Get ten!' },
  ], [
    { id: 'swap', at: '.sw_.gd:not(.no):not(.out)', when: q => !q.$('.mv.st'), text: () => 'This friend is strong here. Swap!' }, { id: 'arrow', when: q => q.swaps > 0, at: '.mv.st', text: () => 'Now hit! Green arrow: strong!' },
    { id: 'gray', when: q => q.swaps < 1 && q.turn > 1, at: '.sw_.bd:not(.no):not(.out)', text: () => 'Gray arrow: this friend is weak here.' }, { id: 'ten', at: '.tn_.rdy', text: () => 'Ten sparks! Tap the Ten-Move!' },
  ], [
    { id: 'pop', at: '.mv:has_po', text: q => { const m = q.foe.mark; return m ? `${D.EL[m].name} mark! Another element pops it.` : 'Pop the mark!'; } },
    { id: 'pop2', when: q => q.pops > 0, at: '.mv:has_po', text: q => { const b = q.$('.mv:has_po'), e = b && D.MOVES[b.dataset.m].el; return e && D.EL[e].popSay ? `${D.EL[e].name} pop: ${D.EL[e].popSay}!` : 'Pop it again!'; } },
    { id: 'mark', when: q => q.pops > 0 && !q.foe.mark, at: '.mv', text: () => 'Your hit leaves a mark. Then pop it!' }, { id: 'swap', at: '.sw_.gd:not(.no):not(.out)', when: q => !q.$('.mv.st') && q.turn > 2, text: () => 'This friend is strong here. Swap!' }, { id: 'ten', at: '.tn_.rdy', text: () => 'Ten sparks! Tap the Ten-Move!' },
  ]][no];
  return T;
})();
if (typeof module !== 'undefined') module.exports = BTEACH;

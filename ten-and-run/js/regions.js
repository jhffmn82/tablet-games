// Regions: six places that play differently, and the rules of the journey. Owner: run thread. No drawing, plain rules. The interface stands in docs/regions.md, section "Interface".
// REGIONS[id] = { id, name, say (the rule for a child), own: kind of ten, shared: [three kinds], end: kind of ten between the steps of the ending, opp, race: 1|0, souvenirs: [a, b], ending: { len, start, step, strike, wrong, done, always } }
// Each region fills its line in its own file (region-<id>.js). What is not there yet runs with the shared kinds and the old chase, so the whole journey can be played at any time.
const REGIONS = {
  bay: { id: 'bay', name: 'Big Wave Bay', say: 'The tide is coming!', own: 'tide', shared: ['rails', 'slide', 'dash'], end: 'race', opp: 'elle', race: 1, souvenirs: ['flippers', 'lighthouse'] },
  party: { id: 'party', name: 'Cake Street', say: 'Music stops? Onto the light!', own: 'freeze', shared: ['bounce', 'blocks', 'storm'], keep: .45, /* how much of what Run.calm would take away really goes: its own steps have hardly any obstacles anyway */ end: 'gift', opp: 'surprise', race: 0, souvenirs: ['popper', 'cake'] },
  cape: { id: 'cape', name: 'Countdown Cape', say: 'Swipe up: run on the ceiling!', own: 'ceiling', shared: ['jet', 'hang', 'dash'], end: 'race2', opp: 'elle', race: 1, souvenirs: ['moonboots', 'countdown'] },
  arena: { id: 'arena', name: 'Last-Shot Arena', say: 'Jump at the hoop!', own: 'shot', shared: ['dash', 'traffic', 'giant'], end: 'catch', opp: 'catch', race: 0, souvenirs: ['ball', 'jersey'] },
  pop: { id: 'pop', name: 'Mount Pop', say: 'Wait till it glows, then jump!', own: 'hot', shared: ['roll', 'bounce', 'storm'], end: 'kernel', opp: 'kernel', race: 0, souvenirs: ['sauce', 'popcorn'] },
  clock: { id: 'clock', name: 'The Clockworks', say: 'Your echo helps you!', own: 'twice', shared: ['beat', 'hunt', 'traffic'], end: 'strikes', opp: 'zero', race: 0, souvenirs: [] },
};
// READY: the regions that may be played. Take one out here and it is closed everywhere: map, journey and endless road ask JOURNEY_RULES, and what comes after it opens from the last one that is there
const READY = ['bay', 'party', 'cape', 'arena', 'pop', 'clock'];
// The order: bay, then party and cape, then arena and pop, then the clockworks, then the endless road. JOURNEY_RULES.open(done) -> ids that may be played; done: { bay: 1, ... }
const JOURNEY_RULES = {
  STEPS: 6, STATIONS: [1, 3, 6], ORDER: ['bay', 'party', 'cape', 'arena', 'pop', 'clock'],
  ready: () => JOURNEY_RULES.ORDER.filter(k => READY.includes(k)),
  open(done = {}) { const is = k => READY.includes(k), pair = (a, b) => [a, b].filter(is), won = L => !L.length || L.some(k => done[k]), two = pair('party', 'cape'), three = pair('arena', 'pop'), o = ['bay'], all = JOURNEY_RULES.ready(); if (done.bay) { o.push(...two); if (won(two)) o.push(...three); if (is('clock') && all.every(k => k === 'clock' || done[k])) o.push('clock'); } if (all.every(k => done[k])) o.push('endless'); return o; },
  need(id, done = {}) { const o = JOURNEY_RULES.open(done); return o.includes(id) ? null : o.find(k => !done[k]) || 'bay'; }, // which region must be finished next to get there
  opens(id, done = {}) { const was = JOURNEY_RULES.open(done); return JOURNEY_RULES.open({ ...done, [id]: 1 }).filter(k => !was.includes(k)); },
  station: step => (step >= 6 ? 6 : step >= 3 ? 3 : 1),
};
// Souvenirs change how the next regions play. The same hooks as a trick (tricks.js), and: hurt (factor for seconds lost in a crash), room (factor for the metres between two rows), right (after a right answer)
const SOUVENIRS = {
  flippers: { id: 'flippers', name: 'Flippers', say: 'Water and holes: just a splash!', from: 'bay', on: { hit(R, o) { if (o.k === 'gap') { R.cash(3); R.tell('splash', { o, soft: 1 }); return true; } } } },
  lighthouse: { id: 'lighthouse', name: 'Lighthouse', say: 'You see danger half a second earlier.', from: 'bay', on: { room: () => 1.14 } },
  popper: { id: 'popper', name: 'Party Popper', say: 'A right answer clears the road ahead.', from: 'party', on: { right(R) { R.S.popper = 1; } , start(R) { const S = R.S; if (!S.popper) return; S.popper = 0; let n = 0; for (const o of S.objs.filter(o => o.s > S.s && ['low', 'high', 'wall', 'crack', 'cross', 'cart', 'drop', 'cell'].includes(o.k)).sort((a, b) => a.s - b.s)) { if (n++ >= 6) break; o.gone = 1; } } } },
  cake: { id: 'cake', name: 'Leftover Cake', say: 'One more rewind in every region.', from: 'party', take(R) { R.S.rewinds++; } },
  moonboots: { id: 'moonboots', name: 'Moon Boots', say: 'You jump higher and longer.', from: 'cape', take(R) { R.T.jump *= 1.12; R.T.grav *= .93; } },
  countdown: { id: 'countdown', name: 'Countdown', say: 'Your own move comes back at every five.', from: 'cape', on: { tick(R, n) { if (n === 5) R.charge(1); } } },
  ball: { id: 'ball', name: 'Bouncy Ball', say: 'A ball clears one thing in every ten.', from: 'arena', on: { tick(R, n) { if (n !== 7) return; const S = R.S, o = S.objs.filter(o => !o.gone && o.lane === S.lane && o.s > S.s + 5 && o.s < S.s + 32 && ['low', 'high', 'wall', 'crack', 'cart'].includes(o.k)).sort((a, b) => a.s - b.s)[0]; if (o) { R.tell('bowl', { o }); R.smash(o); } } } },
  jersey: { id: 'jersey', name: 'Jersey', say: 'Two more loose Ticks in every ten.', from: 'arena', on: { built(R) { const S = R.S, C = S.objs.filter(o => o.k === 'coin' && !o.fall && o.s > S.s + R.base() * 2); for (const t of [.35, .75]) { const o = C[Math.floor(C.length * t)]; if (o) o.k = 'tick'; } } } },
  sauce: { id: 'sauce', name: 'Hot Sauce', say: 'Faster! And coins count double.', from: 'pop', on: { speed: () => 1.08, worth: () => 2 } },
  popcorn: { id: 'popcorn', name: 'Popcorn Bag', say: 'A crash costs only half the seconds.', from: 'pop', on: { hurt: () => .5 } },
};

// Tricks: one of three, a few times a run. Owner: run thread. { id, name, say (what it does, in a child's words, at most 8), pic, kind (never two of a kind on offer), take(R), again: can come twice, on: {...} }
// on: hit(R, o) -> true: does not count | crash near coin grab(R, full) tick(R, n) start arrive(R, left) zero -> true: no rewind | rewound land move smash     as factors: speed rate (clock) worth (coins) charge
// 31 Dec: 24 cards became 8. Each speaks of what the child sees all the time: Ticks, hearts, Zero, power. If a card cannot be said in those words it does not belong here.
const proc = (R, id) => R.tell('proc', { id });
const TRICKS = {
  magnet: { id: 'magnet', name: 'Magnet', say: 'Ticks beside you jump over.', pic: 'magnet', kind: 'coin', take(R) { R.S.magnet = 1; } },
  helmet: { id: 'helmet', name: 'Hard Hat', say: 'First crash is free, every ten.', pic: 'helmet', kind: 'safe', on: { hit(R, o) { if (!R.S.hat) { R.S.hat = 1; o.gone = 1; R.tell('smash', { o }); proc(R, 'helmet'); return true; } } } },
  heart: { id: 'heart', name: 'Extra Heart', say: 'One more heart.', pic: 'heart', kind: 'loop', again: 1, take(R) { R.S.rewinds++; } },
  lazy: { id: 'lazy', name: 'Slow Zero', say: 'Zero runs slower.', pic: 'ice', kind: 'time', on: { rate: () => .84 } },
  lucky: { id: 'lucky', name: 'Lucky Ticks', say: '2 extra Ticks at every gate.', pic: 'gift', kind: 'bonus', take(R) { R.S.lucky = 1; } },
  pocket: { id: 'pocket', name: 'Safe Pocket', say: 'A crash drops only one Tick.', pic: 'chest', kind: 'safe', take(R) { R.S.pocket = 1; } },
  quick: { id: 'quick', name: 'Double Power', say: 'Power fills twice as fast.', pic: 'bolt', kind: 'power', on: { charge: () => 2 } },
  long: { id: 'long', name: 'Long Power', say: 'Power lasts much longer.', pic: 'hourglass', kind: 'power', take(R) { R.S.longP = 1; } },
};
const STYLES = {}; // two cards of one kind made a style once; nobody understood it
// Pets help once in every ten, on the child's own tap. Every pet has its own picture and name for it, but there are only four kinds of help, always said in the same words (PETHELP). PETS.LIST[n].trick names one of these.
const PETHELP = {
  fetch: { say: 'Ticks fly to you.', word: 'Fetch!', pic: 'magnet', do(R) { R.S.pow.magnet = Math.max(R.S.pow.magnet, 3.5); } },
  shield: { say: 'Your next crash is free.', word: 'Shield!', pic: 'helmet', do(R) { R.S.pow.shield = 1; } },
  scare: { say: 'Zero falls back 3 seconds.', word: 'Scare Zero!', pic: 'clock', do(R) { R.push(3); } },
  clear: { say: 'Clears the road ahead.', word: 'Clear!', pic: 'bomb', do(R) { ahead(R, 45).slice(0, 5).forEach(o => R.smash(o)); R.S.guard = Math.max(R.S.guard, .3); } },
};
const PETTRICKS = {}; for (const [id, name, help] of [['fetch', 'Fetch', 'fetch'], ['dig', 'Dig', 'fetch'], ['wave', 'Wave', 'fetch'], ['tongue', 'Tongue', 'fetch'], ['snack', 'Snack', 'fetch'], ['hang', 'Hang On', 'fetch'], ['rainbow', 'Rainbow', 'fetch'],
  ['shield', 'Bubble', 'shield'], ['curl', 'Curl', 'shield'], ['regrow', 'Regrow', 'shield'], ['hug', 'Hug', 'shield'], ['bark', 'Bark', 'scare'], ['whistle', 'Whistle', 'scare'], ['nap', 'Nap', 'scare'], ['zoom', 'Zoom', 'scare'], ['stripes', 'Stripes', 'scare'],
  ['ray', 'Ray', 'clear'], ['peace', 'Peace', 'clear'], ['charge', 'Spark', 'clear'], ['bamboo', 'Bamboo', 'clear']]) PETTRICKS[id] = { id, name, help, say: PETHELP[help].say, do: PETHELP[help].do };
// things that stand in the way within so many metres, the nearest first; mine: only those in the runner's own lane
const ahead = (R, far, mine) => R.S.objs.filter(o => !o.gone && !o.hang && !o.fall && o.s > R.S.s + 1 && o.s < R.S.s + far && (!mine || o.lane === R.S.lane) && ['low', 'high', 'wall', 'crack', 'cart', 'cross', 'drop'].includes(o.k)).sort((a, b) => a.s - b.s);

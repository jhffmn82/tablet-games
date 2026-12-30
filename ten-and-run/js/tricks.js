// Tricks: one of three, a few times a run. Owner: run thread. { id, name, say (what it does, in a child's words, at most 8), pic, kind (never two of a kind on offer), take(R), again: can come twice, on: {...} }
// on: hit(R, o) -> true: does not count | crash near coin grab(R, full) tick(R, n) start arrive(R, left) zero -> true: no rewind | rewound land move smash     as factors: speed rate (clock) worth (coins) charge
// Each does something of its own with the ten seconds; what one is worth hangs on how you run and what you already have. Measured in test/run.cjs: none always best.
const proc = (R, id) => R.tell('proc', { id });
const TRICKS = {
  spring: { id: 'spring', name: 'Moon Shoes', say: 'Jump higher and land softly.', pic: 'shoe', kind: 'move', take(R) { R.T.jump *= 1.15; R.T.grav *= .93; } },
  magnet: { id: 'magnet', name: 'Coin Catcher', say: 'Coins fly to you.', pic: 'magnet', kind: 'coin', take(R) { R.S.magnet = 1; } },
  helmet: { id: 'helmet', name: 'Hard Hat', say: 'First crash does not hurt.', pic: 'helmet', kind: 'safe', on: { hit(R, o) { if (!R.S.hat) { R.S.hat = 1; o.gone = 1; R.tell('smash', { o }); proc(R, 'helmet'); return true; } } } },
  stretch: { id: 'stretch', name: 'Stretchy Ten', say: 'Longer tens, slower legs.', pic: 'hourglass', kind: 'time', take(R) { R.S.ten += 2; }, on: { speed: () => .9 } },
  hot: { id: 'hot', name: 'Hot Feet', say: 'Faster and faster!', pic: 'flame', kind: 'speed', on: { start(R) { R.S.hot = 0; }, tick(R) { R.S.hot = Math.min(6, (R.S.hot || 0) + 1); }, crash(R) { R.S.hot = 0; }, speed: R => 1 + (R.S.hot || 0) * .035 } },
  echo: { id: 'echo', name: 'Echo', say: 'Your ghost grabs coins.', pic: 'ghost', kind: 'loop' },
  half: { id: 'half', name: 'Feather Clock', say: 'Air time costs less.', pic: 'feather', kind: 'time', on: { rate: R => (R.S.air && !R.S.fly ? .6 : 1) } },
  last: { id: 'last', name: 'Last Second', say: 'Late gate: 40 coins!', pic: 'star', kind: 'bowler', on: { arrive(R, left) { if (left <= 2) { R.cash(40); proc(R, 'last'); } } } },
  bird: { id: 'bird', name: 'Early Bird', say: 'Seconds left become coins.', pic: 'egg', kind: 'bowler', on: { arrive(R, left) { R.cash(left * 3); proc(R, 'bird'); } } },
  swap: { id: 'swap', name: 'Coin Clock', say: '20 coins: one second back.', pic: 'clock', kind: 'coin', on: { coin(R) { const S = R.S; S.swap = (S.swap || 0) + 1; if (S.swap >= 20) { S.swap = 0; R.gain(1); proc(R, 'swap'); } } } },
  dare: { id: 'dare', name: 'Daredevil', say: 'Close calls give time.', pic: 'eye', kind: 'near', on: { near(R) { const S = R.S; S.clock = Math.min(S.ten, S.clock + .3); proc(R, 'dare'); } } },
  double: { id: 'double', name: 'Double Time', say: 'Faster clock, double coins.', pic: 'double', kind: 'speed', on: { rate: () => 1.18, speed: () => 1.1, worth: () => 2 } },
  sugar: { id: 'sugar', name: 'Sugar Storm', say: 'Smash all for 3 seconds.', pic: 'candy', kind: 'safe', on: { start(R) { R.S.safeT = 3; } } },
  spare: { id: 'spare', name: 'Spare Rewind', say: 'One more rewind.', pic: 'rewind', kind: 'loop', again: 1, take(R) { R.S.rewinds++; } },
  again: { id: 'again', name: 'Take Two', say: 'After a rewind: 5x coins.', pic: 'loop', kind: 'loop', on: { zero(R) { R.S.take2 = 1; }, rewound(R) { R.S.take2 = 2; }, arrive(R) { R.S.take2 = 0; }, worth: R => (R.S.take2 === 2 ? 5 : 1) } },
  pop: { id: 'pop', name: 'Freeze Pop', say: 'Last 3 seconds go slowly.', pic: 'ice', kind: 'time', on: { rate: R => (R.S.clock < 3 ? .65 : 1) } },
  full: { id: 'full', name: 'Overflow', say: 'Full clock: Ticks pay 20.', pic: 'chest', kind: 'bowler', on: { grab(R, full) { if (full) { R.cash(20); proc(R, 'full'); } } } },
  ball: { id: 'ball', name: 'Bowling', say: 'Roll and smash low things.', pic: 'pin', kind: 'move', on: { hit(R, o) { if (R.S.roll > 0 && (o.k === 'low' || o.k === 'cross')) { R.smash(o); proc(R, 'ball'); return true; } }, speed: R => (R.S.roll > 0 ? 1.25 : 1) } },
  quick: { id: 'quick', name: 'Quick Battery', say: 'Your move comes back sooner.', pic: 'bolt', kind: 'near', on: { charge: () => 2, start(R) { R.charge(1); } } },
  fuse: { id: 'fuse', name: 'Short Fuse', say: '8 seconds, triple coins!', pic: 'bomb', kind: 'bowler', on: { start(R) { R.S.clock = Math.min(R.S.clock, 8); }, worth: () => 3 } },
  crash: { id: 'crash', name: 'Piggy Bank', say: 'Crashes drop 15 coins.', pic: 'pig', kind: 'safe', on: { crash(R) { R.cash(15); proc(R, 'crash'); } } },
  snooze: { id: 'snooze', name: 'Snooze Button', say: 'At zero: 3 more seconds.', pic: 'bell', kind: 'time', on: { zero(R) { const S = R.S; if (S.snoozed === S.minute + 1) return; S.snoozed = S.minute + 1; S.clock = 3; proc(R, 'snooze'); return true; } } },
};
// Two tricks of the same kind make a style: a bonus on top. So the second card of a kind is worth more to you than to somebody else.
const STYLES = {
  move: { name: 'Acrobat', say: 'Own move ready at every start.', start(R) { R.charge(1); } },
  coin: { name: 'Collector', say: 'A gem waits in every ten.', start(R) { const S = R.S; if (S.gemAt !== S.tens) { S.gemAt = S.tens; R.add('gem', 0, S.s + 30, { y: 1 }); } } },
  safe: { name: 'Tough Nut', say: 'Start every ten in a bubble.', start(R) { R.S.pow.shield = 1; } },
  time: { name: 'Time Bender', say: 'The clock waits 2 seconds at every start.', start(R) { R.S.pow.freeze = Math.max(R.S.pow.freeze, 2); } },
  speed: { name: 'Racer', say: 'Blast off at every start.', start(R) { R.S.fastT = 2; } },
  near: { name: 'Stunt Star', say: 'Every close call pays 3 coins.' },
  loop: { name: 'Looper', say: 'One more rewind.', take(R) { R.S.rewinds++; } },
  bowler: { name: 'Big Bowler', say: 'Every gate pays 15 coins.' },
};
// Pet tricks, once in every ten, on the child's own tap. PETS.LIST[n].trick names one of these.
const PETTRICKS = {
  fetch: { id: 'fetch', name: 'Fetch', say: 'Brings the coins to you.', do(R) { R.S.pow.magnet = Math.max(R.S.pow.magnet, 3.5); } },
  dig: { id: 'dig', name: 'Dig', say: 'Digs up a gem ahead.', do(R) { const S = R.S; R.add('gem', S.lane, S.s + S.v * 1.1, { y: S.y + .9, tmp: 1 }); } },
  shield: { id: 'shield', name: 'Bubble', say: 'One crash does not hurt.', do(R) { R.S.pow.shield = 1; } },
  whistle: { id: 'whistle', name: 'Whistle', say: 'Calls a lost Tick back.', do(R) { R.gain(1); } },
  nap: { id: 'nap', name: 'Nap', say: 'The clock naps for a moment.', do(R) { R.S.pow.freeze = Math.max(R.S.pow.freeze, 1.6); } },
  bark: { id: 'bark', name: 'Bark', say: 'Scares the next things away.', do(R) { R.shock(); } },
  zoom: { id: 'zoom', name: 'Zoom', say: 'Pulls you along, fast.', do(R) { R.S.fastT = 1.6; } },
  charge: { id: 'charge', name: 'Spark', say: 'Your own move is ready at once.', do(R) { R.charge(1); } },
};

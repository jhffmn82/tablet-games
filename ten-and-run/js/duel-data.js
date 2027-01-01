// Pet battles, the tables: elements, what a pop brings, hellos, bonds, moves, every pet's body and moves. Owner: battles. No rules in here (duel.js), no drawing. Design: docs/battles.md
//   DUELDATA.EL[k] { id, name, beats, pop, color, dark }      k: s Splash, f Fire, b Bloom, t Stone, z Bolt, w Wind, p Paw (no element: never strong, never weak, leaves no mark)
//   DUELDATA.MOVES[id] { id, el, name, p: strength, c: ticks, d: lands so many ticks later, and any of the words in WORDS }      DUELDATA.PETS[id] { id, el, hp, at, q: ticks to hop in, hello: [word, n], moves: [8 ids in the order they are learned], ten: id }
//   DUELDATA.say(move, k) -> one short sentence made from the numbers, so it can never be wrong. @ in it is the little clock (BUI.txt draws it): children read no "tick" for time, Ticks are the stars of a run
const DUELDATA = (() => {
  const D = {};
  D.VERSION = 5; // both tablets must have the same rules: raise it with every change of a number in here or in duel.js
  D.RING = 'sfbtzw'; // each beats the next one, the last beats the first
  D.EL = {
    s: { id: 's', name: 'Splash', beats: 'f', color: '#2fa8ff', dark: '#0b52b8', pop: ['heal', 7], popSay: 'heals you' },
    f: { id: 'f', name: 'Fire', beats: 'b', color: '#ff6a2b', dark: '#b3260a', pop: ['more', 6], popSay: 'hurts more' },
    b: { id: 'b', name: 'Bloom', beats: 't', color: '#4fc93f', dark: '#17752f', pop: ['tangle', 8], popSay: 'stops swaps' },
    t: { id: 't', name: 'Stone', beats: 'z', color: '#c08a4e', dark: '#6b4020', pop: ['shield', 7], popSay: 'shields you' },
    z: { id: 'z', name: 'Bolt', beats: 'w', color: '#ffd21f', dark: '#a86a00', pop: ['push', 2], popSay: 'slows the foe' },
    w: { id: 'w', name: 'Wind', beats: 's', color: '#9b7bff', dark: '#4b2cb8', pop: ['gust', 1], popSay: 'blows the foe out' },
    p: { id: 'p', name: 'Paw', beats: '', color: '#ff8fb8', dark: '#a83a6a', pop: null, popSay: '' },
  };
  // the ground of the arena: 20 ticks, for both sides
  D.FIELD = { ticks: 20, more: 4, s: { name: 'High Tide', say: 'Hop in: heal 5', heal: 5 }, f: { name: 'Heat Wave', say: 'Nobody can heal' }, b: { name: 'Flower Field', say: 'Each turn heals 2', heal: 2 }, t: { name: 'Rocky Ground', say: 'All swaps are slower' }, z: { name: 'Thunderstorm', say: 'Pops give 1 more spark' }, w: { name: 'Tailwind', say: 'All swaps are quick', more: 6 } };
  // two or more of an element in a team; four different ones: rainbow
  D.BOND = { s: { name: 'Splash bond', say: 'Hop in: heal 3', n: 3 }, f: { name: 'Fire bond', say: 'First hit after hopping in: 3 more', n: 3 }, b: { name: 'Bloom bond', say: 'Each turn heals 1', n: 1 }, t: { name: 'Stone bond', say: 'Everyone starts with a shield of 5', n: 5 }, z: { name: 'Bolt bond', say: 'Start with 3 sparks', n: 3 }, w: { name: 'Wind bond', say: 'Your swaps are quicker', n: 1 }, r: { name: 'Rainbow bond', say: 'Start with 5 sparks. Team pops: 2 more', n: 5 } };
  D.LEVELS = 10; D.LEARN = [1, 1, 2, 3, 5, 6, 8, 9]; D.TENAT = 1; D.LASTS = 12; // team effects: so many ticks
  D.grow = lv => 1 + .06 * (lv - 1); // life and every number that grows
  // word: [grows with the level, sentence]
  D.WORDS = { shield: [1, 'Shield #.'], heal: [1, 'Heals #.'], team: [1, 'Heals the whole team #.'], boost: [1, 'Your next hit: # more.'], push: [0, 'The foe waits #@ longer. Again: 1 less.'], spark: [0, '# more sparks.'], steal: [0, 'Takes # sparks away.'], tangle: [0, 'The foe cannot swap for #@.'], clean: [0, 'Washes off marks and bad things.'], cleanall: [0, 'Cleans the whole team.'], soak: [0, 'Always leaves its mark, never pops.'], bench: [1, 'The resting foes lose # each.'], drain: [0, 'Heals you by half of it.'], crack: [0, 'Breaks shields first.'], tag: [0, 'Then a friend hops in.'], pass: [1, 'The friend gets a shield of #.'], trap: [1, 'The next foe that hops in loses #.'], thorns: [1, 'Whoever hits you loses #, until your next turn.'], recoil: [1, 'Costs you # too.'], finish: [1, '# more if the foe is below half.'], rage: [1, '# more if you are below half.'], fresh: [1, '# more right after hopping in.'], guard: [0, 'You lose only half until your next turn.'], weak: [1, 'The foe\u2019s next hit: # less.'], sting: [1, 'The foe loses # on each of its next 3 turns.'], cheer: [1, 'All hits of your team: # more.'], gloom: [1, 'All hits of the foes: # less.'], wall: [1, 'Your team loses # less at every hit.'], spring: [1, 'Your team heals # at every turn.'], field: [0, ''], gust: [0, 'Blows the foe out, the next one must come in.'], spread: [0, 'Marks the resting foes too.'], mend: [1, 'Heals the weakest friend #.'], slam: [0, 'Your shield flies along: all of it is added.'], hoard: [0, '1 more for every spark you have. Keeps them.'], echo: [0, 'As strong as the last hit of your team.'], even: [0, 'Both teams share all sparks fairly.'], pop2: [0, 'A pop gives double.'] };
  const M = D.MOVES = {}, read = (id, el, line) => { const [name, p, c, ...rest] = line.split(';').map(s => s.trim()), m = { id, el, name, p: +p, c: +c }; for (const w of (rest[0] || '').split(/\s+/).filter(Boolean)) { const q = /^([a-z]+)(\d*)$/.exec(w); if (w === 'pop2') m.pop2 = 1; else if (w[0] === 'd' && /^d\d+$/.test(w)) m.d = +w.slice(1); else if (/^field/.test(w)) m.field = w.slice(5); else m[q[1]] = q[2] === '' ? 1 : +q[2]; } return (M[id] = m); };
  D.read = read;
  // ---- moves many pets can learn. Name; strength; ticks; words
  const LIB = {
    s: `Bubble Jab;5;2 | Wave Slap;8;3;heal2 | Belly Flop;15;5;shield5 | Tidal Drop;14;3;d5 | Cool Sip;0;3;heal12 | High Tide;0;1;fields | Rinse;0;2;heal7 clean | Group Shower;0;3;team6 | Slip and Slide;5;3;push2 | Soak;5;2;soak weak3 | Mist;0;2;wall2 heal4 | Undertow;7;3;gust | Splash Zone;7;3;bench3`,
    f: `Hot Nip;5;2 | Flame Tail;8;3;finish3 | Blaze Bump;18;5 | Fire Rain;14;3;d5 | Warm Up;0;2;boost11 | Heat Wave;0;1;fieldf | Sizzle;5;3;sting4 | Campfire Song;0;2;cheer3 | Overheat;17;4;recoil4 | Smoke Ring;7;3;gloom2 | Melt;10;3;crack | Last Ember;8;3;rage7 | Flash Start;5;3;fresh8`,
    b: `Leaf Flick;5;2 | Vine Swing;8;3;tangle4 | Tree Topple;18;5 | Seed Bomb;14;3;d5 | Grass Nap;0;3;heal10 shield3 | Flower Field;0;1;fieldb | Root Hug;6;3;tangle8 | Pollen Puff;4;2;weak5 | Spring Song;0;3;spring3 heal3 | Sap Sip;7;3;drain | Thorn Coat;0;2;shield6 thorns5 | Petal Dance;7;3;spark2 | Nettle Kiss;5;3;sting4`,
    t: `Pebble Toss;5;2 | Rock Roll;8;3;shield3 | Boulder Bump;18;5 | Landslide;14;3;d5 | Dig In;0;2;shield11 | Rocky Ground;0;1;fieldt | Stone Wall;0;2;wall3 shield4 | Quake;6;3;bench4 | Dust Cloud;7;3;gloom2 | Headbutt;12;3;recoil4 | Prickle Up;0;2;shield6 thorns6 | Heavy Paw;8;4;push2 | Crack;9;3;crack`,
    z: `Zap;5;2 | Static Kick;8;3;spark1 | Thunder Clap;18;5 | Storm Cloud;14;3;d5 | Charge Up;0;2;boost9 spark1 | Thunderstorm;0;1;fieldz | Jolt;4;3;push2 | Battery;0;2;spark3 shield5 | Short Circuit;8;3;steal2 | Chain Zap;6;3;bench3 | Quick Flick;3;1 | Buzz Off;5;3;tag | Power Grid;0;2;cheer3`,
    w: `Feather Flick;5;2 | Gust Kick;8;3;fresh3 | Whirl;15;5;clean shield4 | Cyclone;14;3;d5 | Deep Breath;0;2;heal7 clean | Tailwind;0;1;fieldw | Blow Away;7;3;gust | Hit and Fly;6;3;tag | Feather Bed;0;2;tag pass8 | Updraft;0;2;cheer3 | Dust Devil;7;3;gloom2 | Swoop;5;3;fresh8 | Clear Sky;0;2;team3 cleanall`,
    p: `Pounce;8;3 | Play Dead;0;2;guard heal3 | Cheer Squad;0;2;cheer3 | Tickle;4;2;weak5 | Treat Time;0;3;heal9 spark2 | Booby Trap;0;2;trap12 | Stare;0;2;tangle10 weak6 | Big Finish;6;3;finish8 | Behind Me;0;2;tag pass8 | Nose Boop;2;1 | Show Off;0;2;boost11 | Pep Talk;0;2;spark3 heal4`,
  };
  for (const el in LIB) LIB[el].split('|').forEach((q, i) => read(el + (i + 1), el, q));
  // ---- the pets. id element life strength hop hello | first two, third, (own), three, last | own move: element name;strength;ticks;words | Ten-Move the same way
  // The own move comes at level 4. hello: what it does when it hops in after ten ticks of rest
  const SETS = `
    pet8      s 59 1.12 2 weak4   | s1 s10 b7 s13 p4 s6 s4      | s Eight Hugs;8;3;tangle6 weak4       | s Ink Party;16;4;gloom3 bench4
    whale     s 66 0.94 3 shield6  | s1 s2 s11 t5 s8 s6 s4       | s Spout Shield;7;3;shield9          | s Big Blue Bounce;24;5;shield10
    axolotl   s 72 1.07 2 heal5    | s1 s7 b10 s5 s8 p2 b9       | s Grow Back;0;3;heal12 boost7       | s Smile Wave;14;4;team8 cleanall
    otter     s 55 1.12 1 spark1  | s1 p11 s2 t1 s12 p5 s9      | s Shell Tap;6;2;crack               | s Pearl Dive;22;4;drain
    narwhal   s 47 0.96 2 poke4   | s1 s2 z1 s4 z5 s9 p8        | s Horn Dive;9;3;finish7             | s Star Horn;27;4;crack
    penguin   s 53 0.9 2 mark     | s1 s9 w2 s11 s7 w9 s4       | s Belly Slide;6;3;push2 fresh5      | s Snow Day;15;4;push3 gloom2
    seal      s 54 0.98 2 boost4  | s1 s2 w1 p3 s13 w8 s6       | s Ball Trick;7;3;tag                | s Ball Storm;18;4;bench7
    jellyfish s 58 1.15 2 weak4    | s1 s10 z1 s11 z7 s8 b13     | s Glow Tickle;6;3;sting5            | s Moon Bloom;13;4;sting5 weak6
    puffer    s 70 1.17 3 thorns5  | s1 t11 s2 p2 s3 s12 t5      | s Round Up;0;2;shield10 thorns8      | s Pop Goes Roundy;20;4;thorns9
    seahorse  s 49 0.92 1 heal5   | s1 s7 b2 s9 w9 s6 b9        | s Loop Kick;9;3;spark2              | s Merry-Go-Round;17;4;push2 heal10
    manatee   s 81 1.1 3 heal6    | s1 s5 s2 b9 s8 s11 t7       | s Slow Cuddle;6;3;heal8             | s Group Cuddle;12;5;team11 wall2
    platypus  s 61 1.14 2 mark    | s1 t1 s2 b8 z7 s10 p6       | t Tail Plus Bill;9;3;pop2           | s Sum Total;20;4;pop2
    pet9      f 45 0.89 1 poke4   | f1 f5 p1 f7 p7 f13 f3       | f Nine Scratches;7;3;crack finish6  | f Ninth Life;18;4;rage14
    fox       f 47 1.06 1 mark    | f1 f2 w1 p6 f13 w8 f10      | f Step Ahead;7;3;spread        | f Twin Tail Twist;22;4;pop2
    drake     f 55 1.12 3 boost4  | f1 f2 t2 f9 f6 w2 f4        | f Find the X;10;3;crack             | f X Marks Fire;28;5;recoil4
    redpanda  f 52 1 2 heal5   | f1 b1 f2 f8 b9 p5 f7       | f Ring Tail Whip;7;3;mend7          | f Seven Stripes;16;4;cheer4
    pet5      f 54 1.04 2 spark1  | f1 p3 f2 s1 f5 f12 f11      | f High Five;6;2;spark2              | f Five Star Show;17;4;cheer4
    pug       f 64 1.01 3 shield5  | f1 p5 f2 p4 f10 t10 f3      | f Hot Pie;0;3;heal9 boost8          | f Pie for All;12;4;team8 boost8
    lion      f 56 1.01 3 cheer2  | f1 f2 p1 f8 f3 t13 p8       | f Prime Roar;8;3;weak7              | f King Size Roar;20;4;gloom3 weak6
    tiger     f 47 0.99 2 poke4   | f1 f2 z1 w7 f9 f13 p8       | f Zigzag Dash;9;3;fresh7            | f Lightning Stripes;26;4;fresh6
    phoenix   f 41 0.81 1 boost4  | f1 w1 f7 f12 w5 f6 w10      | f Warm Ashes;0;2;heal9 clean        | f Born Again;14;4;heal18
    salamander f 47 0.84 2 mark   | f1 f7 s1 f10 f11 f6 b8      | f Hot Steps;6;3;sting4 spread       | f Ring of Fire;14;4;sting6 bench4
    fennec    f 47 1.04 1 weak4   | f1 f13 w1 p7 f5 w8 f2       | f Sharp Ears;6;2;weak4              | f Sand Flash;21;4;gust
    dachshund f 48 0.86 2 shield5 | f1 t1 f2 t5 f12 p9 f4       | f Long Dash;9;3;fresh6              | f Hundred Steps;19;3
    camel     f 62 0.92 3 heal6    | f1 t2 f2 f8 t7 p5 f3        | f Double Hump;8;4;shield8 heal8     | f Desert Sun;17;5;fieldf shield10
    hummer    z 47 1.04 1 spark1  | z1 z11 w1 z12 b10 z8 z2     | z Sixty Beats;4;1                   | z Flower Rush;18;3;spark3
    pet6      z 51 0.99 2 poke4   | z1 b1 z2 b13 z10 p3 z13     | z Six Stings;4;2;sting3             | z Queen's Order;17;4;cheer4
    gecko     z 58 1.22 1 mark    | z1 b1 z7 s1 z9 b8 z4        | b Half and Half;10;3;pop2           | z Mix It Up;18;4;pop2 steal2
    ham       z 69 1.24 2 spark2   | z1 z8 p1 z3 t5 p11 z4       | z Wheel Power;13;4;spark1           | z Full Power;25;4;boost6
    cuckoo    z 44 0.79 2 push1   | z1 w1 z7 z4 p6 z6 w7        | z Alarm Clock;8;3;push2             | z Ten O'Clock;17;4;push4
    pup       z 56 1.02 2 boost4  | z1 p1 z2 f1 p9 z10 z5       | z Tail Wag;0;2;boost10 spark2       | z Plus Ten;24;4;spark2
    stingray  z 56 0.99 2 weak4    | z1 s1 z2 z9 s10 z7 z4       | z Deep Buzz;9;3;weak5 push1               | z Electric Sea;17;4;fieldz bench4
    firefly   z 43 0.86 1 cheer2  | z1 z5 f1 z13 b8 z12 z8      | z Night Light;3;2;cheer3      | z Bright Idea;15;4;cheer4 cleanall
    mouse     z 37 0.9 1 poke4   | z1 z11 p4 z9 t1 p6 z2       | z Tiny Zip;8;2                      | z Nano Storm;22;3
    zebra     z 57 1.1 2 shield5 | z1 z2 w2 t10 z13 z6 z3      | z Bar Code Kick;9;3;steal1 weak3    | z Highest Bar;23;4;finish8
    cheetah   z 44 0.93 1 mark    | z1 z11 p1 z12 f13 w2 z2     | z Fast Lap;6;2;fresh5         | z Top Speed;20;2
    robopup   z 60 0.95 3 shield6  | z1 t5 z8 z10 t13 z9 z4      | z Beep Beam;9;3;shield7             | z Byte Bigger;20;4;shield9 steal2
    dragonfly z 40 0.88 1 clean1  | z1 w1 s1 z7 w8 z2 w6        | z Cross Flight;7;2;clean            | z Axis Spin;18;4;tag pass8
    panda     b 73 1.16 3 heal6    | b1 p5 b2 t1 b5 p2 b3        | b Bamboo Break;0;3;heal10 shield8   | b Rolling Pip;21;5;heal10
    treefrog  b 55 1.08 1 tangle6 | b1 s1 b7 b13 s9 b6 b2       | b Tongue Zip;9;3;steal2             | b Root of Ten;16;4;tangle10 sting4
    cater     b 70 1.06 3 shield5  | b1 b8 p1 b10 b11 b9 b4      | b Munch Lunch;9;3;drain             | b Step by Step;14;4;spring4 boost8
    koala     b 69 1.1 3 heal5    | b1 b5 t1 b7 p7 b13 b3       | b Kilo Hug;8;3;tangle8 weak4        | b Ton of Hugs;18;5;tangle8 heal10
    sloth     b 75 1.11 3 weak5    | b1 b2 p4 b5 b3 w5 b4        | b Slow Swing;15;4                   | b Hang Time;25;5;wall2
    pet4      b 58 1.25 1 spark1  | b1 w1 b12 b8 p11 w8 b2      | b Lucky Clover;6;2;spark1           | b Four Leaf Luck;18;4;spark4
    pet7      b 57 1.01 2 shield5  | b1 b11 f1 b12 t5 b9 p3      | b Seven Wishes;0;3;heal7 cheer3     | b Lucky Seven;17;4;cheer4
    fawn      b 53 1.09 1 clean1  | b1 b2 w1 b6 w5 b12 w10      | b Blossom Bow;0;2;team5 cleanall    | b Spring Day;13;4;fieldb team8
    monkey    b 47 0.9 1 boost4  | b1 p1 b2 p6 z1 b4 p10       | b Banana Bunch;5;2;boost5           | b Five at Once;24;4;tag
    chameleon b 59 1.1 2 mark    | b1 s1 f1 z1 t1 w1 b7        | b Change Color;7;2;pop2             | b All the Colors;19;4;pop2 clean
    symma     b 52 0.93 1 wash1    | b1 w1 b8 w13 b9 w9 b10      | b Mirror Wings;4;2;thorns7          | b Perfect Mirror;14;4;thorns9 team6
    calf      b 67 0.98 3 heal6    | b1 t1 b9 p3 b6 s8 t7        | b Milk Break;0;2;mend12             | b Times Moo;18;5;team9
    squirrel  b 52 1.09 1 spark1  | b1 t1 b12 p6 b4 p12 b2      | t Nut Count;2;2;hoard               | b Winter Stash;17;4;spark3 shield8
    pet3      t 60 1.01 3 shield5 | t1 t2 b1 p10 t13 z11 t3       | t Three Horns;10;3;finish5          | t Triple Charge;27;5;crack
    hedgehog  t 55 0.93 2 thorns5  | t1 t11 t2 b1 t5 b13 t8      | t Right Angle;6;2;thorns5           | t Spike Ball;20;4;thorns9
    snail     t 74 0.97 3 shield7  | t1 t5 s1 t7 t2 s10 t4       | t Point One;4;2;shield7             | t Exactly Now;22;5;shield12
    turtle    t 72 1.01 3 heal5    | t1 t5 f1 p5 t7 s8 t3        | t Share a Slice;0;3;team6 shield8   | t Pizza Party;14;5;team10
    capybara  t 61 0.93 3 clean1   | t1 s1 t2 p4 s7 t9 t7        | t Even Mood;5;3;gloom3 heal5        | t Hot Spring;12;5;team9 wall3
    crab      t 51 0.92 2 poke4   | t1 t13 s1 t2 p6 t10 t6      | t Box Punch;10;3;rage9               | t Open the Box;24;4;rage10
    pet10     t 71 1.25 2 spark2   | t1 p1 t5 p5 f1 t2 t9        | t Piggy Bank;0;2;shield9 spark2     | t Break the Bank;26;4;recoil5 spark2
    meerkat   t 51 1.05 1 weak4   | t1 p7 t2 p9 w1 t8 p3        | t Fair Share;9;3;even               | t Look Out;15;4;wall3 weak6
    elephant  t 49 0.7 3 cheer2   | t1 t8 s1 t2 p3 s13 t3       | t Mega Stomp;12;4;bench7            | t Elephant Parade;20;5;bench6 cheer3
    armadillo t 57 0.89 2 shield6  | t1 t5 z1 t11 t2 t4 t7      | t Ball Mode;7;3;slam                | t Perfect Sphere;20;4;shield10
    mole      t 57 1.01 2 trap6   | t1 p6 t2 b1 t8 t6 t9        | t Below Zero;9;3;trap11             | t Minus Ten;24;4;steal3
    stego     t 67 1.02 3 shield5  | t1 f1 t5 t2 t7 t3 f11       | t Bar Chart;8;3;shield7             | t Off the Chart;25;5;boost8
    rhino     t 68 1.2 3 boost5  | t1 t10 t2 f5 t13 p1 t3      | t Cone Charge;12;4;fresh7           | t Gold Horn;29;5;crack
    owl       w 62 1.19 2 weak4    | w1 p7 w2 z7 w5 w13 w4       | w Percent Off;9;3;weak8             | w Hundred Percent;22;4;weak8
    kip       w 50 0.95 1 boost4  | w1 w12 p1 w8 t2 p11 w3      | w Hop by Ten;8;3;fresh7             | w Jump Kick;25;4;fresh4
    unicorn   w 56 0.98 2 heal5    | w1 w13 b1 w9 w5 b9 w2       | w Rainbow Wash;0;2;team4 cleanall spark1| w One of a Kind;15;4;team8 spark2
    lamb      w 49 0.71 2 shield6  | w1 w9 w2 b5 p2 w11 w6       | w Cloud Nap;0;2;heal7 shield5       | w Counting Sheep;14;4;push4 heal8
    pet2      w 55 1.08 2 clean1  | w1 s1 w2 s10 w11 s9 w7       | w Two Opinions;8;2;pop2             | w Double Quack;20;4;weak8
    parrot    w 43 0.78 1 cheer2  | w1 p3 w2 f1 w11 p4 w10      | w Say It Again;5;3;echo             | w Repeat After Me;17;4;cheer4
    flamingo  w 51 0.9 1 clean1  | w1 b1 s1 w5 b10 w2 s6       | w One Leg Twirl;8;3;heal7           | w Pink Sunset;17;4;heal10 clean
    falcon    w 43 0.98 1 poke4   | w1 w12 w2 z1 w8 p8 w4       | w Straight Arrow;11;3;crack          | w Full Vector;28;4;crack
    bat       w 54 1.03 1 mark    | w1 b10 w7 f1 w11 p7 w2      | w Upside Down;9;3;drain             | w Night Flight;19;4;drain gloom2
    glidesquirrel w 47 0.89 1 pass5 | w1 w8 b1 p6 w9 b12 w7     | w Long Glide;5;2;tag                | w Kite Festival;18;4;gust bench4
    chick     w 56 0.98 2 shield6  | w1 f12 w2 p2 p5 f9 w10      | w Peep Peep;5;2;rage6               | w Out of the Egg;19;4;rage10
    toucan    w 55 1.11 2 poke4   | w1 b13 w2 p4 b8 w7 w13       | w Big Bill;10;3;finish8              | w Beak and a Half;24;4;finish8
    wisp      w 54 1.10 1 boost5  | w1 f1 w2 f13 w8 f7 w10      | f Comet Tail;8;3;fresh5             | w Eleven Comets;26;4;fresh8
    hippocamp s 68 1.13 2 heal6   | s1 s2 b10 s5 s11 w2 s4      | s Breakwater;9;3;wall2              | s Full Fathom;18;4;fields team8
    stag      b 61 1.04 2 tangle6  | b1 b2 b11 w2 b9 t3 b4       | b Shady Crown;0;2;heal6 wall2       | b Acre in Bloom;18;4;spring4 tangle8
    griffin   w 49 1.0 1 boost5  | w1 w2 w8 z1 w12 f3 w4       | w Noon Dive;9;3;fresh5              | w Top of the Sky;24;4;cheer3
    golem     t 77 1.06 3 shield6  | t1 t2 t5 f1 t12 b3 t3       | t Cubit Fist;11;4;push1             | t Tower of Cubes;20;5;wall3 bench4
    wolf      f 63 1.21 2 mark    | f1 f2 t1 f7 f11 p1 f3       | f White Heat;8;3;sting2             | f A Thousand Degrees;23;4;sting5
    wyrm      z 61 1.1 2 push1    | z1 z2 s1 z3 z8 w2 z4        | z Big Hand;12;4;push1               | z Time Stands Still;24;5;push3
`;
  // The first move is each pet's own too: a small quick hit with a twist that fits it. Name;strength;ticks;words;how it looks (battle-fx.js: F flies, A in a bow, R rings, S cuts, C bites, T slaps down, I bumps, D runs in, O circles, B a bolt, X all colours)
  const ONE = {}; `
    pet8 Arm Tickle;2;1;;S3 | whale Water Spout;4;2;shield2;Adrop6 | axolotl Gill Wiggle;4;2;heal1;Fbubble4 | otter Clam Toss;5;2;pop2;AshellU1 | narwhal Horn Poke;4;2;crack fresh2;Fhorn1 | penguin Snowball;3;2;push1;Asball1 | seal Beach Ball;4;2;fresh3;Abball1 | jellyfish Soft Zing;3;2;sting1;Fgleam5
    puffer Puff Bump;4;2;thorns2;Ipuffb1 | seahorse Bubble Ring;5;2;clean;Rbubble | manatee Sleepy Splash;3;2;team1;Adrop3 | platypus Silly Quack;5;2;soak;Fsound3 | pet9 Cat Scratch;4;2;finish3;S3 | fox Fox Fire;4;2;weak2;Oflame3 | drake Ember Cough;5;2;soak;Fflame3 | redpanda Fluffy Swat;4;2;heal2;S1
    pet5 Star Toss;5;2;spark1;Fstar1 | pug Pug Snort;5;2;rage3;Fsmoke4 | lion Royal Paw;4;2;boost2;Tspaw | tiger Sneak Swipe;4;2;fresh4;S2 | phoenix Warm Feather;4;2;team1;Ffeather3 | salamander Toe Toast;4;2;sting1;Dflame | fennec Sand Kick;4;2;weak2;Adust5 | dachshund Dig and Nip;4;2;trap3;Ctooth
    camel Warm Spit;5;2;crack;Adot2 | hummer Beak Buzz;2;1;;Fneedle1 | pet6 Little Sting;4;2;sting1;Fbee1 | gecko Sticky Slap;4;2;tangle3;Tpalm | ham Cheek Pop;5;2;fresh3;Aseed3 | cuckoo Tick Peck;3;2;push1;Fdial1 | pup Happy Bump;4;2;boost2;Dpaw | stingray Fin Zap;4;2;steal1;B
    firefly Blink Blink;3;2;spark1;Fbulb1 | mouse Tiny Nip;3;1;;Ctooth | zebra Stripe Kick;5;2;crack;S4 | cheetah Race Bump;5;2;fresh5;Dgleam | robopup Small Byte;4;2;shield2;Fcube2 | dragonfly Wing Click;3;2;tag;Fwing2 | panda Bamboo Poke;4;2;heal2;Fbamboo1 | treefrog Tongue Tip;4;2;steal1;Fdrop1
    cater Leaf Munch;4;2;drain;Cleaf | koala Sleepy Squeeze;4;2;tangle3;Oleaf4 | sloth Lazy Slap;10;4;;Tpalm | pet4 Clover Flick;3;1;;Fclover31 | pet7 Dot Shot;4;2;shield2;Fdot7 | fawn Flower Nod;4;2;team1;Fflower3 | monkey Banana Toss;4;2;trap3;Abanana1 | chameleon Color Dab;5;2;pop2;X
    symma Wing Dust;4;2;weak2;Fpetal5 | calf Milk Splash;4;2;heal2;Amilk1 | squirrel Acorn Toss;3;2;spark1;Aacorn1 | pet3 Horn Nudge;5;2;finish2;Fhorn3 | hedgehog Little Roll;4;2;thorns2;Fspiky1 | snail Shell Knock;4;2;shield2;IshellU1 | turtle Snap and Hide;2;2;guard;Ctooth | capybara Long Yawn;4;2;gloom1;Fzed3
    crab Crab Pinch;4;2;tangle3;Cclaw | pet10 Coin Flip;3;2;spark1;Fcoin1 | meerkat Watch Stone;4;2;wall1;Aboulder1 | elephant Trunk Tap;5;2;boost1;Tfoot | armadillo Bowling Bump;6;2;recoil2;Drock | mole Dirt Flip;4;2;trap3;Adust6 | stego Plate Rattle;4;2;shield2;Rshard | rhino Nose Nudge;6;2;recoil1;Ihorn1
    owl Wise Wink;4;2;weak2;Feye2 | kip Hop Hit;4;2;fresh3;Tbigfoot | unicorn Rainbow Flick;4;2;clean;X | lamb Wool Toss;4;2;shield2;Acotton3 | pet2 Quack Quack;2;1;;Fsound2 | parrot Cheeky Tune;4;2;cheer1;Fnote3 | flamingo Pink Peck;5;2;clean;Fpetal2 | falcon Sky Nick;4;2;crack finish2;S1
    bat Echo Ping;4;2;drain;Rsound | glidesquirrel Hop and Swap;3;2;tag;Dleaf | chick Crumb Peck;3;1;;Fseed2 | toucan Berry Toss;4;2;weak2;Apom2 | wisp Comet Spark;5;2;fresh2;Fstar3 | hippocamp Foam Hoof;5;2;heal1;Tfoot | stag Blossom Nudge;4;2;tangle3;Fflower3 | griffin Golden Claw;5;2;crack;S3 | golem Block Knock;5;2;shield2;Dcube | wolf Ember Bite;4;2;sting1;Ctooth | wyrm Tick Zap;4;2;push1;B`.split(/[|\n]/).map(s => s.trim()).filter(Boolean).forEach(s => { const i = s.indexOf(' '), q = s.slice(i + 1).split(';'); ONE[s.slice(0, i)] = q; });
  D.PETS = {}; D.GUEST = { wisp: 1 }; // guest: nobody can own it
  D.LEGEND = { hippocamp: 'bay', stag: 'party', griffin: 'cape', golem: 'arena', wolf: 'pop', wyrm: 'clock' }; // legendary: joins only whoever wins its gym with 3 stars, and only one of them fits into a team
  for (const row of SETS.split('\n').map(s => s.trim()).filter(Boolean)) { const [head, lib, own, ten] = row.split('|').map(s => s.trim()), [id, el, hp, at, q, hi] = head.split(/\s+/), L = lib.split(/\s+/), h = /^([a-z]+)(\d*)$/.exec(hi); read(id + '_own', own[0], own.slice(2)); const t = read(id + '_ten', ten[0], ten.slice(2)); t.ten = 1; { const o = ONE[id], m = read(id + '_one', el, o.slice(0, 4).join(';')); m.fx = o[4]; L[0] = id + '_one'; } L.splice(3, 0, id + '_own'); D.PETS[id] = { id, el, hp: +hp, at: +at, q: +q, hello: [h[1], +h[2]], moves: L, ten: id + '_ten' }; }
  D.HELLO = { shield: 'gets a shield of #', mark: 'leaves its mark', push: 'the foe waits #@ longer', heal: 'heals #', spark: '# spark', boost: 'next hit # more', weak: 'the foe\u2019s next hit # less', poke: 'pokes for #', clean: 'washes the foe\u2019s shield off', wash: 'cleans the team', thorns: 'has thorns of #', cheer: 'cheers: all hits # more', tangle: 'tangles the foe', trap: 'digs a trap of #', pass: 'shields the one who left: #' };
  // what a pet knows at a level, in the order it was learned
  D.knows = (id, lv) => D.PETS[id].moves.filter((m, i) => lv >= D.LEARN[i]); D.next = (id, lv) => { const i = D.LEARN.findIndex(l => l > lv), q = lv < D.TENAT ? { lv: D.TENAT, move: D.PETS[id].ten } : null, r = i < 0 ? null : { lv: D.LEARN[i], move: D.PETS[id].moves[i] }; return !q ? r : !r || q.lv < r.lv ? q : r; };
  D.num = (m, w, lv, at = 1) => { const v = w === 'p' ? m.p * at : m[w]; return w !== 'p' && !D.WORDS[w][0] ? v : Math.max(v ? 1 : 0, Math.round(v * D.grow(lv || 1))); };
  D.say = (m, lv = 1) => { const L = []; if (m.d) L.push(`Lands ${m.d}@ later.`); if (m.field) L.push(`${D.FIELD[m.field].name}: ${D.EL[m.field].name} hits ${D.num({ more: D.FIELD[m.field].more || D.FIELD.more }, 'more', lv)} more. ${D.FIELD[m.field].say}.`); for (const w in D.WORDS) if (m[w] && w !== 'field') L.push(D.WORDS[w][1].replace('#', D.num(m, w, lv)).replace(/\b1 (more sparks|sparks)\b/, (a, b) => '1 ' + b.replace(/s$/, ''))); return L.join(' '); };
  D.WORDS.more = [1, ''];
  return D;
})();
if (typeof module !== 'undefined') module.exports = DUELDATA;

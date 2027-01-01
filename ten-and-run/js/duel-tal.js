// Pet battles: the talents. Owner: battles. Every pet has one that no other pet has: one simple rule, always on, so that each of them wants to be played in its own way. duel.js knows what the words do.
//   DUELTAL[id] { name, say (# = its number, grown with the level), on: when, if: only then, fx: [[what, n]], mod: { word: n } }      DUELTAL.text(id, lv) the sentence with its number
//   when: hop (rested), leave (swap or tag, to a friend), foehop, turn, rest (each own turn on the bench), dealt, pop, ko, hurt, low (first time under half), out, support (a move that does not hit), big (a move of 4 ticks or more)
const DUELTAL = (() => {
  const T = {}, ON = ['hop', 'leave', 'foehop', 'turn', 'rest', 'dealt', 'pop', 'ko', 'hurt', 'low', 'out', 'support', 'big'];
  // id = name | rule | sentence
  const L = `
    pet8 = Eight Arms | dealt:quick weak2 | Quick hits make the foe # weaker.
    whale = Big Body | mod less1 heavy1 | Loses # less. Nothing pushes it away.
    axolotl = Regrow | rest heal2 | Resting: heals # every turn.
    otter = Shell Keeper | pop shield6 | Every pop it makes: shield #.
    narwhal = Pointy Start | mod fresh3 freshcrack1 | First hit after hopping in: # more, breaks shields.
    penguin = Slippery Exit | leave push1 | Swaps out: the foe waits # longer.
    seal = Juggler | mod other2 | A new move each time: # more.
    jellyfish = Touch Me Not | hurt sting1 | Whoever hits it gets stung for #.
    puffer = Bigger and Bigger | hurt boost2 | Every hit it takes: next hit # more.
    seahorse = Pass It On | leave fboost5 | The friend who comes in hits # more.
    manatee = Gentle Giant | mod healer3 | All its healing: # more.
    platypus = Bit of Everything | mod keep1 | Its pops leave a new mark.
    pet9 = Nine Lives | mod last1 | Stays in with # life, once.
    fox = Trickster | foehop weak4 | A foe hops in: its next hit # less.
    drake = X Factor | mod strong4 | Its strong hits: # more.
    redpanda = Cozy Tail | turn benchheal1 | Every turn: resting friends heal #.
    pet5 = High Five | mod spark5x2 | With 5 sparks or more: hits # more.
    pug = Second Helping | mod over1 | Healing too much? The rest becomes a shield.
    lion = King of the Ring | foehop steal1 | A foe hops in: it takes # spark.
    tiger = Ambush | mod foefresh4 | Hits # more when the foe just hopped in.
    phoenix = Warm Goodbye | out team6 | When it goes out, all friends heal #.
    salamander = Hot Skin | hurt markfoe1 | Whoever hits it gets a Fire mark.
    fennec = Big Ears | mod late1 notrap1 | Traps miss it. Late hits hurt half.
    dachshund = Digger Dog | leave trap5 | Swaps out: digs a trap of #.
    camel = Water Hump | low heal9 | First time below half: heals #.
    hummer = Nonstop | mod combo1 | Quick hits in a row: # more each time.
    pet6 = Swarm | mod friends1 | Hits # more for every friend still in.
    gecko = Sticky Feet | mod heavy1 slip1 | Cannot be pushed, blown out or tangled.
    ham = Big Wheel | big spark1 | Every slow move: # more spark.
    cuckoo = Tick Tock | mod pushpoke3 | Making the foe wait also costs it #.
    pup = Loyal | mod dead3 | For every friend knocked out: hits # more.
    stingray = Shock Skin | hurt push1 | Whoever hits it waits # longer.
    firefly = Night Lamp | mod early2 | Its Ten-Move needs # sparks less.
    mouse = Too Small | mod dodge1 | The first hit after it hops in hurts half.
    zebra = Zigzag Kick | mod crackall1 | All its hits break shields.
    cheetah = Head Start | mod start1 | Its first move after hopping in is quicker.
    robopup = Firewall | mod nomark1 | No marks stick to it. No pops!
    dragonfly = Four Wings | mod wings1 | Swaps to it or from it are quick.
    panda = Always Snacking | turn heal1 | Every turn: heals #.
    treefrog = Sticky Tongue | dealt:strong steal1 | Strong hits take # spark.
    cater = Still Growing | turn boost1 | Every turn it waits: next hit # more.
    koala = Holds On | mod grip1 | The foe swaps slower.
    sloth = Slow but Strong | mod big3 | Slow moves: # more.
    pet4 = Lucky Fourth | mod count4x7 | Every fourth hit: # more.
    pet7 = Lucky Dots | mod lessfull3 | At full life it loses # less.
    fawn = Good Morning | leave fheal5 | The friend who comes in heals #.
    monkey = Banana Peel | foehop poke3 | A foe hops in: it slips and loses #.
    chameleon = Blends In | mod shift1 | Becomes the element of its last move.
    symma = Mirror | mod mirror1 | Gives every trick back: weak, sting, tangle.
    calf = Milk Round | hop team3 | Hops in rested: everyone heals #.
    squirrel = Stash | leave spark1 | Swaps out: # more spark.
    pet3 = Three in a Row | mod count3x6 | Every third hit: # more.
    hedgehog = Prickles | mod spike2 | Whoever hits it loses #.
    snail = Shell Builder | turn addshield2 | Every turn: # more shield.
    turtle = Shell Nap | mod lesslow3 | Below half it loses # less.
    capybara = So Calm | mod calm1 | Foes get no sparks from strong hits or pops.
    crab = Grumpy | hurt:big boost5 | A big hit makes its next hit # stronger.
    pet10 = Full Bank | mod spark10x4 | With 10 sparks: hits # more.
    meerkat = Lookout | mod lookout1 | Resting: your pet loses # less at every hit.
    elephant = Never Forgets | mod grudge4 | Hits # more whoever has hit it.
    armadillo = Roll Up | support guard1 | After a helping move it loses only half.
    mole = Wobbly Ground | ko trap9 | Knocks a foe out: digs a trap of #.
    stego = Strong Plates | mod shielded3 | Hits # more while it has a shield.
    rhino = Unstoppable | mod nosoft1 | Its hits are never weak.
    owl = Sees It Coming | mod foelow4 | Hits # more when the foe is below half.
    kip = Spring Legs | mod fresh5 | First hit after hopping in: # more.
    unicorn = All the Colors | mod colors1 | Hits # more for every other element in the team.
    lamb = So Fluffy | hurt weak2 | Whoever hits it: next hit # less.
    pet2 = Double Trouble | mod count2x3 | Every second hit: # more.
    parrot = Once More | mod lasts8 | Its team songs last longer.
    flamingo = Good Balance | mod full3 | At full life: hits # more.
    falcon = First Look | mod nomarkhit3 | Hits # more when the foe has no mark.
    bat = Night Snack | dealt heal1 | Every hit heals it #.
    glidesquirrel = Soft Landing | leave fshield4 | The friend who comes in gets a shield of #.
    chick = Brave Chick | mod low4 | Below half: hits # more.
    toucan = Cheeky Beak | mod bad4 | Hits # more a foe that is weak, stung or tangled.
    wisp = Comet Rush | ko spark4 | Knocks a foe out: # sparks.
    hippocamp = Endless Tide | turn team1 | Every turn: the whole team heals #.
    stag = In Full Bloom | support boost4 spark1 | After a helping move, its next hit is stronger (+#) and you get a spark.
    griffin = Morning Glory | leave cheer2 | When it swaps out, your whole team hits harder (+#).
    golem = Master Builder | big tshield3 | Every slow move: a shield of # for the whole team.
    wolf = Too Hot | mod noheal1 | While it fights, the foes cannot heal.
    wyrm = Time Bender | mod time1 | Its slow moves are quicker.`;
  const FIX = { heavy: 1, freshcrack: 1, keep: 1, last: 1, over: 1, late: 1, notrap: 1, slip: 1, early: 1, dodge: 1, crackall: 1, start: 1, nomark: 1, wings: 1, grip: 1, shift: 1, mirror: 1, calm: 1, nosoft: 1, lasts: 1, push: 1, spark: 1, steal: 1, markfoe: 1, guard: 1, lookout: 1, combo: 1, friends: 1, colors: 1, noheal: 1, time: 1 }; // these do not grow with the level
  for (const row of L.split('\n').map(s => s.trim()).filter(Boolean)) { const [head, rule, say] = row.split(' | '), [id, name] = head.split(' = '), w = rule.split(' '), t = { id, name, say, on: '', if: '', fx: [], mod: {}, n: 0, w: '' }, num = s => { const q = /^([a-z]+?)(?:(\d+)x)?(\d+)$/.exec(s); return [q[1], +q[3], +q[2] || 0]; }; const [on, cond] = w.shift().split(':'); for (const s of w) { const [k, n, x] = num(s); if (!t.w) { t.w = k; t.n = n; } if (on === 'mod') { t.mod[k] = n; if (x) t.mod[k + 'At'] = x; } else t.fx.push([k, n]); } if (on !== 'mod') { if (!ON.includes(on)) throw Error('talent ' + row); t.on = on; t.if = cond || ''; } T[id] = t; }
  const grow = lv => 1 + .06 * ((lv || 1) - 1), num = (k, n, lv) => FIX[k] ? n : Math.max(1, Math.round(n * grow(lv)));
  Object.defineProperty(T, 'num', { value: num }); Object.defineProperty(T, 'text', { value: (id, lv) => { const t = T[id]; return t ? t.say.replace('#', num(t.w, t.n, lv)) : ''; } });
  return T;
})();
if (typeof module !== 'undefined') module.exports = DUELTAL;

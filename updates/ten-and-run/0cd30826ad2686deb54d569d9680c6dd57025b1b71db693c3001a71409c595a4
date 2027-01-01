// Pet battles: charms (one for each pet) and ribbons (one for the team, comes with a battle costume). Owner: battles. Small on purpose: a full set moves an even battle by about 10 in 100 at most (test/duel-sim.cjs gear).
//   DUELGEAR.CHARMS[id] / RIBBONS[id] { name, say, cost, ic, and words duel.js knows }
const DUELGEAR = (() => {
  const C = {
    snack: { name: 'Berry Snack', say: 'Heals 6 when half its life is gone, once', cost: 300, snack: 6 },
    band: { name: 'Bubble Band', say: 'Starts with a shield of 5', cost: 300, shield: 5 },
    bell: { name: 'Jingle Bell', say: '1 spark at the first hop in', cost: 400, hopspark: 1 },
    boots: { name: 'Little Boots', say: 'Hops in a bit faster', cost: 600, hop: 1 },
    scarf: { name: 'Strong Scarf', say: 'All hits: 1 more', cost: 700, hit: 1 },
    cushion: { name: 'Fluffy Cushion', say: '4 more life', cost: 300, hp: 4 },
    soap: { name: 'Slippery Soap', say: 'Cannot be tangled', cost: 500, slip: 1 },
    socks: { name: 'Heavy Socks', say: 'Cannot be pushed or blown out', cost: 500, heavy: 1 },
    cactus: { name: 'Cactus Pin', say: 'Whoever hits it loses 1', cost: 500, spike: 1 },
    penny: { name: 'Lucky Penny', say: 'Its pops hit for 3 more', cost: 600, pop: 3 },
    blanket: { name: 'Warm Blanket', say: 'Heals 2 when it hops in', cost: 500, hopheal: 2 },
    shades: { name: 'Cool Shades', say: 'Its hits cannot be made weaker', cost: 500, cool: 1 },
    umbrella: { name: 'Tiny Umbrella', say: 'Late-landing moves hurt only half', cost: 500, umbrella: 1 },
    plaster: { name: 'Star Plaster', say: 'Stings do nothing', cost: 400, nosting: 1 },
    whistle: { name: 'Tin Whistle', say: 'Its first hit: 4 more', cost: 400, first: 4 },
    rocket: { name: 'Rocket Pin', say: 'Its Ten-Move: 3 more', cost: 600, ten: 3 },
    clover: { name: 'Glass Clover', say: 'More than half its life? Then no hit knocks it out, once', cost: 900, last: 1 },
    bed: { name: 'Pocket Bed', say: 'Heals 1 at each turn while it rests', cost: 700, bed: 1 },
  };
  const R = {
    captain: { name: 'Captain Ribbon', say: 'The first pet starts with a shield of 5', start: 5 },
    spark: { name: 'Spark Ribbon', say: 'Start with 1 more spark', spark: 1 },
    heart: { name: 'Heart Ribbon', say: 'Everyone has 2 more life', hp: 2 },
    cheer: { name: 'Cheer Ribbon', say: 'All hits 1 more until tick 20', cheer: 1 },
    wall: { name: 'Castle Ribbon', say: 'Lose 1 less at every hit until tick 20', wall: 1 },
    brave: { name: 'Brave Ribbon', say: 'The last pet standing hits for 3 more', brave: 3 },
    wind: { name: 'Swift Ribbon', say: 'The first swap takes 1 tick', swift: 1 },
    star: { name: 'Star Ribbon', say: 'Every Ten-Move also heals 4', star: 4 },
  };
  for (const id in C) C[id].id = id; for (const id in R) R[id].id = id;
  return { CHARMS: C, RIBBONS: R };
})();
if (typeof module !== 'undefined') module.exports = DUELGEAR;

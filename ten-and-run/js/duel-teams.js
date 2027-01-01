// Pet battles: who stands on the other side. Owner: battles. DUELTEAMS.GYM[region] six gyms with three trainers and a leader each, .FINAL, .IDEAS teams with a plan (practice ring, tips), .LEND the pets a child may borrow.
//   DUELTEAMS.team(who, star) -> { pets, ribbon } for DUEL.new      A team line: 'pet pet pet pet'; levels per star come from the gym's table; moves are picked by DUELTEAMS.moves(id, lv)
const DUELTEAMS = (() => {
  const D = typeof DUELDATA !== 'undefined' ? DUELDATA : require('./duel-data.js'), T = {};
  // four moves that go together: own move, a good hit of its own element, a hit of another element (for pops), the best helper it knows
  const help = m => (m.team || m.heal || m.shield || m.boost || m.cheer || m.gloom || m.wall || m.spring || m.field || m.guard || m.trap || m.push || m.tangle || m.weak ? 1 : 0), worth = m => m.p / Math.max(1, m.c) + (m.d ? -.4 : 0) + help(m) * .5 + (m.tag ? .3 : 0);
  T.moves = (id, lv) => { const K = D.knows(id, lv), p = D.PETS[id], M = K.map(k => D.MOVES[k]), out = [], put = L => { const m = L.filter(m => !out.includes(m.id)).sort((a, b) => worth(b) - worth(a))[0]; if (m && out.length < 4) out.push(m.id); }; put(M.filter(m => m.el === p.el && m.p && m.c > 1)); put(M.filter(m => /_own$/.test(m.id))); put(M.filter(m => m.p && m.el !== p.el && m.el !== 'p')); put(M.filter(m => !m.p)); for (let i = 0; i < 4; i++) put(M); return K.filter(k => out.includes(k)); };
  const tr = (name, body, wear, say, ...teams) => ({ name, body, wear, say, teams });
  // wear: outfit of the runner's body. teams: one line for each star
  T.GYM = {
    bay: { el: 's', name: 'Wave Gym', lv: [[1, 1, 1, 2], [4, 4, 5, 5], [7, 7, 7, 8]], foe: 'elle', charm: 'band', ribbon: 'wind', prize: 'Wave Badge', who: [
      tr('Milo', 'dash', { hair: 'mop', top: 'raincoat', bottom: 'shorts', shoes: 'flippers' }, 'I practice every day!', 'otter pup', 'otter seal puffer crab', 'otter seal puffer penguin'),
      tr('Ona', 'glide', { hair: 'long', top: 'crop', bottom: 'grass', shoes: 'sneakers' }, 'Here comes the tide!', 'seahorse crab', 'seahorse penguin axolotl gecko', 'jellyfish penguin axolotl firefly'),
      tr('Finn', 'stomp', { hat: 'shark', top: 'tee', bottom: 'cargo', shoes: 'boots' }, 'Big and wet. That is me.', 'whale seal platypus', 'whale manatee platypus turtle', 'whale manatee platypus snail'),
    ], boss: ['narwhal penguin pet8 flamingo', 'narwhal pet8 penguin flamingo', 'narwhal pet8 penguin hippocamp'], say: 'I never lose. Not at anything.' },
    party: { el: 'b', name: 'Garden Gym', lv: [[2, 2, 2, 3], [5, 5, 5, 6], [8, 8, 8, 9]], foe: 'surprise', charm: 'soap', ribbon: 'heart', prize: 'Flower Badge', who: [
      tr('Poppy', 'glide', { hat: 'flowers', top: 'sweater', bottom: 'skirt', shoes: 'sneakers' }, 'Smell the flowers first!', 'pet4 fawn', 'pet4 fawn symma lamb', 'pet4 fawn symma lamb'),
      tr('Basil', 'wall', { hat: 'frog', top: 'overalls', bottom: 'jeans', shoes: 'boots' }, 'Slow is strong.', 'koala cater', 'koala cater sloth treefrog', 'koala calf sloth treefrog'),
      tr('Maple', 'dash', { hat: 'bear', top: 'hoodie', bottom: 'joggers', shoes: 'hightops' }, 'Nuts! I mean: hello!', 'squirrel monkey calf', 'squirrel monkey panda pet3', 'squirrel monkey panda pet3'),
    ], boss: ['pet7 chameleon panda unicorn', 'pet7 chameleon treefrog unicorn', 'pet7 chameleon sloth stag'], say: 'Surprise! It is a battle!' },
    cape: { el: 'w', name: 'Sky Gym', lv: [[2, 2, 3, 3], [5, 5, 6, 6], [9, 9, 9, 9]], foe: 'elle', charm: 'boots', ribbon: 'wind', prize: 'Wing Badge', who: [
      tr('Skye', 'glide', { hat: 'goggles', top: 'bomber', bottom: 'leggings', shoes: 'hightops', back: 'kite' }, 'Catch me up there!', 'kip chick', 'kip falcon chick parrot', 'kip falcon chick parrot'),
      tr('Dusty', 'dash', { hat: 'prop', top: 'tee', bottom: 'cargo', shoes: 'sneakers' }, 'Feel that wind?', 'pet2 lamb', 'pet2 lamb owl pet7', 'pet2 lamb owl pet7'),
      tr('Nova', 'wall', { hat: 'space', top: 'spacesuit', bottom: 'joggers', shoes: 'moon' }, 'Three, two, one, battle!', 'bat toucan glidesquirrel', 'bat toucan glidesquirrel tiger', 'bat toucan glidesquirrel phoenix'),
    ], boss: ['wisp flamingo unicorn narwhal', 'wisp flamingo unicorn narwhal', 'wisp flamingo unicorn griffin'], say: 'Meet Wisp. We want a rematch!' },
    arena: { el: 't', name: 'Rock Gym', lv: [[3, 3, 3, 4], [6, 6, 6, 7], [9, 9, 9, 9]], foe: 'catch', charm: 'band', ribbon: 'wall', prize: 'Rock Badge', who: [
      tr('Rocky', 'stomp', { hair: 'mohawk', top: 'overalls', bottom: 'cargo', shoes: 'boots' }, 'You shall not pass!', 'capybara snail', 'capybara snail turtle koala', 'capybara snail turtle manatee'),
      tr('Gemma', 'wall', { hair: 'buns', top: 'sweater', bottom: 'leggings', shoes: 'boots' }, 'I dig this!', 'mole hedgehog', 'mole hedgehog armadillo pet6', 'mole hedgehog armadillo pet6'),
      tr('Boulder Bo', 'stomp', { hat: 'geckohood', top: 'dino', bottom: 'bubble', shoes: 'boots' }, 'Stomp! Stomp! Stomp!', 'stego crab pet3', 'stego crab pet3 dragonfly', 'stego rhino pet3 dragonfly'),
    ], boss: ['elephant meerkat rhino pug', 'elephant meerkat rhino pug', 'elephant meerkat rhino golem'], say: 'I catch everything. Watch!' },
    pop: { el: 'f', name: 'Fire Gym', lv: [[3, 3, 4, 4], [6, 7, 7, 7], [9, 9, 9, 10]], foe: 'kernel', charm: 'whistle', ribbon: 'cheer', prize: 'Flame Badge', who: [
      tr('Ember', 'dash', { hair: 'flame', top: 'hero', bottom: 'joggers', shoes: 'rockets' }, 'Hot, hotter, me!', 'fennec tiger', 'fennec tiger cheetah pet9', 'fennec tiger cheetah pet9'),
      tr('Pepper', 'glide', { hat: 'cowboy', top: 'crop', bottom: 'jeans', shoes: 'boots' }, 'A little spice?', 'camel dachshund', 'camel dachshund pug crab', 'camel dachshund pug crab'),
      tr('Chef Ash', 'stomp', { hat: 'donut', top: 'gown', bottom: 'stripes', shoes: 'sneakers' }, 'Order up: one battle!', 'salamander redpanda lion', 'salamander redpanda lion pet10', 'salamander redpanda lion pet10'),
    ], boss: ['drake phoenix pet5 elephant', 'drake phoenix pet5 elephant', 'drake phoenix elephant wolf'], say: 'It gets hot in here. Pop!' },
    clock: { el: 'z', name: 'Clock Gym', lv: [[4, 4, 4, 4], [7, 7, 7, 8], [10, 10, 10, 10]], foe: 'zero', charm: 'penny', ribbon: 'spark', prize: 'Bolt Badge', who: [
      tr('Tilda', 'wall', { hat: 'alarm', top: 'robot', bottom: 'leggings', shoes: 'springs' }, 'Right on time!', 'cuckoo ham', 'cuckoo ham robopup owl', 'cuckoo ham robopup owl'),
      tr('Sparky', 'dash', { hair: 'spikes', top: 'bomber', bottom: 'jeans', shoes: 'rockets' }, 'Zip! Zap! Your turn!', 'mouse cheetah', 'mouse cheetah hummer fox', 'mouse cheetah hummer fox'),
      tr('Luna', 'glide', { hat: 'wizard', top: 'gown', bottom: 'skirt', shoes: 'moon' }, 'The stars said: you win. Maybe.', 'firefly zebra stingray', 'firefly zebra stingray symma', 'firefly zebra stingray symma'),
    ], boss: ['pet6 gecko pup crab', 'pet6 gecko dragonfly crab', 'pup gecko dragonfly wyrm'], say: 'Zero wins. Zero losses. Zero fear!' },
  };
  T.FINAL = { name: 'Dot', foe: 'dot', say: 'Ten Ticks. I am the tenth. Ready?', team: 'pup unicorn drake whale', lv: 11, charm: ['snack', 'bell', 'socks', 'cushion'] };
  // the size of a team and how well it is played, for each of the four battles of a visit, per star
  // what the trainers of a gym are fond of: each gym has its own way to fight
  T.STYLE = { s: { heal: .12, spring: .1, shield: .06 }, b: { tangle: .14, sting: .1, heal: .05 }, w: { swap: .16, tag: .14, fresh: .06 }, t: { shield: .14, wall: .1, thorns: .1 }, f: { boost: .1, big: .14, recoil: .1, finish: .06 }, z: { push: .12, spark: .12, ten: .15 } };
  T.SKILL = [[0, 0, 1, 1], [0, 1, 1, 2], [1, 2, 3, 3]]; T.SIZE = [[2, 2, 3, 4], [3, 3, 4, 4], [4, 4, 4, 4]];
  T.make = (line, lv, o = {}) => ({ pets: line.split(' ').map((id, i) => ({ id, lv, moves: T.moves(id, lv), charm: o.charm ? Array.isArray(o.charm) ? o.charm[i] : i ? '' : o.charm : '' })), ribbon: o.ribbon || '' });
  // battle i (0..3, 3 = leader) of a gym at 1..3 stars -> { name, say, body, wear | foe, team, skill, lv }
  T.foe = (g, star, i) => { const G = T.GYM[g], lv = G.lv[star - 1][i], skill = T.SKILL[star - 1][i]; if (i === 3) return { boss: 1, style: T.STYLE[G.el], foe: G.foe, say: G.say, lv, skill, team: T.make(G.boss[star - 1], lv, star > 1 ? { charm: G.charm, ribbon: star > 2 ? G.ribbon : '' } : {}) }; const q = G.who[i]; return { style: T.STYLE[G.el], name: q.name, body: q.body, wear: q.wear, say: q.say, lv, skill, team: T.make(q.teams[star - 1].split(' ').slice(0, T.SIZE[star - 1][i]).join(' '), lv) }; };
  T.final = () => ({ boss: 1, final: 1, foe: 'dot', name: 'Dot', say: T.FINAL.say, lv: T.FINAL.lv, skill: 4, team: T.make(T.FINAL.team, T.FINAL.lv, T.FINAL) });
  // teams with a plan: rivals in the practice ring, ideas for the team page, and the yardsticks of the balance (test/duel-sim.cjs teams)
  T.IDEAS = [
    { id: 'tide', name: 'Tide Team', plan: 'Make High Tide, hop in, heal.', team: 'manatee jellyfish pet8 parrot', mv: { manatee: 's5 s2 s11 manatee_own', jellyfish: 'jellyfish_one s10 s11 z1', pet8: 's4 s6 s13 pet8_own', parrot: 'p3 w2 parrot_own f1' } },
    { id: 'sun', name: 'Sun Squad', plan: 'Heat Wave stops all healing. Then hit!', team: 'camel tiger drake parrot', mv: { camel: 't2 camel_one f8 t7', tiger: 'z1 f9 tiger_one b2', drake: 't2 drake_own w2 f6', parrot: 'w2 f1 parrot_one parrot_own' } },
    { id: 'garden', name: 'Garden Club', plan: 'Grow, heal, tangle, wait.', team: 'treefrog fawn sloth parrot', mv: { treefrog: 'treefrog_one s9 b2 s1', fawn: 'w1 fawn_own b2 w5', sloth: 'b5 sloth_own b2 w5', parrot: 'p3 w2 parrot_own f1' } },
    { id: 'castle', name: 'Castle Crew', plan: 'Shields and walls first.', team: 'snail armadillo monkey pet7', mv: { snail: 't5 snail_own s10 t4', armadillo: 't2 armadillo_own z1 t11', monkey: 'monkey_own p6 z1 b4', pet7: 'pet7_one b11 f1 pet7_own' } },
    { id: 'storm', name: 'Storm Gang', plan: 'Pop marks, fill sparks, Ten-Move!', team: 'zebra stingray platypus ham', mv: { zebra: 't10 z6 z2 zebra_one', stingray: 'z7 s10 s1 z4', platypus: 't1 b8 s10 p6', ham: 'z8 t5 p1 ham_own' } },
    { id: 'hop', name: 'Hop Hop', plan: 'Hit and hop. Never stand still.', team: 'glidesquirrel falcon seal narwhal', mv: { glidesquirrel: 'p6 glidesquirrel_one w8 glidesquirrel_own', falcon: 'w12 falcon_one z1 p8', seal: 'seal_one w8 seal_own s2', narwhal: 'z1 narwhal_own s4 z5' } },
    { id: 'pop', name: 'Pop Stars', plan: 'Mark with one, pop with another.', team: 'chameleon pet2 fox panda', mv: { chameleon: 'z1 s1 f1 t1', pet2: 's9 w11 w2 s7', fox: 'f2 fox_one w8 p6', panda: 'b2 b5 t1 b3' } },
    { id: 'cheer', name: 'Cheer Team', plan: 'Cheer first, then many small hits.', team: 'parrot redpanda fox snail', mv: { parrot: 'p3 parrot_one parrot_own w2', redpanda: 'b1 f2 redpanda_own f8', fox: 'f2 w1 f10 f13', snail: 't5 snail_own s1 t4' } },
    { id: 'ouch', name: 'Prickle Pals', plan: 'Let them hit. It stings!', team: 'hedgehog symma pet9 salamander', mv: { hedgehog: 'b1 t8 hedgehog_own hedgehog_one', symma: 'w1 b8 w13 symma_one', pet9: 'p7 f7 f13 f3', salamander: 's1 f7 b8 salamander_own' } },
    { id: 'rain', name: 'Rainbow', plan: 'Four elements: a strong one for everyone.', team: 'pup drake whale pet3', mv: { pup: 'z5 z10 f1 p9', drake: 'f9 w2 t2 f4', whale: 's3 t5 s8 s4', pet3: 'b1 pet3_own t3 t6' } },
  ];
  T.idea = (q, lv) => ({ pets: q.team.split(' ').map(id => { const K = D.knows(id, lv), w = q.mv && q.mv[id] ? q.mv[id].split(' ').filter(m => K.includes(m)) : []; for (const m of T.moves(id, lv)) if (w.length < 4 && !w.includes(m)) w.push(m); return { id, lv, moves: w }; }), ribbon: '' });
  T.LEND = ['seal', 'fennec', 'squirrel', 'armadillo', 'zebra', 'parrot', 'pup', 'crab', 'lamb', 'fawn', 'penguin', 'pug'];
  return T;
})();
if (typeof module !== 'undefined') module.exports = DUELTEAMS;

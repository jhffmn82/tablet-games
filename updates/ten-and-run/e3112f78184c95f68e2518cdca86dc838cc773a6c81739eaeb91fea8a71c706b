// The journey through the six regions: what is open, how far a child is, stars, souvenirs. Owner: ui thread. No screen in here (map and cards: map.js), so tests can play it in Node.
//   JOURNEY.data { v, region, step, station, stars: { bay: [1, 0, 1] }, souvenirs: [], open: { bay: 1 }, met: {}, done: { bay: 1 }, end: 1 once the Clockworks are through }   JOURNEY.cfg(id) what APP.start needs   JOURNEY.next() where Play leads   JOURNEY.event(e, R)
//   Bay first; then party and cape in any order; finishing either opens arena and pop; all five done: the Clockworks; then the endless road. A place opens by finishing regions, never by coins or by the level of the math.
const JOURNEY = (() => {
  const J = {}, G = n => { try { return (0, eval)(`typeof ${n} === 'undefined' ? null : ${n}`); } catch (e) { return null; } };
  J.LIST = ['bay', 'party', 'cape', 'arena', 'pop', 'clock'];
  // rule: as short as it can be. foe: who waits at the end (race: the rival, nobody to be freed)
  J.REGION = {
    bay: { name: 'Big Wave Bay', rule: 'Tide is rising!', foe: 'elle', race: 1 }, party: { name: 'Cake Street', rule: 'Stand on light!', foe: 'surprise' }, cape: { name: 'Countdown Cape', rule: 'Run upside down!', foe: 'elle', race: 1 },
    arena: { name: 'Last-Shot Arena', rule: 'Jump and shoot!', foe: 'catch' }, pop: { name: 'Mount Pop', rule: 'Wait for the glow, jump!', foe: 'kernel' }, clock: { name: 'The Clockworks', rule: 'Run it twice!', foe: 'zero' },
  };
  J.FOE = { elle: { name: 'Elle Ven', tone: 'yel' }, surprise: { name: 'Sir Surprise', tone: 'pnk' }, catch: { name: 'Captain Catch', tone: 'org' }, kernel: { name: 'Old Kernel', tone: 'yel' }, zero: { name: 'Zero', tone: 'red' } };
  // one of two after each region. say: at most six words
  J.SOUVENIR = {
    flippers: { at: 'bay', name: 'Flippers', say: 'Water and holes: just a splash!' }, lighthouse: { at: 'bay', name: 'Lighthouse', say: 'More room between obstacles.' }, popper: { at: 'party', name: 'Party Popper', say: 'Right answers clear the road.' }, cake: { at: 'party', name: 'Leftover Cake', say: 'One more heart in every place.' },
    moonboots: { at: 'cape', name: 'Moon Boots', say: 'Jump higher and float longer.' }, countdown: { at: 'cape', name: 'Countdown', say: 'Power is full when Zero is at 5.' }, ball: { at: 'arena', name: 'Bouncy Ball', say: 'A ball clears the way, once.' }, jersey: { at: 'arena', name: 'Jersey', say: 'Two Ticks run with you at once.' },
    sauce: { at: 'pop', name: 'Hot Sauce', say: 'Run faster, coins count double.' }, popcorn: { at: 'pop', name: 'Popcorn Bag', say: 'After a crash Zero gains only half.' },
  };
  J.choices = id => Object.keys(J.SOUVENIR).filter(k => J.SOUVENIR[k].at === id);
  const fresh = () => ({ v: 1, region: 'bay', step: 1, station: 1, stars: {}, souvenirs: [], open: { bay: 1 }, met: {}, done: {}, end: 0 });
  // An old save keeps what it had: every place that was open stays open; who had all six keeps the endless road
  const D = () => { if (SAVE.data.journey && SAVE.data.journey.v) return SAVE.data.journey; const j = SAVE.data.journey = fresh(), p = SAVE.data.progress; if (p && p.open) { for (const id of J.LIST) if (p.open[id]) j.open[id] = 1; if (p.open.clock) j.end = 1; if (p.runs && j.open[p.place]) j.region = p.place; } return j; };
  Object.defineProperty(J, 'data', { get: D });
  // Which regions may be played, in which order they open: JOURNEY_RULES in regions.js (list READY there). What is not in it lies in fog: no name, no tap
  const RULES = () => G('JOURNEY_RULES'); J.ready = id => { const q = RULES(); return !q || !q.ready || q.ready().includes(id); };
  J.live = () => !!G('REGIONS'); // without the table of regions a start is a start on the old road, in that place
  J.open = id => (id === 'endless' ? !!D().end || J.LIST.every(k => !J.ready(k) || D().done[k]) : J.ready(id) && !!D().open[id]); J.done = id => !!D().done[id]; J.stars = id => D().stars[id] || [0, 0, 0]; J.met = foe => !!D().met[foe];
  // Where Play leads: the region that was begun, else the first open one that is not done, else the endless road
  J.next = () => { const j = D(); if (j.region === 'endless' ? J.open('endless') : J.open(j.region) && !j.done[j.region]) return j.region; return J.LIST.find(id => J.open(id) && !j.done[id]) || (J.open('endless') ? 'endless' : 'bay'); };
  J.at = id => { const j = D(); return j.region === id && !j.done[id] ? j.station : 1; };
  // what must be done first, for a place that is still closed
  J.need = id => { const q = RULES(); return q && q.need ? q.need(id, D().done) || 'bay' : needOld(id); }; const needOld = id => (id === 'party' || id === 'cape' ? 'bay' : id === 'endless' || id === 'clock' ? J.LIST.find(k => k !== id && J.ready(k) && !J.done(k)) || 'bay' : !J.ready('party') && !J.ready('cape') ? 'bay' : J.open('party') || J.open('cape') ? (J.open('party') ? 'party' : 'cape') : 'bay');
  const tried = { at: '', n: 0 }; // which start from the same station: every further one finds an emptier road
  J.cfg = id => { const j = D(); if (id === 'endless') return { world: 'bay' }; if (!J.live()) return { world: id }; return { region: id, world: id, step: J.at(id), souvenirs: j.souvenirs.slice(), finished: J.LIST.filter(k => j.done[k]), done: J.LIST.filter(k => j.done[k]).length, tries: tried.at === id + J.at(id) ? tried.n + 1 : 1, saved: J.at(id) > 1 ? j.saved || 0 : 0, sore: J.at(id) > 1 && j.sore ? 1 : 0 }; }; // saved: Ticks brought home up to the station; sore: a heart was lost on the way there
  J.begin = id => { const j = D(); if (j.region !== id) { j.region = id; j.step = j.station = 1; } else if (id !== 'endless' && j.done[id]) j.step = j.station = 1; SAVE.keep(); };
  const opens = () => { const j = D(), got = [], add = id => { if (id === 'endless') { if (!j.end) { j.end = 1; got.push(id); } } else if (!j.open[id]) { j.open[id] = 1; got.push(id); } }; const q = RULES(); if (q && q.open) { q.open(j.done).forEach(add); return got; } if (j.done.bay) { add('party'); add('cape'); } if (j.done.party || j.done.cape || (j.done.bay && !J.ready('party') && !J.ready('cape'))) { add('arena'); add('pop'); } if (J.LIST.slice(0, 5).every(id => j.done[id] || !J.ready(id))) add('clock'); if (j.done.clock && !j.end) { j.end = 1; got.push('endless'); } return got; }; J.catchUp = () => { const L = opens().filter(k => k === 'endless' || J.ready(k)); if (L.length) { D().fresh = (D().fresh || []).concat(L); SAVE.keep(); } }; // places an update brought in open for everybody who has already done what comes before
  J.finish = (id, stars) => { const j = D(), old = j.stars[id] || [0, 0, 0], first = !j.done[id]; stars = [1, stars && stars[1] ? 1 : 0, stars && stars[2] ? 1 : 0]; j.stars[id] = old.map((v, i) => (v || stars[i] ? 1 : 0)); j.done[id] = 1; j.step = j.station = 1; const got = opens().filter(k => k === 'endless' || J.ready(k)); if (first) j.fresh = (j.fresh || []).concat(got); SAVE.keep(); return { id, first, stars, fresh: got }; };
  J.choose = k => { const j = D(), at = J.SOUVENIR[k].at; j.souvenirs = j.souvenirs.filter(q => (J.SOUVENIR[q] || {}).at !== at).concat(k); SAVE.keep(); };
  J.event = (e, R) => { const id = R && R.cfg && R.cfg.region; if (!id || !J.REGION[id]) return; const j = D(); if (e.k === 'go') { J.won = null; J.begin(id); const at = id + (R.cfg.step || 1); tried.n = tried.at === at ? tried.n + 1 : 1; tried.at = at; if ((R.cfg.step || 1) < 2) { j.saved = j.sore = 0; } } if (e.k === 'zero' && R.S.sore) j.sore = 1; if (e.k === 'step') { j.step = e.n; SAVE.keep(); } if (e.k === 'station') { j.station = Math.max(j.station, e.n); j.saved = Math.max(j.saved || 0, R.S.saved); SAVE.keep(); } const E = R.S && R.S.ending; if (E) { j.met[E.id] = 1; J.lost = E.lost ? 1 : 0; } if (e.k === 'end' && e.done) J.won = { ...J.finish(id, e.stars), lost: e.lost || J.lost ? 1 : 0, blind: e.blind ? 1 : 0 }; };
  return J;
})();

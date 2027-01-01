// Players nearby: the link between TWO tablets for a pet battle, no internet. Owner: battles (link). No drawing, runs in Node too (test/battle-link.cjs). How it works, words for parents: docs/battle-link.md
// The rules are the same on both tablets and know no chance (duel.js), so only the two teams and the commands go over. The radio is window.AndroidLink (Link.java, tablet app only) or a pretend one put into BATTLELINK.radio.
//   BATTLELINK.can             false: say nothing about players nearby anywhere (every browser, iPad, itch)
//   BATTLELINK.needs()         '' | 'nearby' | 'location': what Android will ask for at open() or look(). Explain it on the page first
//   BATTLELINK.state           off | hosting | looking | asking | linked | lost (the radio broke, it looks for the same tablet again; the battle waits)
//   open(me) look(me)          me = { name, build, rules, pet }. The name is one of BATTLELINK.newName(), never typed; any other is replaced      ask(found.id)      answer(ask.id, yes)      leave()
//   ready(team)                once for each battle, also for the next one with the same friend (that ends the old one). false: not linked, already said, or a team that cannot be sent
//   send(cmd)                  my command. Play it on your own rules in the same go, right before or right after this call. false: no battle is on, or not a command
//   settings()                 Android's page about this app, after trouble 'settings'
//   .found [{ id, name, pet, build, same }] (same: false = another version)      .asks [{ id, name, pet }]      .other { name, pet, build, here (false: put down), ready }      .playing      .list [{ mine, c }] every command so far
//   BATTLELINK.on = { change(), start({ mine, theirs, first, seed, v }), command(text), gone(), trouble(why) }
//     first: 0 = I begin, 1 = the other one does. It is also my side: DUEL.new(first ? theirs : mine, first ? mine : theirs), and I am side `first`. Then both tablets build the very same battle
//     start, command: build the battle and play the command on the rules inside this call (the pictures may come later). Give back false if the rules do not allow it now: then both are told 'differ'
//     gone: the other one left, or was not found again for 30 seconds. State is off
//     trouble: 'version' (before a battle; .older = 'mine' | 'theirs' | '' says which tablet has the older game) | 'refused' | 'noanswer' | 'differ' (the two battles are not the same any more: this one is over, ready() begins another) | 'permission' | 'settings' (Android does not ask any more) | 'bluetooth' | 'location' (switched off) | 'play' (no Google Play services) | 'away' (the app was put down while waiting) | 'radio'
//   BATTLELINK.sum = () => text of the whole battle (JSON of the rules' state), written from the same view on both tablets. Compared after every command
//   BATTLELINK.check = { pet(id), team(team) } -> true if it exists in the game. Everything that comes in is a stranger's: lengths and shapes are checked here, whether such a pet, move or charm exists only the game knows
const BATTLELINK = (() => {
  const PROTO = 1, PACKET = 4000, TEAM = 2000, AHEAD = 64, SILENT = 10000, GONE = 30000, BEAT = 2000, YES = 60000, MAKING = 12000;
  const WORDS = [['Brave', 'Bright', 'Bouncy', 'Bubbly', 'Cheery', 'Clever', 'Cosmic', 'Curly', 'Daring', 'Dizzy', 'Fluffy', 'Fuzzy', 'Golden', 'Happy', 'Jolly', 'Lucky', 'Merry', 'Mighty', 'Misty', 'Nimble', 'Quick', 'Snowy', 'Sunny', 'Zippy'], ['Badger', 'Beaver', 'Bunny', 'Dolphin', 'Falcon', 'Fox', 'Gecko', 'Hedgehog', 'Kitten', 'Koala', 'Lion', 'Lynx', 'Otter', 'Owl', 'Panda', 'Penguin', 'Puffin', 'Puppy', 'Raccoon', 'Seal', 'Squirrel', 'Tiger', 'Turtle', 'Wolf']];
  const WHY = ['permission', 'settings', 'bluetooth', 'location', 'play', 'away'], CMD = /^(?:m[0-3](?:>[0-3])?|t\+?(?:>[0-3])?|[si][0-3])$/;
  // a mark of a text, 11 letters: two different texts practically never have the same one
  const mark = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0'); };
  const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, petId = p => (/^[a-z][a-z0-9-]{0,15}$/.test(p) ? p : '');
  // a team: lists, plain names, whole numbers, yes and no. Nothing that could be read as HTML, no key that every object has anyway
  const plain = (v, deep = 0) => v === null || typeof v === 'boolean' || (typeof v === 'number' ? whole(v, -1e6, 1e6) : typeof v === 'string' ? /^[\w .:+-]{0,24}$/.test(v) : typeof v === 'object' && deep < 5 && (Array.isArray(v) ? v.length <= 12 && v.every(q => plain(q, deep + 1)) : Object.keys(v).length <= 16 && Object.keys(v).every(k => /^[a-z]\w{0,15}$/i.test(k) && !(k in {}) && plain(v[k], deep + 1))));

  // env: { radio() the default one, now() ms, random() 0..1, soon(f) after what runs now, clock(on) calls tick() four times a second while on }
  const make = env => {
    const L = { state: 'off', found: [], asks: [], other: null, trouble: '', older: '', playing: false, list: [], on: {}, sum: null, check: {}, radio: null, words: WORDS, CMD, mark };
    let me = null, role = '', key = '', pass = '', S = null, want = null, welcome = null, asked = 0, making = 0, again = 0, tries = 0, last = 0, knocked = -1e9, closing = null, pending = null;
    const R = () => L.radio || env.radio(), now = env.now, secret = n => { let s = ''; while (s.length < n) s += Math.floor(env.random() * 36).toString(36); return s; };
    const tell = (f, ...a) => { try { return L.on[f] && L.on[f](...a); } catch (e) { env.soon(() => { throw e; }); } }, change = () => tell('change'); // a mistake in the page must not tear the link
    const trouble = why => { L.trouble = why; change(); tell('trouble', why); };
    L.newName = () => L.words.map(w => w[Math.floor(env.random() * w.length)]).join(' ');
    const known = n => { const q = String(n).split(' '); return q.length === L.words.length && q.every((w, i) => L.words[i].includes(w)); };
    Object.defineProperty(L, 'can', { get: () => !!R() });
    L.needs = () => { const r = R(); return (r && r.needs && r.needs()) || ''; };
    L.settings = () => { const r = R(); if (r && r.settings) r.settings(); };

    // Who I am, in one line that tablets see before they are linked: T1|rules|build|key of this meeting|secret|name|pet. The secret goes only to the host: with it a guest gets back in after a break, and nobody else does.
    const tag = secret => ['T' + PROTO, me.rules, me.build, key, secret, me.name, me.pet].join('|');
    const read = s => {
      const q = String(s).slice(0, 200).split('|'); if (!/^T\d{1,4}$/.test(q[0])) return null;
      const [proto, rules = '', build = '', k = '', p = '', name = '', pet = ''] = q, ok = proto === 'T' + PROTO;
      if (ok && (q.length !== 7 || !/^[\w.-]{1,16}$/.test(rules) || !/^\d{1,9}$/.test(build) || !/^[a-z0-9]{8}$/.test(k) || !/^([a-z0-9]{12})?$/.test(p))) return null;
      return { same: ok && rules === me.rules, build: /^\d{1,9}$/.test(build) ? +build : 0, key: k, pass: p, name: known(name) ? name : 'A friend', pet: petId(pet) && (!L.check.pet || L.check.pet(pet)) ? pet : '' };
    };
    const enter = (who, as, state) => {
      if (!R()) return false; if (S || L.state !== 'off') L.leave();
      me = { name: known(who.name) ? who.name : L.newName(), build: Math.max(0, Math.floor(+who.build || 0)) % 1e9, rules: String(who.rules).replace(/[^\w.-]/g, '').slice(0, 16) || '0', pet: petId(who.pet) }; L.name = me.name;
      closing = pending = want = welcome = S = null; role = as; key = role === 'host' ? secret(8) : ''; pass = secret(12); making = again = tries = 0; last = now(); Object.assign(L, { state, found: [], asks: [], other: null, trouble: '', older: '', playing: false, list: [] }); env.clock(true); seek(true); change(); return true;
    };
    L.open = who => enter(who, 'host', 'hosting'); L.look = who => enter(who, 'guest', 'looking');
    // ask: a person has just tapped, so Android may put its questions. Never when it tries again by itself
    const seek = ask => { if (role === 'host') R().host(tag(''), !!ask); else R().join(!!ask); again = L.state === 'lost' && role !== 'host' ? now() + MAKING : 0; };
    const version = q => { L.older = q.build < me.build ? 'theirs' : q.build > me.build ? 'mine' : ''; trouble('version'); };

    L.ask = id => {
      const f = L.found.find(q => q.id === id); if (!f || L.state !== 'looking' || again) return false; L.trouble = '';
      if (!f.same) { key = f.key; R().connect(id, tag(pass)); version(f); return false; } // knock all the same: then the other tablet says it too
      want = f; key = f.key; asked = now(); L.state = 'asking'; R().connect(id, tag(pass)); change(); return true;
    };
    L.answer = (id, yes) => {
      const a = L.asks.find(q => q.id === id); if (!a || L.state !== 'hosting' || welcome) return false; L.asks = L.asks.filter(q => q !== a);
      if (yes) { welcome = { id, who: a, at: now() }; R().accept(id); } else R().reject(id); change(); return true;
    };
    // the one I asked cannot or will not
    const back = why => { want = null; L.state = 'looking'; L.found = []; again = now() + 400; trouble(why); };

    // ---- From the radio: { e: found | gone | ask | linked | refused | lost | msg | error, id, name, d, why }
    L.hear = e => {
      settle(); if (!e || typeof e !== 'object') return; const id = String(e.id).slice(0, 64);
      if (closing && id === closing.id) { if (e.e === 'msg') packet(closing, e.d); else if (e.e === 'lost') close(); return; }
      if (L.state === 'off') return;
      if (e.e === 'found') {
        if (role === 'host') return; const q = read(e.name); if (!q) return;
        if (L.state === 'lost') { if (q.key === key && now() >= making) { want = q; q.id = id; making = now() + MAKING; again = making + 100; R().connect(id, tag(pass)); } return; }
        if (L.state === 'linked') return; L.found = L.found.filter(f => f.id !== id && f.key !== q.key).concat({ id, ...q }).slice(-12); change();
      } else if (e.e === 'gone') { L.found = L.found.filter(f => f.id !== id); change(); }
      else if (e.e === 'ask') {
        const q = read(e.name), no = () => R().reject(id); if (role !== 'host' || !q || q.key !== key) return no();
        if (S) { if (!q.same || !q.pass || q.pass !== S.pass) return no(); if (S.up) down(true); welcome = { id, who: q, at: now() }; return R().accept(id); } // the same guest comes back; perhaps it noticed the break before me
        if (!q.same) { no(); if (now() - knocked > 10000) { knocked = now(); version(q); } return; }
        L.asks = L.asks.filter(a => a.id !== id && a.pass !== q.pass); if (!q.pass || L.asks.length >= 6) return no(); L.asks.push({ id, ...q }); change();
      } else if (e.e === 'linked') {
        if (role === 'host') { const w = welcome; if (!w || w.id !== id) return R().drop(id); welcome = null; if (!S) { S = session(w.who); for (const a of L.asks) R().reject(a.id); L.asks = []; } if (R().hide) R().hide(); }
        else { if (!want || want.id !== id || (L.state !== 'asking' && L.state !== 'lost')) return R().drop(id); if (!S) S = session(want); want = null; }
        Object.assign(S, { id, up: true, heard: now(), told: false }); making = again = tries = 0; L.state = 'linked'; L.trouble = ''; for (const m of S.out) post(S, m); pulse(S); change();
      } else if (e.e === 'refused' || e.e === 'lost') {
        if (S && S.up && S.id === id) { if (e.e === 'lost') down(false); return; }
        const n = L.asks.length; L.asks = L.asks.filter(a => a.id !== id); if (welcome && welcome.id === id) { welcome = null; change(); } else if (n !== L.asks.length) change();
        if (want && want.id === id) { if (L.state === 'asking') back(e.e === 'refused' && e.why === 'no' ? 'refused' : 'radio'); else if (L.state === 'lost') { want = null; making = 0; again = now() + 1200; } }
      } else if (e.e === 'msg') { if (S && S.up && S.id === id) packet(S, e.d); }
      else if (e.e === 'error') {
        const why = WHY.includes(e.why) ? e.why : 'radio', hard = why !== 'radio';
        if (L.state === 'lost') { making = 0; want = welcome = null; again = now() + (hard ? 5000 : 2500); if (hard && why !== 'away' && !S.told) { S.told = true; trouble(why); } } // Bluetooth was switched off in the middle of it
        else if (L.state === 'linked') return;
        else if (hard) { off(); trouble(why); }
        else if (L.state === 'asking') back('radio');
        else if (++tries < 4) { again = now() + 1500; welcome = null; L.asks = []; L.found = []; change(); } else { off(); trouble('radio'); }
      }
    };
    const off = () => { R().stop(); S = want = welcome = pending = null; again = making = 0; Object.assign(L, { state: 'off', found: [], asks: [], playing: false }); };

    // ---- Talking. Every message has a number and is kept and repeated until the other side has it; what comes twice or too early is sorted out. So a break loses nothing: both go on after the last one they have.
    const session = who => { L.other = { name: who.name, pet: who.pet, build: who.build, here: true, ready: false }; return { id: '', up: false, pass: role === 'host' ? who.pass : pass, seq: 0, out: [], got: 0, early: new Map(), heard: now(), said: 0, g: 0, mine: null, theirs: null, sums: [], told: false }; };
    const raw = (s, o) => { const t = JSON.stringify(o); s.said = now(); R().send(s.id, mark(t) + t); };
    const post = (s, m) => { m.at = now(); m.wait = Math.min(4000, m.wait * 1.6); raw(s, { ...m.o, a: s.got }); };
    const say = (s, t, o) => { const m = { o: { s: ++s.seq, t, ...o }, at: 0, wait: 560 }; s.out.push(m); if (s.up) post(s, m); };
    const pulse = s => { const n = L.list.length; raw(s, { a: s.got, g: s.g, n, h: (L.playing && s.sums[n]) || '' }); };
    const packet = (s, text) => {
      if (typeof text !== 'string' || text.length > PACKET || text.length < 13 || mark(text.slice(11)) !== text.slice(0, 11)) return;
      let o; try { o = JSON.parse(text.slice(11)); } catch (e) { return; } if (!o || typeof o !== 'object' || Array.isArray(o)) return;
      s.heard = now(); if (whole(o.a, 0, s.seq)) s.out = s.out.filter(m => m.o.s > o.a);
      if (o.s === undefined) { if (s === S && L.playing && o.g === s.g && o.n === L.list.length && o.h && s.sums[o.n] && o.h !== s.sums[o.n]) differ(true); return; }
      if (!whole(o.s, 1, 1e9) || o.s > s.got + AHEAD) return; if (o.s > s.got) s.early.set(o.s, o);
      while (s.early.has(s.got + 1)) { const q = s.early.get(++s.got); s.early.delete(s.got); if (s === S) take(q); else if (q.t === 'bye' && s === closing) s.until = Math.min(s.until, now() + 500); }
      if (s === S ? s.up : s === closing) pulse(s);
    };
    const take = o => {
      const s = S;
      if (o.t === 'here') { s.heard = now(); L.other.here = o.on === 1; change(); }
      else if (o.t === 'team') { if (o.g <= s.g) return; if (o.g !== s.g + 1 || s.theirs || JSON.stringify(o.d || 0).length > TEAM || !o.d || typeof o.d !== 'object' || !plain(o.d) || (L.check.team && !L.check.team(o.d))) return differ(true); s.theirs = o.d; L.other.ready = true; change(); begin(); }
      else if (o.t === 'go') { if (o.g <= s.g) return; if (role === 'host' || o.g !== s.g + 1 || !s.mine || !s.theirs || !whole(o.seed, 0, 2147483647) || !whole(o.f, 0, 1)) return differ(true); start(o.seed, 1 - o.f); }
      else if (o.t === 'c') {
        if (o.g !== s.g || !L.playing) return; if (o.i !== L.list.length || typeof o.c !== 'string' || !L.CMD.test(o.c)) return differ(true);
        L.list.push({ mine: false, c: o.c }); const n = L.list.length, h = String(o.h).slice(0, 11);
        pending = () => { const own = s.sums[n] = count(); if (own && h && own !== h) differ(true); }; // done at the latest after the page has heard of it, or earlier if it answers with a command of its own at once
        if (tell('command', o.c) === false && s === S && o.g === s.g && L.playing) differ(true); else settle();
      } else if (o.t === 'differ') { if (o.g === s.g ? L.playing : o.g === s.g + 1) differ(false, o.g); }
      else if (o.t === 'bye') { finish(500); tell('gone'); }
      else differ(true);
    };
    const count = () => { if (!L.sum) return ''; try { const t = L.sum(); return t ? mark(String(t)) : ''; } catch (e) { env.soon(() => { throw e; }); return 'broken'; } };
    // What has to wait until the page has played the command on its own rules (send() and the playing happen in the same go, in either order).
    const settle = () => { const f = pending; pending = null; if (f) f(); };
    // The battles are not the same any more, or the other side sends what no game of ours sends. Never go on as if nothing had happened.
    // n: the number of the battle that is over by this, the one being played or the one that was about to begin.
    const differ = (mine, n = L.playing ? S.g : S.g + 1) => {
      const s = S; pending = null; if (mine) say(s, 'differ', { g: n }); if (n > s.g) { s.g = n; s.mine = s.theirs = null; L.other.ready = false; } L.playing = false;
      if (mine && (s.bad = (s.bad || 0) + 1) > 8) { L.leave(); tell('gone'); return; } trouble('differ');
    };

    L.ready = team => {
      settle(); if (!S || S.mine) return false; let text; try { text = JSON.stringify(team); } catch (e) { return false; }
      if (!text || text.length > TEAM || !team || typeof team !== 'object' || !plain(JSON.parse(text))) return false;
      L.playing = false; L.trouble = ''; S.mine = JSON.parse(text); say(S, 'team', { g: S.g + 1, d: S.mine }); begin(); return true;
    };
    const begin = () => { if (role !== 'host' || !S.mine || !S.theirs) return; const seed = Math.floor(env.random() * 2147483647), f = env.random() < .5 ? 0 : 1; say(S, 'go', { g: S.g + 1, seed, f }); start(seed, f); };
    const start = (seed, first) => {
      const s = S, { mine, theirs } = s; s.g++; s.mine = s.theirs = null; s.sums = []; L.list = []; L.playing = true; L.other.ready = false;
      pending = () => { if (s === S && L.playing) { s.sums[0] = count(); if (s.up) pulse(s); } }; tell('start', { mine, theirs, first, seed, v: me.rules }); settle(); change();
    };
    L.send = c => {
      settle(); if (!S || !L.playing || typeof c !== 'string' || !L.CMD.test(c)) return false; const s = S, g = s.g, i = L.list.length; L.list.push({ mine: true, c });
      pending = () => { if (s === S && g === s.g && L.playing) say(s, 'c', { g, i, c, h: (s.sums[i + 1] = count()) }); }; env.soon(settle); return true;
    };
    // This tablet is put down or taken up again (also when Android shows a question over the game).
    L.here = on => { settle(); if (S) say(S, 'here', { on: on ? 1 : 0 }); };

    // ---- Breaks and the end
    const down = silent => { const id = S.id; S.up = false; S.id = ''; L.state = 'lost'; want = welcome = null; making = 0; again = now() + (role === 'host' ? 50 : 400); if (silent) R().drop(id); change(); };
    // The link stays up for a moment, until the other one has the goodbye.
    const finish = ms => { const s = S; S = want = welcome = pending = null; again = making = 0; Object.assign(L, { state: 'off', found: [], asks: [], playing: false }); if (s && s.up) { s.until = now() + ms; closing = s; } else R().stop(); change(); };
    const close = () => { closing = null; R().stop(); if (L.state === 'off') env.clock(false); };
    L.leave = () => { settle(); if (L.state === 'off') return; if (S) say(S, 'bye', {}); L.trouble = ''; finish(3000); };

    const repeat = (s, t) => { for (const m of s.out) if (t - m.at >= m.wait) post(s, m); };
    L.tick = () => {
      const t = now(), gap = t - last; last = t; settle(); if (gap > 3000 && S) S.heard += gap - 250; // this tablet itself stood still: that says nothing about the other one
      if (closing) { if (t >= closing.until || !closing.out.length && closing.until - t > 500) close(); else repeat(closing, t); }
      if (L.state === 'off') { if (!closing) env.clock(false); return; }
      if (welcome && t - welcome.at > 15000) { welcome = null; change(); }
      if (L.state === 'asking' && t - asked > YES) back('noanswer');
      if (again && t >= again) { if (welcome || t < making) again = t + 1000; else { if (L.state !== 'lost' && role !== 'host') L.found = []; want = null; seek(false); } }
      if (!S) return;
      if (t - S.heard > GONE) { finish(0); tell('gone'); return; }
      if (S.up && t - S.heard > SILENT) down(true); else if (S.up) { repeat(S, t); if (t - S.said > BEAT) pulse(S); }
    };
    return L;
  };

  let timer = 0; const W = typeof window === 'undefined' ? null : window;
  const B = make({ radio: () => (W && W.AndroidLink) || null, now: () => performance.now(), random: () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }, soon: f => { Promise.resolve().then(f); }, clock: on => { clearInterval(timer); timer = on ? setInterval(() => B.tick(), 250) : 0; } });
  B.make = make;
  if (W) { W.__link = e => B.hear(e); document.addEventListener('visibilitychange', () => B.here(!document.hidden)); }
  return B;
})();
if (typeof module !== 'undefined') module.exports = BATTLELINK;

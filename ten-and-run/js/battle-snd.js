// Sound of the pet battles: music and effects. The effects are own code (dev/sound/battle.py), the three songs are takes by Google Lyria (dev/sound/battlesong.py; test/battle-snd.cjs measures it). Nothing is loaded before load(), music() or play() is called.
//   BSND.load(song)                    fetch and unpack early: call it when the battle pages open. song: 'battle' (default) | 'leader' | 'final'
//   BSND.play(name, o)                 -> { len, stop() } or null (not there yet, no sound allowed). o: { el: 's f b t z w p', big, n, semis, vol, pan, wait: seconds from now, when: time of the context, many: 1 = also twice at once }
//       with an element: hit (big: the heavy one) cast pop up (the ten notes that climb, before a Ten-Move) ten (its blast) field
//         hit { eff: 2 | .5 } adds the sign of a strong or a weak hit by itself; hit { ten: 1 } is the blast
//       spark { n: 1..10 }   strong soft block shield heal boost weak push tangle sting thorns strip clean guard team gloom charm steal nothing full      in out hello ko      trap snap bomb whistle boom field_off
//       start vs turn wait tap slide last right wrong   level move star badge win lose coins   found challenge accept   cheer roar ooh aww   swell crash
//   BSND.len(name, o)                  seconds, also before anything is loaded (so that pictures and sound end together)
//   BSND.crowd(v)                      murmuring people around the ring, 0 = off .. 1
//   BSND.music('battle' | 'leader' | 'final', { hot })      the song before plays on until this one is there      BSND.music(null, { back: 0 = silence })   off, and the song of the game comes back, after win, lose or badge if one of them plays or begins within a second
//   BSND.hot(on)                       the last pets: the song jumps into its hot half on the next bar
//   BSND.beat()                        { n, f: 0..1 in the beat, bpm, bar: beat of the bar 0..3, next: seconds to the next beat } or null without a song
//   BSND.stop()                        everything off, memory given back, the song of the game again
const BSND = (() => {
  const B = {}, T = /*T*/{"hit_s":[0.3,0.414,0],"big_s":[0.8139,1.172,0],"cast_s":[2.0864,0.826,1],"pop_s":[3.0124,0.487,1],"up_s":[3.5989,1.393,1],"ten_s":[5.0922,1.724,1],"hit_f":[6.9158,0.419,0],"big_f":[7.4346,1.139,0],"cast_f":[8.6733,0.6,0],"pop_f":[9.3733,0.424,1],"up_f":[9.8977,1.393,1],"ten_f":[11.391,1.804,1],"hit_b":[13.2953,0.322,0],"big_b":[13.7173,0.931,0],"cast_b":[14.7487,1.485,1],"pop_b":[16.3339,1.326,1],"up_b":[17.7604,1.393,1],"ten_b":[19.2538,1.924,1],"hit_t":[21.2777,0.345,0],"big_t":[21.7226,1.019,0],"cast_t":[22.8414,0.75,0],"pop_t":[23.6914,0.448,1],"up_t":[24.2394,1.393,1],"ten_t":[25.7327,1.803,1],"hit_z":[27.636,0.329,0],"big_z":[28.0654,1.236,0],"cast_z":[29.4011,0.56,1],"pop_z":[30.0611,0.468,1],"up_z":[30.629,1.393,1],"ten_z":[32.1222,1.729,1],"hit_w":[33.951,0.393,0],"big_w":[34.4444,1.241,0],"cast_w":[35.7858,0.62,0],"pop_w":[36.5058,0.53,1],"up_w":[37.1355,1.393,1],"ten_w":[38.6287,1.96,1],"hit_p":[40.6884,0.267,0],"big_p":[41.0549,0.646,0],"cast_p":[41.801,0.54,0],"pop_p":[42.441,0.379,1],"up_p":[42.9204,1.393,1],"ten_p":[44.4132,1.797,1],"field_s":[46.3102,1.993,1],"field_f":[48.4033,1.849,1],"field_b":[50.3519,1.892,1],"field_t":[52.3434,1.865,1],"field_z":[54.308,1.989,1],"field_w":[56.3968,2.037,1],"field_off":[58.5339,0.807,1],"strong":[59.4407,0.594,1],"soft":[60.1347,0.457,0],"block":[60.6922,0.392,0],"shield":[61.1838,0.949,1],"heal":[62.2332,1.469,1],"boost":[63.8019,0.739,1],"weak":[64.6406,0.52,0],"push":[65.2606,0.534,0],"tangle":[65.8947,0.757,0],"sting":[66.752,0.311,0],"thorns":[67.1631,0.318,0],"spark":[67.5814,0.55,1],"full":[68.2314,1.581,1],"out":[69.912,0.325,0],"in":[70.3368,0.397,0],"hello":[70.8338,0.597,1],"ko":[71.5311,1.285,0],"trap":[72.9164,0.47,0],"snap":[73.4864,0.601,0],"bomb":[74.1876,1.257,0],"whistle":[75.5449,1.05,0],"boom":[76.6949,1.143,0],"clean":[77.9374,0.857,1],"strip":[78.8942,0.45,0],"guard":[79.4442,0.551,0],"team":[80.0956,0.981,1],"gloom":[81.1769,1.152,1],"charm":[82.4292,0.564,1],"steal":[83.0927,0.43,1],"nothing":[83.6227,0.41,0],"swell":[84.1327,0.85,0],"crash":[85.0827,1.08,0],"crowd":[86.2631,5.1,0],"cheer":[91.4631,1.334,0],"roar":[92.8973,2.637,0],"ooh":[95.6339,1.426,0],"aww":[97.1603,1.269,0],"start":[98.5288,1.774,1],"vs":[100.403,1.044,1],"turn":[101.5468,0.818,1],"wait":[102.4649,0.34,1],"tap":[102.9049,0.12,1],"slide":[103.1249,0.18,1],"last":[103.4049,1.964,1],"right":[105.469,0.813,1],"wrong":[106.382,0.769,1],"level":[107.2514,1.24,1],"move":[108.5914,2.122,1],"star":[110.8133,1.919,1],"badge":[112.8328,4.851,1],"win":[117.7836,5.2,1],"lose":[123.0836,6.061,1],"coins":[129.2444,1.49,1],"found":[130.834,0.775,1],"challenge":[131.7089,1.567,1],"accept":[133.3758,1.031,1]}/*E*/, M = /*M*/{"trainers":{"bpm":127.999,"minor":1,"a":[0.55,60.000354,32,5,"ffIIkkDDffIIkkDDffIIkkDDffIIkkDDffffkfDDffffffffffffkkDDffffffBB"],"b":[61.05035,45.000271,24,5,"DDffIIkkDDffIIkkDDffIIkkDDffIIkkDDffIIkkDDffIIkk"],"take":"b-trainers.d"},"leader":{"bpm":139.998,"minor":1,"a":[0.55,54.858,32,0,"DDDDKKaaDDDDKKaaDDhhffaaDDhhffaaDDhhffaaDDhhffaaDDDDKKaaDDDDKKKD"],"b":[55.908,27.429,16,0,"aaDDDDKKaaDDDDKKaaDDDDKKaaDDDDKK"],"take":"b-leader.b"},"final":{"bpm":132.001,"minor":0,"a":[0.55,58.181479,32,11,"iiEELLGGiiEELLGGEELLddGGEELLddGGEELLddGGEELLddGGEELLddGGEELLddGG"],"b":[59.23148,29.09075,16,11,"iiEELLGGiiEELLGGiiEELLGGiiEELLGG"],"take":"b-final.a"}}/*N*/;
  const FILE = { battle: 'trainers', trainers: 'trainers', leader: 'leader', final: 'final' }, SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16], CLICK = .1;
  const LIKE = { 'ten-up': 'up', 'bomb-fall': 'whistle', 'bomb-land': 'boom', 'field-end': 'field_off', gong: 'start', hop: 'in', leave: 'out', gone: 'ko', noheal: 'nothing', deny: 'nothing', victory: 'win', defeat: 'lose', learn: 'move', enter: 'coins', wall: 'guard', spring: 'heal', used: 'tap', ribbon: 'charm' }; // other words for the same
  const LOUD = /^(big|ten|up|field)_|^(full|ko|snap|boom|roar|start|vs|last|level|move|star|swell|crash|coins|challenge|accept|found)$/, TUNE = { win: 1, lose: 1, badge: 1 }, FREE = /^(hit|big|cast)_|^(block|push|tangle|soft|in|out|thorns|snap|boom)$/; // LOUD: past the small compressor; TUNE: counts as music; FREE: never twice quite the same
  const DIP = { win: .0, lose: .0, badge: .1, star: .4, level: .45, move: .5, start: .45, last: .45, coins: .7, challenge: .5 }; // the band steps back for them
  const bytes = {}, buf = {}, busy = {}, off = {}, last = {}, live = new Set(); let N = null, cur = null, turn = null, want = null, hot = false, on = false, before = null, fan = false, timer = 0, crowd = null, crowdV = 0, back = null; // back: { name, t } the song of the game, waiting for the end of the fanfare
  const S = () => (typeof SND !== 'undefined' ? SND : null), ctx = () => { const s = S(); return s && s.ctx; }, now = () => ctx().currentTime, quiet = f => { try { return f(); } catch (e) { return null; } }, lim = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- files: fetched when asked for, unpacked when sound is allowed
  const get = n => bytes[n] || (bytes[n] = fetch(`snd/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { setTimeout(() => { delete bytes[n]; }, 6000); return null; }));
  function open(n) { // the sound of a file or null while it is on its way
    if (buf[n]) return buf[n]; const c = ctx(); if (!c) { get(n); return null; } if (busy[n]) return null; busy[n] = 1;
    get(n).then(b => { if (!b) throw 0; return c.decodeAudioData(b.slice(0)); }).then(a => { const d = a.getChannelData(0), m = Math.min(d.length, Math.floor(a.sampleRate * .28)); let j = 0; for (let i = 0; i < m; i++) if (Math.abs(d[i]) > Math.abs(d[j])) j = i; off[n] = Math.abs(d[j]) > .2 ? j / a.sampleRate - CLICK : 0; /* what a decoder adds in front */ buf[n] = a; busy[n] = 0; tick(); }).catch(() => { setTimeout(() => { busy[n] = 0; }, 3000); }); return null;
  }
  const song = n => 'battle-' + FILE[n];
  B.load = n => quiet(() => { const s = song(FILE[n] ? n : 'battle'); get('battle'); get(s); open('battle'); if (ctx()) open(s); });
  // our own knob for the song, in front of the desk of audio.js: its volume, its ducking for voices, its pause and the limiter work for us too
  function desk() { const c = ctx(), q = S().nodes; if (!c || !q || !q.deck) return null; if (N && N.c === c) return N; const g = c.createGain(); g.connect(q.deck); return (N = { c, music: g }); }

  // ---- effects
  const keyOf = () => { const q = cur && M[FILE[cur.name]]; if (!q) return 0; const k = (cur.hot ? q.b : q.a)[3] + (q.minor ? 3 : 0); return ((k - 9 + 18) % 12 + 12) % 12 - 6; }; // from A into the key of the song, for a minor song its bright sister
  const nameOf = (n, o = {}) => { n = LIKE[n] || String(n).replace('-', '_'); if (n === 'hit' && (o.big || o.ten)) n = o.ten ? 'ten' : 'big'; const e = o.el && n + '_' + o.el; if (e && T[e]) return e; return T[n] ? n : T[n + '_p'] ? n + '_p' : T[n + '_s'] ? n + '_s' : null; };
  const semisOf = (k, o) => (o.semis || 0) + (k === 'spark' && o.n ? SCALE[lim(o.n, 1, 10) - 1] : 0) + (T[k][2] ? keyOf() : 0);
  B.len = (n, o = {}) => { const k = nameOf(n, o); return k ? T[k][1] / 2 ** (semisOf(k, o) / 12) : 0; };
  B.play = (n, o = {}) => quiet(() => {
    if (n === 'crowd') { B.crowd(o.vol === undefined ? .6 : o.vol); return B.play('cheer', o); } const c = ctx(), k = nameOf(n, o); if (!k || !c || c.state !== 'running' || !S().nodes.small) return null; if (!open('battle')) return null;
    const t = Math.max(now(), o.when || 0, now() + (o.wait || 0)), big = LOUD.test(k) || TUNE[k]; if (!o.many && last[k] !== undefined && Math.abs(t - last[k]) < .04) return null; if (live.size > 26 && !big) return null; last[k] = t;
    const s = c.createBufferSource(), g = c.createGain(), r = 2 ** ((semisOf(k, o) + (FREE.test(k) ? Math.random() * .9 - .45 : 0)) / 12), len = T[k][1] / r, q = S().nodes; s.buffer = buf.battle; s.playbackRate.value = r; g.gain.value = (o.vol === undefined ? 1 : lim(o.vol, 0, 2)) * (n === 'hit' && o.eff === .5 ? .6 : 1); s.connect(g); let out = g; if (o.pan && c.createStereoPanner) { out = c.createStereoPanner(); out.pan.value = lim(o.pan, -1, 1); g.connect(out); }
    out.connect(TUNE[k] && q.tune ? q.tune : big ? q.big : q.small); s.start(t, off.battle + T[k][0], T[k][1] + .04); const me = { k, len, end: t + len, stop: (f = .05) => quiet(() => { g.gain.setTargetAtTime(0, now(), f); s.stop(now() + f * 6); }) }; live.add(me); s.onended = () => { live.delete(me); quiet(() => out.disconnect()); };
    B.played.push(k); if (B.played.length > 80) B.played.shift(); const d = DIP[k]; if (d !== undefined) dip(d, t, len); if (n === 'hit' && !o.ten && (o.eff === 2 || o.eff === .5)) B.play(o.eff === 2 ? 'strong' : 'soft', { pan: o.pan, when: t + .05, vol: .8 }); return me;
  });
  B.played = [];
  function dip(v, t, len) { if (!cur) return; const g = desk().music.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .05); g.setTargetAtTime(1, t + Math.max(.3, len * (v < .2 ? .92 : .7)), v < .2 ? .5 : .2); }
  B.crowd = v => quiet(() => {
    crowdV = lim(+v || 0, 0, 1); const c = ctx(); if (!crowdV) { if (crowd) { crowd.g.gain.setTargetAtTime(0, now(), .3); crowd.s.stop(now() + 2); crowd = null; } return null; } if (!c || c.state !== 'running' || !open('battle')) { clock(); return null; }
    if (!crowd) { const s = c.createBufferSource(), g = c.createGain(), a = off.battle + T.crowd[0]; s.buffer = buf.battle; s.loop = true; s.loopStart = a + .05; s.loopEnd = a + T.crowd[1] - .05; g.gain.value = 0; s.connect(g); g.connect(S().nodes.big); s.start(now(), a + .05); crowd = { s, g }; } crowd.g.gain.setTargetAtTime(crowdV, now(), .25); return crowd;
  });

  // ---- music: one loop plays; hot() lets the other half of the same file begin on a bar line
  function begin(name, h, t, f) { // -> the new loop. f: seconds of the cross-fade
    const c = ctx(), n = song(name), q = M[FILE[name]][h ? 'b' : 'a'], a = off[n] + q[0], s = c.createBufferSource(), g = c.createGain(); s.buffer = buf[n]; s.loop = true; s.loopStart = a; s.loopEnd = a + q[1]; g.gain.setValueAtTime(0, now()); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + f); s.connect(g); g.connect(desk().music); s.start(t, a); return { name, hot: h, s, g, t0: t, L: q[1], bars: q[2] };
  }
  const end = (d, t, f) => quiet(() => { d.g.gain.cancelScheduledValues(t); d.g.gain.setValueAtTime(1, t); d.g.gain.linearRampToValueAtTime(0, t + f); d.s.stop(t + f + .05); });
  function start() { // the song is here: the other one goes, ours begins
    if (!on || !want || !desk() || ctx().state !== 'running' || !buf[song(want)]) return; const t = now() + (cur ? .05 : .16), was = cur; if (was && turn) { end(turn.d, now(), .02); turn = null; }
    const d = S().debug ? S().debug() : {}; if (!was) { fan = d.fan > 0; S().music(null); if (S().lean) setTimeout(() => quiet(() => { if (on) S().lean(before); }), 900); } const g = desk().music.gain; g.cancelScheduledValues(now()); g.setValueAtTime(1, now()); cur = begin(want, hot, t, .02); if (was) { end(was, t, .25); if (was.name !== cur.name) delete buf[song(was.name)]; } B.log.push(['start', cur.name, cur.hot, t]);
  }
  const home = n => { back = null; if (S() && !(S().debug && S().debug().want)) S().music(n); }; // unless somebody already asked for another one
  B.log = [];
  B.music = (name, o = {}) => quiet(() => {
    if (!name) { const was = on, b = back; on = false; want = null; hot = false; if (cur && ctx()) { end(cur, now(), .3); if (turn) end(turn.d, now(), .1); } cur = turn = null; const go = was && o.back !== 0 && o.back !== false ? before || 'home' : b && o.back === undefined ? b.name : null; before = back = null; if (!go) return;
      if (o.now || !ctx() || ctx().state !== 'running') home(go); else { back = { name: go, t: b ? b.t : now() + 1 }; clock(); } return; }
    if (!FILE[name]) return; const b = back; back = null; if (!on) { before = b ? b.name : S() && S().debug ? S().debug().want : null; on = true; } hot = !!o.hot; clock(); if (cur && cur.name === name) { want = name; return; } want = name; open(song(name)); start();
  });
  B.hot = v => quiet(() => { hot = v === undefined ? true : !!v; tick(); });
  function change() { // into the hot half (or out of it) on the next bar, with a swell before and a stroke on it
    const bar = cur.L / cur.bars, p = (now() - cur.t0) % bar; let t = now() + bar - p; if (t - now() < .22) t += bar; const d = begin(cur.name, hot, t, .008); end(cur, t - .004, .05); turn = { t, d }; const w = B.len('swell'), h = keyOf; if (hot) { B.play('swell', { when: Math.max(now(), t - w), vol: .8 }); B.play('crash', { when: t, vol: .7 }); } B.log.push(['hot', cur.name, hot, t]);
  }
  const clock = () => { if (!timer) timer = setInterval(tick, 120); };
  function tick() { quiet(() => {
    if (!on && !crowdV && !back) { clearInterval(timer); timer = 0; return; } if (!ctx() || ctx().state !== 'running') return; if (crowdV && !crowd) B.crowd(crowdV); if (back && now() >= back.t && ![...live].some(p => TUNE[p.k] && now() < p.end - .3)) home(back.name); if (!on) return; if (turn && now() >= turn.t) { cur = turn.d; turn = null; }
    if (want && (!cur || cur.name !== want)) { if (open(song(want))) start(); return; } if (!cur) return;
    const d = S().debug ? S().debug() : {}; if (d.want && !fan) { B.music(null, { back: 0 }); return; } /* somebody asked for a song of the game: the battle is over */ if (d.want || d.deck) { fan = false; S().music(null); } /* a song that came late */
    if (cur.hot !== hot && !turn) change();
  }); }
  B.beat = () => { const c = ctx(); if (!cur || !c || c.state !== 'running') return null; const t = now() - (c.outputLatency || c.baseLatency || 0), d = turn && t >= turn.t ? turn.d : cur, q = d.L / d.bars / 4, b = Math.max(0, (t - d.t0) / q), n = Math.floor(b); return { n, f: b - n, bpm: 60 / q, bar: n % 4, next: (1 - b + n) * q }; };
  B.stop = () => quiet(() => { for (const p of [...live]) p.stop(.04); B.crowd(0); B.music(null, { now: 1 }); for (const k in buf) delete buf[k]; for (const k in bytes) if (k !== 'battle') delete bytes[k]; });
  B.ready = n => !!buf[n ? song(n) : 'battle']; B.has = (n, o) => !!nameOf(n, o || {}); B.T = T; B.M = M; B.names = () => Object.keys(T);
  B.debug = () => ({ on, back: back && back.name, want, hot, song: cur && cur.name, isHot: !!(cur && cur.hot), turn: turn && turn.t, crowd: crowdV, live: live.size, files: Object.keys(buf), MB: Math.round(Object.values(buf).reduce((v, b) => v + b.length * b.numberOfChannels * 4, 0) / 1e6), pos: cur ? (now() - cur.t0) % cur.L : null, off: { ...off } });
  return B;
})();

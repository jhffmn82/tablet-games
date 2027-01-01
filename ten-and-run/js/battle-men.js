// Pet battles: the people on the other side. Owner: battles. Each trainer has a face of their own: another skin, other eyes and hair than the four runners, and one mark (glasses, plaster, freckles, a sticker, face paint), so nobody ever fights their own runner.
//   BMEN.of(name) -> body id for CAST.runner      The bodies are the runners' four builds (BODY.KITS), so all clothes fit
const BMEN = (() => {
  const T = {}, SKIN = { a: ['#5e3626', '#40213a'], b: ['#7f4c30', '#582f42'], c: ['#b3764c', '#83485a'], d: ['#cb9066', '#98566a'], e: ['#e9b184', '#bd6f72'], f: ['#f6cda8', '#d98a8c'], g: ['#ffe2cc', '#e79a9c'] };
  const MARK = { // drawn onto the face: a picture of 256 points, eyes at 82 and 174, their middle at y
    glasses: k => (c, el, line, y) => { c.lineWidth = 7; c.strokeStyle = k; for (const x of [80, 176]) { c.beginPath(); c.ellipse(x, y - 1, 39, 41, 0, 0, TAU); c.stroke(); c.globalAlpha = .13; c.fillStyle = '#ffffff'; c.fill(); c.globalAlpha = 1; } line(117, y - 6, 128, y - 14, 139, y - 6, 7, k, .9); },
    square: k => (c, el, line, y) => { c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = k; for (const x of [80, 176]) c.strokeRect(x - 37, y - 36, 74, 68); line(116, y - 12, 128, y - 16, 140, y - 12, 8, k, .9); },
    plaster: k => (c, el, line, y) => { c.save(); c.translate(206, y + 44); c.rotate(-.5); c.fillStyle = k; c.beginPath(); c.ellipse(-13, 0, 9, 9, 0, 0, TAU); c.ellipse(13, 0, 9, 9, 0, 0, TAU); c.fill(); c.fillRect(-13, -9, 26, 18); c.fillStyle = '#ffffff'; c.fillRect(-7, -7, 14, 14); c.restore(); },
    nose: k => (c, el, line, y) => { c.fillStyle = k; c.fillRect(110, y + 22, 36, 14); el(110, y + 29, 7, 7, k); el(146, y + 29, 7, 7, k); c.fillStyle = '#ffffff'; c.fillRect(122, y + 24, 12, 10); },
    paint: k => (c, el, line, y) => { for (const s of [-1, 1]) for (const i of [0, 1]) line(128 + s * 56, y + 40 + i * 13, 128 + s * 76, y + 37 + i * 13, 128 + s * 96, y + 40 + i * 13, 8, k, .8); },
    star: k => (c, el, line, y) => { c.fillStyle = k; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 16, t = i * Math.PI / 5; c.lineTo(50 + Math.sin(t) * r, y + 46 - Math.cos(t) * r); } c.closePath(); c.fill(); },
    heart: k => (c, el, line, y) => { el(43, y + 42, 8, 8, k, 0); el(56, y + 42, 8, 8, k, 0); c.fillStyle = k; c.beginPath(); c.moveTo(35.5, y + 45); c.lineTo(63.5, y + 45); c.lineTo(49.5, y + 61); c.closePath(); c.fill(); },
    dot: () => (c, el, line, y) => { el(160, y + 54, 4, 4, '#3a1c2c'); },
    freckles: k => (c, el) => { for (const s of [-1, 1]) for (const [a, b] of [[34, 164], [46, 160], [40, 172], [54, 170], [62, 163]]) el(128 + s * a, b, 2.9, 2.5, k); },
  };
  // name: build, skin, eyes, hair, its colour, mark, colour of the mark
  const L = `Milo dash b #37b6ff mop #e8d27a freckles #4a2418 | Ona glide e #17a583 long #0f7d8c star #ffd21f | Finn stomp c #6a4bd8 mop #20284f plaster #ffd9a0
    Poppy glide g #3f9b4a pigtails #d9552b freckles #d8805a | Basil wall a #e0a51f curls #2b1c24 glasses #ffcf1f | Maple dash d #8a4a22 bob #8a3a1c nose #f3c79a
    Skye glide b #6fd0ff pony #f4f0ff paint #ffffff | Dusty dash f #7a6a3a spikes #b98a4a square #2a2f55 | Nova wall c #ff6ac0 bob #c9d4ff star #8cf0ff
    Rocky stomp a #35c17a mohawk #ff5b3a plaster #ffd9a0 | Gemma wall e #2f8f6a buns #7a2f5e glasses #d8385e | Bo stomp d #4a6a2a curls #5a3a2a freckles #7a4326
    Ember dash c #ff8a1f flame #c8202f paint #ff5a1a | Pepper glide g #2f6fd6 pigtails #1f1a2b dot # | Chef stomp b #b8702a bob #3a2a33 nose #ffe0b0
    Tilda wall g #2a9bb0 bob #b8bccb square #7a3ff2 | Sparky dash a #ffd21f spikes #ffe04a star #ffd21f | Luna glide f #7a4bd6 long #e9e2ff heart #ff5fa8
    Benny dash g #6a4a2a curls #7a4a26 freckles #d8805a | Ruby wall b #e0506a buns #3a1424 heart #ff7a9c | Theo dash f #2a7f8f mop #2a2230 glasses #1f6fd6
    Nora glide a #45c28a afro #2a1a22 dot # | Gus stomp g #7a5a2a mop #c9a24a glasses #2a2f55 | Ivy glide d #3f9b4a braid #245a3a paint #8fe04a | Otis dash b #5a86ff afro #3a2418 plaster #ffd9a0
    Cleo wall c #d8a01f bob #1a1622 star #ffcf1f | Hugo stomp e #2a8fbf flame #5a3218 nose #ffe6cc | Lina glide f #c0603a pony #e07a3a freckles #c9744f | Zoe wall a #b06aff buns #ff6ac0 glasses #ffffff
    Bruno stomp b #3a9b8f curls #201820 paint #ffd21f | Maya glide c #2a5fd0 long #3a1f16 heart #ff5470 | Emil dash g #3f8f3a bob #e8c86a square #c0392b | Tess wall e #8a4bc0 pigtails #b8431f dot # | Oscar stomp d #d06a1f spikes #26304f plaster #ffe0b0`;
  if (typeof BODY !== 'undefined') for (const row of L.split(/[|\n]/).map(s => s.trim()).filter(Boolean)) { const [name, base, sk, iris, hair, col, mark, mc] = row.split(/\s+/), K = BODY.KITS[base], id = 'man-' + name.toLowerCase(); BODY.addKit(id, { ...K, name, girl: K.girl || base === 'glide' || base === 'wall' ? 1 : 0, freckles: 0, skin: SKIN[sk][0], dark: SKIN[sk][1], iris, wear: { ...K.wear, hair, hat: '', back: '' }, colors: { ...K.colors, hair: col }, mark: MARK[mark](mc), build: base }); T[name] = id; }
  // the first word of a name: 'Chef Ash', 'Boulder Bo' and 'Bo' keep their own faces
  return { of: (name, body = 'glide') => T[String(name).replace('Boulder ', '').split(' ')[0]] || body, all: T, MARK };
})();

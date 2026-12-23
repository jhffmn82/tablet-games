// Plays the MK2 sounds by name; js/sfx.js maps each name to one or more clips in assets/sounds.
// Clips are decoded into Web Audio buffers: a tablet's browser allows only a few dozen <audio> players
// at once, fewer than the game has clips. Opened straight from a folder (file://) the clips can't be
// fetched, so there it falls back to <audio>.

const Saved = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('mortal-hangman.' + key)) ?? fallback; } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('mortal-hangman.' + key, JSON.stringify(value)); } catch (e) { /* not saved */ }
  },
};

const Sound = {
  muted: Saved.get('muted', false),
  ac: null,
  buffers: {},
  pools: {},
  music_: null,
  folder: location.protocol === 'file:',

  src(clip) {
    return `assets/sounds/${clip}.mp3`;
  },

  // Called on every tap and key: browsers only let sound start from one.
  wake() {
    if (this.ac && this.ac.state !== 'running' && !document.hidden) this.ac.resume().catch(() => {});
  },

  sleep(on) {
    if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch(() => {});
    if (on && this.folder) this.stopMusic();
  },

  preload() {
    const clips = [...new Set(Object.values(SFX).flat())];
    if (this.folder) return clips.forEach(c => this.element(c));
    this.ac = new (window.AudioContext || window.webkitAudioContext)();
    for (const c of clips) {
      fetch(this.src(c)).then(r => r.arrayBuffer()).then(b => this.ac.decodeAudioData(b))
        .then(buf => { this.buffers[c] = buf; }, err => console.error('sound', c, err));
    }
  },

  element(clip) {
    const pool = this.pools[clip] || (this.pools[clip] = []);
    let a = pool.find(x => x.paused || x.ended);
    if (!a) {
      a = new Audio(this.src(clip));
      a.preload = 'auto';
      pool.push(a);
    }
    return a;
  },

  pickClip(name) {
    const clips = SFX[name];
    return clips && clips.length ? clips[Math.floor(Math.random() * clips.length)] : null;
  },

  // Fire and forget; returns a handle with onended and pause() so a caller can wait for it or stop it.
  play(name, volume = 1) {
    const clip = this.pickClip(name);
    if (!clip || this.muted) return null;
    if (this.folder) {
      const a = this.element(clip);
      a.volume = volume;
      a.currentTime = 0;
      a.play().catch(() => {});
      return a;
    }
    const buf = this.buffers[clip];
    if (!buf || this.ac.state !== 'running') return null;
    const node = this.ac.createBufferSource();
    const gain = this.ac.createGain();
    node.buffer = buf;
    gain.gain.value = volume;
    node.connect(gain).connect(this.ac.destination);
    const handle = { onended: null, pause: () => node.stop() };
    node.onended = () => handle.onended && handle.onended();
    node.start();
    return handle;
  },

  // Plays names one after another, as Shao Kahn does with "LIU KANG ... WINS".
  async say(names) {
    for (const n of names) {
      const a = this.play(n);
      if (!a) continue;
      await new Promise(resolve => {
        a.onended = resolve;
        setTimeout(resolve, 2500);
      });
    }
  },

  music(name, volume = 0.6) {
    this.stopMusic();
    this.music_ = this.play(name, volume);
  },

  stopMusic() {
    if (this.music_) this.music_.pause();
    this.music_ = null;
  },

  toggleMute() {
    this.muted = !this.muted;
    Saved.set('muted', this.muted);
    if (this.muted) this.stopMusic();
  },
};

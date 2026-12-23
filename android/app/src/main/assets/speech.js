// speechSynthesis for Android's WebView, which has none: the parts the games use, spoken by Speech.java.
// One line at a time; a new one replaces the old one, which is how the games use it.
(() => {
  if (!window.AndroidSpeech) return;
  let id = 0, now = null;
  const finish = type => { const u = now; now = null; synth.speaking = false; if (u && u['on' + type]) u['on' + type]({ type, utterance: u }); };
  window.SpeechSynthesisUtterance = function (text) { Object.assign(this, { text, rate: 1, pitch: 1, volume: 1, lang: 'en-US', voice: null, onstart: null, onend: null, onerror: null }); };
  const synth = {
    speaking: false, pending: false, paused: false, onvoiceschanged: null,
    getVoices: () => [{ name: 'Android', lang: 'en-US', default: true, localService: true }],
    speak(u) {
      if (!u.volume || !String(u.text).trim()) { if (u.onend) setTimeout(() => u.onend({ type: 'end' }), 0); return; }
      if (now) finish('end');
      now = u; id++; synth.speaking = true;
      AndroidSpeech.speak(String(u.text), u.rate, u.pitch, String(id));
    },
    cancel() { if (!now) return; id++; AndroidSpeech.stop(); finish('end'); },
    pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
  };
  // Called by Speech.java. Word about a line that has been replaced or cancelled is ignored.
  window.__speech = (what, n) => {
    if (n !== id || !now) return;
    if (what === 'start') { if (now.onstart) now.onstart({ type: 'start' }); } else finish(what);
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
})();

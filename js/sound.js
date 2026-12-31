/* SudokuPro – sonidos y música ambiental generados con WebAudio (sin archivos). */
(function (root) {
  'use strict';
  let ctx = null, master = null, sfxOn = true, musicOn = false, timer = null;

  function ac() {
    if (!ctx) {
      try { ctx = new (root.AudioContext || root.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination); }
      catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, start, dur, type, vol, dest) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    const t = c.currentTime + (start || 0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
  }
  const SFX = {
    place: () => tone(660, 0, 0.09, 'sine', 0.18),
    note: () => tone(880, 0, 0.04, 'triangle', 0.08),
    erase: () => tone(300, 0, 0.07, 'triangle', 0.1),
    error: () => { tone(170, 0, 0.22, 'sawtooth', 0.12); tone(140, 0.07, 0.25, 'sawtooth', 0.1); },
    unit: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.18, 'sine', 0.14)),
    hint: () => { tone(740, 0, 0.12, 'sine', 0.12); tone(988, 0.1, 0.18, 'sine', 0.12); },
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.16)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.3, 'sine', 0.14)),
  };
  function play(name) { if (sfxOn && SFX[name]) SFX[name](); }

  const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25]; // pentatónica de Do
  function pad() {
    if (!musicOn || !ac()) return;
    const root0 = SCALE[(Math.random() * 4) | 0] / 2;
    [1, 1.5, 2].forEach((m) => tone(root0 * m, 0, 5.5, 'sine', 0.035));
    if (Math.random() < 0.7) tone(SCALE[(Math.random() * SCALE.length) | 0], 1 + Math.random() * 2, 2.5, 'triangle', 0.025);
  }
  function setMusic(on) {
    musicOn = !!on; clearInterval(timer);
    if (musicOn) { pad(); timer = setInterval(pad, 4500); }
  }
  root.SudokuSound = { play, setMusic, setSfx: (v) => { sfxOn = !!v; }, unlock: ac };
})(typeof self !== 'undefined' ? self : this);

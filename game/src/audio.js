// Ashfall Duel — synthesized sound. No audio files: every effect is an
// oscillator or a burst of filtered noise, and the ember theme is two slow
// detuned pads under a low drone. Created lazily on the first user gesture
// (browsers block audio before one); shot mode never creates it at all.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.themeStarted = false;
    this.noiseBuf = null;
  }

  // Call from a key/click handler. Safe to call repeatedly; safe headless.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  tone(freq, dur, type, vol, slideTo, when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq, type = 'bandpass', when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  swing(kind) {
    if (!this.ctx) return;
    if (kind === 'light') this.noise(0.09, 0.25, 2400);
    else if (kind === 'heavy') this.noise(0.16, 0.35, 1200);
    else this.noise(0.2, 0.3, 3200, 'highpass');
  }

  hit(kind) {
    if (!this.ctx) return;
    if (kind === 'heavy') {
      this.tone(160, 0.14, 'square', 0.4, 55);
      this.noise(0.14, 0.5, 700, 'lowpass');
    } else if (kind === 'special') {
      this.tone(320, 0.2, 'sawtooth', 0.35, 90);
      this.noise(0.22, 0.45, 1600);
    } else {
      this.tone(220, 0.08, 'square', 0.35, 90);
      this.noise(0.08, 0.4, 1800);
    }
  }

  block() {
    if (!this.ctx) return;
    this.tone(520, 0.07, 'triangle', 0.3, 340);
    this.noise(0.06, 0.25, 3600, 'highpass');
  }

  jump() {
    if (!this.ctx) return;
    this.tone(280, 0.12, 'sine', 0.22, 560);
  }

  dash() {
    if (!this.ctx) return;
    this.noise(0.12, 0.28, 900, 'bandpass');
  }

  ko() {
    if (!this.ctx) return;
    this.tone(392, 0.5, 'sawtooth', 0.3, 98);
    this.tone(196, 0.7, 'square', 0.25, 49, 0.05);
    this.noise(0.5, 0.4, 500, 'lowpass', 0.05);
  }

  bell(rounds) {
    if (!this.ctx) return;
    for (let i = 0; i < rounds; i += 1) {
      this.tone(880, 0.35, 'sine', 0.3, 830, i * 0.22);
      this.tone(1320, 0.25, 'sine', 0.12, 1250, i * 0.22);
    }
  }

  ui() {
    if (!this.ctx) return;
    this.tone(660, 0.07, 'triangle', 0.25, 880);
  }

  select() {
    if (!this.ctx) return;
    this.tone(523, 0.09, 'triangle', 0.3, 523);
    this.tone(784, 0.14, 'triangle', 0.3, 784, 0.08);
  }

  // Quiet ember theme: a low drone plus two slow pads that never resolve,
  // so the fight stays tense. Started once, on the first gesture.
  startTheme() {
    if (!this.ctx || this.themeStarted) return;
    this.themeStarted = true;
    const mkPad = (freq, detune, vol) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = this.ctx.createGain();
      gain.gain.value = vol;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.07 + Math.random() * 0.05;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start();
      lfo.start();
    };
    mkPad(110, -6, 0.5);
    mkPad(164.8, 5, 0.35);
    mkPad(220, -3, 0.22);
  }
}

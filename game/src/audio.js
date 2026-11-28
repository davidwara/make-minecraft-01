// Procedural audio: tiny WebAudio blips, no samples, muted by default-safe.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastMine = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.28;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
  }

  toggle() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone(freq, dur, opts = {}) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + (opts.delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type || 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t0 + dur);
    const peak = (opts.gain === undefined ? 0.5 : opts.gain);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise(dur, freq, gainValue = 0.3) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  mine(type) {
    const now = performance.now();
    if (now - this.lastMine < 45) return;
    this.lastMine = now;
    this.noise(0.09, 240 + (type % 4) * 40, 0.4);
    this.tone(120 + (type % 3) * 18, 0.1, { type: 'square', gain: 0.14, slide: 80 });
  }

  launch() {
    this.tone(420, 0.18, { type: 'sine', gain: 0.16, slide: 900, delay: 0.04 });
  }

  land() {
    this.tone(660, 0.1, { type: 'triangle', gain: 0.14, slide: 880 });
  }

  gem() {
    const notes = [784, 988, 1319];
    notes.forEach((n, i) => this.tone(n, 0.16, { type: 'sine', gain: 0.2, delay: i * 0.06 }));
  }

  place() {
    this.tone(300, 0.12, { type: 'square', gain: 0.12, slide: 200 });
  }

  pickup() {
    this.tone(880, 0.1, { type: 'sine', gain: 0.18 });
    this.tone(1180, 0.12, { type: 'sine', gain: 0.14, delay: 0.06 });
  }

  jump() {
    this.tone(360, 0.1, { type: 'sine', gain: 0.1, slide: 520 });
  }

  hurt() {
    this.tone(180, 0.22, { type: 'sawtooth', gain: 0.24, slide: 70 });
    this.noise(0.2, 400, 0.3);
  }

  wisp() {
    this.tone(520, 0.3, { type: 'sine', gain: 0.1, slide: 300 });
  }

  win() {
    [523, 659, 784, 1047].forEach((n, i) =>
      this.tone(n, 0.34, { type: 'triangle', gain: 0.2, delay: i * 0.12 }));
  }

  lose() {
    [392, 330, 262].forEach((n, i) =>
      this.tone(n, 0.4, { type: 'sine', gain: 0.18, delay: i * 0.16 }));
  }
}

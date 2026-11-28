// All sound is synthesised at runtime with WebAudio: a filtered noise thunk for mining, a bright
// click for placing, a rising whoosh when a block launches, a shimmer for wisps, a chime for sky
// shards, a dull thud for damage and an arpeggio for the win. No audio files anywhere.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(dur, gain = 0.2, cutoff = 1200, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + delay;
    const frames = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, frames, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  return {
    ensure,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      if (!muted) ensure();
      return muted;
    },
    mine(gem = false) {
      noise(0.09, 0.26, 780);
      tone(gem ? 880 : 190, 0.1, 'triangle', 0.14, gem ? 1320 : 120);
    },
    crack() {
      noise(0.05, 0.1, 500);
    },
    place() {
      tone(420, 0.09, 'square', 0.1, 620);
      noise(0.06, 0.12, 2400);
    },
    launch() {
      tone(240, 0.35, 'sine', 0.12, 900);
      noise(0.18, 0.07, 3000);
    },
    arrive() {
      tone(1180, 0.16, 'sine', 0.1, 1560);
      tone(1560, 0.18, 'triangle', 0.06, 1760, 0.03);
    },
    shard() {
      tone(1040, 0.22, 'sine', 0.12, 1560);
      tone(1560, 0.3, 'sine', 0.08, 2100, 0.06);
    },
    wisp() {
      tone(720, 0.3, 'triangle', 0.09, 340);
      noise(0.22, 0.06, 4200);
    },
    hurt() {
      tone(140, 0.35, 'sawtooth', 0.16, 60);
      noise(0.2, 0.18, 320);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.14, null, i * 0.13));
      [523, 784, 1046].forEach((f, i) => tone(f * 2, 0.5, 'sine', 0.05, null, 0.55 + i * 0.05));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.16));
    },
    pick() {
      tone(620, 0.12, 'square', 0.06, 880);
    },
  };
}

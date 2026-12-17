/**
 * The story's sound, synthesised live in the browser (Web Audio), so every sound is our own: no
 * samples, nothing to license. A warm ambient chord, a deep "tok" when the drop lands, one chime per
 * light as the room wakes (together they build the chord), glass tings as the stand grows, and soft
 * air for each scent mood. Licensed recordings can replace any of these later (stage S3).
 */
type Voice = { stop: () => void };

const PAD_NOTES = [73.42, 110, 146.83, 185, 220, 329.63]; // D2 A2 D3 F#3 A3 E4: open, warm, unresolved
const CHIME_NOTES = [587.33, 739.99, 880, 1108.73, 1318.51, 1479.98]; // D5 F#5 A5 C#6 E6 F#6

class StorySound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private padGain: GainNode | null = null;
  private airGain: GainNode | null = null;
  private pad: Voice[] = [];
  private enabled = false;

  get on() {
    return this.enabled;
  }

  /** Must be called from a click (browsers only start audio after a user gesture). */
  enable() {
    if (!this.ctx) this.build();
    void this.ctx!.resume();
    this.enabled = true;
    this.master!.gain.setTargetAtTime(0.9, this.ctx!.currentTime, 0.4);
  }

  disable() {
    this.enabled = false;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
  }

  private build() {
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    // A short, soft room: everything sits in the same space.
    const verb = ctx.createConvolver();
    verb.buffer = this.impulse(2.8);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.master.connect(comp);
    this.master.connect(verb).connect(wet).connect(comp);

    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.0;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 520;
    lp.Q.value = 0.4;
    this.padGain.connect(lp).connect(this.master);
    const lfo = ctx.createOscillator();
    const lfoAmt = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoAmt.gain.value = 160;
    lfo.connect(lfoAmt).connect(lp.frequency);
    lfo.start();
    this.pad = PAD_NOTES.map((f, i) => this.padVoice(f, i));

    // Air: quiet, slowly breathing filtered noise.
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0.012;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noise(4);
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 900;
    bp.Q.value = 0.5;
    noise.connect(bp).connect(this.airGain).connect(this.master);
    noise.start();
  }

  private padVoice(freq: number, i: number): Voice {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.value = 0.05 / (1 + i * 0.35);
    const oscs = [-4, 4].map((cents) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? "sine" : "triangle";
      o.frequency.value = freq;
      o.detune.value = cents;
      o.connect(g);
      o.start();
      return o;
    });
    g.connect(this.padGain!);
    return { stop: () => oscs.forEach((o) => o.stop()) };
  }

  private noise(seconds: number) {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown-ish
      d[i] = b * 3.5;
    }
    return buf;
  }

  private impulse(seconds: number) {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    return buf;
  }

  /** Ambient level, 0 to 1 (the music drops out while the drop hangs, and returns as the room wakes). */
  setPad(level: number) {
    if (!this.ctx || !this.padGain) return;
    this.padGain.gain.setTargetAtTime(level * 0.9, this.ctx.currentTime, 0.5);
  }

  setAir(level: number) {
    if (!this.ctx || !this.airGain) return;
    this.airGain.gain.setTargetAtTime(0.004 + level * 0.03, this.ctx.currentTime, 0.6);
  }

  /** The drop hitting stone: a deep pitched thud with a short click on top. */
  tok() {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.35);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 1);
    const n = ctx.createBufferSource();
    n.buffer = this.noise(0.1);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.25, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp).connect(ng).connect(this.master!);
    n.start(t);
  }

  /** A bell-like chime (inharmonic partials, long decay). */
  chime(index: number, level = 0.12) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const f = CHIME_NOTES[index % CHIME_NOTES.length];
    for (const [ratio, amp, decay] of [[1, 1, 3.2], [2.76, 0.35, 1.6], [5.4, 0.12, 0.7]] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level * amp, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
  }

  /** Glass touching glass: a very high, short chime. */
  ting(index: number) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const f = 2400 + (index % 5) * 180;
    for (const [ratio, amp] of [[1, 1], [2.4, 0.3]] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05 * amp, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + 0.5);
    }
  }

  /** A soft breath of air between scent moods. */
  whoosh() {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noise(1.6);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(2200, t + 0.7);
    bp.frequency.exponentialRampToValueAtTime(500, t + 1.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    n.connect(bp).connect(g).connect(this.master!);
    n.start(t);
  }
}

export const sound = new StorySound();


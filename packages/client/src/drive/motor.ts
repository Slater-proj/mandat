/** Sound of an engine: two detuned saws through a filter that opens with the effort, and the crunch of the ground. */
export class Motor {
  private ctx: AudioContext | null = null;
  private saws: OscillatorNode[] = [];
  private tone!: BiquadFilterNode;
  private out!: GainNode;
  private grit!: GainNode;
  constructor(private base: number) {
    try {
      const c = new AudioContext();
      this.ctx = c;
      this.out = c.createGain();
      this.out.gain.value = 0;
      this.out.connect(c.destination);
      this.tone = c.createBiquadFilter();
      this.tone.type = 'lowpass';
      this.tone.connect(this.out);
      for (const d of [1, 1.012, 0.5]) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = base * d;
        o.connect(this.tone);
        o.start();
        this.saws.push(o);
      }
      const n = c.createBuffer(1, c.sampleRate, c.sampleRate),
        d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(),
        f = c.createBiquadFilter();
      s.buffer = n;
      s.loop = true;
      f.type = 'bandpass';
      f.frequency.value = 700;
      this.grit = c.createGain();
      this.grit.gain.value = 0;
      s.connect(f).connect(this.grit).connect(this.out);
      s.start();
    } catch {
      this.ctx = null; // No audio device: a silent engine.
    }
  }
  /** `rev`, `work`, `rub`: 0 to 1. Turns, load, and rubbing of the ground or the tyres. */
  set(rev: number, work: number, rub: number, volume: number) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + 0.08;
    [1, 1.012, 0.5].forEach((d, i) => {
      this.saws[i].frequency.linearRampToValueAtTime(this.base * d * (1 + rev * 2.1), t);
    });
    this.tone.frequency.linearRampToValueAtTime(160 + rev * 380 + work * 700, t);
    this.grit.gain.linearRampToValueAtTime(rub * 0.9, t);
    this.out.gain.linearRampToValueAtTime(volume * (0.05 + work * 0.05 + rev * 0.03), t);
  }
  horn(volume: number) {
    const c = this.ctx;
    if (!c) return;
    for (const f of [392, 494]) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(volume * 0.06, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.45);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + 0.5);
    }
  }
  stop() {
    this.ctx?.close();
    this.ctx = null;
  }
}

/**
 * The sound of the place you are looking at, synthesised on the fly: not a single audio file.
 *
 * Every voice is noise or a few oscillators shaped by what the simulation says is there: wind in the trees, rain, river,
 * traffic, birds of the day and crickets of the night, bells, fire, thunder. Moving or zooming changes the mix.
 * Browsers allow sound only after a gesture, so nothing is created before the first one.
 */
import { type FxDTO, idx, inMap, MAP, WATER } from '@mandat/shared';
import { on, S, sky } from '../state.ts';

export interface Scene {
  /** What surrounds the camera, each between 0 and 1. */
  trees: number;
  water: number;
  road: number;
  town: number;
  fire: number;
  /** How close the camera is: 1 at street level, 0 from the sky. */
  near: number;
}
/** Volume of each lasting voice for a scene. Pure, so that it can be tested without loudspeakers. */
export function mix(q: Scene, kind: string, wind: number, hour: number, season: number) {
  const night = hour < 6 || hour > 21,
    rain = kind === 'storm' ? 1 : kind === 'rain' ? 0.65 : kind === 'hail' ? 0.8 : 0,
    calm = rain || kind === 'snow' ? 0 : 1,
    busy = night ? 0.25 : hour > 6.5 && hour < 9.5 ? 1 : hour > 16 && hour < 19.5 ? 1 : 0.7;
  return {
    wind: 0.05 + wind * 0.22 * (0.5 + 0.5 * (1 - q.near)) + q.trees * wind * 0.12,
    rain: rain * 0.3,
    water: q.water * (0.3 + 0.7 * q.near) * 0.16,
    traffic: q.road * q.town * busy * (0.25 + 0.75 * q.near) * 0.22,
    fire: Math.min(1, q.fire) * 0.3,
    crickets: night && (season === 2 || season === 1) ? calm * (1 - q.town * 0.7) * (0.3 + 0.7 * q.near) * 0.03 : 0,
    /** Songs per second, not a volume. */
    birds: !night && season !== 0 ? calm * (0.15 + q.trees) * (0.2 + 0.8 * q.near) * (hour < 9 ? 1.6 : 0.8) : 0,
  };
}
type Loop = 'wind' | 'rain' | 'water' | 'traffic' | 'fire' | 'crickets';
const LOOPS: Record<Loop, { type: BiquadFilterType; f: number; q: number; sway: number; brown: boolean }> = {
  wind: { type: 'bandpass', f: 380, q: 0.6, sway: 0.13, brown: false },
  rain: { type: 'highpass', f: 2600, q: 0.3, sway: 0.4, brown: false },
  water: { type: 'bandpass', f: 900, q: 0.5, sway: 0.7, brown: false },
  traffic: { type: 'lowpass', f: 240, q: 0.4, sway: 0.21, brown: true },
  fire: { type: 'bandpass', f: 1500, q: 0.4, sway: 6, brown: true },
  crickets: { type: 'bandpass', f: 4300, q: 24, sway: 13, brown: false },
};

export class Ambience {
  private gains = {} as Record<Loop, GainNode>;
  private out: GainNode;
  private noise: AudioBuffer;
  private bird = 0;
  private bell = -1;
  constructor(readonly ctx: BaseAudioContext) {
    // A limiter keeps a storm over a burning city bearable.
    const lim = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 8, attack: 0.005, release: 0.2 });
    this.out = new GainNode(ctx, { gain: 0 });
    this.out.connect(lim).connect(ctx.destination);
    const make = (brown: boolean) => {
      const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
        d = b.getChannelData(0);
      let v = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        v = brown ? (v + 0.03 * w) / 1.03 : w * 0.3;
        d[i] = brown ? v * 5 : v;
      }
      // The end melts into the beginning: no click every four seconds.
      const f = Math.floor(ctx.sampleRate * 0.1);
      for (let i = 0; i < f; i++) d[d.length - f + i] = (d[d.length - f + i] * (f - i) + d[i] * i) / f;
      return b;
    };
    this.noise = make(false);
    const deep = make(true);
    for (const k of Object.keys(LOOPS) as Loop[]) {
      const l = LOOPS[k],
        src = new AudioBufferSourceNode(ctx, { buffer: l.brown ? deep : this.noise, loop: true }),
        filter = new BiquadFilterNode(ctx, { type: l.type, frequency: l.f, Q: l.q }),
        swell = new GainNode(ctx, { gain: 0.75 }),
        lfo = new OscillatorNode(ctx, { frequency: l.sway }),
        depth = new GainNode(ctx, { gain: k === 'crickets' ? 0.75 : 0.25 }),
        g = new GainNode(ctx, { gain: 0 });
      src.connect(filter).connect(swell).connect(g).connect(this.out);
      lfo.connect(depth).connect(swell.gain);
      src.start(0, Math.random() * 3);
      lfo.start();
      this.gains[k] = g;
    }
  }
  volume(v: number) {
    this.out.gain.setTargetAtTime(v * 2.2, this.ctx.currentTime, 0.3);
  }
  update(q: Scene, dt: number) {
    const cal = sky(),
      m = mix(q, S.weather.kind, S.weather.wind, cal.hour, cal.season),
      t = this.ctx.currentTime;
    for (const k of Object.keys(LOOPS) as Loop[]) this.gains[k].gain.setTargetAtTime(m[k], t, 0.8);
    this.bird += m.birds * dt;
    if (this.bird > 1) {
      this.bird = Math.random() * 0.7;
      this.song();
    }
    // The town hall bell, at noon and in the evening, when one is close enough to hear it.
    const h = Math.floor(cal.hour);
    if (h !== this.bell) {
      if (this.bell >= 0 && (h === 12 || h === 18) && q.town > 0.25 && S.ms > 200)
        for (let i = 0; i < 3; i++) this.ring(i * 1.6);
      this.bell = h;
    }
  }
  /** A short phrase, never twice the same. */
  song() {
    const t0 = this.ctx.currentTime + 0.05,
      n = 2 + Math.floor(Math.random() * 5),
      base = 2200 + Math.random() * 2200,
      o = new OscillatorNode(this.ctx, { type: 'sine', frequency: base }),
      g = new GainNode(this.ctx, { gain: 0 }),
      p = new StereoPannerNode(this.ctx, { pan: Math.random() * 1.6 - 0.8 }),
      loud = 0.012 + Math.random() * 0.02;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.09 + Math.random() * 0.07),
        f = base * (0.85 + Math.random() * 0.4);
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * (0.8 + Math.random() * 0.5), t + 0.07);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud, t + 0.015);
      g.gain.linearRampToValueAtTime(0, t + 0.075);
    }
    o.connect(g).connect(p).connect(this.out);
    o.start(t0);
    o.stop(t0 + 1.4);
  }
  ring(delay: number) {
    const t = this.ctx.currentTime + 0.05 + delay;
    for (const [r, v, d] of [
      [1, 0.05, 2.6],
      [2.01, 0.028, 1.7],
      [2.99, 0.018, 1.1],
      [4.2, 0.01, 0.6],
    ]) {
      const o = new OscillatorNode(this.ctx, { frequency: 330 * r }),
        g = new GainNode(this.ctx, { gain: 0 });
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(this.out);
      o.start(t);
      o.stop(t + d);
    }
  }
  /** Four seconds of a band, two bars at a time: drums, bass and three chords. Each song has its own key and its own turn. */
  band(song: number, loud: number) {
    const { ctx } = this,
      t0 = ctx.currentTime + 0.05,
      beat = 0.5,
      key = 82.4 * 2 ** (((song * 5) % 7) / 12),
      turn = [
        [0, 7, 9, 5],
        [0, 5, 7, 5],
        [0, 3, 10, 5],
        [0, 9, 5, 7],
      ][song % 4],
      note = (type: OscillatorType, f: number, t: number, long: number, gain: number, cut: number, to = f) => {
        const o = new OscillatorNode(ctx, { type, frequency: f }),
          k = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cut }),
          g = new GainNode(ctx, { gain: 0 });
        o.frequency.exponentialRampToValueAtTime(to, t + long * 0.4);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain * loud, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + long);
        o.connect(k).connect(g).connect(this.out);
        o.start(t);
        o.stop(t + long + 0.02);
      },
      hiss = (t: number, long: number, gain: number, from: number) => {
        const s = new AudioBufferSourceNode(ctx, { buffer: this.noise }),
          k = new BiquadFilterNode(ctx, { type: 'highpass', frequency: from }),
          g = new GainNode(ctx, { gain: gain * loud });
        g.gain.setValueAtTime(gain * loud, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + long);
        s.connect(k).connect(g).connect(this.out);
        s.start(t, Math.random() * 3);
        s.stop(t + long + 0.02);
      };
    for (let i = 0; i < 8; i++) {
      const t = t0 + i * beat,
        root = key * 2 ** (turn[i >> 1] / 12);
      if (i % 2 === 0) note('sine', 130, t, 0.22, 0.5, 400, 44);
      else hiss(t, 0.14, 0.16, 1400);
      hiss(t, 0.04, 0.05, 6500);
      hiss(t + beat / 2, 0.04, 0.035, 6500);
      for (const h of [0, beat / 2]) note('triangle', root, t + h, 0.24, 0.24, 700);
      if (i % 2 === 0) for (const k of [2, 2.52, 3]) note('sawtooth', root * k, t, 0.85, 0.045, 1500);
    }
  }
  /** A square answers: dry claps by the dozen, a low groan, or both, by the share of people pleased (0 to 1). */
  answer(share: number, loud: number) {
    const t0 = this.ctx.currentTime + 0.05,
      claps = Math.round(share * 70);
    for (let i = 0; i < claps; i++) {
      const t = t0 + Math.random() * 2.6 * (0.4 + share * 0.6),
        s = new AudioBufferSourceNode(this.ctx, { buffer: this.noise }),
        k = new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: 1100 + Math.random() * 1300, Q: 1.4 }),
        g = new GainNode(this.ctx, { gain: 0 });
      g.gain.setValueAtTime(loud * (0.12 + Math.random() * 0.14), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      s.connect(k).connect(g).connect(this.out);
      s.start(t, Math.random() * 3);
      s.stop(t + 0.06);
    }
    const angry = share < 0.58 ? Math.round((1 - share) * 9) : 0;
    for (let i = 0; i < angry; i++) {
      const t = t0 + 0.2 + Math.random() * 0.8,
        f = 105 + Math.random() * 110,
        o = new OscillatorNode(this.ctx, { type: 'sawtooth', frequency: f }),
        k = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 420 }),
        g = new GainNode(this.ctx, { gain: 0 });
      o.frequency.linearRampToValueAtTime(f * 0.82, t + 1.6);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud * 0.05, t + 0.25);
      g.gain.linearRampToValueAtTime(0, t + 1.6);
      o.connect(k).connect(g).connect(this.out);
      o.start(t);
      o.stop(t + 1.7);
    }
  }
  /** A burst of filtered noise: thunder, explosion, collapse, firework. */
  burst(f: number, loud: number, length: number, delay = 0) {
    const t = this.ctx.currentTime + 0.02 + delay,
      s = new AudioBufferSourceNode(this.ctx, { buffer: this.noise, loop: true }),
      k = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: f }),
      g = new GainNode(this.ctx, { gain: 0 });
    k.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.25), t + length);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(k).connect(g).connect(this.out);
    s.start(t, Math.random() * 2);
    s.stop(t + length);
  }
}
const BURST: Record<string, [number, number, number]> = {
  bolt: [420, 1.6, 3.4],
  launch: [240, 1.8, 7],
  nuke: [90, 3, 9],
  meteor: [75, 3, 10],
  boom: [500, 1.8, 1.6],
  hit: [900, 0.8, 0.5],
  down: [600, 1.2, 1.2],
  collapse: [380, 1.8, 2.6],
  raze: [520, 1, 3],
  quake: [130, 2.4, 4],
  crash: [1800, 0.7, 0.5],
  glass: [6500, 0.55, 0.4],
  shot: [3200, 1.1, 0.35],
  firework: [2400, 0.6, 0.8],
};
/** Follows the camera. */
export class Sound {
  private a: Ambience | null = null;
  private ctx: AudioContext | null = null;
  private last = 0;
  constructor(private eye: () => { x: number; y: number; zoom: number; roar: number }) {
    const wake = () => {
      if (!S.opts.sound) return;
      if (!this.ctx) {
        try {
          this.ctx = new AudioContext();
          this.a = new Ambience(this.ctx);
        } catch {
          return; // No audio device: the game is simply silent.
        }
      }
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
    };
    for (const e of ['pointerup', 'keydown'] as const) addEventListener(e, wake);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.ctx?.suspend();
      else if (S.opts.sound) this.ctx?.resume();
    });
    // `noise`: sounds of a scene played by the client alone, such as a booster coming home.
    for (const e of ['fx', 'noise'] as const)
      on(e, (l?: never) => {
        if (!this.a || !S.opts.sound) return;
        const c = this.eye();
        let n = 0;
        for (const f of l as unknown as FxDTO[]) {
          const q = f as unknown as { k: string; r: number };
          if (q.k === 'band') {
            const d = Math.hypot(f.x - c.x, f.y - c.y) + c.zoom * 0.5;
            if (d < 40) this.a.band(q.r, 1 / (1 + (d / 9) ** 2));
            continue;
          }
          if (q.k === 'answer') {
            const d = Math.hypot(f.x - c.x, f.y - c.y) + c.zoom * 0.4;
            if (d < 30) this.a.answer(q.r, 1 / (1 + (d / 9) ** 2));
            continue;
          }
          const b = BURST[f.k];
          if (!b || n++ > 5) continue;
          const d = Math.hypot(f.x - c.x, f.y - c.y),
            k = 1 / (1 + (d / (12 + c.zoom)) ** 2);
          // Sound travels slower than light, even here.
          if (k > 0.05) this.a.burst(b[0] * (0.4 + 0.6 * k), b[1] * k, b[2], Math.min(2.5, d * 0.03));
        }
      });
    setInterval(() => this.tick(), 250);
  }
  private tick() {
    if (!this.a) return;
    this.a.volume(S.opts.sound && S.status === 'live' ? S.opts.volume : 0);
    const t = performance.now(),
      dt = Math.min(1, (t - this.last) / 1000);
    this.last = t;
    if (S.opts.sound) this.a.update(this.scene(), dt);
  }
  scene(): Scene {
    const { x, y, zoom, roar } = this.eye(),
      R = Math.max(4, Math.min(30, zoom * 0.7)),
      q = { trees: 0, water: 0, road: 0, town: 0, fire: 0 };
    let n = 0;
    for (let b = -4; b <= 4; b++)
      for (let a = -4; a <= 4; a++) {
        const X = Math.round(x + (a / 4) * R),
          Y = Math.round(y + (b / 4) * R);
        if (!inMap(X, Y) || X >= MAP) continue;
        const i = idx(X, Y);
        n++;
        if (S.h[i] < WATER && !S.road[i]) q.water++;
        if (S.tree[i]) q.trees++;
        if (S.road[i]) q.road++;
        if (S.at[i]) q.town++;
      }
    for (let i = 0; i < S.wild.heat.length; i += 2) {
      const c = S.wild.heat[i],
        d = Math.hypot((c % MAP) - x, Math.floor(c / MAP) - y);
      if (d < R * 1.5) q.fire += S.wild.heat[i + 1] / 8;
    }
    const k = (v: number, m: number) => Math.min(1, v / Math.max(1, n) / m);
    return {
      trees: k(q.trees, 0.4),
      // A great fall covers the rest, and is heard before it is seen.
      water: Math.min(1, k(q.water, 0.35) + roar),
      road: k(q.road, 0.22),
      town: k(q.town, 0.35),
      fire: q.fire,
      near: Math.max(0, Math.min(1, 1 - (zoom - 6) / 60)),
    };
  }
}

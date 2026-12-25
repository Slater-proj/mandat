/**
 * The noise of war, made on the spot: nothing to download. Every sound is a few layers (a crack, a body, a rumble) that
 * leave with the light and arrive with the air: 340 metres per second, duller with the distance, echoed by the land.
 */
import { M, SOUND } from './ballistics.ts';

interface Desk {
  c: AudioContext;
  /** What everything goes through: ears that ring after a blast hear no treble. */
  in: BiquadFilterNode;
  echo: GainNode;
  hiss: AudioBuffer;
}
let desk: Desk | null = null,
  dead = false;
function noise(c: AudioContext, sec: number, shape: (t: number) => number, ways = 1) {
  const n = Math.ceil(c.sampleRate * sec),
    b = c.createBuffer(ways, n, c.sampleRate);
  for (let w = 0; w < ways; w++) {
    const d = b.getChannelData(w);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * shape(i / c.sampleRate);
  }
  return b;
}
function ready(): Desk | null {
  if (desk || dead) return desk;
  try {
    const c = new AudioContext(),
      ears = c.createBiquadFilter(),
      press = c.createDynamicsCompressor(),
      hall = c.createConvolver(),
      echo = c.createGain(),
      dull = c.createBiquadFilter();
    ears.type = 'lowpass';
    ears.frequency.value = 20000;
    // A shot is far louder than a footstep: the ear closes, so does this.
    press.threshold.value = -16;
    press.ratio.value = 7;
    press.attack.value = 0.002;
    press.release.value = 0.16;
    // Open country: a dense wash, then two or three late answers from the hills and the fronts of houses.
    hall.buffer = noise(
      c,
      2.6,
      (t) =>
        Math.exp(-t * 3.4) * 0.5 +
        [0.21, 0.47, 0.83].reduce((s, a, i) => s + (t > a ? Math.exp(-(t - a) * 14) * (0.5 - i * 0.13) : 0), 0),
      2,
    );
    dull.type = 'lowpass';
    dull.frequency.value = 1500;
    echo.gain.value = 0.55;
    echo.connect(hall).connect(dull).connect(ears);
    ears.connect(press).connect(c.destination);
    desk = { c, in: ears, echo, hiss: noise(c, 1.5, () => 1) };
  } catch {
    dead = true; // No audio device.
  }
  return desk;
}
/**
 * A layer: tone of the noise at the start and at the end (Hz), length (s), strength; `low`: a filter that keeps what is
 * under the tone, otherwise what is around it. With `hz`, a pitched sound that slides from `from` to `to`.
 */
interface Layer {
  from: number;
  to: number;
  long: number;
  loud: number;
  at?: number;
  kind?: 'low' | 'band' | 'high' | 'tone';
}
interface Noise {
  l: Layer[];
  /** Share sent to the echo. */
  echo?: number;
  /** Metres at which it is half as loud. */
  reach: number;
}
const SOUNDS = {
  // Weapons in the hands: crack of the gas, body, thump in the shoulder, clatter of the bolt.
  rifle: {
    l: [
      { from: 9000, to: 1400, long: 0.05, loud: 0.9 },
      { from: 2600, to: 320, long: 0.17, loud: 0.75 },
      { from: 150, to: 62, long: 0.13, loud: 0.8, kind: 'tone' },
      { from: 3800, to: 3100, long: 0.03, loud: 0.12, at: 0.045, kind: 'band' },
    ],
    echo: 0.5,
    reach: 90,
  },
  mg: {
    l: [
      { from: 7000, to: 900, long: 0.055, loud: 0.95 },
      { from: 1900, to: 210, long: 0.2, loud: 0.9 },
      { from: 118, to: 48, long: 0.16, loud: 1, kind: 'tone' },
      { from: 2900, to: 2300, long: 0.035, loud: 0.16, at: 0.04, kind: 'band' },
    ],
    echo: 0.55,
    reach: 120,
  },
  marksman: {
    l: [
      { from: 8200, to: 900, long: 0.07, loud: 1 },
      { from: 1700, to: 160, long: 0.36, loud: 0.95 },
      { from: 96, to: 40, long: 0.26, loud: 1, kind: 'tone' },
    ],
    echo: 0.85,
    reach: 140,
  },
  pistol: {
    l: [
      { from: 6200, to: 1700, long: 0.045, loud: 0.75 },
      { from: 2100, to: 420, long: 0.11, loud: 0.55 },
      { from: 190, to: 90, long: 0.08, loud: 0.5, kind: 'tone' },
    ],
    echo: 0.35,
    reach: 50,
  },
  cannon: {
    l: [
      { from: 5200, to: 500, long: 0.09, loud: 1 },
      { from: 900, to: 60, long: 1.3, loud: 1 },
      { from: 58, to: 24, long: 0.9, loud: 1.2, kind: 'tone' },
    ],
    echo: 1,
    reach: 260,
  },
  launch: {
    l: [
      { from: 3000, to: 500, long: 0.12, loud: 0.9 },
      { from: 900, to: 260, long: 0.4, loud: 0.6 },
      { from: 420, to: 1500, long: 1.5, loud: 0.42, at: 0.2, kind: 'band' },
    ],
    echo: 0.5,
    reach: 90,
  },
  boom: {
    l: [
      { from: 4200, to: 300, long: 0.12, loud: 1 },
      { from: 620, to: 38, long: 1.9, loud: 1 },
      { from: 46, to: 20, long: 1.2, loud: 1.3, kind: 'tone' },
      // Earth that falls back.
      { from: 1500, to: 500, long: 1.3, loud: 0.09, at: 0.6, kind: 'band' },
    ],
    echo: 1,
    reach: 300,
  },
  // Bullets of the others: the shock wave of a near miss, a slower one, a stone that sings.
  crack: { l: [{ from: 12000, to: 3200, long: 0.022, loud: 0.85, kind: 'high' }], echo: 0.25, reach: 25 },
  hiss: { l: [{ from: 5200, to: 1500, long: 0.17, loud: 0.2, kind: 'band' }], reach: 14 },
  whine: {
    l: [
      { from: 2700, to: 780, long: 0.55, loud: 0.07, kind: 'tone' },
      { from: 5000, to: 1200, long: 0.35, loud: 0.12, kind: 'band' },
    ],
    echo: 0.4,
    reach: 40,
  },
  dirt: { l: [{ from: 900, to: 220, long: 0.09, loud: 0.32 }], reach: 25 },
  chip: { l: [{ from: 6200, to: 1800, long: 0.07, loud: 0.34, kind: 'band' }], echo: 0.15, reach: 40 },
  clang: {
    l: [
      { from: 1650, to: 1590, long: 0.32, loud: 0.12, kind: 'tone' },
      { from: 2730, to: 2650, long: 0.2, loud: 0.08, kind: 'tone' },
      { from: 7000, to: 3000, long: 0.05, loud: 0.3, kind: 'band' },
    ],
    echo: 0.3,
    reach: 70,
  },
  knock: { l: [{ from: 1500, to: 500, long: 0.06, loud: 0.3, kind: 'band' }], reach: 20 },
  splash: { l: [{ from: 2400, to: 500, long: 0.24, loud: 0.3, kind: 'band' }], reach: 30 },
  fizz: { l: [{ from: 3200, to: 1900, long: 3.4, loud: 0.13, kind: 'band' }], reach: 25 },
  // Hands on the weapon.
  click: { l: [{ from: 4600, to: 3600, long: 0.025, loud: 0.22, kind: 'band' }], reach: 6 },
  out: {
    l: [
      { from: 2600, to: 1800, long: 0.04, loud: 0.3, kind: 'band' },
      { from: 900, to: 500, long: 0.14, loud: 0.1, at: 0.05 },
    ],
    reach: 6,
  },
  in: {
    l: [
      { from: 1500, to: 700, long: 0.05, loud: 0.42, kind: 'band' },
      { from: 3300, to: 2700, long: 0.03, loud: 0.3, at: 0.05, kind: 'band' },
    ],
    reach: 6,
  },
  cock: {
    l: [
      { from: 2400, to: 1700, long: 0.06, loud: 0.3, kind: 'band' },
      { from: 3600, to: 2500, long: 0.045, loud: 0.48, at: 0.13, kind: 'band' },
      { from: 260, to: 170, long: 0.05, loud: 0.2, at: 0.13, kind: 'tone' },
    ],
    reach: 6,
  },
  breech: {
    l: [
      { from: 700, to: 300, long: 0.16, loud: 0.5 },
      { from: 190, to: 120, long: 0.22, loud: 0.4, kind: 'tone' },
      { from: 2300, to: 1700, long: 0.09, loud: 0.22, at: 0.02, kind: 'band' },
    ],
    reach: 12,
  },
  case: {
    l: [
      { from: 5300, to: 5150, long: 0.07, loud: 0.05, kind: 'tone' },
      { from: 6900, to: 6700, long: 0.05, loud: 0.03, at: 0.09, kind: 'tone' },
    ],
    reach: 5,
  },
  cloth: { l: [{ from: 1500, to: 700, long: 0.2, loud: 0.09, kind: 'band' }], reach: 5 },
  tear: { l: [{ from: 3400, to: 2200, long: 0.32, loud: 0.13, kind: 'band' }], reach: 5 },
  // The body.
  hit: { l: [{ from: 1900, to: 1500, long: 0.05, loud: 0.2, kind: 'band' }], reach: 5 },
  hurt: {
    l: [
      { from: 420, to: 90, long: 0.24, loud: 0.8 },
      { from: 96, to: 50, long: 0.2, loud: 0.7, kind: 'tone' },
    ],
    reach: 5,
  },
  breath: { l: [{ from: 1100, to: 620, long: 0.5, loud: 0.07, kind: 'band' }], reach: 5 },
  heart: {
    l: [
      { from: 62, to: 44, long: 0.1, loud: 0.42, kind: 'tone' },
      { from: 54, to: 40, long: 0.12, loud: 0.3, at: 0.19, kind: 'tone' },
    ],
    reach: 5,
  },
  grass: { l: [{ from: 1900, to: 700, long: 0.11, loud: 0.1, kind: 'band' }], reach: 8 },
  gravel: {
    l: [
      { from: 2600, to: 900, long: 0.07, loud: 0.13, kind: 'band' },
      { from: 170, to: 90, long: 0.05, loud: 0.1, kind: 'tone' },
    ],
    reach: 8,
  },
  land: {
    l: [
      { from: 700, to: 160, long: 0.16, loud: 0.45 },
      { from: 92, to: 45, long: 0.12, loud: 0.45, kind: 'tone' },
    ],
    reach: 8,
  },
  // Radio.
  radio: {
    l: [
      { from: 2100, to: 1900, long: 0.05, loud: 0.12, kind: 'band' },
      { from: 1500, to: 1400, long: 0.22, loud: 0.05, at: 0.05, kind: 'band' },
      { from: 1180, to: 1180, long: 0.05, loud: 0.05, at: 0.26, kind: 'tone' },
    ],
    reach: 5,
  },
} satisfies Record<string, Noise>;
export type Sound = keyof typeof SOUNDS;
/** Loudness and tone of a sound heard from `metres` away: air eats the treble first. */
export const heard = (metres: number, reach: number) => ({
  loud: 1 / (1 + (metres / reach) ** 1.5),
  tone: 20000 / (1 + metres / 55),
  late: metres / SOUND,
});
/** `far`: distance to the ear, in cells; `pan`: -1 on the left, 1 on the right; `dull`: behind a wall. */
export function bang(k: Sound, volume: number, far = 0, pan = 0, dull = 1) {
  const d = volume > 0 ? ready() : null;
  if (!d) return;
  const s: Noise = SOUNDS[k],
    h = heard(far / M, s.reach),
    v = volume * h.loud * 0.5;
  // Not worth a voice.
  if (v < 0.0015) return;
  const { c } = d,
    t0 = c.currentTime + h.late,
    side = c.createStereoPanner(),
    air = c.createBiquadFilter();
  air.type = 'lowpass';
  air.frequency.value = Math.max(220, h.tone * dull);
  side.pan.value = Math.max(-0.9, Math.min(0.9, pan));
  air.connect(side).connect(d.in);
  if (s.echo) {
    const e = c.createGain();
    // Far away, only the echo is left.
    e.gain.value = s.echo * (0.35 + Math.min(1, far * 0.12));
    side.connect(e).connect(d.echo);
  }
  const pitch = 0.95 + Math.random() * 0.1;
  for (const l of s.l) {
    const t = t0 + (l.at ?? 0),
      g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, v * l.loud), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + l.long);
    if (l.kind === 'tone') {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(l.from * pitch, t);
      o.frequency.exponentialRampToValueAtTime(l.to * pitch, t + l.long);
      o.connect(g).connect(air);
      o.start(t);
      o.stop(t + l.long);
      continue;
    }
    const n = c.createBufferSource(),
      f = c.createBiquadFilter();
    n.buffer = d.hiss;
    n.loop = l.long > 1.3;
    f.type = l.kind === 'band' ? 'bandpass' : l.kind === 'high' ? 'highpass' : 'lowpass';
    f.Q.value = l.kind === 'band' ? 1.1 : 0.6;
    f.frequency.setValueAtTime(l.from * pitch, t);
    f.frequency.exponentialRampToValueAtTime(l.to * pitch, t + l.long);
    n.connect(f).connect(g).connect(air);
    n.start(t, Math.random() * 0.2, l.long);
  }
}
/** An explosion too close: everything sounds as if under water, then comes back. `k`: 0 to 1. */
export function deafen(k: number, volume: number) {
  const d = volume > 0 ? ready() : null;
  if (!d || k < 0.05) return;
  const t = d.c.currentTime,
    long = 0.6 + k * 3.2,
    f = d.in.frequency,
    o = d.c.createOscillator(),
    g = d.c.createGain();
  f.cancelScheduledValues(t);
  f.setValueAtTime(20000 * (1 - k) ** 3 + 420, t);
  f.exponentialRampToValueAtTime(20000, t + long);
  o.frequency.value = 3900;
  g.gain.setValueAtTime(0.028 * k * volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(d.c.destination);
  o.start(t);
  o.stop(t + long);
}

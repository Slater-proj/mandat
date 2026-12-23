/** Reports, explosions, clicks and footsteps: short bursts of filtered noise, nothing to download. */
let ctx: AudioContext | null = null,
  hiss: AudioBuffer | null = null;
function ready() {
  try {
    ctx ??= new AudioContext();
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch {
    ctx = null; // No audio device.
  }
  return ctx;
}
/** Tone of the noise at the start and at the end, length in seconds, strength, and a thump underneath. */
const SOUNDS = {
  rifle: [3200, 500, 0.16, 0.5, 130],
  cannon: [1100, 70, 0.9, 1, 62],
  boom: [700, 45, 1.4, 1, 44],
  click: [5200, 3000, 0.03, 0.14, 0],
  hit: [4200, 4200, 0.045, 0.3, 880],
  hurt: [500, 120, 0.22, 0.6, 90],
  step: [900, 300, 0.06, 0.05, 0],
  whoosh: [500, 1800, 0.7, 0.5, 0],
} as const;
export type Sound = keyof typeof SOUNDS;
/** `far`: distance to the ear, in cells. */
export function bang(k: Sound, volume: number, far = 0) {
  const c = volume > 0 ? ready() : null;
  if (!c || !hiss) return;
  const [from, to, long, loud, thump] = SOUNDS[k],
    t = c.currentTime,
    v = (volume * loud * 0.3) / (1 + far * 0.35),
    s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = hiss;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(from / (1 + far * 0.2), t);
  f.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  s.connect(f).connect(g).connect(c.destination);
  s.start(t, Math.random() * 0.5, long);
  if (!thump) return;
  const o = c.createOscillator(),
    h = c.createGain();
  o.frequency.setValueAtTime(thump, t);
  o.frequency.exponentialRampToValueAtTime(thump * 0.5, t + long);
  h.gain.setValueAtTime(v * 0.9, t);
  h.gain.exponentialRampToValueAtTime(0.0001, t + long * 0.7);
  o.connect(h).connect(c.destination);
  o.start(t);
  o.stop(t + long);
}

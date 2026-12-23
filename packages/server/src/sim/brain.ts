/**
 * Neural brains of the citizens. Fully local, no dependency, no outside call.
 *
 * Each city owns a small network (22 inputs, 16 neurons, 14 outputs): its "culture", what its citizens learned together.
 * For a given situation it estimates how much well-being each activity will bring, now and later. It ships pre-trained
 * (`npm run entrainer`) and keeps learning during the game (SARSA): at every decision, a citizen compares what they hoped
 * from the previous one with what they really lived.
 * On top of that, everyone has personal habits: what works better, or worse, for them than for others.
 */
import { ADULT } from '@mandat/shared';
import { PRETRAINED } from './brain-weights.ts';
import type { Act, Agent, City, World } from './world.ts';

export const BRAIN_ACTS: Act[] = [
  'sleep',
  'home',
  'eat',
  'shop',
  'work',
  'study',
  'leisure',
  'worship',
  'social',
  'clinic',
  'protest',
  'campaign',
  'crime',
  'shelter',
];
export const IN = 22,
  HID = 16,
  OUT = BRAIN_ACTS.length,
  SIZE = IN * HID + HID + HID * OUT + OUT;
const INDEX = new Map(BRAIN_ACTS.map((a, i) => [a, i])),
  GAMMA = 0.8;
export const actIndex = (a: Act) => INDEX.get(a) ?? -1;
/** Settings: gain = weight of the network in decisions, rate = learning speed. Only changed by the training tool. */
export const BRAIN = { gain: 320, cap: 60, rate: 0.004, share: 0.35, habit: 1 };

export interface Brain {
  w: number[];
  steps: number /** Moving average of the prediction error. */;
  err: number;
}
export const newBrain = (): Brain => ({ w: [...PRETRAINED], steps: 0, err: 0.1 });
// Activation without transcendental functions: identical results on every machine.
const act = (x: number) => x / (1 + (x < 0 ? -x : x));
/** Crime, protest, campaign: matters of loyalty or conviction, not comfort. The network weighs little there. */
const WILL = BRAIN_ACTS.map((a) =>
  a === 'crime' || a === 'protest' || a === 'campaign' || a === 'shelter' ? 0.12 : 1,
);
const hid = new Float64Array(HID),
  raw = new Float64Array(HID);

/** Estimates every activity at once: about 600 multiplications. */
export function predict(b: Brain, f: ArrayLike<number>, out: Float64Array = new Float64Array(OUT)) {
  const w = b.w;
  let k = 0;
  // Four neurons at a time: the same sums in the same order, with a quarter of the loop overhead.
  for (let h = 0; h < HID; h += 4) {
    let a = w[IN * HID + h],
      c = w[IN * HID + h + 1],
      d = w[IN * HID + h + 2],
      e = w[IN * HID + h + 3];
    for (let i = 0; i < IN; i++, k++) {
      const x = f[i];
      a += w[k] * x;
      c += w[k + IN] * x;
      d += w[k + IN * 2] * x;
      e += w[k + IN * 3] * x;
    }
    k += IN * 3;
    hid[h] = act(a);
    hid[h + 1] = act(c);
    hid[h + 2] = act(d);
    hid[h + 3] = act(e);
  }
  k = IN * HID + HID;
  for (let o = 0; o < OUT; o++) {
    let s = w[IN * HID + HID + HID * OUT + o];
    for (let h = 0; h < HID; h++) s += w[k++] * hid[h];
    out[o] = s;
  }
  return out;
}
/** Last raw estimates: reused by `reflect`, so the network runs only once per decision. */
const last = new Float64Array(OUT);
/** A single output, leaving hidden neurons ready for learning. */
function one(w: number[], f: ArrayLike<number>, a: number) {
  for (let h = 0, k = 0; h < HID; h++) {
    let s = w[IN * HID + h];
    for (let i = 0; i < IN; i++) s += w[k++] * f[i];
    raw[h] = s;
    hid[h] = act(s);
  }
  let s = w[IN * HID + HID + HID * OUT + a];
  for (let h = 0, k = IN * HID + HID + a * HID; h < HID; h++) s += w[k++] * hid[h];
  return s;
}
/** One gradient step on a single activity. Returns the error before correction. */
export function learn(b: Brain, f: ArrayLike<number>, a: number, target: number, rate = BRAIN.rate): number {
  const e = Math.max(-1, Math.min(1, target - one(b.w, f, a))),
    w = b.w,
    base = IN * HID + HID + a * HID,
    g = rate * e;
  for (let h = 0; h < HID; h++) {
    const d = 1 + Math.abs(raw[h]),
      back = (g * w[base + h]) / (d * d);
    w[base + h] += g * hid[h];
    w[IN * HID + h] += back;
    for (let i = 0, k = h * IN; i < IN; i++, k++) w[k] += back * f[i];
  }
  w[IN * HID + HID + HID * OUT + a] += g;
  b.steps++;
  b.err += (Math.abs(e) - b.err) * 0.0005;
  return e;
}
/** Felt well-being, between -1 and 0: one need at rock bottom weighs more than several small gaps. */
export function wellbeing(a: Agent) {
  const n = a.need,
    g = (v: number, k: number) => {
      const x = (100 - v) / 100;
      return x * x * k;
    };
  return -(
    g(n.energy, 0.24) +
    g(n.food, 0.24) +
    g(n.social, 0.16) +
    g(n.fun, 0.14) +
    g(n.health, 0.18) +
    (a.faith ? g(n.faith, 0.0006 * a.devotion) : 0)
  );
}
const r2 = (v: number) => Math.round(v * 100) / 100;
const ROUGH = new Set(['storm', 'snow', 'hail', 'coldsnap']),
  POOR = new Set(['rain', 'heatwave', 'wind']);
/** What the citizen perceives, scaled between -1 and 1. Rounded, because it is kept until the next decision. */
export function perceive(w: World, a: Agent, c: City, hour: number, weekend: boolean): number[] {
  const n = a.need,
    age = w.age(a),
    h = w.buildings.get(a.home),
    i = h ? w.cellOf(h) : -1,
    k = w.weather.kind,
    x = hour / 24;
  const l = [
    n.energy / 100,
    n.food / 100,
    n.social / 100,
    n.fun / 100,
    a.faith ? n.faith / 100 : 1,
    n.health / 100,
    // Hour as triangle waves (morning/evening, day/night).
    Math.abs(((x + 0.25) % 1) * 4 - 2) - 1,
    Math.abs(((x + 0.5) % 1) * 4 - 2) - 1,
    weekend ? 1 : 0,
    ROUGH.has(k) ? 1 : POOR.has(k) ? 0.5 : 0,
    age / 90,
    age < ADULT ? 1 : 0,
    Math.min(1, Math.max(-0.2, a.money / 4000)),
    a.job ? 1 : 0,
    a.mood / 100,
    a.tr.soc / 100,
    a.tr.con / 100,
    a.tr.agr / 100,
    i >= 0 ? w.danger[i] / 100 : 1,
    i >= 0 ? w.cover.leisure[i] / 100 : 0,
    a.partner ? 1 : 0,
    c.alert > w.tick ? 1 : 0,
  ];
  for (let j = 0; j < IN; j++) l[j] = r2(l[j]);
  return l;
}
/**
 * The network's opinion on each activity, centred on the mean: positive = better idea than usual in this situation.
 * Bounded, to steer choices without erasing vital needs or character.
 */
export function advice(b: Brain, f: number[], a: Agent, out: Float64Array) {
  predict(b, f, last);
  let m = 0;
  for (let i = 0; i < OUT; i++) m += last[i];
  m /= OUT;
  const { cap, gain, habit } = BRAIN,
    own = a.hab.length;
  for (let i = 0; i < OUT; i++)
    out[i] = Math.max(-cap, Math.min(cap, (last[i] - m) * gain)) * WILL[i] + (i < own ? (a.hab[i] ?? 0) * habit : 0);
  return out;
}
/** Draws the lesson of the previous activity. `next`: the activity that follows. Call right after `advice`, whose estimates are reused. */
export function reflect(w: World, a: Agent, c: City, f: number[], next: number) {
  const k = actIndex(a.act),
    now = wellbeing(a);
  if (a.lf && k >= 0) {
    const gain = Math.max(-0.6, Math.min(0.6, now - a.lw + a.lr)),
      q = next >= 0 ? last[next] : 0,
      target = gain + GAMMA * q;
    const surprise = Math.max(-1, Math.min(1, target - a.lq));
    // Personal habit follows surprise: "this works better for me than local culture says".
    // A full list of numbers: one with holes is several times slower to read.
    while (a.hab.length < OUT) a.hab.push(0);
    a.hab[k] = r2(Math.max(-9, Math.min(9, (a.hab[k] ?? 0) * 0.985 + surprise * 0.9)));
    if (w.rng.chance(BRAIN.share)) learn(c.brain, a.lf, k, target);
  }
  // The memory of a citizen is written over, not replaced: thousands of short-lived lists less per day.
  if (a.lf) for (let i = 0; i < IN; i++) a.lf[i] = f[i];
  else a.lf = [...f];
  a.lw = r2(now);
  a.lr = 0;
  a.lq = next >= 0 ? Math.round(last[next] * 1e4) / 1e4 : 0;
}

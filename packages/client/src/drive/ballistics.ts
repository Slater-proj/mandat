/**
 * The flight of a bullet and what it meets: air that slows it down, gravity, then earth, wood, brick or steel, which stop
 * it, let it through or send it somewhere else. Pure calculation. Places in cells, speeds in metres per second, energies
 * in joules, thicknesses in metres.
 */
/** Cells in a metre, at the height of a man. */
export const M = 1 / 14;
export const G = 9.81;
/** Speed of sound, m/s. */
export const SOUND = 340;
export type V3 = [number, number, number];
export type Matter =
  | 'earth'
  | 'sand'
  | 'grass'
  | 'tarmac'
  | 'wood'
  | 'straw'
  | 'stone'
  | 'brick'
  | 'concrete'
  | 'steel'
  | 'water'
  | 'flesh';
export interface Stuff {
  /** Pressure a bullet has to beat to go on, in pascals: energy lost = pressure x section x length of the hole. */
  hard: number;
  /** Angle with the surface under which a bullet bounces, in radians, and the share of its speed it keeps then. */
  graze: number;
  keep: number;
  /** Colour and amount of what flies off, sparks or not. */
  dust: V3;
  puff: number;
  spark: boolean;
}
export const MATTER: Record<Matter, Stuff> = {
  earth: { hard: 3e8, graze: 0.1, keep: 0.5, dust: [0.4, 0.31, 0.22], puff: 1, spark: false },
  sand: { hard: 4.4e8, graze: 0.05, keep: 0.35, dust: [0.66, 0.56, 0.4], puff: 1.2, spark: false },
  grass: { hard: 3e8, graze: 0.1, keep: 0.5, dust: [0.36, 0.32, 0.2], puff: 0.8, spark: false },
  tarmac: { hard: 9e8, graze: 0.28, keep: 0.65, dust: [0.45, 0.44, 0.42], puff: 0.6, spark: true },
  wood: { hard: 1.7e8, graze: 0.09, keep: 0.5, dust: [0.55, 0.42, 0.28], puff: 0.5, spark: false },
  straw: { hard: 3.4e7, graze: 0, keep: 0, dust: [0.76, 0.64, 0.36], puff: 0.7, spark: false },
  stone: { hard: 1.6e9, graze: 0.32, keep: 0.6, dust: [0.62, 0.6, 0.55], puff: 0.9, spark: true },
  brick: { hard: 1e9, graze: 0.24, keep: 0.5, dust: [0.6, 0.45, 0.36], puff: 1.1, spark: false },
  concrete: { hard: 1.8e9, graze: 0.32, keep: 0.62, dust: [0.7, 0.69, 0.66], puff: 1, spark: true },
  steel: { hard: 1.1e10, graze: 0.42, keep: 0.72, dust: [0.35, 0.34, 0.33], puff: 0.25, spark: true },
  water: { hard: 1.2e8, graze: 0.12, keep: 0.6, dust: [0.85, 0.88, 0.9], puff: 1.3, spark: false },
  flesh: { hard: 6e7, graze: 0, keep: 0, dust: [0.34, 0.1, 0.08], puff: 0.4, spark: false },
};
export interface Load {
  /** Kilograms, metres, metres per second at the muzzle. */
  mass: number;
  bore: number;
  speed: number;
  /** Share of its speed lost by metre of air. */
  drag: number;
}
export const LOADS = {
  /** 5.56, 7.62 and 9 mm: figures of ordinary service rounds. */
  light: { mass: 0.004, bore: 0.00556, speed: 880, drag: 0.00125 },
  full: { mass: 0.0095, bore: 0.00762, speed: 840, drag: 0.00082 },
  match: { mass: 0.0113, bore: 0.00762, speed: 795, drag: 0.00062 },
  short: { mass: 0.008, bore: 0.009, speed: 370, drag: 0.0012 },
  heavy: { mass: 0.043, bore: 0.0127, speed: 890, drag: 0.00045 },
} satisfies Record<string, Load>;
export interface Round {
  p: V3;
  v: V3;
  load: Load;
  /** Metres flown, bounces so far. */
  far: number;
  bounces: number;
  /** Seen in the air: one round in so many carries a tracer. */
  bright: boolean;
}
export const speedOf = (v: V3) => Math.hypot(v[0], v[1], v[2]);
export const energy = (l: Load, v: number) => 0.5 * l.mass * v * v;
export function launch(p: V3, d: V3, load: Load, bright = false): Round {
  return {
    p: [...p],
    v: [d[0] * load.speed, d[1] * load.speed, d[2] * load.speed],
    load,
    far: 0,
    bounces: 0,
    bright,
  };
}
/** What the round meets first on its way. */
export interface Meet {
  /** Distance, in cells. */
  t: number;
  matter: Matter;
  /** Out of the surface, of length 1. */
  n: V3;
  /** Metres of matter behind the surface, straight ahead of the round; Infinity: nothing goes through. */
  deep: number;
}
export type Fate = 'stop' | 'through' | 'bounce';
/** The round against a surface: its speed is changed on the spot. `rnd` gives numbers from 0 to 1. */
export function strike(r: Round, m: Meet, rnd: () => number): Fate {
  const s = MATTER[m.matter],
    v = speedOf(r.v),
    // How squarely it arrives: 1 straight on, 0 along the surface.
    dot = (r.v[0] * m.n[0] + r.v[1] * m.n[1] + r.v[2] * m.n[2]) / v,
    slant = Math.asin(Math.min(1, Math.abs(dot)));
  if (slant < s.graze * (0.75 + rnd() * 0.5) && r.bounces < 2) {
    // It leaves lower than it came, a little to the side, and tumbles.
    const out = slant * (0.35 + rnd() * 0.5),
      flat: V3 = [r.v[0] / v - m.n[0] * dot, r.v[1] / v - m.n[1] * dot, r.v[2] / v - m.n[2] * dot],
      l = speedOf(flat) || 1,
      side: V3 = [
        (flat[1] * m.n[2] - flat[2] * m.n[1]) / l,
        (flat[2] * m.n[0] - flat[0] * m.n[2]) / l,
        (flat[0] * m.n[1] - flat[1] * m.n[0]) / l,
      ],
      yaw = (rnd() - 0.5) * 0.25,
      w = v * s.keep * (0.85 + rnd() * 0.3);
    for (let k = 0; k < 3; k++)
      r.v[k] =
        w *
        ((flat[k] / l) * Math.cos(out) * Math.cos(yaw) +
          side[k] * Math.sin(yaw) * Math.cos(out) +
          m.n[k] * Math.sin(out));
    r.bounces++;
    return 'bounce';
  }
  const left = energy(r.load, v) - s.hard * Math.PI * (r.load.bore / 2) ** 2 * m.deep;
  // Under fifty joules, it only bruises.
  if (!(left > 50)) {
    r.v = [0, 0, 0];
    return 'stop';
  }
  const w = Math.sqrt((2 * left) / r.load.mass) / v,
    // Pushed off its line, all the more as it lost a lot.
    off = (1 - w) * 0.16;
  for (let k = 0; k < 3; k++) r.v[k] = r.v[k] * w + (rnd() - 0.5) * off * v * w;
  return 'through';
}
/** One step in the air. Returns the direction and the length, in cells, that the round would cover. */
export function glide(r: Round, dt: number): { d: V3; l: number } {
  const v = speedOf(r.v),
    // Exact for a drag that grows with the square of the speed, whatever the step.
    k = 1 / (1 + r.load.drag * v * dt);
  // Half of the fall before, half after: the same path at any number of steps per second.
  const drop = G * dt,
    a: V3 = [r.v[0], r.v[1] - drop / 2, r.v[2]];
  r.v = [r.v[0] * k, r.v[1] * k - drop, r.v[2] * k];
  const m: V3 = [((a[0] + r.v[0]) / 2) * dt, ((a[1] + r.v[1] + drop / 2) / 2) * dt, ((a[2] + r.v[2]) / 2) * dt],
    l = speedOf(m) || 1e-9;
  return { d: [m[0] / l, m[1] / l, m[2] / l], l: l * M };
}
/** Moves the round and settles everything it meets during `dt`. False once it is over. */
export function fly(
  r: Round,
  dt: number,
  trace: (o: V3, d: V3, far: number) => Meet | null,
  met: (m: Meet, at: V3, fate: Fate, hit: number) => void,
  rnd: () => number,
): boolean {
  let { d, l } = glide(r, dt);
  for (let k = 0; k < 6; k++) {
    const m = trace(r.p, d, l);
    if (!m) break;
    const at: V3 = [r.p[0] + d[0] * m.t, r.p[1] + d[1] * m.t, r.p[2] + d[2] * m.t],
      hit = energy(r.load, speedOf(r.v)),
      fate = strike(r, m, rnd);
    met(m, at, fate, hit);
    r.far += m.t / M;
    if (fate === 'stop') {
      r.p = at;
      return false;
    }
    const v = speedOf(r.v),
      on = fate === 'bounce' ? 0.002 : m.deep * M + 0.002;
    d = [r.v[0] / v, r.v[1] / v, r.v[2] / v];
    r.p = [
      at[0] + d[0] * on + (fate === 'bounce' ? m.n[0] * 0.002 : 0),
      at[1] + d[1] * on + (fate === 'bounce' ? m.n[1] * 0.002 : 0),
      at[2] + d[2] * on + (fate === 'bounce' ? m.n[2] * 0.002 : 0),
    ];
    // What is left of this step, at the new pace.
    l = Math.max(0, Math.min(l - m.t - on, v * dt * M));
    if (l <= 0) return true;
  }
  r.p = [r.p[0] + d[0] * l, r.p[1] + d[1] * l, r.p[2] + d[2] * l];
  r.far += l / M;
  return r.far < 900 && speedOf(r.v) > 40;
}
/** What a hit is worth to the server, in ordinary rifle hits: the zone counts more than the calibre. */
export type Zone = 'head' | 'chest' | 'limb';
export const worth = (z: Zone, joules: number) =>
  Math.max(1, Math.round({ head: 6, chest: 3, limb: 1.4 }[z] * Math.min(1.35, 0.35 + joules / 2200)));
/** Where on the body: `up` from the ground up, in shares of its height, `off` from its axis in shares of its width. */
export const zoneOf = (up: number, off: number, low: boolean): Zone =>
  low ? (off < 0.3 ? 'head' : 'chest') : up > 0.87 ? 'head' : up > 0.48 && off < 0.72 ? 'chest' : 'limb';
/** Reported speed of a passing bullet: supersonic ones crack, the others only hiss. */
export const cracks = (r: Round) => speedOf(r.v) > SOUND;

/** A thing thrown: it bounces, rolls and waits. */
export interface Thrown {
  p: V3;
  /** m/s. */
  v: V3;
  /** Seconds before it goes off. */
  fuse: number;
  kind: 'nade' | 'fog';
  spin: number;
  bounces: number;
}
/** One step of a grenade. `y`: height of what is under a point; `wall`: normal of what it runs into, or null. */
export function toss(
  g: Thrown,
  dt: number,
  y: (x: number, z: number) => number,
  wall: (a: V3, d: V3, l: number) => { t: number; n: V3 } | null,
): 'air' | 'knock' | 'rest' {
  g.fuse -= dt;
  const r = 0.0032,
    v = speedOf(g.v);
  if (v < 0.02 && g.p[1] <= y(g.p[0], g.p[2]) + r + 1e-4) return 'rest';
  const drop = G * dt;
  g.v[1] -= drop / 2;
  const d: V3 = [g.v[0] * dt * M, g.v[1] * dt * M, g.v[2] * dt * M],
    l = speedOf(d);
  let knock = false;
  if (l > 1e-7) {
    const u: V3 = [d[0] / l, d[1] / l, d[2] / l],
      w = wall(g.p, u, l + r);
    if (w) {
      const k = g.v[0] * w.n[0] + g.v[1] * w.n[1] + g.v[2] * w.n[2];
      if (k < 0) {
        // Steel on stone: a third of the speed comes back.
        for (let i = 0; i < 3; i++) g.v[i] = (g.v[i] - k * w.n[i]) * 0.72 - k * 0.34 * w.n[i];
        knock = k < -0.6;
        g.bounces++;
      }
      const s = Math.max(0, w.t - r);
      for (let i = 0; i < 3; i++) g.p[i] += u[i] * s;
    } else for (let i = 0; i < 3; i++) g.p[i] += d[i];
  }
  g.v[1] -= drop / 2;
  const f = y(g.p[0], g.p[2]) + r;
  if (g.p[1] < f) {
    g.p[1] = f;
    // Slope of the ground, felt over a hand's width.
    const e = 0.01,
      sx = (y(g.p[0] + e, g.p[2]) - y(g.p[0] - e, g.p[2])) / (2 * e),
      sz = (y(g.p[0], g.p[2] + e) - y(g.p[0], g.p[2] - e)) / (2 * e),
      q = Math.hypot(sx, 1, sz),
      n: V3 = [-sx / q, 1 / q, -sz / q],
      k = g.v[0] * n[0] + g.v[1] * n[1] + g.v[2] * n[2];
    if (k < 0) {
      const back = k < -0.9 ? 0.36 : 0,
        // It rolls: earth holds it back little by little.
        rub = back ? 0.68 : Math.exp(-dt * 2.6);
      knock = k < -0.9;
      if (knock) g.bounces++;
      for (let i = 0; i < 3; i++) g.v[i] = (g.v[i] - k * n[i]) * rub - k * back * n[i];
      if (!back && speedOf(g.v) < 0.28 && Math.hypot(sx, sz) < 0.35) g.v = [0, 0, 0];
    }
  }
  g.spin += speedOf(g.v) * dt * 3;
  return knock ? 'knock' : 'air';
}
/** Harm done by an explosion at a distance, in metres: 1 at the centre. Fragments go far, the blast does not. */
export const blastAt = (metres: number, lethal: number) =>
  Math.min(1, (lethal / Math.max(lethal * 0.6, metres)) ** 2 * 0.36);

/**
 * A guided missile: launched softly, it lights its motor, then turns towards the line of sight as fast as its fins allow.
 * Whoever lets the target slip out of the sight loses it.
 */
export interface Missile {
  p: V3;
  d: V3;
  /** m/s, seconds of flight, metres flown. */
  v: number;
  t: number;
  far: number;
}
export const MISSILE = { soft: 18, light: 0.22, push: 260, top: 235, turn: 1.1, burn: 1.4, arm: 12 };
export function steer(m: Missile, eye: V3, look: V3, dt: number) {
  m.t += dt;
  if (m.t > MISSILE.light) m.v = Math.min(MISSILE.top, m.v + MISSILE.push * dt * (m.t < MISSILE.burn ? 1 : 0));
  // The point of the line of sight a little ahead of the missile.
  const along = (m.p[0] - eye[0]) * look[0] + (m.p[1] - eye[1]) * look[1] + (m.p[2] - eye[2]) * look[2],
    ahead = Math.max(0.6, along + Math.max(0.35, m.v * M * 0.28)),
    w: V3 = [eye[0] + look[0] * ahead - m.p[0], eye[1] + look[1] * ahead - m.p[1], eye[2] + look[2] * ahead - m.p[2]],
    l = speedOf(w) || 1,
    dot = Math.max(-1, Math.min(1, (w[0] * m.d[0] + w[1] * m.d[1] + w[2] * m.d[2]) / l)),
    turn = Math.acos(dot),
    k = turn < 1e-5 ? 1 : Math.min(1, (MISSILE.turn * dt) / turn);
  if (m.t > MISSILE.light) {
    for (let i = 0; i < 3; i++) m.d[i] += (w[i] / l - m.d[i]) * k;
    const q = speedOf(m.d);
    for (let i = 0; i < 3; i++) m.d[i] /= q;
  } else m.p[1] -= 0.5 * G * dt * dt * M;
  m.far += m.v * dt;
}

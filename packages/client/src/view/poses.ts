/**
 * Attitudes of the human body, as a handful of angles: walking, kneeling, crawling, sitting, skipping. No drawing here.
 * Angles in radians. For limbs, positive is forward; for the back, positive leans forward.
 */
export interface Pose {
  /** Left and right: hip, then knee (negative folds the shin back). */
  legs: [number, number, number, number];
  /** Left and right: shoulder, then elbow (positive brings the hand up). */
  arms: [number, number, number, number];
  lean: number;
  /** Whole body tipped over: 1.57 face down, -1.57 on the back. */
  lay: number;
  roll: number;
  /** Height of the body above its usual place, in the units of the model. */
  up: number;
}
/** Lengths of the model, shared with the shader. */
export const BODY = { hip: 0.084, knee: 0.044, shoulder: 0.137, elbow: 0.105 };
const thigh = BODY.hip - BODY.knee;
export const pose = (p: Partial<Pose> = {}): Pose => ({
  legs: [0, 0, 0, 0],
  arms: [0.05, 0.12, 0.05, 0.12],
  lean: 0,
  lay: 0,
  roll: 0,
  up: 0,
  ...p,
});
/** `t`: phase of the stride. `k`: 0 idle, 1 walking, 2 running. `limp`: 0 to 1. */
export function gait(t: number, k: number, limp = 0): Pose {
  const s = Math.sin(t),
    c = Math.cos(t),
    A = Math.min(1, k) * 0.5 + Math.max(0, k - 1) * 0.42,
    knee = (v: number) => -Math.max(0, v) * (0.5 * Math.min(1, k) + 0.9 * Math.max(0, k - 1)),
    bad = 1 - limp * 0.7;
  return pose({
    legs: [s * A, knee(c), -s * A * bad, knee(-c) * bad],
    arms: [-s * A * 0.9, 0.15 + Math.max(0, k - 1) * 1.1, s * A * 0.9, 0.15 + Math.max(0, k - 1) * 1.1],
    lean: 0.03 * k + Math.max(0, k - 1) * 0.16 + limp * 0.18,
    roll: limp * 0.12 * (1 + s),
    up: Math.abs(c) * 0.004 * k - limp * 0.003,
  });
}
/** Rifle in both hands: pressed against the chest on the move, at the shoulder to fire. */
const rifle = (p: Pose, aim: number): Pose => ({
  ...p,
  arms: [0.35 + aim * 1.0, 1.0 - aim * 0.45, 0.1 + aim * 0.75, 1.15 - aim * 0.35],
});
export const march = (t: number, k: number, aim: number, limp = 0) => rifle(gait(t, k, limp), aim);
export const kneel = (aim: number, kick = 0) =>
  rifle(pose({ legs: [1.5, -1.5, 0.05, -1.55], up: -thigh, lean: 0.12 - kick * 0.1 }), aim);
/** Flat on the ground. `crawl`: phase, 0 when still. */
export const prone = (crawl = 0): Pose => {
  const s = Math.sin(crawl) * (crawl ? 1 : 0);
  return pose({
    legs: [0.1 + s * 0.35, -0.15 - Math.max(0, s) * 0.7, 0.1 - s * 0.35, -0.15 - Math.max(0, -s) * 0.7],
    arms: [2.35 + s * 0.4, 0.55, 2.35 - s * 0.4, 0.55],
    lean: -0.22,
    lay: 1.5,
    up: 0.018,
  });
};
/** Lying hurt on the back, one hand on the wound. */
export const hurt = (t: number): Pose =>
  pose({
    legs: [0.5 + Math.sin(t * 1.3) * 0.12, -0.9, 0.06, -0.05],
    arms: [0.5, 1.7, -0.25 + Math.sin(t) * 0.1, 0.3],
    lay: -1.5,
    up: 0.02,
  });
/** Pulls somebody by the shoulders, walking backwards. */
export const haul = (t: number): Pose => ({ ...gait(-t, 0.8), lean: 0.62, arms: [0.95, 0.15, 0.95, 0.15] });
/** Falls: from standing to the ground in about half a second. `back`: thrown backwards. */
export function fall(t: number, back: boolean): Pose {
  const f = Math.min(1, t / 0.55),
    e = f * f * (3 - 2 * f);
  return pose({
    legs: [0.7 * Math.sin(f * 3.14) + 0.1, -0.9 * Math.sin(f * 3.14) - 0.08, 0.2, -0.3 * e],
    arms: [1.6 * e, 0.4, 0.9 * e - 0.4, 0.7],
    lay: (back ? -1.5 : 1.5) * e,
    roll: 0.25 * e,
    up: 0.018 * e,
  });
}
// --- Civilians ---
export const sit = (t: number): Pose =>
  pose({
    legs: [1.5, -1.45, 1.42, -1.5],
    arms: [0.55, 0.9 + Math.sin(t) * 0.12, 0.5, 0.9],
    up: -thigh + 0.004,
    lean: -0.06,
  });
/** On a blanket, legs out. */
export const lounge = (t: number): Pose =>
  pose({
    legs: [1.45, -0.1, 1.5, -0.75],
    arms: [-0.55, 0, 0.8 + Math.max(0, Math.sin(t * 0.7)) * 0.7, 1.2],
    up: -BODY.hip + 0.014,
    lean: -0.3,
  });
export const skip = (t: number): Pose => {
  const j = Math.max(0, Math.sin(t));
  return pose({ legs: [0.25 * j, -0.6 * j, 0.25 * j, -0.6 * j], arms: [0.35, 0.85, 0.35, 0.85], up: j * 0.03 });
};
/** Both arms thrown forward around `t` = 0, then back down. */
export const toss = (t: number): Pose => {
  const k = Math.max(0, 1 - Math.abs(t) * 3.2);
  return pose({
    arms: [0.5 + k * 1.7, 0.7 - k * 0.5, 0.5 + k * 1.7, 0.7 - k * 0.5],
    legs: [0.15, -0.1, -0.12, -0.1],
    lean: k * 0.12,
  });
};
export const hammer = (t: number): Pose => {
  const k = 0.5 + 0.5 * Math.sin(t);
  return pose({
    arms: [0.6, 0.8, 0.8 + k * 1.5, 0.6],
    lean: 0.34 - k * 0.2,
    legs: [0.25, -0.3, -0.15, -0.1],
    up: -0.003,
  });
};
export const carry = (t: number): Pose => ({ ...gait(t, 0.85), arms: [0.75, 0.85, 0.75, 0.85], lean: -0.05 });
export const phone = (t: number): Pose =>
  pose({ arms: [0.08, 0.1, 0.5, 2.1], lean: 0.02 + Math.sin(t * 0.5) * 0.02, legs: [0.04, 0, -0.06, -0.05] });
export const chat = (t: number): Pose =>
  pose({
    arms: [0.2, 0.4 + Math.max(0, Math.sin(t)) * 0.9, 0.15, 0.4 + Math.max(0, Math.sin(t * 0.7 + 2)) * 1.1],
    legs: [0.05, 0, -0.05, 0],
  });
/** Behind a steering wheel. */
/** On a saddle, leaning towards the handlebar. */
export const ASTRIDE = pose({ legs: [1.3, -1.2, 1.3, -1.2], lean: 0.5 });
export const SEATED = pose({ legs: [1.42, -0.95, 1.5, -0.85], lean: -0.16 });

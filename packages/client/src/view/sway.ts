/** How a vehicle brakes, picks up speed and leans on its springs: plain numbers, no drawing. Lengths in cells. */

/** Body of a vehicle on its suspension: nose down above zero, and rolled to the outside of a bend. */
export interface Sway {
  pitch: number;
  roll: number;
  /** How fast both change, in radians a second. */
  dp: number;
  dr: number;
  /** Speed and heading on the last picture. */
  v: number;
  a: number;
}
/** Stiffness and damping of the springs: a body swings a little more than once a second and settles in one swing. */
const SPRING = 80,
  DAMP = 7.5,
  /** Longest step the springs are worked out in, in seconds. */
  STEP = 1 / 50;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * Speed not to exceed so as to stop within `d`, for somebody who drives at `pace`: the brakes are applied early and evenly,
 * as anybody does who sees a red light, instead of at the last moment.
 */
export function slowing(d: number, pace: number): number {
  if (d <= 0) return 0;
  return Math.min(4 * d, Math.sqrt(2 * Math.max(0.7, 0.62 * pace * pace) * d));
}
/** Share of the full acceleration left at this speed: an engine pulls hard from a standstill and less and less after. */
export const verve = (v: number, pace: number) => 1.25 - 0.6 * clamp(v / Math.max(0.01, pace), 0, 1);

/** Moves the body on its springs. `beat`: pace of the town; when it is fast forwarded the forces are not. */
export function sway(s: Sway | undefined, v: number, a: number, dt: number, beat = 1): Sway {
  if (!s || dt <= 0) return s ?? { pitch: 0, roll: 0, dp: 0, dr: 0, v, a };
  const k = Math.max(1, beat),
    gain = (v - s.v) / dt / (k * k),
    spin = Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a)) / dt,
    pitch = clamp(-gain * 0.014, -0.022, 0.036),
    roll = clamp((v * spin * 0.03) / (k * k), -0.045, 0.045);
  s.v = v;
  s.a = a;
  // After a long absence from the picture there is nothing left to swing.
  for (let left = Math.min(dt, 0.5); left > 1e-6; left -= STEP) {
    const h = Math.min(STEP, left);
    s.dp += (SPRING * (pitch - s.pitch) - DAMP * s.dp) * h;
    s.dr += (SPRING * (roll - s.roll) - DAMP * s.dr) * h;
    s.pitch += s.dp * h;
    s.roll += s.dr * h;
  }
  return s;
}

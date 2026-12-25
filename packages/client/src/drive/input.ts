/**
 * Hands of the player, whatever they hold: keyboard, gamepad (standard mapping) or sticks drawn on a phone. Pure: the
 * browser is only read in `Hands.poll`, so that tests can press the buttons.
 */
import { clamp } from './scale.ts';

/** Axes and buttons of a standard gamepad. Triggers are read as numbers from 0 to 1. */
export interface PadState {
  /** Left stick, right stick: to the right and downwards, from -1 to 1. */
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  L3: 10,
  R3: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;
export type PadButton = keyof typeof PAD;
export type PadAxis = 'lx' | 'ly' | 'rx' | 'ry' | 'lt' | 'rt';
/** No stick rests exactly at zero, and small movements deserve finer steps than large ones. */
export const curve = (v: number, dead = 0.14) => {
  const a = Math.abs(v);
  if (a <= dead) return 0;
  const k = Math.min(1, (a - dead) / (1 - dead));
  return Math.sign(v) * (k * 0.45 + k * k * 0.55);
};
/** Up and forward are positive for us: vertical sticks are turned over. */
export function padAxis(p: PadState, k: PadAxis): number {
  if (k === 'lt' || k === 'rt') return clamp(p.buttons[PAD[k === 'lt' ? 'LT' : 'RT']]?.value ?? 0, 0, 1);
  const v = curve(p.axes[{ lx: 0, ly: 1, rx: 2, ry: 3 }[k]] ?? 0);
  return k === 'ly' || k === 'ry' ? 0 - v : v;
}
/** A lever moved by a key: a tap nudges it, holding the key pushes it to the end. `fine`: small movements only. */
export function lever(now: number, want: number, dt: number, fine = false) {
  const to = want * (fine ? 0.35 : 1),
    k = want === 0 ? 14 : 5.5;
  return now + clamp(to - now, -dt * k, dt * k);
}
export class Pads {
  state: PadState | null = null;
  private was: boolean[] = [];
  /** Buttons pressed since the last call. */
  private fresh = new Set<PadButton>();
  /** Reads the first gamepad plugged in. */
  poll(list?: readonly (PadState | null)[]) {
    const l = list ?? (typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []);
    this.state = [...l].find((p) => p && p.buttons.length >= 12) ?? null;
    this.fresh.clear();
    for (const [k, i] of Object.entries(PAD) as [PadButton, number][]) {
      const on = !!this.state?.buttons[i]?.pressed;
      if (on && !this.was[i]) this.fresh.add(k);
      this.was[i] = on;
    }
  }
  axis(k: PadAxis) {
    return this.state ? padAxis(this.state, k) : 0;
  }
  held(k: PadButton) {
    return !!this.state?.buttons[PAD[k]]?.pressed;
  }
  hit(k: PadButton) {
    return this.fresh.has(k);
  }
}

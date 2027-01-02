/**
 * How rockets fly: poses as a function of time alone, without a single triangle. A slow computer sees fewer images of
 * the same flight, never another flight. Everything is at the scale of the town: a cell is 14 metres, the giant stands
 * 121 metres tall and somebody at its foot comes up to its ankles.
 */
import type { RocketId } from '@mandat/shared';

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (v: number) => {
  const u = clamp(v);
  return u * u * (3 - 2 * u);
};
type At = readonly [x: number, z: number];
/** Places on the plot, the street towards +z. */
export interface Layout {
  /** Side of the plot these places are given for. */
  span: number;
  /** Pads of the giant and of the others, landing, test stand. */
  giant: At;
  light: At;
  landing: At;
  bench: At;
  /** Hall where rockets are stacked, cold tanks, water of the big pad, mission control, and the way in. */
  hall: At;
  farm: At;
  water: At;
  desk: At;
  gate: number;
}
/** Sites of before 1.9 are smaller still: the whole of theirs shrinks with them. */
const CLOSE: Layout = {
    span: 8,
    giant: [1.5, -1.5],
    light: [-1, 0.95],
    landing: [2.8, 1.5],
    bench: [-3.15, 0.55],
    hall: [-2.62, -2.72],
    farm: [3.3, -2.45],
    water: [-0.55, -3.42],
    desk: [-2.5, 2.2],
    gate: 0.4,
  },
  // From one pad to the other the same way as before: the first stage comes home along it.
  WIDE: Layout = {
    span: 12,
    giant: [2.75, -2.6],
    light: [-0.7, 1.3],
    landing: [3.1, 1.85],
    bench: [-4.9, 0.5],
    hall: [-4.45, -4.3],
    farm: [5.2, -2.7],
    water: [0.3, -5.2],
    desk: [-4.1, 3.6],
    gate: 0.85,
  };
export const layoutOf = (n: number) => (n >= WIDE.span ? WIDE : CLOSE);
export const { light: LIGHT, landing: LANDING } = CLOSE;
/** From the axis of the giant to the middle of its tower. */
export const TOWER = -1.3;
/** Top of the landing slab. */
export const SLAB = 0.1;

export interface Craft {
  /** Radius, height of the first stage, of all that stands on it, of the table under both. */
  r: number;
  first: number;
  second: number;
  table: number;
  /** Seconds the water runs before the engines light. */
  water: number;
  /** Seconds: hold down, separation, first stage home, end of the scene, and the instant a bad flight ends. */
  hold: number;
  sep: number;
  home: number;
  end: number;
  fail: number;
  /** How hard it pulls away, and how far it leans when the stages part. */
  push: number;
  lean: number;
  /** What becomes of the first stage: caught by its tower, down on its legs, or lost at sea. */
  way: 'catch' | 'legs' | 'lost';
}
export const CRAFTS: Record<Exclude<RocketId, 'stand'>, Craft> = {
  light: {
    r: 0.085,
    first: 1.45,
    second: 0.75,
    table: 0.16,
    water: 0,
    hold: 1.8,
    sep: 15,
    home: 27,
    end: 29,
    fail: 6,
    push: 2,
    lean: 0.6,
    way: 'lost',
  },
  medium: {
    r: 0.132,
    first: 3,
    second: 2,
    table: 0.18,
    water: 0.2,
    hold: 2.2,
    sep: 18,
    home: 43,
    end: 49,
    fail: 8,
    push: 1.5,
    lean: 0.5,
    way: 'legs',
  },
  giant: {
    r: 0.321,
    first: 5.07,
    second: 3.57,
    table: 1.35,
    water: 1,
    hold: 3,
    sep: 22,
    home: 50,
    end: 62,
    fail: 11,
    push: 1,
    lean: 0.4,
    way: 'catch',
  },
};
/** Middle of a stage, in cells from the foot of its own pad; `a`: turn, positive with its nose to the left. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  a: number;
  /** From 0 to 1. */
  thrust: number;
  /** 1 near, 0 out of sight. */
  near: number;
}
/** Height climbed `u` seconds after the clamps let go: slow at first, it weighs five thousand tonnes. */
const climb = (c: Craft, u: number) => (u <= 0 ? 0 : c.push * (0.06 * u * u + 0.0062 * u * u * u));
const speed = (c: Craft, u: number) => (u <= 0 ? 0 : c.push * (0.12 * u + 0.0186 * u * u));
/** Straight up past the tower, then over towards the sea. */
const tilt = (c: Craft, u: number) => c.lean * ease((u - 4) / (c.sep - c.hold + 2));
const GRAIN = 1 / 40,
  tables = new Map<Craft, number[]>();
/** How far it has gone down range: it flies where its nose points, so this adds up what `tilt` says. */
function drift(c: Craft, u: number) {
  let l = tables.get(c);
  if (!l) {
    l = [0];
    for (let i = 1; i < (c.sep + 16) / GRAIN; i++) {
      const v = (i - 0.5) * GRAIN;
      l.push(l[i - 1] + speed(c, v) * Math.tan(tilt(c, v)) * GRAIN);
    }
    tables.set(c, l);
  }
  const q = clamp(u / GRAIN, 0, l.length - 1.001),
    i = Math.floor(q);
  return l[i] + (l[i + 1] - l[i]) * (q - i);
}
/** Middle of a part whose heart is `up` cells above the engines, while the rocket is whole. */
function rise(c: Craft, t: number, up: number) {
  const u = t - c.hold,
    a = tilt(c, u);
  return { x: drift(c, u) + Math.sin(a) * up, y: c.table + climb(c, u) + Math.cos(a) * up, a: -a };
}
/** Seconds the first stage goes on climbing on its speed alone. */
const COAST = 5;
/** Where the first stage ends its flight, from its own pad: the middle of it. */
function rest(c: Craft): [number, number, number] {
  if (c.way === 'legs') return [LANDING[0] - LIGHT[0], SLAB + LEG + c.first / 2, LANDING[1] - LIGHT[1]];
  return [0, c.table + HOVER + c.first / 2, 0];
}
/** How far the legs lift the engines, and how high above its table the tower catches a booster. */
export const LEG = 0.13;
export const HOVER = 1.1;
/** The first stage, `t` seconds after ignition. */
export function booster(c: Craft, t: number): Pose {
  if (t <= c.sep) return { ...rise(c, t, c.first / 2), z: 0, thrust: clamp((t - c.water) * 1.2), near: 1 };
  const s = t - c.sep,
    from = rise(c, c.sep, c.first / 2),
    u = c.sep - c.hold,
    vy = speed(c, u),
    vx = vy * Math.tan(tilt(c, u));
  if (c.way === 'lost')
    // Nobody waits for this one: it tumbles on, down range, until the eye loses it.
    return {
      x: from.x + vx * s,
      y: from.y + vy * s - 0.8 * s * s,
      z: 0,
      a: from.a - 0.012 * s * s,
      thrust: 0,
      near: 1 - ease((s - 6) / 5),
    };
  const long = c.home - c.sep,
    [X, Y, Z] = rest(c);
  if (s >= long) {
    // Caught: the arms bring it down on its table. On its legs: it is home.
    const down = c.way === 'catch' ? HOVER * ease((s - long - 1.5) / 8) : 0;
    return { x: X, y: Y - down, z: Z, a: 0, thrust: 0, near: 1 };
  }
  const top = from.y + (vy * COAST) / 2,
    q = clamp((s - COAST) / (long - COAST)),
    y = s < COAST ? from.y + ((vy * COAST) / 2) * (1 - (1 - s / COAST) ** 2) : Y + (top - Y) * (1 - q * q) ** 2,
    p = s / long,
    // It leaves with the speed it had, and arrives without any.
    x = (2 * p ** 3 - 3 * p * p + 1) * from.x + (p ** 3 - 2 * p * p + p) * long * vx + (3 * p * p - 2 * p ** 3) * X,
    // It aims beside the tower until the engines answer: should they fail, only the ground is hit.
    beside = c.way === 'catch' ? 0.9 * ease((s - 6) / 8) * (1 - ease((s - long + 4.5) / 3.6)) : 0,
    over = 1.8 - from.a;
  return {
    x: x + beside,
    y,
    z: Z * ease(p),
    // Swings around to burn towards home, then falls engines first.
    a: from.a + over * ease(s / 3.6) - 1.8 * ease((s - 7.5) / 5),
    thrust: s > 3 && s < 7.4 ? 0.6 : s > long - 5 ? 0.45 + 0.35 * clamp((long - s) / 5) : 0,
    near: 1,
  };
}
/** What stands on the first stage, until it is out of sight. */
export function upper(c: Craft, t: number): Pose | null {
  const s = t - c.sep;
  if (s > 11) return null;
  const part = s > 0 ? 0.35 * s + 0.12 * s * s : 0,
    p = rise(c, t, c.first + c.second / 2 + part);
  // The giant lights the engines of its ship before letting go; the others wait to be clear.
  return { ...p, z: 0, thrust: s > (c.way === 'catch' ? -0.5 : 0.7) ? 1 : 0, near: 1 - ease((s - 6) / 5) };
}

/** Return of the ship, days later. Seconds: engines lit again, on the ground, end of the scene. */
export const RETURN = { flip: 15, land: 20.5, end: 27 };
const LOW = 9;
/** `y` is the middle of the ship above the slab, `x` counts from the landing pad. */
export function ship(t: number): Pose & { flap: number } {
  const half = CRAFTS.giant.second / 2;
  if (t < RETURN.flip) {
    // Flat on its belly: the air does the braking, the flaps do the steering.
    const p = t / RETURN.flip;
    return {
      x: 11 * (1 - p) ** 1.4 + 1.6,
      y: half + LOW + 78 * (1 - p),
      z: 0,
      a: 1.5708 + Math.sin(t * 1.3) * 0.045 * (1 - p),
      thrust: 0,
      near: ease(t / 3),
      flap: 0.5 + 0.3 * Math.sin(t * 2.3) * (1 - p),
    };
  }
  const p = clamp((t - RETURN.flip) / (RETURN.land - RETURN.flip)),
    up = clamp(p / 0.5);
  return {
    x: 1.6 * (1 - ease(p / 0.85)),
    y: half + LOW * (1 - p) ** 3,
    z: 0,
    // It overshoots the vertical a little, then settles.
    a: 1.5708 * (1 - ease(up)) - 0.14 * Math.sin(clamp((p - 0.35) / 0.5) * Math.PI),
    thrust: p > 0.03 && p < 1 ? 0.8 : 0,
    near: 1,
    flap: 0.5 + 0.5 * ease(p * 3) - ease(p),
  };
}
/** What the eye follows: the rocket, then whatever comes home. */
export function gaze(c: Craft, t: number): Pose {
  const b = booster(c, t);
  if (t <= c.sep) return b;
  if (c.way !== 'lost') return b;
  const u = upper(c, Math.min(t, c.sep + 9))!,
    k = 1 - ease((t - c.sep - 6) / 5);
  return { ...u, x: u.x * k, y: u.y * k };
}

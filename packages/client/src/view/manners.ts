/**
 * Good manners of the street, as plain arithmetic: who goes first, how one drives round a roundabout, when to signal,
 * how walkers make room for each other. No drawing here, so that every rule can be tested.
 *
 * Headings: `atan2(dx, dz)`, 0 towards +z. Seen from above with x to the right and z downwards, one's right hand is at
 * a smaller angle. Ways: 0 +x, 1 -x, 2 +z, 3 -z.
 */
const TAU = Math.PI * 2;
export const wrap = (a: number) => ((a % TAU) + TAU) % TAU;
export const turnOf = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Way of whoever arrives from the right of somebody heading each way. */
export const FROM_RIGHT = [3, 2, 0, 1];
export const heading = (way: number) => [Math.PI / 2, -Math.PI / 2, 0, Math.PI][way];

// --- Traffic lights ----------------------------------------------------------------------------------
export type Light = 'green' | 'amber' | 'red';
const PHASE = 12;
/** Colour shown to one axis (0 along x, 1 along z) of a junction. Both are red for a moment between two phases. */
export function light(i: number, axis: number, sec: number): Light {
  const p = sec / PHASE + (i % 7) * 0.4,
    f = p - Math.floor(p);
  if (Math.floor(p) % 2 !== axis) return 'red';
  return f < 0.78 ? 'green' : f < 0.9 ? 'amber' : 'red';
}
/** Red for less than a second: the moment when bad drivers still go through. */
export const justRed = (i: number, axis: number, sec: number) => light(i, axis, sec - 0.9) !== 'red';
/** Time left before the lights of that axis change, in seconds; 0 when they are not green. */
export function leftToWalk(i: number, axis: number, sec: number): number {
  const p = sec / PHASE + (i % 7) * 0.4;
  return light(i, axis, sec) === 'green' ? (0.78 - (p - Math.floor(p))) * PHASE : 0;
}

// --- Priority ------------------------------------------------------------------------------------------
export interface Comer {
  way: number;
  /** Distance to the junction. */
  left: number;
  wait: number;
}
/** Priority to the right. Somebody who has waited longer goes first: four cars never look at each other for ever. */
export const yields = (me: Comer, others: Comer[]) =>
  others.some((o) => o.way === FROM_RIGHT[me.way] && o.left < 0.45 && me.wait <= o.wait + 0.6);

// --- Roundabouts ---------------------------------------------------------------------------------------
/** Outer edge of the ring, its middle where one drives, and the island, in cells. */
export const RING = { out: 0.43, mid: 0.29, island: 0.155 };
/** How far one goes round between two arms, anticlockwise. Arms are given by their angle seen from the centre. */
export const around = (from: number, to: number) => wrap(to - from - 1e-6) + 1e-6;
/**
 * Place on a roundabout: `t` from 0, where one enters the cell, to 1, where one leaves it. `lane` is the distance to
 * the middle of the street outside. The path leaves the lane, goes round and joins the other lane without a jerk.
 */
export function ringAt(from: number, to: number, t: number, lane: number) {
  const d = Math.asin(Math.min(0.9, lane / 0.5)),
    a = from + d,
    sweep = around(from + 2 * d, to),
    u = Math.min(1, Math.max(0, t)),
    // Straight in, round at an even pace, straight out.
    s = u * u * (3 - 2 * u) * 0.45 + u * 0.55,
    e = Math.min(1, Math.min(u, 1 - u) / 0.3),
    r = 0.5 + (RING.mid - 0.5) * e * e * (3 - 2 * e),
    f = a + sweep * s;
  return { x: Math.sin(f) * r, z: Math.cos(f) * r, at: wrap(f) };
}
/** Whoever is on the ring goes first: nobody enters just before them. `ring`: angles of those driving round. */
export const ringBusy = (from: number, ring: number[]) =>
  ring.some((f) => {
    const gap = wrap(from - f);
    return gap > 0.05 && gap < 1.35;
  });

// --- Signals -------------------------------------------------------------------------------------------
/** -1: turning left, 1: turning right, 0: straight on. `now` and `then` are headings before and after the bend. */
export function signal(now: number, then: number): -1 | 0 | 1 {
  const d = turnOf(then - now);
  return Math.abs(d) < 0.6 || Math.abs(d) > 2.8 ? 0 : d < 0 ? 1 : -1;
}

// --- On foot --------------------------------------------------------------------------------------------
export interface Walker {
  id: number;
  x: number;
  z: number;
  /** Heading. */
  a: number;
  /** Sidestep to the right, in cells, kept from one picture to the next. */
  side: number;
}
/** Room one leaves around oneself. */
const ELBOW = 0.115;
/** Walkers who come too close step aside, then drift back to their own line. `dt` in seconds. */
export function jostle(l: Walker[], dt: number) {
  const grid = new Map<number, Walker[]>(),
    key = (x: number, z: number) => Math.floor(z / ELBOW) * 100003 + Math.floor(x / ELBOW);
  for (const w of l) {
    const k = key(w.x, w.z),
      g = grid.get(k);
    if (g) g.push(w);
    else grid.set(k, [w]);
  }
  for (const w of l) {
    let push = 0;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++)
        for (const o of grid.get(key(w.x + a * ELBOW, w.z + b * ELBOW)) ?? []) {
          if (o === w) continue;
          const dx = o.x - w.x,
            dz = o.z - w.z,
            d = Math.hypot(dx, dz);
          if (d >= ELBOW) continue;
          // How far to my right the other is; two people on the same spot part by their numbers.
          const across = -Math.cos(w.a) * dx + Math.sin(w.a) * dz,
            way = Math.abs(across) > 0.004 ? -Math.sign(across) : w.id < o.id ? 1 : -1;
          push += way * (1 - d / ELBOW);
        }
    w.side += (push * 0.35 - w.side * 0.9) * dt;
    w.side = Math.max(-0.06, Math.min(0.055, w.side));
  }
}
/**
 * Place `n` of a queue in front of a building `k` cells wide: in single file along the window, then back again one
 * step further out.
 * `a`: where they look, seen from the building.
 */
export function inLine(n: number, k: number) {
  const step = 0.095,
    row = Math.floor((k - 0.16) / step),
    r = Math.floor(n / row),
    i = n % row,
    back = r % 2;
  return {
    x: 0.08 - k / 2 + (back ? row - 1 - i : i) * step,
    z: k / 2 + 0.05 + r * step,
    a: back ? Math.PI / 2 : -Math.PI / 2,
  };
}
/** Rows on the square of a town hall. */
const ROWS = 7;
/** A place on the square in front of a town hall, from the middle outwards, or null once it is full. */
export function square(n: number, k: number): { x: number; z: number } | null {
  const step = 0.082,
    cols = Math.floor((k * 0.86) / step),
    row = Math.floor(n / cols),
    c = n % cols,
    z = k / 2 - 0.06 - ((row * 3) % ROWS) * step;
  if (row >= ROWS) return null;
  return { x: (c % 2 ? 1 : -1) * Math.ceil(c / 2) * step + (row % 2 ? step / 2 : 0), z };
}
/**
 * Places of a gathering in front of a building `k` cells wide: rows facing it, shoulder to shoulder, no deeper than the
 * street. A large one spreads along the street instead of piling up.
 */
export function rank(n: number, all: number, k: number) {
  const step = 0.105,
    deep = 8,
    cols = Math.max(Math.round((k * 0.9) / step), Math.ceil(all / deep)),
    row = Math.floor(n / cols),
    inRow = Math.min(cols, all - row * cols);
  return { x: ((n % cols) - (inRow - 1) / 2) * step + (row % 2) * step * 0.4, z: k / 2 + 0.07 + row * step };
}

// --- Closed lanes -----------------------------------------------------------------------------------
/** A vehicle on the centre line of its street. `over`: 1 on the other side of it. `wait`: seconds spent stopped. */
export interface Rolling {
  x: number;
  z: number;
  dx: number;
  dz: number;
  len: number;
  over: number;
  wait: number;
}
/** Room left before a narrow passage, for those who come out of it to get back in their lane. */
const GIVE = 0.62;
/**
 * Something closes the lane ahead: round it if nobody comes, behind it otherwise. `against`: those who drive the other
 * way in this street. Returns the speed allowed, and where to steer: 0 in one's lane, 1 on the other side.
 */
export function dodge(
  v: Rolling & { slim: boolean },
  blocks: { x: number; z: number; half: number }[],
  against: Rolling[],
): { go: number; to: number } {
  let go = 9,
    to = 0;
  for (const o of blocks) {
    const f = (o.x - v.x) * v.dx + (o.z - v.z) * v.dz,
      right = (o.z - v.z) * v.dx - (o.x - v.x) * v.dz,
      near = o.half + v.len / 2;
    if (Math.abs(right) > 0.4 || f > near + 1.1 || f < -near - 0.02) continue;
    if (right > 0) {
      // Our own lane. Two wheels squeeze past along the centre line.
      if (v.slim) {
        to = Math.max(to, 0.55);
        continue;
      }
      // Anybody between the far end of the obstacle and our own tail.
      const met = against.some((u) => {
        const g = (u.x - o.x) * v.dx + (u.z - o.z) * v.dz;
        return g > -Math.max(near, f) - (v.len + u.len) / 2 && g < near + 1.1 && !(v.wait > 5 && g > near + GIVE - 0.1);
      });
      if (met && v.over < 0.35 && f > near - 0.1) go = Math.min(go, Math.max(0, f - near - 0.16) * 3);
      else {
        to = 1;
        go = Math.min(go, 0.75);
      }
    } else if (f > near + GIVE - 0.12) {
      // Theirs: whoever is already round it, or has waited long enough, comes first.
      const taken = against.some((u) => {
        const g = (u.x - o.x) * v.dx + (u.z - o.z) * v.dz;
        return g > -near - 0.9 && g < near + GIVE && (u.over > 0.3 || u.wait > 5);
      });
      if (taken) go = Math.min(go, Math.max(0, f - near - GIVE) * 3);
    }
  }
  return { go, to };
}

/** A stretch of street with room for one car abreast, and somebody who lets one side through after the other. */
export interface Narrow {
  x: number;
  z: number;
  half: number;
  /** Side let through: 0 towards the south or the east, 1 the other way, -1 nobody while it empties. */
  side: 0 | 1 | -1;
}
export const headed = (v: { dx: number; dz: number }): 0 | 1 => (v.dx + v.dz > 0 ? 0 : 1);
/** Where a vehicle is seen from such a stretch: still before it, in it, or neither. `f`: distance to its middle. */
export function abreast(v: Rolling, o: Narrow): { f: number; at: 'before' | 'in' | '' } {
  const f = (o.x - v.x) * v.dx + (o.z - v.z) * v.dz,
    aside = Math.abs((o.z - v.z) * v.dx - (o.x - v.x) * v.dz);
  if (aside > 0.45 || f < -o.half - v.len / 2 || f > o.half + 2.6) return { f, at: '' };
  return { f, at: f > o.half + v.len / 2 + 0.05 ? 'before' : 'in' };
}
/** Speed allowed in front of it: those who are not called wait where the others have room to come out. */
export function told(v: Rolling, o: Narrow): number {
  const { f, at } = abreast(v, o);
  if (at !== 'before' || o.side === headed(v)) return 9;
  return Math.max(0, f - o.half - v.len / 2 - GIVE) * 3;
}

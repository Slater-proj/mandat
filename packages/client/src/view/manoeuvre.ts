/**
 * In and out of a parking place, the way it is really done: one backs into a gap along the kerb, backs out of a drive and
 * swings the tail round, turns across the street when the bonnet points the wrong way. A manoeuvre is drawn once, from the
 * place to the lane, and followed at the speed of the wheels: nothing slides sideways and nothing turns on the spot.
 */

export type P2 = [number, number];
export interface Pose {
  x: number;
  z: number;
  a: number;
}
/** One stretch driven without changing gear: points every `STEP`, distance done at each of them. */
interface Leg {
  p: P2[];
  back: boolean;
  /** Where the bonnet points at both ends, when that is known: a change of gear does not turn the car. */
  nose: [number | null, number | null];
  from: number;
  long: number;
}
export interface Manoeuvre {
  legs: Leg[];
  /** Whole length driven, and the length of street it stands for. */
  long: number;
  reach: number;
  /** The last pose asked for, and where: a parked car asks for the same one at every picture. */
  last?: { d: number; pose: Pose };
}
const STEP = 0.02,
  /** Room kept behind a car that stands along the kerb, and length over which it leaves the lane. */
  SLACK = 0.09,
  SLANT = 0.36,
  /** How far the tail goes past the corner when one backs out. */
  SWING = 0.26,
  /** And what is left of it at the end of a dead end: less would not turn the car. */
  TIGHT = 0.1,
  /** With less than that one backs straight over to the far side of the street, and turns on the way forwards. */
  OVER = 0.16,
  /** From the lane on that far side already, there is only the gutter left. */
  GUTTER = 0.09,
  /** Forward reach and width of the tightest turn a car can make. */
  BULGE = 0.27,
  WIDE = 0.4;
export const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const far = (p: P2, q: P2) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const long = (l: P2[]) => l.reduce((s, p, i) => s + (i ? far(p, l[i - 1]) : 0), 0);
const go = (p: P2, a: number, d: number): P2 => [p[0] + Math.sin(a) * d, p[1] + Math.cos(a) * d];
const way = (p: P2, q: P2) => Math.atan2(q[0] - p[0], q[1] - p[1]);

/** The same way with its corners rounded over `round` on both sides, as evenly spaced points. */
function rounded(l: P2[], round: number): P2[] {
  const L = long(l),
    n = Math.max(2, Math.ceil(L / STEP)),
    out: P2[] = [],
    at = (d: number): P2 => {
      let k = Math.max(0, Math.min(L, d));
      for (let i = 1; i < l.length; i++) {
        const m = far(l[i], l[i - 1]);
        if (k <= m && m > 0) {
          const f = k / m;
          return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * f, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f];
        }
        k -= m;
      }
      return l[l.length - 1];
    };
  for (let i = 0; i <= n; i++) {
    const d = (i / n) * L,
      // Both ends stay exactly where they are.
      r = Math.min(round, d, L - d);
    let [x, z] = [0, 0];
    for (let k = -4; k <= 4; k++) {
      const q = at(d + (k / 4) * r);
      x += q[0] / 9;
      z += q[1] / 9;
    }
    out.push([x, z]);
  }
  return out;
}
function drawn(l: { p: P2[]; back: boolean; round?: number; nose?: Leg['nose'] }[], reach: number): Manoeuvre {
  const legs: Leg[] = [];
  let from = 0;
  for (const q of l) {
    if (long(q.p) < 0.01) continue;
    const p = rounded(q.p, q.round ?? 0.05),
      n = long(p);
    legs.push({ p, back: q.back, nose: q.nose ?? [null, null], from, long: n });
    from += n;
  }
  return { legs, long: from, reach };
}
/** Between a place along the kerb and its lane, forwards from the place: slack first, then a slant into the lane. */
function slant(spot: P2, a: number, across: P2): P2[] {
  const at = go(spot, a, -SLACK),
    l: P2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14,
      k = t * t * (3 - 2 * t),
      q = go(at, a, SLANT * t);
    l.push([q[0] + across[0] * k, q[1] + across[1] * k]);
  }
  return l;
}
/** How far point `p` is ahead of `o` when one looks towards `a`, and what is left sideways. */
const split = (o: P2, a: number, p: P2): [number, P2] => {
  const d = (p[0] - o[0]) * Math.sin(a) + (p[1] - o[1]) * Math.cos(a);
  return [d, [p[0] - o[0] - Math.sin(a) * d, p[1] - o[1] - Math.cos(a) * d]];
};
/** Points of the lane from `after` on, up to the end of the reach. The way must arrive exactly there. */
function onwards(after: P2, a: number, lane: (d: number) => Pose, reach: number): P2[] {
  const l: P2[] = [];
  for (let d = 0.05; d < reach + 0.001; d += 0.05) {
    const q = lane(Math.min(d, reach));
    if (split(after, a, [q.x, q.z])[0] > 0.06 || Math.cos(q.a - a) < 0.6) l.push([q.x, q.z]);
  }
  const end = lane(reach);
  if (!l.length || far(l[l.length - 1], [end.x, end.z]) > 0.001) l.push([end.x, end.z]);
  return l;
}
/** Way out through the gate `via`, from the bay outwards, and the corner where it meets the lane. */
function gateway(spot: P2, via: P2[], lane: Pose): P2[] {
  const l = [spot];
  for (const p of [...via].reverse()) if (far(p, l[l.length - 1]) > 0.02) l.push(p);
  const [d] = split([lane.x, lane.z], lane.a, l[l.length - 1]);
  l.push(go([lane.x, lane.z], lane.a, d));
  return l;
}
export interface Spot extends Pose {
  via?: P2[];
  /** How far the tail may swing past the corner of the drive, when something stands there. */
  tail?: number;
}
/**
 * Out of a place, into the lane. `lane(d)`: pose of the lane `d` cells after the start. `two`: on two wheels, one always
 * rides forwards. `room`: how far behind the start of the lane the middle of the car may go, at the bottom of a dead end.
 * Followed from 0 to `long`.
 */
export function out(s: Spot, lane: (d: number) => Pose, reach: number, two = false, room = 9): Manoeuvre {
  const spot: P2 = [s.x, s.z],
    o = lane(0);
  if (s.via?.length) {
    const l = gateway(spot, s.via, o),
      corner = l[l.length - 1],
      nose = Math.cos(way(l[0], l[1]) - s.a) > 0,
      rest = onwards(corner, o.a, lane, reach);
    if (two) return drawn([{ p: [...l, ...rest], back: false, round: 0.08 }], reach);
    if (nose) return drawn([{ p: [...l, ...rest], back: false, round: 0.13, nose: [s.a, null] }], reach);
    // Backwards as far as the first real corner; the tail swings the other way.
    let k = 1,
      a = o.a;
    for (; k < l.length; k++) {
      a = k + 1 < l.length ? way(l[k], l[k + 1]) : o.a;
      if (Math.cos(a - way(l[k - 1], l[k])) < 0.7) break;
    }
    k = Math.min(k, l.length - 1);
    // Along the street only: a corner before it is one of the drive, and has nothing to do with the end of the street.
    const behind = k === l.length - 1 ? -split([o.x, o.z], o.a, l[k])[0] : -9;
    if (room - behind < TIGHT) {
      const straight = way(l[k - 1], l[k]),
        home = straight + Math.PI,
        // One drives on the right: the lane is across the street when the way out comes from its left.
        over = Math.sin(o.a - straight) > 0 ? GUTTER : OVER,
        end = go(l[k], straight, over),
        arc = Array.from({ length: 13 }, (_, i): P2 => {
          const t = (i / 24) * Math.PI;
          return go(go(end, home, OVER * Math.sin(t)), o.a, OVER * (1 - Math.cos(t)));
        }),
        // A turn that ends short of the lane, over the middle of an empty street end, slants into it.
        slide = onwards(arc[12], o.a, lane, reach).map((p) => {
          const f = Math.min(1, Math.max(0, split(arc[12], o.a, p)[0] / SLANT));
          return go(p, home, (OVER - over) * (1 - f * f * (3 - 2 * f)));
        });
      return drawn(
        [
          { p: [...l, end], back: true, round: 0.13, nose: [s.a, home] },
          { p: [...arc, ...slide], back: false, nose: [home, null] },
        ],
        reach,
      );
    }
    const tail = go(l[k], a, -Math.max(TIGHT, Math.min(SWING, room - behind, s.tail ?? SWING)));
    return drawn(
      [
        { p: [...l.slice(0, k + 1), tail], back: true, round: 0.13, nose: [s.a, a] },
        { p: [tail, ...l.slice(k + 1), ...rest], back: false, round: 0.13, nose: [a, null] },
      ],
      reach,
    );
  }
  const [, across] = split(spot, s.a, [o.x, o.z]);
  if (Math.cos(s.a - o.a) >= 0) {
    const l = slant(spot, s.a, across);
    return drawn(
      [
        { p: [spot, l[0]], back: true, nose: [s.a, s.a] },
        { p: [...l, ...onwards(l[l.length - 1], o.a, lane, reach)], back: false, nose: [s.a, null] },
      ],
      reach,
    );
  }
  // The bonnet points the other way. Across the street in one go when the lane is far enough...
  const broad = Math.hypot(...across) || 0.001,
    at = (on: number, k: number): P2 => {
      const p = go(spot, s.a, on);
      return [p[0] + (across[0] / broad) * k, p[1] + (across[1] / broad) * k];
    },
    quarter = (f: (sin: number, rest: number) => P2) =>
      Array.from({ length: 13 }, (_, i) => f(Math.sin((i / 24) * Math.PI), 1 - Math.cos((i / 24) * Math.PI)));
  if (broad > WIDE * 0.75) {
    const arc = [
      ...quarter((k, r) => at(BULGE * k, (broad / 2) * r)),
      ...quarter((k, r) => at(BULGE * (1 - r), broad / 2 + (broad / 2) * k)),
    ];
    return drawn([{ p: [...arc, ...onwards(at(0, broad), o.a, lane, reach)], back: false, nose: [s.a, null] }], reach);
  }
  // ...in three when it is not: forwards across, backwards along the kerb, and off.
  const wide = WIDE / 2,
    across90 = s.a + turn(way(at(0, 0), at(0, 1)) - s.a),
    end = at(BULGE + wide, broad);
  return drawn(
    [
      { p: quarter((k, r) => at(BULGE * k, (broad + wide) * r)), back: false, nose: [s.a, across90] },
      { p: quarter((k, r) => at(BULGE + wide * r, broad + wide - wide * k)), back: true, nose: [across90, o.a] },
      { p: [end, ...onwards(end, o.a, lane, reach)], back: false, nose: [o.a, null] },
    ],
    reach,
  );
}
/** From the lane into a place. `lane(d)`: pose of the lane `d` cells before the end, beyond it when negative. */
export function into(s: Spot, lane: (d: number) => Pose, reach: number, two = false): Manoeuvre {
  const spot: P2 = [s.x, s.z],
    o = lane(0),
    // The same lane, seen by somebody who would drive it the other way.
    before = (d: number): Pose => {
      const q = lane(d);
      return { ...q, a: q.a + Math.PI };
    };
  if (s.via?.length) {
    const l = gateway(spot, s.via, o),
      come = onwards(l[l.length - 1], o.a + Math.PI, before, reach);
    return drawn([{ p: [...l, ...come].reverse(), back: false, round: two ? 0.08 : 0.13 }], reach);
  }
  // Past the gap, then backwards into it, and forwards again to leave some room behind.
  const [, across] = split(spot, o.a, [o.x, o.z]),
    l = slant(spot, o.a, across),
    p = l[l.length - 1];
  return drawn(
    [
      { p: [...onwards(p, o.a + Math.PI, before, reach).reverse(), p], back: false, nose: [null, o.a] },
      { p: [...l].reverse(), back: true, nose: [o.a, o.a] },
      { p: [l[0], spot], back: false, nose: [o.a, o.a] },
    ],
    reach,
  );
}
/** Where the middle of the vehicle is, and where its bonnet points, `d` cells after the manoeuvre began. */
export function follow(m: Manoeuvre, d: number): Readonly<Pose> {
  if (m.last?.d !== d) m.last = { d, pose: posed(m, d) };
  return m.last.pose;
}
function posed(m: Manoeuvre, d: number): Pose {
  const at = Math.max(0, Math.min(m.long, d)),
    g = m.legs.find((q) => at <= q.from + q.long + 1e-9) ?? m.legs[m.legs.length - 1],
    n = g.p.length - 1,
    f = Math.max(0, Math.min(n - 1e-6, ((at - g.from) / g.long) * n)),
    i = Math.floor(f),
    t = f - i,
    dir = (k: number) => {
      const [p, q] = [g.p[Math.max(0, Math.min(n, k - 2))], g.p[Math.max(0, Math.min(n, k + 2))]];
      return way(p, q);
    },
    [a, b] = [dir(i), dir(i + 1)],
    done = at - g.from,
    near = Math.min(0.12, g.long / 2),
    ease = (k: number) => Math.max(0, 1 - k / near) ** 2 * (1 + (2 * k) / near);
  let nose = a + turn(b - a) * t + (g.back ? Math.PI : 0);
  const [first, final] = g.nose;
  if (first !== null && done < near) nose += turn(first - nose) * ease(done);
  if (final !== null && g.long - done < near) nose += turn(final - nose) * ease(g.long - done);
  return {
    x: g.p[i][0] + (g.p[i + 1][0] - g.p[i][0]) * t,
    z: g.p[i][1] + (g.p[i + 1][1] - g.p[i][1]) * t,
    a: turn(nose),
  };
}

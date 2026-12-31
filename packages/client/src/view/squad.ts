/**
 * What each soldier of a squad does, from what the server says about the whole squad: its place, its strength and how
 * much it is under fire. Pure calculation: the server decides who wins, this only decides who limps.
 */
import { fall, haul, hurt, kneel, march, type Pose, pose, prone } from './poses.ts';

export interface Man {
  x: number;
  z: number;
  a: number;
  /** Place in the formation, to the right and to the front. */
  ox: number;
  oz: number;
  /** Phase of the stride, and speed. */
  p: number;
  v: number;
  state: 'up' | 'down' | 'dead' | 'hauled';
  /** Seconds since the last change of state. */
  t: number;
  /** Thrown to the ground until then, and time of the last shot. */
  dive: number;
  shot: number;
  /** Fate, 0 to 1: some die at once, most are hurt. */
  luck: number;
  /** Hand kept on the wall when going around something: 1 or -1. */
  side: number;
  /** Comrade being pulled out. */
  mate: Man | null;
}
export interface Squad {
  men: Man[];
  /** Place and heading seen last. */
  x: number;
  z: number;
  a: number;
  /** Direction of the enemy, and until when they keep aiming at it. */
  aim: number;
  until: number;
  /** Gone from the server: the last ones fall, then the squad is forgotten. */
  over: number;
}
/** What the squad knows about its unit. */
export interface Unit {
  x: number;
  z: number;
  a: number;
  /** 0 to 100. */
  h: number;
  /** 0 standing, 1 crouching, 2 flat. */
  s: number;
}
const SPOTS = [
  [0, 0.12],
  [-0.12, 0.02],
  [0.13, 0],
  [-0.05, -0.13],
  [0.09, -0.15],
];
/** How long a wounded man waits for his comrades, and how long they pull. */
const HAUL = 4.5,
  GONE = 26;
export const strong = (h: number, n: number) => (h <= 0 ? 0 : Math.max(1, Math.ceil((h / 100) * n - 0.05)));
export function muster(u: Unit, n: number, rnd = Math.random): Squad {
  return {
    men: Array.from({ length: strong(u.h, n) }, (_, i) => recruit(u, i, rnd)),
    x: u.x,
    z: u.z,
    a: u.a,
    aim: u.a,
    until: 0,
    over: 0,
  };
}
function recruit(u: Unit, i: number, rnd: () => number): Man {
  const [ox, oz] = SPOTS[i % SPOTS.length],
    s = Math.sin(u.a),
    c = Math.cos(u.a);
  return {
    x: u.x + ox * c + oz * s,
    z: u.z - ox * s + oz * c,
    a: u.a,
    ox,
    oz,
    p: rnd() * 6,
    v: 0,
    state: 'up',
    t: 9,
    dive: 0,
    shot: -9,
    luck: rnd(),
    side: i % 2 ? 1 : -1,
    mate: null,
  };
}
/** Room between a man and a wall: his shoulders. */
const ELBOW = 0.022,
  TURNS = [0, 0.4, 0.8, 1.2, 1.57, 1.95, -0.4, -0.8, -1.2, -1.57, 2.4];
/**
 * One step. `n`: soldiers of a full squad. `wide`: scale of the drawing, larger from afar. `solid`: walls, trunks and
 * vehicles, that men go around; without it the ground is open.
 */
export function drill(
  q: Squad,
  u: Unit | null,
  n: number,
  sec: number,
  dt: number,
  wide = 1,
  rnd = Math.random,
  solid?: (x: number, z: number) => boolean,
) {
  const up = q.men.filter((m) => m.state === 'up');
  if (u) {
    q.x = u.x;
    q.z = u.z;
    q.a = u.a;
    const want = strong(u.h, n);
    // The one who falls is whoever was the most exposed: the front of the formation.
    for (let k = up.length; k > want; k--) {
      const m = up.shift()!;
      m.state = m.luck < 0.3 ? 'dead' : 'down';
      m.t = 0;
      m.mate = null;
    }
    // Reinforcements come from behind.
    for (let k = up.length; k < want; k++) {
      const free = SPOTS.findIndex(([x, z]) => !up.some((m) => m.ox === x && m.oz === z)),
        m = recruit({ ...u, x: u.x - Math.sin(u.a) * 0.3, z: u.z - Math.cos(u.a) * 0.3 }, Math.max(0, free), rnd);
      up.push(m);
      q.men.push(m);
    }
  } else {
    if (!q.over) q.over = sec;
    for (const m of up) {
      m.state = 'dead';
      m.t = -rnd() * 0.4;
    }
    up.length = 0;
  }
  const calm = !u || u.s < 2;
  // Whoever is free goes and gets the nearest wounded, unless bullets keep everybody down.
  for (const w of q.men) {
    if (w.state !== 'down' || w.t < 1.5 || !calm || up.some((m) => m.mate === w)) continue;
    const m = up.filter((o) => !o.mate).sort((a, b) => far(a, w) - far(b, w))[0];
    if (m && up.length > 1) m.mate = w;
  }
  const s = Math.sin(q.a),
    c = Math.cos(q.a),
    // Under fire, soldiers spread out.
    open = wide * (u?.s ? 1.45 : 1);
  for (const m of q.men) {
    m.t += dt;
    if (m.state !== 'up') continue;
    let X = q.x + (m.ox * c + m.oz * s) * open,
      Z = q.z + (-m.ox * s + m.oz * c) * open,
      top = 0.5;
    const w = m.mate;
    if (w) {
      if (w.state === 'down' && far(m, w) < 0.05 * wide) {
        w.state = 'hauled';
        w.t = 0;
      }
      if (w.state === 'hauled') {
        // Backwards, towards the rear.
        X = m.x - s * 0.5;
        Z = m.z - c * 0.5;
        top = 0.09;
        const d = Math.atan2(m.x - w.x, m.z - w.z),
          l = 0.075 * wide;
        w.a = d;
        w.x = m.x - Math.sin(d) * l;
        w.z = m.z - Math.cos(d) * l;
        if (w.t > HAUL) {
          // Handed over to the stretcher-bearers.
          q.men = q.men.filter((o) => o !== w);
          m.mate = null;
        }
      } else if (w.state === 'down') [X, Z] = [w.x, w.z];
      else m.mate = null;
    }
    // His place is inside a wall: closer to the others. Around their own lorry, further out instead.
    if (solid && !w) {
      const out = solid(q.x, q.z) ? -0.3 : 0.34;
      for (let k = 0; k < 5 && solid(X, Z); k++) {
        X += (q.x - X) * out;
        Z += (q.z - Z) * out;
      }
    }
    const dx = X - m.x,
      dz = Z - m.z,
      d = Math.hypot(dx, dz),
      down = sec < m.dive || (!!u && u.s === 2 && !w),
      want = d < 0.012 ? 0 : Math.min(top * wide, d * 4) * (down ? 0.25 : 1);
    if (d > 1.6) {
      // Too far behind (a jump in time): straight to the right place.
      m.x = X;
      m.z = Z;
      m.v = 0;
      continue;
    }
    m.v += (want - m.v) * Math.min(1, dt * 9);
    if (d > 1e-4) {
      const go = Math.min(d, m.v * dt);
      let [ux, uz] = [dx / d, dz / d];
      // Something ahead: along it, on the side already chosen; back out of what has closed on him.
      if (solid && go > 1e-5 && !solid(m.x, m.z)) {
        const free = TURNS.find((t) => {
          const r = t * m.side,
            [vx, vz] = [ux * Math.cos(r) - uz * Math.sin(r), ux * Math.sin(r) + uz * Math.cos(r)],
            [px, pz] = [m.x + vx * go, m.z + vz * go];
          return !solid(px, pz) && !solid(px + vx * ELBOW, pz + vz * ELBOW);
        });
        if (free === undefined) {
          m.side = -m.side;
          m.v = 0;
          continue;
        }
        if (free < 0) m.side = -m.side;
        const r = Math.abs(free) * m.side;
        [ux, uz] = [ux * Math.cos(r) - uz * Math.sin(r), ux * Math.sin(r) + uz * Math.cos(r)];
      }
      m.x += ux * go;
      m.z += uz * go;
    }
    m.p += (m.v / wide) * dt * 36;
    const face =
        w?.state === 'hauled' ? q.a : sec < q.until && m.v < 0.4 ? q.aim : m.v > 0.02 ? Math.atan2(dx, dz) : q.a,
      e = Math.atan2(Math.sin(face - m.a), Math.cos(face - m.a));
    m.a += e * Math.min(1, dt * 8);
  }
  q.men = q.men.filter((m) => m.state === 'up' || m.t < GONE);
}
const far = (a: Man, b: Man) => Math.hypot(a.x - b.x, a.z - b.z);
/** A shell lands close by: those standing throw themselves to the ground, away from it. */
export function duck(q: Squad, x: number, z: number, r: number, sec: number) {
  for (const m of q.men) {
    const d = Math.hypot(m.x - x, m.z - z);
    if (m.state !== 'up' || d > r) continue;
    m.dive = sec + 1.3 + (r - d) * 0.6;
    m.a = Math.atan2(m.x - x, m.z - z);
  }
}
/** The squad fires: a volley, one after the other. */
export function volley(q: Squad, x: number, z: number, sec: number) {
  q.aim = Math.atan2(x - q.x, z - q.z);
  q.until = sec + 2.5;
  q.men.forEach((m, i) => {
    if (m.state === 'up' && !m.mate) m.shot = sec + i * 0.09;
  });
}
/** Attitude of one soldier. `weak`: the last one of a worn squad drags a leg. */
export function stance(m: Man, u: Unit | null, q: Squad, sec: number, wide: number, weak: boolean): Pose {
  if (m.state === 'dead') return m.t < 0 ? pose() : fall(m.t, m.luck < 0.15);
  if (m.state === 'hauled') return { ...hurt(sec * 2), lay: -1.25 };
  if (m.state === 'down') return m.t < 0.6 ? fall(m.t, true) : hurt(sec * 2 + m.p);
  if (m.mate?.state === 'hauled') return haul(m.p);
  const pace = m.v / wide,
    k = pace < 0.02 ? 0 : pace < 0.15 ? pace / 0.15 : 1 + Math.min(1, (pace - 0.15) / 0.28),
    aim = sec < q.until ? 1 : 0;
  if (sec < m.dive || (u?.s === 2 && !m.mate)) return prone(k ? m.p * 0.6 : 0);
  if ((u?.s === 1 || aim) && k < 0.25) return kneel(1, Math.max(0, 1 - Math.abs(sec - m.shot) * 9));
  return weak ? march(m.p, Math.min(1, k), aim, 1) : k ? march(m.p, k, aim) : march(0, 0, aim);
}

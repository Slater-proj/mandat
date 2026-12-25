/** Somebody famous in the street: a carpet and its cords for a meeting announced the day before, or just a crowd at a door. */
import type { Deed } from './crowd.ts';
import type { Dress } from './dress.ts';
import type { Fair } from './fair.ts';
import { type P3, rod } from './forge.ts';
import { hash } from './gaits.ts';
import type { doorOf } from './kerb.ts';
import type { Kit } from './models.ts';

export const STAR_PROPS = {
  /** A brass post on its foot, and the velvet cord that hangs to the next one, along +z. */
  cord(k: Kit) {
    k.cyl(0, 0, 0, 0.0075, 0.0085, 0.0022, '#8a6a2c', 20).cyl(0, 0.002, 0, 0.0016, 0.0016, 0.066, '#c9a24b', 12);
    k.cyl(0, 0.068, 0, 0.0034, 0.0022, 0.003, '#c9a24b', 16);
    const N = 10,
      at = (t: number): P3 => [0, 0.062 - 0.02 * (1 - (2 * t - 1) ** 2), t * CORD];
    for (let i = 0; i < N; i++) rod(k, at(i / N), at((i + 1) / N), 0.0017, '#8d1b2a', 0.0017, 7);
  },
  /** What a camera throws at a face, for the time of a blink. */
  blink(k: Kit) {
    k.box(0, 0, 0, 0.007, 0.007, 0.002, '#ffffff', 2.6);
  },
};
const CORD = 0.06,
  BLACK = [0.61, 0.1, 0.09] as const,
  /** One gown of the evening for each star, always the same: hue, saturation, light, and its colour on the cloth. */
  GOWNS = [
    ['#b3202f', [0.985, 0.7, 0.41]],
    ['#1f4f8a', [0.592, 0.63, 0.33]],
    ['#1f7a55', [0.432, 0.59, 0.3]],
    ['#c9a24b', [0.115, 0.54, 0.54]],
  ] as const;

/** Where a scene takes place: the way of the star, from and to, and a spot for the n-th admirer. Seen from the door. */
export interface Square {
  from: number;
  to: number;
  carpet: boolean;
  spot(n: number): [number, number];
}
/**
 * On the pavement, never in the road: both sides of the way out, three deep, two behind steps. `steps`: how far they
 * reach.
 */
export function kerbside(planned: boolean, steps: number): Square {
  const room = planned ? 0.082 : 0.066,
    deep = steps ? 2 : 3;
  return {
    from: 0.02 + steps,
    to: planned ? 0.12 + steps * 0.5 : 0.06 + steps,
    carpet: planned && !steps,
    spot(n) {
      const side = n % 2 ? -1 : 1,
        m = n >> 1,
        row = m % deep;
      return [side * (room + Math.floor(m / deep) * 0.05 + (row % 2) * 0.022), 0.05 + steps + row * 0.052];
    },
  };
}
/** The forecourt of a cinema has a carpet of its own. Around it: the folded queue on one side, the trees on the other. */
export const FORECOURT: Square = {
  from: 0.52,
  to: 0.76,
  carpet: false,
  spot(n) {
    const m = Math.floor(n / 3);
    // Two people by the entrance, between canopy and trees, for one along the street, clear of the ropes.
    if (n % 3 < 2) {
      const k = m * 2 + (n % 3);
      return [0.115 + (k >> 2) * 0.052 + (k % 2) * 0.012, 0.56 + (k % 4) * 0.055];
    }
    return [-0.115 - (m >> 1) * 0.052, 0.865 + (m % 2) * 0.055];
  },
};
export interface Idol {
  id: number;
  guards: number[];
  /** Those who came to see them; children below zero. */
  l: number[];
  seat: (id: number) => number;
  /** Hours since the doors opened, or −1 when nothing was planned. */
  hours: number;
  /** An evening of cinema: people dress for it. */
  gala: boolean;
  where: Square;
}
export function idol(f: Fair, q: Idol, d: ReturnType<typeof doorOf>, ground: (p: { x: number; z: number }) => number) {
  const v = f.v,
    [sin, cos] = [Math.sin(d.a), Math.cos(d.a)],
    at = (x: number, z: number) => ({ x: d.x + sin * z + cos * x, z: d.z + cos * z - sin * x }),
    planned = q.hours >= 0,
    { from, to } = q.where,
    // Down the carpet in ten minutes, then a few steps to and fro: everybody gets a picture.
    walk = planned ? Math.min(1, q.hours / 0.3) : 1,
    turn = Math.floor(f.t / 5 + hash(q.id)),
    side = turn % 2 ? 1 : -1,
    me = at(planned ? 0 : side * 0.012, from + walk * (to - from)),
    walks = walk < 1 && v.beat > 0,
    look = d.a + (walks ? 0 : side * 0.9);
  if (q.where.carpet) {
    const c = at(0, 0.1);
    f.put('carpet', c.x, ground(c) + 0.008, c.z, d.a, 1, undefined, 0, 0.2);
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const p = at(s * 0.054, 0.012 + i * CORD);
        f.put('cord', p.x, ground(p) + 0.008, p.z, d.a);
      }
  }
  const own = v.clothes(q.id),
    gown = GOWNS[q.id % GOWNS.length],
    dress: Dress = !q.gala
      ? own
      : own.woman
        ? { ...own, kind: 'woman', top: gown[1], low: gown[1], cut: 'plain', hat: 'none', body: '01' }
        : { ...own, kind: 'suit', top: BLACK, low: BLACK, cut: 'plain', hat: 'none' },
    y = ground(me) + 0.008;
  v.guest(q.id, dress, me.x, y, me.z, look, walks ? 'stroll' : planned ? 'talk' : 'note');
  if (q.gala && own.woman) f.put('gown', me.x, y, me.z, look, 1, gown[0]);
  // Two at their sides, the others where the way ends. They watch the hands of the crowd, never the star.
  q.guards.forEach((id, i) => {
    const s = i % 2 ? -1 : 1,
      p = i < 2 ? at(s * 0.038, from + walk * (to - from) - 0.03) : at(s * 0.042, to + 0.07),
      g = v.clothes(id);
    v.guest(
      id,
      { ...g, kind: g.woman ? g.kind : 'suit', top: BLACK, low: BLACK, cut: 'plain', hat: 'none' },
      p.x,
      ground(p) + (planned ? 0.008 : 0),
      p.z,
      d.a + s * (1.1 + Math.sin(f.t * 0.35 + i * 2) * 0.35),
      'idle',
    );
  });
  for (const id of q.l) {
    if (Math.abs(id) === q.id || q.guards.includes(Math.abs(id))) continue;
    const m = q.seat(id),
      [x, z] = q.where.spot(m),
      real = Math.abs(id),
      p = at(x + (hash(real) - 0.5) * 0.014, z + (hash(real * 1.7) - 0.5) * 0.012),
      r = hash(real * 3.7 + Math.floor(f.t / 7 + hash(real))),
      a = Math.atan2(me.x - p.x, me.z - p.z),
      act: Deed = r < 0.42 ? 'phone' : r < 0.74 ? 'cheer' : r < 0.9 ? 'hear' : 'talk',
      h = ground(p);
    if (id < 0) v.kid(real, p.x, h, p.z, a, act);
    else v.walker(real, p.x, h, p.z, a, act);
    // Every now and then a flash, held at the height of the eyes.
    if (act === 'phone' && hash(real * 7.3 + Math.floor(f.t * 7)) < 0.045)
      f.put('blink', p.x + Math.sin(a) * 0.022, h + (id < 0 ? 0.075 : 0.112), p.z + Math.cos(a) * 0.022, a);
  }
}

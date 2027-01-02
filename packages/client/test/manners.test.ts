import { describe, expect, it } from 'vitest';
import {
  around,
  dodge,
  heading,
  inLine,
  jostle,
  leftToWalk,
  light,
  RING,
  rank,
  ringAt,
  ringBusy,
  signal,
  told,
  type Walker,
  wrap,
  yields,
} from '../src/view/manners.ts';

const [S, E, N, W] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

describe('priorités', () => {
  it('on cède à qui vient de droite, jamais à qui vient de gauche', () => {
    // Driving east, the one on my right comes from the south and drives north.
    const me = { way: 0, left: 0.2, wait: 0 };
    expect(yields(me, [{ way: 3, left: 0.2, wait: 0 }])).toBe(true);
    expect(yields(me, [{ way: 2, left: 0.2, wait: 0 }])).toBe(false);
    expect(yields(me, [{ way: 3, left: 0.7, wait: 0 }])).toBe(false);
  });
  it('quatre voitures face à face ne restent pas bloquées', () => {
    const l = [0, 1, 2, 3].map((way) => ({ way, left: 0.1, wait: way === 2 ? 3 : 1 }));
    expect(l.filter((v) => !yields(v, l)).map((v) => v.way)).toEqual([2]);
  });
  it('les feux ne sont jamais verts pour les deux axes, et chacun a son tour', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 60; s += 0.1) {
      const [a, b] = [light(12, 0, s), light(12, 1, s)];
      expect(a === 'red' || b === 'red').toBe(true);
      seen.add(`${a}/${b}`);
    }
    for (const k of ['green/red', 'amber/red', 'red/red', 'red/green', 'red/amber']) expect(seen).toContain(k);
  });
  it('un piéton ne s’engage que s’il a le temps de traverser', () => {
    for (let s = 0; s < 30; s += 0.1) if (leftToWalk(3, 1, s) > 1) expect(light(3, 1, s + 0.9)).toBe('green');
  });
});
describe('ronds-points', () => {
  it('se prennent par la droite, dans le sens inverse des aiguilles d’une montre', () => {
    // From the south, going north, one passes by the east.
    const p = ringAt(S, N, 0.5, 0.14);
    expect(p.x).toBeGreaterThan(RING.island);
    expect(Math.abs(p.z)).toBeLessThan(0.05);
  });
  it('un quart de tour à droite, trois à gauche', () => {
    expect(around(S, E)).toBeCloseTo(Math.PI / 2, 3);
    expect(around(S, N)).toBeCloseTo(Math.PI, 3);
    expect(around(S, W)).toBeCloseTo((3 * Math.PI) / 2, 3);
  });
  it('commencent et finissent dans la bonne voie, sans saut ni passage sur l’îlot', () => {
    for (const from of [S, E, N, W])
      for (const to of [S, E, N, W]) {
        if (from === to) continue;
        const a = ringAt(from, to, 0, 0.14),
          b = ringAt(from, to, 1, 0.14),
          lane = (x: number, z: number, arm: number) => x * Math.cos(arm) - z * Math.sin(arm);
        expect(lane(a.x, a.z, from)).toBeCloseTo(0.14, 2);
        expect(lane(b.x, b.z, to)).toBeCloseTo(-0.14, 2);
        let was = a;
        for (let t = 0.01; t <= 1; t += 0.01) {
          const p = ringAt(from, to, t, 0.14);
          expect(Math.hypot(p.x - was.x, p.z - was.z)).toBeLessThan(0.05);
          expect(Math.hypot(p.x, p.z)).toBeGreaterThan(RING.island + 0.08);
          was = p;
        }
      }
  });
  it('qui est dessus passe avant qui veut entrer', () => {
    expect(ringBusy(E, [wrap(E - 0.8)])).toBe(true);
    expect(ringBusy(E, [wrap(E + 0.8)])).toBe(false);
    expect(ringBusy(E, [])).toBe(false);
  });
});
describe('clignotants', () => {
  it('annoncent le bon côté', () => {
    // Facing south, west is on the right.
    expect(signal(heading(2), heading(1))).toBe(1);
    expect(signal(heading(2), heading(0))).toBe(-1);
    expect(signal(heading(3), heading(0))).toBe(1);
    expect(signal(heading(0), heading(0))).toBe(0);
  });
});
describe('files d’attente', () => {
  it('avancent place par place vers la porte, sans que deux personnes se marchent dessus', () => {
    for (const k of [1, 2, 3]) {
      const l = Array.from({ length: 12 }, (_, n) => inLine(n, k));
      expect(l.every((q) => Math.abs(q.x) < k / 2)).toBe(true);
      for (let i = 0; i < l.length; i++) {
        // In front of the wall, and not on the road.
        expect(l[i].z).toBeGreaterThan(k / 2);
        expect(l[i].z).toBeLessThan(k / 2 + 0.36);
        for (let j = 0; j < i; j++) expect(Math.hypot(l[i].x - l[j].x, l[i].z - l[j].z)).toBeGreaterThan(0.09);
        if (i) expect(Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z)).toBeLessThan(0.1);
      }
    }
  });
});
describe('foules', () => {
  it('deux passants l’un sur l’autre s’écartent, puis reprennent leur ligne', () => {
    const l: Walker[] = [1, 2].map((id) => ({ id, x: 5, z: 5, a: 0, side: 0 }));
    for (let i = 0; i < 60; i++) jostle(l, 1 / 30);
    expect(Math.abs(l[0].side - l[1].side)).toBeGreaterThan(0.08);
    l[1].x = 9;
    for (let i = 0; i < 200; i++) jostle(l, 1 / 30);
    expect(Math.abs(l[0].side)).toBeLessThan(0.01);
  });
  it('un rassemblement se range au lieu de s’empiler, et ne déborde pas de la rue', () => {
    for (const all of [5, 40, 300]) {
      const p = Array.from({ length: all }, (_, i) => rank(i, all, 2));
      for (let i = 0; i < all; i++) {
        expect(p[i].z).toBeLessThan(2 / 2 + 0.95);
        for (let j = 0; j < i; j++) expect(Math.hypot(p[i].x - p[j].x, p[i].z - p[j].z)).toBeGreaterThan(0.09);
      }
    }
  });
});
describe('voies fermées', () => {
  // The street runs along x; a trench closes the lane of those who drive east (their right is +z).
  const trench = { x: 5, z: 0.165, half: 0.42 },
    car = (x: number, dir: 1 | -1) => ({ x, z: 0, dx: dir, dz: 0, len: 0.3, over: 0, wait: 0, slim: false });
  /** Drives everybody for a while, the way the streets do. Returns the smallest gap ever seen between two cars side by side. */
  function drive(all: ReturnType<typeof car>[], s: number) {
    let clash = false,
      hit = false;
    for (let t = 0; t < s; t += 0.05) {
      const plan = all.map((v) =>
        dodge(
          v,
          [trench],
          all.filter((u) => u.dx !== v.dx),
        ),
      );
      all.forEach((v, i) => {
        const speed = Math.min(1, plan[i].go);
        v.x += v.dx * speed * 0.05;
        v.wait = speed < 0.05 ? v.wait + 0.05 : speed > 0.3 ? 0 : v.wait;
        v.over += (plan[i].to - v.over) * Math.min(1, 0.05 * (plan[i].to > v.over ? 5 : 3.4));
      });
      const side = (v: (typeof all)[0]) => (0.14 - 0.275 * v.over) * v.dx;
      for (const v of all) {
        if (Math.abs(v.x - trench.x) < trench.half + 0.1 && side(v) > 0.03) hit = true;
        for (const u of all)
          if (u !== v && Math.abs(u.x - v.x) < 0.3 && Math.abs(side(u) - side(v)) < 0.12) clash = true;
      }
    }
    return { clash, hit };
  }
  it('une voiture seule contourne la tranchée puis reprend sa voie', () => {
    const v = car(1, 1);
    expect(drive([v], 14)).toEqual({ clash: false, hit: false });
    expect(v.x).toBeGreaterThan(7);
    expect(v.over).toBeLessThan(0.05);
  });
  it('deux voitures face à face passent l’une après l’autre, sans se toucher ni se bloquer', () => {
    for (let gap = 5.5; gap < 9.5; gap += 0.25) {
      const l = [car(2, 1), car(gap, -1)],
        r = drive(l, 40);
      expect(r, `départ à ${gap}`).toEqual({ clash: false, hit: false });
      expect(l[0].x, `départ à ${gap}`).toBeGreaterThan(7);
      expect(l[1].x).toBeLessThan(3);
    }
  });
  it('un agent fait passer un sens après l’autre, sans arrêter ceux qui sont déjà engagés', () => {
    const way = (side: 0 | 1 | -1) => ({ x: 5, z: 0, half: 1, side }),
      [east, west] = [car(3.25, 1), car(6.75, -1)];
    expect([told(east, way(0)), told(west, way(0))]).toEqual([9, 0]);
    expect([told(east, way(1)), told(west, way(1))]).toEqual([0, 9]);
    expect([told(east, way(-1)), told(west, way(-1))]).toEqual([0, 0]);
    expect(told(car(4.5, 1), way(-1))).toBe(9);
    expect(told(car(6.5, 1), way(-1))).toBe(9);
    // In the next street nobody looks at them.
    expect(told({ ...east, z: 1 }, way(1))).toBe(9);
  });
  it('dans l’autre sens la voie est libre : personne ne ralentit', () => {
    expect(dodge(car(7, -1), [trench], [])).toEqual({ go: 9, to: 0 });
  });
});

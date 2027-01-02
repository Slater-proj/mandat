import { describe, expect, it } from 'vitest';
import { follow, into, type Manoeuvre, out, type P2, type Pose, turn } from '../src/view/manoeuvre.ts';

/** A lane towards +x along z = 0.115, from x = 0 on. */
const lane = (d: number): Pose => ({ x: d, z: 0.115, a: Math.PI / 2 });
/** The same one, at the end of a trip that stops at x = 0. */
const last = (d: number): Pose => ({ x: -d, z: 0.115, a: Math.PI / 2 });
const E = Math.PI / 2;

/** Walks through the manoeuvre and checks what no car can do: slide, jump, turn on the spot. */
function driven(m: Manoeuvre, from: Pose, to: Pose, lock = 0.14) {
  let was = follow(m, 0);
  expect(was.x).toBeCloseTo(from.x, 1);
  expect(was.z).toBeCloseTo(from.z, 2);
  expect(Math.cos(was.a - from.a)).toBeGreaterThan(0.98);
  const n = Math.ceil(m.long / 0.01);
  for (let i = 1; i <= n; i++) {
    const q = follow(m, (i / n) * m.long),
      [dx, dz] = [q.x - was.x, q.z - was.z],
      d = Math.hypot(dx, dz);
    expect(d).toBeLessThan(0.02);
    expect(Math.abs(turn(q.a - was.a))).toBeLessThan(lock);
    // Wheels roll forwards or backwards, never sideways.
    if (d > 0.004) expect(Math.abs((dx * Math.cos(q.a) - dz * Math.sin(q.a)) / d)).toBeLessThan(0.45);
    was = q;
  }
  expect(was.x).toBeCloseTo(to.x, 1);
  expect(was.z).toBeCloseTo(to.z, 2);
  expect(Math.cos(was.a - to.a)).toBeGreaterThan(0.98);
}
describe('manœuvres', () => {
  const spots = [-0.25, 0.25].map((x) => ({ x, z: 0.286 }));
  it('sort d’une place le long du trottoir, dans son sens ou à contresens', () => {
    for (const s of spots) {
      driven(out({ ...s, a: E }, lane, 0.9), { ...s, a: E }, lane(0.9));
      driven(out({ ...s, a: -E }, lane, 0.9), { ...s, a: -E }, lane(0.9));
      driven(out({ x: s.x, z: -0.286, a: -E }, lane, 0.9), { x: s.x, z: -0.286, a: -E }, lane(0.9));
    }
  });
  it('fait un créneau : dépasse la place, puis recule dedans', () => {
    for (const s of spots) {
      const m = into({ ...s, a: E }, last, 0.9);
      driven(m, last(0.9), { ...s, a: E });
      expect(m.legs.map((l) => l.back)).toEqual([false, true, false]);
    }
  });
  it('ne touche pas les voitures garées devant et derrière', () => {
    const [half, wide] = [0.143, 0.077];
    for (const m of [out({ x: 0, z: 0.286, a: E }, lane, 0.9), into({ x: 0, z: 0.286, a: E }, last, 0.9)])
      for (let d = 0; d <= m.long; d += 0.01) {
        const q = follow(m, d);
        for (const [f, r] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ]) {
          const x = q.x + Math.sin(q.a) * half * f + Math.cos(q.a) * wide * r,
            z = q.z + Math.cos(q.a) * half * f - Math.sin(q.a) * wide * r;
          if (Math.abs(z - 0.286) < wide - 0.012) expect(Math.abs(x)).toBeLessThan(0.5 - half + 0.012);
        }
      }
  });
  it('sort d’une allée en marche arrière, et y entre en marche avant', () => {
    const via: P2[] = [
        [0.1, 0.26],
        [0.1, 0.51],
      ],
      s = { x: 0.1, z: 0.8, via };
    const m = out({ ...s, a: 0 }, lane, 0.9);
    expect(m.legs.map((l) => l.back)).toEqual([true, false]);
    driven(m, { ...s, a: 0 }, lane(0.9));
    driven(into({ ...s, a: 0 }, last, 0.9), last(0.9), { ...s, a: 0 });
    // Bonnet to the street already, as out of a garage.
    expect(out({ ...s, a: Math.PI }, lane, 0.9).legs).toHaveLength(1);
    driven(out({ ...s, a: Math.PI }, lane, 0.9), { ...s, a: Math.PI }, lane(0.9));
  });
  it('au fond d’une impasse, ne recule pas chez le voisin', () => {
    const s = { x: 0.1, z: 0.8, a: 0, via: [[0.1, 0.51]] as P2[] },
      m = out(s, lane, 0.9, false, 0.05);
    // The wheels a little further over than usual.
    driven(m, s, lane(0.9), 0.17);
    for (let d = 0; d <= m.long; d += 0.01) expect(follow(m, d).x).toBeGreaterThan(-0.051);
  });
  it('tout contre la clôture du voisin, recule droit jusqu’en face et tourne en avançant', () => {
    const s = { x: 0.1, z: 0.8, a: 0, via: [[0.1, 0.51]] as P2[] },
      m = out(s, lane, 0.9, false, -0.09);
    expect(m.legs.map((l) => l.back)).toEqual([true, false]);
    driven(m, s, lane(0.9), 0.17);
    for (let d = 0; d <= m.long; d += 0.01) {
      const q = follow(m, d);
      // Neither its middle nor its tail comes any closer to the fence, and it stays on the tarmac.
      expect(q.x).toBeGreaterThan(0.099);
      expect(q.x - Math.sin(q.a) * 0.14).toBeGreaterThan(-0.05);
      expect(q.z).toBeGreaterThan(-0.06);
    }
    // From the other side of the street: its lane is the far one, and there is a fence over there too.
    const f = { x: 0.1, z: -0.6, a: Math.PI, via: [[0.1, -0.3]] as P2[] },
      far = out(f, lane, 0.9, false, -0.09);
    driven(far, f, lane(0.9), 0.2);
    for (let d = 0; d <= far.long; d += 0.01) {
      const q = follow(far, d);
      expect(q.z + Math.abs(Math.cos(q.a)) * 0.14).toBeLessThan(0.36);
      expect(q.x - Math.sin(q.a) * 0.14).toBeGreaterThan(-0.05);
    }
  });
  it('suit la rue qui tourne juste après la place', () => {
    const bent = (d: number): Pose => {
      const k = Math.max(0, Math.min(1, (d - 0.3) / 0.6)) * E;
      return { x: Math.min(d, 0.3) + Math.sin(k) * 0.38, z: 0.115 + (1 - Math.cos(k)) * 0.38, a: E - k };
    };
    driven(out({ x: -0.1, z: 0.286, a: E }, bent, 0.9), { x: -0.1, z: 0.286, a: E }, bent(0.9));
  });
});

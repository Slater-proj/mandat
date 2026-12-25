import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { Gait, type Joint, type Lump, Pace, Puppet, Skin, Way } from '../src/view/flesh.ts';

/** Every edge shared by exactly two triangles, once in each direction: no hole, no flipped face. */
export function closed(g: T.BufferGeometry) {
  const P = g.attributes.position,
    r = (v: number) => Math.round(v * 1e5) + 0,
    key = (i: number) => `${r(P.getX(i))},${r(P.getY(i))},${r(P.getZ(i))}`,
    n = new Map<string, number>(),
    ix = g.index!.array;
  for (let i = 0; i < ix.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = key(ix[i + k]),
        b = key(ix[i + ((k + 1) % 3)]);
      if (a === b) continue;
      n.set(`${a}|${b}`, (n.get(`${a}|${b}`) ?? 0) + 1);
    }
  let bad = 0;
  for (const [k, v] of n) {
    const [a, b] = k.split('|');
    if (n.get(`${b}|${a}`) !== v) bad++;
  }
  return bad;
}
const joints: Joint[] = [
    { name: 'hip', at: [0, 1, 0] },
    { name: 'leg', at: [0.2, 0.9, 0], up: 'hip' },
    { name: 'shin', at: [0.2, 0.5, 0.03], up: 'leg' },
    { name: 'foot', at: [0.2, 0.08, 0], up: 'shin' },
  ],
  lumps: Lump[] = [
    { bone: 'hip', a: [0, 1, 0], b: [0, 1.5, 0], ra: 0.25, rb: 0.2 },
    { bone: 'leg', a: [0.2, 0.9, 0], b: [0.2, 0.5, 0.03], ra: 0.15, rb: 0.1 },
    { bone: 'shin', a: [0.2, 0.5, 0.03], b: [0.2, 0.08, 0], ra: 0.1, rb: 0.07 },
  ],
  white = () => new T.Color(1, 1, 1);

describe('corps vivants', () => {
  it('la peau est fermée, tournée vers l’extérieur, et suit ses articulations', () => {
    const s = new Skin(joints).wrap(lumps, 0.05, 0.12, white),
      g = s.done();
    expect(g.index!.count).toBeGreaterThan(600);
    expect(closed(g)).toBe(0);
    let volume = 0;
    const v = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    for (let i = 0; i < g.index!.count; i += 3) {
      v.forEach((q, k) => {
        q.fromBufferAttribute(g.attributes.position, g.index!.getX(i + k));
      });
      volume += v[0].dot(v[1].clone().cross(v[2])) / 6;
    }
    expect(volume).toBeGreaterThan(0.08);
    for (let i = 0; i < g.attributes.skinWeight.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) w += g.attributes.skinWeight.getComponent(i, k);
      expect(w).toBeCloseTo(1, 4);
    }
    const horn = new Skin(joints)
      .horn(
        'hip',
        [
          [0, 0, 0, 0.1],
          [0, 0.4, 0.1, 0.06],
          [0.1, 0.7, 0.2, 0.01],
        ],
        '#fff',
      )
      .done();
    expect(closed(horn)).toBe(0);
    const cloth = new Skin(joints)
      .sheet(
        [0, 1, 2].map((r) => [0, 1, 2, 3].map((k) => [k * 0.1, r * 0.2, 0, 'hip'])),
        white,
      )
      .done();
    expect(closed(cloth)).toBe(0);
  });

  it('un pied vise son but, le genou devant', () => {
    const p = new Puppet(joints);
    p.solve();
    const goal = new T.Vector3(0.25, 0.2, 0.3);
    p.reach('leg', 'shin', 'foot', goal, new T.Vector3(0, 0, 1));
    expect(p.at('foot').distanceTo(goal)).toBeLessThan(1e-3);
    const mid = p.at('leg').clone().add(goal).multiplyScalar(0.5);
    expect(p.at('shin').z).toBeGreaterThan(mid.z);
    // What three.js will draw is what was computed.
    p.root.updateMatrixWorld(true);
    expect(new T.Vector3().setFromMatrixPosition(p.bones[3].matrixWorld).distanceTo(goal)).toBeLessThan(1e-3);
  });

  it('un pied posé ne glisse pas, même quand la taille ou l’allure change', () => {
    for (const [offs, duty] of [
      [[0, 0.5], 0.62],
      [[0, 0.5, 0.75, 0.25], 0.78],
    ] as const) {
      const g = new Gait([...offs], duty);
      g.start(0, 0.2);
      let was = offs.map((_, k) => [g.feet[k].down, g.where(k)] as const),
        landed = 0;
      for (let t = 0; t < 2000; t++) {
        const stride = t < 1000 ? 0.2 : 0.2 + (t - 1000) * 0.0001;
        g.go(g.s + 0.0007 + (t % 300 > 250 ? -0.0007 : 0), stride);
        const is = offs.map((_, k) => [g.feet[k].down, g.where(k)] as const);
        is.forEach(([down, at], k) => {
          if (down && was[k][0]) expect(at).toBe(was[k][1]);
          if (down && !was[k][0]) {
            landed++;
            expect(Math.abs(at - was[k][1])).toBeLessThan(0.01);
          }
          // A foot stays within reach of its body.
          expect(Math.abs(at - g.s)).toBeLessThan(stride * 0.75);
        });
        was = is;
      }
      expect(landed).toBeGreaterThan(8);
    }
  });

  it('l’allure s’arrête où il faut et repart sans à-coup', () => {
    const p = new Pace(0.1, 60, [[2, 5]], 0.2);
    let v = 0;
    for (let t = 0; t < 59; t += 0.1) {
      const s = p.at(t + 0.1) - p.at(t);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThan(0.0105);
      if (t > 0.3) expect(Math.abs(s - v)).toBeLessThan(0.004);
      v = s;
    }
    const [a, b] = p.halts[0];
    expect(b - a).toBeCloseTo(5, 1);
    expect(p.at(a + 2)).toBeCloseTo(2, 1);
    expect(p.at(59)).toBeGreaterThan(4.5);
    const w = new Way([0, 0, 1, 0, 2, 0.5, 3, 1.5]);
    expect(w.length).toBeGreaterThan(3.3);
    expect(w.at(-1, new T.Vector3()).x).toBeLessThan(-0.8);
  });
});

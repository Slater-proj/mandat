import { describe, expect, it } from 'vitest';
import { type Heavy, Plants } from '../src/drive/plants.ts';
import { FINE, NODES, Soil } from '../src/drive/soil.ts';
import { Vehicle } from '../src/drive/vehicle.ts';

const seeded =
  (s = 7) =>
  () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
const site = (o: Partial<ConstructorParameters<typeof Soil>[0]> = {}) =>
  new Soil({ ground: () => 2, locked: () => false, sea: 1, wet: 0.1, rnd: seeded(), ...o });
const DT = 1 / 60,
  free = () => false,
  run = (n: number, f: (i: number) => void) => {
    for (let i = 0; i < n; i++) f(i);
  };
const machine = (o: Partial<Heavy> = {}): Heavy => ({
  x: 6,
  z: 5,
  a: 0,
  v: 0.5,
  half: 0.3,
  nose: 0.44,
  tail: 0.3,
  high: 0.9,
  mass: 17000,
  ...o,
});

describe('la terre', () => {
  it('une lame fait rouler un tas devant elle, sans créer ni perdre de terre', () => {
    const s = site(),
      before = s.mass();
    run(60, (i) => s.shove(6, 4 + i * 0.01, 0, 1, 0.3, 0.1, 1.97));
    expect(s.ahead(6, 4.6, 0, 1, 0.3, 1.97)).toBeGreaterThan(0.001);
    run(200, () => s.step(DT, 0));
    expect(s.mass()).toBeCloseTo(before, 5);
  });
  it('une paroi trop raide lâche par blocs puis s’arrête, avec toute sa terre', () => {
    const s = site(),
      before = s.mass();
    let took = 0;
    run(12, (k) => {
      took += s.cut(6, 6, 0, 1, 0.4, 0.5, 1.95 - k * 0.05, 9);
    });
    let falling = 0;
    run(500, () => {
      s.step(DT, 0);
      falling = Math.max(falling, s.clods.length);
    });
    expect(falling).toBeGreaterThan(5);
    expect(s.mass() + took).toBeCloseTo(before, 4);
    expect(s.clods.length).toBe(0);
  });
  it('les chenilles laissent une trace, et une pluie longue creuse les pentes', () => {
    const s = site({ ground: (x) => 2 + x * 0.12 });
    s.press(6, 6, 0, 1, 0.01, 0.05, 1);
    expect(s.print[Math.round(6 * FINE) * NODES + Math.round(6 * FINE)]).toBeGreaterThan(0);
    s.pour(7, 7, 0.1, 0.4);
    const before = s.mass();
    run(400, () => s.step(DT, 0.02));
    expect(s.mass()).toBeCloseTo(before, 4);
  });
});

describe('les parois', () => {
  /** Digs a trench `deep` cells deep, and tells how much ground its edges lose in ten seconds. */
  const trench = (deep: number, wet = 0.1) => {
    const s = site({ wet, sandy: 0 }),
      before = s.mass();
    let took = 0;
    for (let y = 0.05; y <= deep + 1e-6; y += 0.05) took += s.cut(6, 6.4, 0, 1, 0.2, 0.8, 2 - y, 9);
    run(600, () => s.step(DT, 0));
    expect(s.mass() + took).toBeCloseTo(before, 4);
    let lost = 0;
    for (let z = 5.7; z < 6.3; z += 0.05) for (const x of [5.7, 6.3]) lost += 2 - s.y(x, z);
    return lost / 26;
  };
  it('une tranchée peu profonde tient debout, une profonde s’éboule', () => {
    expect(trench(0.15)).toBeLessThan(0.012);
    expect(trench(0.6)).toBeGreaterThan(0.02);
  });
  it('la pluie fait céder ce qui tenait', () => {
    expect(trench(0.2, 0.75)).toBeGreaterThan(trench(0.2) * 2);
  });
  it('les dents du godet laissent des sillons, et la terre en place résiste plus que la terre remuée', () => {
    const s = site();
    s.cut(6, 6, 0, 1, 0.15, 0.09, 1.95, 9, 0.008);
    const line = Array.from(
      { length: 13 },
      (_, i) => s.h[Math.round(5.96 * FINE) * NODES + Math.round(5.88 * FINE) + i],
    );
    expect(Math.max(...line) - Math.min(...line)).toBeGreaterThan(0.003);
    const hard = s.tough(3, 3);
    s.pour(3, 3, 0.05, 0.12);
    expect(s.tough(3, 3)).toBeLessThan(hard * 0.6);
  });
});

describe('les rochers', () => {
  const one = (r: number, o = {}) => {
    const s = site(o);
    s.stones.length = 1;
    Object.assign(s.stones[0], { x: 6, z: 6, y: 2 + r * 0.55, r, vx: 0, vy: 0, vz: 0 });
    return s;
  };
  it('un rocher lâché tombe, frappe le sol et s’immobilise', () => {
    const s = one(0.05);
    s.stones[0].y = 2.8;
    run(400, () => s.step(DT, 0));
    expect(s.knocks.some((k) => k.k === 'stone')).toBe(true);
    expect(s.stones[0].y - s.y(6, 6)).toBeLessThan(0.05);
    expect(s.stones[0].vy).toBe(0);
  });
  it('recouvert de terre, il reste enterré ; dégagé, il réapparaît', () => {
    const s = one(0.03);
    s.pour(6, 6, 0.05, 0.12);
    run(200, () => s.step(DT, 0));
    expect(s.stones[0].y + 0.03).toBeLessThan(s.y(6, 6));
    s.cut(6, 6.1, 0, 1, 0.3, 0.3, 1.99, 9);
    run(100, () => s.step(DT, 0));
    expect(s.stones[0].y + 0.03).toBeGreaterThan(s.y(s.stones[0].x, s.stones[0].z));
  });
  it('deux pierres ne s’interpénètrent pas', () => {
    const s = one(0.06);
    s.stones.push({ ...s.stones[0], x: 6.02, q: [0, 0, 0, 1], w: [0, 0, 0] });
    run(120, () => s.step(DT, 0));
    const [a, b] = s.stones;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.1);
  });
  it('le bouteur pousse un gros rocher, qui le ralentit', () => {
    const go = (r: number) => {
      const s = one(r),
        d = new Vehicle('dozer', 6, 5, 0);
      let v = 0;
      run(400, () => {
        d.step(s, { go: 1, lift: d.front!.under < 0 ? -0.5 : 0 }, DT, free);
        d.park = false;
        s.step(DT, 0);
        v += d.v;
      });
      return { z: s.stones[0].z, v };
    };
    const big = go(0.13);
    expect(big.z).toBeGreaterThan(6.05);
    expect(big.v).toBeLessThan(go(0.02).v);
  });
});

describe('les plantes', () => {
  it('un buisson frôlé se redresse, écrasé il reste couché', () => {
    const s = site(),
      l = new Plants(s),
      side = l.add(6.36, 2, 5.2, 0.15, 0.13, false),
      under = l.add(6, 2, 5, 0.15, 0.13, false);
    run(30, () => l.step(DT, machine()));
    expect(side.lean).toBeGreaterThan(0.3);
    run(300, () => l.step(DT, null));
    expect(side.lean).toBeLessThan(0.05);
    expect(under.lean).toBeGreaterThan(1);
  });
  it('un arbre heurté tombe loin de la machine, de plus en plus vite, et reste au sol', () => {
    const s = site(),
      l = new Plants(s),
      t = l.add(6, 2, 5.4, 0.6, 0.12, true);
    expect(l.step(DT, machine())).toBe(1);
    const at: number[] = [];
    run(300, () => {
      l.step(DT, null);
      at.push(t.lean);
    });
    // Slowly at first: measured before it lies on the ground.
    expect(at[12] - at[6]).toBeLessThan(at[24] - at[18]);
    expect(Math.cos(t.a)).toBeGreaterThan(0.7);
    expect(t.lean).toBeGreaterThan(1.2);
    expect(Math.abs(at[299] - at[290])).toBeLessThan(0.01);
    expect(l.thuds.length).toBeGreaterThan(0);
  });
  it('un tronc couché est poussé par la machine', () => {
    const s = site(),
      l = new Plants(s),
      t = l.add(6, 2, 6, 0.6, 0.12, true);
    Object.assign(t, { rooted: false, a: Math.PI / 2, lean: 1.4 });
    run(120, (i) => l.step(DT, machine({ x: 6.25, z: 5.4 + i * DT * 0.5 })));
    expect(t.z).toBeGreaterThan(6.3);
  });
  it('sans terre sous ses racines, un arbre tombe tout seul', () => {
    const s = site(),
      l = new Plants(s),
      t = l.add(6, 2, 6, 0.6, 0.12, true),
      safe = l.add(3, 2, 3, 0.6, 0.12, true);
    s.cut(6.05, 6.15, 0, 1, 0.12, 0.3, 1.8, 9);
    run(400, () => {
      l.step(DT, null);
      s.step(DT, 0);
    });
    expect(t.rooted).toBe(false);
    expect(t.lean).toBeGreaterThan(1);
    expect(safe.lean).toBe(0);
  });
});
describe('les couches du sol', () => {
  it('le fond d’un trou ne ressemble pas à sa surface, et cela se voit sur le tas', () => {
    const s = site();
    s.cut(6, 6, 0, 1, 0.3, 0.6, 1.97, 9);
    const top = s.taken;
    for (let y = 1.9; y > 1.6; y -= 0.05) s.cut(6, 6, 0, 1, 0.3, 0.6, y, 9);
    expect(top).toBeLessThan(0.1);
    expect(s.taken).toBeGreaterThan(0.6);
    s.pour(3, 3, 0.05, 0.2, s.taken);
    const at = Math.round(3 * FINE) * (NODES + 1);
    expect(s.tone[at]).toBeGreaterThan(0.6);
    // Topsoil thrown over it covers it.
    s.pour(3, 3, 0.4, 0.2, 0);
    expect(s.tone[at]).toBeLessThan(0.2);
  });
  it('le gel durcit la surface, pas ce qui est dessous ni ce qui est remué', () => {
    const mild = site(),
      cold = site({ frost: 1 });
    expect(cold.tough(6, 6)).toBeGreaterThan(mild.tough(6, 6) * 2);
    for (const s of [mild, cold]) s.cut(6, 6, 0, 1, 0.2, 0.3, 1.88, 9);
    expect(cold.tough(6, 5.9)).toBeCloseTo(mild.tough(6, 5.9), 5);
    cold.pour(3, 3, 0.05, 0.12);
    expect(cold.tough(3, 3)).toBeLessThan(mild.tough(6, 6) * 0.4);
  });
});

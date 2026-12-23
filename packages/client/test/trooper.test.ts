import { describe, expect, it } from 'vitest';
import type { Streets } from '../src/drive/car.ts';
import { grade, tidy } from '../src/drive/power.ts';
import { Copter, EYES, GUNS, Gun, Hull, hits, Trooper } from '../src/drive/trooper.ts';

const flat: Streets = { y: () => 0.5, paved: () => false, solid: () => false, grip: 1 },
  run = (n: number, f: () => void) => {
    for (let i = 0; i < n; i++) f();
  },
  still = { go: 0, side: 0, run: false, jump: false };

describe('le soldat', () => {
  const walk = (o: object, low = 0) => {
    const s = new Trooper(0, 0, 0);
    s.low = low as 0;
    run(120, () => s.step({ ...still, go: 1, ...o }, flat, 1 / 60));
    return s;
  };
  it('court plus vite qu’il ne marche, et rampe lentement', () => {
    const [run, go, crouch, crawl] = [walk({ run: true }).z, walk({}).z, walk({}, 1).z, walk({}, 2).z];
    expect(run).toBeGreaterThan(go * 1.6);
    expect(go).toBeGreaterThan(crouch * 1.6);
    expect(crouch).toBeGreaterThan(crawl * 1.6);
  });
  it('n’avance pas plus vite en diagonale', () => {
    const s = walk({ side: 1 });
    expect(Math.hypot(s.x, s.z)).toBeCloseTo(walk({}).z, 2);
    // Facing +z, the right hand is on -x.
    expect(s.x).toBeLessThan(0);
  });
  it('s’arrête au mur, saute et retombe', () => {
    const s = new Trooper(0, 0, 0),
      wall = { ...flat, solid: (_: number, z: number) => z > 0.2 };
    run(200, () => s.step({ ...still, go: 1 }, wall, 1 / 60));
    expect(s.z).toBeLessThanOrEqual(0.2);
    let top = 0;
    run(60, () => {
      s.step({ ...still, jump: top === 0 }, wall, 1 / 60);
      top = Math.max(top, s.y);
    });
    expect(top).toBeGreaterThan(0.53);
    expect(s.y).toBeCloseTo(0.5, 2);
  });
  it('s’essouffle, puis récupère', () => {
    const s = new Trooper(0, 0, 0);
    run(60 * 10, () => s.step({ ...still, go: 1, run: true }, flat, 1 / 60));
    expect(s.breath).toBeLessThan(0.15);
    run(60 * 8, () => s.step(still, flat, 1 / 60));
    expect(s.breath).toBe(1);
  });
  it('baisse les yeux en se couchant', () => {
    const s = new Trooper(0, 0, 0);
    s.duck();
    s.duck();
    run(90, () => s.step(still, flat, 1 / 60));
    expect(s.eye).toBeCloseTo(EYES[2], 2);
  });
});
describe('les armes', () => {
  it('vident leur chargeur, rechargent, et ne tirent pas pendant ce temps', () => {
    const g = new Gun(GUNS.rifle);
    let n = 0;
    run(60 * 5, () => {
      if (g.step(true, 1 / 60)) n++;
    });
    expect(n).toBe(30);
    expect(g.loading).toBeGreaterThan(0);
    run(60 * 2, () => g.step(false, 1 / 60));
    expect(g.left).toBe(30);
  });
  it('un canon ne tire qu’une fois par pression', () => {
    const g = new Gun({ ...GUNS.cannon, clip: 5 });
    let n = 0;
    run(120, () => {
      if (g.step(true, 1 / 60)) n++;
    });
    expect(n).toBe(1);
  });
  it('se dispersent en rafale, moins en visant', () => {
    const g = new Gun(GUNS.rifle),
      cold = g.spread(0, 0);
    run(40, () => g.step(true, 1 / 60));
    expect(g.spread(0, 0)).toBeGreaterThan(cold);
    expect(g.spread(1, 0)).toBeLessThan(g.spread(0, 0));
    expect(g.spread(0, 1)).toBeGreaterThan(g.spread(0, 0));
  });
  it('une ligne de tir touche un corps, pas à côté ni derrière', () => {
    expect(hits([0, 0.15, 0], [0, 0, 1], 0, 0, 2, 0.2, 0.04)).toBeCloseTo(2);
    expect(hits([0, 0.15, 0], [0, 0, 1], 0.1, 0, 2, 0.2, 0.04)).toBe(Infinity);
    expect(hits([0, 0.15, 0], [0, 0, 1], 0, 0, -2, 0.2, 0.04)).toBe(Infinity);
    expect(hits([0, 0.3, 0], [0, 0, 1], 0, 0, 2, 0.2, 0.04)).toBe(Infinity);
  });
});
describe('les blindés et l’hélicoptère', () => {
  const spec = { top: 0.8, long: 0.26, wide: 0.14, turn: 0.9 },
    drive = (worn: number) => {
      const h = new Hull(0, 0, 0, spec);
      run(180, () => h.step({ go: 1, turn: 0 }, 1.2, 0.2, worn, flat, 1 / 60));
      return h;
    };
  it('la tourelle suit le regard à son rythme, la caisse reste dans l’axe', () => {
    const h = new Hull(0, 0, 0, spec);
    run(30, () => h.step({ go: 0, turn: 0 }, 1.5, 0.2, 0, flat, 1 / 60));
    expect(h.top).toBeCloseTo(0.55, 1);
    run(120, () => h.step({ go: 0, turn: 0 }, 1.5, 0.2, 0, flat, 1 / 60));
    expect(h.top).toBeCloseTo(1.5, 2);
    expect(h.a).toBe(0);
  });
  it('un char touché ralentit, et sa chenille cassée le tire de côté', () => {
    expect(drive(0.5).z).toBeLessThan(drive(0).z);
    expect(drive(0.9).z).toBeLessThan(drive(0.5).z);
    expect(Math.abs(drive(0.9).a)).toBeGreaterThan(0.05);
    expect(drive(0).a).toBe(0);
  });
  it('l’hélicoptère avance en se penchant et ne traverse pas le sol', () => {
    const c = new Copter(50, 1, 50, 0);
    run(180, () => c.step({ go: 1, side: 0, lift: 0 }, 0, () => 0, 1 / 60));
    expect(c.pitch).toBeGreaterThan(0.2);
    expect(c.z).toBeGreaterThan(52);
    run(600, () => c.step({ go: 0, side: 0, lift: -1 }, 0, () => 0.4, 1 / 60));
    expect(c.y).toBeCloseTo(0.43, 2);
  });
});
describe('la puissance de la machine', () => {
  it('sans carte graphique, on prévient', () => {
    expect(grade('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 5, false)).toBe(0);
    expect(grade('Mesa llvmpipe (LLVM 15)', 5, false)).toBe(0);
    expect(grade('NVIDIA GeForce RTX 3060', 400, false)).toBe(0);
  });
  it('un vieux circuit reste léger, un téléphone ne va pas au maximum', () => {
    expect(grade('Intel(R) UHD Graphics 620', 12, false)).toBe(1);
    expect(grade('NVIDIA GeForce RTX 3060', 6, false)).toBe(3);
    expect(grade('Adreno (TM) 740', 9, true)).toBe(2);
  });
  it('montre un nom lisible', () => {
    expect(tidy('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(
      'NVIDIA GeForce RTX 3060',
    );
  });
});

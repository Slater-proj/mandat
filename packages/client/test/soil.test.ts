import { describe, expect, it } from 'vitest';
import { GRAVITY } from '../src/drive/scale.ts';
import { FINE, NODES, SITE, Soil, trait } from '../src/drive/soil.ts';

const seeded =
  (s = 7) =>
  () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
const site = (o: Partial<ConstructorParameters<typeof Soil>[0]> = {}) =>
  new Soil({ ground: () => 2, locked: () => false, sea: 1, wet: 0.1, rnd: seeded(), ...o });
const DT = 1 / 60,
  run = (s: Soil, n: number, wet?: number) => {
    for (let i = 0; i < n; i++) {
      if (wet !== undefined) s.wet.fill(wet);
      s.step(DT, 0);
    }
  };
/** Slope of a heap poured at the middle, from its height and its foot. */
const slope = (s: Soil, x = 6, z = 6) => {
  const top = s.y(x, z);
  let r = 0;
  while (s.y(x + r, z) - 2 > (top - 2) * 0.12) r += 1 / FINE;
  return ((top - 2) * 0.88) / r;
};

describe('la terre se comporte comme de la terre', () => {
  it('creuser, foisonner, verser, tasser : le volume en place ne change jamais', () => {
    const s = site(),
      all = s.mass();
    let load = 0;
    for (let k = 0; k < 12; k++) load += s.cut(6, 6 + k * 0.02, 0, 1, 0.07, 0.1, 1.9 - k * 0.004, 1, 0.004);
    expect(load).toBeGreaterThan(0.001);
    expect(s.mass() + load).toBeCloseTo(all, 4);
    s.pour(4, 4, load, 0.1, s.taken);
    run(s, 60);
    for (let k = 0; k < 40; k++) s.press(3.5 + k * 0.02, 4, 1, 0, 200, 0.03, 2, k % 5 ? 0 : 0.02);
    for (let k = 0; k < 40; k++) s.pack(3.5 + k * 0.02, 4, 1, 0, 0.1, 300);
    run(s, 60);
    expect(s.mass()).toBeCloseTo(all, 4);
  });
  it('la terre sortie du trou prend plus de place que dans le sol, et le rouleau la remet presque comme avant', () => {
    const s = site();
    s.pour(6, 6, 0.004, 0.12, 0.4);
    let rise = 0;
    for (let i = 0; i < s.h.length; i++) rise += s.h[i] - 2;
    const swell = rise / FINE ** 2 / 0.004;
    expect(swell).toBeCloseTo(1 + trait('swell', 0.4), 2);
    for (let n = 0; n < 60; n++) for (let k = -10; k < 10; k++) s.pack(6 + k * 0.02, 6, 1, 0, 0.2, 350);
    let after = 0;
    for (let i = 0; i < s.h.length; i++) after += s.h[i] - 2;
    expect(after / FINE ** 2 / 0.004).toBeLessThan(1.12);
    expect(after / FINE ** 2 / 0.004).toBeGreaterThan(0.99);
  });
  it('un tas prend la pente de sa matière : le sable coule plus que l’argile', () => {
    const angle = (tone: number) => {
        const s = site();
        for (let k = 0; k < 20; k++) {
          s.pour(6, 6, 0.0012, 0.05, tone);
          run(s, 12);
        }
        run(s, 200);
        return slope(s);
      },
      sand = angle(0.65),
      clay = angle(0.4);
    expect(sand).toBeGreaterThan(trait('repose', 0.65) * 0.6);
    expect(sand).toBeLessThan(trait('repose', 0.65) * 1.5);
    expect(clay).toBeGreaterThan(sand);
  });
  it('soaked earth flows: la boue s’étale', () => {
    const top = (wet: number) => {
      const s = site();
      s.pour(6, 6, 0.02, 0.08, 0.1);
      run(s, 260, wet);
      return s.y(6, 6) - 2;
    };
    expect(top(1)).toBeLessThan(top(0.2) * 0.75);
  });
  it('une paroi d’argile de deux mètres tient, la même en sable s’écroule', () => {
    const wall = (sandy: number, tone: number) => {
        const s = site({ sandy, wet: 0.05 });
        // The whole bank is of one kind.
        s.stratum = () => tone;
        for (let k = 0; k < 24; k++) s.cut(6, 5.8 + k * 0.02, 0, 1, 0.2, 0.05, 1.8, 9);
        const foot = s.y(6.21 + 0.03, 6);
        run(s, 500);
        return foot - s.y(6.21 + 0.03, 6);
      },
      sand = wall(1, 0.65),
      clay = wall(0, 0.4);
    expect(clay).toBeLessThan(0.02);
    expect(sand).toBeGreaterThan(0.04);
  });
  it('une roue lourde marque le sol mouillé, à peine le sol sec, et la terre refoulée borde l’ornière', () => {
    const rut = (wet: number) => {
      const s = site({ wet });
      for (let n = 0; n < 30; n++) for (let k = 0; k < 30; k++) s.press(5.7 + k * 0.02, 6, 1, 0, 230, 0.025, 2);
      return { deep: 2 - s.y(6, 6), edge: Math.max(s.y(6, 6.05), s.y(6, 6.06), s.y(6, 6.04)) - 2 };
    };
    const mud = rut(1),
      dry = rut(0.1);
    expect(dry.deep).toBeLessThan(0.004);
    expect(mud.deep).toBeGreaterThan(0.006);
    expect(mud.edge).toBeGreaterThan(0.002);
  });
  it('une chenille enfonce moins qu’un pneu, et ce qui patine s’enterre', () => {
    const sink = (kPa: number, spin: number) => {
      const s = site({ wet: 0.75 });
      for (let n = 0; n < 90; n++) s.press(6, 6, 1, 0, kPa, 0.025, 2, spin);
      return 2 - s.y(6, 6);
    };
    expect(sink(55, 0)).toBeLessThan(sink(230, 0));
    expect(sink(230, 0.02)).toBeGreaterThan(sink(230, 0) * 1.1);
  });
  it('l’argile est plus dure que l’humus, la roche que tout, et la terre remuée ne résiste presque plus', () => {
    const s = site(),
      i = Math.round(6 * FINE) * NODES + Math.round(6 * FINE);
    expect(s.stratum(i, 0.005)).toBeLessThan(0.05);
    expect(s.stratum(i, 1.2)).toBeCloseTo(1);
    const grass = s.tough(6, 6);
    s.pour(6, 6, 0.003, 0.1, 0);
    expect(s.tough(6, 6)).toBeLessThan(grass * 0.4);
    expect(trait('cut', 1)).toBeGreaterThan(trait('cut', 0.4) * 10);
  });
  it('une motte lâchée de deux mètres touche le sol au bout du temps que donne la pesanteur', () => {
    const s = site();
    s.spill(6, 2.2, 6, 0, 0, 1e-5, 0);
    let n = 0;
    while (s.clods.length && n < 200) {
      s.step(DT, 0);
      n++;
    }
    expect(n * DT).toBeCloseTo(Math.sqrt((2 * 0.2) / GRAVITY), 1);
  });
  it('un caillou qui roule ne gagne jamais d’énergie', () => {
    const s = site({ ground: (x) => 2 + Math.max(0, 6 - x) * 0.8 }),
      o = s.stones[0];
    Object.assign(o, { x: 4, z: 6, y: s.y(4, 6) + o.r, vx: 0, vy: 0, vz: 0 });
    let e = Infinity;
    for (let i = 0; i < 400; i++) {
      s.step(DT, 0);
      const now = GRAVITY * o.y + (o.vx ** 2 + o.vy ** 2 + o.vz ** 2) / 2;
      expect(now).toBeLessThan(e + 0.012);
      e = Math.min(e, now);
    }
    expect(o.x).toBeGreaterThan(5);
  });
  it('le relevé donne à la carte la terre une fois tassée', () => {
    const s = site(),
      vol = s.cut(4.5, 4.5, 0, 1, 0.3, 0.4, 1.85, 9);
    s.pour(8.5, 8.5, vol, 0.3, s.taken);
    const r = s.rise(4),
      at = (x: number, z: number) => r.subarray((z * SITE + x) * 16, (z * SITE + x) * 16 + 16);
    expect(r).toHaveLength(SITE * SITE * 16);
    // Each measure stands for a sixteenth of a cell.
    expect(r.reduce((a, v) => a + v, 0) / 16).toBeCloseTo(0, 3);
    expect(Math.min(...at(4, 4))).toBeLessThan(-0.02);
    expect(Math.max(...at(8, 8))).toBeGreaterThan(0.02);
    expect(Math.max(...at(1, 10).map(Math.abs))).toBeLessThan(0.001);
  });
  describe('une rue est une croûte dure', () => {
    /** Tarmac over the left half of the site, three centimetres above the lawn. */
    const street = () => site({ deck: (x) => (x < 6 ? 2.003 : -99) }),
      sum = (l: ArrayLike<number>) => Array.from(l).reduce((a, v) => a + v, 0);
    it('la terre versée reste dessus, et un pneu ne l’abîme pas', () => {
      const s = street(),
        before = s.mass();
      s.pour(4, 6, 0.004, 0.12, 0.3);
      run(s, 60);
      expect(s.y(4, 6)).toBeGreaterThan(2.03);
      expect(s.mass() - before).toBeCloseTo(0.004, 4);
      for (let k = 0; k < 60; k++) s.press(2 + k * 0.02, 3, 1, 0, 350, 0.035, 2);
      expect(sum(s.broken())).toBe(0);
      expect(s.y(2.6, 3)).toBeCloseTo(2.003, 3);
    });
    it('les dents d’un godet l’arrachent là où elles passent, et rien ne se perd', () => {
      const s = street(),
        before = s.mass();
      let load = 0;
      for (let k = 0; k < 30; k++) load += s.cut(4, 5.6 + k * 0.03, 0, 1, 0.09, 0.1, 1.93, 9, 0.004);
      run(s, 60);
      const gone = s.broken();
      expect(load).toBeGreaterThan(0.002);
      expect(s.mass() + load).toBeCloseTo(before, 3);
      expect(sum(gone)).toBeGreaterThan(0.1);
      // Only there: the rest of the street is whole.
      expect(gone[6 * SITE + 1]).toBe(0);
      expect(gone[2 * SITE + 4]).toBe(0);
    });
  });
});

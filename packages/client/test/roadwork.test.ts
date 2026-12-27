import { describe, expect, it } from 'vitest';
import { Bike, type Dirt, dirt } from '../src/drive/bike.ts';
import { brief, layout } from '../src/drive/controls.ts';
import { AUGER_AT, HOPPER, RoadKit } from '../src/drive/roadkit.ts';
import {
  covered,
  inspect,
  LANE,
  levels,
  Marks,
  type Pole,
  Survey,
  streets,
  under,
  wired,
} from '../src/drive/roadwork.ts';
import { METRES } from '../src/drive/scale.ts';
import { COAT, FINE, NODES, SITE, Soil } from '../src/drive/soil.ts';
import { MACHINES } from '../src/drive/specs.ts';
import { Vehicle } from '../src/drive/vehicle.ts';
import en from '../src/lang/en.json' with { type: 'json' };

const seeded =
    (s = 7) =>
    () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    },
  site = (ground: (x: number, z: number) => number = () => 2) =>
    new Soil({ ground, locked: () => false, sea: 1, wet: 0.1, rnd: seeded() }),
  DT = 1 / 60,
  clear = () => false,
  at = (x: number, z: number) => Math.round(z * FINE) * NODES + Math.round(x * FINE);

describe('construire une rue de ses mains', () => {
  it('le cordeau relie les piquets, arrondit les angles et ne dépasse pas la pente d’un camion', () => {
    const l = levels(
        [
          [2.5, 6.5],
          [6.5, 6.5],
          [6.5, 9.5],
        ],
        (x) => 2 + (x > 5 ? 1 : 0),
      ),
      v = new Survey(l);
    for (let i = 1; i < l.length; i++)
      expect(Math.abs(l[i].y - l[i - 1].y) / Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z)).toBeLessThan(0.0905);
    expect(v.long).toBeGreaterThan(6);
    expect(v.long).toBeLessThan(7);
    // Left of a line that goes towards +x is −z.
    const f = v.at(4, 6.4)!;
    expect(f.off).toBeCloseTo(0.1, 2);
    expect(v.at(4, 8)).toBeNull();
    for (let s = 0.2; s < v.long; s += 0.1) {
      const [a, b] = [v.along(s - 0.1), v.along(s)];
      expect(a.dx * b.dx + a.dz * b.dz).toBeGreaterThan(0.9);
    }
  });
  it('le finisseur pose un tapis lisse sur un sol bosselé, vide sa trémie, et le rouleau le ferme', () => {
    const s = site((x, z) => 2 + 0.006 * Math.sin(x * 9) * Math.cos(z * 11)),
      v = new Survey([
        { x: 6, z: 1, y: 2 },
        { x: 6, z: 11, y: 2 },
      ]),
      marks = new Marks(),
      poles: Pole[] = [];
    for (const side of [0.125, -0.125]) {
      const d = new Vehicle('paver', 6 + side, 1.8, 0, seeded(3)),
        k = new RoadKit(d);
      d.spin = true;
      d.park = false;
      for (let t = 0; t < 60 * 60 && d.z < 6; t++) {
        d.step(s, { go: 1 }, DT, clear);
        k.step(s, v, marks, poles, DT);
        if (k.mix < 1) k.filling = true;
      }
      expect(d.z).toBeGreaterThanOrEqual(6);
      expect(k.mix).toBeLessThan(HOPPER);
    }
    for (let z = 2.4; z < 5.2; z += 0.1)
      for (const o of [-0.2, 0, 0.2]) {
        expect(s.paved[at(6 + o, z)]).toBe(1);
        expect(s.coat[at(6 + o, z)]).toBe(COAT.hot);
        expect(Math.abs(s.y(6 + o, z) - 2.01)).toBeLessThan(0.004);
      }
    expect(covered(s)[3 * SITE + 5] + covered(s)[3 * SITE + 6]).toBeGreaterThan(0.5);
    expect(inspect(s, v, marks).rolled).toBe(0);
    // A mat is closed by overlapping passes.
    for (const side of [0.185, 0.06, -0.06, -0.185]) {
      const d = new Vehicle('roller', 6 + side, 1.4, 0, seeded(3));
      d.spin = true;
      d.park = false;
      for (let t = 0; t < 60 * 90 && d.z < 6.5; t++) d.step(s, { go: 1 }, DT, clear);
    }
    const p = inspect(s, v, marks);
    expect(p.rolled).toBeGreaterThan(p.paved * 0.9);
    expect(streets(s).find(([n]) => n === 3 * SITE + 6)![1]).toBeGreaterThan(90);
  }, 60000);
  it('la traceuse peint des tirets droits sur l’enrobé et rien sur la terre', () => {
    const s = site(),
      v = new Survey([
        { x: 6, z: 1, y: 2 },
        { x: 6, z: 11, y: 2 },
      ]),
      marks = new Marks();
    for (let z = 2; z < 9; z += 0.02) s.asphalt(6, z, 0, 1, LANE, 2.01, 0.01, 9);
    const d = new Vehicle('marker', 6 - 0.072, 2.2, 0, seeded(3)),
      k = new RoadKit(d);
    d.spin = true;
    d.park = false;
    for (let t = 0; t < 60 * 60 && d.z < 8; t++) {
      // A hand that shakes.
      d.step(s, { go: 0.8, turn: Math.sin(t / 40) * 0.05 }, DT, clear);
      k.step(s, v, marks, [], DT);
    }
    expect(marks.strokes.length).toBeGreaterThan(5);
    for (const q of marks.strokes) {
      expect(Math.abs(q.x0 - 6)).toBeLessThan(0.02);
      expect(Math.hypot(q.x1 - q.x0, q.z1 - q.z0)).toBeLessThan(0.33);
    }
    expect(inspect(s, v, marks).lined).toBeGreaterThan(0.5);
    const bare = new Marks();
    for (let z = 2; z < 9; z += 0.02) bare.spray(s, 8, z, 'line', true);
    expect(bare.strokes.length).toBe(0);
  }, 60000);
  it('un poteau : un trou, la terre à côté, le poteau dedans ; les fils suivent de case en case', () => {
    const s = site(),
      d = new Vehicle('poler', 6, 7, 0, seeded(3)),
      k = new RoadKit(d),
      poles: Pole[] = [];
    for (let t = 0; t < 60; t++) d.step(s, {}, DT, clear);
    d.spin = true;
    for (let t = 0; t < 60 * 12 && !poles.length; t++) {
      d.step(s, {}, DT, clear);
      k.step(s, null, new Marks(), poles, DT);
      if (k.stage === 'raise' && k.t < 0.03) expect(s.y(k.hole.x, k.hole.z)).toBeLessThan(k.hole.y - 0.1);
    }
    expect(poles.length).toBe(1);
    expect(poles[0].z).toBeCloseTo(d.z + AUGER_AT / METRES, 1);
    expect(d.spin).toBe(false);
    d.spin = true;
    k.step(s, null, new Marks(), poles, DT);
    expect(k.why).not.toBe('');
    const l: Pole[] = [
      { x: 1.5, z: 1.5, y: 2, a: 0 },
      { x: 4.5, z: 2.5, y: 2, a: 0 },
      { x: 11.5, z: 11.5, y: 2, a: 0 },
    ];
    expect(wired(l)).toEqual([[0, 1]]);
    const c = under(l);
    expect(c.length).toBe(6);
    expect(c).toContain(1 * SITE + 1);
    expect(c).toContain(2 * SITE + 4);
  });
});

describe('la moto de cross', () => {
  const flat: Dirt = { y: () => 2, grip: () => [0.8, 0.02], solid: () => false },
    ride = (b: Bike, t: Dirt, n: number, q: Partial<{ go: number; turn: number; brake: boolean }>) => {
      for (let i = 0; i < n; i++) b.step({ go: 0, turn: 0, brake: false, ...q }, t, DT);
    };
  it('se pose sur ses roues, accélère, freine et s’arrête droite', () => {
    const b = new Bike(6, 1, 0, 2);
    ride(b, flat, 120, {});
    expect(b.on).toBe(2);
    expect(b.squat[0]).toBeGreaterThan(0.05);
    expect(b.squat[0]).toBeLessThan(0.6);
    expect(Math.abs(b.pitch)).toBeLessThan(0.05);
    ride(b, flat, 150, { go: 1 });
    expect(b.v).toBeGreaterThan(8);
    expect(b.v).toBeLessThan(24);
    expect(b.down).toBeLessThanOrEqual(0);
    ride(b, flat, 180, { brake: true });
    expect(Math.abs(b.v)).toBeLessThan(0.3);
    expect(b.down).toBeLessThanOrEqual(0);
  });
  it('penche du côté du virage, à droite comme à gauche', () => {
    for (const turn of [1, -1]) {
      const b = new Bike(6, 3, 0, 2);
      ride(b, flat, 70, { go: 1 });
      const a = b.a;
      ride(b, flat, 30, { go: 0.3, turn });
      expect(Math.sign(b.roll)).toBe(turn);
      expect(Math.sign(b.a - a)).toBe(-turn);
    }
  });
  it('un tremplin la fait voler, et elle retombe sur ses roues', () => {
    const jump: Dirt = {
        ...flat,
        // Two metres over ten, then nothing.
        y: (_, z) => 2 + (z > 4 && z < 5 ? (z - 4) * 0.2 : 0),
      },
      b = new Bike(6, 0.6, 0, 2);
    let air = 0,
      top = 0;
    for (let i = 0; i < 60 * 9 && b.z < 11; i++) {
      b.step({ go: b.on ? 0.8 : 0, turn: 0, brake: false }, jump, DT);
      air = Math.max(air, b.air);
      top = Math.max(top, b.y);
      expect(Number.isFinite(b.y + b.pitch + b.v)).toBe(true);
    }
    expect(air).toBeGreaterThan(0.4);
    expect(top).toBeGreaterThan(21.5);
    expect(b.down).toBeLessThanOrEqual(0);
    expect(b.best).toBeGreaterThan(0.4);
  });
  it('un mur l’arrête, la terre meuble la ralentit', () => {
    const wall: Dirt = { ...flat, solid: (_, z) => z > 7 },
      b = new Bike(6, 5, 0, 2);
    ride(b, wall, 400, { go: 1 });
    expect(b.z).toBeLessThan(7);
    const s = site();
    for (let z = 1; z < 11; z += 0.05) s.pour(4, z, 0.0006, 0.15, 0.6);
    const [a, c] = [new Bike(4, 1, 0, s.y(4, 1)), new Bike(8, 1, 0, 2)];
    ride(a, dirt(s, clear), 150, { go: 1 });
    ride(c, dirt(s, clear), 150, { go: 1 });
    expect(a.v).toBeLessThan(c.v);
  });
});
describe('les touches dessinées à l’écran', () => {
  it('chaque légende courte tient sur sa touche et existe en anglais', () => {
    const wide: string[] = [],
      french: string[] = [];
    for (const kind of MACHINES)
      for (const arming of [false, true])
        for (const over of [false, true]) {
          const p = layout({ kind, arming, over });
          for (const v of p.levers)
            for (const t of [brief(v.plus), brief(v.minus)]) {
              if (t.length > 17) wide.push(t);
              if (!(t in en)) french.push(t);
            }
        }
    expect([...new Set(wide)]).toEqual([]);
    expect([...new Set(french)]).toEqual([]);
  });
});

import { expect, test } from 'vitest';
import { ends, FEET, frames, most, RAMS, TILT, tip } from '../src/drive/links.ts';
import type { Machine } from '../src/drive/specs.ts';
import { Vehicle } from '../src/drive/vehicle.ts';

const steps = (a: number, b: number, n = 9) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

/** Every pose the joints allow. */
function* poses(d: Vehicle) {
  const { arm, front, bed, boom } = d;
  if (front)
    for (const l of steps(...front.s.lift))
      for (const c of front.s.kind === 'bucket' ? steps(-0.85, 0.8) : [0]) {
        front.lift = l;
        front.curl = c;
        yield `lift ${l.toFixed(2)} curl ${c.toFixed(2)}`;
      }
  if (arm)
    for (const [k, r] of [
      ['boom', arm.s.boom],
      ['stick', arm.s.stick],
      ['bucket', [-2.75, 0.55]],
    ] as const)
      for (const v of steps(r[0], r[1], 21)) {
        arm[k] = v;
        yield `${k} ${v.toFixed(2)}`;
      }
  if (bed)
    for (const v of steps(0, 0.92)) {
      bed.tip = v;
      yield `tip ${v.toFixed(2)}`;
    }
  if (boom)
    for (const v of steps(...boom.s.luff)) {
      boom.luff = v;
      yield `luff ${v.toFixed(2)}`;
    }
}

test('un vérin ne sort jamais de son corps et ne s’y écrase pas', () => {
  for (const kind of Object.keys(RAMS) as Machine[]) {
    const d = new Vehicle(kind, 0, 0, 0);
    for (const r of RAMS[kind]!) {
      let [lo, hi] = [9, 0];
      for (const _ of poses(d)) {
        const [a, b] = ends(r, frames(d)),
          l = Math.hypot(a[0] - b[0], a[1] - b[1]);
        lo = Math.min(lo, l);
        hi = Math.max(hi, l);
      }
      const say = `${kind} ${r.id} ${lo.toFixed(2)} à ${hi.toFixed(2)}, corps ${r.tube}`;
      expect(lo, say).toBeGreaterThanOrEqual(r.tube);
      expect(hi, say).toBeLessThanOrEqual(most(r));
    }
  }
});

test('la biellette du godet suit sur toute la course, sans se bloquer', () => {
  for (const [kind, t] of Object.entries(TILT)) {
    let was: [number, number] | null = null;
    for (const k of steps(-2.75, 0.55, 60)) {
      const ear: [number, number] = [
          Math.cos(k) * t.ear[0] - Math.sin(k) * t.ear[1],
          Math.sin(k) * t.ear[0] + Math.cos(k) * t.ear[1],
        ],
        p = tip(t, [-t.back, 0], ear);
      expect(Math.hypot(p[0] + t.back, p[1]), kind).toBeCloseTo(t.lever, 3);
      expect(Math.hypot(p[0] - ear[0], p[1] - ear[1]), `${kind} ${k}`).toBeCloseTo(t.link, 3);
      // The joint stays above the stick, and never jumps.
      if (was) expect(Math.hypot(p[0] - was[0], p[1] - was[1])).toBeLessThan(0.14);
      was = p;
    }
  }
});

test('les patins de la chargeuse-pelleteuse se posent là où la machine s’appuie', () => {
  const d = new Vehicle('loader', 0, 0, 0),
    x = FEET.x + Math.cos(FEET.down) * FEET.long,
    y = FEET.y + Math.sin(FEET.down) * FEET.long;
  expect(x).toBeCloseTo(1.55, 1);
  expect(y).toBeCloseTo(-0.2, 1);
  // Folded, they stay within the width of the machine.
  expect(FEET.x + Math.cos(FEET.up) * FEET.long).toBeLessThan(d.spec.size[0] / 2);
  for (const a of steps(FEET.down, FEET.up)) {
    const l = Math.hypot(FEET.x + Math.cos(a) * FEET.at - FEET.ram[0], FEET.y + Math.sin(a) * FEET.at - FEET.ram[1]);
    expect(l).toBeGreaterThanOrEqual(FEET.tube);
    expect(l).toBeLessThanOrEqual(FEET.tube * 1.97);
  }
});

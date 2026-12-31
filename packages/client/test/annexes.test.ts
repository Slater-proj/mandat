import { type BType, BUILDINGS, type BuildingDTO } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { Plan } from '../src/view/adjoin.ts';
import { construct, LOOK, Raw } from '../src/view/build.ts';
import { CAR, DOOR, GARAGE, HOME, OFFICE, TERRACE } from '../src/view/measures.ts';
import { model } from '../src/view/models.ts';

const zoned = (type: BType, lv: number, s: number, g: number, over: Partial<BuildingDTO> = {}): BuildingDTO =>
  ({
    ...{ id: g, type, lv, s, g, x: 0, y: 0, f: [2, 5, 14][lv - 1], e: 2030, q: 2, hp: 100, st: 0, on: 1, w: 0 },
    ...{ age: 0, v: 0, ext: 0, gen: 0, look: 0, till: 0, long: 0, n: 1 },
    ...over,
  }) as unknown as BuildingDTO;
const alone = { left: false, right: false, corner: 0, green: 0 };
/** Front face of the walls at a height, and how far the back goes, on the axis of the plot. */
const front = (k: Raw, y: number) => {
  let [a, b] = [9, -9];
  for (let i = 0; i < k.p.length; i += 9) {
    const ys = [k.p[i + 1], k.p[i + 4], k.p[i + 7]];
    if (Math.min(...ys) > y || Math.max(...ys) < y || Math.abs(k.n[i + 2]) < 0.99) continue;
    if (Math.abs(k.p[i + 3] - k.p[i]) + Math.abs(k.p[i + 6] - k.p[i]) < 0.9) continue;
    a = Math.min(a, k.p[i + 2]);
    b = Math.max(b, k.p[i + 2]);
  }
  return [a, b];
};

describe('cotes et assemblage', () => {
  it('les mêmes mesures partout : on tient debout, et une voiture entre dans un garage', () => {
    expect(DOOR.h * 14).toBeGreaterThan(2);
    for (const h of [HOME, OFFICE]) expect(h * 14 - 0.3).toBeGreaterThan(2.45);
    expect(GARAGE.l).toBeGreaterThan(CAR.l + 0.05);
    expect(GARAGE.door).toBeGreaterThan(CAR.w + 0.03);
  });
  it('deux immeubles mitoyens ont leurs façades sur la même ligne, et pas de fenêtre dans le mur commun', () => {
    let rows = 0;
    for (const type of ['res', 'com', 'off'] as const)
      for (let s = 0; s < LOOK.length; s++)
        for (let g = 1; g < 25; g++) {
          const k = new Raw();
          k.at(0, 0, 0, 0, g * 977);
          construct(k, zoned(type, 2, s, g * 977), { ...alone, left: true, right: true });
          const [back, face] = front(k, type === 'off' ? 0.35 : 0.3);
          if (face < 0) continue;
          rows++;
          expect(Math.abs(face - TERRACE.front), `${type} ${s} ${g}`).toBeLessThan(0.11);
          expect(Math.abs(back - (TERRACE.front - TERRACE.deep)), `${type} ${s} ${g}`).toBeLessThan(0.06);
          for (let i = 0; i < k.p.length; i += 9) {
            if (Math.abs(k.n[i]) < 0.99 || Math.abs(Math.abs(k.p[i]) - 0.5) > 0.004) continue;
            expect(k.w[i + 2], 'fenêtre dans un mur mitoyen').toBe(0);
          }
        }
    expect(rows).toBeGreaterThan(200);
  });
  it('un garage contient sa voiture, et elle tient devant la porte', () => {
    let n = 0;
    for (let g = 1; g < 400; g++) {
      const k = new Raw();
      k.at(0, 0, 0, 0, g * 31);
      construct(k, zoned('res', 1, g % 4, g * 31), alone);
      const y = k.yard;
      if (!y?.shutter) continue;
      n++;
      expect(y.mouth![1]).toBeGreaterThan(CAR.w + 0.03);
      expect(0.5 - y.mouth![2]).toBeGreaterThan(CAR.l);
      expect(Math.abs(y.mouth![0]) + GARAGE.w / 2).toBeLessThan(0.47);
    }
    expect(n).toBeGreaterThan(20);
  });
  it('une aile neuve touche le bâtiment sans entrer dedans', () => {
    let added = 0,
      touch = 0;
    for (const [t, d] of Object.entries(BUILDINGS)) {
      if (['school', 'police', 'fire', 'clinic', 'hospital', 'hall', 'univ', 'culture', 'courthouse'].includes(t)) {
        const was = model(t, 1, 0).attributes.position.array,
          s = new Plan(was, d.size).spot(Math.min(0.62, d.size * 0.3), 0.26, 0.4);
        const now = model(t, 1, 0, d.size, 1).attributes.position.array;
        if (now.length > was.length) added++;
        if (s?.to) touch++;
      }
    }
    // Where the plot is full, the new rooms stand on the roof.
    expect(added).toBeGreaterThan(6);
    expect(touch).toBeGreaterThan(3);
  });
  it('personne n’agrandit sa maison dans la piscine', () => {
    /** Triangles of water, and those of them with something built straight above. */
    const water = (g: ReturnType<typeof model>) => {
      const [p, c] = [g.attributes.position.array, g.attributes.color.array];
      let [all, roofed] = [0, 0];
      for (let i = 0; i < p.length; i += 9) {
        const [x, y, z] = [0, 1, 2].map((j) => (p[i + j] + p[i + 3 + j] + p[i + 6 + j]) / 3);
        if (y > 0.05 || !(c[i + 2] > c[i] * 1.8 && c[i + 2] > c[i + 1] * 0.9)) continue;
        all++;
        for (let e = 0; e < p.length; e += 9) {
          const [ax, az, bx, bz, cx, cz] = [0, 2, 3, 5, 6, 8].map((j) => p[e + j]),
            area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
          if (Math.abs(area) < 0.02 || Math.max(p[e + 1], p[e + 4], p[e + 7]) < 0.3) continue;
          const s = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area,
            t = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
          if (s >= 0 && t >= 0 && s + t <= 1) {
            roofed++;
            break;
          }
        }
      }
      return { all, roofed, n: p.length };
    };
    let pools = 0,
      wings = 0;
    for (const n of [2, 3])
      for (let v = 0; v < 12; v++) {
        const [bare, grown] = [water(model('res', 1, v, n)), water(model('res', 1, v, n, 2))];
        if (grown.n > bare.n) wings++;
        pools += grown.all;
        // The eaves of the house may reach over the edge: the wings add nothing to that.
        expect(grown.roofed, `villa ${n} ${v}`).toBeLessThanOrEqual(bare.roofed);
      }
    expect(pools).toBeGreaterThan(20);
    expect(wings).toBeGreaterThan(12);
  });
  it('la véranda part du mur du fond', () => {
    let n = 0;
    for (let g = 1; g < 120; g++) {
      const bare = new Raw(),
        k = new Raw(),
        b = zoned('res', 1, g % 4, g * 53);
      bare.at(0, 0, 0, 0, b.g);
      construct(bare, b, alone);
      const q = bare.back(0);
      k.at(0, 0, 0, 0, b.g);
      construct(k, { ...b, ext: 1 }, alone);
      if (k.p.length === bare.p.length || !q) continue;
      n++;
      // Its slope ends on the wall itself.
      let near = 9;
      for (let i = 0; i < k.p.length; i += 9)
        if (k.n[i + 1] > 0.6 && k.n[i + 2] < -0.05)
          for (const j of [2, 5, 8]) near = Math.min(near, Math.abs(k.p[i + j] - q.z));
      expect(near, `maison ${g}`).toBeLessThan(0.002);
    }
    expect(n).toBeGreaterThan(40);
  });
});

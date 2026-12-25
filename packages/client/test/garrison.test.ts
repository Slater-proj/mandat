import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { model } from '../src/view/models.ts';
import { roofOf, windowsOf } from '../src/view/openings.ts';

/** A box as the generator draws them: three bays, two floors on each side, and a flat top. */
function block() {
  const p: number[] = [],
    w: number[] = [],
    face = (v: number[][], uv?: number[][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        p.push(...v[i]);
        w.push(...(uv ? [...uv[i], 1.5] : [0, 0, 0]));
      }
    },
    grid = [
      [0, 0],
      [3, 0],
      [3, 2],
      [0, 2],
    ];
  face(
    [
      [0, 0, 1],
      [1, 0, 1],
      [1, 0.6, 1],
      [0, 0.6, 1],
    ],
    grid,
  ); // prettier-ignore
  face(
    [
      [1, 0, 1],
      [1, 0, 0],
      [1, 0.6, 0],
      [1, 0.6, 1],
    ],
    grid,
  ); // prettier-ignore
  face([
    [0, 0.6, 1],
    [1, 0.6, 1],
    [1, 0.6, 0],
    [0, 0.6, 0],
  ]); // prettier-ignore
  face([
    [0, 0, 1],
    [1, 0, 1],
    [1, 0, 0],
    [0, 0, 0],
  ]); // prettier-ignore
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('win', new T.Float32BufferAttribute(w, 3));
  return { geo: g, from: 0, to: p.length / 9, at: null };
}
describe('fenêtres d’un bâtiment tenu', () => {
  it('une place par fenêtre peinte, tournée vers la rue', () => {
    const l = windowsOf(block());
    expect(l).toHaveLength(12);
    const south = l.filter((s) => Math.abs(s.a) < 0.01);
    expect(south).toHaveLength(6);
    expect(new Set(south.map((s) => s.floor))).toEqual(new Set([0, 1]));
    expect(south.map((s) => s.x).sort()[0]).toBeCloseTo(1 / 6);
    for (const s of south) expect(s.z).toBeCloseTo(1);
    // The sill is a quarter of the way up the floor.
    expect(Math.min(...south.map((s) => s.y))).toBeCloseTo(0.3 * 0.24);
  });
  it('pas de fenêtre là où le toit passe devant le mur', () => {
    const { geo: g } = block(),
      add = (name: string, v: number[]) => {
        const a = g.getAttribute(name);
        g.setAttribute(name, new T.Float32BufferAttribute([...a.array, ...v], 3));
      },
      was = windowsOf({ geo: g, from: 0, to: g.getAttribute('position').count / 3, at: null });
    // A slope that comes down in front of the south wall, from its top to the middle of the upper floor.
    add(
      'position',
      [-0.2, 0.36, 1.15, 1.2, 0.36, 1.15, 1.2, 0.8, 0.9, -0.2, 0.36, 1.15, 1.2, 0.8, 0.9, -0.2, 0.8, 0.9],
    );
    add('win', Array(18).fill(0));
    const l = windowsOf({ geo: g, from: 0, to: g.getAttribute('position').count / 3, at: null }),
      south = (o: { a: number }) => Math.abs(o.a) < 0.1;
    expect(l.filter(south).length).toBe(was.filter(south).length / 2);
    expect(l.filter((o) => !south(o)).length).toBe(was.filter((o) => !south(o)).length);
  });
  it('des places au bord du toit plat, qui regardent dehors', () => {
    const l = roofOf(block());
    expect(l.length).toBeGreaterThan(3);
    for (const s of l) {
      expect(s.y).toBeCloseTo(0.6);
      const x = s.x + Math.sin(s.a) * 0.2,
        z = s.z + Math.cos(s.a) * 0.2;
      expect(x < 0 || x > 1 || z < 0 || z > 1).toBe(true);
    }
  });
  it('les bâtiments publics ont de quoi poster du monde', () => {
    for (const t of ['hall', 'school', 'hospital', 'barracks', 'police', 'univ', 'station']) {
      const g = model(t, 1, 0),
        q = { geo: g, from: 0, to: (g.index ?? g.getAttribute('position')).count / 3, at: null };
      expect(windowsOf(q).length + roofOf(q).length, t).toBeGreaterThan(3);
    }
  });
});

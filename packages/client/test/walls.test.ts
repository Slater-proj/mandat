import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { slice, Walls, within } = await import('../src/view/walls.ts');
const { S } = await import('../src/state.ts');
const { Kit } = await import('../src/view/models.ts');

/** A house of 0.6 by 0.4 with an annexe that overlaps it, a bin outside, an awning above heads. */
function model() {
  const k = new Kit(1);
  k.box(0, 0, 0, 1, 0.02, 1, '#888888');
  k.box(0, 0, 0, 0.6, 0.5, 0.4, '#ffffff').box(0.2, 0, 0.1, 0.4, 0.3, 0.4, '#ffffff');
  k.box(-0.42, 0, 0.42, 0.06, 0.12, 0.06, '#333333').box(0, 0.3, 0.45, 0.4, 0.02, 0.2, '#cc0000');
  const geo = k.build();
  return { geo, from: 0, to: (geo.index ?? geo.getAttribute('position')).count / 3, at: null };
}
describe('ce qui est bâti', () => {
  it('le plan garde les murs et ignore le sol, l’auvent et la rue', () => {
    const q = slice(model(), [0.055, 0.1])!;
    for (const [x, z] of [
      [0, 0],
      [0.25, 0.15],
      [0.35, 0.25],
      [-0.28, -0.18],
      [-0.42, 0.42],
    ])
      expect(within(q, x, z), `${x} ${z}`).toBe(true);
    for (const [x, z] of [
      [0, 0.45],
      [-0.2, 0.3],
      [0.45, -0.3],
      [-0.42, 0.3],
      [3, 3],
    ])
      expect(within(q, x, z), `${x} ${z}`).toBe(false);
  });
  it('tient compte de la place et de l’orientation du modèle', () => {
    const at = new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(10.5, 2, 20.5),
      q = slice({ ...model(), at }, [2.055, 2.1])!;
    expect(within(q, 10.5, 20.5)).toBe(true);
    expect(within(q, 10.92, 20.92)).toBe(true);
    expect(within(q, 10.95, 20.5)).toBe(false);
  });
  it('refait le plan quand le terrain a fini de se niveler sous la maison', () => {
    S.at.fill(0);
    S.at[20 * 160 + 10] = 7;
    S.buildings.set(7, { id: 7, x: 10, y: 20, n: 1 } as never);
    // Measured half a step too low: the cut goes through the slab of the plot.
    let ground = -0.05;
    const shape = { ...model(), at: new T.Matrix4().setPosition(10.5, 0, 20.5) },
      w = new Walls(
        () => shape,
        () => ground,
      );
    w.begin();
    expect(w.solid(10.95, 20.2)).toBe(true);
    ground = 0;
    for (let i = 0; i < 80; i++) w.begin();
    expect(w.solid(10.95, 20.2)).toBe(false);
    expect(w.solid(10.5, 20.5)).toBe(true);
  });
  it('on s’écarte juste assez, et on ne bouge pas quand la place est libre', () => {
    S.at.fill(0);
    S.at[20 * 160 + 10] = 7;
    S.buildings.set(7, { id: 7, x: 10, y: 20, n: 1 } as never);
    const shape = { ...model(), at: new T.Matrix4().setPosition(10.5, 0, 20.5) },
      w = new Walls(
        () => shape,
        () => 0,
      );
    expect(w.aside(10.5, 20.95)).toEqual([10.5, 20.95]);
    const p = w.aside(10.3, 20.68)!;
    expect(w.solid(...p)).toBe(false);
    expect(Math.hypot(p[0] - 10.3, p[1] - 20.68)).toBeLessThan(0.09);
    // Along a wall, two close places give two close answers: nobody jumps.
    let was: [number, number] | null = null;
    for (let x = 10.02; x < 10.3; x += 0.01) {
      const q = w.aside(x, 20.69)!;
      if (was) expect(Math.hypot(q[0] - was[0], q[1] - was[1])).toBeLessThan(0.08);
      was = q;
    }
    S.buildings.delete(7);
    S.at.fill(0);
  });
});

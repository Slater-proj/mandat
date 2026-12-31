import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { shatter } from '../src/view/crumble.ts';
import { make } from '../src/view/make.ts';
import { Kit } from '../src/view/models.ts';
import { pack, unpack } from '../src/view/parcelled.ts';
import { loose, lost, seen, snug, spare } from '../src/view/snug.ts';
import { type Bank, Terraces } from '../src/view/terraces.ts';

/** Every triangle as a line of text, sorted: two drawings with the same triangles look the same. */
const triangles = (g: T.BufferGeometry) => {
  const p = g.getAttribute('position'),
    c = g.getAttribute('color'),
    e = g.getAttribute('glow'),
    n = Math.min((g.index ?? p).count, g.drawRange.count),
    out: string[] = [];
  for (let i = 0; i < n; i += 3)
    out.push(
      [0, 1, 2]
        .map((k) => (g.index ? g.index.getX(i + k) : i + k))
        .map((v) => [p.getX(v), p.getY(v), p.getZ(v), c.getX(v), c.getZ(v), e.getX(v)].map((x) => x.toFixed(2)).join())
        .join(' '),
    );
  return out.sort();
};
const bytes = (g: T.BufferGeometry) =>
  [...Object.values(g.attributes), g.index].reduce(
    (n, a) => n + ((a as T.BufferAttribute | null)?.array.byteLength ?? 0),
    0,
  );

describe('dessins rangés serré', () => {
  const school = make('school:1:3:2:0:4:0');
  it('montre exactement les mêmes triangles, en bien moins de place', () => {
    const g = snug(school);
    expect(triangles(g)).toEqual(triangles(school));
    // 0.54 or 0.64 as the sine of the engine rounds its last digit: corners are only shared when they are equal.
    expect(bytes(g)).toBeLessThan(bytes(school) * 0.7);
  });
  it('ses faces regardent toujours du même côté', () => {
    const g = loose(snug(school)),
      [a, b] = [g.getAttribute('normal'), school.getAttribute('normal')];
    let worst = 0;
    for (let i = 0; i < b.count; i++)
      for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(a.getComponent(i, k) - b.getComponent(i, k)));
    expect(worst).toBeLessThan(0.005);
  });
  it('garde l’ordre des triangles quand quelqu’un les compte', () => {
    const [a, b] = [loose(snug(school)).getAttribute('position'), school.getAttribute('position')];
    expect(a.count).toBe(b.count);
    expect(Array.from(a.array)).toEqual(Array.from(b.array));
  });
  it('les fenêtres restent à leur place', () => {
    const [u, v] = [loose(snug(school)).getAttribute('win').array, school.getAttribute('win').array];
    let worst = 0;
    for (let i = 0; i < v.length; i++) worst = Math.max(worst, Math.abs(u[i] - v[i]));
    expect(worst).toBeLessThan(0.002);
  });
  it('voyage d’un cœur à l’autre sans rien perdre', () => {
    const g = snug(school);
    const before = triangles(g);
    expect(triangles(unpack(pack(g)[0]))).toEqual(before);
  });
  it('se casse en morceaux comme l’original', () => {
    const [a, b] = [shatter(snug(school), 3), shatter(school, 3)];
    expect(a.getAttribute('position').count).toBe(b.getAttribute('position').count);
    expect(a.getAttribute('normal').itemSize).toBe(3);
  });
});

describe('de loin, moins de triangles', () => {
  // A wall, a thin bar in front of it, a finely cut ball, a line painted on the ground.
  const build = () => {
    const k = new Kit(1);
    k.box(0, 0, 0, 0.5, 0.5, 0.1, '#ffffff');
    k.box(0, 0.1, 0.1, 0.4, 0.003, 0.003, '#222222');
    k.add(new T.SphereGeometry(0.1, 96, 64).translate(2, 0.2, 0), '#ffffff');
    k.box(0, 0, 1, 0.8, 0.01, 0.8, '#555555').box(0, 0.01, 1, 0.1, 0.001, 0.7, '#ffffff');
    return k.build();
  };
  const g = snug(build()),
    m = spare(new T.Mesh(g)),
    whole = g.drawRange.count;
  const drawn = (lost: number | null, own = 0) => {
    seen.lost = lost;
    m.userData.lost = own;
    (m.onBeforeRender as unknown as () => void)();
    const { start, count } = g.drawRange,
      p = g.getAttribute('position'),
      l = Array.from({ length: count }, (_, i) => new T.Vector3().fromBufferAttribute(p, g.index!.getX(start + i)));
    (m.onAfterRender as unknown as () => void)();
    seen.lost = 0;
    return l;
  };
  it('tout près, rien ne manque', () => {
    expect(drawn(null, 0)).toHaveLength(whole);
    expect(drawn(0)).toHaveLength(whole);
  });
  it('de loin, dix fois moins, mais tout est à sa place à un pixel près', () => {
    const l = drawn(null, 2);
    expect(l.length).toBeLessThan(whole / 10);
    const box = (q: T.Vector3[]) => new T.Box3().setFromPoints(q),
      [a, b] = [box(l), box(drawn(0))];
    expect(a.min.distanceTo(b.min)).toBeLessThan(0.03);
    expect(a.max.distanceTo(b.max)).toBeLessThan(0.03);
    // The ball is still round: all its corners are at its surface.
    const ball = l.filter((q) => q.x > 1.5);
    expect(ball.length).toBeGreaterThan(60);
    for (const q of ball) expect(q.distanceTo(new T.Vector3(2, 0.2, 0))).toBeCloseTo(0.1, 2);
  });
  it('une ligne peinte reste au-dessus de la chaussée', () => {
    const top = drawn(null, 3)
      .filter((q) => q.z > 0.5 && Math.abs(q.x) < 0.06)
      .map((q) => q.y);
    expect(Math.max(...top)).toBeCloseTo(0.011, 4);
  });
  it('qui vise ou heurte l’objet le trouve toujours en entier', () => {
    drawn(null, 3);
    expect(g.drawRange).toMatchObject({ start: 0, count: whole });
  });
  it('la liste courte n’arrive que quand le pixel est plus gros que l’écart', () => {
    expect(lost(0.01)).toBe(0);
    expect(lost(0.014)).toBe(1);
    expect(lost(1)).toBe(3);
  });
});

describe('murs de soutènement', () => {
  const scene = new T.Scene(),
    walls = new Terraces(scene, new T.MeshBasicMaterial());
  const shown = () => scene.children.filter((o) => o.visible && (o as T.Mesh).geometry.getAttribute('position'));
  const settle = (x: number, wide: number) => {
    for (let i = 0; i < 400; i++) walls.frame(x, 4, wide, false);
  };
  it('pierre par pierre tout près, d’une pièce au loin, jamais les deux ni aucun', async () => {
    const { S } = await import('../src/state.ts');
    void S;
    const bank: Bank = { x: 4, z: 4, dx: 0, dz: 1, top: 0.5, low: [0, 0] };
    // The walls of one plot, as `build` lays them.
    const l = walls as unknown as { blocks: Map<number, unknown> };
    const [mesh, far] = [new T.Mesh(), new T.Mesh(new T.BoxGeometry())];
    mesh.visible = false;
    scene.add(mesh, far);
    l.blocks.set(0, { key: '', list: [bank], mesh, far, laid: false, due: true });
    walls.frame(4, 4, 60, false);
    expect(shown()).toEqual([far]);
    settle(4, 6);
    expect(shown()).toEqual([mesh]);
    settle(400, 60);
    expect(shown()).toEqual([far]);
    expect(mesh.geometry.getAttribute('position')).toBeUndefined();
    walls.hide(true);
    settle(4, 6);
    expect(shown()).toEqual([]);
  });
});

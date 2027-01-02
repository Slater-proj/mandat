import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { Afar } from '../src/view/afar.ts';

const setup = () => {
  const scene = new T.Scene(),
    near = [0, 1, 2, 3].map(() => new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 50)),
    [plain, boxes] = [new T.BoxGeometry(), new T.BoxGeometry()],
    c = new Afar(
      scene,
      () => near,
      (_, tier) => (tier > 1 ? boxes : plain),
    ),
    cam = new T.PerspectiveCamera(58, 1.6);
  cam.position.set(10, 0.1, 10);
  return { scene, c, cam, plain, boxes };
};
describe('véhicules vus de la rue', () => {
  it('détaillés tout près, simples plus loin, quelques boîtes à l’horizon', () => {
    const { c, cam } = setup();
    c.begin(cam);
    expect([2, 15, 60].map((d) => c.tier(10 + d, 10, false))).toEqual([0, 1, 2]);
    // A bicycle is smaller: it turns into boxes sooner.
    expect(c.tier(25, 10, true)).toBe(2);
  });
  it('dans la lunette, une voiture lointaine redevient détaillée', () => {
    const { c, cam } = setup();
    cam.fov = 12;
    c.begin(cam);
    expect(c.tier(40, 10, false)).toBe(0);
  });
  it('sur la carte, rien ne change', () => {
    const { c } = setup();
    c.begin(null);
    expect(c.tier(500, 10, false)).toBe(0);
  });
  it('dessine chacune une fois, et plus rien quand elles sont parties', () => {
    const { scene, c, cam, plain, boxes } = setup(),
      shown = () => scene.children.filter((o) => o.visible) as T.InstancedMesh[];
    c.begin(cam);
    for (const x of [1, 2, 3]) c.put(1, 1, new T.Matrix4().setPosition(x, 0, 0), new T.Color('red'));
    c.put(1, 2, new T.Matrix4(), new T.Color('red'));
    c.end();
    expect(
      shown().map((o) => [o.geometry === plain ? 'simple' : o.geometry === boxes ? 'boites' : '?', o.count]),
    ).toEqual([
      ['simple', 3],
      ['boites', 1],
    ]);
    c.begin(null);
    c.end();
    expect(shown()).toEqual([]);
  });
});

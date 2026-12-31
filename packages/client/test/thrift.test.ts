import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { thrift } from '../src/view/thrift.ts';

describe('envois à la carte graphique', () => {
  const crowd = () => {
    const m = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1000),
      s = new T.Scene();
    s.add(m);
    m.count = 5;
    thrift(s);
    return { m, s, a: m.instanceMatrix };
  };
  it('n’envoie que ceux qu’on voit', () => {
    const { m, s, a } = crowd();
    a.needsUpdate = true;
    thrift(s);
    expect(a.updateRanges).toEqual([{ start: 0, count: 80 }]);
    m.count = 1000;
    a.needsUpdate = true;
    thrift(s);
    expect(a.updateRanges).toEqual([]);
  });
  it('envoie le reste quand il apparaît, même si personne n’a bougé', () => {
    const { m, s, a } = crowd();
    a.needsUpdate = true;
    thrift(s);
    const v = a.version;
    m.count = 3;
    thrift(s);
    expect(a.version).toBe(v);
    m.count = 9;
    thrift(s);
    expect(a.version).toBe(v + 1);
    expect(a.updateRanges).toEqual([{ start: 0, count: 144 }]);
  });
});
it('laisse de côté une liste vide, et la reprend dès que quelqu’un y entre', () => {
  const m = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 100),
    s = new T.Scene(),
    eye = new T.PerspectiveCamera();
  s.add(m);
  m.count = 0;
  thrift(s);
  expect(m.layers.test(eye.layers)).toBe(false);
  m.count = 1;
  expect(m.layers.test(eye.layers)).toBe(true);
  m.layers.mask = 0;
  expect(m.layers.test(eye.layers)).toBe(false);
});
describe('listes réécrites à l’identique', () => {
  it('ne renvoie rien tant que rien n’a changé, puis renvoie', () => {
    const m = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 100),
      s = new T.Scene(),
      a = m.instanceMatrix,
      write = (x: number) => {
        m.setMatrixAt(2, new T.Matrix4().makeTranslation(x, 0, 0));
        a.needsUpdate = true;
        thrift(s);
        return a.version;
      };
    s.add(m);
    m.count = 3;
    thrift(s);
    const v = write(1);
    expect(write(1)).toBe(v);
    expect(write(1)).toBe(v);
    expect(write(2)).toBe(v + 1);
    expect(a.updateRanges).toEqual([{ start: 0, count: 48 }]);
    // One more to draw: what was never sent goes, even if what was sent has not moved.
    m.count = 4;
    expect(write(2)).toBe(v + 2);
  });
});

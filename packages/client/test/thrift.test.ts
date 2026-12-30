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

import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { Errands, finish, type Job } from '../src/view/errands.ts';
import { cull, grove, Sight } from '../src/view/grove.ts';

const row = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    m: new T.Matrix4().makeTranslation(i, 0, 0),
    c: new T.Color(i / n, 0, 0),
  }));
const cam = (x: number, half: number) => {
  const c = new T.OrthographicCamera(-half, half, half, -half, 0.1, 500);
  c.position.set(x + 50, 50, 50);
  c.lookAt(x, 0, 0);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  return c;
};
const xs = (m: T.InstancedMesh) => Array.from({ length: m.count }, (_, i) => m.instanceMatrix.array[i * 16 + 12]);

describe('plantes à l’écran', () => {
  const mesh = () => grove(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), row(100));
  it('ne garde que celles que la caméra montre, avec leur couleur', () => {
    const m = mesh(),
      s = new Sight();
    s.aim(cam(50, 5), 1);
    cull(m, s);
    expect(m.count).toBeGreaterThan(4);
    expect(m.count).toBeLessThan(25);
    expect(xs(m)).toContain(50);
    expect(m.instanceColor!.array[0]).toBeCloseTo(new T.Color(xs(m)[0] / 100, 0, 0).r, 5);
  });
  it('les retrouve toutes en reculant, ou une fois au sol', () => {
    const m = mesh(),
      s = new Sight();
    for (const x of [10, 80, 40]) {
      s.aim(cam(x, 4), 0);
      cull(m, s);
      expect(xs(m)).toContain(x);
    }
    s.on = false;
    expect(cull(m, s)).toBe(100);
    expect(xs(m)).toEqual(Array.from({ length: 100 }, (_, i) => i));
  });
});
describe('gros travaux étalés', () => {
  function* count(l: number[], n: number, tag = 0): Job {
    for (let i = 0; i < n; i++) {
      l.push(tag + i);
      yield;
    }
  }
  it('s’arrête quand le temps imparti est écoulé, et finit plus tard', () => {
    let t = 0;
    const l: number[] = [],
      e = new Errands(() => t++);
    e.start('a', count(l, 10));
    e.step(4);
    expect(l.length).toBeLessThan(6);
    expect(e.busy('a')).toBe(true);
    for (let i = 0; i < 5; i++) e.step(4);
    expect(l).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(e.busy()).toBe(false);
  });
  it('un travail relancé repart de zéro, sans que l’ancien continue', () => {
    let t = 0;
    const l: number[] = [],
      e = new Errands(() => t++);
    e.start('a', count(l, 5));
    e.step(1);
    e.start('a', count(l, 3, 100));
    for (let i = 0; i < 9; i++) e.step(1);
    expect(l.slice(-3)).toEqual([100, 101, 102]);
    expect(l.filter((v) => v > 1 && v < 100)).toEqual([]);
  });
  it('finish fait tout d’un coup', () => {
    const l: number[] = [];
    finish(count(l, 4));
    expect(l.length).toBe(4);
  });
});

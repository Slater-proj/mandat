import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { Errands, finish, type Job } from '../src/view/errands.ts';
import { cull, grove, hold, Sight, sift } from '../src/view/grove.ts';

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
    // One in two comes first: from very high, that half stands for all.
    expect([...xs(m)].sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i));
    expect(cull(m, s, true)).toBe(50);
    expect(xs(m).every((x) => x % 2 === 0)).toBe(true);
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

describe('ce que voit un piéton', () => {
  const s = new Sight(),
    eye = new T.PerspectiveCamera(58, 1.6, 0.02, 150);
  eye.position.set(10, 1, 10);
  eye.lookAt(20, 1, 10);
  eye.updateMatrixWorld();
  it('devant lui et tout près, rien ne disparaît', () => {
    s.walk(eye, 45);
    for (const [x, z] of [
      [12, 10],
      [50, 10],
      [30, 28],
      [4, 10],
    ])
      expect(s.ahead(x, z), `${x},${z}`).toBe(true);
  });
  it('loin derrière ou trop loin, on ne dessine pas', () => {
    s.walk(eye, 45);
    expect(s.ahead(-20, 10)).toBe(false);
    expect(s.ahead(60, 10)).toBe(false);
  });
  it('vu de la carte, la question ne se pose plus', () => {
    s.walk(null);
    expect(s.ahead(-500, 10)).toBe(true);
  });
  const from = (x: number, to: [number, number, number]) => {
    const c = new T.PerspectiveCamera(58, 1.6, 0.02, 150);
    c.position.set(x, 0.12, 0);
    c.lookAt(...to);
    c.updateMatrixWorld();
    return c;
  };
  const town = () => {
    const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 100);
    row(100).forEach((o, i) => {
      m.setMatrixAt(i, o.m);
      m.setColorAt(i, o.c);
    });
    hold(m);
    return m;
  };
  it('les immeubles loin dans son dos ne sont pas dessinés, les proches et ceux de devant oui', () => {
    const m = town(),
      see = new Sight();
    see.face(from(50, [60, 0.12, 0]));
    const shown = sift(m, see);
    for (let i = 47; i < 100; i++) expect(shown, `immeuble ${i}`).toContain(i);
    expect(shown).not.toContain(20);
    expect(m.count).toBe(shown.length);
    expect(xs(m)).toEqual(shown);
  });
  it('en tournant la tête d’un cheveu, rien ne manque au bord de l’image', () => {
    const see = new Sight(),
      exact = new T.Frustum();
    for (let a = 0; a < 6.3; a += 0.2) {
      see.face(from(0, [Math.cos(a), 0.12, Math.sin(a)]));
      const turned = from(0, [Math.cos(a + 0.08), 0.12, Math.sin(a + 0.08)]);
      exact.setFromProjectionMatrix(turned.projectionMatrix.clone().multiply(turned.matrixWorld.clone().invert()));
      for (let b = 0; b < 6.3; b += 0.05)
        for (const d of [12, 40, 90]) {
          const ball = new T.Sphere(new T.Vector3(Math.cos(b) * d, 0.5, Math.sin(b) * d), 0.7);
          if (exact.intersectsSphere(ball))
            expect(see.behind(ball.center.x, 0.5, ball.center.z, 0.7), `${a} ${b} ${d}`).toBe(false);
        }
    }
  });
  it('un pilote qui regarde droit vers le sol voit ce qui est sous lui', () => {
    const see = new Sight(),
      c = from(50, [50.01, -10, 0]);
    c.position.y = 40;
    c.lookAt(50.01, 0, 0);
    c.updateMatrixWorld();
    see.face(c);
    expect(sift(town(), see)).toContain(50);
  });
  it('de retour sur la carte, tout est là', () => {
    const m = town(),
      see = new Sight();
    see.face(from(50, [60, 0.12, 0]));
    sift(m, see);
    see.face(null);
    expect(sift(m, see)).toHaveLength(100);
  });
});

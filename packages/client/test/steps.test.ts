// Setting off, stopping, turning on the spot and going up a slope: feet stay where they are put.
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { beforeAll, expect, it } from 'vitest';
import { Actor, CM, clips, type Look, library, reached } from '../src/view/cast.ts';
import type { Pose } from '../src/view/poses.ts';

const STAND: Pose = { lay: 0, lean: 0, roll: 0, legs: [0, 0, 0, 0], arms: [0, 0, 0, 0] } as unknown as Pose;

const raw = (name: string) => readFileSync(new URL(`../public/real/people/${name}`, import.meta.url));
let look: Look;
beforeAll(async () => {
  globalThis.fetch = (async (u: string) => {
    const b = raw(String(u).split('/').at(-1)!);
    return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
  }) as unknown as typeof fetch;
  await library();
  const b = raw('00.bin'),
    n = b.readUInt32LE(0),
    { arrays, ...head } = JSON.parse(b.subarray(4, 4 + n).toString()),
    list = (k: string) => {
      const [, at, l] = arrays[k];
      return new Float32Array(b.buffer.slice(b.byteOffset + 4 + n + at, b.byteOffset + 4 + n + at + l * 4));
    };
  look = {
    near: new T.BufferGeometry(),
    far: new T.BufferGeometry(),
    rest: list('rest'),
    inv: list('inv'),
    tall: head.tall ?? 175,
    woman: false,
  } as unknown as Look;
});
type P = { x: number; y: number; z: number };
/** Lives `s` seconds, `at(t)` being the place and heading; returns both toes in the world, in centimetres. */
function live(s: number, at: (t: number) => { x?: number; y?: number; z?: number; a?: number }, act?: string) {
  const o = new Actor(look, 'p7', new T.Scene()),
    dt = 1 / 60,
    feet: { t: number; clip: string; l: P; r: P; head: P; hand: P }[] = [],
    q = o as unknown as { p: T.Vector3[]; clip: string };
  for (let t = 0; t < s; t += dt) {
    const { x = 0, y = 0, z = 0, a = 0 } = at(t);
    o.update(dt, { key: 'p7', kind: 'man', act } as never, x, y, z, a, 1, STAND, false, () => new T.Object3D());
    const w = (i: number) => {
      const p = q.p[i].clone().applyAxisAngle(new T.Vector3(0, 1, 0), a);
      return { x: p.x + x / CM, y: p.y + (o as unknown as { y: number }).y / CM, z: p.z + z / CM };
    };
    const i = names.map((n) => bones.indexOf(n));
    feet.push({ t, clip: q.clip, l: w(i[0]), r: w(i[1]), head: w(i[2]), hand: w(i[3]) });
  }
  return feet;
}
const names = ['Bip01_L_Toe0', 'Bip01_R_Toe0', 'Bip01_Head', 'Bip01_R_Hand'];
const bones = (() => {
  const b = raw('moves.bin');
  return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()).bones as string[];
})();
/** The most a foot moves on the ground while it carries the body, in centimetres, over one picture. */
const skid = (l: ReturnType<typeof live>) => {
  let most = 0;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]],
      k = b.l.y < b.r.y ? 'l' : 'r';
    most = Math.max(most, Math.hypot(b[k].x - a[k].x, b[k].z - a[k].z));
  }
  return most;
};
it('les mouvements joués une fois suivent la distance ou l’angle', () => {
  const c = clips();
  for (const k of ['start', 'stop', 'left', 'right', 'startF', 'stopF', 'leftF', 'rightF']) {
    expect(c[k].way, k).toHaveLength(c[k].n);
    expect(reached(c[k], 0)).toBeLessThan(0.7);
    expect(reached(c[k], 1e4)).toBeCloseTo(c[k].s);
  }
});
it('on démarre d’un pas, on s’arrête en posant le pied', () => {
  const v = 1.4 * (100 * CM),
    l = live(5, (t) => ({ z: Math.min(2.5, Math.max(0, t - 1)) * v })),
    seen = new Set(l.map((q) => q.clip));
  expect([...seen]).toEqual(expect.arrayContaining(['start', 'stop']));
  // One picture of a walk covers more than two centimetres: the foot on the ground hardly moves.
  expect(skid(l.filter((q) => q.t > 1.6 && q.t < 3.4))).toBeLessThan(1.2);
  // Standing at the end, both feet under the body.
  const e = l.at(-1)!;
  expect(Math.abs(e.l.z - e.r.z)).toBeLessThan(40);
});
it('on pivote en déplaçant les pieds, jamais sur une plaque tournante', () => {
  const l = live(4, (t) => ({ a: Math.min(1, Math.max(0, (t - 1) / 1.8)) * (Math.PI / 2) }));
  expect(l.some((q) => q.clip === 'left')).toBe(true);
  expect(Math.max(...l.map((q) => Math.max(q.l.y, q.r.y))) - l[0].l.y).toBeGreaterThan(3);
});
it('en montée, le pied de devant se pose plus haut', () => {
  const v = 1.2 * (100 * CM),
    l = live(5, (t) => ({ z: t * v, y: t * v * 0.5 })).filter((q) => q.t > 2);
  // Every time a foot carries the body it is on the slope, not in it.
  for (const q of l) {
    const low = q.l.y - q.l.z * 0.5 < q.r.y - q.r.z * 0.5 ? q.l : q.r;
    expect(Math.abs(low.y - low.z * 0.5 - 2), `t ${q.t}`).toBeLessThan(9);
  }
});
it('de près aussi, on lance, on grimpe et on joue de la guitare', () => {
  const at = () => ({}),
    idle = live(2, at).at(-1)!;
  expect(live(2, at, 'aim').at(-1)!.hand.y).toBeGreaterThan(idle.hand.y + 60);
  expect(live(2, at, 'climb').at(-1)!.hand.y).toBeGreaterThan(idle.hand.y + 60);
  expect(live(2, at, 'strum').at(-1)!.hand.y).toBeGreaterThan(idle.hand.y + 15);
});

import { readFileSync } from 'node:fs';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { astride, type Bones, joint, MOUNTS } from '../src/view/mount.ts';

/** Reads a file of tools/pack. */
function file(name: string) {
  const b = readFileSync(new URL(`../public/real/people/${name}`, import.meta.url)),
    n = b.readUInt32LE(0),
    head = JSON.parse(b.subarray(4, 4 + n).toString());
  return {
    head,
    floats: (k: string) => {
      const [, at, l] = head.arrays[k];
      return new Float32Array(b.buffer.slice(b.byteOffset + 4 + n + at, b.byteOffset + 4 + n + at + l * 4));
    },
  };
}
const { head } = file('moves.bin'),
  B: Record<string, number> = Object.fromEntries(
    head.bones.map((b: string, i: number) => [b.replace('Bip01_', ''), i]),
  ),
  grown = (head.cast as { id: string; kind: string }[]).filter((c) => !/girl|boy/.test(c.kind)),
  bones = (id: string): Bones => {
    const f = file(`${id}.bin`);
    return { parents: head.parents, B, rest: f.floats('rest'), inv: f.floats('inv') };
  };

describe('à deux roues', () => {
  it('un membre plié atteint son but sans changer de longueur, et plie du bon côté', () => {
    const [a, b] = [new T.Vector3(0, 90, 0), new T.Vector3(3, 30, 20)],
      k = joint(a, b, 42, 40, new T.Vector3(0, 0, 1));
    expect(k.distanceTo(a)).toBeCloseTo(42, 4);
    expect(k.distanceTo(b)).toBeCloseTo(40, 4);
    expect(k.z).toBeGreaterThan(10);
  });
  for (const on of ['ride', 'moto', 'kick'] as const)
    it(`${on} : assis sur la selle, mains aux poignées et pieds aux pédales, quel que soit le corps`, () => {
      const q = MOUNTS[on];
      for (const c of grown)
        for (const u of [0, 0.2, 0.5, 0.75]) {
          const s = bones(c.id),
            { p } = astride(s, q, u),
            at = (n: string) => p[B[n]],
            hips = at('L_Thigh').clone().add(at('R_Thigh')).multiplyScalar(0.5);
          expect(hips.distanceTo(new T.Vector3(...q.hips)), c.id).toBeLessThan(0.5);
          for (const [k, side, half] of [
            ['L', 1, 0],
            ['R', -1, Math.PI],
          ] as const) {
            const w = u * Math.PI * 2 + half,
              pedal = new T.Vector3(
                side * q.rest[0],
                q.rest[1] + Math.cos(w) * q.crank,
                q.rest[2] + Math.sin(w) * q.crank + (side * (q.stride ?? 0)) / 2,
              ),
              grip = new T.Vector3(side * q.grip[0], q.grip[1], q.grip[2]);
            // The ball of the foot on the pedal, the knuckles just over the bar.
            const ball = at(`${k}_Toe0`);
            expect(Math.hypot(ball.y - pedal.y, ball.z - pedal.z), `${c.id} ${k} pied ${u}`).toBeLessThan(4);
            expect(at(`${k}_Finger2`).distanceTo(grip), `${c.id} ${k} main`).toBeLessThan(6);
            // Knees point forward and never touch the ground, elbows stay under the shoulders.
            expect(at(`${k}_Calf`).z).toBeGreaterThan(at(`${k}_Thigh`).z);
            expect(at(`${k}_Forearm`).y).toBeLessThan(at(`${k}_UpperArm`).y);
            // No bone longer or shorter than it is.
            for (const [n, m] of [
              ['Calf', 'Thigh'],
              ['Foot', 'Calf'],
              ['Hand', 'Forearm'],
            ]) {
              const l = new T.Vector3(...s.rest.subarray(B[`${k}_${n}`] * 7, B[`${k}_${n}`] * 7 + 3)).length();
              expect(at(`${k}_${n}`).distanceTo(at(`${k}_${m}`))).toBeCloseTo(l, 2);
            }
          }
          expect(at('Head').y).toBeGreaterThan(hips.y + 45);
        }
    });
  it('un pied monte quand l’autre descend, et le tour se referme', () => {
    const s = bones(grown[0].id),
      y = (u: number, n: string) => astride(s, MOUNTS.ride, u).p[B[n]].y;
    for (const u of [0, 0.3, 0.6]) expect(y(u, 'L_Foot')).toBeCloseTo(y(u + 0.5, 'R_Foot'), 0);
    expect(y(0, 'L_Foot')).toBeGreaterThan(y(0.5, 'L_Foot') + 20);
    expect(y(1, 'L_Foot')).toBeCloseTo(y(0, 'L_Foot'), 3);
  });
});

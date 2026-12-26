import { readFileSync } from 'node:fs';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { GESTURES, posture, toolOf } from '../src/view/gestures.ts';
import type { Bones } from '../src/view/mount.ts';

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
  crew = (head.cast as { id: string; kind: string }[])
    .filter((c) => c.kind === 'builder')
    .map(({ id }): [string, Bones] => {
      const f = file(`${id}.bin`);
      return [id, { parents: head.parents, B, rest: f.floats('rest'), inv: f.floats('inv') }];
    });

describe('gestes des métiers', () => {
  it('il y a des ouvriers à qui les apprendre', () => expect(crew.length).toBeGreaterThan(0));
  for (const [name, g] of Object.entries(GESTURES))
    it(`${name} : les mains sur l’outil, les pieds par terre, sans à-coup`, () => {
      for (const [id, s] of crew) {
        let was: T.Vector3[] | null = null;
        for (let i = 0; i <= g.n; i++) {
          const q = g.at((i % g.n) / g.n),
            { p, hold } = posture(s, q),
            at = (n: string) => p[B[n]],
            tool = toolOf(q, new T.Matrix4());
          // Whoever holds a handle has it in the hand, wherever along it.
          for (const [i, what] of [q.left, q.right].entries())
            if (typeof what === 'number') {
              const on = hold[i].clone().applyMatrix4(tool.clone().invert());
              expect(Math.hypot(on.x, on.y)).toBeLessThan(0.01);
              expect(on.z).toBeGreaterThan(-6);
            }
          for (const [k, grip, foot] of [
            ['L', hold[0], q.l],
            ['R', hold[1], q.r],
          ] as const) {
            expect(at(`${k}_Finger2`).distanceTo(grip), `${id} ${k} main ${i}`).toBeLessThan(11);
            expect(at(`${k}_Toe0`).distanceTo(new T.Vector3(...foot)), `${id} ${k} pied ${i}`).toBeLessThan(7);
            // Knees bend forward, and nothing goes under the ground.
            expect(Math.min(at(`${k}_Calf`).y, at(`${k}_Hand`).y)).toBeGreaterThan(1);
          }
          // From one picture to the next, no joint moves faster than an arm can swing a hammer.
          if (was)
            for (const [b, o] of p.entries())
              expect(o.distanceTo(was[b]) / (g.s / g.n), `${id} ${head.bones[b]} ${i}`).toBeLessThan(1500);
          was = p;
        }
      }
    });
});

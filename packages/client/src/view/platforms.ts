/**
 * Platforms as long as the trains that stop there. A station is two cells wide and a train four and a half: outside the
 * building, the platforms go on along the track, on the sides that are free, and stop short of a level crossing.
 */
import { cx, cy, idx, type LineDTO, MAP } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { bend } from './bends.ts';
import { Kit } from './models.ts';
import { CAR, TRAIN } from './traffic.ts';
import { TRACK } from './ways.ts';

/** From the middle of a track to the edge of the platform: a hand's width beside the coaches. */
const EDGE = 0.083,
  /** Three metres and a half, or what is left of the cell beside a double track. */
  WIDE = 0.24,
  HIGH = 0.046,
  STEP = 0.125,
  /** Shorter than that, it would lead nowhere. */
  SHORT = 0.7;
export interface Halt {
  /** Cross-sections: middle of the track, unit vector along it, in order. */
  l: { x: number; z: number; dx: number; dz: number }[];
  /** 1 on the right of the line, -1 on its left. */
  side: 1 | -1;
  /** Offsets of its edges from the middle of the line. */
  a: number;
  b: number;
}
const free = (x: number, z: number) => {
  const [X, Y] = [Math.floor(x), Math.floor(z)];
  if (X < 0 || Y < 0 || X >= MAP || Y >= MAP) return false;
  const i = idx(X, Y);
  return !S.road[i] && !S.at[i] && !S.span[i];
};
/** Where platforms are needed along these lines. The same stretch of track serves several lines: laid once. */
export function halts(lines: LineDTO[]): Halt[] {
  const out: Halt[] = [],
    done = new Set<string>(),
    long = TRAIN * CAR;
  for (const l of lines) {
    if (l.k !== 'train' || l.p.length < 2) continue;
    const ends: [number, number][] = [[0, 1]];
    if (l.b >= 0 && !l.ring) ends.push([l.len, -1]);
    for (const [from, way] of ends)
      for (const side of [1, -1] as const) {
        let run: Halt | null = null;
        const close = () => {
          if (run && run.l.length * STEP > SHORT) out.push(run);
          run = null;
        };
        for (let e = 0; e <= Math.min(long, l.len / 2); e += STEP) {
          const q = bend(l.p, from + e * way, true),
            n = idx(Math.max(0, Math.min(MAP - 1, Math.floor(q.x))), Math.max(0, Math.min(MAP - 1, Math.floor(q.z)))),
            a = (S.rail[n] > 1 ? TRACK : 0) + EDGE,
            b = Math.min(a + WIDE, 0.485),
            [ux, uz] = [-q.dz * way * side, q.dx * way * side],
            key = `${Math.round(q.x * 8)},${Math.round(q.z * 8)},${Math.round(ux)},${Math.round(uz)}`,
            ok =
              !done.has(key) &&
              Math.abs(q.up) < 0.05 &&
              // Another track leaves on this side: the platform would cross it.
              !S.rail[
                idx(
                  Math.max(0, Math.min(MAP - 1, cx(n) + Math.round(ux))),
                  Math.max(0, Math.min(MAP - 1, cy(n) + Math.round(uz))),
                )
              ] &&
              [a, b].every((o) => free(q.x + ux * o, q.z + uz * o));
          if (!ok || (run && (run as Halt).a !== a)) close();
          if (!ok) continue;
          done.add(key);
          run ??= { l: [], side, a, b };
          run.l.push({ x: q.x, z: q.z, dx: q.dx * way, dz: q.dz * way });
        }
        close();
      }
  }
  return out;
}
/** One geometry for all of them. `y`: height of the ground under a track. */
export function platforms(l: Halt[], y: (x: number, z: number) => number): T.BufferGeometry {
  const k = new Kit(5);
  for (const h of l) {
    const way = h.side,
      at = (i: number, o: number, up: number): [number, number, number] => {
        const q = h.l[i],
          // The last steps go down to the ballast: one can get off with a pushchair, or run after a hat.
          ramp = Math.min(1, (Math.min(i, h.l.length - 1 - i) * STEP) / 0.24);
        return [q.x - q.dz * o * way, y(q.x, q.z) + 0.004 + up * ramp, q.z + q.dx * o * way];
      },
      strip = (o0: number, u0: number, o1: number, u1: number, c: string) => {
        const p: number[] = [];
        for (let i = 1; i < h.l.length; i++) {
          const [A, B, C, D] = [at(i - 1, o0, u0), at(i, o0, u0), at(i, o1, u1), at(i - 1, o1, u1)];
          p.push(...(way > 0 ? [...A, ...C, ...B, ...A, ...D, ...C] : [...A, ...B, ...C, ...A, ...C, ...D]));
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
        g.computeVertexNormals();
        k.add(g, c);
      };
    strip(h.a, -0.03, h.a, HIGH, '#a49e92');
    strip(h.a, HIGH, h.a + 0.016, HIGH, '#f1efe8');
    strip(h.a + 0.016, HIGH, h.a + 0.034, HIGH, '#cfcabd');
    strip(h.a + 0.034, HIGH, h.a + 0.046, HIGH, '#f0c848');
    strip(h.a + 0.046, HIGH, h.b, HIGH, '#cfcabd');
    strip(h.b, HIGH, h.b, -0.03, '#a49e92');
    // Lamps, benches, a glass shelter in the middle.
    const n = h.l.length,
      mid = n >> 1,
      each = Math.round(0.95 / STEP);
    for (let i = 3; i < n - 3; i++) {
      const q = h.l[i],
        turn = Math.atan2(-q.dz, q.dx),
        put = (o: number, up: number, w: number, tall: number, d: number, c: string, glow = 0) => {
          const [X, Y, Z] = at(i, o, HIGH);
          k.box(X, Y + up, Z, w, tall, d, c, glow, turn);
        },
        back = h.b - 0.02;
      if (i === mid && h.b - h.a > 0.17) {
        // Its frame, three panes, a roof that looks at the track, a bench inside.
        put(back, 0, 0.42, 0.155, 0.003, '#a9c4cc', 0.12);
        for (const [t, s] of [
          [i - 1, 1],
          [i + 2, -1],
        ] as const) {
          const [X, Y, Z] = at(Math.max(0, Math.min(n - 1, t)), back - 0.035, HIGH);
          k.box(X + q.dx * 0.04 * s * -1, Y, Z + q.dz * 0.04 * s * -1, 0.003, 0.155, 0.07, '#a9c4cc', 0.12, turn);
        }
        put(back - 0.04, 0.155, 0.46, 0.008, 0.12, '#2f5a4c');
        put(back - 0.018, 0.032, 0.3, 0.005, 0.024, '#8a5f3c');
        for (const s of [-1, 1]) {
          const [X, Y, Z] = at(i, back - 0.018, HIGH);
          k.box(X + q.dx * s * 0.11, Y, Z + q.dz * s * 0.11, 0.006, 0.032, 0.02, '#3a4147', 0, turn);
        }
      } else if (i % each === 4 && Math.abs(i - mid) > 2) {
        put(back, 0, 0.007, 0.26, 0.007, '#2f5a4c');
        put(back - 0.03, 0.258, 0.012, 0.006, 0.07, '#2f5a4c');
        put(back - 0.045, 0.253, 0.018, 0.005, 0.034, '#fff3d0', 0.95);
      } else if (i % each === 0 && Math.abs(i - mid) > 2) {
        put(back - 0.006, 0.028, 0.11, 0.005, 0.024, '#8a5f3c');
        put(back + 0.006, 0.038, 0.11, 0.024, 0.004, '#8a5f3c');
        put(back - 0.006, 0, 0.09, 0.028, 0.006, '#3a4147');
      }
    }
  }
  return k.build();
}

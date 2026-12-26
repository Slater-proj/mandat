/** Height of what is laid on the ground of a building site, streets, kerbs and yards, read from their own drawing. */
import type * as T from 'three';
import { BARE, FINE, NODES } from '../drive/soil.ts';

/** `keep`: is this triangle part of a surface one drives on? Given the height of its middle and its place. */
export function lay(
  out: Float32Array,
  g: T.BufferGeometry,
  x0: number,
  z0: number,
  keep: (x: number, y: number, z: number) => boolean,
  range: [number, number] = [0, Number.POSITIVE_INFINITY],
  at: T.Matrix4 | null = null,
) {
  const p = g.getAttribute('position');
  if (!p) return;
  const a = p.array,
    ix = g.index,
    end = Math.min(range[1] * 3, ix ? ix.count : p.count),
    e = at?.elements,
    v = [0, 0, 0, 0, 0, 0, 0, 0, 0],
    side = (NODES - 1) / FINE;
  for (let t = range[0] * 3; t + 2 < end; t += 3) {
    for (let k = 0; k < 3; k++) {
      const o = (ix ? ix.getX(t + k) : t + k) * 3,
        [x, y, z] = [a[o], a[o + 1], a[o + 2]];
      if (e) {
        v[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
        v[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        v[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      } else [v[k * 3], v[k * 3 + 1], v[k * 3 + 2]] = [x, y, z];
    }
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = v,
      lx = Math.min(ax, bx, cx) - x0,
      hx = Math.max(ax, bx, cx) - x0,
      lz = Math.min(az, bz, cz) - z0,
      hz = Math.max(az, bz, cz) - z0;
    if (hx < 0 || hz < 0 || lx > side || lz > side) continue;
    const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az),
      // Walls, kerbs seen from the side: too steep to stand on.
      up = Math.hypot((by - ay) * (cz - az) - (cy - ay) * (bz - az), (by - ay) * (cx - ax) - (cy - ay) * (bx - ax));
    if (
      Math.abs(d) < 1e-9 ||
      up > Math.abs(d) * 0.6 ||
      !keep((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3)
    )
      continue;
    for (let j = Math.max(0, Math.ceil(lz * FINE)); j <= Math.min(NODES - 1, Math.floor(hz * FINE)); j++)
      for (let i = Math.max(0, Math.ceil(lx * FINE)); i <= Math.min(NODES - 1, Math.floor(hx * FINE)); i++) {
        const [x, z] = [x0 + i / FINE, z0 + j / FINE],
          u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d,
          w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
        if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
        const n = j * NODES + i;
        out[n] = Math.max(out[n], ay + u * (by - ay) + w * (cy - ay));
      }
  }
}
export const bare = () => new Float32Array(NODES * NODES).fill(BARE);

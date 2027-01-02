/**
 * A vehicle seen from so far that it is six pixels long: a few boxes cut out of its real shape, with its real colours.
 * Drawn from the detailed model, whatever it is, so that a new one needs nothing more.
 */
import * as T from 'three';

/** What one face of a slice is made of: colours weighed by their surface, for each way of shining. Paint is apart. */
type Coat = Map<string, [area: number, r: number, g: number, b: number, glow: number]>;
/** White parts take the colour of the owner (see ROLES_C in view.ts): mixed with anything else, they would lose it. */
const PAINT = 0.97;
interface Slice {
  /** Half width and top of the lower part, then of the upper one. */
  wide: [number, number];
  high: [number, number];
  low: number;
  side: [Coat, Coat];
  top: Coat;
}
const SPOTS = 6;

export function outline(geo: T.BufferGeometry, cuts = 6): T.BufferGeometry {
  const P = geo.attributes.position,
    C = geo.attributes.color,
    G = geo.attributes.glow,
    ix = geo.index;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!,
    mid = min.y + (max.y - min.y) * 0.52,
    deep = (max.z - min.z) / cuts,
    slices = Array.from(
      { length: cuts },
      (): Slice => ({
        wide: [0, 0],
        high: [min.y, mid],
        low: max.y,
        side: [new Map(), new Map()],
        top: new Map(),
      }),
    ),
    ends: [Coat, Coat] = [new Map(), new Map()],
    [a, b, c, n, q] = Array.from({ length: 5 }, () => new T.Vector3()),
    lay = (m: Coat, i: number, w: number) => {
      const g = G ? G.getX(i) : 0,
        [x, y, z] = [C.getX(i), C.getY(i), C.getZ(i)],
        k = Math.min(x, y, z) >= PAINT ? 'paint' : `${g}`,
        o = m.get(k) ?? [0, 0, 0, 0, g];
      m.set(k, [o[0] + w, o[1] + x * w, o[2] + y * w, o[3] + z * w, g]);
    },
    count = (ix ?? P).count;
  for (let t = 0; t < count; t += 3) {
    const [i, j, k] = [t, t + 1, t + 2].map((v) => (ix ? ix.getX(v) : v));
    a.fromBufferAttribute(P, i);
    b.fromBufferAttribute(P, j);
    c.fromBufferAttribute(P, k);
    n.copy(b).sub(a).cross(q.copy(c).sub(a));
    const area = n.length() / 2;
    if (area < 1e-9) continue;
    n.normalize();
    // Large faces run over several slices: each is asked at a few places.
    for (let u = 0; u <= SPOTS; u++)
      for (let v = 0; v <= SPOTS - u; v++) {
        q.copy(a)
          .addScaledVector(b, u / SPOTS)
          .addScaledVector(c, v / SPOTS)
          .addScaledVector(a, -(u + v) / SPOTS);
        const s = slices[Math.min(cuts - 1, Math.max(0, Math.floor((q.z - min.z) / deep)))],
          up = q.y > mid ? 1 : 0;
        s.wide[up] = Math.max(s.wide[up], Math.abs(q.x));
        s.high[up] = Math.max(s.high[up], q.y);
        s.low = Math.min(s.low, q.y);
        if (n.y > 0.6) lay(s.top, i, area);
        else if (Math.abs(n.x) > 0.5) lay(s.side[up], i, area);
        else if (Math.abs(n.z) > 0.5) lay(ends[n.z > 0 ? 1 : 0], i, area);
      }
  }
  const [p, nn, col, glow] = [[], [], [], []] as number[][],
    quad = (l: number[][], N: number[], coat: Coat, spare: Coat) => {
      const from = coat.size ? coat : spare,
        v = [...from.values()].sort((x, y) => y[0] - x[0])[0] ?? [1, 0.5, 0.5, 0.5, 0];
      for (const e of [0, 1, 2, 0, 2, 3]) {
        p.push(...l[e]);
        nn.push(...N);
        col.push(v[1] / v[0], v[2] / v[0], v[3] / v[0]);
        glow.push(v[4]);
      }
    };
  slices.forEach((s, i) => {
    const [z0, z1] = [min.z + i * deep, min.z + (i + 1) * deep];
    if (!s.wide[0] && !s.wide[1]) return;
    for (const t of [0, 1] as const) {
      const w = s.wide[t] || (t ? 0 : s.wide[1]),
        [y0, y1] = [t ? mid : s.low, t ? s.high[1] : s.wide[1] ? mid : s.high[0]];
      if (!w || y1 - y0 < 1e-4) continue;
      for (const x of [-w, w])
        quad(
          x < 0
            ? [
                [x, y0, z0],
                [x, y0, z1],
                [x, y1, z1],
                [x, y1, z0],
              ]
            : [
                [x, y0, z1],
                [x, y0, z0],
                [x, y1, z0],
                [x, y1, z1],
              ],
          [Math.sign(x), 0, 0],
          s.side[t],
          s.side[1 - t],
        );
      quad(
        [
          [-w, y1, z1],
          [w, y1, z1],
          [w, y1, z0],
          [-w, y1, z0],
        ],
        [0, 1, 0],
        s.top,
        s.side[t],
      );
      // An end shows where the next slice is lower or missing.
      for (const [o, z, N, e] of [
        [slices[i + 1], z1, 1, ends[1]],
        [slices[i - 1], z0, -1, ends[0]],
      ] as const) {
        if (o && (o.wide[1] || !t) && o.high[t] >= y1 - 1e-3 && o.wide[t] >= w - 1e-3) continue;
        quad(
          N > 0
            ? [
                [-w, y0, z],
                [w, y0, z],
                [w, y1, z],
                [-w, y1, z],
              ]
            : [
                [w, y0, z],
                [-w, y0, z],
                [-w, y1, z],
                [w, y1, z],
              ],
          [0, 0, N],
          e,
          s.side[t],
        );
      }
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('glow', new T.Float32BufferAttribute(glow, 1));
  g.setAttribute('win', new T.Float32BufferAttribute(new Float32Array(p.length), 3));
  return g;
}

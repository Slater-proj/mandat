/**
 * The pipe of a small hydro plant: a weir across the brook, a steel pipe down the bank on its concrete saddles, buried
 * wherever a street or a wall stands in the way. Same course as the one the server counts megawatts with.
 */
import { cx, cy, headrace, idx, inMap } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { Kit } from './models.ts';

/** Radius of the pipe, how far it runs from the water, and how high it lies over the grass, in cells. */
const TUBE = 0.036,
  ASIDE = 0.52,
  OVER = 0.05;
type P = [number, number];
/** Corners of a way that goes from cell to cell, cut twice. */
const soft = (l: P[]): P[] => {
  let p = l;
  for (let t = 0; t < 2; t++)
    p = [
      p[0],
      ...p.slice(0, -1).flatMap((a, k): P[] => {
        const b = p[k + 1];
        return [
          [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
          [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
        ];
      }),
      p[p.length - 1],
    ];
  return p;
};
const hidden = (x: number, z: number, own: number) => {
  const [a, b] = [Math.floor(x), Math.floor(z)];
  if (!inMap(a, b)) return true;
  const i = idx(a, b);
  return !!S.road[i] || !!S.rail[i] || (!!S.at[i] && S.at[i] !== own);
};
export class Penstocks {
  private mesh: T.Mesh;
  private key = '';
  constructor(scene: T.Scene, mat: T.Material) {
    this.mesh = new T.Mesh(new T.BufferGeometry(), mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** Lays every pipe again when a plant, a stream or the ground has changed. */
  build(yAt: (x: number, z: number) => number) {
    const l = [...S.buildings.values()]
        .filter((b) => b.type === 'mill' && b.st !== 1)
        .flatMap((b) => {
          const r = headrace(S.places, S.h, b.x, b.y, b.n);
          return r ? [{ b, r }] : [];
        }),
      key = l
        .map(({ b, r }) => `${b.id}:${r.pipe.map((i) => `${i}.${S.h[i]}.${S.road[i] ? 1 : 0}.${S.at[i]}`).join()}`)
        .join('/');
    if (key === this.key) return;
    this.key = key;
    this.mesh.geometry.dispose();
    this.mesh.visible = l.length > 0;
    if (!l.length) {
      this.mesh.geometry = new T.BufferGeometry();
      return;
    }
    const k = new Kit(31);
    for (const { b, r } of l) {
      const bed = soft(r.pipe.map((i): P => [cx(i) + 0.5, cy(i) + 0.5])),
        door: P = [b.x + b.n / 2, b.y + b.n / 2],
        [e, f] = [bed[bed.length - 1], bed[Math.max(0, bed.length - 5)]],
        // The same bank as the house, all the way up.
        side = Math.sign((e[0] - f[0]) * (door[1] - f[1]) - (e[1] - f[1]) * (door[0] - f[0])) || 1,
        way: P[] = [];
      bed.forEach((p, n) => {
        const a = bed[Math.max(0, n - 1)],
          c = bed[Math.min(bed.length - 1, n + 1)],
          d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
          // It leaves the water at the weir and joins the wall of the house at the end.
          u = ASIDE * Math.min(1, n / 4) * side,
          q: P = [p[0] - ((c[1] - a[1]) / d) * u, p[1] + ((c[0] - a[0]) / d) * u];
        // Once beside the house, straight in.
        if (Math.hypot(q[0] - door[0], q[1] - door[1]) > 0.75) way.push(q);
      });
      way.push([
        door[0] + ((way[way.length - 1]?.[0] ?? door[0]) - door[0]) * 0.3,
        door[1] + ((way[way.length - 1]?.[1] ?? door[1]) - door[1]) * 0.3,
      ]);
      let run: T.Vector3[] = [];
      const flush = () => {
          if (run.length > 1) {
            const c = new T.CatmullRomCurve3(run, false, 'centripetal'),
              n = Math.max(2, Math.round(c.getLength() / 0.14)),
              g = new T.TubeGeometry(c, n, TUBE, 14, false);
            g.userData.round = true;
            k.add(g, '#7f9a8c');
            // Flanges between two lengths of pipe, and the saddles that carry them.
            const m = Math.max(1, Math.round(c.getLength() / 0.5));
            for (let q = 0; q <= m; q++) {
              const at = c.getPointAt(q / m),
                t = c.getTangentAt(q / m),
                ring = new T.CylinderGeometry(TUBE * 1.22, TUBE * 1.22, 0.016, 16);
              ring.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), t));
              k.add(ring.translate(at.x, at.y, at.z), '#5f7468');
              const y = yAt(at.x, at.z);
              k.box(
                at.x,
                y - 0.12,
                at.z,
                0.1,
                Math.max(0.12, at.y - y - TUBE * 0.4 + 0.12),
                0.05,
                '#b9b5a8',
                0,
                Math.atan2(t.x, t.z),
              );
            }
          }
          run = [];
        },
        mouth = (p: P) => k.box(p[0], yAt(...p) - 0.15, p[1], 0.16, 0.28, 0.16, '#a9a598');
      let under = false;
      for (const p of way) {
        const hide = hidden(p[0], p[1], b.id);
        if (hide !== under && run.length + (under ? 1 : 0) > 0) mouth(p);
        under = hide;
        if (hide) flush();
        else run.push(new T.Vector3(p[0], yAt(...p) + OVER + TUBE, p[1]));
      }
      flush();
      // The weir: a low wall across the brook, its screen, and the wheel that shuts the pipe.
      const [a, c] = [bed[0], bed[Math.min(bed.length - 1, 3)]],
        ry = Math.atan2(c[0] - a[0], c[1] - a[1]),
        y = yAt(...a),
        put = (u: number, v: number): P => [
          a[0] + Math.cos(ry) * u + Math.sin(ry) * v,
          a[1] - Math.sin(ry) * u + Math.cos(ry) * v,
        ];
      k.box(a[0], y - 0.3, a[1], 0.96, 0.33, 0.07, '#b9b5a8', 0, ry);
      const [gx, gz] = put(0.34, -0.09);
      k.box(gx, y - 0.2, gz, 0.2, 0.3, 0.16, '#a9a598', 0, ry);
      for (let q = -3; q <= 3; q++) {
        const [x, z] = put(0.34 + q * 0.024, -0.172);
        k.box(x, y - 0.12, z, 0.006, 0.2, 0.006, '#4c5b57', 0, ry);
      }
      k.cyl(gx, y + 0.1, gz, 0.006, 0.006, 0.07, '#4c5b57', 8).cyl(gx, y + 0.165, gz, 0.03, 0.03, 0.006, '#c8452f', 14);
    }
    this.mesh.geometry = k.build();
  }
}

/**
 * The legend passing through the region, drawn where the server says and for as long as it stays, and what it leaves
 * behind: footprints, a ring in the wheat, the camp of the curious, a statue. Bodies and moves are in haunts.ts.
 */
import { LEGENDS, type LegendId, type MarkDTO, TICK_S } from '@mandat/shared';
import * as T from 'three';
import { now, S, send } from '../state.ts';
import { Way } from './flesh.ts';
import { GAIT, stroll } from './gaits.ts';
import { GUEST } from './hauling.ts';
import { decal, dismiss, drape, effigy, type Haunt, haunt, portrait } from './haunts.ts';
import { SEA } from './life.ts';
import { uni } from './look.ts';
import type { Figure } from './seaside.ts';
import type { View } from './view.ts';

const M = 1 / 14,
  h1 = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  std = (color: string, o = {}) => new T.MeshLambertMaterial({ color, ...o });

/** One footprint of each kind, a metre being a metre, toes towards +z. */
function track(kind: 'foot' | 'paw' | 'hoof') {
  const spots: [number, number, number, number][] =
      kind === 'foot'
        ? [
            [0, -0.12, 0.085, 0.1],
            [0, 0.03, 0.095, 0.13],
            ...[-2, -1, 0, 1, 2].map((i): [number, number, number, number] => [
              i * 0.042,
              0.2 - Math.abs(i + 0.6) * 0.012,
              0.024,
              0.035,
            ]),
          ]
        : kind === 'paw'
          ? [
              [0, -0.02, 0.055, 0.045],
              ...[-1.5, -0.5, 0.5, 1.5].map((i): [number, number, number, number] => [
                i * 0.036,
                0.075 - Math.abs(i) * 0.017,
                0.018,
                0.028,
              ]),
            ]
          : [
              [-0.028, 0, 0.024, 0.06],
              [0.028, 0, 0.024, 0.06],
            ],
    at: number[] = [];
  for (const [x, z, a, b] of spots)
    for (let i = 0; i < 10; i++) {
      const u = (i / 10) * Math.PI * 2,
        v = ((i + 1) / 10) * Math.PI * 2;
      at.push(x, 0, z, x + Math.sin(u) * a, 0, z + Math.cos(u) * b, x + Math.sin(v) * a, 0, z + Math.cos(v) * b);
    }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(at, 3));
}

export class Legends {
  readonly group = new T.Group();
  private now: { i: number; k: LegendId; h: Haunt; t: number; told: boolean } | null = null;
  private left = new T.Group();
  private sig = '';
  private camps: MarkDTO[] = [];
  private statues = new Map<LegendId, T.Group>();
  private pictures = new Map<string, string>();
  private ground: (x: number, z: number) => number;
  constructor(private v: View) {
    this.ground = (x, z) => v.yAt(x, z);
    this.group.add(this.left);
  }
  /** `q`: quality of the picture, 0 to 2. */
  update(sec: number, q: number, hidden: boolean) {
    const v = this.v,
      a = S.wild.lore.now,
      was = this.now;
    this.group.visible = !hidden;
    if (was && was.i !== a?.i) {
      dismiss(was.h);
      this.now = null;
    }
    if (a) {
      const stay = (a.until - a.from) * TICK_S,
        real = (now() - a.from) * TICK_S;
      if (real >= 0 && real < stay) {
        if (!this.now) {
          const h = haunt(a.k, a.way, a.seed, q);
          this.group.add(h.group);
          this.now = { i: a.i, k: a.k, h, t: real, told: false };
        }
        const n = this.now;
        // Its own steady clock, brought back gently to that of the town.
        const dt = S.ms ? Math.min(sec, 0.1) : 0;
        n.t += dt;
        if (Math.abs(real - n.t) > 3) n.t = real;
        else if (dt) n.t += (real - n.t) * Math.min(1, sec * 0.5);
        const near = Math.hypot(n.h.at.x - v.target.x, n.h.at.z - v.target.z);
        n.h.group.visible = n.t < stay;
        n.h.move({
          ground: this.ground,
          sea: SEA,
          night: uni.night.value,
          t: n.t,
          dt,
          stay,
          big: v.pilot.on ? 1.48 : Math.max(1, Math.min(2.6, v.zoom / 8)),
        });
        // Seen with one's own eyes: on the screen, close enough, and long enough to be sure.
        if (!n.told && n.t > 6 && !hidden && v.zoom < 30 && near < v.zoom * 0.7 + 1.5) {
          const p = n.h.at.clone().project(v.cam);
          if (Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.8 && p.z < 1) {
            n.told = true;
            send({ t: 'sight', i: n.i });
          }
        }
      } else if (this.now) {
        dismiss(this.now.h);
        this.now = null;
      }
    }
    const sig = S.wild.lore.marks.map((m) => `${m.t}${m.n}${m.day}`).join();
    if (sig !== this.sig) {
      this.sig = sig;
      this.trace();
    }
  }
  private trace() {
    for (const o of [...this.left.children]) {
      if (!o.userData.kept)
        o.traverse((p) => {
          const m = p as T.Mesh;
          m.geometry?.dispose();
          for (const k of [m.material].flat()) k?.dispose();
        });
      o.removeFromParent();
    }
    this.camps = [];
    for (const m of S.wild.lore.marks) {
      if (m.t === 'prints') this.prints(m);
      else if (m.t === 'circle' || m.t === 'scorch') this.ring(m);
      else if (m.t === 'camp') this.camp(m);
      else this.statue(m);
    }
  }
  private prints(m: MarkDTO) {
    const kind = LEGENDS[m.k].prints,
      way = new Way(m.way ?? []);
    if (!kind || !way.length) return;
    const step = (kind === 'foot' ? 0.75 : 0.42) * M * 1.7,
      side = (kind === 'foot' ? 0.17 : 0.11) * M * 1.7,
      n = Math.min(900, Math.floor(way.length / step)),
      o = new T.InstancedMesh(
        track(kind),
        new T.MeshBasicMaterial({
          color: '#2b2f36',
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
        n,
      ),
      at = new T.Vector3(),
      q = new T.Quaternion(),
      nor = new T.Vector3(),
      mat = new T.Matrix4(),
      up = new T.Vector3(0, 1, 0),
      size = new T.Vector3().setScalar(M * 1.7);
    for (let i = 0; i < n; i++) {
      way.at(i * step, at);
      const a = way.heading(i * step),
        k = i % 2 ? side : -side;
      at.x += Math.cos(a) * k;
      at.z -= Math.sin(a) * k;
      const y = (x: number, z: number) => this.ground(at.x + x, at.z + z);
      nor.set(y(-0.05, 0) - y(0.05, 0), 0.1, y(0, -0.05) - y(0, 0.05)).normalize();
      at.y = y(0, 0) + 0.004;
      q.setFromUnitVectors(up, nor).multiply(new T.Quaternion().setFromAxisAngle(up, a));
      o.setMatrixAt(i, mat.compose(at, q, size));
    }
    o.frustumCulled = false;
    this.left.add(o);
  }
  private ring(m: MarkDTO) {
    const q = decal(
      m.t === 'circle'
        ? `void main() { float r = length(vP), a = atan(vP.y, vP.x), v = 0.0;
  v = max(v, smoothstep(0.03, 0.0, abs(r - 0.56) - 0.05)); v = max(v, smoothstep(0.03, 0.0, abs(r - 0.34) - 0.025)); v = max(v, smoothstep(0.03, 0.0, r - 0.17));
  float g = mod(a + 3.1416, 1.0472) - 0.5236; vec2 q = r * vec2(cos(g), sin(g)); v = max(v, smoothstep(0.025, 0.0, length(q - vec2(0.8, 0.0)) - 0.1)); v = max(v, smoothstep(0.02, 0.0, abs(q.y) - 0.014) * step(0.56, r) * step(r, 0.74));
  float lay = 0.5 + 0.5 * sin(a * 26.0 + r * 40.0) , n = nz(vP * 3.0);
  gl_FragColor = vec4(mix(vec3(0.30, 0.27, 0.10), vec3(0.62, 0.55, 0.25), lay * 0.6 + n * 0.4) * mix(1.0, 0.25, uNight), v * 0.82 * uK);`
        : `void main() { float r = length(vP) + (nz(vP * 0.6) - 0.5) * 0.24, v = smoothstep(0.92, 0.6, r), burn = smoothstep(0.75, 0.2, r) * (0.5 + nz(vP * 2.0));
  gl_FragColor = vec4(mix(vec3(0.24, 0.22, 0.19), vec3(0.03, 0.028, 0.026), clamp(burn, 0.0, 1.0)) * mix(1.0, 0.3, uNight), v * 0.85 * uK);`,
      {},
    );
    drape(q, m.x, m.y, m.t === 'circle' ? 0.95 : 1.05, this.ground, 0.012);
    this.left.add(q);
  }
  /** Tents, a tripod, a fire: they stay a few days. Those who sleep there are drawn by `people`. */
  private camp(m: MarkDTO) {
    this.camps.push(m);
    const g = new T.Group(),
      put = (o: T.Mesh, x: number, y: number, z: number, a = 0) => {
        o.position.set(x, this.ground(m.x + x, m.y + z) - this.ground(m.x, m.y) + y, z);
        o.rotation.y = a;
        o.castShadow = o.receiveShadow = true;
        g.add(o);
      },
      tent = new T.Shape([
        new T.Vector2(-1.15, -0.05),
        new T.Vector2(1.15, -0.05),
        new T.Vector2(0.72, 0.85),
        new T.Vector2(0.06, 1.32),
        new T.Vector2(-0.06, 1.32),
        new T.Vector2(-0.72, 0.85),
      ]);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.45 + h1(m.n) * 6,
        geo = new T.ExtrudeGeometry(tent, {
          depth: 2.1,
          bevelEnabled: true,
          bevelSize: 0.05,
          bevelThickness: 0.12,
          bevelSegments: 2,
        })
          .translate(0, 0, -1.05)
          .scale(M * 1.35, M * 1.35, M * 1.35),
        x = Math.sin(a) * 0.36,
        z = Math.cos(a) * 0.36;
      put(new T.Mesh(geo, std(['#e2703a', '#2f7f8c', '#d9b23c', '#6c8f4a'][i])), x, 0, z, a);
      const door = new T.Mesh(
        new T.ShapeGeometry(
          new T.Shape([new T.Vector2(-0.42, 0), new T.Vector2(0.42, 0), new T.Vector2(0, 1.02)]),
        ).scale(M * 1.35, M * 1.35, M * 1.35),
        std('#2a2622', { side: T.DoubleSide }),
      );
      put(door, x - Math.sin(a) * 1.185 * M * 1.35, 0.001, z - Math.cos(a) * 1.185 * M * 1.35, a);
    }
    for (let i = 0; i < 3; i++) {
      const log = new T.Mesh(new T.CylinderGeometry(0.004, 0.005, 0.05, 7).rotateZ(Math.PI / 2), std('#4a3322'));
      put(log, 0, 0.006 + i * 0.002, 0, i * 1.05);
    }
    const ember = new T.Mesh(
      new T.SphereGeometry(0.011, 10, 6).scale(1, 0.7, 1),
      new T.MeshBasicMaterial({ color: '#ff8b2e' }),
    );
    put(ember, 0, 0.01, 0);
    ember.castShadow = false;
    // The telescope of somebody who no longer sleeps.
    const tube = new T.Mesh(new T.CylinderGeometry(0.007, 0.0055, 0.065, 10).rotateX(1), std('#e9edf0'));
    put(tube, 0.2, 0.1, -0.05);
    for (let i = 0; i < 3; i++) {
      const leg = new T.Mesh(
        new T.CylinderGeometry(0.0016, 0.0016, 0.105, 5)
          .translate(0, -0.05, 0)
          .rotateX(0.32)
          .rotateY(i * 2.1),
        std('#33383d'),
      );
      put(leg, 0.2, 0.1, -0.05);
    }
    g.position.set(m.x, this.ground(m.x, m.y), m.y);
    this.left.add(g);
  }
  private statue(m: MarkDTO) {
    let bronze = this.statues.get(m.k);
    if (!bronze) {
      bronze = effigy(m.k);
      this.statues.set(m.k, bronze);
    }
    const g = new T.Group(),
      body = bronze.clone(),
      block = (w: number, h: number, y: number, color: string) => {
        const o = new T.Mesh(new T.BoxGeometry(w, h, w).translate(0, y + h / 2, 0), std(color));
        o.castShadow = o.receiveShadow = true;
        o.userData.kept = true;
        g.add(o);
      };
    block(0.36, 0.05, -0.03, '#b9b4a8');
    block(0.29, 0.02, 0.02, '#cbc6ba');
    block(0.2, 0.09, 0.04, '#d8d3c7');
    block(0.225, 0.014, 0.13, '#cbc6ba');
    const plate = new T.Mesh(new T.BoxGeometry(0.1, 0.035, 0.006).translate(0, 0.085, 0.102), std('#b08d4a'));
    g.add(plate);
    body.position.y = 0.143;
    g.userData.kept = true;
    g.add(body);
    g.position.set(m.x, this.ground(m.x, m.y), m.y);
    this.left.add(g);
  }
  /** The curious around their camp: they stand, chat, and look the wrong way. */
  people(figure: Figure, size: number) {
    if (this.v.zoom > 34) return;
    for (const m of this.camps)
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + h1(m.n + i),
          far = i < 5 ? 0.13 : 0.62,
          p = stroll(m.n * 40 + i, this.v.lived, 16, 0.12, 0.12, 0.1),
          x = m.x + Math.sin(a * (i < 5 ? 1.8 : 2.6)) * far + p.x,
          z = m.y + Math.cos(a * (i < 5 ? 1.8 : 2.6)) * far + p.z,
          still = !p.on;
        figure(
          GUEST + 7e5 + m.n * 40 + i,
          x,
          this.ground(x, z) + 0.012,
          z,
          still && i < 5 ? Math.atan2(m.x - x, m.y - z) : p.a,
          still ? GAIT.stand : GAIT.walk,
          size,
          0,
        );
      }
  }
  /** Portrait for the album or for the newspaper: another angle for each `n`. */
  portrait(k: LegendId, size = 256, n = 0, q = 1) {
    const id = `${k}${size}/${n}/${q}`;
    let p = this.pictures.get(id);
    if (p === undefined) {
      const night = uni.night.value;
      uni.night.value = 0.75;
      p = portrait(k, this.v.r, size, n ? (h1(n) - 0.5) * 1.2 : 0, q);
      uni.night.value = night;
      this.pictures.set(id, p);
    }
    return p;
  }
}

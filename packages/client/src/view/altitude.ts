/**
 * The sky one climbs into behind a rocket. A map seen from above has no horizon: height shows by what comes between the
 * eye and the ground, so the air thickens, clouds slide down past the rocket, and the blue deepens towards black.
 */
import * as T from 'three';
import { clamp, ease } from './flights.ts';

/** Of each kind. */
const CLOUDS = 9;
/** Height the lowest clouds float at, and how thick their layer is. */
const FLOOR = 24,
  DEEP = 40;
const LOW = new T.Color('#a9cbe2'),
  HIGH = new T.Color('#1c3f73');

/** One soft heap of vapour, drawn once: a few domes of round tufts on a flat foot, lit from above. */
function vapour(kind: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  if (!g) return new T.Texture();
  let seed = 7 + kind * 131;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    many = 4 + kind,
    domes = Array.from({ length: many }, (_, i) => {
      const u = ((i + 0.5) / many) * 2 - 1 + (rnd() - 0.5) * 0.3;
      return [128 + u * 72, 18 + rnd() * 26 * (1 - u * u * 0.6), 26 + rnd() * 16];
    });
  for (let i = 0; i < 150; i++) {
    const [X, tall, wide] = domes[i % domes.length],
      q = rnd() * Math.PI,
      d = Math.sqrt(rnd()),
      r = 13 + rnd() * 13,
      x = X + Math.cos(q) * wide * d,
      y = 88 - Math.sin(q) * tall * d * 1.25,
      lit = Math.min(255, 206 + Math.round((1 - y / 96) * 84)),
      z = g.createRadialGradient(x, y, 0, x, y, r);
    z.addColorStop(0, `rgba(${lit},${Math.min(255, lit + 3)},${Math.min(255, lit + 8)},0.2)`);
    z.addColorStop(1, `rgba(${lit},${Math.min(255, lit + 3)},${Math.min(255, lit + 8)},0)`);
    g.fillStyle = z;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const KINDS = 4;
export class Altitude {
  private air = new T.Mesh(
    new T.PlaneGeometry(400, 400),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
  );
  private heaps: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  private m = new T.Matrix4();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private ahead = new T.Vector3();
  private over: [number, number] | null = null;
  constructor(private scene: T.Scene) {
    this.air.visible = false;
    this.air.renderOrder = 2;
    this.air.frustumCulled = false;
    scene.add(this.air);
  }
  /** `at`: what the eye looks at; `up`: how far it was carried above the ground; `day`: 1 at noon, 0 at night. */
  update(cam: T.Camera, at: T.Vector3, up: number, day: number) {
    const k = ease((up - 7) / 34);
    this.air.visible = k > 0.004;
    for (const h of this.heaps) h.visible = up > 1;
    if (up <= 1) {
      this.over = null;
      return;
    }
    this.over ??= [at.x, at.z];
    cam.getWorldDirection(this.ahead);
    if (this.air.visible) {
      // Behind the rocket, in front of the ground.
      this.air.quaternion.copy(cam.quaternion);
      this.air.position.copy(at).addScaledVector(this.ahead, Math.min(up * 0.9, 40));
      this.air.material.opacity = 0.9 * k;
      this.air.material.color.lerpColors(LOW, HIGH, clamp((up - 30) / 70)).multiplyScalar(0.12 + 0.88 * day);
    }
    this.vapours(cam, at, up, day);
  }
  private vapours(cam: T.Camera, at: T.Vector3, up: number, day: number) {
    for (let k = this.heaps.length; k < KINDS; k++) {
      const h = new T.InstancedMesh(
        new T.PlaneGeometry(1, 0.5),
        new T.MeshBasicMaterial({ map: vapour(k), transparent: true, depthWrite: false, toneMapped: false }),
        CLOUDS,
      );
      h.frustumCulled = false;
      h.renderOrder = 3;
      this.scene.add(h);
      this.heaps.push(h);
    }
    const base = at.y - up,
      // They hang where they are, around the place it left from, whatever the rocket does.
      [X, Z] = this.over!,
      all = CLOUDS * KINDS;
    this.heaps.forEach((h, k) => {
      h.material.opacity = 0.85 * ease((up - 5) / 14);
      h.material.color.setScalar(0.16 + 0.84 * day);
      for (let j = 0; j < CLOUDS; j++) {
        const i = j * KINDS + k,
          a = i * 2.399,
          far = 5 + 36 * Math.sqrt((i + 0.5) / all),
          w = 6 + ((i * 37) % 11);
        this.p.set(X + Math.cos(a) * far, base + FLOOR + (((i * 29) % 40) / 40) * DEEP, Z + Math.sin(a) * far);
        // None in the way of the eye.
        const near = this.p.clone().sub(at).dot(this.ahead),
          s = near < 3 ? 0 : w * ease((near - 3) / 8);
        this.s.set(s, s * (0.8 + ((i * 13) % 5) * 0.1), s);
        h.setMatrixAt(j, this.m.compose(this.p, cam.quaternion, this.s));
      }
      h.instanceMatrix.needsUpdate = true;
    });
  }
}

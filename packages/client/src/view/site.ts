/** Picture of a building site: fine relief, water, stones, earth in the air and trees that fall. The physics is in drive/. */
import * as T from 'three';
import { FINE, NODES, POOL_NODES, SITE, type Soil } from '../drive/soil.ts';
import { groundMat, NOISE, rock, uni } from './look.ts';
import { EARTH, land } from './real.ts';

export interface Felled {
  kind: number;
  m: T.Matrix4;
  c: T.Color;
  cell: number;
}
interface Trunk extends Felled {
  x: number;
  y: number;
  z: number;
  /** Direction and progress of the fall; -1: standing. */
  a: number;
  t: number;
  hid: boolean;
  i: number;
  mesh: T.InstancedMesh;
}
const mobile = matchMedia('(pointer: coarse)').matches;
const field = (n: number) => {
  const t = new T.DataTexture(new Float32Array(n * n * 4), n, n, T.RGBAFormat, T.FloatType);
  t.minFilter = t.magFilter = T.NearestFilter;
  return t;
};
/** Flat grid over the site. The height comes from a texture, so that digging costs one upload and nothing else. */
const grid = (step: number, x0: number, z0: number) => {
  const n = (NODES - 1) / step,
    g = new T.PlaneGeometry(SITE, SITE, n, n);
  g.rotateX(-Math.PI / 2);
  g.translate(x0 + SITE / 2, 0, z0 + SITE / 2);
  const p = g.attributes.position,
    uv = g.attributes.uv;
  // Same coordinates as the ground of the map: the grass goes on without a seam.
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 160, p.getZ(i) / 160);
  return g;
};
/** The ground of the map, plus bare earth where the machine worked. */
function soilMat(map: T.Texture, f: T.Texture, x0: number, z0: number, photo = true) {
  const m = photo ? land(map) : groundMat(map),
    base = m.onBeforeCompile,
    read = `uniform sampler2D uField; uniform vec2 uOrg; varying vec4 vSoil;
      vec4 at(vec2 p) { return texture2D(uField, ((p - uOrg) * ${FINE}.0 + 0.5) / ${NODES}.0); }`;
  m.customProgramCacheKey = () => `soil${photo}`;
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.uniforms.uField = { value: f };
    s.uniforms.uOrg = { value: new T.Vector2(x0, z0) };
    s.uniforms.uHole = { value: new T.Vector4(-9, -9, -9, -9) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${read}`)
      .replace(
        '#include <beginnormal_vertex>',
        `const float E = ${(1 / FINE).toFixed(6)};
        vec4 here = at(position.xz);
        vec3 objectNormal = normalize(vec3(at(position.xz - vec2(E, 0)).r - at(position.xz + vec2(E, 0)).r, 2.0 * E, at(position.xz - vec2(0, E)).r - at(position.xz + vec2(0, E)).r));
        vSoil = here;`,
      )
      .replace('vUp = normal.y;', 'vUp = objectNormal.y; transformed.y = here.r - here.a * 0.05;');
    if (photo) {
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vSoil;')
        .replace('#include <normal_fragment_maps>', `${EARTH}\n#include <normal_fragment_maps>`);
      return;
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSoil;').replace(
      '#include <normal_fragment_maps>',
      `{ float grain = vn(vW * 90.0), lump = fbm(vW * 9.0), vein = fbm(vW * 2.1 + 5.0);
          vec3 earth = mix(vec3(0.27, 0.165, 0.09), vec3(0.40, 0.27, 0.16), lump) * (0.72 + grain * 0.5);
          earth = mix(earth, vec3(0.44, 0.36, 0.26) * (0.8 + grain * 0.4), smoothstep(0.55, 0.72, vein) * 0.6);
          // Soaked earth is dark; pebbles stay pale.
          earth *= 1.0 - vSoil.b * 0.5;
          earth = mix(earth, vec3(0.5, 0.48, 0.44), smoothstep(0.8, 0.88, vn(vW * 74.0)) * 0.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, smoothstep(0.15, 0.7, vSoil.g + (lump - 0.5) * 0.5)); }
        #include <normal_fragment_maps>
        { float e = 0.012, a = fbm(vW * 9.0); normal = normalize(normal - (viewMatrix * vec4(fbm((vW + vec2(e, 0)) * 9.0) - a, 0.0, fbm((vW + vec2(0, e)) * 9.0) - a, 0.0)).xyz * 2.2 * vSoil.g); }`,
    );
  };
  return m;
}
function poolMat(f: T.Texture, x0: number, z0: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uField: { value: f },
      uOrg: { value: new T.Vector2(x0, z0) },
      uNoise: uni.noise,
      uTime: uni.time,
      uSun: uni.sun,
      uSunC: uni.sunC,
      uAir: uni.air,
      uNight: uni.night,
    },
    vertexShader: `uniform sampler2D uField; uniform vec2 uOrg; varying vec3 vP; varying vec4 vF;
      void main() { vF = texture2D(uField, ((position.xz - uOrg) * ${(FINE / 2).toFixed(1)} + 0.5) / ${POOL_NODES}.0); vP = vec3(position.x, vF.r, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragmentShader: `varying vec3 vP; varying vec4 vF; uniform float uTime, uNight; uniform vec3 uSun, uSunC, uAir;${NOISE}
      void main() {
        if (vF.g < 0.002) discard;
        vec2 drift = vF.ba * uTime * 0.0;
        float e = 0.02, a = fbm(vP.xz * 5.0 + uTime * 0.12 + drift) + fbm(vP.xz * 8.0 - uTime * 0.1);
        vec2 g = vec2(fbm((vP.xz + vec2(e, 0)) * 5.0 + uTime * 0.12) + fbm((vP.xz + vec2(e, 0)) * 8.0 - uTime * 0.1) - a, fbm((vP.xz + vec2(0, e)) * 5.0 + uTime * 0.12) + fbm((vP.xz + vec2(0, e)) * 8.0 - uTime * 0.1) - a) / e;
        vec3 n = normalize(vec3(-g.x * 0.05, 1.0, -g.y * 0.05)), v = normalize(cameraPosition - vP);
        // Stirred earth makes shallow water brown; it clears with depth.
        vec3 c = mix(vec3(0.24, 0.17, 0.10), vec3(0.05, 0.20, 0.24), smoothstep(0.04, 0.45, vF.g));
        float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        c = mix(c * (1.0 - uNight * 0.8), uAir, 0.12 + fr * 0.75) + uSunC * pow(max(dot(n, normalize(uSun + v)), 0.0), 260.0) * 0.8;
        // Foam where it runs fast.
        c = mix(c, vec3(0.85), smoothstep(0.25, 0.9, length(vF.ba)) * smoothstep(0.45, 0.7, vn(vP.xz * 30.0 + uTime)) * 0.6);
        gl_FragColor = vec4(c, smoothstep(0.0, 0.05, vF.g) * 0.86);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export class Site {
  private f = field(NODES);
  /** Relief, bare earth, damp: also tells the grass where to grow. */
  get field(): T.Texture {
    return this.f;
  }
  private w = field(POOL_NODES);
  private ground: T.Mesh;
  private pool: T.Mesh;
  private stones: T.InstancedMesh;
  private bits: T.InstancedMesh;
  private woods: T.InstancedMesh[] = [];
  private trunks: Trunk[] = [];
  private seen = -1;
  private m4 = new T.Matrix4();
  private n4 = new T.Matrix4();
  private p = new T.Vector3();
  private q = new T.Quaternion();
  private s = new T.Vector3();
  private ax = new T.Vector3();
  /** Cells whose trees were knocked down. */
  readonly felled = new Set<number>();
  constructor(
    private scene: T.Scene,
    private soil: Soil,
    readonly x0: number,
    readonly z0: number,
    map: T.Texture,
    leaf: T.Material,
    shapes: T.BufferGeometry[],
    trees: Felled[],
  ) {
    this.ground = new T.Mesh(grid(mobile ? 2 : 1, x0, z0), soilMat(map, this.f, x0, z0));
    this.pool = new T.Mesh(grid(2, x0, z0), poolMat(this.w, x0, z0));
    this.pool.renderOrder = 1;
    const mat = new T.MeshLambertMaterial({ color: '#77716a', flatShading: true });
    this.stones = new T.InstancedMesh(rock(), mat, 140);
    this.bits = new T.InstancedMesh(
      new T.DodecahedronGeometry(1, 0),
      new T.MeshLambertMaterial({ color: '#5e4029' }),
      520,
    );
    for (const m of [this.ground, this.stones, this.bits]) m.receiveShadow = true;
    this.stones.castShadow = this.bits.castShadow = true;
    const by = new Map<number, Felled[]>();
    for (const t of trees) by.set(t.kind, [...(by.get(t.kind) ?? []), t]);
    for (const [k, l] of by) {
      const mesh = new T.InstancedMesh(shapes[k], leaf, l.length);
      l.forEach((t, i) => {
        mesh.setMatrixAt(i, t.m);
        mesh.setColorAt(i, t.c);
        this.p.setFromMatrixPosition(t.m);
        this.trunks.push({ ...t, x: this.p.x - x0, y: this.p.y, z: this.p.z - z0, a: 0, t: -1, hid: false, i, mesh });
      });
      mesh.castShadow = mesh.receiveShadow = true;
      this.woods.push(mesh);
    }
    for (const m of [this.ground, this.pool, this.stones, this.bits, ...this.woods]) {
      m.frustumCulled = false;
      scene.add(m);
    }
    uni.hole.value.set(x0, z0, x0 + SITE, z0 + SITE);
  }
  /** Trees in the way of the machine lean over and fall ahead of it. Returns how many just gave way. */
  knock(x: number, z: number, r: number, a: number) {
    let n = 0;
    for (const t of this.trunks)
      if (t.t < 0 && (t.x - x) ** 2 + (t.z - z) ** 2 < r * r) {
        t.t = 0;
        t.a = a + Math.sin(t.x * 37) * 0.5;
        this.felled.add(t.cell);
        n++;
      }
    return n;
  }
  /** `eye`: the camera. A tree that would hide the machine steps out of the picture. */
  update(dt: number, eye: T.Vector3) {
    const o = this.soil;
    if (o.version !== this.seen) {
      this.seen = o.version;
      const d = this.f.image.data as Float32Array;
      for (let i = 0; i < o.h.length; i++) {
        const k = i * 4;
        d[k] = o.h[i];
        d[k + 1] = Math.max(d[k + 1], Math.min(1, Math.max(o.loose[i] * 45, Math.abs(o.h[i] - o.was[i]) * 30)));
        d[k + 2] = o.wet[i];
        d[k + 3] = o.fixed[i] && o.paved[i] ? 1 : 0;
      }
      this.f.needsUpdate = true;
    }
    const w = this.w.image.data as Float32Array;
    for (let z = 0; z < POOL_NODES; z++)
      for (let x = 0; x < POOL_NODES; x++) {
        const i = z * POOL_NODES + x,
          v = o.water[i],
          [a, b] = o.stream(i);
        w[i * 4] = o.h[z * 2 * NODES + x * 2] + (v > 0.002 ? v : -0.04);
        w[i * 4 + 1] = v;
        w[i * 4 + 2] = a;
        w[i * 4 + 3] = b;
      }
    this.w.needsUpdate = true;
    o.stones.forEach((s, i) => {
      this.q.setFromAxisAngle(this.ax.set(s.vz || 1, 0, -s.vx || 0.3).normalize(), s.a);
      this.m4.compose(
        this.p.set(this.x0 + s.x, s.y - s.r * 0.35, this.z0 + s.z),
        this.q,
        this.s.setScalar(s.r / 0.075),
      );
      this.stones.setMatrixAt(i, this.m4);
    });
    this.stones.count = o.stones.length;
    this.stones.instanceMatrix.needsUpdate = true;
    const n = Math.min(520, o.clods.length);
    for (let i = 0; i < n; i++) {
      const c = o.clods[i];
      this.m4.makeScale(1, 1, 1).setPosition(this.x0 + c.x, c.y, this.z0 + c.z);
      const r = Math.cbrt(c.vol) * 0.52;
      this.m4.scale(this.s.set(r, r * (0.7 + (i % 5) * 0.1), r));
      this.bits.setMatrixAt(i, this.m4);
    }
    this.bits.count = n;
    this.bits.instanceMatrix.needsUpdate = true;
    for (const t of this.trunks) {
      const near = (this.x0 + t.x - eye.x) ** 2 + (this.z0 + t.z - eye.z) ** 2 < 0.4;
      if (t.t < 0) {
        if (near !== t.hid) {
          t.hid = near;
          t.mesh.setMatrixAt(t.i, near ? this.m4.makeScale(0, 0, 0) : t.m);
          t.mesh.instanceMatrix.needsUpdate = true;
        }
        continue;
      }
      t.t += dt;
      // Slow at first, then all at once; after a while the forwarder takes the log away.
      const f = Math.min(1, t.t / 1.1) ** 2.4 * 1.5,
        gone = Math.max(0, 1 - Math.max(0, t.t - 7) / 1.2);
      this.q.setFromAxisAngle(this.ax.set(Math.cos(t.a), 0, -Math.sin(t.a)), f);
      this.p.set(this.x0 + t.x, this.soil.y(t.x, t.z), this.z0 + t.z);
      this.m4.compose(this.p, this.q, this.s.setScalar(gone));
      this.n4.copy(t.m).setPosition(0, 0, 0);
      t.mesh.setMatrixAt(t.i, this.m4.multiply(this.n4));
      t.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    uni.hole.value.set(-9, -9, -9, -9);
    for (const m of [this.ground, this.pool, this.stones, this.bits]) {
      this.scene.remove(m);
      m.geometry.dispose();
      (m.material as T.Material).dispose();
    }
    // Shapes and leaves belong to the forest of the map.
    for (const m of this.woods) {
      this.scene.remove(m);
      m.dispose();
    }
    this.f.dispose();
    this.w.dispose();
  }
}

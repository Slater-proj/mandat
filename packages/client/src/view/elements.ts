/** Fire and precipitation, both animated on the graphics card: the processor only gives a time and a wind. */
import * as T from 'three';

/** A tongue of fire facing the camera: a shape carved by rising noise, white at the core and red at the edges. */
export function flames(count: number) {
  const g = new T.PlaneGeometry(1, 1);
  g.translate(0, 0.5, 0);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) seed[i] = (i * 0.61803) % 1;
  g.setAttribute('seed', new T.InstancedBufferAttribute(seed, 1));
  const time = { value: 0 },
    lean = { value: 0 };
  const m = new T.ShaderMaterial({
    uniforms: { time, lean },
    transparent: true,
    depthWrite: false,
    // Premultiplied: the core adds light, the edges cover what is behind.
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    toneMapped: false,
    vertexShader: `attribute float seed; varying vec2 vP; varying float vS; uniform float lean;
void main() {
  vP = uv; vS = seed;
  vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float w = length(instanceMatrix[0].xyz), h = length(instanceMatrix[1].xyz);
  c.xy += vec2(position.x * w + lean * h * uv.y * uv.y, position.y * h - 0.08 * h);
  c.z += w * 0.5;
  gl_Position = projectionMatrix * c;
}`,
    fragmentShader: `varying vec2 vP; varying float vS; uniform float time;
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float t = time * (1.5 + vS * 0.7) + vS * 37.0, y = vP.y;
  float n = noise(vec2(vP.x * 4.0 + vS * 9.0, y * 3.0 - t * 1.6)) * 0.65 + noise(vec2(vP.x * 9.0, y * 6.5 - t * 2.9)) * 0.35;
  float x = (vP.x - 0.5) * 2.0 + (n - 0.5) * 0.9 * y;
  float wide = 0.8 * sqrt(max(0.0, 1.0 - y)) * smoothstep(-0.08, 0.22, y);
  float d = 1.0 - abs(x) / max(0.02, wide) - y * 0.35 + (n - 0.55) * (0.5 + y * 1.5);
  float a = smoothstep(0.0, 0.28, d);
  if (a < 0.02) discard;
  float hot = clamp(d * 1.15 - y * 0.35, 0.0, 1.0);
  vec3 col = mix(vec3(0.75, 0.06, 0.01), vec3(1.0, 0.27, 0.02), smoothstep(0.0, 0.4, hot));
  col = mix(col, vec3(1.0, 0.68, 0.14), smoothstep(0.35, 0.72, hot));
  col = mix(col, vec3(1.0, 0.93, 0.6), smoothstep(0.72, 1.0, hot));
  a *= 1.0 - smoothstep(0.7, 1.0, y) * 0.6;
  gl_FragColor = vec4(col * a, a * 0.72);
  #include <colorspace_fragment>
}`,
  });
  return { geometry: g, material: m, time, lean };
}

export interface FallKind {
  /** Speed towards the ground, in cells per second. */
  v: number;
  /** Size in pixels; 0 draws a streak instead of a flake. */
  size: number;
  /** Length of the streak, in seconds of fall. */
  streak: number;
  op: number;
  col: string;
  /** Sideways speed at full wind, and trembling. */
  drift: number;
  sway: number;
  /** Share of the drops shown. */
  many: number;
}
const DROPS = 7000,
  BOX = 'vec3(60.0, 26.0, 60.0)',
  /** Every drop loops inside a box that follows the camera. */
  WHERE = `uniform vec3 shift; uniform float scale, time, sway;
vec3 where(vec3 p) {
  vec3 q = mod(p + shift + vec3(sin(time * 1.7 + p.x * 9.0), 0.0, cos(time * 1.3 + p.z * 9.0)) * sway, ${BOX});
  return (q - vec3(30.0, 0.0, 30.0)) * scale;
}`;

/** Rain in streaks, snow in flakes, hail, leaves. */
export class Fall {
  readonly group = new T.Group();
  private u = {
    shift: { value: new T.Vector3() },
    streak: { value: new T.Vector3() },
    scale: { value: 1 },
    time: { value: 0 },
    sway: { value: 0 },
    size: { value: 1 },
    op: { value: 1 },
    col: { value: new T.Color() },
  };
  private streaks: T.LineSegments;
  private flakes: T.Points;
  private last = 0;
  constructor(hash: (i: number) => number) {
    const at = new Float32Array(DROPS * 6),
      end = new Float32Array(DROPS * 2),
      one = new Float32Array(DROPS * 3);
    for (let i = 0; i < DROPS; i++) {
      const p = [hash(i) * 60, hash(i + 9999) * 26, hash(i + 5555) * 60];
      one.set(p, i * 3);
      at.set([...p, ...p], i * 6);
      end[i * 2 + 1] = 1;
    }
    const look = { transparent: true, depthWrite: false, uniforms: this.u },
      frag = (cut: string) =>
        `uniform vec3 col; uniform float op; varying float vA;
void main() { ${cut} gl_FragColor = vec4(col, op * vA); #include <colorspace_fragment>
}`.replace(' #include', '\n#include');
    const lines = new T.BufferGeometry(),
      points = new T.BufferGeometry();
    lines.setAttribute('position', new T.BufferAttribute(at, 3));
    lines.setAttribute('end', new T.BufferAttribute(end, 1));
    points.setAttribute('position', new T.BufferAttribute(one, 3));
    this.streaks = new T.LineSegments(
      lines,
      new T.ShaderMaterial({
        ...look,
        vertexShader: `attribute float end; uniform vec3 streak; varying float vA; ${WHERE}
void main() { vA = 1.0 - end * 0.85; gl_Position = projectionMatrix * modelViewMatrix * vec4(where(position) - streak * end, 1.0); }`,
        fragmentShader: frag(''),
      }),
    );
    this.flakes = new T.Points(
      points,
      new T.ShaderMaterial({
        ...look,
        vertexShader: `uniform float size; varying float vA; ${WHERE}
void main() { float r = fract(position.x * 7.31); vA = 0.55 + r * 0.45; gl_PointSize = size * (0.6 + r * 0.8); gl_Position = projectionMatrix * modelViewMatrix * vec4(where(position), 1.0); }`,
        fragmentShader: frag('if (length(gl_PointCoord - 0.5) > 0.5) discard;'),
      }),
    );
    for (const o of [this.streaks, this.flakes]) {
      o.frustumCulled = false;
      o.renderOrder = 5;
      this.group.add(o);
    }
    this.group.visible = false;
  }
  update(
    k: FallKind | undefined,
    sec: number,
    wind: number,
    dir: number,
    zoom: number,
    at: T.Vector3,
    ratio: number,
    light: number,
  ) {
    const dt = Math.min(0.1, Math.max(0, sec - this.last));
    this.last = sec;
    this.group.visible = !!k && zoom < 80;
    if (!k || !this.group.visible) return;
    const u = this.u,
      vx = Math.cos(dir) * wind * k.drift,
      vz = Math.sin(dir) * wind * k.drift;
    u.scale.value = Math.max(0.6, zoom / 18);
    // Drops keep the same apparent speed at every zoom.
    u.shift.value.set(
      (u.shift.value.x + vx * dt) % 60,
      (u.shift.value.y - k.v * dt) % 26,
      (u.shift.value.z + vz * dt) % 60,
    );
    u.streak.value.set(vx, -k.v, vz).multiplyScalar(k.streak * u.scale.value);
    u.time.value = sec % 1000;
    u.sway.value = k.sway;
    u.size.value = k.size * ratio;
    u.op.value = k.op * light;
    u.col.value.set(k.col);
    this.streaks.visible = k.size === 0;
    this.flakes.visible = k.size > 0;
    this.streaks.geometry.setDrawRange(0, Math.round(DROPS * k.many) * 2);
    this.flakes.geometry.setDrawRange(0, Math.round(DROPS * k.many));
    this.group.position.set(at.x, 0, at.z);
  }
}

/**
 * The fire under a rocket. Not a cone of colour: burning gas that streams, with the bright knots a jet makes when it
 * leaves faster than sound, white near the bells, then gold, then a ragged orange end. One cell long, along -y.
 */
import * as T from 'three';
import { uni } from './look.ts';

const VERTEX = `
varying float vU, vA; varying vec3 vN, vV;
void main() {
  vU = -position.y; vA = uv.x;
  vec4 q = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * normal; vV = -q.xyz;
  gl_Position = projectionMatrix * q;
}`,
  FRAGMENT = `
uniform sampler2D uNoise; uniform float uTime, uLong, uHalo;
varying float vU, vA; varying vec3 vN, vV;
void main() {
  float face = abs(dot(normalize(vN), normalize(vV))), run = uTime * 1.9;
  // Two sheets of torn gas that run at different speeds.
  float n = texture2D(uNoise, vec2(vA * 2.0, vU * uLong * 0.11 - run)).r * 0.6
          + texture2D(uNoise, vec2(vA * 3.0 + 0.37, vU * uLong * 0.23 - run * 1.6)).g * 0.4;
  float u = clamp(vU + (n - 0.5) * 0.34 * vU, 0.0, 1.0);
  if (uHalo > 0.5) {
    float a = pow(face, 1.6) * pow(1.0 - u, 1.4) * 0.34;
    gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.32, 0.1), u) * a, a);
  } else {
    // Knots: tight at first, then farther and farther apart until the air swallows them.
    float knot = pow(0.5 + 0.5 * cos(vU * uLong * 7.5 / (1.0 + vU * 1.5)), 5.0) * exp(-vU * 4.0) * face;
    float edge = smoothstep(0.02, 0.5 + u * 0.35, face);
    float heat = 1.0 - u * 0.95 + knot * 0.35 + (face - 0.6) * 0.3 + (n - 0.5) * 0.7 * u;
    vec3 c = mix(vec3(0.95, 0.26, 0.05), vec3(1.0, 0.5, 0.1), smoothstep(0.1, 0.4, heat));
    c = mix(c, vec3(1.0, 0.77, 0.32), smoothstep(0.42, 0.72, heat));
    c = mix(c, vec3(1.0, 0.98, 0.92), smoothstep(0.74, 1.05, heat));
    // Methane burns violet where it is thinnest, right under the bells.
    c = mix(c, vec3(0.72, 0.6, 1.0), (1.0 - smoothstep(0.0, 0.09, vU)) * (1.0 - face) * 0.8);
    float a = edge * smoothstep(1.0, 0.62, u + (0.5 - n) * 0.45 * smoothstep(0.3, 1.0, vU));
    if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
  }
  #include <colorspace_fragment>
}`;
const made = new Map<string, T.ShaderMaterial>();
/** `long`: cells it runs over at full power, for the size of what is torn off. */
function fuel(long: number, halo: boolean) {
  const k = `${long},${halo}`;
  let m = made.get(k);
  if (!m)
    made.set(
      k,
      (m = new T.ShaderMaterial({
        uniforms: { uNoise: uni.noise, uTime: uni.time, uLong: { value: long }, uHalo: { value: halo ? 1 : 0 } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: halo ? T.AdditiveBlending : T.NormalBlending,
      })),
    );
  return m;
}
/** A flame `wide` across at its bells. Scale its height to the length wanted. */
export function plume(wide: number, long: number) {
  const f = new T.Group();
  for (const [halo, w] of [
    [true, 2.1],
    [false, 1],
  ] as const) {
    const side = Array.from({ length: 25 }, (_, i) => {
      const u = i / 24;
      // Leaves the bells a little pinched, swells, keeps its width, then tapers.
      return new T.Vector2(
        Math.max(0.001, wide * w * (0.9 + 0.22 * Math.sin(Math.min(1, u * 1.6) * Math.PI)) * (1 - u ** 3) ** 0.6),
        -u,
      );
    });
    // Over the thick air behind it, see altitude.ts, and bright enough to shine through steam.
    const o = new T.Mesh(new T.LatheGeometry(side, 28), fuel(long, halo));
    o.renderOrder = halo ? 7 : 8;
    f.add(o);
  }
  f.visible = false;
  return f;
}

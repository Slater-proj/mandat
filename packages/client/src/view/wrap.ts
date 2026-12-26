/**
 * How a photographed material lies on a surface: like the real one, laid along it. A flat face carries its own level
 * lines, whichever way it looks. Round things say where their axis is, and the material goes round it in whole turns:
 * nothing is stretched on the side of a tower, and the rows of a pointed roof stay level up to the top.
 */
import type * as T from 'three';

/** Largest radius told, in cells, for the 0.5 that `win.z` can hold without being taken for a window. */
const MOST = 8;
/** Attribute `win` of a vertex of a round thing: where it stands from the axis, and the radius of its foot. */
export const around = (x: number, z: number, r: number): [number, number, number] => [
  x,
  z,
  Math.min(0.49, Math.max(0.0012, r / MOST)),
];
/** Axis of a standing round shape: middle and radius. Null when it lies down, or is not round. */
export function axisOf(g: T.BufferGeometry): [x: number, z: number, r: number] | null {
  if (!/Sphere|Cylinder|Cone|Lathe/.test(g.type)) return null;
  g.computeBoundingBox();
  const b = g.boundingBox!,
    [w, d] = [b.max.x - b.min.x, b.max.z - b.min.z],
    N = g.attributes.normal;
  if (w < 0.012 || Math.abs(w - d) > 0.06 * w) return null;
  const [x, z] = [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2],
    P = g.attributes.position;
  // A wheel or a clock face is as wide as it is high: its sides do not look away from this axis.
  for (let i = 0; i < P.count; i += 7) {
    const [a, c, q, s] = [P.getX(i) - x, P.getZ(i) - z, N.getX(i), N.getZ(i)];
    if (
      Math.hypot(a, c) > w * 0.1 &&
      Math.hypot(q, s) > 0.3 &&
      Math.abs(a * s - c * q) > 0.25 * Math.hypot(a, c) * Math.hypot(q, s)
    )
      return null;
  }
  return [x, z, w / 2];
}
/**
 * `wrapped(normal, place, win, repeats, loose)`: place on the material, in cells. `loose` is 1 where the surface is bent
 * around no known axis: whoever reads a picture there blends two sides.
 */
export const WRAP = `
vec2 wrapped(vec3 n, vec3 p, vec3 win, float rep, out float loose) {
  float s = sqrt(max(0.0, 1.0 - n.y * n.y)), v = -p.y / max(0.3, s); loose = 0.0;
  if (win.z > 0.001 && win.z < 0.5) {
    float R = win.z * ${MOST.toFixed(1)}, r = max(1e-4, length(win.xy)), a = atan(win.x, win.y) / 6.2831853, b = fract(a), c = fwidth(a) > fwidth(b) + 1e-5 ? b : a;
    // A whole, even number of pictures round the foot, half as many wherever the turn gets twice as short.
    float turns = max(1.0, 2.0 * floor(3.1415926 * R * rep + 0.5)), k = exp2(min(0.0, ceil(log2(r / R) - 0.02)));
    // Domes: along the arc. Cylinders and cones: along the slope.
    if (fwidth(n.y) > 2e-5) v = acos(clamp(n.y, -1.0, 1.0)) * R;
    return vec2(c * max(1.0, turns * k) / rep, v);
  }
  if (fwidth(n.x) + fwidth(n.z) > 2e-5) { loose = 1.0; return vec2(abs(n.x) > abs(n.z) ? p.z : p.x, v); }
  return s < 0.05 ? p.xz : vec2(dot(p.xz, vec2(n.z, -n.x) / s), v);
}`;

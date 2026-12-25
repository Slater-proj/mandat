/** Room a vehicle takes on the map: middle, heading, half width and half length, in cells. */
export interface Bulk {
  x: number;
  z: number;
  a: number;
  w: number;
  l: number;
}
/** Pushes somebody out of what stands there, by the nearest side. */
export function clear(o: Bulk, x: number, z: number, room = 0.05): [number, number] {
  const [s, c] = [Math.sin(o.a), Math.cos(o.a)],
    X = (x - o.x) * c - (z - o.z) * s,
    Z = (x - o.x) * s + (z - o.z) * c,
    w = o.w + room - Math.abs(X),
    l = o.l + room - Math.abs(Z);
  if (w <= 0 || l <= 0) return [x, z];
  const [a, b] = w < l ? [Math.sign(X || 1) * w, 0] : [0, Math.sign(Z || 1) * l];
  return [x + a * c + b * s, z - a * s + b * c];
}

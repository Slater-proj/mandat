/** Where people, animals and tractors are, computed from the clock alone: nothing here touches the screen. */

/** What a figure does, told to the shader by its height compared with its width. */
export const GAIT = { stand: 1, walk: 1.01, run: 1.02, cheer: 1.03 };
/**
 * How a leg swings with the phase of the step: back at an even pace while the foot is down, so that it stays where it was
 * put, then forward through the air. Between -1 and 1. The shader of the animals reads the same two numbers.
 */
export const CREST = 0.998,
  EVEN = 1 / Math.asin(CREST);
export const swing = (q: number) => Math.asin(Math.sin(q) * CREST) * EVEN;
/** Phase of the step gained over a distance, for a leg that reaches `reach` either side of its hip. */
export const tread = (way: number, reach: number) => way / (Math.max(1e-4, reach) * CREST * EVEN);
/**
 * One scale for everybody: a car is 4.4 m long and a person 1.75 m tall, on a cell of about fourteen metres. The simple
 * figure and the vehicles were modelled at other sizes; these factors bring them together.
 */
export const FOLK = 0.64;
export const CARS = 1.08;
export const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/**
 * Where somebody is within a small area, `t` seconds into the game: they walk to a spot, stay there, and choose
 * another. Computed from the clock alone, so that nothing has to be remembered.
 */
export function stroll(id: number, t: number, every: number, w: number, d: number, v: number) {
  const u = t / every + hash(id * 3.1),
    q = Math.floor(u),
    spot = (k: number) => [(hash(id * 7.3 + k * 1.9) * 2 - 1) * w, (hash(id * 5.7 + k * 2.3 + 40) * 2 - 1) * d],
    [ax, az] = spot(q),
    [bx, bz] = spot(q + 1),
    far = Math.hypot(bx - ax, bz - az),
    f = Math.min(1, ((u - q) * every * v) / Math.max(0.01, far)),
    on = f < 1 && far > 0.02,
    walk = Math.atan2(bx - ax, bz - az),
    // Once there, they turn towards whoever is with them.
    rest = hash(id + q * 3.7) * 6.283,
    s = on ? 0 : Math.min(1, ((u - q) * every - far / v) * 2.5);
  return {
    x: ax + (bx - ax) * f,
    z: az + (bz - az) * f,
    a: on ? walk : walk + turned(rest - walk) * s * s * (3 - 2 * s),
    on,
  };
}
/** Place and heading on a rectangle worked furrow after furrow, in a closed loop, after a distance `d`. */
export function furrow(w: number, h: number, d: number): [number, number, number] {
  const turn = w > h,
    long = Math.max(w, h),
    wide = Math.min(w, h),
    m = Math.max(2, Math.floor(wide / 0.34) + 1),
    gap = wide / (m - 1),
    // Every other furrow on the way out, the others on the way back.
    order = [...Array(m).keys()].filter((i) => i % 2 === 0).concat([...Array(m).keys()].filter((i) => i % 2).reverse()),
    at = (i: number) => -wide / 2 + order[((i % m) + m) % m] * gap,
    // An even number of runs brings it back the way it started.
    runs = m % 2 ? m * 2 : m;
  let left = 0,
    total = 0;
  for (let i = 0; i < runs; i++) total += long + (Math.abs(at(i + 1) - at(i)) * Math.PI) / 2;
  left = ((d % total) + total) % total;
  let x = 0,
    z = 0,
    a = 0;
  for (let i = 0; i < runs; i++) {
    const up = i % 2 ? -1 : 1,
      p = at(i),
      n = at(i + 1),
      r = (n - p) / 2,
      arc = Math.abs(r) * Math.PI;
    if (left < long) {
      [x, z, a] = [p, up * (left - long / 2), up > 0 ? 0 : Math.PI];
      break;
    }
    left -= long;
    if (left < arc) {
      const q = (left / arc) * Math.PI,
        side = Math.sign(r);
      x = p + r - Math.cos(q) * r;
      z = up * (long / 2 + Math.sin(q) * Math.abs(r));
      a = (up > 0 ? 0 : Math.PI) + up * side * q;
      break;
    }
    left -= arc;
  }
  // Furrows follow the long side.
  return turn ? [z, x, Math.PI / 2 - a] : [x, z, a];
}
/** First number of the visitors from other towns: they have no file here. */
export const GUEST = 1e9;

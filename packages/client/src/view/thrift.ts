/**
 * Sends the graphics card what it is going to draw, and nothing more. A crowd keeps room for thousands of bodies: without
 * this, all that room was sent again at each picture, even for the twenty who are there.
 */
import type * as T from 'three';

/** What was sent last for each list: its version, how many of its items, and what they said. */
const sent = new WeakMap<T.BufferAttribute, [version: number, items: number, said: T.TypedArray | null]>();
/** Longer lists change all the time, or never: to compare them would cost more than it saves. */
const SHORT = 16 * 600;

/** Most lists are written again at every picture with what they said already: road signs, tools, colours. */
function same(a: T.BufferAttribute, said: T.TypedArray | null, n: number) {
  if (!said || said.length < n) return false;
  const l = a.array;
  for (let i = 0; i < n; i++) if (l[i] !== said[i]) return false;
  return true;
}

function trim(a: T.BufferAttribute | null | undefined, n: number) {
  if (!a) return;
  const q = sent.get(a);
  // The first time the whole list goes, whatever is asked.
  if (!q) return void sent.set(a, [a.version, a.count, null]);
  if (a.version === q[0]) {
    // More of them are drawn than were sent: the others may have moved since.
    if (n <= q[1]) return;
    a.needsUpdate = true;
  }
  const [r] = a.updateRanges,
    long = Math.max(1, n) * a.itemSize;
  // Whoever says by itself what it changed knows better.
  if (r && !(a.updateRanges.length === 1 && !r.start && r.count === Math.max(1, q[1]) * a.itemSize)) {
    q[0] = a.version;
    q[2] = null;
    return;
  }
  if (long <= SHORT) {
    if (n <= q[1] && same(a, q[2], long)) {
      // The renderer sends what has a new version: this one says nothing new.
      a.version = q[0];
      return;
    }
    if (!q[2] || q[2].length < long) q[2] = a.array.slice(0, long);
    else q[2].set(a.array.subarray(0, long));
  } else q[2] = null;
  a.clearUpdateRanges();
  if (n < a.count) a.addUpdateRange(0, long);
  q[0] = a.version;
  q[1] = n;
}
/** Lists that know they may be empty. */
const told = new WeakSet<T.Object3D>();
/** Nobody in the list: without this, its colours, its lights and its shadow are prepared all the same, for nothing. */
function absent(m: T.InstancedMesh) {
  if (told.has(m)) return;
  told.add(m);
  const { layers } = m;
  layers.test = (l) => m.count > 0 && (layers.mask & l.mask) !== 0;
}
/** Before each picture, for everything in it. */
export function thrift(scene: T.Object3D) {
  scene.traverseVisible((o) => {
    const m = o as T.InstancedMesh;
    if (!m.isInstancedMesh) return;
    absent(m);
    if (!m.count) return;
    trim(m.instanceMatrix, m.count);
    trim(m.instanceColor, m.count);
    const l = m.geometry.attributes;
    for (const k in l) {
      const a = l[k] as T.InstancedBufferAttribute;
      if (a.isInstancedBufferAttribute) trim(a, m.count);
    }
  });
}

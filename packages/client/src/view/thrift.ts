/**
 * Sends the graphics card what it is going to draw, and nothing more. A crowd keeps room for thousands of bodies: without
 * this, all that room was sent again at each picture, even for the twenty who are there.
 */
import type * as T from 'three';

/** What was sent last for each list: its version, and how many of its items. */
const sent = new WeakMap<T.BufferAttribute, [version: number, items: number]>();

function trim(a: T.BufferAttribute | null | undefined, n: number) {
  if (!a) return;
  const q = sent.get(a);
  // The first time the whole list goes, whatever is asked.
  if (!q) return void sent.set(a, [a.version, a.count]);
  if (a.version === q[0]) {
    // More of them are drawn than were sent: the others may have moved since.
    if (n <= q[1]) return;
    a.needsUpdate = true;
  }
  const [r] = a.updateRanges;
  // Whoever says by itself what it changed knows better.
  if (r && !(a.updateRanges.length === 1 && !r.start && r.count === Math.max(1, q[1]) * a.itemSize)) {
    q[0] = a.version;
    return;
  }
  a.clearUpdateRanges();
  if (n < a.count) a.addUpdateRange(0, Math.max(1, n) * a.itemSize);
  q[0] = a.version;
  q[1] = n;
}
/** Before each picture, for everything in it. */
export function thrift(scene: T.Object3D) {
  scene.traverseVisible((o) => {
    const m = o as T.InstancedMesh;
    if (!m.isInstancedMesh) return;
    trim(m.instanceMatrix, m.count);
    trim(m.instanceColor, m.count);
    const l = m.geometry.attributes;
    for (const k in l) {
      const a = l[k] as T.InstancedBufferAttribute;
      if (a.isInstancedBufferAttribute) trim(a, m.count);
    }
  });
}

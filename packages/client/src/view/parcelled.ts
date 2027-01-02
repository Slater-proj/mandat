/** Sends a drawing from one thread to another: its numbers change hands, nothing is copied. */
import * as T from 'three';

type Box = [number, number, number, number, number, number];
export interface Parcel {
  parts: [name: string, numbers: T.TypedArray, size: number, normalized: boolean][];
  index: T.TypedArray | null;
  box: Box;
  ball: [number, number, number, number];
  about: Record<string, unknown>;
}
export function pack(g: T.BufferGeometry): [Parcel, ArrayBufferLike[]] {
  g.computeBoundingBox();
  g.computeBoundingSphere();
  const { min, max } = g.boundingBox!,
    { center, radius } = g.boundingSphere!,
    parts = Object.entries(g.attributes).map(
      ([name, a]) => [name, a.array, a.itemSize, a.normalized] as Parcel['parts'][number],
    ),
    index = g.index?.array ?? null;
  return [
    {
      parts,
      index,
      box: [min.x, min.y, min.z, max.x, max.y, max.z],
      ball: [center.x, center.y, center.z, radius],
      about: g.userData,
    },
    [...parts.map(([, a]) => a.buffer), ...(index ? [index.buffer] : [])],
  ];
}
export function unpack({ parts, index, box, ball, about }: Parcel): T.BufferGeometry {
  const g = new T.BufferGeometry();
  for (const [name, a, size, normalized] of parts) g.setAttribute(name, new T.BufferAttribute(a, size, normalized));
  if (index) g.setIndex(new T.BufferAttribute(index, 1));
  g.boundingBox = new T.Box3(new T.Vector3(...box.slice(0, 3)), new T.Vector3(...box.slice(3)));
  g.boundingSphere = new T.Sphere(new T.Vector3(ball[0], ball[1], ball[2]), ball[3]);
  g.userData = about;
  if (index && about.runs) g.setDrawRange(...(about.runs as [number, number][])[0]);
  return g;
}

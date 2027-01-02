/**
 * Packs a model tighter: each number becomes the step from the one before it, low bytes and high bytes apart, then gzip.
 * A third of the size on the way to the player. `loose` in garage.ts undoes it.
 */
import { gzipSync } from 'node:zlib';

/** Numbers that follow one another: three by three for points and normals, in a row for the corners of triangles. */
export const STRIDE = { pos: 3, nor: 3, idx: 1, wear: 3, hue: 1 };
export function squeeze(raw) {
  const n = raw.readUInt32LE(0),
    head = JSON.parse(raw.subarray(4, 4 + n)),
    out = Buffer.from(raw);
  for (const [k, [type, at, long]] of Object.entries(head.arrays)) {
    const wide = type === 'Uint8Array' ? 1 : type === 'Uint32Array' ? 4 : 2,
      from = 4 + n + at,
      step = STRIDE[k];
    if (wide === 4) throw new Error('a machine of more than 65 536 corners in one matter');
    const read = (i) =>
      // Normals keep twelve bits: no eye sees the others. Straight up must not round over the top, and point down.
      wide === 1
        ? raw[from + i]
        : k === 'nor'
          ? Math.min(0x7ff0, raw.readInt16LE(from + i * 2) + 8) & 0xfff0
          : raw.readUInt16LE(from + i * 2);
    for (let i = 0; i < long; i++) {
      const d = read(i) - (i < step ? 0 : read(i - step));
      if (wide === 1) out[from + i] = d & 255;
      else {
        out[from + i] = d & 255;
        out[from + long + i] = (d >> 8) & 255;
      }
    }
  }
  return gzipSync(out, { level: 9 });
}

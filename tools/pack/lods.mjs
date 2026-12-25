/**
 * Lighter versions of every body, for the far side of the street and for modest machines: only lists of triangles, over the
 * very same vertices, so that clothes, faces and movements stay those of the full body.
 *
 *   node lods.mjs <out>/people
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshoptSimplifier } from 'meshoptimizer';

/** Triangles aimed at: across the street, then from the roofs. */
const AIMS = [720, 260];
const dir = process.argv[2],
  head = {},
  parts = [];
let at = 0;
await MeshoptSimplifier.ready;
for (const f of readdirSync(dir)
  .filter((n) => /^\d+\.bin$/.test(n))
  .sort()) {
  const b = readFileSync(join(dir, f)),
    n = b.readUInt32LE(0),
    { arrays } = JSON.parse(b.subarray(4, 4 + n)),
    read = (T, [, from, l]) =>
      new T(b.buffer.slice(b.byteOffset + 4 + n + from, b.byteOffset + 4 + n + from + l * T.BYTES_PER_ELEMENT)),
    pos = Float32Array.from(read(Int16Array, arrays.pos)),
    far = Uint32Array.from(read(Uint16Array, arrays.far)),
    list = AIMS.map((aim) => {
      // The careful way first. Buttons and laces stop it: seams are then allowed to close, then small loose parts to go.
      let l = far;
      for (const [error, flags] of [
        [0.05, []],
        [0.05, ['Permissive']],
        [0.03, ['Permissive', 'Prune']],
        [0.08, ['Permissive', 'Prune']],
        [1, ['Permissive']],
      ]) {
        const [q] = MeshoptSimplifier.simplify(far, pos, 4, aim * 3, error, flags);
        if (q.length > aim * 2 && q.length < l.length) l = q;
        if (l.length < aim * 3.3) break;
      }
      const d = Uint16Array.from(l),
        spot = [at, d.length];
      parts.push(Buffer.from(d.buffer));
      at += d.byteLength;
      return spot;
    });
  head[f.slice(0, 2)] = list;
}
const text = Buffer.from(JSON.stringify({ lods: head, arrays: { all: ['Uint16Array', 0, at / 2] } }));
const pad = Buffer.alloc((4 - ((4 + text.length) % 4)) % 4, 32),
  h = Buffer.concat([text, pad]),
  size = Buffer.alloc(4);
size.writeUInt32LE(h.length);
writeFileSync(join(dir, 'lods.bin'), Buffer.concat([size, h, ...parts]));
for (const [k, l] of Object.entries(head)) process.stdout.write(`${k}: ${l.map((q) => q[1] / 3).join(' ')}  `);
console.log(`\n${(at / 1024).toFixed(0)} kB`);

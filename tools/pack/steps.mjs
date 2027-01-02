/**
 * Adds to moves.bin the movements that are played once: setting off, coming to a halt, turning on the spot. Each carries
 * its `way`, picture after picture: centimetres covered, or degrees turned. The game follows that, not the clock, so that
 * no foot slides. Run it after people.mjs.
 * Usage: node steps.mjs <Rocketbox folder> <output folder>/moves.bin
 */
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const [SRC, FILE] = process.argv.slice(2),
  STEPS = [];
for (const [s, l] of [
  ['', 'm'],
  ['F', 'f'],
])
  STEPS.push(
    [`start${s}`, `xy/${l}_walk_start`],
    [`stop${s}`, `xy/${l}_walk_stop`],
    [`left${s}`, `xyz/${l}_turn_left_90`],
    [`right${s}`, `xyz/${l}_turn_right_90`],
  );
// The loader wants to load pictures: it gets elements that do nothing.
globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
console.warn = () => {};
const raw = readFileSync(FILE),
  size = raw.readUInt32LE(0),
  head = JSON.parse(raw.subarray(4, 4 + size)),
  read = ([, from, n]) => {
    const a = raw.byteOffset + 4 + size + from;
    return [...new Int16Array(raw.buffer.slice(a, a + n * 2))];
  },
  N = head.bones.length;
let quats = read(head.arrays.quats),
  roots = read(head.arrays.roots);
// Run twice, it replaces what it added.
const first = Math.min(...STEPS.map(([n]) => head.clips[n]?.from ?? Number.POSITIVE_INFINITY));
if (Number.isFinite(first)) {
  quats = quats.slice(0, first * N * 4);
  roots = roots.slice(0, first * 3);
}
for (const [name, path] of STEPS) {
  const b = readFileSync(`${SRC}/Assets/Animations/all_animations_max_motextr_${path}.max.fbx`),
    o = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''),
    clip = o.animations[0],
    mix = new T.AnimationMixer(o);
  o.traverse((n) => {
    n.name = n.name.replace(/^Bip\d+/, 'Bip01');
  });
  const bones = head.bones.map((k) => o.getObjectByName(k)),
    n = Math.round(clip.duration * head.fps),
    from = quats.length / 4 / N,
    turns = /turn/.test(path),
    way = [];
  mix.clipAction(clip).play();
  let from0 = null;
  for (let f = 0; f < n; f++) {
    mix.setTime((f / (n - 1)) * clip.duration * 0.99999);
    o.updateMatrixWorld(true);
    const at = (k) => o.getObjectByName(k).getWorldPosition(new T.Vector3()),
      hips = at('Bip01_L_Thigh').sub(at('Bip01_R_Thigh')),
      yaw = turns ? Math.atan2(-hips.z, hips.x) : 0,
      q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw),
      p = bones[0].position.clone();
    from0 ??= p.clone();
    p.x -= from0.x;
    p.z -= from0.z;
    way.push(+(turns ? Math.abs((yaw * 180) / Math.PI) : p.z).toFixed(1));
    // What the hips cover or turn belongs to the game; their sway stays.
    if (!turns) p.z = 0;
    p.applyQuaternion(q);
    bones.forEach((k, i) => {
      const r = k.quaternion.clone();
      if (!i) r.premultiply(q);
      quats.push(...r.toArray().map((x) => Math.round(x * 32767)));
    });
    roots.push(...p.toArray().map((x) => Math.round(x * 100)));
  }
  // Never backwards: a way is looked up like a table.
  for (let f = 1; f < n; f++) way[f] = Math.max(way[f], way[f - 1]);
  way[0] = 0;
  head.clips[name] = { from, n, s: +clip.duration.toFixed(3), v: 0, way };
  console.log(name, n, clip.duration.toFixed(2), 's', way.at(-1));
}
const parts = [];
let at = 0;
for (const [k, l] of [
  ['quats', quats],
  ['roots', roots],
]) {
  const a = new Int16Array(l),
    b = Buffer.from(a.buffer),
    pad = (4 - (b.length % 4)) % 4;
  head.arrays[k] = ['Int16Array', at, a.length];
  parts.push(b, Buffer.alloc(pad));
  at += b.length + pad;
}
let j = JSON.stringify(head);
j += ' '.repeat((4 - (Buffer.byteLength(j) % 4)) % 4);
const n = Buffer.alloc(4);
n.writeUInt32LE(Buffer.byteLength(j));
writeFileSync(FILE, Buffer.concat([n, Buffer.from(j), ...parts]));

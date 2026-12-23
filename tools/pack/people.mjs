/**
 * Packs the rigged people of Microsoft Rocketbox (MIT) into small files for the hands-on mode.
 * Usage: node people.mjs <Rocketbox folder> <output folder>
 *
 * people/<n>.bin: u32 length of the header, JSON header, then the arrays it lists. people/moves.bin: same, with every clip.
 * The bones of the face are folded into the head, the last joint of each finger into the one before.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import * as T from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const [SRC, OUT] = process.argv.slice(2),
  here = new URL('.', import.meta.url).pathname,
  list = (f) =>
    readFileSync(here + f, 'utf8')
      .split('\n')
      .filter((l) => l && l[0] !== '#')
      .map((l) => l.split(' '));
// The loader wants to load pictures: it gets elements that do nothing.
globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const load = (f) => {
  const b = readFileSync(f),
    warn = console.warn;
  console.warn = () => {};
  const o = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  console.warn = warn;
  // Children are rigged under another number.
  o.traverse((n) => {
    n.name = n.name.replace(/^Bip\d+/, 'Bip01');
  });
  o.updateMatrixWorld(true);
  return o;
};
const arm = (s) =>
    ['Clavicle', 'UpperArm', 'Forearm', 'Hand', ...[0, 1, 2, 3, 4].flatMap((f) => [`Finger${f}`, `Finger${f}1`])].map(
      (b) => `${s}_${b}`,
    ),
  leg = (s) => ['Thigh', 'Calf', 'Foot', 'Toe0'].map((b) => `${s}_${b}`),
  BONES = [
    '',
    'Pelvis',
    'Spine',
    'Spine1',
    'Spine2',
    'Neck',
    'Head',
    ...arm('L'),
    ...arm('R'),
    ...leg('L'),
    ...leg('R'),
  ].map((b) => (b ? `Bip01_${b}` : 'Bip01'));

/** Header, then every array on a multiple of 4 bytes. */
function pack(file, head, arrays) {
  let at = 0;
  const parts = [];
  head.arrays = {};
  for (const [k, a] of Object.entries(arrays)) {
    head.arrays[k] = [a.constructor.name, at, a.length];
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
      pad = (4 - (b.length % 4)) % 4;
    parts.push(b, Buffer.alloc(pad));
    at += b.length + pad;
  }
  let j = JSON.stringify(head);
  j += ' '.repeat((4 - (Buffer.byteLength(j) % 4)) % 4);
  const n = Buffer.alloc(4);
  n.writeUInt32LE(Buffer.byteLength(j));
  writeFileSync(file, Buffer.concat([n, Buffer.from(j), ...parts]));
  return 4 + j.length + at;
}

await MeshoptSimplifier.ready;
mkdirSync(OUT, { recursive: true });
const cast = [];
for (const [i, [kind, dir]] of list('people.txt').entries()) {
  const o = load(`${SRC}/Assets/Avatars/${dir}/Export/${dir.split('/')[1]}.fbx`);
  let mesh;
  o.traverse((n) => {
    if (n.isSkinnedMesh && (!mesh || n.geometry.attributes.position.count > mesh.geometry.attributes.position.count))
      mesh = n;
  });
  const g = mesh.geometry,
    P = g.attributes.position,
    N = g.attributes.normal,
    U = g.attributes.uv,
    J = g.attributes.skinIndex,
    W = g.attributes.skinWeight,
    mats = [].concat(mesh.material),
    // Bone of the file -> bone kept.
    keep = mesh.skeleton.bones.map((b) => {
      let n = b;
      while (n && !BONES.includes(n.name)) n = n.parent;
      return Math.max(0, BONES.indexOf(n?.name));
    }),
    nm = new T.Matrix3().getNormalMatrix(mesh.bindMatrix),
    seen = new Map(),
    vs = [],
    tris = [[], []],
    v = new T.Vector3(),
    groups = g.groups.length ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
  let wide = false;
  for (const s of groups) {
    const name = mats[s.materialIndex].name.toLowerCase(),
      tile = /opac/.test(name) ? 2 : /head/.test(name) ? 1 : 0;
    wide ||= tile === 2;
    for (let k = s.start; k < s.start + s.count; k += 3) {
      const fu = Math.floor(Math.min(U.getX(k), U.getX(k + 1), U.getX(k + 2)) + 1e-3),
        fv = Math.floor(Math.min(U.getY(k), U.getY(k + 1), U.getY(k + 2)) + 1e-3);
      for (let c = 0; c < 3; c++) {
        const a = k + c,
          w = new Map();
        for (let b = 0; b < 4; b++) {
          const q = W.getComponent(a, b);
          if (q > 0) w.set(keep[J.getComponent(a, b)], (w.get(keep[J.getComponent(a, b)]) ?? 0) + q);
        }
        const bw = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4),
          sum = bw.reduce((t, x) => t + x[1], 0) || 1,
          u = Math.min(1, Math.max(0, U.getX(a) - fu)),
          pos = v.fromBufferAttribute(P, a).applyMatrix4(mesh.bindMatrix).toArray(),
          nor = v.fromBufferAttribute(N, a).applyMatrix3(nm).normalize().toArray(),
          e = {
            pos,
            nor,
            uv: [[u * 0.4, 0.4 + u * 0.4, 0.8 + u * 0.2][tile], Math.min(1, Math.max(0, U.getY(a) - fv))],
            j: bw.map((x) => x[0]),
            w: bw.map((x) => x[1] / sum),
          },
          id = [
            ...pos.map((x) => x.toFixed(2)),
            ...nor.map((x) => x.toFixed(1)),
            ...e.uv.map((x) => x.toFixed(4)),
            tile,
          ].join();
        let q = seen.get(id);
        if (q === undefined) {
          q = vs.push(e) - 1;
          seen.set(id, q);
        }
        tris[tile === 2 ? 1 : 0].push(q);
      }
    }
  }
  const n = vs.length,
    pos = new Int16Array(n * 4),
    nor = new Int8Array(n * 4),
    uv = new Uint16Array(n * 2),
    joint = new Uint8Array(n * 4),
    weight = new Uint8Array(n * 4),
    flat = new Float32Array(n * 3);
  let top = 0;
  vs.forEach((e, q) => {
    top = Math.max(top, e.pos[1]);
    flat.set(e.pos, q * 3);
    // Hundredths of a centimetre: 327 cm of reach each way.
    pos.set(
      e.pos.map((x) => Math.round(x * 100)),
      q * 4,
    );
    nor.set(
      e.nor.map((x) => Math.round(x * 127)),
      q * 4,
    );
    uv.set(
      e.uv.map((x) => Math.round(x * 65535)),
      q * 2,
    );
    joint.set(e.j, q * 4);
    const w = e.w.map((x) => Math.round(x * 255));
    w[0] += 255 - w.reduce((a, b) => a + b, 0);
    weight.set(w, q * 4);
  });
  const near = new Uint32Array([...tris[0], ...tris[1]]),
    [far] = MeshoptSimplifier.simplify(near, flat, 3, Math.floor((near.length * 0.22) / 3) * 3, 0.03, []),
    rest = new Float32Array(BONES.length * 7),
    inv = new Float32Array(BONES.length * 16);
  BONES.forEach((name, b) => {
    const s = mesh.skeleton.bones.findIndex((x) => x.name === name),
      node = mesh.skeleton.bones[s] ?? o.getObjectByName(name);
    rest.set([...node.position.toArray(), ...node.quaternion.toArray()], b * 7);
    inv.set(s < 0 ? node.matrixWorld.clone().invert().elements : mesh.skeleton.boneInverses[s].elements, b * 16);
  });
  const id = String(i).padStart(2, '0'),
    size = pack(
      `${OUT}/${id}.bin`,
      { bones: BONES.length },
      { pos, nor, uv, joint, weight, near: new Uint16Array(near), far: new Uint16Array(far), rest, inv },
    );
  cast.push({ id, kind, woman: /Female/.test(dir), tall: Math.round(top) });
  console.log(
    id,
    kind,
    dir,
    n,
    'vertices',
    near.length / 3,
    '->',
    far.length / 3,
    'triangles',
    wide ? 'hair' : '',
    Math.round(size / 1024),
    'KB',
  );
}

// --- Movements -----------------------------------------------------------------------------------
const FPS = 20,
  /** Longer clips are cut here, their last second leading back to the first pose. */
  LONG = 11,
  clips = {},
  quats = [],
  roots = [];
let parents;
for (const [name, path] of list('moves.txt')) {
  const o = load(`${SRC}/Assets/Animations/${path}.max.fbx`),
    clip = o.animations[0],
    mix = new T.AnimationMixer(o),
    bones = BONES.map((b) => o.getObjectByName(b)),
    moves = /_xyz?\//.test(path),
    long = Math.min(LONG, clip.duration),
    n = Math.max(2, Math.round(long * FPS)),
    from = quats.length / 4 / BONES.length,
    feet = [],
    root = [];
  parents ??= bones.map((b) => bones.indexOf(b.parent));
  mix.clipAction(clip).play();
  for (let f = 0; f < n; f++) {
    mix.setTime((f / n) * long * 0.99999);
    o.updateMatrixWorld(true);
    if (!f) for (const b of bones) b.userData.first = b.quaternion.clone();
    const home = long < clip.duration ? Math.max(0, 1 - (n - f) / FPS) : 0;
    for (const b of bones)
      quats.push(
        ...b.quaternion
          .clone()
          .slerp(b.userData.first, home * home * (3 - 2 * home))
          .toArray()
          .map((x) => Math.round(x * 32767)),
      );
    root.push(bones[0].position.clone());
    feet.push(['L', 'R'].map((s) => o.getObjectByName(`Bip01_${s}_Foot`).getWorldPosition(new T.Vector3())));
  }
  const a = root[0],
    b = root[n - 1],
    drift = Math.hypot(b.x - a.x, b.z - a.z) / ((clip.duration * (n - 1)) / n);
  // Speed of the walk: what the foot on the ground covers under the body.
  const back = [];
  for (let f = 1; f < n; f++)
    for (const s of [0, 1]) {
      const p = feet[f][s],
        q = feet[f - 1][s],
        low = Math.min(...feet.map((x) => x[s].y));
      if (p.y < low + 2.5 && q.y < low + 2.5)
        back.push(
          (Math.hypot(p.x - q.x - (root[f].x - root[f - 1].x), p.z - q.z - (root[f].z - root[f - 1].z)) * n) /
            clip.duration,
        );
    }
  back.sort((x, y) => x - y);
  // The hips keep their sway but no longer travel.
  root.forEach((p, f) => {
    const k = moves ? f / (n - 1) : 0;
    roots.push(
      ...[p.x - (moves ? a.x + (b.x - a.x) * k : 0), p.y, p.z - (moves ? a.z + (b.z - a.z) * k : 0)].map((x) =>
        Math.round(x * 100),
      ),
    );
  });
  clips[name] = {
    from,
    n,
    s: +long.toFixed(3),
    v: moves ? Math.round(Math.max(drift, back[back.length >> 1] ?? 0)) : 0,
  };
  console.log(name, clip.duration.toFixed(2), 's', clips[name].v, 'cm/s, drift', Math.round(drift));
}
console.log(
  Math.round(
    pack(
      `${OUT}/moves.bin`,
      { fps: FPS, bones: BONES, parents, clips, cast },
      { quats: new Int16Array(quats), roots: new Int16Array(roots) },
    ) / 1024,
  ),
  'KB of movements',
);

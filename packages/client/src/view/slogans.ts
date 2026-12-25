/** What people write on the boards they carry. Letters only: the board under them keeps the colour of its union. */

import { UNIONS } from '@mandat/shared';
import * as T from 'three';
import { say } from '../lang/index.ts';

const WORDS: [union: number, text: string][] = [
  [-1, 'ÉCOUTEZ-NOUS'],
  [-1, 'ET NOUS ?'],
  [-1, 'ASSEZ !'],
  [-1, 'NOTRE VILLE'],
  [0, 'LAISSEZ-NOUS TRAVAILLER'],
  [0, 'TROP DE TAXES'],
  [1, 'PAS SANS NOUS'],
  [1, 'NOS BRAS'],
  [2, 'DES MOYENS !'],
  [2, 'SERVICE D’ABORD'],
];
const COLS = 2,
  ROWS = WORDS.length / COLS,
  W = 320,
  H = 180;
/** Which words suit a board: those of its union, and those everybody may carry. */
export function wordsFor(union: number, i: number): number {
  const l = WORDS.map(([u], k) => (u === union || (u < 0 && union < 0) ? k : -1)).filter((k) => k >= 0);
  return l[i % l.length];
}
export const inkFor = (union: number) => UNIONS[union]?.ink ?? '#2a2622';

/** One mesh per slogan, all cut from the same sheet of letters. Read from both sides of the board. */
export class Slogans {
  private m: T.InstancedMesh[] = [];
  private n: number[] = WORDS.map(() => 0);
  private o = new T.Object3D();
  private c = new T.Color();
  constructor(scene: T.Scene, cap = 120) {
    const mat = new T.MeshLambertMaterial({ map: sheet(), transparent: true, depthWrite: false });
    WORDS.forEach((_, k) => {
      const col = k % COLS,
        row = Math.floor(k / COLS),
        faces = [1, -1].map((s) => {
          const g = new T.PlaneGeometry(0.114, 0.0641);
          const uv = g.getAttribute('uv');
          for (let j = 0; j < uv.count; j++) uv.setXY(j, (col + uv.getX(j)) / COLS, 1 - (row + 1 - uv.getY(j)) / ROWS);
          if (s < 0) g.rotateY(Math.PI);
          return g.translate(0, 0.255, 0.004 + s * 0.0046);
        }),
        g = new T.BufferGeometry();
      for (const a of ['position', 'normal', 'uv'] as const) {
        const l = faces.map((f) => f.getAttribute(a).array as Float32Array);
        g.setAttribute(a, new T.Float32BufferAttribute([...l[0], ...l[1]], a === 'uv' ? 2 : 3));
      }
      const i = [...faces[0].index!.array];
      g.setIndex([...i, ...i.map((v) => v + 4)]);
      const mesh = new T.InstancedMesh(g, mat, cap);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.m.push(mesh);
      scene.add(mesh);
    });
  }
  put(k: number, x: number, y: number, z: number, a: number, s: number, ink: string) {
    const m = this.m[k],
      i = this.n[k];
    if (i >= m.instanceMatrix.count) return;
    this.o.position.set(x, y, z);
    this.o.rotation.y = a;
    this.o.scale.setScalar(s);
    this.o.updateMatrix();
    m.setMatrixAt(i, this.o.matrix);
    m.setColorAt(i, this.c.set(ink));
    this.n[k]++;
  }
  done() {
    this.m.forEach((m, k) => {
      m.count = this.n[k];
      this.n[k] = 0;
      if (!m.count) return;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }
}
/** White letters on nothing, a little uneven, as large as the board allows. */
function sheet(): T.Texture {
  const el = document.createElement('canvas');
  el.width = W * COLS;
  el.height = H * ROWS;
  const c = el.getContext('2d')!;
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  WORDS.forEach(([, text], k) => {
    const x = (k % COLS) * W + W / 2,
      y = Math.floor(k / COLS) * H + H / 2,
      words = say(text).split(' '),
      cut = words.length > 1 ? Math.ceil(words.length / 2) : 1,
      lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
    let size = lines.length > 1 ? 74 : 92;
    const font = () => {
      c.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
    };
    font();
    while (Math.max(...lines.map((l) => c.measureText(l).width)) > W * 0.88) {
      size -= 3;
      font();
    }
    lines.forEach((l, i) => {
      c.save();
      c.translate(x, y + (i - (lines.length - 1) / 2) * size * 1.02);
      c.rotate(((k * 37 + i * 11) % 7) * 0.008 - 0.024);
      c.fillText(l, 0, 0);
      c.restore();
    });
  });
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

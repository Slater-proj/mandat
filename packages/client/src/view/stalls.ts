/**
 * What a feast of the calendar puts in the street: stalls and their goods, garlands of lamps, the great fir of December,
 * lanterns carved in pumpkins, hats of the day. Shapes only: see `Fair` for where they go.
 */
import * as T from 'three';
import type { Kit } from './models.ts';

/** A flower: petals wound around a bud. */
export function rose(r: number) {
  const g = new T.SphereGeometry(r, 14, 10),
    p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      h = p.getY(i) / r,
      q = 1 + Math.cos(a * 5 + h * 4) * 0.13 * (1 - h * h * 0.6);
    p.setXYZ(i, p.getX(i) * q, p.getY(i) * 0.82, p.getZ(i) * q);
  }
  g.computeVertexNormals();
  g.userData.round = true;
  return g;
}
/** A handful of leaves that point every way. */
export function tuft(r: number, n: number) {
  const p: number[] = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + n,
      h = 1 - (i / 10) * 2,
      w = Math.sqrt(1 - h * h),
      [x, y, z] = [Math.cos(a) * w, h, Math.sin(a) * w],
      [u, v] = [-Math.sin(a) * r * 0.42, Math.cos(a) * r * 0.42],
      b = [x * r * 0.25, y * r * 0.25, z * r * 0.25],
      m = [x * r * 0.8, y * r * 0.8 + r * 0.14, z * r * 0.8],
      e = [x * r * 1.5, y * r * 1.5, z * r * 1.5];
    // Two halves folded along the middle, seen from both sides.
    for (const s of [-1, 1]) {
      const o = [m[0] + u * s, m[1] - r * 0.12, m[2] + v * s];
      p.push(...b, ...o, ...m, ...o, ...e, ...m, ...b, ...m, ...o, ...o, ...m, ...e);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
/** A squash with its ribs, or a carved one: the face is another shape, that shines. */
function squash(r: number) {
  const g = new T.SphereGeometry(r, 26, 14),
    p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      h = p.getY(i) / r,
      q = 1 - Math.abs(Math.sin(a * 4.5)) ** 0.5 * -0.07 - 0.05,
      dip = 1 - 0.24 * Math.exp(-(1 - h * h) * 7);
    p.setXYZ(i, p.getX(i) * q, p.getY(i) * 0.8 * dip, p.getZ(i) * q);
  }
  g.computeVertexNormals();
  g.userData.round = true;
  return g;
}
const turned = (r: number, R: number, h: number, n = 16) => new T.CylinderGeometry(r, R, h, n);
/** Half width of a stall, its depth, height of the counter and of the eaves, in cells. */
export const STALL = { half: 0.088, deep: 0.1, high: 0.066, eaves: 0.158 };
const WOOD = '#a77b4f',
  DEEP = '#7d5836';
/** Shows where the string of a garland hangs between two poles. */
const slack = (x: number) => (x * x * 4 - 1) * 0.07;
/** Every third flag of a cell of garland. */
function pennant(k: Kit, first: number) {
  for (let i = first; i < 15; i += 3) {
    const x = (i + 0.5) / 15 - 0.5,
      s = 0.022,
      g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-s, 0, 0, 0, -0.052, 0.004, s, 0, 0, s, 0, 0, 0, -0.052, 0.004, -s, 0, 0], 3),
    );
    g.computeVertexNormals();
    g.rotateZ(Math.atan2(slack(x + 0.03) - slack(x - 0.03), 0.06));
    g.translate(x, slack(x), 0);
    k.add(g, '#ffffff');
  }
}
export const FEAST_PROPS = {
  /** A stall of planks: posts, counter, back shelf, rafters. The customer comes from +z. */
  stall(k: Kit) {
    const { half: W, deep: D, high: H, eaves: E } = STALL,
      z = D / 2;
    for (const s of [-1, 1])
      k.box(s * W, 0, z, 0.006, E, 0.006, DEEP)
        .box(s * W, 0, -z, 0.006, E + 0.03, 0.006, DEEP)
        .box(s * W, E - 0.006, 0, 0.005, 0.006, D, DEEP)
        .box(s * W, 0.02, 0, 0.003, H - 0.02, D, WOOD);
    // Boards of the front, one by one: a joint between them.
    for (let i = 0; i < 9; i++)
      k.box(((i + 0.5) / 9 - 0.5) * W * 2, 0.006, z, (W * 2) / 9 - 0.0014, H - 0.006, 0.003, i % 2 ? WOOD : '#b0845a');
    k.box(0, H, z - 0.008, W * 2 + 0.012, 0.004, 0.036, '#c79a68');
    for (let i = 0; i < 6; i++) k.box(0, 0.012 + i * 0.026, -z, W * 2, 0.0245, 0.003, i % 2 ? WOOD : '#9c7147');
    k.box(0, 0.1, -z + 0.012, W * 1.9, 0.003, 0.02, '#c79a68');
    // White half of the cloth on top; `awning` has the coloured one.
    cloth(k, 1);
  },
  awning(k: Kit) {
    cloth(k, 0);
  },
  /** What is for sale: jars, loaves and boxes, on the counter and on the shelf. */
  goods(k: Kit) {
    const y = STALL.high + 0.004,
      hue = ['#c4413a', '#e2b13c', '#6f9f4a', '#7a4a8a', '#d98e52', '#f3efe6'];
    for (let i = 0; i < 7; i++) {
      const x = (i / 6 - 0.5) * 0.15;
      k.cyl(x, 0.103, -0.038, 0.0055, 0.005, 0.012, hue[i % 6], 14).cyl(
        x,
        0.115,
        -0.038,
        0.0058,
        0.0058,
        0.002,
        '#d8c9a4',
        14,
      );
    }
    for (let i = 0; i < 3; i++) {
      const x = -0.055 + i * 0.04;
      k.box(x, y, 0.044, 0.034, 0.007, 0.024, '#8f6a43');
      for (let j = 0; j < 8; j++) {
        const g = new T.SphereGeometry(0.0044, 10, 8);
        g.translate(x - 0.012 + (j % 4) * 0.008, y + 0.009, 0.038 + (j >> 2) * 0.011);
        k.add(g, hue[(i * 2 + (j % 2)) % 6]);
      }
    }
    // A pot that steams, and the pile of cups beside it.
    k.cyl(0.062, y, 0.042, 0.012, 0.0125, 0.015, '#8d979d', 20)
      .cyl(0.062, y + 0.0135, 0.042, 0.0108, 0.0108, 0.002, '#6b2028', 20)
      .cyl(0.081, y, 0.04, 0.0036, 0.0028, 0.018, '#f4f1e8', 12);
  },
  pennantA: (k: Kit) => pennant(k, 0),
  pennantB: (k: Kit) => pennant(k, 1),
  pennantC: (k: Kit) => pennant(k, 2),
  /** The string itself, with lamps between the flags. */
  string(k: Kit) {
    for (let i = 0; i < 16; i++) {
      const x = (i + 0.5) / 16 - 0.5,
        g = new T.BoxGeometry(0.066, 0.0016, 0.0016);
      g.rotateZ(Math.atan2(slack(x + 0.03) - slack(x - 0.03), 0.06));
      g.translate(x, slack(x), 0);
      k.add(g, '#3a4147');
    }
  },
  bulbs(k: Kit) {
    for (let i = 0; i < 10; i++) {
      const x = i / 10 - 0.45,
        g = new T.SphereGeometry(0.0046, 10, 8);
      g.translate(x, slack(x) - 0.006, 0);
      k.add(g, '#ffe3a6', 0.9);
    }
  },
  /** Twelve metres of fir: whorls of drooping branches, every one with its own length. */
  fir(k: Kit) {
    k.cyl(0, 0, 0, 0.022, 0.012, 0.8, '#5b4632', 14).cyl(0, 0, 0, 0.09, 0.075, 0.03, '#8f6a43', 24);
    for (let t = 0; t < 19; t++) {
      const f = t / 19,
        y = 0.09 + f * 0.74,
        R = 0.25 * (1 - f) ** 0.85 + 0.014,
        n = Math.max(7, Math.round(19 * (1 - f)));
      const p: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = ((i + (t % 2) / 2) / n) * Math.PI * 2 + t * 0.7,
          r = R * (0.86 + 0.24 * Math.abs(Math.sin(i * 12.9 + t * 4.1))),
          [x, z] = [Math.cos(a), Math.sin(a)],
          at = (d: number, side: number, h: number) => [x * r * d - z * side, y + h, z * r * d + x * side],
          w = r * 0.17 + 0.008,
          drop = R * 0.42;
        // A branch: a spine that falls and lifts at its tip, needles that hang from both sides.
        const c = [at(0.04, 0, 0.012), at(0.4, 0, -drop * 0.42), at(0.76, 0, -drop * 0.8), at(1, 0, -drop * 0.82)];
        for (const s of [-1, 1]) {
          const e = [at(0.1, s * w * 0.4, -0.006), at(0.42, s * w, -drop * 0.6), at(0.78, s * w * 0.72, -drop * 1.02)],
            q = [c[0], e[0], c[1], c[1], e[0], e[1], c[1], e[1], c[2], c[2], e[1], e[2], c[2], e[2], c[3]];
          for (let m = 0; m < q.length; m += 3)
            p.push(...(s > 0 ? [...q[m], ...q[m + 1], ...q[m + 2]] : [...q[m], ...q[m + 2], ...q[m + 1]]));
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.computeVertexNormals();
      k.add(g, ['#2b5a3c', '#316644', '#27533a'][t % 3]);
    }
    for (let i = 0; i < 46; i++) {
      const f = ((i * 0.618) % 1) * 0.94,
        a = i * 2.4,
        r = (0.25 * (1 - f) ** 0.85 + 0.014) * 0.9,
        g = new T.SphereGeometry(0.0095, 14, 10);
      g.translate(Math.cos(a) * r, 0.075 + f * 0.74 - r * 0.38, Math.sin(a) * r);
      k.add(g, ['#c8322f', '#e2b13c', '#cfd6da'][i % 3]);
    }
    const s = new T.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2,
        r = i % 2 ? 0.014 : 0.034;
      i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(0, r);
    }
    const g = new T.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false });
    g.translate(0, 0.865, -0.003);
    k.add(g, '#ffd45a', 0.8);
  },
  /** Its lamps, wound around it. */
  sparks(k: Kit) {
    for (let i = 0; i < 150; i++) {
      const f = i / 150,
        a = f * Math.PI * 18,
        r = (0.25 * (1 - f) ** 0.85 + 0.014) * 0.97,
        g = new T.SphereGeometry(0.0032, 7, 5);
      g.translate(Math.cos(a) * r, 0.085 + f * 0.74 - r * 0.37, Math.sin(a) * r);
      k.add(g, ['#ffe3a6', '#ffe3a6', '#ff8a6a'][i % 3], 1);
    }
  },
  gift(k: Kit) {
    k.box(0, 0, 0, 0.036, 0.024, 0.03, '#ffffff')
      .box(0, 0, 0, 0.0364, 0.0244, 0.005, '#e9d7a0')
      .box(0, 0, 0, 0.005, 0.0246, 0.0304, '#e9d7a0');
    for (const s of [-1, 1]) {
      const g = new T.TorusGeometry(0.0048, 0.0011, 8, 14);
      g.rotateY(0.5 * s);
      g.translate(s * 0.0046, 0.0275, 0);
      k.add(g, '#e9d7a0');
    }
  },
  pumpkin(k: Kit) {
    const g = squash(0.02);
    g.translate(0, 0.0148, 0);
    k.add(g, '#e07f22').cyl(0.001, 0.026, 0, 0.003, 0.0017, 0.009, '#6b7a3a', 12);
  },
  /** Eyes, nose and grin, lit from inside. */
  face(k: Kit) {
    const tri = (x: number, y: number, r: number, up: number) => {
      const g = new T.BufferGeometry(),
        q = [-r, -r * 0.7 * up, r, -r * 0.7 * up, 0, r * up];
      const v: number[] = [];
      for (const i of up > 0 ? [0, 1, 2] : [0, 2, 1]) {
        const X = x + q[i * 2],
          Y = y + q[i * 2 + 1],
          h = (Y - 0.0148) / 0.016;
        v.push(X, Y, Math.sqrt(Math.max(0.05, 1 - h * h - (X / 0.0212) ** 2)) * 0.0212 + 0.0004);
      }
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      k.add(g, '#ffc04a', 1);
    };
    tri(-0.0068, 0.019, 0.0036, 1);
    tri(0.0068, 0.019, 0.0036, 1);
    tri(0, 0.0148, 0.002, 1);
    for (let i = 0; i < 6; i++) tri((i - 2.5) * 0.0036, 0.0098 + Math.abs(i - 2.5) * 0.0009, 0.0024, i % 2 ? 1 : -1);
  },
  /** Hats: the brim is where the hair ends. */
  witch(k: Kit) {
    const b = turned(0.0165, 0.017, 0.0012, 24),
      c = turned(0.0012, 0.0092, 0.029, 20),
      p = c.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.max(0, p.getY(i)) ** 2 * 26);
    c.translate(0, 0.0148, 0);
    k.add(b, '#26222e').add(c, '#26222e').cyl(0, 0.0005, 0, 0.0094, 0.0086, 0.004, '#8a4ab0', 20);
  },
  santa(k: Kit) {
    const c = turned(0.0012, 0.0088, 0.021, 20),
      p = c.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.max(0, p.getY(i) + 0.003) ** 2 * 70);
    c.translate(0, 0.011, 0);
    const pom = new T.SphereGeometry(0.0032, 12, 8);
    pom.translate(0.0125, 0.0205, 0);
    k.add(c, '#c8322f').add(pom, '#f7f4ec').cyl(0, -0.0015, 0, 0.0096, 0.0096, 0.0045, '#f7f4ec', 20);
  },
  cone(k: Kit) {
    k.add(turned(0.0006, 0.0066, 0.02, 18).translate(0, 0.01, 0), '#ffffff');
    k.add(new T.SphereGeometry(0.0022, 10, 8).translate(0, 0.0205, 0), '#f4f1e8');
  },
  /** Flowers in a zinc bucket. */
  bucket(k: Kit) {
    k.cyl(0, 0, 0, 0.011, 0.0145, 0.024, '#9aa6ac', 18);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 14) * 0.018,
        y = 0.036 - r * 0.35 + (i % 3) * 0.002;
      k.add(
        (i % 4 ? rose(0.0046) : tuft(0.0055, i)).translate(Math.cos(a) * r, y, Math.sin(a) * r),
        i % 4 ? '#ffffff' : '#5f8f4d',
      );
      if (i < 8) k.box(Math.cos(a) * r * 0.7, 0.02, Math.sin(a) * r * 0.7, 0.0012, 0.014, 0.0012, '#5f8f4d');
    }
  },
  /** Straw, one bale. */
  bale(k: Kit) {
    k.box(0, 0, 0, 0.066, 0.03, 0.034, '#d8b25e');
    for (const s of [-1, 1]) k.box(s * 0.018, 0, 0, 0.0014, 0.0306, 0.0346, '#8f6a43');
    for (let i = 0; i < 26; i++)
      k.box(
        ((i * 0.37) % 1) * 0.062 - 0.031,
        0.002 + ((i * 0.61) % 1) * 0.025,
        0.0172 * (i % 2 ? 1 : -1),
        0.012,
        0.0008,
        0.0008,
        i % 3 ? '#e8c878' : '#b98f42',
      );
  },
} satisfies Record<string, (k: Kit) => void>;
/** Cloth roof in strips, one in two, with its scalloped edge. */
function cloth(k: Kit, odd: number) {
  const { half: W, deep: D, eaves: E } = STALL,
    n = 9,
    w = ((W + 0.012) * 2) / n,
    front = D / 2 + 0.034;
  for (let i = odd; i < n; i += 2) {
    const x = (i + 0.5 - n / 2) * w,
      p: number[] = [],
      l = x - w / 2,
      r = x + w / 2,
      quad = (a: number[], b: number[], c: number[], d: number[]) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
    // Two slopes and a hollow between: a stretched cloth sags.
    const line = [
      [-D / 2 - 0.008, E + 0.033],
      [0, E + 0.012],
      [front, E - 0.003],
    ];
    for (let j = 0; j < 2; j++) {
      const [z0, y0] = line[j],
        [z1, y1] = line[j + 1];
      quad([l, y0, z0], [l, y1, z1], [r, y1, z1], [r, y0, z0]);
      quad([l, y0 - 0.0015, z0], [r, y0 - 0.0015, z0], [r, y1 - 0.0015, z1], [l, y1 - 0.0015, z1]);
    }
    const y = E - 0.003;
    for (const s of [0, 1]) {
      const z = front + (s ? 0 : 0.0012),
        a = [l, y, z],
        b = [r, y, z],
        c = [r, y - 0.012, z],
        d = [x, y - 0.019, z],
        e = [l, y - 0.012, z];
      s
        ? p.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...d, ...e)
        : p.push(...a, ...e, ...d, ...a, ...d, ...c, ...a, ...c, ...b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    k.add(g, '#ffffff');
  }
}

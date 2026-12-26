/**
 * Ships of the lines, at true scale: a feeder of sixty metres with its containers, a ferry of forty-five, and what takes
 * their place on narrow rivers and under low bridges. Bow towards +z, waterline at y = 0, one cell is fourteen metres.
 */
import * as T from 'three';
import { house, hull, lines, rope } from './boats.ts';
import { bin } from './harbours.ts';
import type { Kit } from './models.ts';
import { smooth } from './sculpt.ts';

const WHITE = '#f4f4f0',
  GLASS = '#22384a',
  RAIL = '#e4e8e6',
  RED = '#d6433a',
  ORANGE = '#f2843c',
  BOXES = ['#3b7a9e', '#d9a53a', '#5d8a56', '#c8543f', '#7a4a9c', '#e6e4dc', '#2a5c8a', '#cf6a40'];
/** Length and beam of each hull, in cells. */
export const HULLS = {
  cargo: { long: 4.3, wide: 0.78 },
  ferry: { long: 3.2, wide: 0.68 },
  barge: { long: 2.2, wide: 0.46 },
  shuttle: { long: 1.3, wide: 0.38 },
} as const;
export type Vessel = keyof typeof HULLS;

/** Guard rail along both sides, from one point of the deck to another. */
function rails(k: Kit, x: number, y: number, z0: number, z1: number) {
  const n = Math.max(1, Math.round((z1 - z0) / 0.16));
  for (const s of [-1, 1]) {
    for (const h of [0.035, 0.07]) k.box(s * x, y + h, (z0 + z1) / 2, 0.004, 0.004, z1 - z0, RAIL);
    for (let i = 0; i <= n; i++) k.box(s * x, y, z0 + ((z1 - z0) * i) / n, 0.005, 0.073, 0.005, RAIL);
  }
}
/** A row of separate windows down both sides of a house. */
function panes(k: Kit, x: number, y: number, z0: number, z1: number, h = 0.05, step = 0.1) {
  const n = Math.max(1, Math.floor((z1 - z0) / step));
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) k.box(s * x, y, z0 + ((i + 0.5) * (z1 - z0)) / n, 0.006, h, step * 0.55, GLASS, 0.45);
}
/** A closed lifeboat under its davits. */
function lifeboat(k: Kit, x: number, y: number, z: number, l = 0.34) {
  const g = new T.CapsuleGeometry(0.05, l - 0.1, 5, 12).rotateX(Math.PI / 2).scale(0.9, 0.95, 1);
  smooth(k, g.translate(x, y, z), ORANGE);
  k.box(x, y - 0.004, z, 0.094, 0.008, l * 0.92, WHITE);
  for (const e of [-1, 1]) {
    k.box(x * 0.86, y - 0.05, z + e * l * 0.32, 0.012, 0.13, 0.012, WHITE);
    k.box(x * 0.94, y + 0.07, z + e * l * 0.32, Math.abs(x) * 0.18, 0.012, 0.012, WHITE);
  }
}
function funnel(k: Kit, y: number, z: number, r: number, h: number, c: string) {
  smooth(k, new T.CylinderGeometry(r * 0.86, r, h, 20).scale(0.8, 1, 1.3).translate(0, y + h / 2, z), c);
  k.cyl(0, y + h - 0.005, z, r * 0.7, r * 0.7, 0.02, '#23252b', 16);
  for (const s of [-1, 1]) k.cyl(s * r * 0.25, y + h, z, 0.012, 0.012, 0.04, '#59636a', 10);
}
/** Mast with its radars and its lights. */
function mast(k: Kit, x: number, y: number, z: number, h: number) {
  k.cyl(x, y, z, 0.012, 0.006, h, WHITE, 10).box(x, y + h * 0.55, z, 0.16, 0.008, 0.012, WHITE);
  k.box(x, y + h * 0.68, z + 0.014, 0.11, 0.014, 0.012, '#d6dadb').cyl(
    x,
    y + h,
    z,
    0.007,
    0.007,
    0.012,
    '#fff3c8',
    8,
    1,
  );
}
export function vessel(k: Kit, kind: string): boolean {
  switch (kind) {
    case 'cargo': {
      hull(k, lines(4.3, 0.39, 0.25, 0.2, 0.2, 0.95), '#a83d2e', '#5b2a26', '#7d6a5c', '#a83d2e');
      const deck = 0.215;
      // Hatch covers, then seven bays of containers, lashed four abreast, one lower behind the bow so that one sees ahead.
      for (let i = 0; i < 7; i++) k.box(0, deck, -1.12 + i * 0.44, 0.69, 0.035, 0.41, '#8c4a3c');
      const high = Array.from({ length: 7 }, (_, i) =>
        Array.from({ length: 4 }, (_, j) => (i === 6 ? 1 : 1 + ((i * 5 + j * 3 + ((i * j) % 4)) % 3))),
      );
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 4; j++)
          for (let y = 0; y < high[i][j]; y++)
            bin(
              k,
              -0.252 + j * 0.168,
              deck + 0.037 + y * 0.145,
              -1.12 + i * 0.44,
              BOXES[(i * 3 + j * 5 + y * 2) % 8],
              'z',
              [-1, 1].filter((s) => (high[i][j + s] ?? 0) <= y),
            );
        // Lashing bridges between the bays.
        if (i) for (const s of [-1, 0, 1]) k.box(s * 0.345, deck, -1.34 + i * 0.44, 0.014, 0.2, 0.02, '#c9d0d2');
      }
      // Accommodation: decks of cabins, the bridge with its two wings, seen from the quay as a block of flats.
      const z = -1.66;
      house(k, z, deck, 0.66, 0.16, 0.5, WHITE, 0);
      house(k, z, deck + 0.17, 0.6, 0.42, 0.4, WHITE, 0);
      for (let i = 0; i < 4; i++) {
        const y = deck + 0.05 + i * 0.145;
        panes(k, i ? 0.301 : 0.331, y, z - 0.14, z + 0.14);
        for (let j = 0; j < 5; j++) k.box(-0.2 + j * 0.1, y, z + (i ? 0.2 : 0.25), 0.05, 0.05, 0.006, GLASS, 0.45);
      }
      k.box(0, deck + 0.6, z, 0.78, 0.016, 0.34, '#dfe3e0');
      house(k, z + 0.04, deck + 0.616, 0.56, 0.12, 0.26, WHITE, 1.2);
      for (const s of [-1, 1]) k.box(s * 0.375, deck + 0.616, z, 0.012, 0.06, 0.32, WHITE);
      mast(k, 0, deck + 0.74, z, 0.34);
      funnel(k, deck + 0.16, -2, 0.1, 0.52, '#2a5c8a');
      for (const s of [-1, 1]) lifeboat(k, s * 0.35, deck + 0.26, z - 0.02);
      // Bow: windlass, anchors, foremast, a breakwater that keeps the waves off the boxes.
      k.box(0, 0.26, 1.72, 0.36, 0.08, 0.016, '#a83d2e');
      for (const s of [-1, 1]) {
        k.cyl(s * 0.07, 0.27, 1.82, 0.028, 0.028, 0.04, '#59636a', 14);
        k.box(s * 0.215, 0.18, 1.86, 0.016, 0.07, 0.05, '#2b3135');
      }
      mast(k, 0, 0.3, 1.9, 0.36);
      rails(k, 0.375, deck, -2.05, 1.3);
      return true;
    }
    case 'ferry': {
      hull(k, lines(3.2, 0.34, 0.3, 0.15, 0.26, 0.94), '#ffffff', '#8c2f28', '#c9d0d2', '#2747a0');
      // Car deck behind its doors: the stern gate, and one on each side for a berth along the quay.
      k.box(0, 0.02, -1.605, 0.44, 0.24, 0.02, '#dfe3e6').box(0, 0.14, -1.617, 0.36, 0.008, 0.004, '#8b979d');
      for (const s of [-1, 1]) k.box(s * 0.338, 0.05, -0.75, 0.012, 0.17, 0.3, '#dfe3e6');
      house(k, -0.12, 0.262, 0.64, 0.17, 2.25, '#ffffff', 0);
      house(k, -0.18, 0.44, 0.56, 0.15, 1.8, '#ffffff', 0);
      house(k, 0.68, 0.6, 0.62, 0.13, 0.28, '#ffffff', 1.3);
      panes(k, 0.321, 0.32, -1.1, 0.85, 0.07, 0.13);
      panes(k, 0.281, 0.49, -0.95, 0.6, 0.06, 0.12);
      for (let j = 0; j < 5; j++) k.box(-0.2 + j * 0.1, 0.32, 1.007, 0.06, 0.07, 0.006, GLASS, 0.45);
      for (const s of [-1, 1]) for (const z of [-0.75, -0.28, 0.19]) lifeboat(k, s * 0.325, 0.55, z, 0.36);
      // Sun deck: benches in rows, the rail, the funnel, the mast.
      for (let i = 0; i < 4; i++)
        for (const s of [-1, 1]) k.box(s * 0.12, 0.605, 0.35 - i * 0.13, 0.15, 0.022, 0.035, '#3f7fa8');
      funnel(k, 0.6, -0.55, 0.12, 0.3, RED);
      mast(k, 0, 0.74, 0.62, 0.3);
      rails(k, 0.262, 0.6, -1.02, 0.5);
      rails(k, 0.3, 0.262, -1.52, -1.27);
      mast(k, 0, 0.36, 1.42, 0.26);
      return true;
    }
    case 'barge': {
      // River barge: low enough for any bridge, wheelhouse behind, two rows of containers in an open hold.
      hull(k, lines(2.2, 0.23, 0.1, 0.08, 0.13, 0.98), '#2f4c5e', '#1f2a30', '#6f7a72', '#f1efe8');
      k.box(0, 0.086, 0.18, 0.37, 0.03, 1.5, '#59636a');
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++)
          for (let y = 0; y < 1 + ((i + j) % 2); y++)
            bin(
              k,
              -0.083 + j * 0.166,
              0.118 + y * 0.145,
              -0.28 + i * 0.44,
              BOXES[(i * 3 + j + y * 2) % 8],
              'z',
              [-1, 1],
            );
      house(k, -0.84, 0.086, 0.3, 0.1, 0.36, WHITE, 1);
      house(k, -0.76, 0.19, 0.24, 0.1, 0.18, WHITE, 1.4);
      k.cyl(0.08, 0.19, -0.98, 0.02, 0.018, 0.08, '#d6433a', 12);
      rope(k, [0, 0.3, -0.76], [0, 0.42, -0.76], 0.003, RAIL);
      rails(k, 0.215, 0.086, -0.95, 0.8);
      return true;
    }
    case 'shuttle': {
      // River boat: one glazed saloon, a wheelhouse ahead, an open deck with its awning behind.
      hull(k, lines(1.3, 0.19, 0.09, 0.06, 0.34, 0.92), '#ffffff', '#8c2f28', '#b98f5f', '#2f7d57');
      house(k, 0.02, 0.078, 0.31, 0.13, 0.66, '#ffffff', 1.1);
      house(k, 0.24, 0.215, 0.2, 0.09, 0.14, '#ffffff', 1.4);
      k.box(0, 0.2, -0.45, 0.3, 0.01, 0.26, '#2f7d57');
      for (const s of [-1, 1]) k.cyl(s * 0.14, 0.078, -0.56, 0.005, 0.005, 0.125, RAIL, 8);
      for (let i = 0; i < 2; i++) k.box(0, 0.078, -0.4 - i * 0.1, 0.2, 0.03, 0.035, '#a9835a');
      rails(k, 0.165, 0.078, -0.6, -0.33);
      rope(k, [0, 0.3, 0.22], [0, 0.42, 0.22], 0.003, RAIL);
      return true;
    }
    // Funnels in the colour of the company: see 'locoMark'.
    case 'cargoMark':
      smooth(
        k,
        new T.CylinderGeometry(0.0885, 0.0995, 0.36, 20).scale(0.8, 1, 1.3).translate(0, 0.215 + 0.42, -2),
        '#ffffff',
      );
      return true;
    case 'bargeMark':
      k.cyl(0.08, 0.2, -0.98, 0.0205, 0.019, 0.05, '#ffffff', 12);
      return true;
  }
  return false;
}

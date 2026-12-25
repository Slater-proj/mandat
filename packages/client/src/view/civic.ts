/**
 * Other faces of the everyday public services: a village school of 1900 is no lycée of the seventies. The first look of
 * each type stays in models.ts. Whatever the look, vehicles, flag and playground keep their place on the plot, because
 * the people who use them are drawn elsewhere.
 */

import * as T from 'three';
import { type Kit, plot } from './models.ts';

/** Tower where firefighters train: a stair in a steel frame, a wall with openings to climb in, a hose drying from the top. */
function drillTower(k: Kit, x: number, z: number) {
  const W = 0.085,
    D = 0.09,
    H = 0.235,
    steel = '#8b979d';
  k.box(x, 0.02, z, 0.21, 0.014, 0.22, '#b9bdb8');
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    k.box(x + a * W, 0.034, z + b * D, 0.011, 0.98, 0.011, steel);
  for (let f = 0; f < 4; f++) {
    const y = 0.034 + f * H;
    // Floor with its opening for the stair, beams under it, rail around it.
    if (f) {
      for (const s of [-1, 1]) k.box(x, y - 0.012, z + s * D, W * 2, 0.012, 0.008, steel);
      k.box(x + 0.042, y, z, 0.086, 0.006, D * 2, '#aab2b6').box(x - 0.045, y, z - 0.07, 0.086, 0.006, 0.04, '#aab2b6');
      k.box(x - 0.045, y, z + 0.07, 0.086, 0.006, 0.04, '#aab2b6');
      for (const h of [0.034, 0.066]) {
        k.box(x, y + h, z + D, W * 2, 0.004, 0.004, SCARLET);
        for (const s of [-1, 1]) k.box(x + s * W, y + h, z, 0.004, 0.004, D * 2, SCARLET);
      }
    }
    // Eight steps from one floor to the next, each flight the other way.
    for (let i = 0; i < 8; i++)
      k.box(
        x - 0.045,
        y + ((i + 1) / 8) * H - 0.01,
        z + (f % 2 ? -1 : 1) * (0.044 - i * 0.0125),
        0.05,
        0.004,
        0.015,
        '#8d979d',
      );
    // Rear wall: painted panels around a real opening on each floor.
    const back = z - D - 0.004;
    for (const s of [-1, 1]) k.box(x + s * 0.062, y + 0.002, back, 0.052, H - 0.004, 0.006, '#e6eaeb');
    k.box(x, y + 0.002, back, 0.072, 0.07, 0.006, '#e6eaeb').box(
      x,
      y + 0.165,
      back,
      0.072,
      H - 0.167,
      0.006,
      '#e6eaeb',
    );
    k.box(x, y + 0.069, back - 0.003, 0.084, 0.006, 0.012, SCARLET);
  }
  const top = 0.034 + 4 * H;
  k.gable(x, top + 0.04, z, W * 2 + 0.05, 0.05, D * 2 + 0.05, SCARLET);
  k.box(x + W + 0.024, top + 0.02, z + 0.03, 0.05, 0.006, 0.006, steel);
  k.cyl(x + W + 0.042, 0.12, z + 0.03, 0.0045, 0.0045, top - 0.1, '#d9c9a0', 7);
}
const BRICK = '#a5573f',
  /** Painted red: doors, canopies, fins. Never the red of bricks, which the shader lays in courses. */
  SCARLET = '#c43a2e',
  STONE = '#f3ead6',
  TRIM = '#fbf5e6',
  PLASTER = '#eef1f4',
  TILE = '#c25b40',
  OLD_TILE = '#c06a3f',
  SLATE = '#5d7180',
  ZINC = '#8b98a0',
  MEADOW = '#86bd5c',
  LAWN = '#8dbb62',
  PAVE = '#cfcdc4',
  WOOD = '#b98a5a',
  GLASS = '#8fb9cc',
  DARK = '#2f3b44',
  COPPER = '#4f8f86',
  BLUE = '#2453a6',
  CROSS = '#23a36f';

/** A glazed wall seen from the front: panes, posts and rails. */
const glazing = (k: Kit, x: number, y: number, z: number, w: number, h: number, posts: number, frame = '#dfe3e6') => {
  k.box(x, y, z, w, h, 0.01, GLASS, 0.35);
  for (let i = 0; i <= posts; i++) k.box(x - w / 2 + (w * i) / posts, y, z + 0.006, 0.008, h, 0.01, frame);
  for (const e of [0, 0.5, 1]) k.box(x, y + (h - 0.008) * e, z + 0.006, w, 0.008, 0.01, frame);
};
/** Half a sphere standing at `y`. */
const dome = (k: Kit, x: number, y: number, z: number, r: number, tall: number, c: string, seg = 20) => {
  const g = new T.SphereGeometry(r, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, tall, 1);
  g.translate(x, y, z);
  k.add(g, c);
};
/** Vault along x: gymnasium, market hall, chapel. */
const barrel = (k: Kit, x: number, y: number, z: number, w: number, r: number, tall: number, c: string) => {
  const g = new T.CylinderGeometry(r, r, w, 18, 1, false, 0, Math.PI);
  g.rotateZ(Math.PI / 2);
  g.scale(1, tall, 1);
  g.translate(x, y, z);
  k.add(g, c);
};
/** Playground: marked court, hopscotch and a frame to climb. */
const playground = (k: Kit, c: string) => {
  k.box(0.38, 0.021, 0.42, 0.84, 0.006, 0.84, c).box(0.38, 0.028, 0.42, 0.016, 0.003, 0.84, '#ffffff');
  for (let i = 0; i < 6; i++)
    k.box(0.04, 0.028, 0.14 + i * 0.075, i % 2 ? 0.1 : 0.05, 0.002, 0.06, ['#f2c84b', '#ffffff', '#7fb7d6'][i % 3]);
};
/** Doors of a fire station, always in the same place: the engines come out there. */
const bays = (k: Kit, z: number, leaf: string, arch: boolean) => {
  for (let i = 0; i < 3; i++) {
    const x = -0.34 + i * 0.24;
    k.box(x, 0.02, z, 0.2, 0.235, 0.012, arch ? TRIM : '#dfe3e6').box(
      x,
      0.02,
      z + 0.007,
      0.17,
      0.21,
      0.008,
      i === 1 ? '#23282d' : leaf,
    );
    if (arch) k.disc(x, 0.23, z - 0.002, 0.1, TRIM).disc(x, 0.23, z + 0.003, 0.085, i === 1 ? '#23282d' : leaf);
    if (i !== 1)
      for (let q = 1; q < 5; q++)
        k.box(x, 0.02 + q * 0.042, z + 0.012, 0.17, 0.004, 0.004, arch ? '#7d2219' : '#59636a');
  }
};
const engines = (k: Kit) =>
  k
    .van(-0.1, 0.32, '#d63427', '#f3efe6', 0.3, -Math.PI / 2)
    .box(-0.1, 0.112, 0.3, 0.03, 0.012, 0.24, '#d5d9da')
    .van(0.3, 0.4, '#d63427', '#f2b43c', 0.22);
const patrol = (k: Kit) => k.van(0.22, 0.4, '#f4f4f0', BLUE, 0.23).van(0.38, 0.22, '#f4f4f0', BLUE, 0.21, Math.PI / 2);
const cross = (k: Kit, x: number, y: number, z: number) =>
  k.box(x, y + 0.055, z, 0.16, 0.05, 0.03, CROSS, 1).box(x, y, z, 0.05, 0.16, 0.03, CROSS, 1);

type Look = (k: Kit) => void;
const LOOKS: Record<string, Look[]> = {
  school: [
    // 1900: brick and stone, a pediment with its clock, a covered playground, two big trees.
    (k) => {
      plot(k, 1.96, '#d8c79f');
      playground(k, '#cdb48a');
      for (const s of [-1, 1])
        k.box(s * 0.58, 0.02, -0.55, 0.66, 0.42, 0.5, BRICK)
          .windows(s * 0.58, 0.04, -0.55, 0.66, 0.5, 1, 0.38, 4, 3, '#48607a', 0.5)
          .box(s * 0.58, 0.02, -0.55, 0.68, 0.05, 0.52, STONE)
          .box(s * 0.58, 0.41, -0.55, 0.69, 0.025, 0.53, STONE)
          .hip(s * 0.58, 0.435, -0.55, 0.72, 0.17, 0.56, SLATE, 0.5);
      k.box(0, 0.02, -0.53, 0.52, 0.66, 0.6, BRICK)
        .windows(0, 0.05, -0.53, 0.52, 0.6, 2, 0.3, 4, 4, '#48607a', 0.46)
        .box(0, 0.33, -0.53, 0.535, 0.02, 0.615, STONE)
        .box(0, 0.68, -0.53, 0.55, 0.03, 0.63, STONE)
        .hip(0, 0.71, -0.53, 0.56, 0.18, 0.64, SLATE, 0.45)
        .gable(0, 0.71, -0.25, 0.4, 0.15, 0.08, STONE)
        .disc(0, 0.765, -0.208, 0.045, TRIM, 0.6)
        .box(0, 0.02, -0.225, 0.13, 0.22, 0.012, '#5a3d28')
        .hip(0, 0.89, -0.53, 0.12, 0.12, 0.12, ZINC, 0.7)
        .hip(0, 1.01, -0.53, 0.14, 0.12, 0.14, SLATE, 0.05);
      for (const x of [-0.24, 0.24]) k.box(x, 0.02, -0.225, 0.04, 0.66, 0.02, STONE);
      // Covered playground along the wall, on its cast iron posts.
      for (let i = 0; i < 5; i++) k.cyl(-0.68, 0.02, -0.14 + i * 0.2, 0.01, 0.01, 0.26, '#4c6b5a', 6);
      k.box(-0.93, 0.02, 0.26, 0.03, 0.3, 0.92, BRICK).gable(-0.8, 0.28, 0.26, 0.34, 0.09, 0.96, OLD_TILE);
      k.bench(-0.84, 0.1, Math.PI / 2).bench(-0.84, 0.4, Math.PI / 2);
      k.tree(0.84, 0.2, 1.8, '#6aa84f').tree(0.84, 0.84, 1.7).tree(-0.2, 0.86, 1.2);
    },
    // Today: timber, planted roofs, coloured fins, a yard under the trees.
    (k) => {
      plot(k, 1.96, LAWN);
      playground(k, '#d98d5f');
      k.box(0.05, 0.02, -0.62, 1.76, 0.34, 0.5, WOOD)
        .windows(0.05, 0.05, -0.62, 1.76, 0.5, 1, 0.3, 14, 3, '#5e97ac', 0.72)
        .box(0.05, 0.36, -0.6, 1.86, 0.035, 0.6, '#efe9dc')
        .box(0.05, 0.395, -0.6, 1.78, 0.02, 0.52, MEADOW)
        .box(-0.68, 0.02, 0.05, 0.42, 0.26, 0.86, PLASTER)
        .windows(-0.68, 0.04, 0.05, 0.42, 0.86, 1, 0.24, 3, 7, '#5e97ac', 0.66)
        .box(-0.66, 0.28, 0.06, 0.54, 0.03, 0.96, '#efe9dc')
        .box(-0.66, 0.31, 0.06, 0.46, 0.018, 0.88, MEADOW);
      const hues = ['#e2574c', '#f2b43c', '#5aa9c9', '#6db36d', '#a06ab4'];
      for (let i = 0; i < 15; i++) k.box(-0.36 + i * 0.09, 0.03, -0.345, 0.014, 0.32, 0.04, hues[i % 5]);
      for (let i = 0; i < 3; i++) k.cyl(-0.3 + i * 0.5, 0.412, -0.62, 0.06, 0.06, 0.04, '#cfe3ea', 14);
      // Sandpit, slide and stepping logs.
      k.cyl(-0.18, 0.018, 0.72, 0.15, 0.15, 0.008, '#ead9a8', 16);
      k.box(-0.18, 0.02, 0.66, 0.07, 0.16, 0.07, '#f2b43c').hip(-0.18, 0.18, 0.66, 0.1, 0.06, 0.1, '#e2574c', 0.05);
      const slide = new T.BoxGeometry(0.05, 0.008, 0.2);
      slide.rotateX(0.62);
      slide.translate(-0.18, 0.075, 0.77);
      k.add(slide, '#5aa9c9');
      for (let i = 0; i < 5; i++) k.cyl(-0.75 + i * 0.07, 0.02, 0.75, 0.02, 0.02, 0.03 + (i % 3) * 0.02, WOOD, 7);
      k.tree(0.86, 0.86, 1.5).tree(0.88, 0.1, 1.3, '#6aa84f').tree(-0.84, 0.88, 1.2, '#7fae4a').bench(0.38, 0.9);
    },
    // The seventies: a long bar on three floors, coloured panels, the gymnasium and its vault.
    (k) => {
      plot(k, 1.96, '#c9cbc4');
      playground(k, '#5f8f7a');
      k.box(0, 0.02, -0.68, 1.8, 0.78, 0.36, '#dcd8cd')
        .windows(0, 0.03, -0.68, 1.8, 0.36, 3, 0.25, 16, 3, '#48607a', 0.78)
        .rim(0, 0.8, -0.68, 1.82, 0.38, '#b9b4a6')
        .box(-0.5, 0.8, -0.68, 0.2, 0.09, 0.2, '#b9b4a6')
        .vent(0.3, 0.8, -0.68)
        .vent(0.5, 0.8, -0.68);
      for (let f = 0; f < 3; f++)
        for (let i = 0; i < 8; i++)
          if ((i + f) % 3)
            k.box(
              -0.79 + i * 0.225,
              0.03 + f * 0.25,
              -0.496,
              0.1,
              0.055,
              0.006,
              ['#d9853b', '#3f7fa8', '#d9c04a'][(i + f * 2) % 3],
            );
      k.box(-0.68, 0.02, 0.06, 0.46, 0.26, 0.82, '#8d99a0');
      barrel(k, -0.68, 0.28, 0.06, 0.46, 0.41, 0.42, ZINC);
      k.windows(-0.68, 0.1, 0.06, 0.46, 0.82, 1, 0.17, 3, 6, '#5e97ac', 0.8);
      k.box(-0.2, 0.02, -0.42, 0.34, 0.02, 0.2, '#a9a498').box(-0.2, 0.26, -0.4, 0.42, 0.02, 0.22, '#dcd8cd');
      for (const x of [-0.38, -0.02]) k.box(x, 0.02, -0.31, 0.02, 0.24, 0.02, '#8b979d');
      // Baskets and the bicycle shed.
      for (const z of [0.04, 0.8])
        k.cyl(0.7, 0.02, z, 0.008, 0.008, 0.2, '#59636a', 5).box(0.7, 0.2, z, 0.09, 0.06, 0.006, '#ffffff');
      k.box(-0.3, 0.2, 0.86, 0.6, 0.012, 0.14, ZINC);
      for (const x of [-0.58, -0.3, -0.02]) k.box(x, 0.02, 0.91, 0.012, 0.18, 0.012, '#59636a');
      k.tree(0.88, 0.88, 1.4).tree(0.9, -0.2, 1.3, '#6aa84f').tree(0.9, 0.35, 1.2);
    },
  ],
  police: [
    // The old police station: ashlar, slate, a blue lamp by the door.
    (k) => {
      plot(k, 0.98, PAVE);
      k.box(-0.08, 0.02, -0.13, 0.76, 0.5, 0.56, STONE)
        .windows(-0.08, 0.03, -0.13, 0.76, 0.56, 2, 0.24, 6, 4, '#3d5166', 0.44)
        .box(-0.08, 0.02, -0.13, 0.78, 0.045, 0.58, '#c9c4b6')
        .box(-0.08, 0.265, -0.13, 0.775, 0.016, 0.575, TRIM)
        .box(-0.08, 0.51, -0.13, 0.8, 0.026, 0.6, TRIM)
        .hip(-0.08, 0.536, -0.13, 0.78, 0.17, 0.58, SLATE, 0.72);
      for (const x of [-0.32, -0.08, 0.16])
        k.box(x, 0.55, 0.11, 0.09, 0.1, 0.08, TRIM)
          .box(x, 0.565, 0.152, 0.055, 0.065, 0.004, '#3d5166', 0.6)
          .gable(x, 0.65, 0.11, 0.11, 0.05, 0.09, SLATE);
      k.box(-0.08, 0.02, 0.155, 0.12, 0.19, 0.012, BLUE).box(-0.08, 0.22, 0.17, 0.26, 0.05, 0.014, BLUE, 0.7);
      for (const x of [-0.17, 0.01]) k.box(x, 0.1, 0.17, 0.022, 0.05, 0.022, '#5a8be0', 1);
      for (let i = 0; i < 2; i++)
        k.box(-0.08, 0.02, 0.19 + i * 0.03, 0.24 - i * 0.03, 0.022 - i * 0.01, 0.05, '#c9c4b6');
      patrol(k);
    },
    // The new one: a dark box over a glass ground floor, a mast, cameras.
    (k) => {
      plot(k, 0.98, PAVE);
      k.box(-0.08, 0.02, -0.14, 0.7, 0.24, 0.52, '#c3bfb2');
      glazing(k, -0.08, 0.02, 0.125, 0.68, 0.22, 9);
      k.box(-0.1, 0.25, -0.1, 0.78, 0.34, 0.66, DARK)
        .windows(-0.1, 0.26, -0.1, 0.78, 0.66, 1, 0.3, 11, 9, '#7fa4ba', 0.46)
        .box(-0.1, 0.25, 0.232, 0.78, 0.03, 0.01, BLUE, 0.6)
        .box(-0.34, 0.47, 0.236, 0.2, 0.06, 0.012, '#ffffff', 0.9)
        .rim(-0.1, 0.59, -0.1, 0.78, 0.66, '#445159', 0.03)
        .vent(-0.2, 0.59, -0.2)
        .vent(0.02, 0.59, -0.2)
        .cyl(0.16, 0.59, -0.3, 0.012, 0.005, 0.5, '#d5d9da', 6)
        .cyl(0.16, 0.92, -0.3, 0.03, 0.03, 0.02, '#d5d9da', 8);
      for (let i = 0; i < 5; i++) k.cyl(-0.42 + i * 0.1, 0.02, 0.42, 0.011, 0.011, 0.07, '#59636a', 6);
      patrol(k);
    },
  ],
  fire: [
    // Country fire station: rendered walls, tiled roof, arched doors, hoses drying in the tower.
    (k) => {
      plot(k, 0.98, PAVE);
      k.box(-0.1, 0.02, -0.12, 0.76, 0.34, 0.58, '#f0d7a4').gable(-0.1, 0.36, -0.12, 0.66, 0.2, 0.84, TILE, true);
      bays(k, 0.176, SCARLET, true);
      k.box(-0.1, 0.345, 0.18, 0.77, 0.02, 0.02, TRIM);
      k.box(0.37, 0.02, -0.26, 0.18, 0.78, 0.2, '#f0d7a4')
        .windows(0.37, 0.1, -0.26, 0.18, 0.2, 2, 0.3, 1, 1, '#3d5166', 0.36)
        .box(0.37, 0.78, -0.26, 0.2, 0.02, 0.22, TRIM)
        .hip(0.37, 0.8, -0.26, 0.24, 0.17, 0.26, TILE, 0.05)
        .cyl(0.37, 0.96, -0.26, 0.012, 0.004, 0.1, '#8b979d', 5);
      // The siren on the ridge.
      k.cyl(-0.3, 0.55, -0.12, 0.012, 0.012, 0.09, '#59636a', 6).cyl(
        -0.3,
        0.63,
        -0.12,
        0.045,
        0.02,
        0.04,
        '#d63427',
        10,
      );
      engines(k);
    },
    // Modern: glass doors, red fins, a steel tower for training.
    (k) => {
      plot(k, 0.98, PAVE);
      k.box(-0.1, 0.02, -0.13, 0.74, 0.3, 0.58, DARK);
      bays(k, 0.176, GLASS, false);
      // The canopy: a red edge around a gravelled roof, with its panels, its skylight and its gutters.
      k.box(-0.1, 0.32, -0.08, 0.84, 0.03, 0.72, SCARLET)
        .box(-0.1, 0.35, -0.08, 0.8, 0.004, 0.68, '#a9aca6')
        .rim(-0.1, 0.35, -0.08, 0.84, 0.72, SCARLET, 0.012);
      for (let i = 0; i < 4; i++)
        k.box(-0.4 + i * 0.105, 0.358, 0.155, 0.092, 0.005, 0.11, '#c9d0d2').box(
          -0.4 + i * 0.105,
          0.3625,
          0.155,
          0.086,
          0.002,
          0.104,
          '#24405e',
        );
      k.box(0.2, 0.354, 0.17, 0.14, 0.02, 0.09, '#f1f2ef').box(0.2, 0.374, 0.17, 0.12, 0.004, 0.07, '#9fc4d4');
      for (const x of [-0.46, 0.27]) k.box(x, 0.02, 0.267, 0.012, 0.3, 0.012, '#8b979d');
      k.box(-0.2, 0.35, -0.2, 0.52, 0.22, 0.4, '#e6eaeb')
        .windows(-0.2, 0.36, -0.2, 0.52, 0.4, 1, 0.2, 8, 5, '#5e97ac', 0.8)
        .box(-0.2, 0.57, -0.2, 0.5, 0.005, 0.38, '#a9aca6')
        .rim(-0.2, 0.57, -0.2, 0.54, 0.42, SCARLET, 0.026)
        .vent(-0.25, 0.575, -0.25)
        .box(-0.05, 0.575, -0.29, 0.07, 0.03, 0.09, '#d5d9da')
        .cyl(-0.38, 0.575, -0.08, 0.012, 0.012, 0.045, '#8b979d', 12);
      for (let i = 0; i < 7; i++) k.box(0.1 + i * 0.022, 0.35, -0.02 - i * 0.02, 0.008, 0.16, 0.05, SCARLET);
      drillTower(k, 0.375, -0.26);
      engines(k);
    },
  ],
  clinic: [
    // Health centre: one floor of timber around a planted roof.
    (k) => {
      plot(k, 0.98, LAWN);
      k.box(0.02, 0.021, 0.36, 0.86, 0.006, 0.24, PAVE);
      k.box(-0.02, 0.02, -0.14, 0.86, 0.26, 0.6, WOOD)
        .windows(-0.02, 0.04, -0.14, 0.86, 0.6, 1, 0.23, 9, 6, '#5e97ac', 0.7)
        .box(-0.02, 0.28, -0.12, 0.92, 0.03, 0.7, '#f1f6f7')
        .box(-0.02, 0.31, -0.12, 0.84, 0.02, 0.6, MEADOW)
        .cyl(-0.18, 0.31, -0.16, 0.16, 0.16, 0.13, '#f1f6f7', 20)
        .cyl(-0.18, 0.44, -0.16, 0.18, 0.02, 0.06, GLASS, 20);
      glazing(k, -0.12, 0.02, 0.172, 0.24, 0.24, 4);
      cross(k, 0.3, 0.34, 0.2);
      for (const x of [-0.3, 0.06]) k.cyl(x, 0.02, 0.3, 0.008, 0.008, 0.26, '#8b979d', 6);
      k.van(0.27, 0.4, '#ffffff', CROSS, 0.23).tree(-0.42, 0.42, 1).bench(-0.28, 0.42).tree(0.43, -0.42, 0.9);
    },
    // Former hospice: stone, slates, a bell turret.
    (k) => {
      plot(k, 0.98, PAVE);
      k.box(0, 0.02, -0.16, 0.88, 0.48, 0.48, STONE)
        .windows(0, 0.03, -0.16, 0.88, 0.48, 2, 0.23, 8, 4, '#48607a', 0.42)
        .box(0, 0.255, -0.16, 0.895, 0.014, 0.495, TRIM)
        .box(0, 0.49, -0.16, 0.92, 0.024, 0.52, TRIM)
        .hip(0, 0.514, -0.16, 0.92, 0.2, 0.52, SLATE, 0.6)
        .box(0, 0.02, 0.09, 0.24, 0.5, 0.08, STONE)
        .gable(0, 0.52, 0.06, 0.28, 0.12, 0.18, SLATE)
        .box(0, 0.02, 0.134, 0.1, 0.18, 0.008, '#3a6b52')
        .box(0, 0.7, -0.16, 0.1, 0.1, 0.1, TRIM)
        .hip(0, 0.8, -0.16, 0.13, 0.16, 0.13, SLATE, 0.05);
      cross(k, 0, 0.3, 0.14);
      k.van(0.27, 0.4, '#ffffff', CROSS, 0.23).tree(-0.4, 0.38, 1.1).tree(-0.2, 0.44, 0.7, '#6aa84f').bench(-0.3, 0.3);
    },
  ],
  culture: [
    // Picture palace of the thirties: steps, fins and a lit sign.
    (k) => {
      plot(k, 0.96, PAVE);
      k.box(0, 0.02, -0.14, 0.82, 0.42, 0.6, '#f0d7a4').rim(0, 0.44, -0.14, 0.84, 0.62, '#c9a24c', 0.03);
      for (let i = 0; i < 4; i++)
        k.box(0, 0.02, 0.17 + i * 0.012, 0.6 - i * 0.13, 0.5 + i * 0.09, 0.03, i % 2 ? SCARLET : TRIM);
      for (let i = -3; i <= 3; i++) k.box(i * 0.026, 0.3, 0.226, 0.007, 0.46 - Math.abs(i) * 0.05, 0.01, '#ffdf8a', 1);
      k.box(0, 0.22, 0.29, 0.56, 0.07, 0.18, '#7d2219').box(0, 0.23, 0.382, 0.52, 0.05, 0.006, '#fff1c4', 1);
      for (let i = 0; i < 9; i++) k.box(-0.24 + i * 0.06, 0.212, 0.34, 0.02, 0.008, 0.02, '#ffdf8a', 1);
      for (const x of [-0.12, 0, 0.12]) k.box(x, 0.02, 0.222, 0.09, 0.18, 0.008, GLASS, 0.5);
      for (const x of [-0.34, 0.34])
        k.box(x, 0.08, 0.166, 0.1, 0.16, 0.012, '#c9a24c').box(
          x,
          0.09,
          0.173,
          0.08,
          0.14,
          0.004,
          x < 0 ? '#3f7fa8' : '#d9566a',
        );
      k.vent(-0.2, 0.44, -0.3).vent(0.2, 0.44, -0.3).tree(-0.41, 0.4, 0.8).tree(0.41, 0.4, 0.8);
    },
    // Media library: a white volume laid over a glass one, a reading garden.
    (k) => {
      plot(k, 0.96, LAWN);
      k.box(0.05, 0.021, 0.3, 0.6, 0.006, 0.34, PAVE);
      k.box(-0.04, 0.02, -0.14, 0.66, 0.24, 0.52, '#b9c4c8');
      glazing(k, -0.04, 0.02, 0.125, 0.64, 0.24, 10, DARK);
      const g = new T.BoxGeometry(0.84, 0.28, 0.52);
      g.rotateY(0.16);
      g.translate(0, 0.4, -0.1);
      k.add(g, PLASTER);
      // Perforated skin: slits like the backs of books.
      for (let i = 0; i < 15; i++) {
        const x = -0.36 + i * 0.05,
          h = 0.1 + ((i * 7) % 5) * 0.028;
        k.box(
          x * Math.cos(0.16) + 0.264 * Math.sin(0.16),
          0.3,
          -0.1 - x * Math.sin(0.16) + 0.264 * Math.cos(0.16),
          0.016,
          h,
          0.008,
          '#5e97ac',
          0.7,
          0.16,
        );
      }
      k.vent(-0.1, 0.54, -0.2).vent(0.1, 0.54, -0.24);
      k.tree(-0.4, 0.38, 1).tree(0.42, -0.42, 0.9, '#6aa84f').bench(-0.22, 0.4).bench(0.3, 0.42).tree(0.42, 0.42, 0.7);
    },
    // Old opera house: columns, pediment, copper roof.
    (k) => {
      plot(k, 0.96, PAVE);
      k.box(0, 0.02, -0.15, 0.8, 0.48, 0.58, STONE)
        .windows(0, 0.04, -0.15, 0.8, 0.58, 2, 0.23, 7, 5, '#48607a', 0.4)
        .box(0, 0.5, -0.15, 0.84, 0.03, 0.62, TRIM)
        .hip(0, 0.53, -0.15, 0.82, 0.1, 0.6, COPPER, 0.75);
      dome(k, 0, 0.62, -0.18, 0.2, 0.8, COPPER);
      k.cyl(0, 0.77, -0.18, 0.03, 0.02, 0.07, '#c9a24c', 8);
      for (let i = 0; i < 4; i++) k.box(0, 0.02 + i * 0.016, 0.33 - i * 0.03, 0.62, 0.016, 0.1, '#e4ddcc');
      for (let i = 0; i < 6; i++) k.cyl(-0.25 + i * 0.1, 0.08, 0.24, 0.022, 0.018, 0.34, TRIM, 10);
      k.box(0, 0.42, 0.2, 0.62, 0.05, 0.14, TRIM).gable(0, 0.47, 0.2, 0.64, 0.12, 0.14, TRIM);
      for (const x of [-0.15, 0.05, 0.15]) k.box(x, 0.08, 0.146, 0.06, 0.19, 0.01, '#ffcf80', 0.8);
      for (const x of [-0.38, 0.38]) k.lantern(x, 0.36, 0.2, 0.022, 0.02, DARK);
    },
  ],
  temple: [
    // Country church: nave, buttresses, a square tower and its spire.
    (k) => {
      plot(k, 0.98, LAWN);
      k.box(0.08, 0.021, 0.36, 0.14, 0.006, 0.26, PAVE);
      k.box(0.08, 0.02, -0.1, 0.36, 0.34, 0.68, STONE).gable(0.08, 0.36, -0.1, 0.42, 0.24, 0.72, SLATE);
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          k.box(0.08 + s * 0.195, 0.02, -0.36 + i * 0.18, 0.05, 0.24, 0.035, '#e4ddcc').box(
            0.08 + s * 0.184,
            0.1,
            -0.27 + i * 0.18,
            0.008,
            0.17,
            0.05,
            i % 2 ? '#d98a4a' : '#5a7fc0',
            0.8,
          );
      k.box(-0.2, 0.02, 0.1, 0.22, 0.68, 0.22, STONE)
        .box(-0.2, 0.36, 0.1, 0.235, 0.018, 0.235, TRIM)
        .box(-0.2, 0.7, 0.1, 0.25, 0.024, 0.25, TRIM)
        .hip(-0.2, 0.724, 0.1, 0.24, 0.42, 0.24, SLATE, 0.02);
      for (const [x, z, w, d] of [
        [-0.2, 0.213, 0.09, 0.006],
        [-0.2, -0.013, 0.09, 0.006],
        [-0.313, 0.1, 0.006, 0.09],
        [-0.087, 0.1, 0.006, 0.09],
      ])
        k.box(x, 0.5, z, w, 0.14, d, DARK);
      k.cyl(-0.2, 1.13, 0.1, 0.006, 0.004, 0.12, '#c9a24c', 5);
      k.box(0.08, 0.02, 0.246, 0.1, 0.17, 0.01, '#5a3d28');
      k.disc(0.08, 0.31, 0.246, 0.05, '#c96f8c', 0.8);
      k.tree(0.4, 0.38, 1.2).tree(0.41, -0.38, 1).tree(-0.4, -0.38, 1.3, '#4a8a4d').bench(-0.2, 0.4);
    },
    // Three roofs one above the other, a gravel garden, a lantern on each side.
    (k) => {
      plot(k, 0.98, LAWN);
      k.box(0, 0.02, -0.06, 0.78, 0.05, 0.7, '#c9c4b6').box(0, 0.021, 0.38, 0.16, 0.006, 0.22, PAVE);
      let y = 0.07;
      for (let i = 0; i < 3; i++) {
        const w = 0.5 - i * 0.12;
        k.box(0, y, -0.06, w, 0.17, w, i ? TRIM : '#f0d7a4');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) k.cyl((sx * w) / 2, y, -0.06 + (sz * w) / 2, 0.014, 0.014, 0.17, '#a8382c', 8);
        for (const s of [-1, 1]) k.box(0, y + 0.02, -0.06 + s * (w / 2 + 0.004), w * 0.4, 0.12, 0.008, '#ffcf80', 0.8);
        y += 0.17;
        // Eaves that turn up: a wide flat slope under a steep one.
        k.hip(0, y, -0.06, w + 0.26, 0.045, w + 0.26, SLATE, 0.72).hip(
          0,
          y + 0.045,
          -0.06,
          (w + 0.26) * 0.72,
          0.07,
          (w + 0.26) * 0.72,
          SLATE,
          0.5,
        );
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            k.box(sx * (w / 2 + 0.12), y + 0.008, -0.06 + sz * (w / 2 + 0.12), 0.03, 0.022, 0.03, '#c9a24c', 0, 0.785);
        y += 0.09;
      }
      k.cyl(0, y + 0.02, -0.06, 0.02, 0.006, 0.2, '#c9a24c', 8);
      for (let i = 0; i < 4; i++)
        k.cyl(0, y + 0.05 + i * 0.035, -0.06, 0.034 - i * 0.005, 0.034 - i * 0.005, 0.008, '#c9a24c', 10);
      for (const x of [-0.2, 0.2])
        k.box(x, 0.02, 0.36, 0.03, 0.09, 0.03, '#b4b2a6')
          .box(x, 0.11, 0.36, 0.045, 0.035, 0.045, '#ffe9a8', 0.9)
          .hip(x, 0.145, 0.36, 0.08, 0.03, 0.08, '#b4b2a6', 0.2);
      k.tree(-0.41, 0.4, 1, '#c96f5a').tree(0.41, 0.4, 0.9).tree(0.42, -0.42, 1.1, '#4a8a4d');
    },
    // Domes and two slender towers around a court with its basin.
    (k) => {
      plot(k, 0.98, PAVE);
      k.box(0, 0.02, -0.16, 0.7, 0.28, 0.5, TRIM)
        .windows(0, 0.05, -0.16, 0.7, 0.5, 1, 0.24, 7, 5, '#5a7fc0', 0.36)
        .box(0, 0.3, -0.16, 0.73, 0.022, 0.53, '#c9a24c')
        .cyl(0, 0.32, -0.16, 0.19, 0.19, 0.08, TRIM, 20);
      dome(k, 0, 0.4, -0.16, 0.2, 1.05, '#4a9fb0', 24);
      k.cyl(0, 0.6, -0.16, 0.008, 0.004, 0.1, '#c9a24c', 6);
      for (const x of [-0.26, 0.26]) dome(k, x, 0.32, -0.16, 0.08, 1, '#4a9fb0', 14);
      for (const x of [-0.41, 0.41]) {
        k.cyl(x, 0.02, 0.1, 0.034, 0.026, 0.82, TRIM, 12)
          .cyl(x, 0.6, 0.1, 0.045, 0.045, 0.025, '#c9a24c', 12)
          .cyl(x, 0.84, 0.1, 0.034, 0.002, 0.12, '#4a9fb0', 12);
      }
      k.box(0, 0.02, 0.1, 0.2, 0.36, 0.04, TRIM)
        .box(0, 0.02, 0.123, 0.12, 0.25, 0.006, '#2f6f7d')
        .disc(0, 0.27, 0.121, 0.06, '#2f6f7d');
      k.cyl(0, 0.018, 0.33, 0.1, 0.1, 0.03, '#e4ddcc', 8).cyl(0, 0.045, 0.33, 0.085, 0.085, 0.006, '#61b9d8', 8);
      k.tree(-0.24, 0.4, 0.8).tree(0.24, 0.4, 0.8);
    },
    // Of our time: white sails leaning on each other, light between them.
    (k) => {
      plot(k, 0.98, LAWN);
      k.box(0, 0.021, 0.36, 0.2, 0.006, 0.26, PAVE).box(0, 0.02, -0.08, 0.6, 0.02, 0.66, '#d9d4c6');
      for (let i = 0; i < 5; i++) {
        const z = -0.34 + i * 0.13,
          h = 0.88 - i * 0.13;
        for (const s of [-1, 1]) {
          const g = new T.BoxGeometry(0.016, h, 0.12);
          g.translate(0, h / 2, 0);
          g.rotateZ(s * (0.32 - i * 0.012));
          g.translate(s * 0.29, 0.03, z);
          k.add(g, '#f7f7f3');
        }
        // Each arch is glazed at its front, a little behind the edge.
        const pane = new T.Shape([new T.Vector2(-0.26, 0), new T.Vector2(0.26, 0), new T.Vector2(0, h * 0.84)]),
          q = new T.ExtrudeGeometry(pane, { depth: 0.006, bevelEnabled: false });
        q.translate(0, 0.035, z + 0.045);
        k.add(q, i === 4 ? '#9cc7d8' : '#cfe0e6', i === 4 ? 0.7 : 0.3);
      }
      k.box(0, 0.04, 0.235, 0.09, 0.15, 0.012, '#5a3d28');
      k.cyl(-0.36, 0.02, 0.3, 0.012, 0.008, 0.6, '#f7f7f3', 8).cyl(-0.36, 0.56, 0.3, 0.035, 0.02, 0.05, '#c9a24c', 10);
      k.tree(0.4, 0.38, 1).tree(0.42, -0.1, 1.2, '#6aa84f').tree(-0.42, -0.36, 1.1).bench(0.24, 0.42);
    },
  ],
  courthouse: [
    // Today: tall white blades in front of the glass, justice in full view.
    (k) => {
      plot(k, 1.96, '#d9d4c6');
      for (let i = 0; i < 4; i++) k.box(0, 0.02 + i * 0.03, 0.42 - i * 0.05, 1.5, 0.03, 0.14, '#e4ddcc');
      k.box(0, 0.02, -0.3, 1.6, 0.12, 0.96, '#c9c4b6').box(0, 0.14, -0.36, 1.36, 0.78, 0.7, '#8fa9b5');
      glazing(k, 0, 0.14, 0, 1.34, 0.78, 14, DARK);
      for (let i = 0; i < 13; i++) k.box(-0.72 + i * 0.12, 0.14, 0.14, 0.022, 0.86, 0.09, TRIM);
      k.box(0, 0.98, -0.18, 1.62, 0.05, 0.92, '#f1f6f7')
        .box(0, 1.03, -0.3, 0.8, 0.1, 0.4, ZINC)
        .windows(0, 0.16, -0.36, 1.37, 0.71, 3, 0.25, 12, 6, '#48607a', 0.7)
        .disc(0, 0.88, 0.19, 0.06, '#d9a53a');
      for (const x of [-0.7, 0.7])
        k.box(x, 0.02, 0.7, 0.36, 0.05, 0.2, '#c3bfb2')
          .tree(x - 0.08, 0.7, 1.1)
          .tree(x + 0.08, 0.7, 1);
    },
    // Brick palace with corner turrets.
    (k) => {
      plot(k, 1.96, '#cfcdc4');
      k.box(0, 0.02, -0.34, 1.4, 0.66, 0.8, BRICK)
        .windows(0, 0.06, -0.34, 1.4, 0.8, 2, 0.31, 9, 5, '#48607a', 0.44)
        .box(0, 0.02, -0.34, 1.42, 0.06, 0.82, STONE)
        .box(0, 0.35, -0.34, 1.415, 0.02, 0.815, STONE)
        .box(0, 0.67, -0.34, 1.45, 0.03, 0.85, STONE)
        .hip(0, 0.7, -0.34, 1.44, 0.26, 0.84, SLATE, 0.6);
      for (const x of [-0.7, 0.7])
        for (const z of [-0.72, 0.04])
          k.cyl(x, 0.02, z, 0.12, 0.12, 0.78, BRICK, 12)
            .cyl(x, 0.8, z, 0.135, 0.135, 0.024, STONE, 12)
            .cyl(x, 0.824, z, 0.15, 0.005, 0.3, SLATE, 12);
      k.box(0, 0.02, 0.1, 0.46, 0.8, 0.14, STONE)
        .gable(0, 0.82, 0.08, 0.5, 0.2, 0.2, STONE)
        .box(0, 0.08, 0.172, 0.16, 0.3, 0.012, '#5a3d28')
        .box(0, 0.48, 0.172, 0.22, 0.2, 0.01, '#ffcf80', 0.7)
        .disc(0, 0.89, 0.184, 0.05, '#d9a53a');
      for (let i = 0; i < 3; i++) k.box(0, 0.02 + i * 0.02, 0.34 - i * 0.05, 0.6 - i * 0.04, 0.02, 0.16, '#e4ddcc');
      for (const x of [-0.76, -0.45, 0.45]) k.tree(x, 0.72, 1.3);
      k.bench(-0.6, 0.6).bench(0.6, 0.6);
    },
  ],
  water: [
    // A mushroom of concrete over the fields.
    (k) => {
      plot(k, 0.98, '#bcd0a0');
      k.cyl(0, 0, -0.05, 0.17, 0.09, 0.4, '#dcd8cd', 20)
        .cyl(0, 0.4, -0.05, 0.09, 0.085, 0.42, '#dcd8cd', 20)
        .cyl(0, 0.8, -0.05, 0.085, 0.36, 0.24, '#e9e6dd', 24)
        .cyl(0, 1.04, -0.05, 0.36, 0.36, 0.1, '#5aa9c9', 24)
        .cyl(0, 1.14, -0.05, 0.36, 0.05, 0.07, '#e9e6dd', 24)
        .box(0, 0.02, 0.09, 0.07, 0.14, 0.05, '#4a7f9c')
        .box(0.3, 0.02, 0.26, 0.24, 0.16, 0.2, '#e9e4d8')
        .gable(0.3, 0.18, 0.26, 0.28, 0.08, 0.24, '#4a7f9c');
      k.tree(-0.36, 0.34, 1.1).tree(-0.4, -0.36, 1);
    },
    // Brick tower of the first waterworks, and the open basins at its foot.
    (k) => {
      plot(k, 0.98, '#bcd0a0');
      k.cyl(0.2, 0.02, -0.2, 0.19, 0.17, 0.72, BRICK, 16)
        .cyl(0.2, 0.36, -0.2, 0.186, 0.186, 0.02, STONE, 16)
        .cyl(0.2, 0.74, -0.2, 0.18, 0.23, 0.05, STONE, 16)
        .cyl(0.2, 0.79, -0.2, 0.23, 0.23, 0.2, '#4c6b5a', 16)
        .cyl(0.2, 0.99, -0.2, 0.26, 0.02, 0.16, SLATE, 16)
        .box(0.2, 0.02, 0, 0.08, 0.15, 0.02, '#5a3d28');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        k.box(0.2 + Math.sin(a) * 0.186, 0.44, -0.2 + Math.cos(a) * 0.186, 0.04, 0.12, 0.012, '#3d5166', 0.5, a);
      }
      for (const z of [-0.22, 0.24])
        k.cyl(-0.24, 0.015, z, 0.2, 0.2, 0.06, '#d4dadc', 20)
          .cyl(-0.24, 0.05, z, 0.175, 0.175, 0.03, '#4fb0d4', 20)
          .box(-0.24, 0.085, z, 0.4, 0.01, 0.022, '#59636a');
      k.tree(0.36, 0.34, 1.1);
    },
  ],
};
/** Draws look `v` of a service, from 1; look 0 is the one everybody knows. */
export function civic(k: Kit, type: string, v: number): boolean {
  const draw = LOOKS[type]?.[v - 1];
  if (!draw) return false;
  draw(k);
  return true;
}
/** How many looks a service has. */
export const faces = (type: string) => (LOOKS[type]?.length ?? 0) + 1;

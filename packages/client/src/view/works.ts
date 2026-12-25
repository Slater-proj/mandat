/** Buildings and vehicles of the networks added in 0.4: gas, waste water, dams, stations and airports. */
import * as T from 'three';
import type { Kit } from './models.ts';

const PAVE = '#cfcdc4',
  LAWN = '#8dbb62',
  STEEL = '#8b979d',
  GLASS = '#6fa7bd';
const base = (k: Kit, w: number, c: string) => k.box(0, -1.2, 0, w, 1.22, w, c);
/** Horizontal cylinder along x. */
const tank = (k: Kit, x: number, y: number, z: number, r: number, l: number, c: string) => {
  const g = new T.CapsuleGeometry(r, l, 4, 12);
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return k.add(g, c);
};
const sphere = (k: Kit, x: number, y: number, z: number, r: number, c: string, half = false) => {
  const g = new T.SphereGeometry(r, 16, 9, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI);
  g.translate(x, y, z);
  return k.add(g, c);
};
/** Circular basin with water and a rotating bridge. */
const basin = (k: Kit, x: number, z: number, r: number, water: string) =>
  k
    .cyl(x, 0.02, z, r, r, 0.12, '#d5d2c8', 22)
    .cyl(x, 0.05, z, r * 0.88, r * 0.88, 0.1, water, 22)
    .box(x, 0.16, z, r * 1.8, 0.02, 0.05, STEEL)
    .cyl(x, 0.05, z, 0.04, 0.04, 0.16, '#d5d2c8', 8);

/** Adds the building to the kit. Returns false for an unknown type. */
export function network(k: Kit, type: string): boolean {
  switch (type) {
    case 'gasworks':
      base(k, 0.98, PAVE);
      // Spherical holder on its legs, pipes and regulator house.
      sphere(k, -0.16, 0.42, -0.12, 0.27, '#eef1f2');
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        k.cyl(-0.16 + Math.sin(a) * 0.23, 0.02, -0.12 + Math.cos(a) * 0.23, 0.014, 0.014, 0.38, STEEL, 6);
      }
      k.cyl(-0.16, 0.405, -0.12, 0.276, 0.276, 0.03, '#f2b43c', 18)
        .box(0.3, 0.02, 0.26, 0.26, 0.2, 0.24, '#e9e4d8')
        .box(0.3, 0.22, 0.26, 0.3, 0.03, 0.28, '#c25b40')
        .box(0.12, 0.05, -0.1, 0.3, 0.03, 0.03, '#f2b43c')
        .box(0.27, 0.05, 0.04, 0.03, 0.03, 0.3, '#f2b43c')
        .cyl(0.34, 0.02, -0.3, 0.07, 0.07, 0.34, '#dfe3e5', 12);
      break;
    case 'biogas':
      base(k, 0.98, LAWN);
      for (const [x, z] of [
        [-0.2, -0.18],
        [0.22, 0.16],
      ]) {
        k.cyl(x, 0.02, z, 0.24, 0.24, 0.16, '#cfcabd', 18);
        sphere(k, x, 0.17, z, 0.235, '#5d8a56', true);
      }
      k.box(0.28, 0.02, -0.28, 0.26, 0.17, 0.2, '#e9e4d8')
        .box(0.28, 0.19, -0.28, 0.29, 0.03, 0.23, '#6b7552')
        .box(-0.26, 0.02, 0.3, 0.3, 0.09, 0.2, '#7a6248')
        .cyl(0.04, 0.02, -0.38, 0.015, 0.012, 0.5, STEEL, 6)
        .cyl(0.04, 0.52, -0.38, 0.02, 0.004, 0.06, '#6fb7ff', 6, 1);
      break;
    case 'gasplant':
      base(k, 1.96, PAVE);
      k.box(-0.35, 0.02, -0.1, 0.95, 0.5, 1.1, '#dfe5e6')
        .box(-0.35, 0.52, -0.1, 1.0, 0.04, 1.15, '#5e97ac')
        .windows(-0.35, 0.12, -0.1, 0.95, 1.1, 1, 0.3, 5, 6, '#ffd083')
        .box(0.4, 0.02, 0.2, 0.4, 0.34, 0.5, STEEL);
      for (const z of [-0.6, -0.15]) {
        k.cyl(0.5, 0.02, z, 0.11, 0.09, 1.25, '#e6e4dc', 14).cyl(0.5, 1.05, z, 0.097, 0.094, 0.08, '#d6433a', 14);
      }
      tank(k, -0.35, 0.16, 0.75, 0.12, 0.6, '#eef1f2');
      k.box(0.2, 0.05, 0.72, 0.5, 0.03, 0.03, '#f2b43c').tree(0.8, 0.8, 1.3).tree(-0.85, 0.42, 1.1);
      break;
    case 'hydro':
      base(k, 1.96, '#b8b5aa');
      // Dam wall with spillways, turbine hall at its foot.
      k.box(0, 0.02, -0.55, 1.94, 0.95, 0.34, '#cfccc2').box(0, 0.97, -0.55, 1.96, 0.05, 0.42, '#8f8b80');
      for (const x of [-0.6, 0, 0.6]) {
        k.box(x, 0.12, -0.36, 0.26, 0.76, 0.06, '#dff1f7', 0.12)
          .box(x, 0.04, -0.12, 0.3, 0.04, 0.5, '#bfe3ee')
          .box(x + 0.22, 0.02, -0.34, 0.06, 0.9, 0.12, '#bcb8ac');
      }
      k.box(0, 0.02, 0.5, 1.4, 0.36, 0.46, '#e9e4d8')
        .windows(0, 0.05, 0.5, 1.4, 0.46, 1, 0.3, 9, 3, GLASS, 0.7)
        .box(0, 0.38, 0.5, 1.46, 0.04, 0.52, '#4a7f9c');
      for (const x of [-0.8, 0.8])
        k.box(x, 0.02, 0.45, 0.06, 0.55, 0.06, STEEL).box(x, 0.5, 0.45, 0.3, 0.02, 0.02, STEEL);
      break;
    case 'sewer':
      // Everything fits on a single plot: two settling tanks, filter beds and the pump house.
      base(k, 0.98, LAWN);
      basin(k, -0.24, -0.23, 0.2, '#6d8a78');
      basin(k, 0.24, -0.23, 0.2, '#5d93a8');
      k.box(-0.15, 0.02, 0.24, 0.56, 0.05, 0.25, '#d5d2c8');
      for (let i = 0; i < 4; i++) k.box(-0.36 + i * 0.14, 0.05, 0.24, 0.115, 0.03, 0.21, i < 2 ? '#7a8f66' : '#5cb7d6');
      k.box(0.31, 0.02, 0.24, 0.24, 0.22, 0.22, '#e9e4d8')
        .windows(0.31, 0.03, 0.24, 0.24, 0.22, 1, 0.19, 2, 2, GLASS)
        .box(0.31, 0.24, 0.24, 0.27, 0.025, 0.25, '#3f7fa8')
        .tree(0.43, 0.43, 0.8)
        .tree(-0.43, 0.43, 0.8);
      break;
    case 'station':
      base(k, 1.96, PAVE);
      // Clock pavilion, glazed hall, and platforms under their canopies at the back.
      k.box(0, 0.02, 0.35, 1.7, 0.42, 0.62, '#ead9b8')
        .windows(0, 0.06, 0.35, 1.7, 0.62, 1, 0.36, 11, 4, '#48607a', 0.55)
        .hip(0, 0.44, 0.35, 1.78, 0.2, 0.7, '#5d7180', 0.7)
        .box(0, 0.02, 0.4, 0.5, 0.72, 0.64, '#f4ecd8')
        .gable(0, 0.74, 0.4, 0.56, 0.2, 0.7, '#5d7180')
        .box(0, 0.12, 0.725, 0.34, 0.44, 0.01, GLASS, 0.6)
        .cyl(0, 0.02, 0.4, 0.001, 0.001, 0.01, '#fff');
      {
        const clock = new T.CylinderGeometry(0.075, 0.075, 0.02, 18);
        clock.rotateX(Math.PI / 2);
        clock.translate(0, 0.68, 0.735);
        k.add(clock, '#fffbe8', 0.9);
      }
      for (const z of [-0.2, -0.72]) {
        k.box(0, 0.02, z, 1.92, 0.07, 0.26, '#dcd8cd')
          .box(0, 0.09, z + 0.125, 1.92, 0.004, 0.012, '#f5cf57')
          .box(0, 0.42, z, 1.8, 0.03, 0.34, '#7f98a6');
        for (const x of [-0.75, -0.25, 0.25, 0.75]) k.box(x, 0.09, z, 0.03, 0.34, 0.03, STEEL);
        k.bench(-0.5, z).bench(0.5, z);
      }
      for (const z of [-0.41, -0.5]) k.box(0, 0.035, z, 1.96, 0.02, 0.014, '#d3d7da');
      k.box(0, 0.02, -0.455, 1.96, 0.015, 0.2, '#a39c8f');
      break;
    case 'intl':
      base(k, 3.96, LAWN);
      k.box(0, 0.021, -1.4, 3.94, 0.006, 0.62, '#4d5257')
        .box(0, 0.022, -0.86, 3.4, 0.004, 0.2, '#6a6e72')
        .box(0, 0.021, 0.1, 3.6, 0.005, 1.5, '#b7bab8');
      for (const x of [-1.5, 0, 1.5]) k.box(x, 0.022, -1.0, 0.2, 0.004, 0.3, '#6a6e72');
      for (let i = 0; i < 19; i++) k.box(-1.8 + i * 0.2, 0.028, -1.4, 0.1, 0.003, 0.02, '#ffffff', 0.5);
      for (const x of [-1.86, 1.86])
        for (let i = 0; i < 6; i++) k.box(x, 0.028, -1.64 + i * 0.096, 0.16, 0.003, 0.05, '#ffffff', 0.5);
      for (let i = 0; i < 14; i++)
        for (const z of [-1.08, -1.72]) k.box(-1.85 + i * 0.285, 0.022, z, 0.018, 0.02, 0.018, '#ffe9a8', 1);
      // Curved terminal, jetties, control tower, hangar.
      k.box(-0.35, 0.02, 1.25, 2.7, 0.4, 0.6, '#eef1f2')
        .windows(-0.35, 0.05, 1.25, 2.7, 0.6, 1, 0.36, 18, 4, GLASS, 0.86)
        .box(-0.35, 0.42, 1.25, 2.86, 0.05, 0.74, '#ffffff')
        .box(-0.35, 0.47, 1.25, 2.2, 0.07, 0.42, '#dfe6e9')
        .box(-0.35, 0.5, 1.25, 1.6, 0.05, 0.05, '#3f7fa9', 0.5);
      for (const x of [-1.35, -0.35, 0.65]) {
        k.box(x + 0.22, 0.14, 0.76, 0.07, 0.08, 0.42, '#c9d0d2').box(x + 0.22, 0.02, 0.6, 0.05, 0.12, 0.05, STEEL);
        // Parked airliner.
        k.box(x, 0.06, 0.4, 0.1, 0.1, 0.74, '#ffffff')
          .box(x, 0.08, 0.38, 0.8, 0.014, 0.15, '#e3e7ea')
          .box(x, 0.15, 0.08, 0.014, 0.17, 0.12, x > 0 ? '#3f7fa8' : '#d8433b')
          .box(x, 0.1, 0.08, 0.3, 0.012, 0.08, '#e3e7ea');
      }
      k.cyl(1.35, 0.02, 1.1, 0.12, 0.09, 1.25, '#eef1f2', 12)
        .cyl(1.35, 1.27, 1.1, 0.13, 0.2, 0.17, GLASS, 12, 0.8)
        .cyl(1.35, 1.44, 1.1, 0.21, 0.18, 0.04, '#ffffff', 12)
        .box(1.55, 0.02, 0.05, 0.7, 0.36, 0.8, '#c3cace')
        .gable(1.55, 0.38, 0.05, 0.76, 0.16, 0.86, STEEL)
        .box(1.55, 0.03, -0.352, 0.5, 0.28, 0.01, '#4d5257');
      for (let i = 0; i < 9; i++)
        k.box(-1.6 + i * 0.3, 0.03, 1.74, 0.09, 0.04, 0.16, ['#c8543f', '#f2f4f5', '#3b7a9e', '#39424a'][i % 4]);
      for (const x of [-1.85, 1.85]) k.tree(x, 1.8, 1.4);
      break;
    default:
      return false;
  }
  return true;
}
const bogies = (q: Kit, l: number) => {
  for (const z of [-l * 0.32, l * 0.32]) q.box(0, 0, z, 0.1, 0.035, 0.15, '#2b2f35');
};
/** Moving things, facing +z. Returns false for an unknown one. */
export function rolling(q: Kit, k: string): boolean {
  switch (k) {
    case 'loco': {
      bogies(q, 0.84);
      q.box(0, 0.035, -0.06, 0.13, 0.13, 0.7, '#f3f4f2')
        .box(0, 0.05, -0.06, 0.133, 0.03, 0.7, '#c8372f')
        .box(0, 0.105, -0.12, 0.134, 0.035, 0.52, '#26323d', 0.5)
        .box(0, 0.165, -0.12, 0.09, 0.012, 0.4, STEEL);
      // Slanted nose.
      const g = new T.CylinderGeometry(0.35 * Math.SQRT1_2, Math.SQRT1_2, 0.13, 4, 1);
      g.rotateY(Math.PI / 4);
      g.scale(0.13, 1, 0.24);
      g.translate(0, 0.1, 0.29);
      q.add(g, '#c8372f').box(0, 0.115, 0.335, 0.08, 0.03, 0.04, '#26323d');
      for (const s of [-1, 1])
        q.box(s * 0.042, 0.05, 0.408, 0.024, 0.014, 0.008, '#fff3c4', 1).box(
          s * 0.045,
          0.06,
          -0.412,
          0.02,
          0.012,
          0.006,
          '#e0352b',
          0.8,
        );
      break;
    }
    case 'coach':
      bogies(q, 0.84);
      q.box(0, 0.035, 0, 0.13, 0.13, 0.84, '#f3f4f2')
        .box(0, 0.05, 0, 0.133, 0.03, 0.84, '#c8372f')
        .box(0, 0.105, 0, 0.134, 0.035, 0.76, '#26323d', 0.6)
        .box(0, 0.165, 0, 0.1, 0.01, 0.78, '#c9d0d2')
        .box(0, 0.06, 0.435, 0.08, 0.09, 0.04, '#33383d');
      for (let i = -3; i <= 3; i++) q.box(0, 0.105, i * 0.11, 0.135, 0.035, 0.012, '#f3f4f2');
      break;
    case 'wagon':
      bogies(q, 0.84);
      q.box(0, 0.035, 0, 0.13, 0.025, 0.82, '#5c6268')
        .box(0, 0.06, 0.2, 0.125, 0.11, 0.36, '#3b7a9e')
        .box(0, 0.06, -0.2, 0.125, 0.11, 0.36, '#c98a3a');
      for (const z of [0.06, 0.2, 0.34, -0.06, -0.2, -0.34]) q.box(0, 0.06, z, 0.128, 0.11, 0.008, '#dfe3e5');
      break;
    // What a transport company paints in its own colour, laid over the plain vehicle: white takes the instance colour.
    case 'locoMark':
      q.box(0, 0.049, -0.06, 0.1345, 0.032, 0.702, '#ffffff');
      break;
    case 'wagonMark':
      for (const z of [-0.2, 0.2]) q.box(0, 0.0605, z, 0.127, 0.1105, 0.362, '#ffffff');
      break;
    case 'gate':
      q.box(0, 0, 0, 0.05, 0.14, 0.05, '#e9e4d8')
        .box(0, 0.14, 0, 0.012, 0.16, 0.012, STEEL)
        .box(0, 0.24, 0, 0.07, 0.03, 0.02, '#23252b')
        .box(-0.02, 0.247, 0, 0.018, 0.016, 0.026, '#ff3b30', 1)
        .box(0.02, 0.247, 0, 0.018, 0.016, 0.026, '#ff3b30', 1);
      break;
    case 'arm':
      for (let i = 0; i < 6; i++) q.box(0, -0.008, 0.04 + i * 0.07, 0.014, 0.018, 0.07, i % 2 ? '#d6433a' : '#ffffff');
      break;
    case 'balloon': {
      const col = ['#d6433a', '#f2b43c', '#f6f1e2', '#3b7a9e'];
      for (let i = 0; i < 12; i++) {
        const g = new T.SphereGeometry(0.62, 3, 12, (i * Math.PI) / 6, Math.PI / 6);
        g.scale(1, 1.15, 1);
        g.translate(0, 1.25, 0);
        q.add(g, col[i % 4]);
      }
      q.cyl(0, 0.42, 0, 0.1, 0.24, 0.2, '#c8543f', 12).box(0, 0, 0, 0.2, 0.15, 0.2, '#a87f52');
      for (const x of [-0.09, 0.09]) for (const z of [-0.09, 0.09]) q.box(x, 0.15, z, 0.008, 0.3, 0.008, '#4a4540');
      break;
    }
    case 'snowman':
      sphere(q, 0, 0.045, 0, 0.05, '#ffffff');
      sphere(q, 0, 0.115, 0, 0.036, '#ffffff');
      sphere(q, 0, 0.168, 0, 0.025, '#ffffff');
      q.box(0, 0.186, 0, 0.05, 0.005, 0.05, '#23252b')
        .box(0, 0.19, 0, 0.032, 0.03, 0.032, '#23252b')
        .box(0, 0.143, 0, 0.055, 0.009, 0.055, '#c8372f')
        .box(0, 0.166, 0.032, 0.006, 0.006, 0.022, '#f2843c')
        .box(0.055, 0.12, 0, 0.05, 0.005, 0.005, '#6b4a2e')
        .box(-0.055, 0.12, 0, 0.05, 0.005, 0.005, '#6b4a2e');
      break;
    // Hangs from the hand, beside the leg. The first box takes the colour of the instance.
    case 'bag':
      q.box(0.042, 0.03, 0.008, 0.02, 0.034, 0.036, '#ffffff').box(0.042, 0.064, 0.008, 0.004, 0.014, 0.02, '#4a4238');
      break;
    // On the shoulders.
    case 'satchel':
      q.box(0, 0.088, -0.034, 0.042, 0.046, 0.024, '#ffffff').box(0, 0.092, -0.048, 0.028, 0.02, 0.006, '#e8e2d2');
      break;
    case 'bouquet':
      q.box(0.03, 0.1, 0.04, 0.012, 0.03, 0.012, '#6d9a58');
      sphere(q, 0.03, 0.138, 0.044, 0.017, '#ffffff');
      sphere(q, 0.042, 0.13, 0.036, 0.012, '#f3e3a4');
      break;
    case 'umbrella': {
      const g = new T.ConeGeometry(0.075, 0.032, 8, 1, true);
      g.translate(0, 0.232, 0);
      q.add(g, '#ffffff').box(0.012, 0.12, 0, 0.004, 0.12, 0.004, '#2b2f35');
      break;
    }
    // Held across the chest, barrel forward.
    case 'rifle':
      q.box(0.03, 0.128, 0.05, 0.007, 0.012, 0.13, '#3a3f45').box(0.03, 0.12, -0.02, 0.009, 0.02, 0.06, '#6b4526');
      break;
    case 'muzzle':
      sphere(q, 0, 0, 0, 0.035, '#ffd98a');
      break;
    case 'parasol': {
      const g = new T.ConeGeometry(0.15, 0.055, 10, 1);
      g.translate(0, 0.25, 0);
      q.add(g, '#ffffff').cyl(0, 0, 0, 0.005, 0.005, 0.25, '#e9e4da', 5);
      break;
    }
    case 'towel':
      q.box(0, 0, 0, 0.1, 0.008, 0.24, '#ffffff').box(0, 0.001, 0.07, 0.102, 0.008, 0.02, '#f4efe6');
      break;
    case 'spray':
    case 'spark':
      sphere(q, 0, 0, 0, 0.05, '#ffffff');
      break;
    case 'firefly':
      sphere(q, 0, 0, 0, 0.012, '#ffffff');
      break;
    default:
      return false;
  }
  return true;
}

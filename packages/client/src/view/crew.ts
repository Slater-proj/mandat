/** Those who tell the town what happens: a reporter, a camera on a shoulder, and the van that sends the pictures. */
import type { MarchDTO } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { vehicle } from './fleet.ts';
import { hash } from './gaits.ts';
import type { Kit } from './models.ts';
import type { Streets } from './parade.ts';

export const CREW = {
  /** On the shoulder, lens forward, with its lamp and its small screen. */
  camera(k: Kit) {
    k.box(0, 0, -0.004, 0.0095, 0.013, 0.032, '#1d2125').box(0, 0.013, -0.002, 0.003, 0.004, 0.022, '#2b3036');
    k.box(-0.0075, 0.004, 0.006, 0.006, 0.006, 0.004, '#30363c').box(
      0,
      0.0165,
      0.012,
      0.007,
      0.005,
      0.005,
      '#fff3d0',
      1,
    );
    const lens = new T.CylinderGeometry(0.0048, 0.0042, 0.013, 12),
      glass = new T.CylinderGeometry(0.0038, 0.0038, 0.0006, 12);
    for (const [g, z] of [
      [lens, 0.0185],
      [glass, 0.0253],
    ] as const) {
      g.rotateX(Math.PI / 2);
      g.translate(0, 0.0065, z);
    }
    k.add(lens, '#15181b').add(glass, '#5d7c93');
  },
  mike(k: Kit) {
    const stem = new T.CylinderGeometry(0.0013, 0.0016, 0.015, 8),
      foam = new T.SphereGeometry(0.0034, 10, 8);
    foam.translate(0, 0.0095, 0);
    k.add(stem, '#1d2125').add(foam, '#c4302b');
    k.box(0, 0.0015, 0, 0.006, 0.0045, 0.006, '#f1f3f2');
  },
  /** On the roof of the van: a folded mast and a dish that looks at the sky. */
  dish(k: Kit) {
    const bowl = new T.SphereGeometry(0.036, 20, 8, 0, Math.PI * 2, 0, 0.95),
      back = bowl.clone();
    // Two shells: one sees the hollow, the other the back.
    const i = back.index!;
    for (let j = 0; j < i.count; j += 3) {
      const a = i.getX(j);
      i.setX(j, i.getX(j + 1));
      i.setX(j + 1, a);
    }
    const arm = new T.CylinderGeometry(0.0012, 0.0012, 0.034, 6);
    for (const g of [bowl, back]) {
      g.rotateX(Math.PI);
      g.translate(0, 0.036, 0);
    }
    arm.translate(0, 0.02, 0);
    for (const g of [bowl, back, arm]) {
      g.rotateX(0.85);
      g.translate(0, 0.022, -0.02);
      g.computeVertexNormals();
    }
    k.add(bowl, '#e9edee').add(back, '#c9d0d3').add(arm, '#59636a');
    k.box(0, 0, -0.02, 0.034, 0.006, 0.034, '#59636a').box(0, 0.006, -0.02, 0.009, 0.02, 0.009, '#8d979d');
    // A band along both sides, and waves drawn on it: seen from the street, nobody takes it for a delivery.
    for (const q of [-1, 1]) {
      k.box(q * 0.0668, -0.062, -0.05, 0.002, 0.02, 0.15, '#c4302b');
      for (let j = 0; j < 3; j++)
        k.box(q * 0.0682, -0.058 + j * 0.001, -0.1 + j * 0.014, 0.001, 0.012 - j * 0.002, 0.004, '#fff4e2');
    }
    k.box(0.024, 0, 0.03, 0.006, 0.006, 0.05, '#8d979d').box(0.024, 0.006, 0.03, 0.003, 0.003, 0.05, '#c5ccd0');
  },
};
/** The body of the van, taken from the traffic of the town. */
export const van = () => vehicle('van');
/** Colours of the three titles of a town, on the side of its van. */
const LIVERY = ['#f4f1e8', '#d8e4ea', '#dfe3e6', '#f0e2c4'];

/** A crew works where the news is, as soon as the town has a radio or a television. `line`: where the police stand. */
export function crew(st: Streets, m: MarchDTO, line: number, wall: boolean) {
  const l = S.cities[m.c]?.press.l.length ?? 0,
    N = m.way.length - 1;
  if (l < 2) return;
  const v = st.v,
    tip = st.on(m.way, Math.min(line, N), 0),
    [sin, cos] = [Math.sin(tip.a), Math.cos(tip.a)],
    // Ahead of a calm march, walking backwards; on the pavement as soon as there is a line of shields.
    ahead = wall ? 0.16 : 0.5,
    edge = wall ? 0.42 : 0.07,
    at = (f: number, s: number) => ({ x: tip.x + sin * f + cos * s, z: tip.z + cos * f - sin * s }),
    look = tip.a + Math.PI;
  for (let i = 0; i < Math.min(2, l - 1); i++) {
    const side = i ? -1 : 1,
      a = at(ahead + i * 0.12, side * edge),
      b = at(ahead - 0.1, side * (edge + 0.055)),
      id = 8.9e6 + m.i * 8 + i * 2;
    // The reporter turns to the camera, the camera sees the street behind them.
    if (l > 2 || i) {
      const y = v.yRoad(a.x, a.z),
        turn = look - side * 0.35;
      v.hand(id, 'man', a.x, y, a.z, turn, 'film');
      st.put('camera', a.x - Math.cos(turn) * 0.0155, y + 0.098, a.z + Math.sin(turn) * 0.0155, turn);
    }
    const y = v.yRoad(b.x, b.z),
      turn = tip.a - side * 0.35 + Math.sin(st.t * 0.4 + i) * 0.2;
    v.hand(id + 1, 'suit', b.x, y, b.z, turn, 'speak');
    st.put('mike', b.x + Math.sin(turn) * 0.021, y + 0.089, b.z + Math.cos(turn) * 0.021, turn, 1, 1, 1, 0.5);
  }
  // The van waits further on, in the closed street, and leaves it before the crowd arrives.
  const s = line + (wall ? 1.75 : 2.1);
  if (s > N - 0.2) return;
  const p = st.on(m.way, s, 0.2),
    y = v.yRoad(p.x, p.z),
    tone = LIVERY[Math.floor(hash(m.c * 3.7) * 4)];
  st.put('van', p.x, y, p.z, p.a, 1, 1, 1, 0, tone);
  st.put('dish', p.x, y + 0.128, p.z, p.a);
}

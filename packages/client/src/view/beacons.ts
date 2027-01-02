/** Signs over the roofs while a layer of the map is on: who provides the service or the utility, and who goes without. */
import { BUILDINGS, type BuildingDTO, cx, cy, idx, MAP, NETS, type Net, type ServiceKey, SUPPLY } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { css, TINTS } from './tints.ts';

/** Outline of each sign, on a square of 24. */
const FLAME = 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-7C10.500 8 12 6 12 2z';
/** Services whose reach the map can show, with the sign they wear. */
export const REACH: Record<ServiceKey, string> = {
  police: 'M12 2l8 3v6c0 5-3.400 9-8 11-4.600-2-8-6-8-11V5z',
  fire: FLAME,
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  study: 'M12 2 2 8v2h20V8zM4 12h3v7H4zM10.500 12h3v7h-3zM17 12h3v7h-3zM2 20h20v2H2z',
  edu: 'M12 4 1 9l11 5 11-5zM5 13v4c2 2.500 12 2.500 14 0v-4l-7 3z',
  transit: 'M5 4h14a1 1 0 0 1 1 1v12h-2v3h-3v-3H9v3H6v-3H4V5a1 1 0 0 1 1-1zM6 7v5h12V7z',
  green: 'M12 2 5 11h3l-4 6h6.500v5h3v-5H20l-4-6h3z',
  leisure: 'M12 2l3 7 7 .6-5.300 4.700L18.300 22 12 17.800 5.700 22l1.600-7.700L2 9.600 9 9z',
  faith: 'M12 1 8 9v3l-5 3v7h6v-5a3 3 0 0 1 6 0v5h6v-7l-5-3V9z',
};
const FLOWS: Record<Net, string> = {
  power: 'M13 2 4 14h7l-1 8 9-12h-7z',
  water: 'M12 2.500c4 5 7 8.400 7 12a7 7 0 0 1-14 0c0-3.600 3-7 7-12z',
  gas: 'M9 2h6v3h1a3 3 0 0 1 3 3v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8a3 3 0 0 1 3-3h1z',
};
const MISSING = 'M10 3h4l-.6 11h-2.800zM10.300 16.500h3.400v3.600h-3.400z';
export const isReach = (id: string): id is ServiceKey => id in REACH;
export const isFlow = (id: string): id is Net => id in NETS;
/** Below this, on the map sent by the server, residents do not count as covered. */
export const COVERED = 36;
/** How a building fares under the current layer. */
export type Fare = 'source' | 'lacks' | 'fine' | '';
export function fare(b: BuildingDTO, id: string, l: ArrayLike<number> | null): Fare {
  if (!l || b.st) return '';
  const v = l[idx(b.x + ((b.n - 1) >> 1), b.y + ((b.n - 1) >> 1))];
  if (isReach(id)) {
    if (BUILDINGS[b.type].service === id) return 'source';
    return b.type === 'res' ? (v < COVERED ? 'lacks' : 'fine') : '';
  }
  if (!isFlow(id)) return '';
  if (v === SUPPLY.source) return 'source';
  // A home without a gas pipe heats with electricity: nothing is wrong with it.
  if (v === SUPPLY.apart && id === 'gas' && !(BUILDINGS[b.type].gas < 0)) return '';
  return v === SUPPLY.short || v === SUPPLY.apart ? 'lacks' : v === SUPPLY.served ? 'fine' : '';
}
/** What the panel of layers counts. */
export function tally(id: string, city: number): Record<'source' | 'lacks' | 'fine', number> {
  const n = { source: 0, lacks: 0, fine: 0 };
  for (const b of S.buildings.values()) {
    const k = b.city === city ? fare(b, id, S.layer) : '';
    if (k) n[k]++;
  }
  return n;
}

/** Colours of what runs under the streets, full and empty. */
const FLOWING = '#35c3ff',
  EMPTY = '#7a8088',
  WIDE = 0.07;
const MOST = 900;
/** A round sign with its symbol, drawn once. */
function sign(shape: string, back: string): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(48, 48, 46, 0, 7);
  g.fill();
  g.fillStyle = back;
  g.beginPath();
  g.arc(48, 48, 39, 0, 7);
  g.fill();
  g.fillStyle = '#ffffff';
  g.translate(24, 24);
  g.scale(2, 2);
  g.fill(new Path2D(shape), 'evenodd');
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export class Beacons {
  /** The network itself, drawn over the streets that hide it. */
  private readonly web = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, toneMapped: false }),
  );
  private readonly sets: { mesh: T.InstancedMesh; at: T.Vector3[] }[];
  private id = '';
  private readonly m = new T.Matrix4();
  private readonly s = new T.Vector3();
  constructor(
    scene: T.Scene,
    private readonly y: (x: number, z: number) => number,
  ) {
    this.web.renderOrder = 5;
    this.web.frustumCulled = false;
    this.web.visible = false;
    scene.add(this.web);
    this.sets = [8, 9].map((order) => {
      const mesh = new T.InstancedMesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false, fog: false }),
        MOST,
      );
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      scene.add(mesh);
      return { mesh, at: [] };
    });
  }
  /** After a new layer, or a new state of the same one. */
  read() {
    const id = isReach(S.layerId) || isFlow(S.layerId) ? S.layerId : '',
      [lacks, sources] = this.sets;
    lacks.at.length = sources.at.length = 0;
    if (id && id !== this.id)
      this.sets.forEach(({ mesh }, k) => {
        const m = mesh.material as T.MeshBasicMaterial;
        m.map?.dispose();
        m.map = sign(k ? (isReach(id) ? REACH[id] : FLOWS[id as Net]) : MISSING, k ? css(TINTS[id].to) : '#d8342b');
        m.needsUpdate = true;
      });
    this.id = id;
    if (id)
      for (const b of S.buildings.values()) {
        const k = fare(b, id, S.layer),
          to = k === 'source' ? sources.at : k === 'lacks' ? lacks.at : null;
        if (!to || to.length >= MOST) continue;
        const [x, z] = [b.x + b.n / 2, b.y + b.n / 2];
        to.push(new T.Vector3(x, this.y(x, z) + 0.45 + Math.max(1, b.f) * 0.2, z));
      }
    for (const { mesh, at } of this.sets) mesh.count = at.length;
    this.weave(id);
  }
  /** Ribbons from the middle of each cell to its neighbours. */
  private weave(id: string) {
    this.web.visible = isFlow(id) && !!S.layer;
    if (!isFlow(id) || !S.layer) return;
    const { bit } = NETS[id],
      pos: number[] = [],
      col: number[] = [],
      full = new T.Color(FLOWING),
      none = new T.Color(EMPTY);
    const quad = (x0: number, z0: number, x1: number, z1: number, c: T.Color) => {
      const p = [
        [x0, z0],
        [x0, z1],
        [x1, z1],
        [x0, z0],
        [x1, z1],
        [x1, z0],
      ];
      for (const [x, z] of p) {
        pos.push(x, this.y(x, z) + 0.05, z);
        col.push(c.r, c.g, c.b);
      }
    };
    for (let i = 0; i < S.net.length; i++) {
      if (!(S.net[i] & bit)) continue;
      const [x, z] = [cx(i) + 0.5, cy(i) + 0.5],
        // Under a building the map says how the building fares: the cell beside it knows about the pipe.
        c = S.layer[i] === SUPPLY.dry ? none : full;
      quad(x - WIDE, z - WIDE, x + WIDE, z + WIDE, c);
      if (cx(i) < MAP - 1 && S.net[i + 1] & bit) quad(x + WIDE, z - WIDE, x + 1 - WIDE, z + WIDE, c);
      if (cy(i) < MAP - 1 && S.net[i + MAP] & bit) quad(x - WIDE, z + WIDE, x + WIDE, z + 1 - WIDE, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    this.web.geometry.dispose();
    this.web.geometry = g;
  }
  /** Signs face the eye and keep the same size on screen, however far one looks from. */
  update(zoom: number, q: T.Quaternion) {
    this.sets.forEach(({ mesh, at }, k) => {
      if (!at.length) return;
      this.s.setScalar(Math.min(3.4, Math.max(0.3, zoom * (k ? 0.05 : 0.026))));
      at.forEach((p, i) => {
        mesh.setMatrixAt(i, this.m.compose(p, q, this.s));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}

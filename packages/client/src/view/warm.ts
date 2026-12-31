/**
 * Compiles materials behind the scenes. A graphics card takes from a tenth of a second to several seconds to prepare a new
 * material, and a picture that needs it waits: the game used to freeze at its first opening, then at each new sight. Here
 * whatever is not ready stays out of the picture until it is, a moment later, and nothing ever waits.
 */
import type * as T from 'three';

type Drawn = T.Mesh | T.Points | T.Line;
/** What three.js keeps about a material. */
interface Kept {
  programs?: Map<string, { isReady(): boolean }>;
}
const KINDS = ['color', 'uv', 'uv1', 'normal', 'tangent', 'skinIndex'] as const;

/** Everything that may call for another program: the material, the shape it covers, its colours, its shadow. */
function mark(o: Drawn, l: T.Material[]) {
  let s = `${o.geometry.id}${(o as unknown as T.InstancedMesh).instanceColor ? 'c' : ''}${o.receiveShadow ? 'r' : ''}`;
  for (const m of l) s += `/${m.id}.${m.version}`;
  return s;
}
/** What the light of the whole scene asks of every program. */
function air(scene: T.Scene, r: T.WebGLRenderer, to: T.WebGLRenderTarget | null) {
  const n: Record<string, number> = {};
  for (const o of scene.children) if ((o as T.Light).isLight && o.visible) n[o.type] = (n[o.type] ?? 0) + 1;
  return `${Object.entries(n).sort().join()}${scene.environment ? 'e' : ''}${scene.fog ? 'f' : ''}${to ? '' : r.toneMapping}|`;
}
export class Warmup {
  /** Kinds of drawing already prepared, by material: the same one makes other programs for a crowd or for a single body. */
  private ready = new WeakMap<T.Material, Set<string>>();
  private sent = new Map<string, { m: T.Material; k: string; at: number }>();
  /** Last thing seen on each object, to look at it only once. */
  private last = new WeakMap<T.Object3D, string>();
  private lit = '';
  private hidden = new Map<Drawn, { mask: number; id: string }>();
  private able: boolean;
  /** Materials being prepared, and how many have been so far. */
  pending = 0;
  done = 0;
  constructor(private r: T.WebGLRenderer) {
    this.able = !!r.getContext().getExtension('KHR_parallel_shader_compile');
  }
  /** How pictures are made now, and how they will be as soon as every material is ready for it. */
  private mode = '';
  private next: { mode: string; wait: { isReady(): boolean }[]; at: number } | null = null;
  /**
   * Shadows or not, with or without the finish: each changes every program of the scene at once. Prepares them all, and
   * tells when to switch. `set` puts the renderer in a given state, true for the one that is asked for.
   */
  turn(mode: string, scene: T.Scene, cam: T.Camera, now: number, set: (asked: boolean) => void): boolean {
    if (!this.mode || !this.able) this.mode = mode;
    if (mode === this.mode) {
      this.next = null;
      return true;
    }
    if (this.next?.mode !== mode) {
      const was = this.r.getRenderTarget();
      set(true);
      this.r.compile(scene, cam);
      set(false);
      this.r.setRenderTarget(was);
      const all = (this.r.info.programs ?? []) as unknown as { isReady(): boolean }[];
      this.next = { mode, wait: all.filter((p) => !p.isReady()), at: now };
    }
    this.next.wait = this.next.wait.filter((p) => !p.isReady());
    if (this.next.wait.length && now - this.next.at < 15000) return false;
    this.mode = mode;
    this.next = null;
    return true;
  }
  /** Before each picture. `to`: where the scene is about to be drawn, which changes the end of each program. */
  step(scene: T.Scene, cam: T.Camera, to: T.WebGLRenderTarget | null, now: number) {
    if (!this.able) return;
    for (const [id, q] of this.sent) {
      const l = (this.r.properties.get(q.m) as Kept).programs;
      // Ten seconds: a driver that never answers must not hide the town.
      if (l && now - q.at < 10000 && ![...l.values()].every((p) => p.isReady())) continue;
      this.sent.delete(id);
      this.done++;
      let s = this.ready.get(q.m);
      if (!s) this.ready.set(q.m, (s = new Set()));
      s.add(q.k);
    }
    for (const [o, q] of this.hidden)
      if (!this.sent.has(q.id)) {
        o.layers.mask = q.mask;
        this.hidden.delete(o);
      }
    // Another lamp, another sky: every material has to be prepared again.
    const lit = air(scene, this.r, to);
    if (lit !== this.lit) {
      this.lit = lit;
      this.last = new WeakMap();
    }
    const fresh: [Drawn, T.Material[]][] = [];
    scene.traverseVisible((o) => {
      const d = o as Drawn;
      if (!(d as T.Mesh).isMesh && !(d as T.Points).isPoints && !(d as T.Line).isLine) return;
      const l = Array.isArray(d.material) ? d.material : [d.material];
      const tag = mark(d, l);
      if (this.last.get(o) === tag) return;
      fresh.push([d, l]);
    });
    if (!fresh.length) {
      this.pending = this.sent.size;
      return;
    }
    const was = this.r.getRenderTarget();
    this.r.setRenderTarget(to);
    for (const [o, l] of fresh) {
      const i = o as unknown as T.InstancedMesh,
        a = o.geometry.attributes,
        k = `${this.mode}${lit}${i.isInstancedMesh ? 1 : 0}${i.instanceColor ? 1 : 0}${o.receiveShadow ? 1 : 0}${(o as unknown as T.SkinnedMesh).isSkinnedMesh ? 1 : 0}${Object.keys(o.geometry.morphAttributes).length}${KINDS.map((q) => (a[q] ? a[q].itemSize : 0)).join('')}`;
      for (const m of l) {
        const id = `${m.id} ${m.version} ${k}`;
        if (!this.ready.get(m)?.has(`${m.version} ${k}`)) {
          if (!this.sent.has(id)) {
            // One object alone, wherever it hangs: its neighbours are looked at in their turn.
            const alone = { traverse: (f: (q: T.Object3D) => void) => f(o), traverseVisible() {} };
            const v = m.version;
            this.r.compile(alone as unknown as T.Object3D, cam, scene);
            // Two-sided glass is prepared once for each side, which counts as a change.
            if (m.version !== v) this.last.delete(o);
            this.sent.set(`${m.id} ${m.version} ${k}`, { m, k: `${m.version} ${k}`, at: now });
          }
          if (!this.hidden.has(o)) this.hidden.set(o, { mask: o.layers.mask, id: `${m.id} ${m.version} ${k}` });
          o.layers.mask = 0;
        }
      }
      this.last.set(o, mark(o, l));
    }
    this.r.setRenderTarget(was);
    this.pending = this.sent.size;
  }
}

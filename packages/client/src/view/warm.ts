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

/**
 * Which state of a material this is. Three.js draws two-sided glass in two passes, and counts a change for each: by its
 * version, such a material would be new in every picture, and hidden in one out of two while it is prepared.
 */
export const state = (m: T.Material) =>
  m.transparent && m.side === (2 satisfies typeof T.DoubleSide) && !m.forceSinglePass ? 0 : m.version;
/** Everything that may call for another program: the material, the shape it covers, its colours, its shadow. */
function mark(o: Drawn, l: T.Material[]) {
  let s = `${o.geometry.id}${(o as unknown as T.InstancedMesh).instanceColor ? 'c' : ''}${o.receiveShadow ? 'r' : ''}`;
  for (const m of l) s += `/${m.id}.${state(m)}`;
  return s;
}
/** What belongs to a material whatever the program it is drawn with. */
const SHARED = new Set(['programs', 'programVariants', 'uniforms']);
/**
 * Preparing a program makes three.js draw with it at once, ready or not: the first thing drawn, the sky, then held the
 * picture for seconds. Each material goes back to the program it had. Returns how to do that.
 */
export function holding(r: Pick<T.WebGLRenderer, 'properties'>, l: Iterable<T.Material>): () => void {
  const was = new Map<Record<string, unknown>, Record<string, unknown>>();
  for (const m of l) {
    const p = r.properties.get(m) as Record<string, unknown>;
    if (p.currentProgram && !was.has(p)) was.set(p, { ...p });
  }
  return () => {
    for (const [p, old] of was) {
      if (p.currentProgram === old.currentProgram) continue;
      for (const k in old) if (!SHARED.has(k)) p[k] = old[k];
      p.uniformsList = null;
    }
  };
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
  /** Last time the card handed something over. */
  private moved = 0;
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
      const was = this.r.getRenderTarget(),
        all = new Set<T.Material>();
      scene.traverse((o) => {
        const m = (o as Drawn).material;
        if (m) for (const q of Array.isArray(m) ? m : [m]) all.add(q);
      });
      const back = holding(this.r, all);
      set(true);
      this.r.compile(scene, cam);
      set(false);
      back();
      this.r.setRenderTarget(was);
      const made = (this.r.info.programs ?? []) as unknown as { isReady(): boolean }[];
      this.next = { mode, wait: made.filter((p) => !p.isReady()), at: now };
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
      // Ten seconds without anything: a driver that never answers must not hide the town. As long as it works, we wait,
      // for asking now would stop everything until it is done. And never for two of them in the same picture.
      if (l && now - Math.max(q.at, this.moved) < 10000 && ![...l.values()].every((p) => p.isReady())) continue;
      this.sent.delete(id);
      this.done++;
      this.moved = now;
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
        const v = state(m),
          id = `${m.id} ${v} ${k}`;
        if (!this.ready.get(m)?.has(`${v} ${k}`)) {
          if (!this.sent.has(id)) {
            // One object alone, wherever it hangs: its neighbours are looked at in their turn.
            const alone = { traverse: (f: (q: T.Object3D) => void) => f(o), traverseVisible() {} };
            const back = holding(this.r, [m]);
            this.r.compile(alone as unknown as T.Object3D, cam, scene);
            back();
            this.sent.set(id, { m, k: `${v} ${k}`, at: now });
          }
          if (!this.hidden.has(o)) this.hidden.set(o, { mask: o.layers.mask, id });
          o.layers.mask = 0;
        }
      }
      this.last.set(o, mark(o, l));
    }
    this.r.setRenderTarget(was);
    this.pending = this.sent.size;
  }
}

/**
 * A road or a track laid out point by point. Points are put down, moved, slipped in between two others or taken away, and
 * nothing is dug until the player says so. This only holds the plan: the view draws it, the table beside the map reads it.
 */
import { between, cx, cy, MAX_COURSE, MAX_NODES, type Weave, weave } from '@mandat/shared';

/** How close to a point a hand has to land to take hold of it, in cells. */
const GRIP = 1.6;
export class Planner {
  /** Point in hand, or -1. */
  held = -1;
  private key = '';
  private line: number[] = [];
  constructor(
    private readonly d: { on: boolean; nodes: number[]; sel: number; weave: Weave },
    private readonly bend: () => number,
    /** Gentlest way between two cells. */
    private readonly lace?: (a: number, b: number) => number[],
  ) {}
  /** Cells of the line, computed again only when something moved. */
  get path(): number[] {
    const k = `${this.d.nodes.join()}:${this.d.weave}:${this.bend()}`;
    if (k !== this.key) {
      this.key = k;
      this.line = weave(this.d.nodes, this.d.weave, this.bend(), this.lace);
    }
    return this.line;
  }
  /** The line as it would be with one more point at `at`: what the next click would give. */
  ahead(at: number): number[] {
    const { nodes, weave: how } = this.d;
    if (at < 0 || !nodes.length || this.held >= 0 || this.node(at, 1) >= 0 || this.path.includes(at)) return this.path;
    return weave([...nodes, at], how, this.bend(), this.lace);
  }
  /** Point under the hand, or -1. */
  node(at: number, reach = 1): number {
    let best = -1,
      bd = GRIP * reach;
    this.d.nodes.forEach((n, k) => {
      const D = Math.hypot(cx(n) - cx(at), cy(n) - cy(at));
      if (D < bd) {
        bd = D;
        best = k;
      }
    });
    return best;
  }
  /** The hand comes down: takes a point, slips one into the line, or adds one at the end. Returns what is wrong, or ''. */
  press(at: number, reach = 1): string {
    const d = this.d,
      k = this.node(at, reach);
    if (k >= 0) {
      this.held = d.sel = k;
      return '';
    }
    if (d.nodes.length >= MAX_NODES) return `${MAX_NODES} points au plus : construisez cette partie d’abord`;
    const n = this.path.includes(at) ? between(d.nodes, this.path, at) : d.nodes.length;
    d.nodes = [...d.nodes.slice(0, n), at, ...d.nodes.slice(n)];
    this.held = d.sel = n;
    return '';
  }
  /** The point in hand follows. Two points never share a cell. */
  move(at: number): boolean {
    const d = this.d;
    if (this.held < 0 || at < 0 || d.nodes.includes(at)) return false;
    d.nodes = d.nodes.map((n, k) => (k === this.held ? at : n));
    return true;
  }
  release() {
    this.held = -1;
  }
  /** Takes away the chosen point, or the last one. */
  drop() {
    const d = this.d,
      k = d.sel >= 0 ? d.sel : d.nodes.length - 1;
    d.nodes = d.nodes.filter((_, n) => n !== k);
    d.sel = -1;
    this.held = -1;
  }
  clear() {
    this.d.nodes = [];
    this.d.sel = this.held = -1;
  }
  get ready() {
    return this.path.length > 1 && this.path.length <= MAX_COURSE;
  }
}

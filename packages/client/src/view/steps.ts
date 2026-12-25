/**
 * Nobody pops in or out of the picture. Whoever is drawn on foot keeps the place where they were last seen, and walks
 * from there to the place the game gives them now; whoever has nothing more to do outside walks to a door.
 */
interface Step {
  x: number;
  z: number;
  a: number;
  /** Building they belong to, whose door they will go through. */
  b: number;
  seen: number;
  data: number;
}
/** Cells per second of somebody who catches up, and the distance beyond which nobody could have walked. */
const HURRY = 0.32,
  FAR = 4;
export class Steps {
  private all = new Map<number, Step>();
  private n = 0;
  private dt = 0;
  begin(dt: number) {
    this.n++;
    this.dt = dt;
  }
  /**
   * Where to draw this person, wanted at (x, z) looking towards `a`. `door`: where they come from when nobody has seen
   * them yet. `go`: they are still catching up, and look where they walk.
   */
  put(id: number, x: number, z: number, a: number, b: number, door: { x: number; z: number } | null, data = 0) {
    let s = this.all.get(id);
    if (!s || this.n - s.seen > 40) this.all.set(id, (s = { x: door?.x ?? x, z: door?.z ?? z, a, b, seen: 0, data }));
    Object.assign(s, { b, data, seen: this.n });
    const go = this.walk(s, x, z);
    if (!go) s.a = a;
    return { x: s.x, z: s.z, a: s.a, go };
  }
  private walk(s: Step, x: number, z: number): boolean {
    const [dx, dz] = [x - s.x, z - s.z],
      d = Math.hypot(dx, dz),
      far = this.dt * HURRY;
    if (d <= far || d > FAR) {
      s.x = x;
      s.z = z;
      return false;
    }
    s.x += (dx / d) * far;
    s.z += (dz / d) * far;
    s.a = Math.atan2(dx, dz);
    return true;
  }
  /** Somebody is drawn by other means at this very place: a trip starts, or ends, there. */
  mark(id: number, x: number, z: number, a: number, b = 0) {
    const s = this.all.get(id);
    if (s) Object.assign(s, { x, z, a, b, seen: this.n });
    else this.all.set(id, { x, z, a, b, seen: this.n, data: 0 });
  }
  /** Last place where this person was seen, if it was a moment ago. */
  last(id: number) {
    const s = this.all.get(id);
    return s && this.n - s.seen < 3 ? s : undefined;
  }
  /** Those who were outside a moment ago and are not any more: they go in, step by step. */
  end(
    door: (b: number, id: number, s: Step) => { x: number; z: number; via?: boolean } | null,
    draw: (id: number, s: Step) => void,
  ) {
    for (const [id, s] of this.all) {
      if (s.seen === this.n) continue;
      const to = s.b ? door(s.b, id, s) : null;
      if (!to || (!this.walk(s, to.x, to.z) && !to.via)) this.all.delete(id);
      else draw(id, s);
    }
  }
  forget(id: number) {
    this.all.delete(id);
  }
  clear() {
    this.all.clear();
  }
}

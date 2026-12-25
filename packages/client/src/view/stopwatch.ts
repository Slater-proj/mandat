/** Time the graphics card spends on a picture, when the browser agrees to tell (Chrome and Edge on a computer, mostly). */
const ELAPSED = 0x88bf,
  DISJOINT = 0x8fbb;
export class Stopwatch {
  private ext: unknown;
  private free: WebGLQuery[] = [];
  private asked: WebGLQuery[] = [];
  private open = false;
  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }
  get able() {
    return !!this.ext;
  }
  start() {
    // Answers come a few pictures later: nobody waits for them.
    if (!this.ext || this.open || this.asked.length > 7) return;
    const q = this.free.pop() ?? this.gl.createQuery();
    if (!q) return;
    this.gl.beginQuery(ELAPSED, q);
    this.asked.push(q);
    this.open = true;
  }
  stop() {
    if (!this.open) return;
    this.gl.endQuery(ELAPSED);
    this.open = false;
  }
  /** Milliseconds of the pictures that have just been answered. */
  read(): number[] {
    const l: number[] = [],
      g = this.gl;
    if (!this.ext) return l;
    // The card changed its speed meanwhile, or lent itself to somebody else: these answers mean nothing.
    const broken = g.getParameter(DISJOINT) as boolean;
    while (this.asked.length > (this.open ? 1 : 0) && g.getQueryParameter(this.asked[0], g.QUERY_RESULT_AVAILABLE)) {
      const q = this.asked.shift()!,
        ns = g.getQueryParameter(q, g.QUERY_RESULT) as number;
      if (!broken && ns > 0) l.push(ns / 1e6);
      this.free.push(q);
    }
    return l;
  }
  dispose() {
    this.stop();
    for (const q of [...this.free, ...this.asked]) this.gl.deleteQuery(q);
    this.free = this.asked = [];
  }
}

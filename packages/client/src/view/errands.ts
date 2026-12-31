/**
 * Long jobs cut into slices: repainting the ground, planting the woods, laying the streets.
 * Each is a generator that yields at every point where it may be put down; the picture gives them a few milliseconds
 * at a time, so that a new building never makes the game stutter. One that yields 'wait' has nothing to do before the next
 * picture: the others get the time.
 */
export type Job = Generator<unknown, void, void>;

export class Errands {
  private jobs = new Map<string, Job>();
  constructor(private clock: () => number = () => performance.now()) {}
  /** Starts a job. The same job already under way starts over: what it was reading has changed. */
  start(name: string, job: Job) {
    this.jobs.set(name, job);
  }
  busy(name?: string) {
    return name ? this.jobs.has(name) : this.jobs.size > 0;
  }
  drop(name: string) {
    this.jobs.delete(name);
  }
  /** Works for about `budget` milliseconds, oldest job first. At least one slice is done each time. */
  step(budget: number) {
    const t = this.clock();
    for (const [name, job] of this.jobs) {
      for (;;) {
        const { done, value } = job.next();
        if (done) {
          if (this.jobs.get(name) === job) this.jobs.delete(name);
          break;
        }
        if (value === 'wait') break;
        // Started over from inside: leave it for the next picture.
        if (this.jobs.get(name) !== job) break;
        if (this.clock() - t >= budget) return;
      }
      if (this.clock() - t >= budget) return;
    }
  }
}
/** Does a whole job at once, when its result is needed right now. Never one that waits for somebody. */
export function finish(job: Job) {
  while (!job.next().done);
}

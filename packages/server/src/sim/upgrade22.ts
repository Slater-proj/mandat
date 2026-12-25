/** What version 1.9 adds to a saved world, by theme. Everything here belongs to save version 22. */

/** A save read from the disk, before it becomes a world. */
// biome-ignore lint/suspicious/noExplicitAny: older shapes have no type any more
type Save = any;

/** v21 (1.8) to v22 (1.9). */
export function migrate21(d: Save) {
  d.v = 22;
  // Nobody was marching, and nobody had forced a door yet.
  d.marches = [];
  d.squats = [];
}

/**
 * How many of the people in the street are drawn when a big town is seen from above. Two thousand passers-by of three
 * pixels each cost more than all the houses, and nobody can tell them from a thousand. The share changes slowly, and the
 * same people always stay: nobody is seen vanishing. Up close, and for whoever is followed, everybody is there.
 */
export class Share {
  now = 1;
  /** `drawn`: people in the picture just now, the share being what it was. `most`: how many are worth drawing. */
  count(drawn: number, most: number) {
    // Coming down to the street, those who were left out are back at once.
    if (!Number.isFinite(most)) {
      this.now = 1;
      return;
    }
    const all = drawn / this.now,
      goal = Math.min(1, most / Math.max(1, all));
    // Within a tenth of the right number, nothing moves.
    if (Math.abs(goal - this.now) < this.now * 0.1 && goal < 1) return;
    this.now = Math.max(0.05, Math.min(1, this.now + (goal - this.now) * 0.06));
    if (goal === 1 && this.now > 0.99) this.now = 1;
  }
}

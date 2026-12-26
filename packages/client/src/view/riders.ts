/**
 * Who sits on the rides of a funfair: visitors who are really there. They walk to a free seat while the ride stands at its
 * platform, stay on it for the whole run, get off at the next stop and stroll on. Coordinates of the plot.
 */
import { CAROUSEL, type Clocks, DROP, phase, rides, SEATS, track } from './leisure.ts';

export interface Ride {
  /** On foot towards the seat, or in it. */
  on: boolean;
  x: number;
  y: number;
  z: number;
  a: number;
  pitch: number;
  /** Astride a horse rather than on a chair. */
  astride: boolean;
}
interface Seat {
  ride: 0 | 1 | 2;
  /** Middle of the car, horse or tower, this frame. */
  at: [x: number, y: number, z: number, a: number, pitch: number];
  from: [number, number, number, number];
  who: number;
}
interface Fair {
  t: string;
  seats: Seat[];
}
const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  return x - Math.floor(x);
};
/** Height of the hips above the soles on a chair; in the saddle, where they are as mount.ts seats a body. */
const HIPS = 0.034,
  SADDLE = 0.0655,
  BEHIND = 0.0185;

export class Riders {
  private fairs = new Map<number, Fair>();
  private seated = new Map<number, { fair: number; seat: number; run: number; on: boolean }>();
  /** Where the seats of this funfair are at `t`. */
  private fair(id: number, t: Clocks): Fair {
    const now = t.join();
    let f = this.fairs.get(id);
    if (f?.t === now) return f;
    if (!f) this.fairs.set(id, (f = { t: now, seats: [] }));
    const { seats } = f;
    f.t = now;
    let i = 0;
    rides(t, (k, x, y, z, a, pitch) => {
      for (const from of SEATS[k]) {
        const s = (seats[i++] ??= {
          ride: k === 'cart' ? 0 : k === 'horsey' ? 1 : 2,
          at: [0, 0, 0, 0, 0],
          from,
          who: 0,
        });
        s.at = [x, y, z, a, pitch];
      }
    });
    return f;
  }
  private leave(id: number) {
    const s = this.seated.get(id);
    if (!s) return;
    const q = this.fairs.get(s.fair)?.seats[s.seat];
    if (q?.who === id) q.who = 0;
    this.seated.delete(id);
  }
  /**
   * What this visitor of the funfair is up to, `t` being the clocks of its rides and `was` where they stand now. Null: they
   * stroll like everybody else.
   */
  turn(fair: number, id: number, t: Clocks, was: { x: number; z: number } | undefined): Ride | null {
    const f = this.fair(fair, t);
    let me = this.seated.get(id);
    if (me && me.fair !== fair) {
      this.leave(id);
      me = undefined;
    }
    if (me) {
      const s = f.seats[me.seat],
        [run, still] = phase(t[s.ride], s.ride);
      // The run is over, or the ride left without them.
      if (me.on ? run !== me.run : !still || run !== me.run) {
        this.leave(id);
        return null;
      }
      const foot = this.foot(s);
      if (!me.on && was && Math.hypot(was.x - foot.x, was.z - foot.z) < 0.02) me.on = true;
      return me.on ? this.sit(s) : foot;
    }
    // One goes for a ride now and then, not all evening long, and only with the time to reach it.
    const wish = Math.floor(hash(id) * 3) as 0 | 1 | 2,
      [run, still] = phase(t[wish], wish);
    if (!still || !was || hash(id * 3 + run) > 0.6) return null;
    let best = -1,
      far = 1e9;
    f.seats.forEach((s, i) => {
      if (s.ride !== wish || s.who) return;
      const p = this.foot(s),
        d = Math.hypot(p.x - was.x, p.z - was.z);
      if (d < far) [best, far] = [i, d];
    });
    if (best < 0) return null;
    f.seats[best].who = id;
    this.seated.set(id, { fair, seat: best, run, on: false });
    return this.foot(f.seats[best]);
  }
  /** In the seat: the body follows whatever carries it, slopes included. */
  private sit(s: Seat): Ride {
    const [x, y, z, a, pitch] = s.at,
      [sx, sy, from, turn] = s.from,
      sz = from + (s.ride === 1 ? BEHIND : 0),
      up = sy - (s.ride === 1 ? SADDLE : HIPS),
      [c, q] = [Math.cos(pitch), Math.sin(pitch)],
      // Pitch first, about the middle of the car, then the heading.
      [Y, Z] = [up * c - sz * q, up * q + sz * c],
      [C, S] = [Math.cos(a), Math.sin(a)];
    return {
      on: true,
      x: x + sx * C + Z * S,
      y: y + Y,
      z: z - sx * S + Z * C,
      a: a + turn,
      pitch,
      astride: s.ride === 1,
    };
  }
  /** On the ground beside the seat, on the side one gets in. */
  private foot(s: Seat): Ride {
    const q = this.sit(s);
    let [x, z, y] = [q.x, q.z, 0.03];
    if (s.ride === 0) {
      // From the platform, along the train.
      [x, y] = [track(0)[0] + 0.105, 0.1];
    } else {
      const [mx, mz] = s.ride === 1 ? CAROUSEL : DROP,
        d = Math.hypot(x - mx, z - mz) || 1,
        out = s.ride === 1 ? 0.034 : 0.05;
      x += ((x - mx) / d) * out;
      z += ((z - mz) / d) * out;
      y = s.ride === 1 ? 0.05 : 0.07;
    }
    return { on: false, x, y, z, a: Math.atan2(q.x - x, q.z - z), pitch: 0, astride: false };
  }
  /** Forgets those who went home. */
  sweep(here: (id: number) => boolean) {
    for (const id of [...this.seated.keys()]) if (!here(id)) this.leave(id);
  }
}

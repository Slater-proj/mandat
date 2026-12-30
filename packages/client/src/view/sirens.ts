/**
 * Emergency vehicles as the eye follows them: out of the station, through the traffic with the siren on, a stay on the
 * spot, and all the way back. The simulation may already be done with them: nobody vanishes in the middle of a street.
 */
import { type CallDTO, type CrewDTO, type CrewKind, faultOf } from '@mandat/shared';
import { type Journey, journey } from './journeys.ts';

/** Cells per second with the siren on. A snow plough takes its time. */
const RUSH: Partial<Record<CrewKind, number>> = { truck: 2, ambulance: 2.3, patrol: 2.5, plow: 0.55 };
const CALM = 1.1;
/** Shortest stay on the spot, in seconds: time to be seen at work. */
export const STAY = 9;
/** Seconds to roll the stretcher to the back of the ambulance and close the doors. */
export const LIFT = 5;
/** Something lies in the lane where they are waited for: they stop before it, this far in cells. */
export const SHORT = 0.62;
const blocked = (k?: CallDTO['k']) => k === 'crash' || (!!k && !!faultOf(k));
export interface Run extends Journey {
  crew: number;
  kind: CrewKind;
  call: number;
  staff: number[];
  /** On the way back, siren off. */
  home: boolean;
  /** Way back once the simulation has given it, and whether nobody waits for this vehicle any more. */
  back?: number[];
  over: boolean;
  /** Patient who leaves with them, and seconds since the stretcher started to roll. */
  rider: number;
  lift: number;
  /** How far from the end of their way they stop. */
  short: number;
  /** Its place among those who stand there, 0 the first. */
  row: number;
}
/** Room one of them takes along the kerb, behind the first. */
const ROW = 0.46;
/** `behind`: how many already stand, or are on their way, at the same end of the street. */
function run(c: CrewDTO, p: number[], done: number, k?: CallDTO['k'], behind = 0): Run {
  // Below zero: never mistaken for somebody's trip.
  const j = journey({ i: -c.i, m: 1, p, s: 0, d: 0, c: 0, f: c.h }, done),
    closed = blocked(k) && j.L > SHORT * 1.6 ? SHORT : 0,
    short = Math.min(closed + behind * ROW, Math.max(closed, j.L * 0.6));
  j.L -= short;
  j.e = Math.min(j.e, j.L);
  return {
    ...j,
    short,
    row: behind,
    v: RUSH[c.k] ?? CALM,
    crew: c.i,
    kind: c.k,
    call: c.o,
    staff: c.w,
    home: false,
    over: false,
    rider: c.a ?? 0,
    lift: 0,
  };
}
/** What the server says of its crews. `late`: we have just arrived, those on the spot are there already. */
export function heed(all: Map<number, Run>, crews: CrewDTO[], late = false, calls: CallDTO[] = []) {
  const seen = new Set<number>();
  for (const c of crews) {
    if (!c.p || c.k === 'plane') continue;
    seen.add(c.i);
    const r = all.get(c.i);
    if (!r) {
      if (c.r) continue;
      const end = c.p[c.p.length - 1],
        // The first free place along the kerb, not the number of those who are there: one of them may have left.
        taken = new Set([...all.values()].filter((o) => !o.home && o.p[o.p.length - 1] === end).map((o) => o.row));
      let behind = 0;
      while (c.k !== 'plow' && taken.has(behind)) behind++;
      all.set(c.i, run(c, c.p, late && c.b ? 1 : 0, calls.find((q) => q.i === c.o)?.k, behind));
    } else if (c.r && !r.home) {
      r.back = c.p;
      r.rider = c.a ?? 0;
    }
  }
  for (const [id, r] of all) if (!seen.has(id)) r.over = true;
}
const turned = (p: number[]) => [...p].reverse();
/** `dt`: seconds, already multiplied by the speed of the game. */
export function roll(all: Map<number, Run>, dt: number) {
  for (const [id, r] of all) {
    r.age += dt;
    if (!r.driven && !r.rest) r.e += r.v * dt;
    r.driven = false;
    if (r.e < r.L - 0.02) continue;
    r.e = r.L;
    r.rest += dt;
    // Ploughs have nothing to do at the end of the street.
    if (r.home) all.delete(id);
    else if ((r.back || r.over) && (r.rest > STAY || r.kind === 'plow')) {
      if (r.rider && r.lift < LIFT) {
        r.lift += dt;
        continue;
      }
      const p = r.back ?? turned(r.p),
        j = journey({ i: r.i, m: 1, p, s: 0, d: 0, c: 0, t: r.f });
      // Back from where they stood, not from where the lane was closed.
      j.e = Math.min(j.L, r.short);
      // Another trip: it has nothing left of the way out, least of all the garage it came from.
      const fresh = { ends: undefined, moves: undefined, afar: undefined, stuck: undefined };
      all.set(id, { ...r, ...j, ...fresh, short: 0, f: undefined, v: r.kind === 'plow' ? 0.55 : CALM, home: true });
    }
  }
}
/** Sent where somebody is in danger: the street makes way for it, and it may have to stop on the wrong side of the line. */
export const urgent = (r: Run) => !r.home && r.kind !== 'plow' && r.kind !== 'van' && !(r.kind === 'patrol' && !r.call); // on its round, nobody called
/** Siren on? */
export const rushing = (r: Run) => urgent(r) && !r.rest;
/** Stopped where they are needed. */
export const atWork = (r: Run) => !r.home && r.rest > 0 && r.kind !== 'plow';

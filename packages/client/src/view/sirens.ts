/**
 * Emergency vehicles as the eye follows them: out of the station, through the traffic with the siren on, a stay on the
 * spot, and all the way back. The simulation may already be done with them: nobody vanishes in the middle of a street.
 */
import { type CallDTO, CELLS, type CrewDTO, type CrewKind, cx, cy, faultOf, fleetOf } from '@mandat/shared';
import { S } from '../state.ts';
import { type Journey, journey } from './journeys.ts';
import { cells, roundBlock } from './kerb.ts';

/** Cells per minute of the town with the siren on. A snow plough takes its time. */
const RUSH: Partial<Record<CrewKind, number>> = { truck: 0.8, ambulance: 0.9, patrol: 0.95, plow: 0.3 };
const CALM = 0.55;
/** Shortest stay on the spot, in seconds: time to be seen at work. */
export const STAY = 9;
/** Seconds to roll the stretcher to the back of the ambulance and close the doors. */
export const LIFT = 5;
/** Something lies in the lane where they are waited for: they stop before it, this far in cells. */
export const SHORT = 0.62;
const blocked = (k?: CallDTO['k']) => k === 'crash' || (!!k && !!faultOf(k));
export interface Run extends Journey {
  crew: number;
  /** The house it belongs to. */
  base: number;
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
  /** The stretch of kerb they stand along: nobody parks there. */
  spot?: { x: number; z: number; a: number; half: number };
  /** On the way back: where along it they stood, against the kerb. */
  off?: number;
  /** Turning round on the spot, from 0 to 1: only where no block lets them drive round it. */
  swing?: number;
}
/** Seconds to turn round in three moves, and how much further on it ends. */
export const SWING = 6;
const FURTHER = 0.2;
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
    base: c.h,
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
      // Its vehicle is still on the way back from the last call: it leaves again once it is home. None appears from nowhere.
      const house = S.buildings.get(c.h);
      if (house && !late && abroad(all, c.h) >= Math.max(1, fleetOf(house))) continue;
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
/** Vehicles of a house that are out on the map. */
export const abroad = (all: Map<number, Run>, house: number) => {
  let n = 0;
  for (const r of all.values()) if (r.base === house) n++;
  return n;
};
const turned = (p: number[]) => [...p].reverse();
/**
 * The way back from where they stand, bonnet forward: straight on and round the block, like anybody else. In a dead end
 * they turn round.
 */
export function homeward(r: Run): { p: number[]; e: number; swing?: number } {
  const p = r.back ?? turned(r.p),
    spin = { p, e: r.short + FURTHER, swing: 0 };
  if (r.p.length < 2 || p.length < 2) return { p, e: r.short };
  if ([...r.p, ...p].some((n) => n >= CELLS)) return spin;
  const [out, back] = [cells(r.p), cells(p)],
    k = Math.min(out.length - 1, Math.floor(r.L + 1e-6)),
    from = Math.max(1, k),
    a = Math.atan2(cx(out[from]) - cx(out[from - 1]), cy(out[from]) - cy(out[from - 1])),
    e = r.L - k;
  // The way back goes on ahead, or into a side street: nothing to turn.
  if (back[0] !== out[out.length - 1]) return { p, e: r.short };
  if (back[1] !== out[out.length - 2])
    return k === out.length - 1 ? { p, e } : { p: [...out.slice(k), ...back.slice(1)], e };
  const m = back.indexOf(out[k]);
  if (m < 0 || m > back.length - 2) return spin;
  const tail = back.slice(m),
    round = roundBlock(tail, a);
  return round === tail ? spin : { p: round, e };
}
/** `dt`: seconds, already multiplied by the speed of the game. */
export function roll(all: Map<number, Run>, dt: number) {
  for (const [id, r] of all) {
    r.age += dt;
    if (r.swing !== undefined) {
      // On the picture the traffic turns them, once the street is clear.
      if (!r.driven) r.swing += dt / SWING;
      r.driven = false;
      if (r.swing < 1) continue;
      r.swing = undefined;
      // Already in its lane, away from the kerb.
      r.off = -9;
      r.v = CALM;
    }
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
      const way = r.kind === 'plow' ? { p: r.back ?? turned(r.p), e: 0, swing: undefined } : homeward(r),
        j = journey({ i: r.i, m: 1, p: way.p, s: 0, d: 0, c: 0, t: r.f });
      // Back from where they stood, not from where the lane was closed.
      j.e = Math.min(j.L, way.e);
      const { swing } = way,
        v = swing !== undefined ? 0 : r.kind === 'plow' ? 0.3 : CALM;
      // Another trip: it has nothing left of the way out, least of all the garage it came from.
      const fresh = { ends: undefined, moves: undefined, afar: undefined, stuck: undefined };
      all.set(id, { ...r, ...j, ...fresh, short: 0, f: undefined, v, home: true, off: j.e, swing });
    }
  }
}
/** Sent where somebody is in danger: the street makes way for it, and it may have to stop on the wrong side of the line. */
export const urgent = (r: Run) => !r.home && r.kind !== 'plow' && r.kind !== 'van' && !(r.kind === 'patrol' && !r.call); // on its round, nobody called
/** Siren on? */
export const rushing = (r: Run) => urgent(r) && !r.rest;
/** Stopped where they are needed. */
export const atWork = (r: Run) => !r.home && r.rest > 0 && r.kind !== 'plow';

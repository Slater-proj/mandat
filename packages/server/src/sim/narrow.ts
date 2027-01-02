/**
 * Streets too small for their cars. What a street carries is known cell by cell; here neighbours in the same trouble make
 * one axis, so that a mayor is told of three streets and not of sixty cells. Changes nothing: it only reads.
 */
import { CELLS, cx, cy, HIGHWAY, MAP, TICKS_PER_HOUR, type TightDTO } from '@mandat/shared';
import type { City, World } from './world.ts';

/**
 * What a street lets through before its queue no longer clears between two rushes, in times the load from which drivers
 * begin to look for another way (`carries`). Measured on the streets as they are driven: a crossroads passes about one
 * vehicle a minute of the town.
 */
export const FULL = 2.5;
/** Share of that from which the mayor hears about it. */
export const TIGHT = 1.1;
/** Streets shown at once. */
const MOST = 3;
const known = new WeakMap<World, { hour: number; by: Map<number, TightDTO[]> }>();

const full = (w: World, i: number) => FULL * w.carries(i);
/** The worst axes of a town, the fullest first. Worked out once per hour of the game. */
export function tight(w: World, c: City): TightDTO[] {
  const hour = Math.floor(w.tick / TICKS_PER_HOUR);
  let o = known.get(w);
  if (o?.hour !== hour) known.set(w, (o = { hour, by: new Map() }));
  const had = o.by.get(c.id);
  if (had) return had;
  const over = (i: number) =>
      w.owner[i] === c.id + 1 && w.road[i] > 0 && w.road[i] !== HIGHWAY && w.traffic[i] > TIGHT * full(w, i),
    seen = new Set<number>(),
    l: TightDTO[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (seen.has(i) || !over(i)) continue;
    seen.add(i);
    const q = [i];
    let at = i;
    for (let k = 0; k < q.length; k++) {
      if (w.traffic[q[k]] > w.traffic[at]) at = q[k];
      for (const d of [1, -1, MAP, -MAP]) {
        const j = q[k] + d;
        if (j < 0 || j >= CELLS || Math.abs(cx(j) - cx(q[k])) > 1 || seen.has(j)) continue;
        if (w.road[j] !== w.road[i] || !over(j)) continue;
        seen.add(j);
        q.push(j);
      }
    }
    // One full cell is a crossing: an officer or better lights, not a wider street.
    if (q.length < 3) continue;
    l.push({
      at,
      n: q.length,
      lv: w.road[i] as 1 | 2,
      load: Math.round((100 * w.traffic[at]) / full(w, at)),
    });
  }
  l.sort((a, b) => b.load * Math.sqrt(b.n) - a.load * Math.sqrt(a.n));
  const top = l.slice(0, MOST);
  o.by.set(c.id, top);
  return top;
}
/** Once in a while, in the morning rush, the paper says which street is full. */
export function narrowNews(w: World, c: City) {
  if ((c.cool.narrow ?? 0) > w.day || c.pop < 120) return;
  const [q] = tight(w, c);
  if (!q || q.load < 130) return;
  c.cool.narrow = w.day + 12;
  w.say(
    c.id,
    'city',
    q.lv === 1
      ? `Une rue saturée à ${c.name} : ${q.load} % de ce qu’elle peut porter. Une avenue ou des bus la soulageraient`
      : `Une avenue saturée à ${c.name} : ${q.load} % de ce qu’elle peut porter. Il faut des bus, ou un second itinéraire`,
    { x: cx(q.at), y: cy(q.at) },
  );
}

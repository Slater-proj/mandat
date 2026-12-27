/**
 * Streets wear out as in life: some fifteen years for a quiet one, half that under lorries. A town either looks after
 * them a little every day, or pays for it later in broken axles. See `surf` in world.ts.
 */
import {
  CELLS,
  cx,
  cy,
  idx,
  isTrack,
  jobCost,
  MAP,
  mendCost as priceOf,
  ROAD_CAPACITY,
  ROADWORKS,
  type Roadworks,
  stageOf,
  stretchOf,
} from '@mandat/shared';
import { cells, mine, type Rect } from './edit.ts';
import { knows } from './progress.ts';
import { no, ok, type Result } from './result.ts';
import type { City, World } from './world.ts';

/** Price of making a cell of street as good as new. */
export const mendCost = (w: World, i: number) => priceOf(w.road[i], w.surf[i]);
export function mend(w: World, i: number) {
  w.surf[i] = 0;
  w.touch(i);
  w.roads.bump();
}
/** Chance in 256 for a cell to lose a point today. */
const fade = (w: World, i: number, winter: boolean) =>
  26 + Math.min(2, w.traffic[i] / ROAD_CAPACITY[w.road[i]]) * 34 + (winter ? 14 : 0);

/** One day of wheels, rain and frost. */
export function streetsDaily(w: World) {
  const winter = w.cal.season === 0,
    // A mix that lasts, for the towns that found it.
    tough = w.cities.map((c) => (knows(c, 'asphalt') ? 0.67 : 1));
  let moved = false;
  for (let i = 0; i < CELLS; i++) {
    if (!w.road[i] || isTrack(w.surf[i]) || w.surf[i] >= 100) continue;
    // Cheap and repeatable: the dice of the world are kept for what matters.
    const h = (Math.imul(i ^ (w.day * 7919), 2654435761) >>> 16) & 255;
    if (h >= fade(w, i, winter) * (w.owner[i] ? tough[w.owner[i] - 1] : 1)) continue;
    const was = stageOf(w.surf[i]);
    w.surf[i]++;
    if (stageOf(w.surf[i]) === was) continue;
    w.touch(i);
    moved = true;
  }
  if (moved) w.roads.bump();
  for (const c of w.cities) if (c.founded) upkeep(w, c);
}
/** The road crew goes to the worst place it knows, and does the whole stretch while it is there. */
function upkeep(w: World, c: City) {
  let sum = 0,
    n = 0,
    worst = -1;
  for (let i = 0; i < CELLS; i++) {
    if (w.owner[i] !== c.id + 1 || !w.road[i] || isTrack(w.surf[i])) continue;
    n++;
    sum += w.surf[i];
    if (worst < 0 || w.surf[i] > w.surf[worst]) worst = i;
  }
  c.streets = n ? Math.round(100 - sum / n) : 100;
  const plan = ROADWORKS[c.roadworks];
  c.mended = 0;
  if (worst < 0 || !plan.from || w.surf[worst] < plan.from || c.money < 400) return;
  let left = 3 + Math.floor(n / 90);
  const seen = new Set([worst]),
    q = [worst];
  for (let k = 0; k < q.length && left > 0; k++) {
    const i = q[k],
      cost = mendCost(w, i);
    // Paid with the other expenses of the day, see `budget`.
    c.mended += cost;
    mend(w, i);
    left--;
    for (const j of [i + 1, i - 1, i + MAP, i - MAP])
      if (
        !seen.has(j) &&
        w.owner[j] === c.id + 1 &&
        w.road[j] &&
        Math.abs(cx(j) - cx(i)) < 2 &&
        w.surf[j] >= plan.from * 0.7 &&
        !isTrack(w.surf[j])
      ) {
        seen.add(j);
        q.push(j);
      }
  }
  w.fx.push({ k: 'mend', x: cx(worst) + 0.5, y: cy(worst) + 0.5, r: 1 });
}
/** A crew shows up here and there along the street. */
const crews = (w: World, l: number[]) => {
  for (let k = 0; k < l.length; k += 6) w.fx.push({ k: 'mend', x: cx(l[k]) + 0.5, y: cy(l[k]) + 0.5, r: 1 });
};
/** Repairs asked for by hand: over a rectangle, or the whole street around its first corner. That way tracks get paved. */
export function mendArea(w: World, c: City, r: Rect & { all?: boolean }): Result {
  const l = r.all ? stretchOf(idx(r.x0, r.y0), w.road, w.surf) : cells(r);
  if (!l) return no('Zone trop grande');
  const all = l.filter((i) => mine(w, c, i) && w.road[i] && (mendCost(w, i) > 0 || (r.all && isTrack(w.surf[i])))),
    cost = w.divine ? 0 : jobCost(all, w.road, w.surf, true);
  if (!all.length) return no(l.some((i) => w.road[i]) ? 'Cette voie est en bon état' : 'Aucune rue à vous ici');
  if (c.money < cost) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost;
  for (const i of all) mend(w, i);
  crews(w, all);
  return ok(`${all.length} case${all.length > 1 ? 's' : ''} de chaussée refaite${all.length > 1 ? 's' : ''}`, cost);
}
/** Plan a computer mayor or a deputy follows: careful, ordinary, or nothing while the coffers are empty. */
export const planFor = (c: City): Roadworks =>
  c.money < 600 ? 0 : c.persona.skill > 62 && c.money > 6000 && c.persona.eco < 60 ? 2 : 1;

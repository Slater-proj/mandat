/**
 * A town that rebuilds on itself. Small houses on good land make way for blocks of flats: a mayor draws the streets
 * concerned, developers ask for one address at a time, mayors on their own do the same. The people who live there are
 * bought out and found another home first; whoever is left without one, and the neighbours, remember it.
 */

import { BUILDINGS, climbs, cx, cy, idx, inMap, joinEstate, LIFT, taken } from '@mandat/shared';
import { freeHome, supplied } from './city.ts';
import { apply } from './commands.ts';
import { canRise } from './crafts.ts';
import { cells, type Rect, wreck } from './edit.ts';
import { expropriation, gradeFor } from './estate.ts';
import { openFile, upgrade } from './files.ts';
import { ofHamlet } from './hamlets.ts';
import { allowed, floorsAt, stuck } from './heights.ts';
import { lever } from './levers.ts';
import { ceiling } from './listing.ts';
import { locks } from './lots.ts';
import { storeys } from './needs.ts';
import { household, remember, setHome } from './people.ts';
import { local } from './quarters.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { type Building, type City, siteTicks, spread, staked, type World } from './world.ts';

/** Part of what owners receive that the town pays; the developer pays the rest. */
const SHARE = 0.5,
  /** Help given to an owner who raises a house where it stands. */
  RAISE = 500,
  /** Same, for each floor added to a tower. */
  FLOOR = 350,
  /** Most plots rebuilt by one decision. */
  MOST = 12,
  /** Inhabitants from which a town rebuilds by itself, and from which three-by-three blocks fit in. */
  RIPE = 420,
  WIDE = 700;

/** A plot to be: its corner, its side, its height, and what stands there today. */
export interface Block {
  x: number;
  y: number;
  n: number;
  lv: number;
  homes: Building[];
}
/** A small house that may go. Listed, burning and half-built ones stay. */
const small = (w: World, c: City, b: Building | undefined): b is Building =>
  !!b &&
  b.city === c.id &&
  b.type === 'res' &&
  b.lv === 1 &&
  !b.listed &&
  !b.site &&
  !b.fire &&
  !b.keep &&
  (!!b.dead || b.ready <= w.tick);
/** Height the rules of the town allow here. */
const height = (w: World, c: City, x: number, y: number, n: number, self = 0) =>
  Math.min(allowed(w, c, x, y, n), storeys(c), ceiling(w, c, x, y, n, self), canRise(w, c) && c.pop > 380 ? 3 : 2);
/** Largest side of a block here. */
const side = (c: City) => Math.min(c.plu.lots, c.pop >= WIDE ? 3 : c.pop >= 260 ? 2 : 1);

/** Could a block of `n` cells a side replace what stands at this corner? */
function blockAt(w: World, c: City, x: number, y: number, n: number, kept: Set<number>): Block | null {
  if (!inMap(x, y) || !inMap(x + n - 1, y + n - 1)) return null;
  const l = w.footprint(x, y, n),
    homes = new Set<Building>();
  for (const i of l) {
    if (w.zone[i] !== 1 || w.owner[i] !== c.id + 1 || kept.has(i) || ofHamlet(w, i) || local(w, i, 'heritage'))
      return null;
    if (w.road[i] || w.rail[i] || w.wall[i] || taken(w.span[i]) || w.isWater(i)) return null;
    if (!w.at[i]) continue;
    const b = w.buildings.get(w.at[i]);
    // Nobody loses half a garden: a house is inside the plot, or it stays.
    if (!small(w, c, b) || b.x < x || b.y < y || b.x + b.n > x + n || b.y + b.n > y + n) return null;
    homes.add(b);
  }
  if (!homes.size || w.roadBeside(x, y, n) < 0) return null;
  const h = l.map((i) => w.height[i]);
  if (Math.max(...h) - Math.min(...h) > n + 1) return null;
  const lv = height(w, c, x, y, n);
  if (lv < 2 || locks(w, c, x, y, n)) return null;
  return { x, y, n, lv, homes: [...homes] };
}
/** The best block that would take in this house: the widest, then the one that wastes least. */
export function blockFor(w: World, c: City, b: Building): Block | null {
  const kept = staked(w, c);
  for (let n = side(c); n > 1; n--)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const q = blockAt(w, c, b.x - i, b.y - j, n, kept);
        if (q) return q;
      }
  return null;
}
/** Finds the people of these houses another roof. Returns how many moved, and how many did not. */
function rehouse(w: World, c: City, homes: Building[]): [number, number] {
  const done = new Set<number>();
  let moved = 0,
    left = 0;
  // None of the condemned houses is an offer.
  for (const b of homes) b.on = false;
  for (const b of homes)
    for (const id of [...b.res]) {
      const a = w.agents.get(id);
      if (!a || done.has(id)) continue;
      const fam = household(w, a).filter((f) => f.home === b.id),
        to = freeHome(w, c, fam.length, a) ?? freeHome(w, c, fam.length);
      for (const f of fam) done.add(f.id);
      if (!to) {
        left += fam.length;
        continue;
      }
      for (const f of fam) {
        setHome(w, f, to);
        f.money += 60;
        f.trust = clamp(f.trust - 9);
        remember(w, f, 'Relogé·e : la maison laisse place à un immeuble', -14);
      }
      moved += fam.length;
    }
  return [moved, left];
}
/** Years of works, noise and shade: those next door are not asked, and say so. */
function annoy(w: World, c: City, q: Block) {
  const seen = new Set<number>();
  for (let y = q.y - 3; y < q.y + q.n + 3; y++)
    for (let x = q.x - 3; x < q.x + q.n + 3; x++) {
      if (!inMap(x, y)) continue;
      const b = w.buildings.get(w.at[idx(x, y)]);
      if (!b || seen.has(b.id) || b.city !== c.id) continue;
      seen.add(b.id);
      for (const id of b.res) {
        const a = w.agents.get(id);
        if (a) a.trust = clamp(a.trust - 3);
      }
    }
}
/** What owners must receive before their houses go. */
const due = (w: World, c: City, l: Building[]) =>
  Math.round(l.reduce((s, b) => s + (b.dead ? 0 : expropriation(w, b)), 0) * lever(c, 'seize'));

/** Pulls down, rehouses, and starts the works. Returns people moved and people left without a home. */
export function raise(w: World, c: City, q: Block): [number, number] {
  const [moved, left] = rehouse(w, c, q.homes);
  for (const b of q.homes) wreck(w, c, b);
  const b = w.addBuilding(c.id, 'res', q.x, q.y, q.n);
  b.lv = q.lv;
  Object.assign(b, w.design(c.id, 'res', b.lv, q.n, floorsAt(w, q.x, q.y, q.n)));
  b.ready = w.divine ? 0 : w.tick + siteTicks(b);
  joinEstate(b, w.buildings.values());
  b.q = Math.min(1, gradeFor(w, c, w.cellOf(b)));
  annoy(w, c, q);
  return [moved, left];
}
/** What the town pays to have a building go one step higher without waiting for the street to be worth it. */
export const stepPrice = (b: Building) =>
  b.lv > 2
    ? Math.round(FLOOR * LIFT * spread(b))
    : b.type === 'res' && b.lv === 1
      ? RAISE
      : Math.round((1600 * spread(b) * ((b.lv + 1) ** 1.3 - b.lv ** 1.3)) / 10) * 10;
const zoned = (b: Building) => BUILDINGS[b.type].cat === 'zone';
/** What the panel of a building says about going higher. */
export function riseOf(w: World, b: Building): { price: number; why: string; floors: number } | null {
  if (!zoned(b) || b.dead) return null;
  return { price: stepPrice(b), why: stuck(w, w.cities[b.city], b, true), floors: climbs(b.type) ? b.f : 0 };
}
/** The mayor draws the streets to rebuild: blocks wherever they fit, one step higher for what is left between them. */
export function densify(w: World, c: City, r: Rect): Result {
  const l = cells(r, 400);
  if (!l) return no('Zone trop grande');
  const kept = staked(w, c),
    blocks: Block[] = [],
    used = new Set<number>(),
    [x0, x1] = [Math.min(r.x0, r.x1), Math.max(r.x0, r.x1)],
    [y0, y1] = [Math.min(r.y0, r.y1), Math.max(r.y0, r.y1)];
  for (let n = side(c); n > 1; n--)
    for (let y = y0; y + n - 1 <= y1; y++)
      for (let x = x0; x + n - 1 <= x1; x++) {
        if (blocks.length >= MOST) break;
        const f = w.footprint(x, y, n);
        if (f.some((i) => used.has(i))) continue;
        const q = blockAt(w, c, x, y, n, kept);
        if (!q) continue;
        blocks.push(q);
        for (const i of f) used.add(i);
      }
  const alone = [...new Set(l.filter((i) => !used.has(i)).map((i) => w.buildings.get(w.at[i])))]
    .filter(
      (b): b is Building =>
        !!b &&
        b.city === c.id &&
        zoned(b) &&
        !b.dead &&
        !b.fire &&
        !b.keep &&
        w.owner[w.cellOf(b)] === c.id + 1 &&
        !ofHamlet(w, w.cellOf(b)) &&
        !local(w, w.cellOf(b), 'heritage') &&
        !stuck(w, c, b, true),
    )
    .slice(0, MOST);
  if (!blocks.length && !alone.length) {
    const one = l.map((i) => w.buildings.get(w.at[i])).find((b) => b && b.city === c.id && zoned(b));
    return no((one && stuck(w, c, one, true)) || 'Rien à faire monter ici');
  }
  const cost =
    Math.round(
      due(
        w,
        c,
        blocks.flatMap((q) => q.homes),
      ) * SHARE,
    ) + alone.reduce((s, b) => s + stepPrice(b), 0);
  if (!w.divine && cost > Math.max(0, c.money))
    return no(
      `Il manque ${Math.round(cost - Math.max(0, c.money)).toLocaleString('fr-FR')} € pour indemniser les propriétaires`,
    );
  if (!w.divine) c.money -= cost;
  let moved = 0,
    left = 0;
  for (const q of blocks) {
    const [a, b] = raise(w, c, q);
    moved += a;
    left += b;
  }
  for (const b of alone) upgrade(w, b);
  const n = blocks.length + alone.length;
  if (left)
    w.say(c.id, 'city', `Démolitions à ${c.name} : ${left} habitants délogés sans solution de relogement`, {
      big: left > 8,
      x: blocks[0].x,
      y: blocks[0].y,
    });
  return ok(
    left
      ? `Bâtiments en chantier : ${n}. Habitants relogés : ${moved}, sans toit : ${left}`
      : moved
        ? `Bâtiments en chantier : ${n}. Habitants relogés : ${moved}`
        : `Bâtiments en chantier : ${n}`,
    cost,
  );
}
/** Is this address still worth a permit? Read again on the day of the decision. */
export function rebuildAt(w: World, c: City, id: number): boolean {
  const b = w.buildings.get(id),
    q = b && small(w, c, b) ? blockFor(w, c, b) : null;
  if (!q) return false;
  const out = q.homes.reduce((s, h) => s + h.res.length, 0),
    [, left] = raise(w, c, q);
  w.say(
    c.id,
    'city',
    left
      ? `${out} habitants délogés pour un immeuble, sans solution de relogement pour tous`
      : 'De petites maisons laissent place à un immeuble, leurs habitants sont relogés',
    { x: q.x, y: q.y },
  );
  return true;
}
/** Every few days, a town that is ripe for it finds one place where a block would do better than what stands there. */
export function rebuildDaily(w: World, c: City) {
  if (c.pop < RIPE || side(c) < 2 || (c.cool.densify ?? 0) > w.day || c.demand[0] < -14) return;
  if (Math.min(c.plu.height, storeys(c)) < 2 || supplied(w, c) < 1 || c.homeless > 4) return;
  const r = w.rng,
    homes = w.of(c.id, 'res').filter((b) => small(w, c, b));
  if (!homes.length) return;
  let best: Block | null = null,
    first = 0,
    top = -1e9;
  for (let k = 0; k < 24; k++) {
    const b = r.pick(homes),
      q = blockFor(w, c, b);
    if (!q) continue;
    const i = w.cellOf(b),
      s =
        w.value[i] -
        Math.hypot(cx(i) - c.x, cy(i) - c.y) * 0.8 +
        q.homes.reduce((n, h) => n + (h.dead ? 22 : h.wear * 0.3), 0) / q.homes.length +
        q.n * 4;
    if (s > top) [top, best, first] = [s, q, b.id];
  }
  c.cool.densify = w.day + Math.round(clamp(16 - c.pop / 160, 3, 14));
  if (!best) return;
  // Everybody must find a roof before the first wall comes down.
  const out = best.homes.reduce((n, b) => n + b.res.length, 0);
  if (c.cap - c.pop < out * 1.5) return;
  if (c.player) return openFile(w, c, 'densify', first);
  if (c.money > due(w, c, best.homes) * SHARE + 1500)
    apply(w, c, { k: 'densify', x0: best.x, y0: best.y, x1: best.x + best.n - 1, y1: best.y + best.n - 1 });
}

/**
 * Villages founded by a town on land nobody uses, most of them in the mountains: the road that leads there, the chapel,
 * the first homes, then one more each time those are lived in. A village has no mayor of its own: it belongs to whoever
 * owns its street, and changes hands with it.
 */
import {
  CELLS,
  COST,
  cx,
  cy,
  HAMLET,
  type HamletSite,
  HIGHLAND,
  hamletAt,
  hamletCells,
  idx,
  inHamlet,
  isGreen,
  MAP,
  taken,
  WATER,
} from '@mandat/shared';
import { apply } from './commands.ts';
import { gradeFor } from './estate.ts';
import { route } from './governor.ts';
import { furnish } from './settings.ts';
import { type City, staked, type World } from './world.ts';

/** Saved with the world. `x`, `y`: middle of its street. */
export interface Hamlet {
  id: number;
  name: string;
  x: number;
  y: number;
  since: number;
  pop: number;
}
const HIGH = [
    'Pralune',
    'Combe-Noire',
    'Le Mélézin',
    'Fontbelle',
    'Les Arolles',
    'Roche-Vieille',
    'Bellecime',
    'Merlefont',
    'Les Drayes',
    'Pierrelongue',
    'La Grangette',
    'Haut-Vallon',
    'Les Clapiers',
    'Neigevieille',
  ],
  LOW = [
    'Trois-Chênes',
    'Les Aubépines',
    'Vieux-Puits',
    'La Chaumine',
    'Champ-Long',
    'Les Ormeaux',
    'Petit-Gué',
    'Clairpré',
    'La Ferrière',
    'Belle-Haie',
    'Les Sources',
    'Pré-Joli',
    'Le Colombier',
    'Aubegrise',
  ];
/** Whose village it is: the owner of its street, or nobody. */
export const lordOf = (w: World, h: Hamlet): City | undefined => w.cities[w.owner[idx(h.x, h.y)] - 1];
export const hamletsOf = (w: World, c: City) => w.hamlets.filter((h) => lordOf(w, h) === c);
/** How many villages a town of this size can people. */
export const most = (c: City) => (c.pop < HAMLET.pop ? 0 : 1 + Math.floor((c.pop - HAMLET.pop) / HAMLET.each));

function siteAt(w: World, c: City, x: number, y: number, kept = staked(w, c)): HamletSite {
  const me = c.id + 1;
  return hamletAt(
    {
      h: w.height,
      road: w.road,
      halls: w.cities.filter((o) => o.founded),
      hamlets: w.hamlets,
      taken: (i) =>
        !!w.at[i] ||
        !!w.rail[i] ||
        !!w.wall[i] ||
        !!w.zone[i] ||
        !!w.flow[i] ||
        taken(w.span[i]) ||
        kept.has(i) ||
        (w.owner[i] > 0 && w.owner[i] !== me),
    },
    x,
    y,
  );
}
export interface Venture {
  site: HamletSite;
  /** The road from the town, first cell already laid. */
  road: number[];
  cost: number;
  why: string;
}
/** What founding a village here would take: its site, the road that leads there, the bill. */
export function study(w: World, c: City, x: number, y: number): Venture {
  const no = (why: string, site: HamletSite): Venture => ({ site, road: [], cost: 0, why }),
    kept = staked(w, c),
    site = siteAt(w, c, x, y, kept);
  if (site.why) return no(site.why, site);
  const hall = w.of(c.id, 'hall')[0],
    comp = w.roads.components(),
    me = c.id + 1;
  if (!hall || hall.road < 0) return no('Votre ville n’a pas encore de rue', site);
  const starts: number[] = [],
    own = new Set(hamletCells(site)),
    gates = new Set(site.gates);
  for (let i = 0; i < CELLS; i++)
    if (w.road[i] && !w.flow[i] && w.owner[i] === me && comp[i] === comp[hall.road]) starts.push(i);
  const free = (i: number) =>
      !w.at[i] &&
      !w.wall[i] &&
      !w.rail[i] &&
      !w.span[i] &&
      !w.flow[i] &&
      !kept.has(i) &&
      (!w.owner[i] || w.owner[i] === me),
    road = route(
      starts,
      (i) => gates.has(i),
      (j, i) => {
        const up = Math.abs(w.height[j] - w.height[i]);
        if (!free(j) || w.height[j] < WATER || (own.has(j) && !gates.has(j)) || up > HAMLET.climb) return -1;
        // Hairpins cost less than a wall of tarmac: the road goes round what it cannot climb.
        return w.road[j] ? 1 : 3 + up * up * 3 + (w.zone[j] ? 4 : 0);
      },
      HAMLET.road * 6,
    ),
    fresh = [...road, ...site.street].filter((i) => !w.road[i]);
  if (!road.length) return no('Aucune route ne peut y monter depuis la ville', site);
  if (fresh.length > HAMLET.road) return no('Trop loin de la ville : la route coûterait plus que le village', site);
  const land = new Set([...road, ...own].filter((i) => !w.owner[i])).size;
  return { site, road, cost: HAMLET.cost + fresh.length * COST.street + land * COST.annex, why: '' };
}
/** A name no other place bears. */
function nameFor(w: World, high: boolean): string {
  const used = new Set([...w.hamlets, ...w.cities].map((h) => h.name)),
    l = (high ? HIGH : LOW).filter((n) => !used.has(n));
  return l.length ? w.rng.pick(l) : `Le Hameau ${w.hamlets.length + 1}`;
}
function home(w: World, c: City, i: number) {
  const b = w.addBuilding(c.id, 'res', cx(i), cy(i));
  b.q = Math.max(1, gradeFor(w, c, i));
  return b;
}
/** Carries out what `study` said, once it is paid for. Returns the village. */
export function raise(w: World, c: City, v: Venture): Hamlet {
  const { site, road } = v,
    middle = site.street[4],
    [x, y] = [cx(middle), cy(middle)];
  for (const i of new Set([...road, ...hamletCells(site)]))
    if (!w.owner[i]) {
      w.owner[i] = c.id + 1;
      w.touch(i);
    }
  for (const i of [...road, ...site.street]) if (!w.road[i]) w.setRoad(i, 1);
  const h: Hamlet = { id: w.id(), name: nameFor(w, w.height[middle] >= HIGHLAND), x, y, since: w.day, pop: 0 };
  w.hamlets.push(h);
  for (const t of ['temple', 'fountain'] as const) {
    const i = t === 'temple' ? site.chapel : site.fountain,
      b = w.addBuilding(c.id, t, cx(i), cy(i));
    if (isGreen(t)) b.look = furnish(w, c, b);
  }
  // The other plots wait for the next families; until then, meadows.
  for (const i of site.homes) w.zone[i] = 1;
  w.zone[site.shop] = 2;
  for (const i of site.homes.slice(0, HAMLET.first)) home(w, c, i);
  for (const i of hamletCells(site)) w.touch(i);
  w.addBuilding(c.id, 'com', cx(site.shop), cy(site.shop));
  w.say(c.id, 'region', `${c.name} fonde un village : ${h.name}`, { big: true, x, y });
  return h;
}
/** Every morning: who lives there, the next home when the others are full, and the end of a village nobody lives in. */
export function hamletsDaily(w: World) {
  for (const h of [...w.hamlets]) {
    const c = lordOf(w, h),
      homes: { cap: number; in: number; building: number } = { cap: 0, in: 0, building: 0 },
      lots: number[] = [];
    let standing = 0;
    for (let y = h.y - 4; y <= h.y + 4; y++)
      for (let x = h.x - 4; x <= h.x + 4; x++) {
        if (x < 0 || y < 0 || x >= MAP || y >= MAP) continue;
        const i = idx(x, y),
          b = w.buildings.get(w.at[i]);
        if (!b) {
          if (w.zone[i] && !w.road[i] && c && w.owner[i] === c.id + 1 && w.roadBeside(x, y, 1) >= 0) lots.push(i);
          continue;
        }
        if (b.dead || b.x !== x || b.y !== y) continue;
        standing++;
        if (b.type !== 'res') continue;
        homes.in += b.res.length;
        homes.cap += w.cap(b);
        if (b.ready > w.tick) homes.building++;
      }
    h.pop = homes.in;
    if (!standing || (!homes.cap && w.day - h.since > 12)) {
      w.hamlets = w.hamlets.filter((q) => q !== h);
      if (c) w.say(c.id, 'region', `Plus personne ne vit à ${h.name}`, { x: h.x, y: h.y });
      continue;
    }
    if (!c || homes.building || homes.in < homes.cap * 0.6 || c.demand[0] <= 0) continue;
    const next = lots.find((i) => w.zone[i] === 1),
      shop = lots.find((i) => w.zone[i] === 2);
    if (shop !== undefined) w.addBuilding(c.id, 'com', cx(shop), cy(shop));
    else if (next !== undefined && w.rng.chance(0.4)) home(w, c, next);
  }
}
/** Land kept for a village grows with it, not with the town. */
export const ofHamlet = (w: World, i: number) => !!inHamlet(w.hamlets, i);
/** Demand for homes under which nobody builds a village: people come for the quiet, not because the town is full. */
const CALM = 1;
/** A mayor with money to spare looks at the empty heights above the town. True when a village was founded. */
export function dreamOfHeights(w: World, c: City, reserve: number): boolean {
  const spare = c.money - reserve - HAMLET.cost * 1.8;
  if (spare < 0 || c.demand[0] < CALM || hamletsOf(w, c).length >= Math.min(4, most(c))) return false;
  const kept = staked(w, c),
    r = w.rng;
  let best: [number, number] | null = null,
    top = -1e9;
  for (let k = 0; k < 60; k++) {
    const a = r.range(0, Math.PI * 2),
      d = r.range(HAMLET.far + 1, HAMLET.far + 34),
      x = Math.round(c.x + Math.cos(a) * d),
      y = Math.round(c.y + Math.sin(a) * d);
    if (x < 6 || y < 6 || x >= MAP - 6 || y >= MAP - 6) continue;
    const h = w.height[idx(x, y)],
      score = Math.min(h, 24) * 2 + (h >= HIGHLAND ? 22 : 0) - d * 0.7 - w.pollution[idx(x, y)] * 0.4;
    if (score <= top || siteAt(w, c, x, y, kept).why) continue;
    top = score;
    best = [x, y];
  }
  return !!best && apply(w, c, { k: 'hamlet', x: best[0], y: best[1] }).ok;
}

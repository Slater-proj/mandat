/**
 * What comes back from the hands-on mode. The player drove a digger or a car on their own screen, at sixty frames a
 * second; the world only receives the result, and checks it like any other command: it never trusts the driver.
 */
import {
  BUILDINGS,
  CONDEMNED,
  COST,
  type Command,
  DIG_FUEL,
  DIG_M3,
  DIG_MAX,
  HAND_SITE,
  HANDWORK,
  idx,
  inMap,
  isGreen,
  isTrack,
  jobCost,
  MAP,
  NETS,
  RIPPED,
  TICKS_PER_HOUR,
  taken,
} from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { bulldoze, clear } from './edit.ts';
import { mown } from './gardens.ts';
import { clamp } from './rng.ts';
import { mend } from './roadworks.ts';
import { helped } from './sites.ts';
import { salvage } from './trucks.ts';
import type { Act, Building, City, Player, World } from './world.ts';
import { staked } from './world.ts';

/**
 * What a machine leaves behind, exactly as it was seen from the cab: every hole and every heap, streets torn open, houses
 * brought down. Only the land of the town can have moved.
 */
export function earth(w: World, c: City, q: Extract<Command, { k: 'earth' }>): Result {
  /** Cell of the map behind a cell of the site, or -1 when the driver had no business there. */
  const own = (n: number) => {
      const x = q.x + (n % HAND_SITE),
        y = q.y + Math.floor(n / HAND_SITE);
      if (!inMap(x, y)) return -1;
      const i = idx(x, y);
      return w.divine || w.owner[i] === c.id + 1 ? i : -1;
    },
    free = (n: number) => {
      const i = own(n);
      return i < 0 || w.at[i] || w.road[i] || w.rail[i] || taken(w.span[i]) || w.wall[i] ? -1 : i;
    };
  // New tarmac is bought before the first metre is rolled.
  const rolled = (q.m ?? []).map(own).filter((i) => i >= 0 && w.road[i] && !w.span[i]),
    fresh = laid(w, c, q, own),
    line = (q.w ?? []).map(own).filter((i) => i >= 0 && !w.at[i] && !(w.net[i] & NETS.power.bit) && !w.isWater(i)),
    tar = w.divine
      ? 0
      : Math.round(
          jobCost(rolled, w.road, w.surf, true) * HANDWORK.tar +
            fresh.length * COST.street * HANDWORK.lay +
            line.length * NETS.power.cost * HANDWORK.wire,
        );
  if (tar > Math.max(0, c.money))
    return no(`Les fournitures coûtent ${tar.toLocaleString('fr-FR')} € : la caisse ne suffit pas`);
  let [cost, out, razed, hurt, torn] = [0, 0, 0, 0, 0];
  const near = (b: Building) =>
    b.x + b.n > q.x && b.y + b.n > q.y && b.x < q.x + HAND_SITE && b.y < q.y + HAND_SITE && b.type !== 'hall';
  for (const [id, share] of q.b ?? []) {
    const b = w.buildings.get(id);
    if (!b || b.city !== c.id || !near(b) || b.listed) continue;
    if (share >= CONDEMNED * 100) {
      // The same laws as for the orders given from the town hall: owners are compensated, families leave.
      const res = bulldoze(w, c, { x0: b.x, y0: b.y, x1: b.x, y1: b.y }, 'building');
      if (!res.ok) return res;
      cost += res.cost;
      razed++;
    } else {
      // A wall missing: it holds, but somebody has to come and mend it.
      b.hp = clamp(b.hp - share, 10, 100);
      b.wear = clamp(Math.max(b.wear, 55 + share), 0, 100);
      w.dirtyBuildings.add(b.id);
      hurt++;
    }
  }
  for (const [n, share] of q.r ?? []) {
    const i = own(n);
    if (i < 0 || !w.road[i] || w.span[i]) continue;
    if (share >= RIPPED * 100) out += +clear(w, i, 'road');
    else {
      w.surf[i] = clamp(Math.max(w.surf[i], isTrack(w.surf[i]) ? 0 : 40 + share), 0, 99);
      w.touch(i);
    }
    torn++;
  }
  const felled = (q.f ?? []).map(free).filter((i) => i >= 0 && w.tree[i]),
    shaped: number[] = [];
  let up = 0,
    down = 0;
  // The relief of the map keeps its steps: whatever a machine moves lies on top of it, to the very shovelful.
  for (const [n, d] of q.d) {
    const i = free(n);
    if (i < 0) continue;
    const was = w.digs.get(i)?.[0];
    w.dig(
      i,
      d.map((v, k) => clamp(v + (was?.[k] ?? 0), -DIG_MAX, DIG_MAX)),
    );
    for (const v of d) {
      if (v > 0) up += v * DIG_M3;
      else down -= v * DIG_M3;
    }
    shaped.push(i);
  }
  const done = chores(w, c, q, own);
  c.money -= tar;
  cost += tar;
  for (const i of line) w.setNet(i, w.net[i] | NETS.power.bit);
  if (line.length)
    done.unshift(line.length > 1 ? `ligne électrique tirée sur ${line.length} cases` : 'une case de ligne électrique');
  for (const [i, share] of fresh) {
    w.setRoad(i, 1);
    // Tarmac nobody rolled is a street that breaks up at the first frost.
    w.surf[i] = Math.round((1 - share / 100) * HANDWORK.loose);
  }
  if (fresh.length) done.unshift(fresh.length > 1 ? `${fresh.length} cases de rue neuve` : 'une case de rue neuve');
  if (rolled.length) {
    for (const i of rolled) mend(w, i);
    done.unshift(rolled.length > 1 ? `${rolled.length} cases de chaussée refaites` : 'une case de chaussée refaite');
  }
  if (!shaped.length && !felled.length && !razed && !hurt && !torn && !done.length)
    return no('Le terrain n’a pas assez bougé pour changer la carte');
  // Machines leave bare earth behind them.
  for (const i of [...shaped, ...felled]) {
    w.tree[i] = 0;
    w.touch(i);
  }
  const fuel = w.divine ? 0 : Math.round((up + down) * DIG_FUEL);
  c.money -= fuel;
  const said = [
    up + down >= 1 ? `${Math.round(down)} m³ creusés, ${Math.round(up)} m³ remblayés` : '',
    ...done,
    razed ? (razed > 1 ? `${razed} bâtiments démolis` : 'un bâtiment démoli') : '',
    hurt ? (hurt > 1 ? `${hurt} bâtiments abîmés` : 'un bâtiment abîmé') : '',
    out ? (out > 1 ? `${out} tronçons de rue arrachés` : 'un tronçon de rue arraché') : '',
    !out && torn ? 'chaussée à refaire' : '',
    felled.length ? 'terrain déboisé' : '',
  ].filter(Boolean);
  return ok(`Chantier relevé : ${said.join(', ') || 'terrain remanié'}`, cost + fuel);
}
/** New streets the paver laid, where a street may stand and where it leads somewhere: [cell of the map, percent rolled]. */
function laid(w: World, c: City, q: Extract<Command, { k: 'earth' }>, own: (n: number) => number): [number, number][] {
  if (!q.s?.length) return [];
  const kept = staked(w, c),
    fit = new Map<number, number>();
  for (const [n, share] of q.s) {
    const i = own(n);
    if (i < 0 || w.road[i] || w.at[i] || w.rail[i] || w.wall[i] || w.span[i] || w.isWater(i) || kept.has(i)) continue;
    fit.set(i, share);
  }
  // From the streets of the town outwards: a strip of tarmac in the middle of a field is no street.
  const beside = (i: number) =>
      [1, -1, MAP, -MAP].filter((d) => Math.abs(((i + d) % MAP) - (i % MAP)) < 2).map((d) => i + d),
    reached = new Set<number>(),
    todo = [...fit.keys()].filter((i) => beside(i).some((j) => w.road[j] && !w.span[j]));
  while (todo.length) {
    const i = todo.pop()!;
    if (reached.has(i)) continue;
    reached.add(i);
    for (const j of beside(i)) if (fit.has(j)) todo.push(j);
  }
  return [...fit].filter(([i]) => reached.has(i));
}
/** Work that was waiting for a machine: grass, rubble, building sites. Says what was done. */
function chores(w: World, c: City, q: Extract<Command, { k: 'earth' }>, own: (n: number) => number): string[] {
  const said: string[] = [],
    cut = (q.l ?? []).map(own).filter((i) => i >= 0 && mown(w, i));
  if (cut.length) said.push(cut.length > 1 ? `${cut.length} pelouses tondues` : 'une pelouse tondue');
  const within = (o: { x: number; y: number; n: number }) =>
      o.x >= q.x && o.y >= q.y && o.x + o.n <= q.x + HAND_SITE && o.y + o.n <= q.y + HAND_SITE,
    mine = (o: { x: number; y: number }) => own((o.y - q.y) * HAND_SITE + o.x - q.x) >= 0;
  let heaps = 0;
  for (const id of new Set(q.c ?? [])) {
    const r = w.ruins.find((k) => k.i === id);
    if (!r || !within(r) || !mine(r)) continue;
    salvage(w, c, r);
    heaps++;
  }
  if (heaps) said.push(heaps > 1 ? `${heaps} tas de gravats évacués` : 'gravats évacués');
  for (const [id, dug, loads] of q.u ?? []) {
    const b = w.buildings.get(id);
    if (!b || b.city !== c.id || !within(b)) continue;
    const hours = helped(w, b, dug, loads);
    if (hours > 0) said.push(`chantier avancé de ${hours.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h`);
  }
  return said;
}

/** What one does in a place, when dropped at its door. */
const doing = (w: World, b: Building, job: boolean): Act => {
  if (job) return 'work';
  if (b.type === 'com') return 'shop';
  if (b.type === 'temple') return 'worship';
  if (b.type === 'clinic' || b.type === 'hospital') return 'clinic';
  if (b.type === 'res') return 'social';
  return ['leisure', 'marvel'].includes(BUILDINGS[b.type].cat) || isGreen(b.type)
    ? 'leisure'
    : w.rng.chance(0.5)
      ? 'leisure'
      : 'social';
};
/** Farthest door someone walks to once out of the car. */
const DOOR = 7;
/** Gives a resident their life back where the player left them: they push the nearest door and go on with their day. */
export function release(w: World, p: Player, q: Extract<Command, { k: 'leave' }>): Result {
  const a = w.agents.get(q.id);
  if (!a) return no('Cette personne n’est plus là');
  if (p.mode !== 'god' && a.city !== (p.city >= 0 ? p.city : p.home))
    return no('Cette personne vit dans une autre ville');
  if (a.jail) return no('Cette personne est en prison');
  let best: Building | null = null,
    bd = Infinity;
  for (let y = -DOOR; y <= DOOR; y++)
    for (let x = -DOOR; x <= DOOR; x++) {
      if (!inMap(q.x + x, q.y + y)) continue;
      const b = w.buildings.get(w.at[idx(q.x + x, q.y + y)]),
        d = Math.hypot(x, y);
      if (b && b.road >= 0 && !b.dead && b.ready <= w.tick && d < bd) {
        bd = d;
        best = b;
      }
    }
  if (!best) return no('Aucune porte à proximité : rapprochez-vous de la ville');
  const home = best.id === a.home,
    job = best.id === a.job && a.workDay !== w.cal.day;
  w.trips.delete(a.id);
  a.at = best.id;
  a.act = home ? 'home' : doing(w, best, job);
  a.since = w.tick;
  w.wake(a, w.tick + (job ? 7 : 2) * TICKS_PER_HOUR);
  return ok(
    home ? `${w.name(a)} rentre à la maison` : `${w.name(a)} descend : ${BUILDINGS[best.type].name.toLowerCase()}`,
  );
}

/**
 * Help for the eye while building: where a plot fits, what is in the way, what it will reach. These are hints, computed
 * from what the client already knows. The server alone decides, with the same words.
 */
import {
  type BType,
  BUILDINGS,
  type BuildingDTO,
  buyable,
  cx,
  cy,
  digs,
  fallsOf,
  forecourt,
  groundBill,
  groundIssue,
  groundwork,
  harbourAt,
  headIssue,
  headrace,
  IN_BED,
  idx,
  inMap,
  isGreen,
  isHarbour,
  MAP,
  NETS,
  NUISANCE,
  OFFSHORE,
  outlookIssue,
  PICKY,
  REMOTE,
  riverbed,
  riverRun,
  STEP_M,
  STEP_M3,
  STROLL_IN,
  skiIssue,
  slopeMax,
  TOO_FAR,
  TRACK_REACH,
  taken,
  trailIssue,
  unfit,
  WATER,
} from '@mandat/shared';
import { isGod, myCity, S } from '../state.ts';

const N = MAP * MAP;
export interface Verdict {
  /** '' when the plot fits. */
  why: string;
  bad: Set<number>;
}
export const plot = (x: number, y: number, n: number) => {
  const l: number[] = [];
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) if (inMap(x + a, y + b)) l.push(idx(x + a, y + b));
  return l;
};
/** Cells all around a plot, without the corners. */
function* rim(x: number, y: number, n: number) {
  for (let k = 0; k < n; k++)
    for (const [a, b] of [
      [x + k, y - 1],
      [x + k, y + n],
      [x - 1, y + k],
      [x + n, y + k],
    ])
      if (inMap(a, b)) yield idx(a, b);
}
const busy = (i: number) => S.at[i] || S.road[i] || S.rail[i] || taken(S.span[i]) || S.wall[i];
/** The known deposit this building would work on. */
function vein(t: BType, x: number, y: number) {
  const m = (BUILDINGS[t].size - 1) / 2;
  return myCity()?.mine?.industry.veins.find(
    (v) => v.part > 0 && digs(t, v.k, v.sea) && Math.hypot(v.x - x - m, v.y - y - m) <= v.r,
  );
}
/** Is there a street a few steps away over free ground? The same walk as `strollFrom` on the server. */
function walkable(from: number[]): boolean {
  const seen = new Set(from);
  let edge = from;
  for (let d = 0; d < STROLL_IN && edge.length; d++) {
    const next: number[] = [];
    for (const i of edge)
      for (const j of rim(cx(i), cy(i), 1)) {
        if (seen.has(j)) continue;
        seen.add(j);
        if (S.road[j] && S.road[j] < 3) return true;
        const at = S.at[j] && S.buildings.get(S.at[j]);
        if (S.road[j] || S.wall[j] || S.rail[j] || S.h[j] < WATER || (at && !isGreen(at.type))) continue;
        next.push(j);
      }
    edge = next;
  }
  return false;
}
let river = new Set<number>(),
  read: unknown;
/** Cells of the rivers, read again when a stream has moved. */
function bed() {
  if (read !== S.places) [read, river] = [S.places, riverbed(S.places, S.h)];
  return river;
}
/** Can this building stand here, and if not, why? `rough`: thousands of places at a glance, without the earthworks. */
export function verdict(t: BType, x: number, y: number, rough = false): Verdict {
  const d = BUILDINGS[t],
    n = d.size,
    god = isGod(),
    me = (S.me?.city ?? -1) + 1,
    l = plot(x, y, n),
    bad = new Set<number>(),
    say = (why: string): Verdict => ({ why, bad });
  if (l.length < n * n) return say('Hors de la carte');
  const mark = (f: (i: number) => unknown) => {
    for (const i of l) if (f(i)) bad.add(i);
    return bad.size > 0;
  };
  const afloat = t === 'rig';
  const more = new Set(buyable(S.owner, S.road, l, me));
  if (mark((i) => S.owner[i] !== me && !((god || afloat) && !S.owner[i]) && !more.has(i)))
    return say(
      l.some((i) => S.owner[i] && S.owner[i] !== me)
        ? 'Cette terre est à une autre ville'
        : 'Trop loin de votre territoire : construisez à sa limite, il s’agrandira',
    );
  if (afloat && mark((i) => S.h[i] >= WATER)) return say('Se pose entièrement sur l’eau');
  // A harbour is partly won over the water.
  const quay = isHarbour(t);
  if (!afloat && !quay && mark((i) => S.h[i] < WATER)) return say('Impossible sur l’eau');
  if (mark(busy)) return say('Emplacement occupé');
  if (!afloat && !quay && mark((i) => bed().has(i))) return say(IN_BED);
  const v = vein(t, x, y);
  if ((t === 'well' || afloat) && !v && !god) return say('Aucun gisement de pétrole ou de gaz connu ici');
  if (afloat) {
    const port = [...S.buildings.values()].some(
      (b) => b.type === 'port' && b.city === me - 1 && Math.hypot(b.x - x, b.y - y) <= OFFSHORE,
    );
    return say(port || god ? '' : `Il faut un port à moins de ${OFFSHORE} cases`);
  }
  let lo = 99,
    hi = 0;
  for (const i of l) {
    lo = Math.min(lo, S.h[i]);
    hi = Math.max(hi, S.h[i]);
  }
  if (quay) {
    const { why } = wharf(t, x, y);
    if (why) return say(why);
  } else if (rough ? hi - lo > slopeMax(n) : !god) {
    const why = rough ? 'Trop raide' : unfit(earthworks(x, y, n), n, t);
    if (why) return say(why);
  }
  if (d.minH && hi < d.minH && !v)
    return say(
      t === 'mine'
        ? 'Il faut un gisement connu, ou une colline à creuser'
        : 'Il faut un affleurement de roche, ou une montagne',
    );
  let road = false,
    line = false,
    shore = false;
  for (const i of rim(x, y, n)) {
    if (S.road[i]) road = true;
    if (S.net[i] & (d.water > 0 ? NETS.water.bit : NETS.power.bit)) line = true;
    if (S.h[i] < WATER) shore = true;
  }
  if (d.shore && !shore) return say('Doit toucher l’eau');
  if (!road && !god && isGreen(t)) return say(walkable(l) ? '' : TOO_FAR);
  if (!road && !god) {
    if (!REMOTE.has(t)) return say('Doit toucher une route');
    if (!line) return say(`Doit toucher une route ou une ${d.water > 0 ? 'canalisation' : 'ligne électrique'}`);
  }
  if (PICKY.has(t)) {
    const wrong = groundIssue(
      { places: S.places, height: S.h, home: (i) => S.buildings.get(S.at[i])?.type === 'res' },
      t,
      x,
      y,
      n,
      [...S.buildings.values()].filter((b) => b.type === t && b.st !== 2),
    );
    if (wrong) return say(wrong);
  }
  if (t === 'mill')
    return say(
      headIssue(
        S.places,
        S.h,
        x,
        y,
        [...S.buildings.values()].filter((b) => b.type === t && b.st !== 2),
      ),
    );
  if (t === 'lookout') return say(outlookIssue(fallsOf(S.places, S.h), x, y, n));
  if (t === 'trail')
    return say(
      trailIssue({ height: S.h, tree: S.tree, places: S.places, busy: (i) => !!busy(i) || S.h[i] < WATER }, x, y, n),
    );
  if (t === 'ski') return say(skiIssue(S.h, (i) => !!busy(i) || S.h[i] < WATER, x, y, n));
  if (t === 'lumber') {
    let trees = 0;
    for (let b = -9; b <= 9 + n; b++)
      for (let a = -9; a <= 9 + n; a++) if (inMap(x + a, y + b) && S.tree[idx(x + a, y + b)] > 1) trees++;
    if (trees < 12) return say('Il faut une vraie forêt à moins de 9 cases');
  }
  return say('');
}
const earthworks = (x: number, y: number, n: number) =>
  groundwork({ height: S.h, road: S.road, rail: S.rail, at: S.at }, x, y, n);
/** What levelling the ground adds to the price, and what it is made of. Empty where the ground is ready. */
export function levelled(t: BType, x: number, y: number): string {
  const n = BUILDINGS[t].size;
  if (t === 'rig' || isHarbour(t)) return '';
  const g = earthworks(x, y, n),
    { cost } = groundBill(g, myCity()?.mine?.soil ?? 0),
    wall = Math.round(g.wall * STEP_M);
  if (!cost) return '';
  const earth = `${(Math.ceil(((g.up + g.down) * STEP_M3) / 100) * 100).toLocaleString('fr-FR')} m³`;
  const price = cost.toLocaleString('fr-FR');
  return wall > 1
    ? `Terrassement de ${earth} et mur de soutènement de ${wall} m : ${price} € en plus`
    : `Terrassement de ${earth} : ${price} € en plus`;
}
/** What a plant would bring there, in an ordinary season. */
export function gives(t: BType, at: number): string {
  const d = BUILDINGS[t];
  if (t === 'mill') {
    const r = headrace(S.places, S.h, cx(at), cy(at));
    return r ? `Chute de ${r.drop} m : environ ${r.mw} kW${r.lake ? ', même en été' : ', moins en été'}` : '';
  }
  if (t === 'hydro') {
    const r = riverRun(S.places, S.h, cx(at), cy(at), d.size);
    return r ? `Débit de la rivière : environ ${r.kw} kW` : '';
  }
  return d.power > 0 ? `Jusqu’à ${d.power} kW` : d.water > 0 ? `Jusqu’à ${d.water} m³ d’eau` : '';
}
/** The street laid with the building so that it runs past its gate, without the cells that are one already. */
export function lane(t: BType, x: number, y: number): number[] {
  const me = (S.me?.city ?? -1) + 1,
    free = (i: number) => S.owner[i] === me && !busy(i) && !S.span[i] && S.h[i] >= WATER;
  return forecourt(t, S.road, x, y, free).flatMap(([from, to]) => {
    const step = Math.sign(cx(to) - cx(from)) + Math.sign(cy(to) - cy(from)) * MAP,
      out: number[] = [];
    for (let i = from; i !== to; ) out.push((i += step));
    return out;
  });
}
/** Homes that will curse the mayor for this building, and the ground it spoils. */
export function bother(t: BType, spot: number): { cells: [number, number][]; homes: number } {
  const d = NUISANCE[t],
    cells: [number, number][] = [],
    homes = new Set<number>();
  if (!d) return { cells, homes: 0 };
  const m = (BUILDINGS[t].size - 1) >> 1,
    R = d.r + m;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      const D = Math.hypot(x, y),
        [a, b] = [cx(spot) + m + x, cy(spot) + m + y];
      if (D > R || !inMap(a, b)) continue;
      const i = idx(a, b),
        q = S.buildings.get(S.at[i]);
      cells.push([i, 1 - D / (R + 1)]);
      if (q?.type === 'res') homes.add(q.id);
    }
  return { cells, homes: homes.size };
}
/** On which side a harbour placed here would have its quay, or why it cannot have any. */
export const wharf = (t: BType, x: number, y: number) =>
  harbourAt(S.h, S.road, (i) => (S.h[i] < WATER ? !S.at[i] && !S.road[i] : !busy(i)), x, y, BUILDINGS[t].size);
/** Every cell covered by at least one good plot: 2. Free land where the plot does not fit: 1. */
export function spots(t: BType): Uint8Array {
  const n = BUILDINGS[t].size,
    out = new Uint8Array(N),
    me = (S.me?.city ?? -1) + 1,
    god = isGod();
  // Free land counts at the edge of the town and along the streets that leave it: building there buys it.
  const edge = new Uint8Array(N);
  for (let i = 0; i < N; i++)
    if (S.owner[i] === me || (S.road[i] && !S.owner[i]))
      for (let y = -n; y <= n; y++)
        for (let x = -n; x <= n; x++) if (inMap(cx(i) + x, cy(i) + y)) edge[idx(cx(i) + x, cy(i) + y)] = 1;
  for (let i = 0; i < N; i++)
    if ((S.owner[i] === me || (!S.owner[i] && (god || edge[i]))) && !busy(i) && (S.h[i] >= WATER || isHarbour(t)))
      out[i] = 1;
    else if (t === 'rig' && !S.owner[i] && !busy(i) && S.h[i] < WATER) out[i] = 1;
  const good: number[] = [];
  for (let i = 0; i < N; i++) {
    if (!out[i] || (n > 1 && !out[i + n - 1]) || i % MAP > MAP - n || i >= N - (n - 1) * MAP) continue;
    if (!verdict(t, cx(i), cy(i), true).why) good.push(i);
  }
  for (const i of good) for (const j of plot(cx(i), cy(i), n)) out[j] = 2;
  return out;
}
/** Land worth zoning: 2 where a street or a dirt track laid by the builders can lead, 1 where nobody will ever go. */
export function served(): Uint8Array {
  const out = new Uint8Array(N),
    me = (S.me?.city ?? -1) + 1;
  let edge: number[] = [];
  for (let i = 0; i < N; i++) {
    // Free land counts too: zoning it buys it.
    if ((S.owner[i] && S.owner[i] !== me) || busy(i) || S.h[i] < WATER) continue;
    out[i] = 1;
    for (const j of rim(cx(i), cy(i), 1))
      if (S.road[j] && out[i] < 2) {
        out[i] = 2;
        edge.push(i);
      }
  }
  // Same reach as in the simulation, see `way` in lots.ts.
  for (let d = 1; d < TRACK_REACH && edge.length; d++) {
    const next: number[] = [];
    for (const i of edge)
      for (const j of rim(cx(i), cy(i), 1))
        if (out[j] === 1) {
          out[j] = 2;
          next.push(j);
        }
    edge = next;
  }
  return out;
}
/** Top-left corner of a plot whose middle is under the pointer, pulled towards the nearest place where it fits. */
export function anchor(t: BType, at: number, snap = 2): number {
  const n = BUILDINGS[t].size,
    fit = (v: number) => Math.min(MAP - n, Math.max(0, v)),
    x = fit(cx(at) - ((n - 1) >> 1)),
    y = fit(cy(at) - ((n - 1) >> 1));
  if (!verdict(t, x, y).why) return idx(x, y);
  let best = idx(x, y),
    bd = 99;
  for (let b = -snap; b <= snap; b++)
    for (let a = -snap; a <= snap; a++) {
      const d = Math.hypot(a, b);
      if (d >= bd || !inMap(x + a, y + b) || verdict(t, x + a, y + b, true).why) continue;
      bd = d;
      best = idx(x + a, y + b);
    }
  return best;
}
/** What a service will reach: buildings standing within its radius. */
export function within(t: BType, at: number): BuildingDTO[] {
  const d = BUILDINGS[t],
    R = d.radius ?? 0;
  if (!R) return [];
  const X = cx(at) + d.size / 2,
    Y = cy(at) + d.size / 2;
  return [...S.buildings.values()].filter((b) => Math.hypot(b.x + b.n / 2 - X, b.y + b.n / 2 - Y) <= R);
}

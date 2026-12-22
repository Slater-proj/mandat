/**
 * Autonomous mayor: runs neighbouring cities, and acts as the deputy when the player is away.
 * It sees the same data as the player and acts through the same commands.
 */
import {
  type BType,
  BUILDINGS,
  CELLS,
  COST,
  cx,
  cy,
  idx,
  inMap,
  isTunable,
  MAP,
  POLICIES,
  WATER,
} from '@mandat/shared';
import { annex, apply, siteIssue } from './commands.ts';
import { rel } from './crises.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { atWar, military } from './war.ts';
import type { City, Persona, World } from './world.ts';

interface Plan {
  persona: Persona;
  reserve: number;
  taxes: boolean;
  policies: boolean /** May sign alliances and wars. */;
  military?: boolean;
}
const has = (w: World, c: City, t: BType) => w.of(c.id, t).length;

export function govern(w: World, c: City, plan: Plan) {
  const { persona: p } = plan,
    r = w.rng;
  // A less competent ruler lets days slip by.
  if (!r.chance((0.45 + p.skill / 180) * (c.player ? 1 : Math.min(1.4, w.opts.rivals)))) return;
  if (!c.linked && !connect(w, c)) return;
  military(w, c, p, (t) => place(w, c, t, plan), !!plan.military);
  // Plants still under construction count: no point in ordering the same one every morning.
  const coming = (u: 'power' | 'water') => {
    let s = 0;
    for (const b of w.buildings.values())
      if (b.city === c.id && b.ready > w.tick) s += Math.max(0, BUILDINGS[b.type][u]) * (b.type === 'wind' ? 0.8 : 1);
    return s;
  };
  if (c.power[0] + coming('power') < c.power[1] * 1.25 + 45) {
    const t: BType =
      knows(c, 'fusion') && c.money > 45000
        ? 'fusion'
        : p.eco > 15
          ? c.money > 14000 && r.chance(0.5)
            ? 'solar'
            : 'wind'
          : c.money > 10500
            ? 'coal'
            : 'wind';
    place(w, c, t, plan);
  }
  if (c.water[0] + coming('water') < c.water[1] * 1.25 + 30) place(w, c, 'water', plan);
  const n = (t: BType) => has(w, c, t),
    P = c.pop,
    want: [BType, number][] = [
      ['clinic', P / 260 + (P > 45 ? 0.5 : 0)],
      ['school', c.kids / 85 + (P > 55 ? 0.5 : 0)],
      ['fire', P / 420 + (P > 75 ? 0.5 : 0)],
      ['police', P / 300 + (P > 70 ? 0.5 : 0) + c.crime / 60 + p.security / 160],
      ['park', P / 70 + p.eco / 60],
      ['culture', P / 420 + (P > 110 ? 0.4 : 0)],
      ['temple', P / 500 + (P > 90 ? 0.3 : 0) + p.tradition / 200],
      ['bus', P / 480 + (P > 160 ? 0.3 : 0) + p.eco / 250],
      ['prison', P > 320 ? 0.7 + (c.prisoners + c.crime) / 60 : 0],
      ['univ', P > 260 ? 0.6 + P / 1500 : 0],
      ['stadium', P > 240 ? 0.6 + P / 1400 : 0],
      ['mine', P > 160 ? 1.2 - p.eco / 120 : 0],
      ['port', P > 200 ? 1.2 : 0],
      ['airport', P > 480 ? 1.1 : 0],
      ['farm', P > 55 ? P / 260 + 0.45 : 0],
      ['dump', P > 100 ? Math.max(P / 480 + 0.4, n('dump') + clamp(c.waste / P - 1.2, 0, 1)) : 0],
      ['lumber', P > 90 ? 1.1 - p.eco / 200 : 0],
      ['quarry', P > 160 ? 1.05 - p.eco / 200 : 0],
      ['market', P > 180 ? P / 900 + 0.4 : 0],
      ['depot', P > 260 ? 0.8 : 0],
      ['hospital', P > 420 ? 0.5 + P / 1600 : 0],
      ['courthouse', P > 340 ? 0.5 + c.crime / 80 + p.honest / 400 : 0],
      ['rescue', P > 300 ? 0.55 + p.eco / 300 + (w.flames.size ? 0.4 : 0) : 0],
      ['reserve', P > 200 && p.eco > 10 ? 0.8 : 0],
      ['recycler', knows(c, 'sorting') && P > 500 ? 0.9 : 0],
      ['vfarm', knows(c, 'vertical') && P > 500 ? 0.8 : 0],
    ];
  // Experience: a facility that made people happy here is requested earlier next time.
  for (const q of want) q[1] *= c.lessons[q[0]] ?? 1;
  want.sort((a, b) => n(a[0]) - a[1] - (n(b[0]) - b[1]));
  for (const [t, q] of want)
    if (
      q - n(t) >= 0.5 &&
      (BUILDINGS[t].cat === 'economy' || t === 'prison' || t === 'univ') &&
      c.money > 2500 &&
      c.money <= BUILDINGS[t].cost + plan.reserve &&
      w.rng.chance(0.6)
    )
      break; // saving for a large profitable project
    else if (q - n(t) >= 0.5 && c.money > BUILDINGS[t].cost + plan.reserve && net(c) > BUILDINGS[t].upkeep * 0.6 - 60) {
      place(w, c, t, plan);
      break;
    }
  if (r.chance(0.08)) tuneBuildings(w, c, p);
  // Extend the city when lots run short.
  const lots = [0, 0, 0];
  for (let i = 0; i < CELLS; i++) if (w.owner[i] === c.id + 1 && w.zone[i] && !w.at[i]) lots[w.zone[i] - 1]++;
  const need = lots.map((l, z) => (c.demand[z] > 4 ? c.demand[z] / 18 + 2 - l : -5)),
    z = need.indexOf(Math.max(...need));
  if (need[z] > 0 && c.money > 1800 + plan.reserve) expand(w, c, z);
  if (plan.taxes) {
    const t = { ...c.taxes },
      flow = net(c);
    if (flow < 0 && c.money < 12000) {
      t.income = Math.min(15, t.income + 0.5);
      t.property = Math.min(14, t.property + 0.5);
      t.business = Math.min(13, t.business + 0.25);
    } else if (c.money > 45000 && flow > 400) {
      t.income = Math.max(5 + Math.max(0, p.social / 40), t.income - 0.5);
      t.business = Math.max(6, t.business - 0.25);
    }
    if (t.income !== c.taxes.income || t.business !== c.taxes.business) apply(w, c, { k: 'tax', ...t });
  }
  if (plan.policies && r.chance(0.05) && P > 80) {
    const l = Object.entries(POLICIES)
      .map(([id, d]) => {
        let s = 0;
        for (const k in d.vec)
          s += ((d.vec as Record<string, number>)[k] * (p as unknown as Record<string, number>)[k]) / 100;
        if (id === 'rentCap' || id === 'socialHousing') s += (c.realty.index - 1.2) * 14;
        if (id === 'minWage' || id === 'wealthTax') s += (c.gini - 0.5) * 60;
        if (id === 'injection') s += c.society.addicts * 1.2;
        if (id === 'snowplows' && w.cal.season === 0) s += 14;
        if (id === 'firebans' && w.flames.size) s += 12;
        if (id === 'antimafia') s += (c.mafia.power * p.honest) / 90;
        if (id === 'mediators') s += c.gangs.length * 9;
        return [id, s] as [string, number];
      })
      .sort((a, b) => b[1] - a[1]);
    const add = l.find(([id, s]) => s > 14 && !c.policies.includes(id));
    const bad = l.find(([id, s]) => s < -8 && c.policies.includes(id));
    if (bad) {
      apply(w, c, { k: 'policy', id: bad[0], on: false });
    } else if (add && c.policies.length < 4 && net(c) > 150) {
      apply(w, c, { k: 'policy', id: add[0], on: true });
      w.say(c.id, 'politics', `${c.name} adopte : ${POLICIES[add[0]].name}`);
    }
    if (r.chance(0.04)) {
      // A mayor only changes the rules if they clash with their convictions: the city keeps a unity of style.
      const like =
        knows(c, 'materials') && p.tradition < 10
          ? [5]
          : p.tradition > 25
            ? [0, 1, 2]
            : p.eco > 25
              ? [3]
              : p.tradition < -15
                ? [4, 5]
                : [0, 1, 2, 3, 4];
      c.plu = {
        style: like.includes(c.plu.style) ? c.plu.style : r.pick(like),
        height: p.tradition > 45 ? 2 : 3,
        green: p.eco > 25 ? 2 : p.liberty > 30 ? 0 : 1,
      };
    }
    if (r.chance(0.12))
      c.school =
        p.tradition > 30
          ? 'discipline'
          : p.social > 30
            ? 'civics'
            : p.liberty > 30
              ? 'science'
              : r.pick(['balanced', 'trades', 'arts']);
  }
  for (const k of w.contracts)
    if (k.winner < 0 && !(c.id in k.bids) && c.money > 6000 + plan.reserve && r.chance(0.5))
      apply(w, c, {
        k: 'bid',
        id: k.id,
        subsidy: Math.round(Math.min(k.reward * k.days * r.range(0.05, 0.3), c.money * 0.15)),
      });
  if (r.chance(0.02)) {
    const o = r.pick(w.cities.filter((q) => q.id !== c.id && q.founded));
    if (o) {
      const near = Math.hypot(o.x - c.x, o.y - c.y) < 70;
      rel(w, c, o.id, r.range(-7, near ? 5 : 8));
    }
  }
}
/** Runs public buildings according to convictions and to the state of the treasury. */
function tuneBuildings(w: World, c: City, p: Persona) {
  const l = [...w.buildings.values()].filter((b) => b.city === c.id && !b.dead && isTunable(b.type));
  if (!l.length) return;
  const b = w.rng.pick(l),
    fund = c.money < 2000 ? 0 : c.money > 40000 && p.social > 10 ? 2 : 1;
  let mode = b.mode;
  if (b.type === 'police') mode = p.security > 40 ? 2 : p.liberty > 20 ? 1 : 0;
  else if (b.type === 'coal') mode = p.eco > 20 && c.money > 15000 ? 2 : 0;
  else if (b.type === 'clinic')
    mode = c.society.addicts > 12 && l.filter((q) => q.type === 'clinic').length > 1 ? 2 : p.social > 45 ? 1 : 0;
  else if (b.type === 'prison') mode = p.social > 15 ? 1 : 0;
  else if (b.type === 'farm') mode = p.eco > 35 ? 2 : p.eco < -35 ? 1 : 0;
  else if (b.type === 'lumber') mode = p.eco > 45 ? 2 : 0;
  else if (b.type === 'univ') mode = p.tradition < 0 ? 1 : 0;
  if (mode !== b.mode || fund !== b.fund) apply(w, c, { k: 'tune', id: b.id, mode, fund });
}
const net = (c: City) =>
  Object.values(c.income).reduce((a, b) => a + b, 0) - Object.values(c.expense).reduce((a, b) => a + b, 0);

/** Connects the city to the map edge by the cheapest path (bucketed Dijkstra). */
export function connect(w: World, c: City): boolean {
  if (atWar(w, c.id) && w.rng.chance(0.7)) return false;
  const start: number[] = [];
  for (let i = 0; i < CELLS; i++) if (w.road[i] && w.owner[i] === c.id + 1) start.push(i);
  if (!start.length) return false;
  const dist = new Float64Array(CELLS).fill(1e9),
    prev = new Int32Array(CELLS).fill(-1),
    B: number[][] = [[]];
  let end = -1;
  for (const s of start) {
    dist[s] = 0;
    B[0].push(s);
  }
  out: for (let d = 0; d < B.length; d++)
    for (const i of B[d] ?? []) {
      if (dist[i] < d) continue;
      const x = cx(i),
        y = cy(i);
      if (x === 0 || y === 0 || x === MAP - 1 || y === MAP - 1) {
        end = i;
        break out;
      }
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const j = idx(x + a, y + b);
        if (w.at[j] || (w.owner[j] && w.owner[j] !== c.id + 1 && !w.road[j])) continue;
        const turn = prev[i] >= 0 && i - prev[i] !== j - i ? 2 : 0,
          k = d + (w.road[j] ? 1 : w.isWater(j) ? 22 : 4 + Math.abs(w.height[j] - w.height[i]) * 5) + turn;
        if (k < dist[j]) {
          dist[j] = k;
          prev[j] = i;
          (B[k] ??= []).push(j);
        }
      }
    }
  if (end < 0) return false;
  const path: number[] = [];
  for (let i = end; i >= 0; i = prev[i]) if (!w.road[i]) path.push(i);
  const cost = path.reduce((s, i) => s + (w.isWater(i) ? COST.bridge : COST.avenue), 0);
  if (c.money < cost * 0.7) return false;
  c.money -= cost;
  for (const i of path) w.setRoad(i, 2);
  w.say(c.id, 'region', `${c.name} ouvre sa route vers l’extérieur`, { big: true });
  return true;
}

/** Finds the best free spot along a connected road. */
export function place(w: World, c: City, t: BType, plan: { reserve: number }): boolean {
  const d = BUILDINGS[t];
  if (c.money < d.cost + Math.min(plan.reserve, d.cat === 'energy' ? 0 : plan.reserve)) return false;
  const comp = w.roads.components(),
    hall = w.of(c.id, 'hall')[0],
    main = hall?.road >= 0 ? comp[hall.road] : 0,
    dirty = d.pollution > 2.5 || t === 'farm' || t === 'lumber' || t === 'depot',
    lay = d.service ? w.cover[d.service] : null,
    R = 46;
  let best = -1e9,
    bx = -1,
    by = -1;
  for (let y = Math.max(0, c.y - R); y < Math.min(MAP - 1, c.y + R); y++)
    for (let x = Math.max(0, c.x - R); x < Math.min(MAP - 1, c.x + R); x++) {
      if (w.owner[idx(x, y)] !== c.id + 1) continue;
      const f = w.footprint(x, y, d.size);
      if (f.some((i) => w.owner[i] !== c.id + 1 || w.at[i] || w.road[i] || w.wall[i] || w.height[i] < WATER)) continue;
      if ((d.shore || d.minH || t === 'lumber') && siteIssue(w, c, t, x, y)) continue;
      const h = f.map((i) => w.height[i]);
      if (Math.max(...h) - Math.min(...h) > 2) continue;
      const rd = w.roadBeside(x, y, d.size);
      if (rd < 0 || comp[rd] !== main) continue;
      const dist = Math.hypot(x - c.x, y - c.y);
      let s =
        d.cat === 'defense' && t !== 'bunker' && t !== 'sam'
          ? -Math.abs(dist - 14)
          : dirty
            ? Math.min(dist, 24) * 2.4
            : d.cat === 'energy'
              ? Math.min(dist, 14)
              : -dist * (lay ? 0.7 : 1);
      if (lay) s -= lay[idx(x, y)] * 0.55;
      s -= f.filter((i) => w.zone[i]).length * 6;
      s += w.rng.range(0, 6);
      if (s > best) {
        best = s;
        bx = x;
        by = y;
      }
    }
  if (bx < 0 && (d.shore || d.minH || t === 'lumber')) {
    c.lessons[t] = 0.6;
    return false;
  }
  if (bx < 0) {
    expand(w, c, dirty ? 2 : 0, true);
    return false;
  }
  return apply(w, c, { k: 'build', type: t, x: bx, y: by }).ok;
}

/** Opens a new block: buys land, roads around it, zoning inside. */
export function expand(w: World, c: City, zone: number, blank = false): boolean {
  const { bx, by } = c.axis,
    comp = w.roads.components(),
    hall = w.of(c.id, 'hall')[0],
    main = hall?.road >= 0 ? comp[hall.road] : 0,
    r = w.rng;
  let best = -1e9,
    bi = 0,
    bj = 0,
    ok = false;
  const N = 9;
  for (let j = -N * 2; j <= N * 2; j++)
    for (let i = -N; i <= N; i++) {
      const x0 = c.x + i * bx,
        y0 = c.y + j * by,
        x1 = x0 + bx,
        y1 = y0 + by;
      if (!inMap(x0, y0) || !inMap(x1, y1)) continue;
      let free = 0,
        touch = 0,
        bad = 0,
        newRoad = 0;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const q = idx(x, y),
            o = w.owner[q];
          if (o && o !== c.id + 1) {
            bad = 9;
            break;
          }
          if (x === x0 || x === x1 || y === y0 || y === y1) {
            if (w.road[q]) {
              if (comp[q] === main) touch++;
            } else {
              newRoad++;
              if (w.isWater(q)) bad++;
              if (w.at[q] || w.wall[q]) bad += 3;
            }
          } else if (!w.road[q] && !w.at[q] && !w.zone[q] && !w.isWater(q)) free++;
        }
      const tot = (bx - 1) * (by - 1);
      if (bad > 3 || !touch || free < tot * 0.55 || newRoad === 0) continue;
      const d = Math.hypot((i + 0.5) * bx, (j + 0.5) * by),
        pol = w.pollution[idx(x0 + 1, y0 + 1)];
      const s =
        -d +
        free * 0.35 -
        bad * 2 +
        (zone === 0 ? -pol * 0.5 : zone === 1 ? -d * 0.25 : d * 0.55 + pol * 0.4) +
        r.range(0, 5);
      if (s > best) {
        best = s;
        bi = i;
        bj = j;
        ok = true;
      }
    }
  if (!ok) return false;
  const x0 = c.x + bi * bx,
    y0 = c.y + bj * by,
    x1 = x0 + bx,
    y1 = y0 + by,
    land: number[] = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) if (w.owner[idx(x, y)] !== c.id + 1) land.push(idx(x, y));
  if (land.length && !annex(w, c, land).ok) return false;
  for (const [a, b, e, f] of [
    [x0, y0, x1, y0],
    [x0, y1, x1, y1],
    [x0, y0, x0, y1],
    [x1, y0, x1, y1],
  ])
    apply(w, c, {
      k: 'road',
      level: (bi === 0 && a === e && a === c.x) || (b === f && b === c.y) ? 2 : 1,
      x0: a,
      y0: b,
      x1: e,
      y1: f,
    });
  if (!blank) {
    apply(w, c, { k: 'zone', zone: zone + 1, x0: x0 + 1, y0: y0 + 1, x1: x1 - 1, y1: y1 - 1 });
    // Shops on the street side, homes behind: lively districts rather than dead zones.
    if (zone === 1) apply(w, c, { k: 'zone', zone: 1, x0: x0 + 1, y0: y0 + 2, x1: x1 - 1, y1: y1 - 1 });
    // Garden city: a planted court at the heart of the block.
    if (zone === 0 && c.plu.green === 2 && by > 3)
      for (let x = x0 + 2; x < x1 - 1; x++) {
        const q = idx(x, y0 + 2);
        if (!w.at[q] && w.zone[q]) {
          w.zone[q] = 0;
          w.tree[q] = r.int(1, 3);
          w.touch(q);
        }
      }
    // A corner reserved for facilities, for mixed districts.
    if (zone === 0 && r.chance(0.55))
      apply(w, c, { k: 'zone', zone: 0, x0: x1 - 2, y0: y0 + 1, x1: x1 - 1, y1: y0 + 2 });
    else if (zone === 0 && r.chance(0.5))
      apply(w, c, { k: 'zone', zone: 2, x0: x0 + 1, y0: y0 + 1, x1: x0 + 2, y1: y0 + 1 });
  }
  return true;
}
/** The deputy's plan: cautious, limited to delegated powers. */
export function deputyPlan(c: City): Plan {
  return {
    persona: {
      ...c.persona,
      honest: c.deputy.honesty,
      skill: Math.min(100, c.deputy.competence + (knows(c, 'assistant') ? 20 : 0)),
    },
    reserve: clamp(c.money * 0.25, 1500, 12000),
    taxes: c.deputy.taxes,
    policies: c.deputy.policies,
  };
}

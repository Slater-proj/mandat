/** Wars between cities: units in the field, bombing, sieges, occupation, peace. */
import {
  BASE_CAP,
  type BType,
  BUILDINGS,
  CELLS,
  cx,
  cy,
  type Goal,
  idx,
  inMap,
  MAP,
  UNITS,
  type UnitKind,
  WATER,
} from '@mandat/shared';
import { die } from './city.ts';
import { openCrisis, rel } from './crises.ts';
import { remember } from './people.ts';
import { impeach } from './politics.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { signed } from './treaties.ts';
import type { Building, City, Unit, War, World } from './world.ts';

const LAND: UnitKind[] = ['inf', 'tank', 'art'],
  isLand = (u: Unit) => LAND.includes(u.k),
  isSea = (u: Unit) => u.k === 'ship' || u.k === 'sub';
export const unitsOf = (w: World, c: number) => {
  const l: Unit[] = [];
  for (const u of w.units.values()) if (u.city === c) l.push(u);
  return l;
};
export const atWar = (w: World, a: number, b = -1) =>
  w.wars.find((k) => (k.a === a && (b < 0 || k.b === b)) || (k.b === a && (b < 0 || k.a === b)));
export const might = (w: World, c: number) =>
  unitsOf(w, c).reduce((s, u) => s + (UNITS[u.k].cost / 1000) * (0.4 + (0.6 * u.hp) / UNITS[u.k].hp), 0) +
  w.of(c, 'sam').length * 3;
const d2 = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (b: Building) => {
  const n = BUILDINGS[b.type].size / 2;
  return { x: b.x + n, y: b.y + n };
};
const cell = (u: { x: number; y: number }) =>
  idx(clamp(Math.floor(u.x), 0, MAP - 1), clamp(Math.floor(u.y), 0, MAP - 1));
const enemyOf = (k: War, c: number) => (k.a === c ? k.b : k.a),
  side = (k: War, c: number) => (k.a === c ? 0 : 1);
const hall = (w: World, c: number) => w.of(c, 'hall')[0];

// --- Recruitment ---
export function slots(w: World, c: City): Record<string, [number, number]> {
  const n = { barracks: 0, airbase: 0, navy: 0 };
  for (const u of unitsOf(w, c.id)) if (w.buildings.get(u.base)?.type !== 'hall') n[UNITS[u.k].base]++;
  return Object.fromEntries(
    (['barracks', 'airbase', 'navy'] as const).map((b) => [
      b,
      [n[b], w.of(c.id, b).filter((x) => x.on).length * BASE_CAP[b]],
    ]),
  );
}
export const unitCost = (c: City, k: UnitKind) =>
  Math.round(UNITS[k].cost * (k === 'air' && knows(c, 'drones') ? 0.7 : 1));
export function recruit(w: World, c: City, k: UnitKind): string {
  const d = UNITS[k],
    [n, max] = slots(w, c)[d.base],
    cost = unitCost(c, k);
  if (n >= max)
    return max
      ? 'Bases pleines : construisez-en une autre'
      : `Il faut d’abord : ${BUILDINGS[d.base].name.toLowerCase()} en service`;
  if (c.money < cost) return `Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`;
  const count = new Map<number, number>();
  for (const u of unitsOf(w, c.id)) count.set(u.base, (count.get(u.base) ?? 0) + 1);
  const b =
      w.of(c.id, d.base).filter((x) => x.on && (count.get(x.id) ?? 0) < BASE_CAP[d.base])[0] ?? w.of(c.id, d.base)[0],
    p = post(w, b, count.get(b.id) ?? 0, k);
  if (!p) return 'Aucun accès à l’eau';
  c.money -= cost;
  const id = w.id();
  w.units.set(id, {
    id,
    k,
    city: c.id,
    x: p.x,
    y: p.y,
    h: 0,
    hp: d.hp,
    base: b.id,
    cd: 0,
    tx: p.x,
    ty: p.y,
    mode: 'base',
  });
  return '';
}
/** Parking spot near the base; on water for the navy. */
function post(w: World, b: Building, n: number, k: UnitKind): { x: number; y: number } | null {
  if (k === 'ship' || k === 'sub') {
    const l: number[] = [];
    for (let r = 1; r < 6 && l.length < 6; r++)
      for (let y = -r; y <= r + 1; y++)
        for (let x = -r; x <= r + 1; x++)
          if (
            inMap(b.x + x, b.y + y) &&
            w.isWater(idx(b.x + x, b.y + y)) &&
            !w.road[idx(b.x + x, b.y + y)] &&
            !l.includes(idx(b.x + x, b.y + y))
          )
            l.push(idx(b.x + x, b.y + y));
    if (!l.length) return null;
    const i = l[n % l.length];
    return { x: cx(i) + 0.5, y: cy(i) + 0.5 };
  }
  return { x: b.x + 0.35 + (n % 4) * 0.44, y: b.y + (k === 'air' ? 0.6 : 1.4) + Math.floor(n / 4) * 0.35 };
}

/** Militia: volunteer citizens, raised for the length of a war and then returned to civilian life. Defending is easier than attacking. */
export const militia = (c: City, defends: boolean) => Math.min(18, Math.floor(c.pop / (defends ? 80 : 170)));
function levy(w: World, c: City, defends: boolean) {
  const H = hall(w, c.id);
  if (!H) return;
  const n = militia(c, defends);
  for (let i = 0; i < n; i++) {
    const id = w.id(),
      a = w.rng.range(0, 6.28),
      x = H.x + 1 + Math.sin(a) * 2.4,
      y = H.y + 1 + Math.cos(a) * 2.4;
    w.units.set(id, {
      id,
      k: 'inf',
      city: c.id,
      x,
      y,
      h: 0,
      hp: UNITS.inf.hp * 0.8,
      base: H.id,
      cd: 0,
      tx: x,
      ty: y,
      mode: 'base',
    });
  }
  if (n) w.say(c.id, 'war', `${n * 5} volontaires prennent les armes à ${c.name}`);
}
// --- Pathing ---
const fields = new WeakMap<World, Map<string, { t: number; f: Float32Array }>>();
/** Cost field towards a cell, shared by every unit heading there. On land: fast roads, costly water and walls. */
function field(w: World, dest: number, sea: boolean): Float32Array {
  let m = fields.get(w);
  if (!m) fields.set(w, (m = new Map()));
  const key = `${dest}${sea ? 's' : 'l'}`,
    e = m.get(key),
    now = Math.floor(w.tick / 36);
  if (e && e.t === now) return e.f;
  const f = new Float32Array(CELLS).fill(1e9),
    B: number[][] = [[dest]];
  f[dest] = 0;
  for (let d = 0; d < B.length; d++)
    for (const i of B[d] ?? []) {
      if (f[i] < d) continue;
      const x = i % MAP;
      for (const j of [x > 0 ? i - 1 : -1, x < MAP - 1 ? i + 1 : -1, i - MAP, i + MAP]) {
        if (j < 0 || j >= CELLS) continue;
        const wat = w.isWater(j);
        const k = sea
          ? wat
            ? 2
            : 1e6
          : w.road[j]
            ? 2
            : wat
              ? 18
              : w.at[j]
                ? 14
                : w.wall[j]
                  ? 16
                  : 4 + Math.abs(w.height[j] - w.height[i]) * 2;
        if (k > 1e5) continue;
        if (d + k < f[j]) {
          f[j] = d + k;
          (B[d + k] ??= []).push(j);
        }
      }
    }
  if (m.size > 40) m.clear();
  m.set(key, { t: now, f });
  return f;
}
function march(w: World, u: Unit, dest: number, speed: number) {
  const sea = isSea(u),
    f = field(w, dest, sea),
    i = cell(u),
    x = i % MAP;
  if (f[i] > 1e8 || i === dest) return false;
  let b = i,
    bv = f[i];
  for (const j of [x > 0 ? i - 1 : -1, x < MAP - 1 ? i + 1 : -1, i - MAP, i + MAP])
    if (j >= 0 && j < CELLS && f[j] < bv) {
      bv = f[j];
      b = j;
    }
  if (b === i) return false;
  if (!sea && w.wall[b]) {
    if (w.tick % 6 === u.id % 6) {
      hitWall(w, b, UNITS[u.k].dmg * (u.k === 'inf' ? 0.5 : 1));
      shot(w, u, cx(b) + 0.5, cy(b) + 0.5);
    }
    return true;
  }
  const s =
      speed *
      (w.road[i] ? 1.3 : w.isWater(i) && !sea ? 0.35 : w.height[i] > 8 ? 0.7 : 1) *
      (w.weather.kind === 'snow' ? 0.7 : 1),
    tx = cx(b) + 0.25 + ((u.id * 37) % 50) / 100,
    ty = cy(b) + 0.25 + ((u.id * 53) % 50) / 100,
    dx = tx - u.x,
    dy = ty - u.y,
    L = Math.hypot(dx, dy) || 1;
  u.x += (dx / L) * Math.min(s, L + 0.05);
  u.y += (dy / L) * Math.min(s, L + 0.05);
  return true;
}
const shot = (w: World, u: { x: number; y: number; k?: UnitKind }, X: number, Y: number) => {
  if (w.fx.length < 80) w.fx.push({ k: 'shot', x: u.x, y: u.y, X, Y, u: u.k ?? 'sam' });
};

// --- Destruction ---
function hitWall(w: World, i: number, v: number) {
  w.wall[i] = Math.max(0, w.wall[i] - v);
  w.touch(i);
  if (!w.wall[i]) w.fx.push({ k: 'hit', x: cx(i) + 0.5, y: cy(i) + 0.5, r: 0.8 });
}
/** A building that is hit loses strength; at zero it collapses. People inside are in real danger. */
export function hurt(w: World, b: Building, v: number, by = -1) {
  if (!w.buildings.has(b.id)) return;
  const c = w.cities[b.city],
    inside: number[] = [...b.res, ...b.work],
    safe = c.shelter / 100;
  b.hp -= v;
  w.dirtyBuildings.add(b.id);
  for (const id of inside) {
    const a = w.agents.get(id);
    if (!a || a.at !== b.id || !w.rng.chance((v / 100) * 0.22 * (1 - safe * 0.85))) continue;
    a.need.health = clamp(a.need.health - w.rng.range(10, 80));
    remember(w, a, 'Blessé·e dans un bombardement', -30);
    if (a.need.health < 6) {
      const k = atWar(w, b.city);
      if (k) k.dead[side(k, b.city)]++;
      die(w, c, a, 'bombardement');
    }
  }
  if (b.type === 'hall') {
    b.hp = Math.max(8, b.hp);
    return;
  }
  if (b.hp <= 0) {
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (a) {
        remember(w, a, `Maison détruite par la guerre`, -40);
        if (by >= 0) a.op[1] = clamp(a.op[1] + 8, -100, 100);
      }
    }
    w.fx.push({ k: 'boom', ...mid(b), r: 1.2 });
    w.removeBuilding(b);
  } else if (w.rng.chance(v / 260)) {
    b.fire = Math.max(1, b.fire);
  }
}
/** Explosion: craters the ground, razes trees and roads, hits walls and buildings. */
export function boom(w: World, x: number, y: number, r: number, v: number, by = -1) {
  w.fx.push({ k: 'boom', x, y, r });
  const X = Math.floor(x),
    Y = Math.floor(y),
    R = Math.ceil(r),
    seen = new Set<number>();
  for (let b = -R; b <= R; b++)
    for (let a = -R; a <= R; a++) {
      if (!inMap(X + a, Y + b)) continue;
      const i = idx(X + a, Y + b),
        d = Math.hypot(a, b);
      if (d > r) continue;
      const k = 1 - d / (r + 0.5);
      if (w.tree[i]) {
        w.tree[i] = 0;
        w.touch(i);
      }
      if (w.wall[i]) hitWall(w, i, v * k);
      if (w.at[i]) {
        if (!seen.has(w.at[i])) {
          seen.add(w.at[i]);
          hurt(w, w.buildings.get(w.at[i])!, v * k, by);
        }
        continue;
      }
      if (w.road[i] && !w.isWater(i)) {
        if (d < 0.6 && v > 35 && w.rng.chance(0.4)) {
          w.road[i] = 0;
          w.touch(i);
          w.roads.bump();
        }
        continue;
      }
      if (v > 14 && w.height[i] > WATER && w.rng.chance(k * 0.8)) {
        w.height[i]--;
        w.zone[i] = 0;
        w.touch(i);
      }
    }
  for (const u of w.units.values())
    if (u.k !== 'sub' && u.city !== by && Math.hypot(u.x - x, u.y - y) < r) wound(w, u, v * 0.24);
}
function wound(w: World, u: Unit, v: number) {
  u.hp -= v;
  if (u.hp > 0) return;
  w.units.delete(u.id);
  w.fx.push({ k: 'down', x: u.x, y: u.y, r: 0.7 });
  const k = atWar(w, u.city);
  if (k) k.losses[side(k, u.city)]++;
  // Behind every unit, real citizens: a loss bereaves a family.
  const c = w.cities[u.city],
    b = w.buildings.get(u.base),
    pool =
      b?.type === 'hall'
        ? [...w.people(c.id)]
            .filter((a) => {
              const g = w.age(a);
              return g >= 18 && g < 50 && !a.jail;
            })
            .map((a) => a.id)
        : (b?.work ?? []),
    id = pool.length ? w.rng.pick(pool) : 0,
    a = w.agents.get(id);
  if (a && w.rng.chance(0.75)) {
    if (k) k.dead[side(k, u.city)]++;
    w.say(c.id, 'war', `${w.name(a)} tombe au combat`, { x: Math.round(u.x), y: Math.round(u.y) });
    die(w, c, a, 'au combat');
  }
}

// --- Diplomacy ---
export function canDeclare(w: World, c: City, o: City): string {
  if (o && signed(w, c.id, o.id, 'truce')) return 'Un pacte de non-agression vous lie';
  if (!o?.founded || o.id === c.id) return 'Choisissez une autre ville';
  if (atWar(w, c.id) || atWar(w, o.id)) return 'Une guerre est déjà en cours';
  if (c.allies.includes(o.id)) return 'Rompez d’abord votre alliance';
  if (Math.max(c.truce, o.truce) > w.day) return `Trêve encore ${Math.max(c.truce, o.truce) - w.day} jours`;
  if (o.pop < 60) return 'Cette ville est trop petite pour être une menace';
  if (!unitsOf(w, c.id).length) return 'Vous n’avez pas d’armée';
  return '';
}
export function declareWar(w: World, a: City, b: City, goal: Goal) {
  w.wars.push({
    id: w.id(),
    a: a.id,
    b: b.id,
    goal,
    start: w.day,
    fatigue: [0, 0],
    land: [0, 0],
    dead: [0, 0],
    losses: [0, 0],
    siege: [0, 0],
    took: [],
    asked: 0,
  });
  rel(w, a, b.id, -60);
  a.rancor[b.id] = clamp(a.rancor[b.id] + 15);
  b.rancor[a.id] = clamp(b.rancor[a.id] + 45);
  const p = w.players.find((q) => q.id === a.player);
  if (p) p.reputation = clamp(p.reputation - 6);
  for (const x of w.people(a.id)) x.trust = clamp(x.trust + (x.op[1] - x.op[2]) * 0.09 - 5); // hawks applaud, others do not
  for (const x of w.people(b.id)) if (w.rng.chance(0.4)) remember(w, x, `${a.name} nous a déclaré la guerre`, -18);
  b.boost += 9;
  levy(w, a, false);
  levy(w, b, true); // rally round the flag
  if (!b.player) b.stance = 'guard';
  if (!a.player) a.stance = 'attack';
  for (const id of b.allies) {
    const o = w.cities[id];
    if (o?.founded && o.money > 6000) {
      const v = Math.round(o.money * 0.15);
      o.money -= v;
      b.money += v;
      w.say(o.id, 'war', `${o.name} envoie ${v.toLocaleString('fr-FR')} € d’aide à son alliée ${b.name}`, {
        big: true,
      });
      rel(w, o, a.id, -30);
    }
  }
  w.say(a.id, 'war', `${a.name} déclare la guerre à ${b.name}`, { big: true });
  w.say(b.id, 'war', `${b.name} est attaquée par ${a.name}`, { big: true });
}
export function endWar(w: World, k: War, winner: number, why: string) {
  if (!w.wars.includes(k)) return;
  w.wars = w.wars.filter((q) => q !== k);
  const A = w.cities[k.a],
    B = w.cities[k.b];
  // Occupied land stays with the winner only if that was their war goal; otherwise it is returned.
  for (let i = 0; i < k.took.length; i += 3) {
    const [c, from, to] = k.took.slice(i, i + 3),
      keep = winner === to - 1 && (k.goal === 'land' || winner === k.b);
    if (!keep && w.owner[c] === to) {
      w.owner[c] = from;
      w.touch(c);
    }
  }
  for (const c of [A, B]) {
    c.truce = w.day + 72;
    c.alert = 0;
    c.strikes = [];
    c.stance = 'guard';
    c.crises = c.crises.filter((q) => q.key !== 'peace');
    for (const u of unitsOf(w, c.id)) {
      if (w.buildings.get(u.base)?.type === 'hall') w.units.delete(u.id);
      else if (u.mode !== 'base') u.mode = 'back';
    }
  }
  if (winner < 0) {
    A.boost -= 3;
    B.boost -= 1;
    for (const c of [A, B]) w.say(c.id, 'war', `Cessez-le-feu entre ${A.name} et ${B.name} : ${why}`, { big: true });
    return;
  }
  const W = w.cities[winner],
    L = w.cities[enemyOf(k, winner)],
    pay = Math.max(0, Math.round(L.money * (k.goal === 'tribute' && winner === k.a ? 0.34 : 0.12)));
  L.money -= pay;
  W.money += pay;
  W.boost += 8;
  L.boost -= 12;
  L.rancor[W.id] = clamp(L.rancor[W.id] + 30);
  rel(w, W, L.id, -20);
  for (const c of [W, L])
    w.say(
      c.id,
      'war',
      `${W.name} l’emporte sur ${L.name} : ${why}${pay ? `, ${pay.toLocaleString('fr-FR')} € de réparations` : ''}`,
      { big: true },
    );
  for (const a of w.people(W.id)) if (w.rng.chance(0.3)) remember(w, a, `Victoire contre ${L.name}`, 16);
  for (const a of w.people(L.id)) if (w.rng.chance(0.5)) remember(w, a, `Défaite contre ${W.name}`, -22);
  if (k.goal === 'regime' && winner === k.a) impeach(w, L, `la défaite militaire face à ${W.name}`);
}
/** Balance of power as seen by a city: positive if the war is going its way. */
export function edge(w: World, k: War, c: number) {
  const s = side(k, c),
    o = enemyOf(k, c);
  return (
    (might(w, c) - might(w, o)) * 1.5 +
    (k.losses[1 - s] - k.losses[s]) * 5 +
    (k.land[s] - k.land[1 - s]) * 0.3 +
    (k.fatigue[1 - s] - k.fatigue[s]) * 0.4
  );
}
export function askPeace(w: World, k: War, from: City): string {
  const o = w.cities[enemyOf(k, from.id)],
    e = edge(w, k, o.id);
  if (o.player) {
    if (k.asked > w.day) return 'Votre dernière offre attend une réponse';
    k.asked = w.day + 4;
    openCrisis(w, o, 'peace');
    return 'Offre transmise au maire adverse';
  }
  if (e < 12 || k.fatigue[side(k, o.id)] > 45) {
    endWar(w, k, -1, 'les deux camps sont épuisés');
    return 'La paix est signée';
  }
  const v = Math.round(Math.max(3000, from.money * 0.2));
  if (from.money >= v) {
    from.money -= v;
    o.money += v;
    endWar(w, k, -1, `${from.name} achète la paix ${v.toLocaleString('fr-FR')} €`);
    return `Paix obtenue contre ${v.toLocaleString('fr-FR')} €`;
  }
  return `${o.name} est en position de force et refuse`;
}

// --- Combat, every tick ---
/** Column speed per city: the army moves at the pace of its slowest unit, to strike together. */
const pace = [1, 1, 1, 1];
export function warTick(w: World) {
  if (!w.units.size) return;
  pace.fill(1);
  for (const u of w.units.values()) if (isLand(u)) pace[u.city] = Math.min(pace[u.city], UNITS[u.k].speed);
  for (const u of [...w.units.values()]) {
    if (!w.units.has(u.id)) continue;
    if (u.cd > 0) u.cd--;
    const k = atWar(w, u.city);
    if (k) fight(w, u, k);
    else if (u.mode !== 'base') goHome(w, u);
  }
  if (w.tick % 3) return;
  // Air defence fires at everything flying within its radius.
  for (const u of [...w.units.values()]) {
    if (u.k !== 'air' || (u.mode !== 'raid' && u.mode !== 'back')) continue;
    const k = atWar(w, u.city);
    if (!k) continue;
    const o = w.cities[enemyOf(k, u.city)];
    for (const s of w.of(o.id, 'sam'))
      if (s.on && w.units.has(u.id) && Math.hypot(s.x - u.x, s.y - u.y) < BUILDINGS.sam.radius! && w.rng.chance(0.3)) {
        shot(w, { x: s.x + 0.5, y: s.y + 0.5 }, u.x, u.y);
        if (w.rng.chance((knows(o, 'shield') ? 0.6 : 0.3) * (knows(w.cities[u.city], 'drones') ? 0.75 : 1)))
          wound(w, u, w.rng.range(35, 80));
      }
  }
}
function goHome(w: World, u: Unit) {
  const b = w.buildings.get(u.base) ?? w.of(u.city, UNITS[u.k].base)[0];
  if (!b) {
    w.units.delete(u.id);
    return;
  }
  u.base = b.id;
  const p = post(w, b, u.id % 8, u.k);
  if (!p) {
    u.mode = 'base';
    return;
  }
  if (u.k === 'air' ? fly(u, p.x, p.y, UNITS.air.speed) : d2(u, p) < 1.6 || !march(w, u, cell(p), UNITS[u.k].speed)) {
    if (u.k === 'air' || d2(u, p) < 2.5) {
      u.x = p.x;
      u.y = p.y;
    }
    u.mode = 'base';
    u.hp = Math.min(UNITS[u.k].hp, u.hp + 0.1);
  }
}
function fly(u: Unit, x: number, y: number, s: number) {
  const dx = x - u.x,
    dy = y - u.y,
    L = Math.hypot(dx, dy);
  if (L <= s) {
    u.x = x;
    u.y = y;
    return true;
  }
  u.x += (dx / L) * s;
  u.y += (dy / L) * s;
  return false;
}
/** Raid target: mayor's order, otherwise air defence, bases, energy, factories. */
function raidTarget(w: World, me: City, foe: number): { x: number; y: number } | null {
  if (me.strikes.length) {
    const i = me.strikes.shift()!;
    return { x: cx(i) + 0.5, y: cy(i) + 0.5 };
  }
  for (const t of ['sam', 'airbase', 'barracks', 'navy', 'coal', 'fusion', 'wind', 'ind'] as BType[]) {
    const l = w.of(foe, t);
    if (l.length && w.rng.chance(0.55)) return mid(w.rng.pick(l));
  }
  return null;
}
function fight(w: World, u: Unit, k: War) {
  const c = w.cities[u.city],
    foe = enemyOf(k, u.city),
    d = UNITS[u.k],
    F = w.cities[foe];
  if (u.k === 'air') {
    if (u.mode === 'back' || (u.mode !== 'raid' && u.mode !== 'base')) {
      goHome(w, u);
      if ((u.mode as string) === 'base') u.cd = 110;
      return;
    }
    if (u.mode === 'base') {
      u.hp = Math.min(d.hp, u.hp + 0.25);
      if (
        u.cd ||
        u.hp < d.hp * 0.5 ||
        (c.stance === 'guard' && !c.strikes.length && w.rng.chance(0.97)) ||
        w.weather.kind === 'storm'
      )
        return;
      const t = raidTarget(w, c, foe);
      if (!t) return;
      u.tx = t.x;
      u.ty = t.y;
      u.mode = 'raid';
      F.alert = Math.max(F.alert, w.tick + 60);
      return;
    }
    if (fly(u, u.tx, u.ty, d.speed)) {
      boom(w, u.tx, u.ty, 1.6, d.dmg * (knows(c, 'drones') ? 1.25 : 1), u.city);
      u.mode = 'back';
    }
    return;
  }
  // One day of mobilisation, then a slow advance into enemy land: every district defends itself.
  const attack = c.stance === 'attack',
    len = w.day - k.start;
  if (isLand(u) && w.owner[cell(u)] === foe + 1) F.alert = Math.max(F.alert, w.tick + 18); // sirens as long as the enemy is within the walls
  // Target: closest enemy in range, then buildings when attacking.
  let t: Unit | null = null,
    td = d.range;
  for (const e of w.units.values()) {
    if (e.city !== foe || (e.k === 'air' && (e.mode === 'raid' || e.mode === 'back' || u.k !== 'inf'))) continue;
    if (e.k === 'sub' && !isSea(u)) continue;
    const q = d2(u, e);
    if (q < td) {
      td = q;
      t = e;
    }
  }
  if (t) {
    if (!u.cd) {
      u.cd = 6;
      shot(w, u, t.x, t.y);
      const cover = w.wall[cell(t)] || nearWall(w, t) ? 0.5 : 1;
      if (u.k === 'art') boom(w, t.x, t.y, 1, d.dmg, u.city);
      else wound(w, t, d.dmg * 0.45 * w.rng.range(0.6, 1.3) * cover * (u.k === 'sub' && t.k === 'ship' ? 2 : 1));
    }
    if (u.k !== 'art' && u.k !== 'sub' && td > 1.2) march(w, u, cell(t), d.speed * 0.5);
    u.mode = 'combat';
    return;
  }
  const H = hall(w, foe);
  if (!H) return;
  if (attack) {
    const b = u.cd ? null : target(w, u, foe, d.range);
    if (b) {
      u.cd = u.k === 'inf' ? 12 : 9;
      const m = mid(b);
      shot(w, u, m.x, m.y);
      if (u.k === 'art' || u.k === 'ship')
        boom(w, m.x + w.rng.range(-0.9, 0.9), m.y + w.rng.range(-0.9, 0.9), 1.1, d.dmg, u.city);
      else hurt(w, b, d.dmg * 0.8, u.city);
    }
    if (isSea(u)) {
      const q = shore(w, u, H);
      if (q >= 0 && cell(u) !== q) march(w, u, q, d.speed);
      u.mode = 'route';
      return;
    }
    // A gun shelling us comes before the town hall.
    if (u.k !== 'art') {
      let g: Unit | null = null,
        gd = 10;
      for (const e of w.units.values())
        if (e.city === foe && isLand(e) && e.k !== 'inf') {
          const q = d2(u, e);
          if (q < gd) {
            gd = q;
            g = e;
          }
        }
      if (g) {
        march(w, u, cell(g), d.speed * 0.8);
        u.mode = 'route';
        mines(w, u, F);
        return;
      }
    }
    // Artillery stops at a good distance, the others rush the town hall.
    const stop = u.k === 'art' ? 8 : 1.8;
    if (d2(u, H) > stop && len > 1)
      march(w, u, H.road >= 0 ? H.road : w.cellOf(H), pace[u.city] * (w.owner[cell(u)] === foe + 1 ? 0.2 : 0.95));
    u.mode = 'route';
    mines(w, u, F);
    occupy(w, u, k);
    return;
  }
  // Defence: move towards the invader if on our land, otherwise rally point or base.
  if (isSea(u)) {
    if (u.mode !== 'base') goHome(w, u);
    return;
  }
  let near: Unit | null = null,
    nd = c.stance === 'rally' ? 12 : 60;
  for (const e of w.units.values())
    if (e.city === foe && LAND.includes(e.k) && w.owner[cell(e)] === c.id + 1) {
      const q = d2(u, e);
      if (q < nd) {
        nd = q;
        near = e;
      }
    }
  if (near) {
    march(w, u, cell(near), d.speed);
    u.mode = 'route';
    mines(w, u, F);
    return;
  }
  if (c.stance === 'rally' && c.rally) {
    if (Math.hypot(u.x - c.rally[0], u.y - c.rally[1]) > 1.6) march(w, u, idx(c.rally[0], c.rally[1]), d.speed);
    u.mode = 'route';
    return;
  }
  if (u.mode !== 'base') goHome(w, u);
  else u.hp = Math.min(d.hp, u.hp + 0.12);
}
const nearWall = (w: World, u: Unit) => {
  const X = Math.floor(u.x),
    Y = Math.floor(u.y);
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    if (inMap(X + a, Y + b) && w.wall[idx(X + a, Y + b)]) return true;
  return false;
};
function target(w: World, u: Unit, foe: number, r: number): Building | null {
  let best: Building | null = null,
    bs = -1;
  const X = Math.floor(u.x),
    Y = Math.floor(u.y),
    R = Math.ceil(r);
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      if (!inMap(X + x, Y + y)) continue;
      const b = w.buildings.get(w.at[idx(X + x, Y + y)]);
      if (!b || b.city !== foe || b.type === 'park') continue;
      const q = Math.hypot(x, y);
      if (q > r) continue;
      const s =
        (BUILDINGS[b.type].cat === 'defense'
          ? 30
          : BUILDINGS[b.type].cat === 'energy'
            ? 12
            : b.type === 'hall'
              ? 18
              : 2) - q;
      if (s > bs) {
        bs = s;
        best = b;
      }
    }
  return best;
}
const shores = new WeakMap<World, Map<string, number>>();
/** Closest reachable water cell to the enemy town hall. */
function shore(w: World, u: Unit, H: Building) {
  let m = shores.get(w);
  if (!m) shores.set(w, (m = new Map()));
  const k = `${u.base}:${H.id}:${w.day}`,
    e = m.get(k);
  if (e !== undefined) return e;
  if (m.size > 60) m.clear();
  const f = field(w, cell(u), true);
  let b = -1,
    bd = 1e9;
  for (let i = 0; i < CELLS; i++)
    if (f[i] < 1e8) {
      const d = Math.hypot(cx(i) - H.x, cy(i) - H.y);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
  m.set(k, b);
  return b;
}
function mines(w: World, u: Unit, foe: City) {
  const i = cell(u),
    n = foe.mines.indexOf(i);
  if (n < 0) return;
  foe.mines.splice(n, 1);
  boom(w, u.x, u.y, 0.9, 50, foe.id);
}
/** Ground troops take the empty land around them. */
function occupy(w: World, u: Unit, k: War) {
  if (w.tick % 12 !== u.id % 12 || k.took.length > 1500) return;
  const foe = enemyOf(k, u.city) + 1,
    me = u.city + 1,
    X = Math.floor(u.x),
    Y = Math.floor(u.y),
    H = w.cities[foe - 1];
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++) {
      if (!inMap(X + x, Y + y)) continue;
      const i = idx(X + x, Y + y);
      if (w.owner[i] !== foe || w.at[i] || Math.hypot(X + x - H.x, Y + y - H.y) < 14) continue;
      w.owner[i] = me;
      w.touch(i);
      k.took.push(i, foe, me);
      k.land[side(k, u.city)]++;
    }
}

// --- Daily review ---
export function warDaily(w: World) {
  for (const c of w.cities) {
    if (!c.founded) continue;
    const cap = w.of(c.id, 'bunker').filter((b) => b.on).length * BUILDINGS.bunker.cap[0];
    c.shelter = Math.round(100 * Math.min(1, cap / Math.max(1, c.pop)));
    for (let i = 0; i < c.rancor.length; i++) c.rancor[i] = Math.max(0, c.rancor[i] - 0.03); // it takes a generation to forget
    for (const b of w.buildings.values())
      if (b.city === c.id && b.hp < 100 && !b.dead && !b.fire && !atWar(w, c.id)) {
        b.hp = Math.min(100, b.hp + 4);
        if (b.hp === 100 || w.day % 4 === 0) w.dirtyBuildings.add(b.id);
      }
    const up = unitsOf(w, c.id);
    if (c.money < -3000 && up.length && w.rng.chance(0.25)) {
      w.units.delete(w.rng.pick(up).id);
    }
  }
  for (const k of [...w.wars]) {
    const A = w.cities[k.a],
      B = w.cities[k.b],
      len = w.day - k.start;
    for (const [s, c] of [
      [0, A],
      [1, B],
    ] as const) {
      k.fatigue[s] = clamp(k.fatigue[s] + 0.9 + k.dead[s] * 0.05 + (s ? 0 : 0.35));
      c.boost -= 0.25 + k.fatigue[s] * 0.006;
    }
    for (const [s, c, o] of [
      [0, A, B],
      [1, B, A],
    ] as const) {
      const H = hall(w, o.id);
      if (!H) continue;
      const us = unitsOf(w, c.id).filter((u) => isLand(u) && d2(u, H) < 5).length,
        def = unitsOf(w, o.id).filter((u) => isLand(u) && d2(u, H) < 9).length;
      k.siege[s] = us > 0 && us > def ? k.siege[s] + 1 : 0;
      if (k.siege[s] === 1) w.say(o.id, 'war', `La mairie de ${o.name} est encerclée`, { big: true, x: H.x, y: H.y });
      if (k.siege[s] >= 4) {
        endWar(w, k, c.id, 'la mairie est tombée');
        break;
      }
    }
    if (!w.wars.includes(k)) continue;
    if (len > 2 && !unitsOf(w, A.id).length) {
      endWar(w, k, B.id, `l’armée de ${A.name} est détruite`);
      continue;
    }
    if (len > 60) {
      endWar(w, k, -1, 'aucun camp ne peut plus avancer');
      continue;
    }
    for (const [c, s] of [
      [A, 0],
      [B, 1],
    ] as const)
      if (
        !c.player &&
        w.wars.includes(k) &&
        len > 6 &&
        w.rng.chance(0.12) &&
        (edge(w, k, c.id) < -14 || k.fatigue[s] > 55)
      )
        askPeace(w, k, c);
  }
}
/** Military policy of an autonomous mayor or deputy: protect first, attack rarely. */
export function military(
  w: World,
  c: City,
  p: { security: number; social: number; honest: number },
  build: (t: BType) => void,
  free: boolean,
) {
  const r = w.rng,
    k = atWar(w, c.id),
    foes = w.cities.filter((o) => o.founded && o.id !== c.id && !c.allies.includes(o.id)),
    me = might(w, c.id),
    threat = Math.max(
      0,
      ...foes.map((o) => might(w, o.id) * (1.25 - (c.relations[o.id] ?? 50) / 100) + c.rancor[o.id] * 0.15),
    );
  if (c.pop < 170) return;
  const want = k ? me + 12 : threat * 0.9 + Math.max(0, p.security) * 0.22 + c.pop / 130,
    rich = c.money - (k ? 1500 : 9000),
    n = (t: BType) => w.of(c.id, t).length;
  const inc = Object.values(c.income).reduce((a, b) => a + b, 0),
    up = upkeep(w, c);
  if (rich > 0 && me < want && (k || up < inc * 0.1)) {
    if (!n('barracks')) {
      if (rich > 5000) build('barracks');
    } else if (threat > 14 && !n('sam') && rich > 7000) build('sam');
    else if (threat > 14 && c.shelter < 45 && rich > 4000) build('bunker');
    else if (!n('airbase') && c.pop > 420 && p.security > 15 && rich > 18000) build('airbase');
    else if (!n('navy') && c.pop > 480 && p.security > 25 && rich > 20000 && r.chance(0.2)) build('navy');
    else {
      const L: UnitKind[] = ['inf', 'inf', 'tank', 'tank', 'art', 'air', 'ship', 'sub'],
        u = r.pick(L);
      if (unitCost(c, u) < rich + 1500) recruit(w, c, u);
    }
  }
  if (!free) return;
  if (k) {
    c.stance = k.a === c.id ? 'attack' : edge(w, k, c.id) > 16 ? 'attack' : 'guard';
    return;
  }
  // Alliances between cities that like each other; breakups when tempers rise.
  if (r.chance(0.02))
    for (const o of foes)
      if (!o.player && (c.relations[o.id] ?? 50) > 72 && c.allies.length < 1 && o.allies.length < 1) {
        c.allies.push(o.id);
        o.allies.push(c.id);
        w.say(c.id, 'region', `${c.name} et ${o.name} signent une alliance défensive`, { big: true });
        break;
      }
  for (const id of c.allies) if ((c.relations[id] ?? 50) < 40) breakPact(w, c, w.cities[id]);
  const hate = p.security * 0.4 - p.social * 0.25 - p.honest * 0.15;
  if (w.day < 96 || !r.chance(0.02 * w.opts.wars)) return;
  for (const o of foes)
    if (
      !canDeclare(w, c, o) &&
      (c.relations[o.id] ?? 50) - c.rancor[o.id] * 0.6 + r.range(0, 12) < 24 + hate * 0.3 &&
      me + militia(c, false) * 0.9 > (might(w, o.id) + militia(o, true) * 0.9) * 0.95
    ) {
      if (o.player) {
        openCrisis(w, o, 'ultimatum');
        const q = o.crises.find((x) => x.key === 'ultimatum');
        if (q) q.data = { id: c.id, name: c.name };
      } else declareWar(w, c, o, r.pick(['land', 'tribute', 'regime'] as Goal[]));
      return;
    }
}
export function breakPact(w: World, c: City, o: City) {
  c.allies = c.allies.filter((x) => x !== o.id);
  o.allies = o.allies.filter((x) => x !== c.id);
  w.say(c.id, 'region', `L’alliance entre ${c.name} et ${o.name} est rompue`, { big: true });
}
export const upkeep = (w: World, c: City) =>
  unitsOf(w, c.id).reduce((s, u) => s + UNITS[u.k].upkeep * (atWar(w, c.id) ? 1.4 : 1), 0);

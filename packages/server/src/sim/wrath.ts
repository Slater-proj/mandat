/**
 * The great anger of the sky: hurricane, tornado, deep cold, scorching heat, deluge, and once in a generation a meteorite. One every other year or so, seen
 * coming days ahead, and very different for a city whose mayor gave the right orders.
 */
import {
  idx,
  inMap,
  MAP,
  MEASURES,
  type MeasureId,
  NETS,
  TICKS_PER_DAY,
  WATER,
  WRATHS,
  type WrathDTO,
  type WrathId,
} from '@mandat/shared';
import { hemmed } from './concrete.ts';
import { cityNear, collapse, harm, trouble } from './hazards.ts';
import { impact, sight, threatened } from './meteor.ts';
import { impose } from './nature.ts';
import { served } from './orbit.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Building, City, World } from './world.ts';

/** Which season each one belongs to: winter, spring, summer, autumn. */
const SEASONS: Record<WrathId, [number, number, number, number]> = {
  hurricane: [0.1, 0.2, 1, 1.6],
  tornado: [0, 1.4, 1.2, 0.3],
  freeze: [3, 0, 0, 0],
  scorch: [0, 0, 2.4, 0],
  deluge: [0.2, 1.3, 0.3, 1.6],
  // About one in thirty years.
  meteor: [0.22, 0.22, 0.22, 0.22],
};
/** Length in ticks. */
const LAST: Record<WrathId, [number, number]> = {
  hurricane: [20 * 6, 34 * 6],
  tornado: [14, 26],
  freeze: [5 * TICKS_PER_DAY, 8 * TICKS_PER_DAY],
  scorch: [5 * TICKS_PER_DAY, 9 * TICKS_PER_DAY],
  deluge: [2 * TICKS_PER_DAY, 4 * TICKS_PER_DAY],
  meteor: [6, 6],
};
/** No meteorite before this day: a region needs something to lose, and time to remember it. */
const YOUNG = 96;
export const raging = (w: World, k?: WrathId) => !!w.wrath && w.tick >= w.wrath.from && (!k || w.wrath.k === k);
const has = (c: City, m: MeasureId) => c.measures.includes(m);
/** What is left of a harm once every order that helps has been carried out. */
const spared = (c: City, k: WrathId, ...l: MeasureId[]) =>
  l.reduce(
    (v, m) => (has(c, m) && (MEASURES[m].on as readonly WrathId[]).includes(k) ? v * (1 - MEASURES[m].cut) : v),
    1,
  );

/** Puts a disaster on the way. `soon`: ticks before it strikes, for tests, administrators and campaigns. */
export function brew(w: World, k: WrathId, target?: City, soon = WRATHS[k].warn * TICKS_PER_DAY): WrathDTO {
  if (k === 'meteor') return fall(w, soon, target);
  const r = w.rng,
    c =
      target ??
      r.pick(w.cities.filter((q) => q.founded && q.pop > 40)) ??
      w.cities.find((q) => q.founded) ??
      r.pick(w.cities),
    last = r.int(...LAST[k]),
    a = r.range(0, Math.PI * 2),
    // The eye does not aim: it passes somewhere near.
    miss = k === 'hurricane' ? 14 : k === 'tornado' ? 10 : 0,
    X = c.x + r.range(-miss, miss),
    Y = c.y + r.range(-miss, miss),
    speed = k === 'hurricane' ? 150 / last : k === 'tornado' ? r.range(1.2, 1.9) : 0,
    half = (last * speed) / 2;
  w.wrath = {
    k,
    x: speed ? X - Math.cos(a) * half : c.x,
    y: speed ? Y - Math.sin(a) * half : c.y,
    dx: Math.cos(a) * speed,
    dy: Math.sin(a) * speed,
    r: k === 'hurricane' ? r.int(17, 24) : k === 'tornado' ? 2 : 999,
    from: w.tick + soon,
    until: w.tick + soon + last,
    hurt: 0,
    lost: 0,
  };
  for (const q of w.cities) q.measures = [];
  const when = delay(soon);
  w.say(
    c.id,
    'weather',
    `Alerte météo : ${WRATHS[k].name.toLowerCase()} attendu${k === 'tornado' || k === 'scorch' ? 'e' : ''} ${when}. ${WRATHS[k].desc}`,
    { big: true },
  );
  return w.wrath;
}
/** How far away something is, in the words of a weather report. */
export const delay = (soon: number) => {
  const days = Math.round(soon / TICKS_PER_DAY);
  return days > 1 ? `dans ${days} jours` : days ? 'demain' : 'dans les prochaines heures';
};
/** An observatory has seen something. `at`: the very place, when somebody has chosen it. */
export function fall(w: World, soon: number, target?: City, at?: { x: number; y: number }): WrathDTO {
  const q: WrathDTO = {
    ...{ k: 'meteor', ...sight(w, target), ...at },
    ...{ from: w.tick + soon, until: w.tick + soon + LAST.meteor[0], hurt: 0, lost: 0 },
  };
  w.wrath = q;
  for (const c of w.cities) c.measures = [];
  const c = cityUnder(w, { x: Math.floor(q.x), y: Math.floor(q.y) }),
    days = Math.round(soon / TICKS_PER_DAY);
  w.say(
    c.id,
    'weather',
    `Une météorite fonce vers ${c.name} : impact ${days > 1 ? `dans ${days} jours` : days ? 'demain' : 'imminent'}. ${WRATHS.meteor.desc}`,
    { big: true, x: Math.floor(q.x), y: Math.floor(q.y) },
  );
  return q;
}
export function order(w: World, c: City, m: MeasureId): Result {
  const q = w.wrath,
    d = MEASURES[m];
  if (!q) return no('Le ciel est calme');
  if (!(d.on as readonly WrathId[]).includes(q.k)) return no('Inutile contre ce qui arrive');
  if (has(c, m)) return no('Déjà en place');
  if (m === 'deflect' && !c.orbit.done.includes('sputnik')) return no('Il faut avoir lancé un satellite');
  // Too far to be touched: there is nothing to protect. A rocket, on the other hand, serves the whole region.
  if (q.k === 'meteor' && m !== 'deflect' && !threatened(c, q)) return no('La ville est hors de portée');
  const cost = Math.round(d.perCap * Math.max(40, c.pop));
  if (c.money < cost) return no(`Il faut ${cost.toLocaleString('fr-FR')} €`);
  c.money -= cost;
  c.measures.push(m);
  if (m === 'ration') c.boost -= 2.5;
  return ok(`${d.name} : c’est en cours`, cost);
}
/** Extra current needed by homes, and share of the usual water still flowing. */
export const strain = (w: World, c: City) => ({
  power: raging(w, 'freeze')
    ? has(c, 'ration')
      ? 1.08
      : 1.22
    : raging(w, 'scorch')
      ? has(c, 'ration')
        ? 1.04
        : 1.15
      : 1,
  water: raging(w, 'scorch') ? (has(c, 'ration') ? 1.05 : 1.3) : 1,
});

export function wrathTick(w: World) {
  const q = w.wrath;
  if (!q || w.tick < q.from) return;
  if (w.tick === q.from) burst(w, q);
  if (w.tick >= q.until) return calm(w, q);
  q.x += q.dx;
  q.y += q.dy;
  if (q.k === 'tornado') blow(w, q, 0.7, 55, 130, 'tornado');
  else if (q.k === 'hurricane' && w.tick % 3 === 0) blow(w, q, 0.055, 14, 60, 'hurricane');
}
/** The sky it needs, for as long as it lasts. */
function burst(w: World, q: WrathDTO) {
  if (q.k === 'meteor') return impact(w, q);
  const sky = { hurricane: 'storm', tornado: 'storm', freeze: 'coldsnap', scorch: 'heatwave', deluge: 'rain' } as const;
  impose(w, sky[q.k], q.until - q.from);
  w.say(cityUnder(w, q).id, 'weather', `${WRATHS[q.k].name} : c’est maintenant`, { big: true });
}
const cityUnder = (w: World, q: { x: number; y: number }) => cityNear(w, q.x, q.y);
/** Wind on walls: `p` odds for each building in reach, `lo` to `hi` points of strength. */
function blow(w: World, q: WrathDTO, p: number, lo: number, hi: number, k: 'tornado' | 'hurricane') {
  const r = w.rng,
    seen = new Set<Building>(),
    R = Math.ceil(q.r);
  for (let y = Math.floor(q.y - R); y <= q.y + R; y++)
    for (let x = Math.floor(q.x - R); x <= q.x + R; x++) {
      if (!inMap(x, y)) continue;
      const d = Math.hypot(x - q.x, y - q.y);
      if (d > q.r) continue;
      const i = idx(x, y),
        // Strongest around the eye, not inside it.
        f = k === 'tornado' ? 1 : clamp(1.15 - Math.abs(d - q.r * 0.35) / (q.r * 0.75), 0, 1);
      if (w.tree[i] && r.chance(p * f * (k === 'tornado' ? 1 : 0.35))) {
        w.tree[i] = 0;
        w.touch(i);
      }
      // Lines down: buried cables do not care.
      if (w.net[i] & NETS.power.bit && !w.road[i] && !w.at[i] && r.chance(p * f * 0.25))
        w.setNet(i, w.net[i] & ~NETS.power.bit);
      const b = w.buildings.get(w.at[i]);
      if (b && !b.dead) seen.add(b);
    }
  for (const b of seen) {
    const c = w.cities[b.city],
      d = Math.hypot(b.x + b.n / 2 - q.x, b.y + b.n / 2 - q.y),
      f = k === 'tornado' ? 1 : clamp(1.15 - Math.abs(d - q.r * 0.35) / (q.r * 0.75), 0, 1);
    if (!r.chance(p * f)) continue;
    // Large works and old walls: concrete holds, neglect does not.
    b.hp -= (r.range(lo, hi) * spared(c, k, 'secure')) / (0.75 + b.n * 0.25);
    q.hurt++;
    w.dirtyBuildings.add(b.id);
    for (const id of [...b.res, ...b.work]) {
      const a = w.agents.get(id);
      if (a?.at !== b.id || !r.chance(0.25 * spared(c, k, 'shelter'))) continue;
      harm(
        w,
        a,
        r.range(6, 42),
        k === 'tornado' ? 'La tornade est passée sur nous' : 'Le toit s’est envolé dans l’ouragan',
        'tempête',
      );
    }
    if (b.hp > 0 || b.type === 'hall') {
      b.hp = Math.max(6, b.hp);
      continue;
    }
    if (!w.buildings.has(b.id)) continue;
    q.lost++;
    // People warned in time are not under the roof when it falls.
    if (has(c, 'shelter'))
      for (const id of b.res) if (w.agents.get(id)?.at === b.id && r.chance(0.7)) w.agents.get(id)!.at = 0;
    collapse(w, b, k === 'tornado' ? 'soufflé par la tornade' : 'emporté par l’ouragan', false);
  }
}
/** Water runs to the lowest streets, and faster where nothing drinks it. */
function soak(w: World, q: WrathDTO) {
  const r = w.rng;
  for (const b of [...w.buildings.values()]) {
    if (b.dead || b.type === 'hall' || b.type === 'rig') continue;
    const i = w.cellOf(b),
      low = w.height[i] <= WATER + 2 ? 4 : 1,
      c = w.cities[b.city];
    if (!r.chance(0.0005 * low * (1 + hemmed(w, i) / 8) * spared(c, 'deluge', 'sandbags'))) continue;
    b.hp -= r.range(8, 34);
    q.hurt++;
    w.dirtyBuildings.add(b.id);
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (a?.at === b.id && r.chance(0.2 * spared(c, 'deluge', 'shelter')))
        harm(w, a, r.range(4, 22), 'L’eau est montée dans la maison pendant la nuit', 'inondation');
    }
    if (b.hp > 0 || !w.buildings.has(b.id)) continue;
    q.lost++;
    collapse(w, b, 'miné par les eaux', false);
  }
}
/** Slow disasters work by the hour. */
export function wrathHourly(w: World) {
  if (!raging(w)) return;
  const q = w.wrath!,
    r = w.rng;
  if (q.k === 'deluge' || q.k === 'hurricane') {
    // Concrete drinks nothing: a sealed region floods faster.
    const sealed = w.cities.reduce((s, c) => s + (c.founded ? (c.sealed * c.land) / 100 : 0), 0) / (MAP * MAP);
    w.wet = clamp(w.wet + (q.k === 'deluge' ? 2.4 : 1.6) * (1 + sealed * 2.5));
  }
  if (q.k === 'deluge') soak(w, q);
  if (q.k === 'scorch') w.dry = clamp(w.dry + 0.5);
  if (q.k !== 'freeze' && q.k !== 'scorch') return;
  for (const c of w.cities) {
    if (!c.founded) continue;
    const save = spared(c, q.k, 'warm', 'cool') * (served(w, c, 'meteo') ? 0.7 : 1);
    for (const a of w.people(c.id)) {
      const h = w.buildings.get(a.home),
        age = w.age(a);
      let v = 0;
      if (q.k === 'freeze') v = !h ? 1.5 : h.type === 'res' && !h.on ? 0.75 : age > 70 ? 0.06 : 0;
      else {
        // Streets of stone keep the heat of the day all night long.
        const isle = 1 + (h ? c.sealed / 120 : 0);
        v = (age > 66 ? 0.42 : !h ? 0.4 : age < 4 ? 0.12 : 0) * isle * (1 - c.ac * (h?.on ? 0.9 : 0));
      }
      if (!v || !r.chance(0.3)) continue;
      const hurt = v * 3.3 * save;
      if (a.need.health - hurt < 1) q.lost++;
      if (a.need.health < 40 || a.need.health - hurt < 1)
        harm(
          w,
          a,
          hurt,
          q.k === 'freeze' ? 'Des nuits de froid sans fin' : 'La chaleur, la nuit surtout',
          q.k === 'freeze' ? 'froid' : 'canicule',
        );
      else a.need.health = clamp(a.need.health - hurt);
    }
  }
  // Frozen pipes burst in old houses.
  if (q.k === 'freeze' && r.chance(0.25)) {
    const l = [...w.buildings.values()].filter((b) => b.type === 'res' && !b.dead && !b.on);
    if (l.length) {
      const b = r.pick(l);
      b.hp = Math.max(8, b.hp - r.range(4, 18));
      q.hurt++;
    }
  }
}
function calm(w: World, q: WrathDTO) {
  w.wrath = null;
  const c = cityUnder(w, {
    x: clamp(q.x - (q.dx * (q.until - q.from)) / 2, 0, MAP),
    y: clamp(q.y - (q.dy * (q.until - q.from)) / 2, 0, MAP),
  });
  for (const o of w.cities) {
    if (!o.founded || (q.k === 'meteor' && !threatened(o, q))) continue;
    o.endured++;
    // A mayor who prepared is remembered for it, and so is one who did not.
    const wise = o.measures.length;
    if (wise) o.boost += Math.min(6, wise * 2);
    for (const a of w.people(o.id))
      if (w.rng.chance(0.25))
        remember(
          w,
          a,
          wise ? `${WRATHS[q.k].name} : la mairie était prête` : `${WRATHS[q.k].name} : personne n’avait rien prévu`,
          wise ? 7 : -9,
        );
  }
  for (const o of w.cities) o.measures = [];
  // It said everything as it fell.
  if (q.k === 'meteor') return;
  const toll =
    q.k === 'freeze' || q.k === 'scorch'
      ? `${q.lost} mort${q.lost > 1 ? 's' : ''}`
      : `${q.hurt} bâtiments touchés, ${q.lost} détruits`;
  w.say(c.id, 'weather', `${WRATHS[q.k].name} : c’est fini. ${toll}.`, { big: true });
}
export function wrathDaily(w: World) {
  if (w.wrath) {
    for (const c of w.cities) if (c.founded && !c.player) prepare(w, c);
    return;
  }
  // One every forty to sixty days, half as often when the sky keeps its own time, less right after a drama, never in the first year.
  if (w.day < 30 || !w.rng.chance(0.021 * w.opts.wrath * trouble(w))) return;
  const l = (Object.keys(SEASONS) as WrathId[])
    .filter((k) => k !== 'meteor' || w.day >= YOUNG)
    .map((k) => [k, SEASONS[k][w.sky.season]] as const);
  let t = w.rng.next() * l.reduce((n, q) => n + q[1], 0);
  for (const [k, p] of l)
    if ((t -= p) <= 0 && p) {
      brew(w, k);
      return;
    }
}
/** Autonomous mayors, and deputies in charge, read the forecast too. The careless ones a little late. */
export function prepare(w: World, c: City) {
  const q = w.wrath;
  if (!q || !w.rng.chance(0.3 + (c.player ? c.deputy.competence : c.persona.skill) / 160)) return;
  for (const m of Object.keys(MEASURES) as MeasureId[])
    if (
      (MEASURES[m].on as readonly WrathId[]).includes(q.k) &&
      !has(c, m) &&
      c.money > MEASURES[m].perCap * c.pop * 2.5 + 1500
    )
      if (m !== 'ration' || c.power[1] > c.power[0] * 0.95) order(w, c, m);
}

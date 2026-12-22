/** Weather, fires and disasters. */
import { BUILDINGS, CELLS, cx, cy, idx, inMap, TICKS_PER_HOUR, WATER, type Weather } from '@mandat/shared';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import type { Building, World } from './world.ts';

const BY_SEASON: [Weather, number][][] = [
  [
    ['clear', 3],
    ['cloudy', 4],
    ['snow', 3],
    ['fog', 2],
    ['rain', 2],
  ],
  [
    ['clear', 5],
    ['cloudy', 3],
    ['rain', 3],
    ['storm', 1],
  ],
  [
    ['clear', 7],
    ['cloudy', 2],
    ['storm', 1.4],
    ['heatwave', 1.6],
    ['rain', 1],
  ],
  [
    ['cloudy', 4],
    ['rain', 4],
    ['fog', 2],
    ['clear', 3],
    ['storm', 1],
  ],
];
export function weatherHourly(w: World) {
  const W = w.weather,
    cal = w.cal,
    r = w.rng;
  if (w.tick >= W.until) {
    const l = BY_SEASON[cal.season];
    let t = r.next() * l.reduce((s, x) => s + x[1], 0),
      k: Weather = 'clear';
    for (const [n, p] of l)
      if ((t -= p) <= 0) {
        k = n;
        break;
      }
    W.kind = k;
    W.until = w.tick + r.int(8, 40) * TICKS_PER_HOUR;
    W.wind = k === 'storm' ? r.range(0.8, 1) : r.range(0.1, 0.8);
    if (k === 'storm' && r.chance(0.3)) storm(w);
  }
  const base =
    [4, 14, 25, 13][cal.season] + (W.kind === 'heatwave' ? 12 : W.kind === 'snow' ? -7 : W.kind === 'rain' ? -3 : 0);
  W.temp = Math.round(base + Math.sin(((cal.hour - 9) / 24) * Math.PI * 2) * 5);
  fires(w);
}
function storm(w: World) {
  const r = w.rng,
    list = [...w.buildings.values()];
  if (!list.length) return;
  const hit = r.pick(list),
    c = w.cities[hit.city];
  let n = 0;
  for (const b of list)
    if (b.type === 'res' && Math.hypot(b.x - hit.x, b.y - hit.y) < 5 && r.chance(0.25)) {
      n++;
      for (const id of b.res) {
        const a = w.agents.get(id);
        if (a) remember(w, a, 'La tempête a frappé la maison', -14);
      }
    }
  // Flood: low cells near water are hit.
  const low = list.filter((b) => b.city === c.id && w.height[w.cellOf(b)] <= WATER + 1 && nearWater(w, b));
  for (const b of low)
    if (r.chance(0.35)) {
      b.cash -= 300;
      n++;
    }
  if (r.chance(0.35)) ignite(w, hit);
  const cost = n * 180;
  c.money -= cost;
  if (n)
    w.say(
      c.id,
      'weather',
      `Violente tempête sur ${c.name} : ${n} bâtiments touchés, ${cost.toLocaleString('fr-FR')} € de dégâts`,
      { big: n > 5, x: hit.x, y: hit.y },
    );
}
const nearWater = (w: World, b: Building) => {
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) if (inMap(b.x + dx, b.y + dy) && w.isWater(idx(b.x + dx, b.y + dy))) return true;
  return false;
};
export function ignite(w: World, b: Building) {
  if (b.fire || b.type === 'park') return;
  b.fire = 1;
  w.dirtyBuildings.add(b.id);
  if (w.rng.chance(0.5))
    w.say(b.city, 'city', `Incendie : ${BUILDINGS[b.type].name.toLowerCase()} en flammes`, { x: b.x, y: b.y });
}
function fires(w: World) {
  const r = w.rng,
    hot = w.weather.kind === 'heatwave' ? 3 : w.weather.kind === 'rain' || w.weather.kind === 'snow' ? 0.3 : 1;
  for (const b of w.buildings.values()) {
    if (!b.fire) {
      if (r.chance(0.0000075 * hot * (b.type === 'ind' ? 3 : 1))) ignite(w, b);
      continue;
    }
    const cov = w.cover.fire[w.cellOf(b)];
    b.fire += 1;
    if (r.chance(0.04 + cov * 0.006 + (hot < 1 ? 0.2 : 0))) {
      b.fire = 0;
      w.dirtyBuildings.add(b.id);
      w.cities[b.city].money -= 300;
      continue;
    }
    if (r.chance(0.05 * hot)) {
      const n = [...w.buildings.values()].filter((o) => !o.fire && Math.abs(o.x - b.x) + Math.abs(o.y - b.y) <= 2);
      if (n.length) ignite(w, r.pick(n));
    }
    if (b.fire > 9 && b.type !== 'hall') {
      for (const id of b.res) {
        const a = w.agents.get(id);
        if (a) {
          remember(w, a, 'A tout perdu dans un incendie', -36);
          a.need.health = clamp(a.need.health - r.range(0, 30));
        }
      }
      w.say(b.city, 'city', `${BUILDINGS[b.type].name} détruit par le feu`, { x: b.x, y: b.y, big: true });
      w.cities[b.city].boost -= 1.5;
      w.removeBuilding(b);
    }
  }
}
export function forestDaily(w: World) {
  for (let k = 0; k < 40; k++) {
    const i = w.rng.int(0, CELLS - 1);
    if (w.tree[i] && w.tree[i] < 3 && w.rng.chance(0.3)) {
      w.tree[i]++;
      w.touch(i);
    } else if (
      !w.tree[i] &&
      !w.road[i] &&
      !w.at[i] &&
      !w.zone[i] &&
      !w.owner[i] &&
      !w.isWater(i) &&
      w.rng.chance(0.05)
    ) {
      const x = cx(i),
        y = cy(i);
      if (inMap(x + 1, y) && w.tree[idx(x + 1, y)]) {
        w.tree[i] = 1;
        w.touch(i);
      }
    }
  }
}

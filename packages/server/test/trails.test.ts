import {
  astride,
  beyond,
  bowl,
  brinks,
  cx,
  cy,
  fallsOf,
  idx,
  inMap,
  outlookOf,
  TRAIL,
  trailOf,
  WATER,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply, siteIssue } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { generateTerrain } from '../src/sim/geography.ts';
import { complete } from '../src/sim/mind.ts';
import { Rng } from '../src/sim/rng.ts';
import { blocked } from '../src/sim/ski.ts';
import { landOf, outlookDay, trailCall, trailDay, walkOf } from '../src/sim/trails.ts';
import type { World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const regions = (['alps', 'massif', 'rift'] as const).map((k) => createWorld(3, 160, k));
describe('grandes chutes', () => {
  it('une région neuve en a presque toujours une, avec sa falaise, son plateau et son bassin', () => {
    let many = 0;
    for (const w of regions)
      for (const q of brinks(w.places)) {
        many++;
        const at = (d: number) => {
          const [x, y] = [Math.round(q.x + Math.cos(q.way) * d), Math.round(q.y + Math.sin(q.way) * d)];
          return w.height[idx(x, y)];
        };
        // Calm water above, deep water below, and nothing in between but the air.
        expect(at(-1.6) - WATER).toBeGreaterThanOrEqual(4);
        expect(at(bowl(q.r))).toBeLessThan(WATER);
        expect(Math.abs(at(-1.6) - at(-3))).toBeLessThanOrEqual(1);
        for (let b = -8; b <= 8; b++)
          for (let a = -8; a <= 8; a++) {
            const [x, y] = [Math.round(q.x) + a, Math.round(q.y) + b];
            if (!inMap(x, y)) continue;
            const { out, side } = astride(q, x, y);
            // No tree in the falling water.
            if (Math.abs(beyond(q, x, y)) < 1.2 && out < bowl(q.r) && Math.abs(side) < q.r)
              expect(w.tree[idx(x, y)]).toBe(0);
          }
      }
    expect(many).toBeGreaterThan(1);
  });
  it('le bassin d’une chute n’est jamais coupé de sa rivière', () => {
    // Regions where the river turns at once under its fall: rock used to shut the way out.
    for (const [seed, kind] of [
      [2, 'alps'],
      [3, 'massif'],
      [6, 'isles'],
      [11, 'delta'],
    ] as const) {
      const { height, places } = generateTerrain(new Rng(seed), kind);
      for (const q of brinks(places)) {
        const from = [Math.round(q.x + Math.cos(q.way) * bowl(q.r)), Math.round(q.y + Math.sin(q.way) * bowl(q.r))],
          seen = new Set([idx(from[0], from[1])]),
          list = [from];
        for (const [x, y] of list)
          for (let b = -1; b <= 1; b++)
            for (let a = -1; a <= 1; a++) {
              if (!inMap(x + a, y + b) || seen.has(idx(x + a, y + b)) || height[idx(x + a, y + b)] >= WATER) continue;
              seen.add(idx(x + a, y + b));
              list.push([x + a, y + b]);
            }
        // Larger than any bowl: the water has gone on.
        expect(list.length, `${kind} ${seed} ${q.name}`).toBeGreaterThan(90);
      }
    }
  });
  it('comptées de la plus haute à la plus petite, elles disparaissent quand on les comble', () => {
    const w = createWorld(3, 160, 'massif'),
      l = fallsOf(w.places, w.height);
    expect(l.length).toBeGreaterThan(0);
    expect(l.map((f) => f.drop)).toEqual(l.map((f) => f.drop).sort((a, b) => b - a));
    w.height.fill(8);
    expect(fallsOf(w.places, w.height)).toEqual([]);
  });
});

/** Every trail a trailhead would have, on a coarse grid of the region. */
function* walks(w: World, mode = 0) {
  for (let y = 14; y < 146; y += 11)
    for (let x = 14; x < 146; x += 11) {
      const i = idx(x, y);
      if (blocked(w, i)) continue;
      const t = trailOf(landOf(w), x, y, 1, mode);
      if (t) yield { t, x, y };
    }
}
describe('sentiers', () => {
  it('une boucle continue, à pied sec, sans falaise ni maison', () => {
    let seen = 0,
      same = 0;
    for (const w of regions)
      for (const { t, x, y } of walks(w)) {
        seen++;
        expect(t.path[0]).toBe(t.path[t.path.length - 1]);
        expect(Math.max(Math.abs(cx(t.path[0]) - x), Math.abs(cy(t.path[0]) - y))).toBe(1);
        t.path.forEach((i, k) => {
          expect(blocked(w, i)).toBe(false);
          expect(Math.hypot(cx(i) - x, cy(i) - y)).toBeLessThanOrEqual(TRAIL.reach);
          if (!k) return;
          const j = t.path[k - 1];
          expect(Math.max(Math.abs(cx(i) - cx(j)), Math.abs(cy(i) - cy(j)))).toBe(1);
          expect(Math.abs(w.height[i] - w.height[j])).toBeLessThanOrEqual(3);
        });
        const out = new Set(t.path.slice(0, t.half));
        same += t.path.slice(t.half).filter((i) => out.has(i)).length / t.path.length;
      }
    expect(seen).toBeGreaterThan(40);
    // Most of the way home is another way.
    expect(same / seen).toBeLessThan(0.2);
  });
  it('la même terre donne toujours le même sentier, et le mode change le but', () => {
    const w = regions[0],
      [a, b] = [[...walks(w)], [...walks(w)]];
    expect(a).toEqual(b);
    for (const { t } of walks(w, 1)) expect(t.goal).toBe('summit');
    for (const { t } of walks(w, 2)) expect(['wood', 'lake', 'falls']).toContain(t.goal);
  });
});

/** A town with a hill and a wood at its door, and everything it takes to build. */
function country() {
  const g = withPlayer(4),
    { w, c } = g;
  run(w, 3);
  w.divine = true;
  c.money = 1e6;
  for (let y = c.y - 12; y <= c.y + 12; y++)
    for (let x = c.x + 8; x < c.x + 26; x++) {
      const i = idx(x, y);
      if (!inMap(x, y)) continue;
      if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
      w.road[i] = w.rail[i] = w.wall[i] = w.zone[i] = w.span[i] = 0;
      w.owner[i] = c.id + 1;
      w.tree[i] = 3;
      w.height[i] = 7 + Math.max(0, Math.round(9 - Math.hypot(x - c.x - 18, y - c.y)));
    }
  for (let x = c.x; x <= c.x + 8; x++) if (!w.at[idx(x, c.y)]) w.road[idx(x, c.y)] = 1;
  return g;
}
describe('départ de sentier et belvédère', () => {
  it('un départ de sentier envoie les gens au grand air, par beau temps seulement', () => {
    const { w, c } = country(),
      r = apply(w, c, { k: 'build', type: 'trail', x: c.x + 9, y: c.y });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    const b = w.of(c.id, 'trail')[0];
    b.ready = 0;
    b.on = true;
    Object.assign(w.weather, { kind: 'clear', temp: 19, wind: 0.2 });
    w.snowpack = 0;
    w.tick += 144;
    expect(walkOf(w, b)?.path.length).toBeGreaterThan(9);
    expect(trailCall(w, c, b)).toBeGreaterThan(4);
    expect(trailDay(w, c, b, 1).out).toContain('randonneur');
    const a = [...w.people(c.id)].find((p) => w.age(p) > 20)!,
      was = a.need.health;
    a.need.health = 50;
    Object.assign(a, { at: b.id, act: 'leisure' });
    complete(w, a);
    expect(a.need.health).toBeGreaterThan(50);
    expect(was).toBeGreaterThanOrEqual(0);
    Object.assign(w.weather, { kind: 'storm', wind: 0.95 });
    expect(trailCall(w, c, b)).toBe(0);
    expect(trailDay(w, c, b, 1).out).toContain('Personne');
  });
  it('un belvédère demande une chute tout près ; plus elle est haute, plus on vient de loin', () => {
    const { w, c } = country();
    w.places = w.places.filter((p) => !p.line && p.k !== 'falls');
    expect(siteIssue(w, c, 'lookout', c.x + 9, c.y)).toContain('chute');
    // A river that leaps into a hole, five cells from the plot.
    const [X, Y] = [c.x + 15, c.y - 6];
    w.places.push({ k: 'falls', name: 'Chutes d’essai', x: X, y: Y, r: 1.6, way: Math.PI / 2 });
    const dig = (drop: number) => {
      for (let b = -5; b <= 5; b++)
        for (let a = -4; a <= 4; a++) w.height[idx(X + a, Y + b)] = b < 0 ? WATER + drop : WATER - 2;
    };
    dig(6);
    expect(siteIssue(w, c, 'lookout', c.x + 9, c.y - 4)).toBe('');
    expect(outlookOf(fallsOf(w.places, w.height), c.x + 9, c.y - 4, 2)?.drop).toBe(6);
    for (let y = c.y - 4; y <= c.y; y++) w.road[idx(c.x + 8, y)] = 1;
    const r = apply(w, c, { k: 'build', type: 'lookout', x: c.x + 9, y: c.y - 4 });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    const b = w.of(c.id, 'lookout')[0];
    c.linked = true;
    for (const o of w.cities) if (o !== c) o.pop = 900;
    Object.assign(w.weather, { kind: 'clear', temp: 19, wind: 0.2 });
    const low = outlookDay(w, c, b, 6, 1).income;
    dig(14);
    expect(outlookDay(w, c, b, 6, 1).income).toBeGreaterThan(low);
    w.weather.kind = 'storm';
    expect(outlookDay(w, c, b, 6, 1).income).toBeLessThan(low);
  });
});

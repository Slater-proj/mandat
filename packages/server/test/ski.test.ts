import { cx, cy, DAYS_PER_YEAR, idx, MAP, SKI, SKIABLE, snowline, swath, TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply, siteIssue } from '../src/sim/commands.ts';
import { complete, decide } from '../src/sim/mind.ts';
import { alpine, resortDay, slopeOf, slopesCall } from '../src/sim/ski.ts';
import { run, withPlayer } from './helpers.ts';

/** A mountain beside the town: a round summit fourteen steps above its streets, wooded on its flanks. */
function mountain() {
  const g = withPlayer(4),
    { w, c } = g;
  run(w, 6);
  const X = c.x + 22,
    Y = c.y;
  for (let y = Y - 16; y <= Y + 16; y++)
    for (let x = c.x + 7; x < Math.min(MAP - 1, X + 16); x++) {
      const i = idx(x, y);
      if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
      w.road[i] = w.rail[i] = w.wall[i] = w.zone[i] = w.span[i] = 0;
      w.owner[i] = 1;
      w.tree[i] = 3;
      w.height[i] = 6 + Math.max(0, Math.round(14 - Math.hypot(x - X, y - Y)));
    }
  // The street that leads to the foot of it.
  for (let x = c.x; x <= c.x + 8; x++) if (!w.at[idx(x, Y)]) w.road[idx(x, Y)] = 1;
  w.divine = true;
  c.money = 1e6;
  return { ...g, X, Y };
}
function resort(mode = 0) {
  const g = mountain(),
    { w, c, Y } = g,
    r = apply(w, c, { k: 'build', type: 'ski', x: c.x + 9, y: Y - 1 });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  const b = w.of(c.id, 'ski')[0];
  b.ready = 0;
  b.on = true;
  b.mode = mode;
  w.tick += 144;
  Object.assign(w.weather, { kind: 'clear', temp: 2, wind: 0.2 });
  return { ...g, b };
}
describe('station de ski', () => {
  it('ne se construit qu’au pied d’un sommet, et dit pourquoi', () => {
    const { w, c, X, Y } = mountain();
    expect(alpine(w, c)).toBe(true);
    expect(siteIssue(w, c, 'ski', X - 12, Y - 1)).toBe('');
    expect(siteIssue(w, c, 'ski', X - 1, Y - 1)).toContain('sommet');
    w.height.fill(6);
    expect(siteIssue(w, c, 'ski', X - 12, Y - 1)).toContain(`${SKI.gain}`);
  });
  it('a une piste qui part du sommet, descend toujours et arrive aux remontées', () => {
    const { w, b, X, Y } = resort(),
      s = slopeOf(w, b)!;
    expect(Math.hypot(s.peak.x - X, s.peak.y - Y)).toBeLessThan(2);
    expect(s.run[0]).toBe(idx(s.peak.x, s.peak.y));
    for (let k = 1; k < s.run.length; k++) {
      const [p, q] = [s.run[k - 1], s.run[k]];
      expect(Math.max(Math.abs(cx(p) - cx(q)), Math.abs(cy(p) - cy(q)))).toBe(1);
      expect(w.height[q]).toBeLessThanOrEqual(w.height[p]);
      expect(w.at[q]).toBe(0);
    }
    const end = s.run[s.run.length - 1];
    expect(cx(end)).toBeGreaterThanOrEqual(b.x - 1);
    expect(cx(end)).toBeLessThanOrEqual(b.x + b.n);
  });
  it('contourne ce qu’on bâtit sur la piste, et ferme si plus rien ne passe', () => {
    const { w, b } = resort(),
      was = slopeOf(w, b)!.run,
      mid = was[was.length >> 1];
    w.wall[mid] = 1;
    w.tick += 144;
    expect(slopeOf(w, b)!.run).not.toContain(mid);
    for (let y = b.y - 14; y <= b.y + 14; y++) w.wall[idx(b.x + 5, y)] = 1;
    for (let x = b.x; x <= b.x + 5; x++) for (const y of [b.y - 14, b.y + 14]) w.wall[idx(x, y)] = 1;
    w.tick += 144;
    // A wall across the whole mountain.
    for (let y = 0; y < MAP; y++) w.wall[idx(b.x + 5, y)] = 1;
    expect(slopeOf(w, b)).toBeNull();
    expect(resortDay(w, w.cities[0], b, 16, 1).income).toBe(0);
  });
  it('vit de la neige : skieurs l’hiver, marcheurs l’été, plus longtemps avec des canons', () => {
    const at = (turn: number, pack: number, mode = 0) => {
      const { w, c, b } = resort(mode);
      w.tick = Math.round((((turn - 1 / 3 + 4) % 4) / 4) * DAYS_PER_YEAR * TICKS_PER_DAY);
      w.snowpack = pack;
      w.weather.temp = turn > 1.5 && turn < 3 ? 20 : 0;
      const s = slopeOf(w, b)!,
        d = resortDay(w, c, b, 16, 1);
      return { snow: s.snow, call: slopesCall(w, c, b), ...d };
    };
    const winter = at(0.3, 30),
      thin = at(0.3, 0),
      guns = at(0.3, 0, 1),
      summer = at(2.2, 0);
    expect(winter.snow).toBe(1);
    expect(winter.out).toContain('skieurs');
    expect(summer.snow).toBeLessThan(SKIABLE);
    expect(summer.out).toContain('randonneurs');
    expect(guns.snow).toBeGreaterThan(thin.snow);
    expect(winter.income).toBeGreaterThan(summer.income);
    expect(winter.call).toBeGreaterThan(summer.call);
    expect(summer.call).toBeGreaterThan(0);
  });
  it('coupe les arbres de la piste, et eux seuls', () => {
    const { w, c, b } = resort(),
      s = slopeOf(w, b)!,
      cut = swath(s.run),
      all = w.tree.reduce((n, t) => n + (t ? 1 : 0), 0);
    resortDay(w, c, b, 16, 1);
    for (const i of s.run) expect(w.tree[i]).toBe(0);
    expect(all - w.tree.reduce((n, t) => n + (t ? 1 : 0), 0)).toBeLessThanOrEqual(cut.size);
  });
  it('attire les habitants les jours de neige et de soleil', () => {
    const { w, c, b } = resort();
    w.snowpack = 40;
    w.tick += (10 - (w.tick % 144) / 6) * 6;
    const l = [...w.people(c.id)].filter((a) => w.age(a) > 15 && w.age(a) < 60);
    let up = 0;
    for (const a of l) {
      a.need.fun = 5;
      a.need.energy = a.need.food = a.need.health = 90;
      a.job = 0;
      decide(w, a);
      if (a.act === 'leisure' && a.at === b.id) up++;
    }
    expect(up).toBeGreaterThan(l.length * 0.2);
    // And they come home with something to tell, or with a leg in plaster.
    for (let k = 0; k < 60; k++) for (const a of l) if (a.at === b.id) complete(w, a);
    expect(l.some((a) => a.mem.some((m) => /poudreuse|chute à ski/.test(JSON.stringify(m))))).toBe(true);
  });
  it('la neige tient plus haut l’été que l’hiver', () => {
    expect(snowline(0.3)).toBeLessThan(snowline(1.2));
    expect(snowline(1.2)).toBeLessThan(snowline(2.2));
  });
});

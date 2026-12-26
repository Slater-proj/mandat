/**
 * What a rocket does to those who live below it: the roar that shakes the beds, the wave that cracks the windows, and, the
 * day one blows up, the pieces that rain on the roofs. All of it is counted from the middle of the pad: see `SHOCK`.
 */
import { EVACUATED, idx, inMap, isGreen, MUFFLED, type RocketId, SHOCK } from '@mandat/shared';
import { call } from './calls.ts';
import { rel } from './crises.ts';
import { ignite, igniteTree } from './fire.ts';
import { collapse, harm } from './hazards.ts';
import { scare } from './hunting.ts';
import { notice } from './marches.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import type { Agent, Building, City, World } from './world.ts';

/** How hard each rocket hits: 1 for the medium one. */
const FORCE: Record<RocketId, number> = { stand: 0.45, light: 0.65, medium: 1, giant: 1.6 };
/** Days during which nothing flies after an accident. */
const PROBE: Record<RocketId, number> = { stand: 3, light: 7, medium: 11, giant: 16 };
/** Grievances above which the neighbours write to the town hall, then above which they walk to it. */
export const LETTER = 14,
  FED_UP = 34;

/** Everything standing within `r` cells of a pad, with how close it is: 1 in the middle, 0 at the edge. */
function* around(w: World, pad: Building, r: number): Generator<[Building, number]> {
  const [x, y] = [pad.x + pad.n / 2, pad.y + pad.n / 2];
  for (const b of [...w.buildings.values()]) {
    if (b === pad || b.dead) continue;
    const d = Math.hypot(b.x + b.n / 2 - x, b.y + b.n / 2 - y);
    if (d < r) yield [b, 1 - d / r];
  }
}
const tenants = (w: World, b: Building) =>
  b.res.map((id) => w.agents.get(id)).filter((a): a is Agent => !!a && w.age(a) >= 14);
/** Engines at full power. `home`: a stage comes back faster than sound, and claps twice. */
export function roar(w: World, c: City, pad: Building, rocket: RocketId, home = false) {
  const S = SHOCK[rocket],
    damp = pad.mode === MUFFLED ? 0.65 : 1,
    loud = FORCE[rocket] * damp * (home ? 0.6 : 1),
    abroad = new Map<number, number>();
  let homes = 0,
    panes = 0,
    bill = 0;
  for (const [b, k] of around(w, pad, S.roar * damp)) {
    if (b.type !== 'res') continue;
    // Double glazing paid by the town keeps half of it out.
    const v = k * loud * (b.city === c.id ? 1 - c.orbit.soft * 0.5 : 1);
    if (v < 0.08) continue;
    const l = tenants(w, b);
    if (!l.length) continue;
    homes++;
    if (b.city !== c.id) abroad.set(b.city, (abroad.get(b.city) ?? 0) + v);
    for (const a of l) {
      if (b.city === c.id) a.trust = clamp(a.trust - v * 7);
      a.need.fun = clamp(a.need.fun - v * 8);
      if (v > 0.25 && w.rng.chance(0.4))
        remember(
          w,
          a,
          home ? 'Double détonation dans le ciel : j’ai cru à une bombe' : 'La fusée a fait trembler toute la maison',
          -Math.round(6 + v * 14),
        );
    }
  }
  if (S.glass)
    for (const [b, k] of around(w, pad, S.glass * damp)) {
      if (isGreen(b.type) || b.site || b.ready > w.tick || !w.rng.chance(k * 1.6 * (home ? 0.5 : 1))) continue;
      // A window is a window: this wears a house, it never brings it down.
      const was = b.hp;
      b.hp = Math.max(Math.min(was, 12), was - k * 9 * loud);
      w.dirtyBuildings.add(b.id);
      if (panes++ < 5) w.fx.push({ k: 'street', t: 'smash', x: b.x + b.n / 2, y: b.y + b.n / 2, d: b.id });
      bill += Math.round((30 + 170 * k) * b.n * (1 + b.lv * 0.4));
      for (const a of tenants(w, b)) if (w.rng.chance(0.5)) remember(w, a, 'Nos vitres ont éclaté au décollage', -16);
    }
  scare(w, pad.x + pad.n / 2, pad.y + pad.n / 2, S.roar * damp, 60 * loud);
  c.money -= bill;
  c.orbit.anger = Math.round(c.orbit.anger + homes * loud * 0.5 + panes * 0.8);
  for (const [o, v] of abroad) rel(w, c, o, -Math.min(9, Math.ceil(v)));
  if (panes)
    w.say(
      c.id,
      'city',
      `L’onde de choc ${home ? 'du retour' : 'du décollage'} a fendu les vitres de ${panes} bâtiment${panes > 1 ? 's' : ''} à ${c.name}. La ville paie ${bill.toLocaleString('fr-FR')} €`,
      { x: pad.x, y: pad.y, big: panes > 12 },
    );
  else if (homes > 12)
    w.say(c.id, 'city', `Le centre spatial a réveillé ${homes} immeubles et maisons à ${c.name}`, {
      x: pad.x,
      y: pad.y,
    });
  return { homes, panes, bill };
}
/** It blew up: what was in the tanks burns, what was in the air comes down. */
export function fallout(w: World, c: City, pad: Building, rocket: RocketId) {
  const S = SHOCK[rocket],
    power = FORCE[rocket],
    empty = pad.mode === EVACUATED,
    [X, Y] = [pad.x + pad.n / 2, pad.y + pad.n / 2],
    abroad = new Map<number, number>();
  let hit = 0,
    lost = 0,
    hurt = 0,
    dead = 0,
    calls = 0;
  for (const [b, k] of around(w, pad, S.fire)) {
    // Pieces fall here and there: close by nothing escapes, further away most roofs are spared.
    if (isGreen(b.type) || !w.rng.chance(0.15 + k * 1.1)) continue;
    hit++;
    if (b.city !== c.id) abroad.set(b.city, (abroad.get(b.city) ?? 0) + 1);
    // The street had been emptied: nobody inside, and engines waiting at the corner.
    if (!empty)
      for (const id of new Set([...b.res, ...b.work])) {
        const a = w.agents.get(id);
        if (!a || a.at !== b.id || !w.rng.chance(0.3 + k * 0.7)) continue;
        hurt++;
        if (
          harm(
            w,
            a,
            w.rng.range(15, 45 + 70 * k * power),
            'Des débris de fusée sont tombés sur nous',
            'explosion d’une fusée',
          )
        )
          dead++;
        else if (calls < 4 && call(w, w.cities[b.city], 'malaise', { b, who: a })) calls++;
      }
    b.hp -= k * power * w.rng.range(35, 110) * (empty ? 0.6 : 1);
    w.dirtyBuildings.add(b.id);
    if (b.hp <= 0 && !empty) {
      lost++;
      collapse(w, b, 'éventré par les débris de la fusée', false);
      continue;
    }
    b.hp = Math.max(4, b.hp);
    if (w.rng.chance((0.12 + k * 0.5) * Math.min(1, power))) ignite(w, b);
  }
  for (let i = 0, n = Math.round(14 * power); i < n; i++) {
    const a = w.rng.range(0, 6.283),
      d = w.rng.range(pad.n * 0.6, S.fire),
      [x, y] = [Math.floor(X + Math.cos(a) * d), Math.floor(Y + Math.sin(a) * d)];
    if (inMap(x, y)) igniteTree(w, idx(x, y));
  }
  scare(w, X, Y, S.roar, 95);
  c.orbit.probe = PROBE[rocket];
  c.orbit.anger += Math.round(hit * 2 + hurt * 2 + dead * 8);
  c.boost -= Math.min(9, hit * 0.15 + dead * 1.5);
  // Families are compensated, whoever governs them.
  c.money -= hit * 260 + dead * 1400;
  for (const a of w.people(c.id)) {
    const h = w.buildings.get(a.home),
      d = h ? Math.hypot(h.x - X, h.y - Y) : 99;
    a.trust = clamp(a.trust - Math.min(6, dead * 0.7 + hit * 0.05) - (d < S.roar ? (1 - d / S.roar) * 12 * power : 0));
  }
  for (const [o, v] of abroad) rel(w, c, o, -Math.min(30, 6 + v * 2));
  if (hit)
    w.say(
      c.id,
      'region',
      `Débris de fusée sur ${c.name} : ${hit} bâtiment${hit > 1 ? 's' : ''} touché${hit > 1 ? 's' : ''}${lost ? `, ${lost} détruit${lost > 1 ? 's' : ''}` : ''}${
        empty
          ? '. Le périmètre avait été évacué, personne n’est blessé'
          : hurt
            ? `, ${hurt} victime${hurt > 1 ? 's' : ''}${dead ? `, dont ${dead} mort${dead > 1 ? 's' : ''}` : ''}`
            : ''
      }`,
      { x: pad.x, y: pad.y, big: true },
    );
  return { hit, lost, hurt, dead };
}
/** People who hear the engines from their bed, the angriest first. */
export function within(w: World, c: City, pad: Building, rocket: RocketId): Agent[] {
  const l: [Agent, number][] = [];
  for (const [b, k] of around(w, pad, SHOCK[rocket].roar))
    if (b.type === 'res' && b.city === c.id) for (const a of tenants(w, b)) l.push([a, k]);
  return l.sort((p, q) => q[1] - p[1] || p[0].id - q[0].id).map((q) => q[0]);
}
/** Anger fades with silence. Above a point, the neighbours take to the street. */
export function grudges(w: World, c: City, pad: Building | undefined) {
  const q = c.orbit;
  if (q.probe > 0) q.probe--;
  if (!q.anger) return;
  if (q.anger > FED_UP && pad && (c.cool.rockets ?? 0) <= w.day && !w.marches.some((m) => m.city === c.id)) {
    // A town hall that writes its own answer pays for the windows; the others hear about it under their balcony.
    if (!c.player && c.money > soundproof(w, c, pad) * 4) return void insulate(w, c, pad);
    if (notice(w, c, 'rockets', within(w, c, pad, 'giant'))) {
      c.cool.rockets = w.day + 40;
      q.anger = Math.round(q.anger * 0.6);
      return;
    }
  }
  q.anger = Math.max(0, Math.floor(q.anger * 0.97));
}
/** Price of double glazing for every home that hears the engines. */
export function soundproof(w: World, c: City, pad: Building): number {
  let homes = 0;
  for (const [b] of around(w, pad, SHOCK.giant.roar)) if (b.type === 'res' && b.city === c.id) homes += 1 + b.lv * 0.6;
  return 600 + Math.round(homes) * 70;
}
export function insulate(w: World, c: City, pad: Building) {
  c.money -= c.player ? 0 : soundproof(w, c, pad);
  c.orbit.soft = 1;
  c.orbit.anger = 0;
  for (const a of within(w, c, pad, 'giant')) a.trust = clamp(a.trust + 5);
  w.say(c.id, 'city', `${c.name} pose du double vitrage autour du centre spatial`, { x: pad.x, y: pad.y });
}
/** Is a sky fit for a launch? Nobody lights an engine under a thunderstorm. */
export const clear = (w: World) => !['storm', 'blizzard', 'hurricane'].includes(w.weather.kind);

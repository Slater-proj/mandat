/** The race to orbit: missions prepared at the space centre, alone or with a friend, and what they change on the ground. */
import { ALOFT, flightCode, launchOdds, MISSION_IDS, MISSIONS, type MissionId, SHARE_SPACE } from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { fame, learn, levelOf, mayorOf } from './crafts.ts';
import { rel } from './crises.ts';
import { reseed } from './fauna.ts';
import { collapse } from './hazards.ts';
import { remember } from './people.ts';
import { clear, fallout, grudges, roar } from './thunder.ts';
import { signed } from './treaties.ts';
import { atWar } from './war.ts';
import type { City, World } from './world.ts';

/** Friends share what they see from above. */
const friends = (w: World, a: City, b: City) => a.allies.includes(b.id) || signed(w, a.id, b.id, 'science');
export const flown = (c: City, m: MissionId) => c.orbit.done.includes(m);
/** The city, or one of its friends, has this in orbit. */
export const served = (w: World, c: City, m: MissionId) =>
  flown(c, m) || w.cities.some((o) => o !== c && o.founded && flown(o, m) && friends(w, c, o));

/** What stands between a city and a mission, or ''. */
export function missionIssue(w: World, c: City, m: MissionId): string {
  const d: { after?: string; mind: number } = MISSIONS[m];
  if (flown(c, m)) return 'Déjà accomplie';
  if (c.orbit.cur) return 'Une mission est déjà en préparation';
  if (c.orbit.probe) return `Enquête après l’accident : encore ${c.orbit.probe} j`;
  if (!w.of(c.id, 'spaceport').some((b) => b.on)) return 'Il faut un centre spatial en service';
  if (d.after && !flown(c, d.after as MissionId)) return `Après : ${MISSIONS[d.after as MissionId].name}`;
  if (w.opts.progress && levelOf(c, 'mind') < d.mind) return `Savoir, niveau ${d.mind}`;
  return '';
}
export function startMission(w: World, c: City, m: MissionId, pal: number): Result {
  const issue = missionIssue(w, c, m);
  if (issue) return no(issue);
  const o = pal >= 0 ? w.cities[pal] : undefined,
    share = o ? Math.round(MISSIONS[m].cost * SHARE_SPACE) : 0,
    mine = MISSIONS[m].cost - share;
  if (pal >= 0) {
    if (!o?.founded || o === c) return no('Ville inconnue');
    if (!friends(w, c, o)) return no('Seule une alliée ou une partenaire scientifique partage un programme');
    if (o.player) return no('Un autre joueur dirige cette ville : signez plutôt un accord scientifique');
    if (o.money < share * 1.6) return no(`${o.name} n’a pas les moyens`);
  }
  if (c.money < mine) return no(`Il faut ${mine.toLocaleString('fr-FR')} €`);
  c.money -= mine;
  if (o) {
    o.money -= share;
    rel(w, c, o.id, 6);
  }
  Object.assign(c.orbit, { cur: m, left: MISSIONS[m].days, pal: o ? o.id : -1 });
  w.say(
    c.id,
    'region',
    `${c.name}${o ? ` et ${o.name}` : ''} prépare${o ? 'nt' : ''} une mission : ${MISSIONS[m].name}`,
    {
      big: true,
    },
  );
  return { ...ok('Programme lancé'), cost: mine };
}
/** Pieces take a while to come down: the sky first, the roofs afterwards. */
export function orbitTick(w: World) {
  for (const c of w.cities) {
    const q = c.orbit;
    if (!q.fall || w.tick < q.fall) continue;
    q.fall = 0;
    const pad = w.of(c.id, 'spaceport')[0];
    if (!pad) continue;
    fallout(w, c, pad, q.wreck);
    if (pad.hp <= 0) collapse(w, pad, 'le pas de tir a brûlé avec la fusée');
  }
}
/** Every afternoon, at the hour of the launches. */
export function orbitDaily(w: World, c: City) {
  const q = c.orbit;
  grudges(w, c, w.of(c.id, 'spaceport')[0]);
  if (flown(c, 'moon')) {
    c.stock.ore += 45;
    c.stock.cobalt += 8;
  }
  const pad = w.of(c.id, 'spaceport').find((b) => b.on);
  if (q.aloft && --q.aloft === 0 && pad) {
    // Down again, flat on its belly then upright: whoever is there looks up once more.
    w.fx.push({ k: 'launch', x: pad.x + pad.n / 2, y: pad.y + pad.n / 2, r: flightCode('giant', 3) });
    w.say(c.id, 'region', `Le vaisseau de ${c.name} est rentré sur Terre, debout`, { x: pad.x, y: pad.y });
    roar(w, c, pad, 'giant', true);
  }
  if (!q.cur) return;
  if (!pad) return; // no current, no staff: the countdown waits
  if (q.left > 0) q.left--;
  if (q.left > 0) return;
  if (!clear(w)) {
    // Nobody lights an engine under a thunderstorm: same hour tomorrow.
    if (w.rng.chance(0.5))
      w.say(c.id, 'region', `Tir reporté à ${c.name} : le ciel est trop mauvais`, { x: pad.x, y: pad.y });
    return;
  }
  const m = q.cur,
    d = MISSIONS[m],
    o = w.cities[q.pal],
    x = pad.x + pad.n / 2,
    y = pad.y + pad.n / 2,
    good = w.rng.chance(launchOdds(levelOf(c, 'mind'), q.flights, q.fails)),
    // An engine that breaks on its stand costs an engine.
    bench = d.rocket === 'stand';
  q.cur = '';
  q.pal = -1;
  if (!good) {
    q.fails++;
    w.fx.push({ k: 'launch', x, y, r: flightCode(d.rocket, 2) });
    c.boost -= bench ? 1 : 4;
    learn(w, c, 'mind', 25);
    c.money += Math.round(d.cost * 0.3);
    pad.hp -= bench ? 12 : 45;
    q.wreck = d.rocket;
    q.fall = w.tick + 1;
    roar(w, c, pad, d.rocket);
    w.say(
      c.id,
      'region',
      bench
        ? `Le moteur a explosé sur son banc à ${c.name}. Les ingénieurs savent pourquoi.`
        : `Échec au décollage : ${d.name} explose au-dessus de ${c.name}. Les ingénieurs savent pourquoi.`,
      {
        big: !bench,
        x: pad.x,
        y: pad.y,
      },
    );
    return;
  }
  w.fx.push({ k: 'launch', x, y, r: flightCode(d.rocket, 1) });
  roar(w, c, pad, d.rocket);
  if (d.rocket === 'giant') q.aloft = ALOFT;
  q.flights++;
  q.fails = 0;
  q.done.push(m);
  const first = w.firsts[m] === undefined;
  if (first) w.firsts[m] = c.name;
  for (const k of o ? [c, o] : [c]) {
    k.boost += bench ? 1 : first ? 9 : 5;
    learn(w, k, 'mind', first ? 60 : 30);
    for (const a of w.people(k.id))
      if (w.rng.chance(bench ? 0 : 0.3)) remember(w, a, `A vu décoller « ${d.name} »`, 14);
  }
  fame(w, mayorOf(w, c), bench ? 15 : first ? 160 : 80);
  w.say(c.id, 'region', `${d.name} : mission accomplie${first ? `, ${c.name} est la première` : ''}`, {
    big: true,
    x: pad.x,
    y: pad.y,
  });
  if (m === 'ark') reseed(w);
}
/** An NPC town hall with money and scholars looks up. */
export function orbitPlan(w: World, c: City, reserve: number) {
  if (c.orbit.cur || atWar(w, c.id)) return;
  const m = MISSION_IDS.find((k) => !missionIssue(w, c, k));
  if (!m || c.money < MISSIONS[m].cost + reserve) return;
  startMission(w, c, m, -1);
}

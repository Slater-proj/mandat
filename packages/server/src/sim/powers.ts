/**
 * Powers beyond the map. A small town only trades with them. A great one is noticed: some day a letter comes, and it can
 * be paid, talked down, or refused, which means missiles over the roofs and an empty harbour for a few days.
 */
import { AGES, POWERS_FAR, type ThreatDTO } from '@mandat/shared';
import { shieldOf } from './atom.ts';
import { hurt, mid } from './battle.ts';
import { fame, mayorOf } from './crafts.ts';
import { revenue } from './finance.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { atWar, might } from './war.ts';
import type { City, World } from './world.ts';

/** Days to answer, days of strikes, days of peace afterwards. */
const ANSWER = 5,
  STRIKES = 5,
  CALM = 100;
/** Age from which the outside world pays attention. */
const NOTICED = 4;

/** Odds that talking works: good relations, allies, an army, and above all a warhead. */
export function talkOdds(w: World, c: City, t: ThreatDTO): number {
  return clamp(
    0.12 +
      c.far[t.power] / 220 +
      c.allies.length * 0.1 +
      Math.min(0.25, (might(w, c.id) / Math.max(1, t.force)) * 0.2) +
      (c.heads ? 0.4 : 0) +
      c.persona.skill / 900,
    0.05,
    0.92,
  );
}
export function threaten(w: World, c: City, power: number): ThreatDTO {
  const P = POWERS_FAR[power];
  w.threat = {
    power,
    city: c.id,
    stage: 'ultimatum',
    until: w.day + ANSWER,
    tribute: Math.round((revenue(c) * w.rng.range(1.2, 2.4) + Math.max(0, c.money) * 0.12) / 500) * 500 + 1000,
    force: Math.round(12 + c.pop / 50 + 10 * P.bite),
    hit: 0,
    shot: 0,
    talked: false,
  };
  w.say(
    c.id,
    'war',
    `Ultimatum : ${P.name} exige ${w.threat.tribute.toLocaleString('fr-FR')} € de ${c.name} sous ${ANSWER} jours`,
    {
      big: true,
    },
  );
  return w.threat;
}
export function answerThreat(w: World, c: City, how: 'pay' | 'talk' | 'refuse'): Result {
  const t = w.threat;
  if (!t || t.city !== c.id) return no('Personne ne vous menace');
  const P = POWERS_FAR[t.power];
  if (how === 'pay') {
    // Paying under fire costs more than paying in time.
    const sum = Math.round(t.tribute * (t.stage === 'strikes' ? 1.5 : 1));
    if (c.money < sum) return no(`Il faut ${sum.toLocaleString('fr-FR')} €`);
    c.money -= sum;
    c.boost -= 5;
    c.far[t.power] = clamp(c.far[t.power] + 12);
    close(w, c, `${c.name} paie ${P.name}. Les sirènes se taisent.`);
    return { ...ok('Payé. Ils ont dit « à bientôt ».'), cost: sum };
  }
  if (t.stage === 'strikes') return no('Ils n’écoutent plus : payer, ou tenir');
  if (how === 'talk') {
    if (t.talked) return no('Ils ont déjà raccroché une fois');
    t.talked = true;
    if (w.rng.chance(talkOdds(w, c, t))) {
      c.boost += 4;
      c.far[t.power] = clamp(c.far[t.power] + 6);
      close(w, c, `${P.name} retire son ultimatum après une nuit de négociations avec ${c.name}`);
      return ok('Ils reculent. Personne ne dira pourquoi.');
    }
    t.tribute = Math.round(t.tribute * 0.8);
    return ok(`Refus. Ils acceptent seulement de baisser la somme : ${t.tribute.toLocaleString('fr-FR')} €`);
  }
  strike(w, c, t);
  return ok('Vous refusez. Mettez les habitants à l’abri.');
}
function strike(w: World, c: City, t: ThreatDTO) {
  t.stage = 'strikes';
  t.until = w.day + STRIKES;
  c.alert = Math.max(c.alert, w.tick + 144);
  c.boost += 2; // a city that says no stands a little taller, at first
  w.say(
    c.id,
    'war',
    `${POWERS_FAR[t.power].name} ferme le port et les routes de ${c.name}. Premiers missiles dans la nuit.`,
    { big: true },
  );
}
function close(w: World, c: City, text: string) {
  c.stood++;
  c.cool.threat = w.day + CALM;
  w.threat = null;
  w.say(c.id, 'war', text, { big: true });
}
/** Missiles fall at random hours. Batteries and shelters decide what is left in the morning. */
export function powersTick(w: World) {
  const t = w.threat;
  if (t?.stage !== 'strikes' || w.tick % 6) return;
  const c = w.cities[t.city];
  if (!c.founded || !w.rng.chance((t.force / 60) * 0.16)) return;
  const l = [...w.buildings.values()].filter((b) => b.city === c.id && !b.dead),
    // They aim at what makes the city rich, and often miss.
    rich = l.filter((b) => b.n > 2 && b.type !== 'hall'),
    b = w.rng.pick(rich.length && w.rng.chance(0.55) ? rich : l);
  if (!b) return;
  const m = mid(b);
  if (w.rng.chance(shieldOf(w, c) * 0.9)) {
    t.shot++;
    w.fx.push({ k: 'down', x: m.x, y: m.y, r: 2 });
    return;
  }
  t.hit++;
  c.alert = Math.max(c.alert, w.tick + 30);
  w.fx.push({ k: 'boom', x: m.x, y: m.y, r: 1.8 });
  hurt(w, b, w.rng.range(45, 110));
}
/** `awake`: is somebody there to answer? Nobody comes home to a ruined city because of a letter they never read. */
export function powersDaily(w: World, awake: (c: City) => boolean) {
  for (const c of w.cities)
    if (c.founded && w.day % 6 === 0)
      c.far = c.far.map((v) => Math.round((v + Math.sign(50 - v) * Math.min(1, Math.abs(50 - v))) * 10) / 10);
  const t = w.threat;
  if (t) {
    const c = w.cities[t.city];
    if (!c.founded) w.threat = null;
    else if (t.stage === 'ultimatum') {
      if (!c.player || !awake(c)) advise(w, c, t);
      if (w.threat === t && t.stage === 'ultimatum' && w.day >= t.until) strike(w, c, t);
    } else if (w.day >= t.until) {
      const held = t.shot >= t.hit;
      c.far[t.power] = clamp(c.far[t.power] + (held ? 10 : 0));
      c.boost += held ? 9 : 3;
      fame(w, mayorOf(w, c), held ? 60 : 25);
      close(
        w,
        c,
        `${POWERS_FAR[t.power].name} se retire. ${c.name} compte ${t.hit} impact${t.hit > 1 ? 's' : ''} et ${t.shot} missile${t.shot > 1 ? 's' : ''} abattu${t.shot > 1 ? 's' : ''}.`,
      );
    }
    return;
  }
  if (!w.opts.powers) return;
  for (const c of w.cities) {
    if (
      !c.founded ||
      c.best < NOTICED ||
      c.pop < AGES[NOTICED].pop * 0.8 ||
      (c.cool.threat ?? 0) > w.day ||
      atWar(w, c.id)
    )
      continue;
    if (c.player && !awake(c)) continue;
    const p = POWERS_FAR.findIndex((P, i) =>
      w.rng.chance(0.0045 * P.bite * w.opts.powers * (1.35 - c.far[i] / 75) * (c.heads ? 0.4 : 1)),
    );
    if (p >= 0) {
      threaten(w, c, p);
      return;
    }
  }
}
/** An autonomous mayor, or a deputy left alone, answers a letter according to their nerves and their means. */
function advise(w: World, c: City, t: ThreatDTO) {
  if (!t.talked && w.rng.chance(0.6)) {
    answerThreat(w, c, 'talk');
    return;
  }
  if (w.day < t.until - 1) return;
  const proud = !c.player && c.persona.security > 25 && shieldOf(w, c) > 0.3;
  if (proud || answerThreat(w, c, 'pay').ok === false) answerThreat(w, c, 'refuse');
}

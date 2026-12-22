/** Out of office: what a beaten mayor does before being able to return. */
import { ANCHOR_RUN, BAN_DAYS, type Command, EXILE_JOBS } from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { clamp } from './rng.ts';
import type { City, Player, World } from './world.ts';

export function lose(w: World, p: Player, c: City, banned = false) {
  p.city = -1;
  p.home = c.id;
  p.fund = Math.max(p.fund, 500);
  // Still known in their city, but the seat has to be earned back.
  p.anchor[c.id] = Math.min(18, 8 + p.reputation * 0.1);
  if (banned) p.ban = w.day + BAN_DAYS;
}
export function exileDaily(w: World) {
  for (const p of w.players) {
    for (const c of w.cities)
      if (c.id !== p.home && c.id !== p.city) p.anchor[c.id] = Math.max(0, (p.anchor[c.id] ?? 0) - 0.05);
    if (p.city >= 0 || p.home < 0) continue;
    const c = w.cities[p.home],
      j = p.job;
    p.anchor[c.id] = clamp((p.anchor[c.id] ?? 0) + 0.22 + (j === 'association' ? 0.2 : 0));
    if (j === 'advisor') p.reputation = clamp(p.reputation + 0.16);
    else if (p.reputation < 45) p.reputation += 0.04;
    p.fund += j === 'entrepreneur' ? 85 : 18;
    if (j === 'journalist' && !c.player && w.rng.chance(0.03 + c.dirt / 700)) {
      c.dirt = clamp(c.dirt + 3);
      c.boost -= 2.5;
      p.anchor[c.id] = clamp(p.anchor[c.id] + 2);
      w.say(c.id, 'politics', `Enquête de ${p.name} sur la gestion de ${c.mayorName}`);
    }
  }
}
const WAIT: Record<string, number> = { settle: 12, job: 4, oped: 4, probe: 10, canvass: 2 };
export function exile(w: World, p: Player, m: Extract<Command, { k: 'exile' }>): Result {
  if (p.city >= 0) return no('Vous êtes en fonction');
  const c = w.cities[m.city];
  if (!c?.founded) return no('Ville inconnue');
  const wait = (p.cool[m.id] ?? 0) - w.day;
  if (wait > 0) return no(`Encore ${wait} jour${wait > 1 ? 's' : ''} d’attente`);
  const dn = () => {
      p.cool[m.id] = w.day + WAIT[m.id];
    },
    r = w.rng;
  if (m.id === 'settle') {
    if (p.home === c.id) return no('Vous y habitez déjà');
    dn();
    p.home = c.id;
    return ok(`Vous emménagez à ${c.name}. Tout est à refaire.`);
  }
  if (m.id === 'job') {
    if (!m.job || !EXILE_JOBS[m.job]) return no('Activité inconnue');
    dn();
    p.job = m.job;
    return ok(`Nouvelle activité : ${EXILE_JOBS[m.job].name.toLowerCase()}`);
  }
  if (p.home !== c.id) return no(`Il faut habiter ${c.name}`);
  const up = (v: number) => {
    p.anchor[c.id] = clamp(p.anchor[c.id] + v);
  };
  if (m.id === 'oped') {
    dn();
    up(3);
    let n = 0;
    for (const a of w.people(c.id))
      if (a.trust < 55 && r.chance(0.35)) {
        a.trust = clamp(a.trust - 3);
        n++;
      }
    return ok(`${n} habitants ont lu votre tribune et approuvent`);
  }
  if (m.id === 'canvass') {
    dn();
    up(1.6);
    p.reputation = clamp(p.reputation + 0.6);
    return ok('Une soirée de porte-à-porte. On vous reconnaît.');
  }
  dn();
  if (r.chance(0.15 + c.dirt / 90 + (p.job === 'journalist' ? 0.15 : 0))) {
    c.dirt = clamp(c.dirt + 10);
    c.boost -= 7;
    up(7);
    w.say(c.id, 'politics', `${p.name} révèle des irrégularités à la mairie de ${c.name}`, { big: true });
    return ok('Votre dossier fait la une');
  }
  p.reputation = clamp(p.reputation - 4);
  return ok('Rien de solide : on vous accuse d’acharnement');
}
export function mayRun(w: World, p: Player, c: City): string {
  if (p.city === c.id) return '';
  if (p.ban > w.day) return `Inéligible encore ${p.ban - w.day} jours après votre destitution`;
  const a = Math.floor(p.anchor[c.id] ?? 0);
  return a < ANCHOR_RUN
    ? `Implantation insuffisante à ${c.name} : ${a} sur ${ANCHOR_RUN}. Vivez-y et faites-vous connaître.`
    : '';
}

/** Out of office: what a beaten mayor does before being able to return. */
import { ANCHOR_RUN, BAN_DAYS, type Command, ROLES } from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { houseDaily } from './house.ts';
import { install } from './politics.ts';
import { clamp } from './rng.ts';
import { salary } from './roles.ts';
import type { City, Player, World } from './world.ts';

export function lose(w: World, p: Player, c: City, banned = false) {
  p.city = -1;
  if (p.mode === 'mayor') p.mode = 'citizen';
  p.home = c.id;
  p.fund = Math.max(p.fund, 500);
  // Still known in their city, but the seat has to be earned back.
  p.anchor[c.id] = Math.min(18, 8 + p.reputation * 0.1);
  if (banned) p.ban = w.day + BAN_DAYS;
}
export function exileDaily(w: World) {
  for (const p of w.players) {
    houseDaily(w, p);
    for (const c of w.cities)
      if (c.id !== p.home && c.id !== p.city) p.anchor[c.id] = Math.max(0, (p.anchor[c.id] ?? 0) - 0.05);
    if (p.city >= 0 || p.home < 0 || p.mode === 'watch' || p.mode === 'god') continue;
    const c = w.cities[p.home],
      j = p.job;
    p.anchor[c.id] = clamp((p.anchor[c.id] ?? 0) + 0.22 + (j === 'association' ? 0.2 : 0));
    if (j === 'advisor') p.reputation = clamp(p.reputation + 0.16);
    else if (p.reputation < 45) p.reputation += 0.04;
    p.fund += salary(w, p);
    if (j === 'journalist' && !c.player && w.rng.chance(0.03 + c.dirt / 700)) {
      c.dirt = clamp(c.dirt + 3);
      c.boost -= 2.5;
      p.anchor[c.id] = clamp(p.anchor[c.id] + 2);
      w.say(c.id, 'politics', `Enquête de ${p.name} sur la gestion de ${c.mayorName}`);
    }
  }
}
const WAIT: Record<string, number> = { settle: 12, job: 4, oped: 4, probe: 10, canvass: 2, takeover: 6 };
export function exile(w: World, p: Player, m: Extract<Command, { k: 'exile' }>): Result {
  if (m.id === 'resign') return resign(w, p);
  if (p.city >= 0) return no('Vous êtes en fonction');
  const c = w.cities[m.city];
  if (!c?.founded) return no('Ville inconnue');
  const wait = (p.cool[m.id] ?? 0) - w.day;
  if (wait > 0) return no(`Encore ${wait} jour${wait > 1 ? 's' : ''} d’attente`);
  const dn = () => {
      p.cool[m.id] = w.day + WAIT[m.id];
    },
    r = w.rng;
  if (m.id === 'takeover') return takeOver(w, p, c);
  if (m.id === 'settle') {
    if (p.home === c.id) return no('Vous y habitez déjà');
    dn();
    p.home = c.id;
    return ok(`Vous emménagez à ${c.name}. Tout est à refaire.`);
  }
  if (m.id === 'job') {
    if (!m.job || !ROLES[m.job]) return no('Activité inconnue');
    dn();
    p.job = m.job;
    return ok(`Nouvelle activité : ${ROLES[m.job].name.toLowerCase()}`);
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
/** Leaves office willingly: the deputy steps in and voters are called early. */
function resign(w: World, p: Player): Result {
  const c = w.cities[p.city];
  if (!c) return no('Vous n’êtes pas en fonction');
  const d = w.agents.get(c.deputy.agent);
  install(w, c, 0, d?.id ?? 0, []);
  if (!d) c.mayorName = 'Intérim';
  c.electionDay = Math.min(c.electionDay, w.day + 14);
  w.say(c.id, 'politics', `${p.name} démissionne. ${c.mayorName} assure l’intérim`, { big: true });
  return ok('Vous rendez votre écharpe. Une autre vie commence.');
}
/**
 * Safety net, controlled by a world option: a former mayor may take a town hall back without waiting for an election.
 * Never against another player, and the city remembers how the seat was won.
 */
function takeOver(w: World, p: Player, c: City): Result {
  if (!w.opts.takeover) return no('La reprise de mairie est désactivée dans les options du monde');
  if (c.player) return no('Cette ville est dirigée par un autre joueur');
  p.cool.takeover = w.day + WAIT.takeover;
  p.ban = 0;
  p.anchor[c.id] = Math.max(p.anchor[c.id] ?? 0, 40);
  const old = c.mayorName;
  install(w, c, p.id, 0, c.promises, false, false);
  c.candidates = [];
  c.electionDay = Math.max(c.electionDay, w.day + 40);
  c.boost -= 5;
  w.say(c.id, 'politics', `${p.name} remplace ${old} à la mairie de ${c.name}, sans passer par les urnes`, {
    big: true,
  });
  return ok(`${c.name} est à vous. Reste à convaincre ses habitants.`);
}
export function mayRun(w: World, p: Player, c: City): string {
  if (p.city === c.id) return '';
  if (p.ban > w.day) return `Inéligible encore ${p.ban - w.day} jours après votre destitution`;
  const a = Math.floor(p.anchor[c.id] ?? 0);
  return a < ANCHOR_RUN
    ? `Implantation insuffisante à ${c.name} : ${a} sur ${ANCHOR_RUN}. Vivez-y et faites-vous connaître.`
    : '';
}

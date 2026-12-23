/** Personal actions of the mayor or candidate, lawful or not. */
import { ADULT, ANCHOR_PETITION, CAMPAIGN_DAYS, type Command } from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { scandal } from './crime.ts';
import { openDebate } from './debate.ts';
import { impeach, newDeputy, pushOf } from './politics.ts';
import { clamp } from './rng.ts';
import { smear } from './rumours.ts';
import type { City, Player, World } from './world.ts';

/** Days before the action can be repeated. */
export const COOLDOWN: Record<string, number> = {
  meeting: 1,
  debate: 5,
  buyvotes: 3,
  visit: 1,
  party: 6,
  raid: 8,
  embezzle: 4,
  launder: 4,
  audit: 6,
  smear: 4,
  ads: 2,
  pact: 4,
  breakpact: 4,
};

export function crisisActions(
  w: World,
  c: City,
  cmd: Extract<Command, { k: 'action' | 'deputyReplace' }>,
  p: Player,
): Result {
  if (cmd.k === 'deputyReplace') {
    if (c.player !== p.id) return no('Vous n’êtes pas maire');
    if (c.money < 1500) return no('Prime de départ : 1 500 €');
    c.money -= 1500;
    const o = c.deputy.name;
    newDeputy(w, c);
    w.say(c.id, 'politics', `${o} quitte la mairie, ${c.deputy.name} devient bras droit`);
    return ok(`${c.deputy.name} prend ses fonctions`);
  }
  const id = cmd.id,
    key = `${p.id}:${id}`,
    wait = (c.cool[key] ?? 0) - w.day;
  if (wait > 0) return no(`Encore ${wait} jour${wait > 1 ? 's' : ''} d’attente`);
  const k = c.candidates.find((q) => q.player === p.id),
    mayor = c.player === p.id,
    r = w.rng,
    dn = () => {
      c.cool[key] = w.day + COOLDOWN[id];
    };
  if (['meeting', 'debate', 'buyvotes', 'smear', 'ads'].includes(id)) {
    if (!k) return no('Il faut être candidat pendant une campagne');
    if (id === 'meeting') {
      dn();
      const v = pushOf(p, r.range(1.6, 4));
      k.push += v;
      return ok(`Salle comble : +${v.toFixed(1)} d’élan`);
    }
    if (id === 'debate') {
      if (c.debate && c.debate.i < c.debate.rounds.length) return no('Un débat est déjà en cours');
      if (!openDebate(w, c, k)) return no('Personne pour vous donner la réplique');
      dn();
      return ok('Vous êtes en direct');
    }
    if (id === 'ads') {
      if (p.fund < 1500) return no('Il faut 1 500 € de fonds de campagne');
      dn();
      p.fund -= 1500;
      k.push += 5;
      return ok('Votre visage est partout');
    }
    if (id === 'smear') {
      dn();
      const o = c.candidates.filter((q) => q !== k).sort((a, b) => b.poll - a.poll)[0];
      if (!o) return no('Aucun rival');
      if (r.chance(0.7) && smear(w, c, o.name, o.id)) return ok(`La rumeur est lancée. Elle vivra sa vie, sans vous.`);

      k.push -= 6;
      return ok('La rumeur se retourne contre vous');
    }
    if (mayor ? c.secret < 2500 : false) return no('Il faut 2 500 € de caisse noire');
    if (!mayor) p.reputation = clamp(p.reputation - 4);
    dn();
    if (mayor) {
      c.secret -= 2500;
      c.dirt = clamp(c.dirt + 10);
    }
    k.push += 9;
    if (r.chance(0.12)) {
      k.push -= 18;
      p.reputation = clamp(p.reputation - 10);
      w.say(c.id, 'politics', `Des enveloppes circulent au nom de ${p.name}`, { big: true });
      return ok('Vous avez été vu…');
    }
    return ok('Des voix changent de camp');
  }
  if (!mayor) return no('Réservé au maire');
  switch (id) {
    case 'visit': {
      dn();
      let n = 0;
      const h = r.pick(w.of(c.id, 'res').length ? w.of(c.id, 'res') : [...w.buildings.values()]);
      for (const a of w.people(c.id)) {
        const b = w.buildings.get(a.home);
        if (b && Math.hypot(b.x - h.x, b.y - h.y) < 9) {
          a.trust = clamp(a.trust + pushOf(p, 4));
          n++;
        }
      }
      return ok(`${n} habitants vous ont vu dans leur quartier`);
    }
    case 'party': {
      const cost = 1200 + c.pop * 9;
      if (c.money < cost) return no(`Il faut ${cost} €`);
      dn();
      c.money -= cost;
      c.boost += 4;
      for (const a of w.people(c.id)) {
        a.need.fun = 100;
        a.need.social = clamp(a.need.social + 30);
      }
      w.say(c.id, 'city', `Grande fête à ${c.name}`);
      return ok('La ville danse', cost);
    }
    case 'raid': {
      if (c.money < 4000) return no('Il faut 4 000 €');
      if (!w.of(c.id, 'police').length) return no('Il faut un commissariat');
      dn();
      c.money -= 4000;
      if (c.mafia.pact) {
        c.mafia.pact = false;
        c.dirt = clamp(c.dirt + 12);
      }
      const s = r.chance(0.35 + (c.cover.police ?? 0) / 220);
      if (s) {
        c.mafia.power *= 0.55;
        for (const g of c.gangs) g.power *= 0.6;
        c.boost += 5;
        w.say(c.id, 'crime', `Opération coup de poing à ${c.name} : ${c.mafia.name} vacille`, { big: true });
        return ok('Opération réussie', 4000);
      }
      c.mafia.power = clamp(c.mafia.power + 5);
      w.say(c.id, 'crime', `Descente ratée à ${c.name}`, {});
      return ok('Ils avaient été prévenus', 4000);
    }
    case 'pact':
      if (c.mafia.pact) return no('Le pacte existe déjà');
      if (c.mafia.power < 8) return no('La mafia est trop faible pour négocier');
      dn();
      c.mafia.pact = true;
      c.dirt = clamp(c.dirt + 10);
      return ok('Une poignée de main, sans témoin');
    case 'breakpact':
      if (!c.mafia.pact) return no('Aucun pacte en cours');
      dn();
      c.mafia.pact = false;
      if (r.chance(0.5)) {
        c.dirt = clamp(c.dirt + 8);
        scandal(w, c);
        return ok('Ils se vengent : votre dossier fuite dans la presse');
      }
      return ok('Le pacte est rompu');
    case 'embezzle': {
      const v = Math.round(Math.min(5000, Math.max(0, c.money) * 0.12));
      if (v < 200) return no('Les caisses sont vides');
      dn();
      c.money -= v;
      c.secret += v;
      c.dirt = clamp(c.dirt + 9);
      return ok(`${v.toLocaleString('fr-FR')} € détournés`);
    }
    case 'launder': {
      if (c.secret < 500) return no('Caisse noire presque vide');
      dn();
      const v = Math.round(Math.min(c.secret, 6000));
      c.secret -= v;
      c.money += Math.round(v * 0.7);
      c.dirt = clamp(c.dirt + 5);
      return ok(`${Math.round(v * 0.7).toLocaleString('fr-FR')} € réinjectés dans le budget`);
    }
    case 'audit': {
      if (c.money < 1000) return no('Il faut 1 000 €');
      dn();
      c.money -= 1000;
      const d = c.deputy;
      if (d.honesty < 45 && r.chance(0.6)) {
        d.loyalty = clamp(d.loyalty - 18);
        return ok(`${d.name} se sert dans la caisse. À vous de juger.`, 1000);
      }
      return ok(`Rien à reprocher à ${d.name}`, 1000);
    }
  }
  return no('Action inconnue');
}
/** A former mayor can force early elections if the city no longer likes its mayor. */
export function petition(w: World, p: Player, id: number): Result {
  const c = w.cities[id];
  if (!c?.founded || c.player === p.id) return no('Choisissez une ville que vous ne dirigez pas');
  if (c.candidates.length || c.electionDay - w.day <= CAMPAIGN_DAYS) return no('Une campagne s’ouvre déjà');
  if (p.ban > w.day) return no(`Inéligible encore ${p.ban - w.day} jours`);
  if ((p.anchor[c.id] ?? 0) < ANCHOR_PETITION)
    return no(`Implantation insuffisante : ${Math.floor(p.anchor[c.id] ?? 0)} sur ${ANCHOR_PETITION}`);
  const key = `${p.id}:petition`,
    wait = (c.cool[key] ?? 0) - w.day;
  if (wait > 0) return no(`Prochaine pétition possible dans ${wait} jours`);
  if (w.day - c.mandateStart < 24) return no('Le maire vient d’être élu : attendez un an');
  c.cool[key] = w.day + 12;
  let n = 0,
    t = 0;
  const pull = (p.reputation - 50) * 0.3;
  for (const a of w.people(c.id))
    if (w.age(a) >= ADULT) {
      t++;
      if (a.trust - pull + w.rng.range(-14, 14) < 50) n++;
    }
  const pc = t ? Math.round((100 * n) / t) : 0;
  if (pc < 35) {
    p.reputation = clamp(p.reputation - 2);
    return ok(`${pc} % de signatures, il en fallait 35 %`);
  }
  c.electionDay = w.day + CAMPAIGN_DAYS;
  w.say(c.id, 'politics', `${p.name} réunit ${pc} % de signatures : élections anticipées à ${c.name}`, { big: true });
  return ok(`${pc} % de signatures : la campagne s’ouvre cette nuit`);
}
export { impeach };

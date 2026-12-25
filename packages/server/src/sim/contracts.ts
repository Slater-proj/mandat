/** Regional markets: cities compete for contracts with their strengths and their bid. */

import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

const T: { key: string; title: string; desc: string; need: string; stat: string; pay: number }[] = [
  {
    key: 'games',
    title: 'Jeux régionaux',
    desc: 'Accueillir athlètes et public pendant toute une saison.',
    need: 'Loisirs',
    stat: 'leisure',
    pay: 420,
  },
  {
    key: 'lab',
    title: 'Laboratoire national',
    desc: 'Un centre de recherche cherche une ville instruite.',
    need: 'Éducation',
    stat: 'edu',
    pay: 520,
  },
  {
    key: 'hub',
    title: 'Plateforme logistique',
    desc: 'Un transporteur veut des rues fluides.',
    need: 'Circulation',
    stat: 'flow',
    pay: 460,
  },
  {
    key: 'tourism',
    title: 'Label « Ville où il fait bon vivre »',
    desc: 'Un label qui attire les visiteurs.',
    need: 'Bonheur',
    stat: 'mood',
    pay: 380,
  },
  {
    key: 'greenCity',
    title: 'Capitale verte',
    desc: 'Un fonds récompense l’air le plus pur.',
    need: 'Air pur',
    stat: 'air',
    pay: 400,
  },
  {
    key: 'factory',
    title: 'Commande industrielle',
    desc: 'Une commande géante pour des usines bien pourvues.',
    need: 'Main-d’œuvre',
    stat: 'work',
    pay: 560,
  },
  {
    key: 'summit',
    title: 'Sommet diplomatique',
    desc: 'Les délégations exigent la sécurité.',
    need: 'Sécurité',
    stat: 'safe',
    pay: 440,
  },
];
const STAT: Record<string, (c: City) => number> = {
  leisure: (c) => c.cover.leisure ?? 0,
  edu: (c) => c.edu,
  flow: (c) => 100 - c.traffic,
  mood: (c) => c.mood,
  air: (c) => 100 - c.pollution * 2,
  work: (c) => clamp(c.employed / 4),
  safe: (c) => 100 - c.crime * 1.6,
};

export function contractsDaily(w: World) {
  for (const k of w.contracts) {
    if (k.winner >= 0) {
      k.days--;
      continue;
    }
    for (const c of w.cities)
      if (c.founded)
        k.scores[c.id] = Math.round(
          STAT[k.stat](c) * 0.7 -
            w.contracts.filter((q) => q.winner === c.id).length * 16 +
            Math.min(25, c.pop / 20) +
            34 * (1 - Math.exp(-(k.bids[c.id] ?? 0) / (k.reward * 5))),
        );
    if (k.until > w.day) continue;
    const l = Object.keys(k.bids)
      .map(Number)
      .filter((i) => w.cities[i].founded && w.cities[i].money >= k.bids[i])
      .sort((a, b) => k.scores[b] - k.scores[a]);
    if (!l.length) {
      k.winner = 99;
      k.days = 0;
      continue;
    }
    const c = w.cities[l[0]];
    k.winner = c.id;
    c.money -= k.bids[c.id];
    c.boost += 2;
    w.say(c.id, 'region', `${c.name} remporte « ${k.title} » : ${k.reward} € par jour`, { big: true });
  }
  w.contracts = w.contracts.filter((k) => k.winner < 0 || k.days > 0);
  if (w.day > 14 && w.contracts.filter((k) => k.winner < 0).length < 2 && w.rng.chance(0.11)) {
    const t = w.rng.pick(T.filter((q) => !w.contracts.some((k) => k.key === q.key)));
    if (t) {
      w.contracts.push({
        id: w.id(),
        key: t.key,
        title: t.title,
        desc: t.desc,
        need: t.need,
        stat: t.stat,
        reward: Math.round(t.pay * w.rng.range(0.7, 1.3)),
        days: w.rng.int(18, 48),
        until: w.day + 6,
        winner: -1,
        bids: {},
        scores: {},
      });
      w.say(-1, 'region', `Appel d’offres régional : ${t.title}`);
    }
  }
}

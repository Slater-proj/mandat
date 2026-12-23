/** The emotion that shows on a face, and its reason. Read from the state of the person: changes nothing. */
import type { Feeling } from '@mandat/shared';
import { atWar } from './war.ts';
import type { Agent, World } from './world.ts';

const why = (w: World, a: Agent, good: boolean) => {
  const m = a.mem.filter((q) => q.v > 0 === good && w.day - q.d < 25).sort((x, y) => Math.abs(y.v) - Math.abs(x.v))[0];
  return m && Math.abs(m.v) > 7 ? m.t : '';
};
export function feeling(w: World, a: Agent): { key: Feeling; why: string } {
  const c = w.cities[a.city],
    h = w.buildings.get(a.home),
    i = h ? w.cellOf(h) : 0,
    n = a.need,
    grown = w.age(a) >= 18,
    s: [Feeling, number, string][] = [
      ['calm', 34, ''],
      ['joy', (a.mood - 56) * 2.6, why(w, a, true)],
      ['proud', a.tr.amb > 58 ? (a.mood - 58) * 2.7 : 0, why(w, a, true)],
      ['sad', (44 - a.mood) * 2.4 * (a.tr.agr > 56 ? 0.8 : 1), why(w, a, false)],
      [
        'rage',
        a.act === 'brawl' || a.act === 'protest' ? 95 : (46 - a.mood) * 2 * (a.tr.agr / 50) + (a.trust < 25 ? 14 : 0),
        why(w, a, false) || (a.trust < 25 ? 'Ne supporte plus la mairie' : ''),
      ],
      ['tired', (32 - n.energy) * 3.4, 'Manque de sommeil'],
      ['sick', (40 - n.health) * 3.2, 'En mauvaise santé'],
      [
        'worry',
        grown && a.money < 80 ? 58 : grown && !a.home ? 72 : 0,
        a.home ? 'Fins de mois difficiles' : 'Pas de toit',
      ],
      [
        'fear',
        a.act === 'shelter' ? 96 : h && w.danger[i] > 40 ? 52 : 0,
        a.act === 'shelter' ? 'Sous les bombes' : 'Quartier dangereux',
      ],
      ['bored', (28 - n.fun) * 2.4, 'Rien pour se distraire'],
    ];
  if (atWar(w, c.id) && a.op[1] < 10) s.push(['fear', 60, 'La guerre']);
  if (a.partner && a.mood > 60 && (a.id + w.day) % 3 === 0)
    s.push(['love', 62 + (a.mood - 60), `Pense à ${w.agents.get(a.partner)?.first ?? 'quelqu’un'}`]);
  const [key, , reason] = s.sort((x, y) => y[1] - x[1])[0];
  return { key, why: reason };
}

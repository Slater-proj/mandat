/** Turns a citizen's mental state into a readable thought. Purely cosmetic: changes nothing. */
import { PROMISES } from '@mandat/shared';
import type { Agent, World } from './world.ts';

export function thought(w: World, a: Agent): string {
  const c = w.cities[a.city],
    n = a.need,
    age = w.age(a),
    h = w.buildings.get(a.home),
    s: [number, string][] = [];
  if (a.jail) return `Encore ${Math.max(1, a.jail - w.day)} jours à tirer. J’ai le temps de réfléchir.`;
  if (age < 6) return n.fun < 50 ? 'Veux jouer !' : 'Doudou.';
  if (!a.home) s.push([95, `Je dors dehors. ${c.mayorName} le sait, au moins ?`]);
  if (h && !h.on) s.push([80, `${h.why || 'Plus rien ne marche'} chez moi. C’est ça, la modernité ?`]);
  if (n.health < 40)
    s.push([
      85 - n.health,
      w.cover.health[h ? w.cellOf(h) : 0] < 20
        ? 'Je suis malade et il n’y a pas un médecin dans le quartier.'
        : 'Il faut que je me soigne.',
    ]);
  if (n.food < 30) s.push([60, 'J’ai une de ces faims.']);
  if (n.energy < 25) s.push([55, 'Je tombe de fatigue.']);
  if (age >= 18 && age < 64 && !a.job && !a.way) s.push([58, 'Il me faut un travail. N’importe lequel.']);
  if (age >= 18 && a.money < 50) s.push([57, 'Comment finir le mois ?']);
  if (h && w.pollution[w.cellOf(h)] > 35) s.push([50 + a.op[0] * 0.2, 'L’air est irrespirable par ici.']);
  if (h && w.danger[w.cellOf(h)] > 35) s.push([54 + a.op[1] * 0.2, 'Je n’ose plus sortir le soir.']);
  const m = [...a.mem].sort((x, y) => Math.abs(y.v) - (w.day - y.d) * 0.4 - Math.abs(x.v) + (w.day - x.d) * 0.4)[0];
  if (m && Math.abs(m.v) > 10 && w.day - m.d < 50)
    s.push([
      42 + Math.abs(m.v) * 0.6,
      `${m.t}. ${m.v > 0 ? 'J’y repense avec le sourire.' : 'Je n’arrive pas à passer à autre chose.'}`,
    ]);
  const bad = a.mem.findLast((q) => q.i !== undefined && q.v < -7 && w.day - q.d < 24);
  if (bad) s.push([46 - bad.v * 0.5, 'Je fais un détour, maintenant. Pas question de repasser par là.']);
  if (c.candidates.length && a.vote) {
    const k = c.candidates.find((q) => q.name === a.vote);
    s.push([
      56,
      k?.promises[0] ? `« ${PROMISES[k.promises[0]].name} » : ${k.name} a mon vote.` : `Je voterai ${a.vote}.`,
    ]);
  }
  if (a.trust < 25) s.push([48, `${c.mayorName} ? Qu’on en finisse.`]);
  else if (a.trust > 78) s.push([40, `${c.mayorName} fait du bon travail, il faut le dire.`]);
  if (c.taxes.income > 13) s.push([45 + a.op[4] * 0.2, 'Je travaille pour payer des impôts.']);
  if (a.gang) s.push([52, 'La rue, au moins, ne ment pas.']);
  s.push([
    30,
    a.mood > 65
      ? 'Finalement, on est bien ici.'
      : a.mood > 45
        ? 'Une journée comme une autre.'
        : 'Je mérite mieux que ça.',
  ]);
  return s.sort((x, y) => y[0] - x[0])[0][1];
}

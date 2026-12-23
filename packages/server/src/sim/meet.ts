/**
 * Face to face: what a mayor can do for one person, and how that person takes it. The same gesture thanks one and
 * insults another: character, class and the past decide. Once a day per person, six encounters a day.
 */
import { ADULT, BUILDINGS, GESTURES, type Gesture, RETIRE } from '@mandat/shared';
import { suits } from './careers.ts';
import { freeHome } from './city.ts';
import { classOf } from './estate.ts';
import { household, mark, remember, setHome, setJob } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

const DAILY = 6;
/** Marks the memories left by these encounters: that is how one knows somebody was already seen today. */
const SIGN = 'Le maire ';
/** What this person needs that a mayor can provide. */
export function helpFor(w: World, a: Agent): 'roof' | 'job' | '' {
  if (a.jail || a.way) return '';
  if (!a.home) return 'roof';
  const age = w.age(a);
  return !a.job && age >= ADULT && age < RETIRE && classOf(w, a) < 3 ? 'job' : '';
}
export function gesture(w: World, c: City, id: number, how: Gesture): Result {
  const a = w.agents.get(id);
  if (!a || a.city !== c.id) return no('Cette personne n’habite pas votre ville');
  if (c.mayorAgent === a.id && !c.player) return no('On ne se rencontre pas soi-même');
  if (a.mem.some((m) => m.d === w.day && m.t.startsWith(SIGN))) return no('Vous l’avez déjà vu·e aujourd’hui');
  if (c.cool.meetDay !== w.day) {
    c.cool.meetDay = w.day;
    c.cool.meetN = 0;
  }
  if (c.cool.meetN >= DAILY) return no('Votre journée est pleine : revenez demain');
  const cost = GESTURES[how].cost,
    r = w.rng;
  if (c.money < cost) return no('Les caisses sont vides');
  const said = (text: string, v: number, trace: string): Result => {
    c.cool.meetN++;
    c.money -= cost;
    a.trust = clamp(a.trust + v);
    remember(w, a, SIGN + trace, Math.round(v * 1.1));
    // Friends hear about it, a little.
    for (const [f, k] of a.friends) {
      const o = w.agents.get(f);
      if (o && o.city === c.id && k > 25) o.trust = clamp(o.trust + v * 0.12);
    }
    return ok(`${a.first} : « ${text} »`, cost);
  };
  const child = w.age(a) < 14;
  switch (how) {
    case 'praise':
      if (child) return said('Merci ! Je vais le dire à tout le monde !', 8, 'm’a félicité·e');
      if (a.tr.hon > 72 || a.trust < 22)
        return said('Gardez vos fleurs. Ce sont des actes que j’attends.', 0, 'm’a flatté·e');
      return said(
        a.tr.amb > 60 ? 'Enfin quelqu’un qui le remarque.' : 'Oh… Merci. Ça me touche.',
        4 + a.tr.soc * 0.05,
        'm’a félicité·e',
      );
    case 'gift': {
      if (a.tr.hon > 70 || classOf(w, a) > 3) {
        c.dirt = clamp(c.dirt + 1);
        return said(
          a.tr.hon > 70 ? 'De l’argent ? Vous me prenez pour qui ?' : 'Cent euros. C’est mignon.',
          -9,
          'a voulu m’acheter',
        );
      }
      a.money += cost;
      return said(
        a.money < 500 ? 'Je… Je ne sais pas quoi dire. Merci.' : 'Je ne dis pas non.',
        a.money < 500 ? 18 : 7,
        'm’a aidé·e de sa poche',
      );
    }
    case 'help': {
      const k = helpFor(w, a);
      if (k === 'roof') {
        const fam = household(w, a),
          h = freeHome(w, c, fam.length);
        if (!h) return no('Aucun logement libre en ville : construisez d’abord');
        for (const f of fam) setHome(w, f, h);
        mark(w, a, 'Relogé·e par la mairie');
        return said('Une clé. Vous n’imaginez pas ce que ça fait.', 30, 'm’a trouvé un toit');
      }
      if (k === 'job') {
        const open = [...w.buildings.values()]
          .filter(
            (b) =>
              b.city === c.id &&
              b.on &&
              b.work.length < w.jobsOf(b) &&
              BUILDINGS[b.type].edu <= a.edu &&
              suits(w, a, b.type),
          )
          .sort((x, y) => BUILDINGS[y.type].edu - BUILDINGS[x.type].edu)[0];
        if (!open) return no('Aucun poste libre pour son niveau d’études');
        setJob(w, a, open);
        mark(w, a, `Devient ${a.title}, sur recommandation du maire`);
        // A favour is a favour: those still queueing notice.
        c.dirt = clamp(c.dirt + 0.6);
        return said(
          `${a.title[0].toUpperCase()}${a.title.slice(1)} ? Quand est-ce que je commence ?`,
          24,
          'm’a trouvé du travail',
        );
      }
      return no('Cette personne a déjà un toit et de quoi vivre');
    }
    case 'scold':
      if (a.tr.agr > 58) {
        a.mood = clamp(a.mood - 4);
        return said('Vous croyez me faire peur ? Vous allez voir aux élections.', -14, 'm’a menacé·e');
      }
      // The timid fall in line: less inclined to steal or to march, but they will not forget.
      a.tr.hon = clamp(a.tr.hon + 2);
      a.mood = clamp(a.mood - 7);
      return said('D’accord… D’accord. J’ai compris.', -7, 'm’a réprimandé·e');
    case 'rally': {
      if (w.age(a) < ADULT) return no('Trop jeune pour voter');
      const yes = a.trust + a.tr.soc * 0.25 + r.range(-12, 12) > 62;
      if (!yes)
        return said(
          a.trust < 32 ? 'Vous ? Jamais.' : 'Je vote en secret, comme tout le monde.',
          -2,
          'm’a demandé ma voix',
        );
      let n = 0;
      for (const [f, k] of a.friends) {
        const o = w.agents.get(f);
        if (!o || o.city !== c.id || k < 15) continue;
        o.trust = clamp(o.trust + 5);
        n++;
      }
      return said(
        n ? `Comptez sur moi. J’en parle à mes amis, ils sont ${n}.` : 'Comptez sur moi.',
        6,
        'm’a demandé mon soutien',
      );
    }
  }
}

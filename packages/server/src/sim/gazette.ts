/**
 * The local newspaper: one issue per season, written from what really happened. Every line points to a fact, a place
 * or a person of the simulation; the tone follows the confidence of the readers.
 */
import {
  ANIMALS,
  type Animal,
  DAYS_PER_YEAR,
  HOBBIES,
  type NewsDTO,
  type NewsKind,
  type PaperDTO,
  PROMISES,
  TICKS_PER_DAY,
} from '@mandat/shared';
import { photo } from './legends.ts';
import { that, told } from './rumours.ts';
import { thought } from './thoughts.ts';
import type { Agent, City, World } from './world.ts';

/** Days between two issues, and issues kept. */
export const ISSUE = 6;
const KEEP = 8;
const TITLES = ['La Gazette de', 'L’Écho de', 'Le Matin de', 'Les Nouvelles de'];
const WEIGHT: Record<NewsKind, number> = {
  war: 9,
  politics: 6,
  crime: 5,
  city: 5,
  weather: 4,
  economy: 4,
  science: 4,
  region: 3,
  life: 1,
};
const ORDER: [NewsKind, string][] = [
  ['politics', 'Vie publique'],
  ['crime', 'Faits divers'],
  ['economy', 'Économie'],
  ['city', 'En ville'],
  ['weather', 'Ciel et saisons'],
  ['science', 'Progrès'],
  ['region', 'Chez les voisins'],
  ['war', 'Conflit'],
  ['life', 'Carnet'],
];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pc = (v: number) => Math.round(v);
/** Numbers compared from one issue to the next. */
const facts = (c: City) => ({
  pop: c.pop,
  mood: pc(c.mood),
  trust: pc(c.trust),
  crime: pc(c.crime),
  rent: pc(c.realty.rent),
  idle: c.adults ? pc(100 * (1 - c.employed / Math.max(1, c.adults - c.seniors))) : 0,
});
export type Facts = ReturnType<typeof facts>;

/** Why the headline matters: a sentence taken from the state of the city, not from thin air. */
function lead(w: World, c: City, n: NewsDTO | undefined, was: Facts | null): string {
  const f = facts(c),
    out: string[] = [];
  const who = n?.who ? w.agents.get(n.who) : undefined;
  if (who) {
    const age = w.age(who);
    out.push(
      `${w.name(who)}, ${age} ans${who.title ? `, ${who.title}` : ''}, ${who.home ? 'habite' : 'dort dans les rues de'} ${who.home ? 'toujours la ville' : c.name}.`,
    );
  }
  if (n?.kind === 'crime' || f.crime > 28)
    out.push(
      was && f.crime < was.crime - 2
        ? `La criminalité recule pourtant : ${f.crime} points contre ${was.crime} à la saison dernière.`
        : `La criminalité atteint ${f.crime} points${c.cover.police && c.cover.police > 60 ? ', malgré une police bien présente' : ', et la police ne couvre pas toute la ville'}.`,
    );
  if (n?.kind === 'politics' || c.candidates.length) {
    if (c.candidates.length) {
      const k = [...c.candidates].sort((a, b) => b.poll - a.poll)[0];
      out.push(`${k.name} mène les sondages avec ${pc(k.poll)} % des intentions de vote.`);
    } else
      out.push(
        f.trust > 60
          ? `${c.mayorName} garde l’oreille de la ville : ${f.trust} % de confiance.`
          : f.trust < 40
            ? `La confiance envers ${c.mayorName} tombe à ${f.trust} %.`
            : `Avec ${f.trust} % de confiance, ${c.mayorName} avance sur un fil.`,
      );
  }
  if (n?.kind === 'economy' || f.idle > 14)
    out.push(f.idle > 8 ? `Le chômage touche ${f.idle} % des actifs.` : 'Les employeurs, eux, peinent à recruter.');
  if (c.homeless > 3) out.push(`${c.homeless} habitants dorment dehors.`);
  if (out.length < 2 && was && f.pop !== was.pop)
    out.push(
      f.pop > was.pop
        ? `${f.pop - was.pop} habitants de plus en une saison : la ville pousse ses murs.`
        : `La ville a perdu ${was.pop - f.pop} habitants en une saison.`,
    );
  if (!out.length) out.push('Rien d’autre à signaler, et c’est peut-être la meilleure nouvelle de la saison.');
  return out.slice(0, 3).join(' ');
}
/** A life told in three sentences, from the milestones of someone real. */
function portrait(w: World, c: City): PaperDTO['portrait'] {
  let a: Agent | null = null,
    s = 0;
  for (const q of w.people(c.id)) {
    if (w.age(q) < 20 || q.story.length < 2 || c.portraits.includes(q.id)) continue;
    const v =
      q.story.length * 4 + q.tr.cha * 0.2 + (w.day - q.story[q.story.length - 1][0] < ISSUE * 2 ? 12 : 0) + (q.id % 11);
    if (v > s) {
      s = v;
      a = q;
    }
  }
  if (!a) return null;
  c.portraits = [...c.portraits, a.id].slice(-12);
  const last = a.story
    .slice(-3)
    .map(([d, t]) => `${cap(t.replace(/\.$/, ''))} (${2020 + Math.floor(Math.max(0, d) / DAYS_PER_YEAR)}).`);
  return {
    id: a.id,
    name: w.name(a),
    text: `${w.age(a)} ans, ${a.title || (w.age(a) >= 64 ? 'à la retraite' : 'sans emploi')}, passionné·e ${/^[aeiouyéh]/i.test(HOBBIES[a.hobby]) ? 'd’' : 'de '}${HOBBIES[a.hobby]}. ${last.join(' ')} « ${thought(w, a)} »`,
  };
}
/** The most annoyed or most delighted reader writes; the paper picks according to its own mood. */
function letter(w: World, c: City): PaperDTO['letter'] {
  const angry = c.trust < 50;
  let a: Agent | null = null,
    s = -1e9;
  for (const q of w.people(c.id)) {
    if (w.age(q) < 16) continue;
    const m = q.mem.filter((e) => w.day - e.d < ISSUE * 2).reduce((x, e) => (Math.abs(e.v) > Math.abs(x) ? e.v : x), 0),
      v = (angry ? 60 - q.trust : q.trust - 40) + Math.abs(m) + (q.id % 7);
    if (v > s) {
      s = v;
      a = q;
    }
  }
  if (!a) return null;
  const m = a.mem.filter((e) => w.day - e.d < ISSUE * 2).sort((x, y) => Math.abs(y.v) - Math.abs(x.v))[0];
  const say = thought(w, a);
  return {
    id: a.id,
    name: w.name(a),
    text: `${m ? `« ${m.t} » : voilà ma saison. ` : ''}${m && say.startsWith(m.t) ? '' : `${say} `}${
      a.trust < 30
        ? 'Que la mairie ne vienne pas me demander ma voix.'
        : a.trust > 65
          ? 'Il fallait que quelqu’un l’écrive.'
          : 'J’attends la suite.'
    }`,
  };
}
function corner(w: World, c: City): string {
  const near = w.herds.filter((h) => Math.hypot(h.x - c.x, h.y - c.y) < 45),
    young = near.reduce((n, h) => n + h.m.filter((m) => w.day - m.b < DAYS_PER_YEAR / 2).length, 0),
    kinds = [...new Set(near.map((h) => h.k))].map((k: Animal) => ANIMALS[k].name.toLowerCase());
  if (c.river < 45) return `Rivière : propreté ${pc(c.river)} sur 100. Les pêcheurs rangent leurs cannes.`;
  if (w.dry > 65) return 'La forêt est sèche comme de l’amadou. Une étincelle suffirait.';
  if (young > 3)
    return `Aux portes de la ville, ${young} petits sont nés cette saison. À observer de loin : ${kinds.slice(0, 3).join(', ')}.`;
  if (kinds.length) return `Aperçus tout près : ${kinds.slice(0, 4).join(', ')}.`;
  return 'Pas un animal en vue autour de la ville. Le silence inquiète les anciens.';
}
export function writePaper(w: World, c: City): PaperDTO {
  const since = w.tick - ISSUE * TICKS_PER_DAY,
    fresh = w.news.filter(
      (n) => n.tick > since && (n.city === c.id || (n.big && (n.kind === 'region' || n.kind === 'war'))),
    ),
    rank = (n: NewsDTO) => WEIGHT[n.kind] + (n.big ? 8 : 0) + (n.city === c.id ? 4 : 0),
    l = [...fresh].sort((a, b) => rank(b) - rank(a) || b.tick - a.tick),
    top = l[0],
    f = facts(c),
    was = c.facts,
    used = new Set(top ? [top.id] : []),
    briefs: PaperDTO['briefs'] = [];
  for (const [k, title] of ORDER) {
    const n = l.find((q) => q.kind === k && !used.has(q.id) && !briefs.some((b) => b.text === `${q.text}.`));
    if (!n || briefs.length >= 5) continue;
    used.add(n.id);
    briefs.push({ title, text: `${n.text}.`, x: n.x, y: n.y, who: n.who });
  }
  const hot = w.rumours.filter((r) => r.city === c.id).sort((a, b) => b.bel - a.bel)[0],
    d = (k: keyof Facts) => (was ? f[k] - was[k] : 0),
    kept = c.promises.length ? PROMISES[c.promises[w.day % c.promises.length]].name : '';
  c.facts = f;
  const picture = photo(w, c, ISSUE + 1);
  return {
    n: (c.papers[0]?.n ?? 0) + 1,
    day: w.day,
    name: `${TITLES[c.id % TITLES.length]} ${c.name}`,
    title: top?.text ?? `Une saison tranquille à ${c.name}`,
    lead: lead(w, c, top, was),
    x: top?.x,
    y: top?.y,
    who: top?.who,
    briefs,
    figures: [
      { label: 'Habitants', v: f.pop, d: d('pop'), up: true, unit: '' },
      { label: 'Confiance', v: f.trust, d: d('trust'), up: true, unit: '%' },
      { label: 'Moral', v: f.mood, d: d('mood'), up: true, unit: '%' },
      { label: 'Chômage', v: f.idle, d: d('idle'), up: false, unit: '%' },
      { label: 'Criminalité', v: f.crime, d: d('crime'), up: false, unit: '' },
      { label: 'Loyer moyen', v: f.rent, d: d('rent'), up: false, unit: '€' },
    ],
    portrait: portrait(w, c),
    letter: letter(w, c),
    corner: corner(w, c),
    ...(picture && { photo: picture }),
    whisper:
      hot && hot.bel >= 4
        ? `On murmure ${that(told(hot, hot.ver))}. La rédaction n’a pas pu le vérifier.`
        : kept
          ? `Rappel aux distraits : la mairie avait promis « ${kept} ».`
          : '',
  };
}
export function gazetteDaily(w: World, c: City) {
  if (c.pop < 25 || (w.day + c.id) % ISSUE) return;
  c.papers = [writePaper(w, c), ...c.papers].slice(0, KEEP);
}

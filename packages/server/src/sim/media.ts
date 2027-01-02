/**
 * Newspaper, radio and television. Every adult follows the one they believe and like most, so a line only weighs on
 * its own public, in proportion to its credit. A newsroom that praises a town where life is hard loses that credit, and
 * where nobody believes the news, rumours live longer. Independent newsrooms investigate what the town hall really
 * hides: nothing is published that is not true in the simulation.
 */
import {
  ADULT,
  adPrice,
  MEDIA,
  type MediaAct,
  type NewsDTO,
  type NewsKind,
  PRESS_KEEP,
  type PressDTO,
  type PressOwner,
  TICKS_PER_DAY,
} from '@mandat/shared';
import { scandal } from './crime.ts';
import { classOf } from './estate.ts';
import { has, lever } from './levers.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

export interface Outlet {
  own: PressOwner;
  /** Owner of a private title, 0 otherwise, and the person who runs the newsroom. */
  boss: number;
  chief: number;
  tone: number;
  cred: number;
  reach: number;
  /** Softness bought with advertising, melting away. */
  sweet: number;
  /** Day of the last thing the mayor asked. */
  asked: number;
}
export interface Dig {
  m: number;
  who: number;
  /** Work done, 0 to 100, and how far the town hall was compromised when it began. */
  p: number;
  dirt: number;
}
export interface Press {
  l: Outlet[];
  dig: Dig | null;
  /** Until this day, an enormous story hides the others. */
  noise: number;
}
export const newPress = (): Press => ({ l: [], dig: null, noise: 0 });

/** Days between two requests to the same newsroom, and days a diversion lasts. */
const PATIENCE = 6,
  NOISE = 7;
const PAPERS = ['La Gazette de', 'L’Écho de', 'Le Matin de', 'Les Nouvelles de'],
  RADIOS = ['Radio Clocher', 'Fréquence Halles', 'Radio Quai Neuf', 'Onde Franche'],
  SCREENS = ['Canal Fontaine', 'Télé Beffroi', 'La Neuvième', 'Écran Local'];
export const titleOf = (c: City, m: number) =>
  m ? (m === 1 ? RADIOS : SCREENS)[c.id % 4] : `${PAPERS[c.id % 4]} ${c.name}`;

/** How life really is here, -100 to 100: what a newsroom with nothing to lose would say. */
export const truth = (c: City) =>
  clamp((c.mood - 54) * 1.7 + (c.trust - 48) * 0.5 - Math.max(0, c.crime - 22) * 0.7 - c.scandals * 6, -100, 100);
const gagged = (c: City) => c.policies.includes('press');

/** The newsroom somebody follows: habit first, then credit, then what they like to hear. -1: none, they talk instead. */
export function follows(w: World, c: City, a: Agent): number {
  let best = -1,
    s = 0;
  for (let i = 0; i < c.press.l.length; i++) {
    const q = c.press.l[i],
      age = w.age(a),
      v =
        ((a.id * (31 + i * 26)) % 60) +
        q.cred * 0.7 -
        Math.abs(q.tone - (a.trust - 50) * 1.6) * 0.2 +
        // The old keep their paper, the young look at pictures.
        (i === 0 ? (age - 45) * 0.5 : i === 2 ? (45 - age) * 0.35 : 6) -
        38;
    if (v > s) {
      s = v;
      best = i;
    }
  }
  return best;
}
/** What the news one follows does to one's trust in the mayor, in points. School teaches to read between the lines. */
export function swayed(w: World, c: City, a: Agent): number {
  const m = follows(w, c, a);
  if (m < 0) return 0;
  const q = c.press.l[m],
    // Drowned under a monster story, a critical line hardly gets through.
    loud = c.press.noise > w.day && q.tone < 0 ? 0.3 : 1;
  return (q.tone / 100) * (q.cred / 100) * 9 * (1 - a.edu * 0.14) * loud;
}
/** How long stories of the street live where the press is not believed: 1 is usual, less is a town well informed. */
export function fog(c: City): number {
  const l = c.press.l;
  if (!l.length) return 1;
  const n = l.reduce((s, q) => s + q.reach, 0);
  return n < 1 ? 1 : 1.35 - l.reduce((s, q) => s + q.reach * q.cred, 0) / n / 100 - 0.05;
}

/** A person fit to run a newsroom: curious, sociable, schooled, and alive. */
function chiefOf(w: World, c: City, not: Set<number>): number {
  let best = 0,
    s = -1;
  for (const a of w.people(c.id)) {
    if (w.age(a) < 24 || a.jail || a.gang || not.has(a.id)) continue;
    const v = a.edu * 22 + a.tr.soc * 0.4 + a.tr.hon * 0.4 + ((a.id * 7919) % 20);
    if (v > s) {
      s = v;
      best = a.id;
    }
  }
  return best;
}
const alive = (w: World, c: City, id: number) => {
  const a = w.agents.get(id);
  return a && a.city === c.id && !a.jail ? a : undefined;
};
/** The richest shop or factory owner of the town, who may fancy a newspaper. */
function tycoon(w: World, c: City): Agent | undefined {
  let best: Agent | undefined;
  for (const t of ['com', 'ind', 'off'] as const)
    for (const b of w.of(c.id, t)) {
      const a = b.owner ? alive(w, c, b.owner) : undefined;
      if (a && (!best || a.money > best.money)) best = a;
    }
  return best && best.money > 5000 && classOf(w, best) >= 3 ? best : undefined;
}

export function mediaDaily(w: World, c: City) {
  const p = c.press,
    next = p.l.length;
  if (next < MEDIA.length && c.pop >= MEDIA[next].from) {
    p.l.push({ own: 'free', boss: 0, chief: 0, tone: 0, cred: 62, reach: 0, sweet: 0, asked: -99 });
    if (next) w.say(c.id, 'city', `${titleOf(c, next)} émet pour la première fois à ${c.name}`, { big: c.player > 0 });
  }
  if (!p.l.length) return;
  const heads = new Set(p.l.map((q) => q.chief)),
    real = truth(c);
  for (const q of p.l) {
    if (!alive(w, c, q.chief)) {
      q.chief = chiefOf(w, c, heads);
      heads.add(q.chief);
    }
    // A private title goes back to its newsroom when its owner leaves or falls.
    if (q.own === 'boss' && !alive(w, c, q.boss)) Object.assign(q, { own: 'free', boss: 0 });
    q.sweet *= 0.9;
    const muzzle = gagged(c),
      line =
        q.own === 'town'
          ? Math.max(62, real)
          : q.own === 'boss'
            ? real * 0.4 + (9 - c.taxes.business) * 8 - (c.policies.includes('minWage') ? 14 : 0)
            : // The person at the head of the newsroom has opinions too, and they are not those of the newsroom next door.
              real * 0.8 -
              Math.min(26, c.dirt * 0.3) +
              clamp(((w.agents.get(q.chief)?.trust ?? 50) - 50) * 0.7, -30, 30),
      aim = clamp(Math.max(line, muzzle ? 48 : -100) + q.sweet, -100, 100);
    q.tone += (aim - q.tone) * 0.16;
    // Credit is what is left between the story told and the life lived.
    const gap = Math.abs(q.tone - real),
      base = q.own === 'free' ? 88 : q.own === 'boss' ? 76 : 70;
    q.cred += (clamp(base - gap * 0.55 - (muzzle ? 14 : 0) + (has(c, 'press') ? 6 : 0), 4, 96) - q.cred) * 0.07;
    if (q.own === 'town') c.money -= c.pop * PRESS_KEEP;
  }
  // Who listens to whom, counted again every night.
  const n = p.l.map(() => 0);
  let all = 0;
  for (const a of w.people(c.id)) {
    if (w.age(a) < ADULT) continue;
    all++;
    const m = follows(w, c, a);
    if (m >= 0) n[m]++;
  }
  p.l.forEach((q, i) => {
    q.reach = Math.round((100 * n[i]) / Math.max(1, all));
  });
  takeover(w, c);
  investigate(w, c);
}
/** A rich owner buys a title that annoys them, rarely, and never a second one. */
function takeover(w: World, c: City) {
  const l = c.press.l;
  if (l.length < 2 || has(c, 'press') || l.some((q) => q.own === 'boss') || !w.rng.chance(0.006)) return;
  const m = l.findIndex((q) => q.own === 'free' && q.reach < 45),
    a = tycoon(w, c);
  if (m < 0 || !a) return;
  const cost = MEDIA[m].price * 0.6;
  if (a.money < cost) return;
  a.money -= cost;
  Object.assign(l[m], { own: 'boss', boss: a.id });
  if (c.press.dig?.m === m) c.press.dig = null;
  remember(w, a, `S’est offert ${titleOf(c, m)}`, 12);
  w.say(c.id, 'economy', `${w.name(a)} rachète ${titleOf(c, m)} à ${c.name}`, { who: a.id, big: c.player > 0 });
}

/** Somebody asks questions, for days, and publishes what is true. */
function investigate(w: World, c: City) {
  const p = c.press,
    d = p.dig;
  if (d) {
    const q = p.l[d.m],
      a = alive(w, c, d.who);
    if (!a || q.own === 'town') {
      p.dig = null;
      return;
    }
    // The file empties when the town hall really cleaned up.
    if (c.dirt < 5) {
      p.dig = null;
      remember(w, a, 'Une enquête qui n’a rien donné : tout était en règle', 2);
      return;
    }
    d.p += 9 + a.edu * 3 + a.tr.con * 0.06 + c.dirt * 0.12 + (c.policies.includes('transparency') ? 6 : 0);
    if (d.p < 100) return;
    p.dig = null;
    q.cred = clamp(q.cred + 8);
    remember(w, a, `A publié l’enquête sur la mairie de ${c.name}`, 16);
    w.say(c.id, 'politics', `${titleOf(c, d.m)} publie l’enquête de ${w.name(a)} sur la mairie de ${c.name}`, {
      who: a.id,
      big: c.player > 0,
    });
    scandal(w, c);
    return;
  }
  if (c.dirt <= 9) return;
  const free = p.l
      .map((q, i) => [q, i] as const)
      .filter(([q]) => q.own === 'free' || (q.own === 'boss' && q.tone < -25)),
    law =
      (c.policies.includes('transparency') ? 2.4 : 1) *
      (c.policies.includes('freePress') ? 1.5 : gagged(c) ? 0.3 : 1) *
      lever(c, 'graft');
  if (!free.length || !w.rng.chance(((c.dirt - 8) / 100) * 0.2 * law * (0.55 + free.length * 0.3))) return;
  open(w, c, w.rng.pick(free)[1]);
}
function open(w: World, c: City, m: number) {
  const q = c.press.l[m];
  if (!alive(w, c, q.chief)) return;
  c.press.dig = { m, who: q.chief, p: 0, dirt: c.dirt };
  // Questions are asked before anything is printed: there is still time to answer, to clean up, or to do worse.
  if (c.player)
    w.say(c.id, 'politics', `${titleOf(c, m)} pose des questions sur les comptes de la mairie`, { who: q.chief });
}
/** Somebody has seen something: a newsroom that is not for sale starts asking questions at once. */
export function tipOff(w: World, c: City, odds: number) {
  const free = c.press.l.map((q, m) => [q, m] as const).filter(([q]) => q.own === 'free');
  if (!c.press.dig && !gagged(c) && free.length && w.rng.chance(odds)) open(w, c, w.rng.pick(free)[1]);
}

/** Prices and reasons not to, the same for the screen and for the command. */
const buyPrice = (c: City, m: number) => Math.round(MEDIA[m].price * (0.6 + c.press.l[m].reach / 100));
export function influence(w: World, c: City, m: number, v: MediaAct): Result {
  const p = c.press,
    q = p.l[m],
    r = w.rng;
  if (!q) return no('Ce média n’existe pas encore ici');
  const name = titleOf(c, m),
    dig = p.dig?.m === m ? p.dig : null;
  if (v !== 'free' && v !== 'buy' && w.day - q.asked < PATIENCE)
    return no(`${name} vous a déjà reçu. Revenez dans ${PATIENCE - (w.day - q.asked)} jours`);
  // A mayor who bends a press the charter protects does it in full view.
  if ((v === 'gag' || v === 'buy') && has(c, 'press'))
    return no('La charte protège la presse : aucun maire n’y touche');
  const pay = v === 'ads' ? adPrice(c.pop, m) : v === 'buy' ? buyPrice(c, m) : 0;
  if (pay && c.money < pay) return no(`Il faut ${pay.toLocaleString('fr-FR')} €`);
  /** The public of this newsroom changes its mind a little. */
  const public_ = (d: number) => {
    for (const a of w.people(c.id)) if (w.age(a) >= ADULT && follows(w, c, a) === m) a.trust = clamp(a.trust + d);
  };
  const caught = (chance: number) => {
    if (gagged(c) || !r.chance(chance)) return false;
    c.dirt = clamp(c.dirt + 10);
    c.boost -= 6;
    for (const o of p.l) if (o !== q && o.own !== 'town') o.tone = clamp(o.tone - 22, -100, 100);
    w.say(c.id, 'politics', `${c.mayorName} a fait pression sur ${name} : toute la presse de ${c.name} en parle`, {
      big: true,
    });
    return true;
  };
  switch (v) {
    case 'talk': {
      q.asked = w.day;
      if (dig) {
        // Said before it is printed: half the price of a scandal, and the slate is nearly clean.
        p.dig = null;
        c.boost -= 4;
        c.dirt *= 0.35;
        c.secret *= 0.4;
        q.cred = clamp(q.cred + 5);
        w.say(c.id, 'politics', `${c.mayorName} dit tout à ${name}, avant l’enquête`, { big: c.player > 0 });
        return ok('Vous avez parlé avant l’enquête. C’est rude, mais c’est dit par vous.');
      }
      const hard = q.own === 'town' ? 0 : 10 + Math.max(0, -q.tone) * 0.2 + c.dirt * 0.4,
        v = clamp(5 - hard * 0.22 + r.range(-1.5, 2.5), -6, 6);
      public_(v);
      q.tone = clamp(q.tone + v * 2, -100, 100);
      return ok(
        v > 1.5
          ? 'Entretien réussi : son public vous a trouvé convaincant.'
          : v > -1
            ? 'Entretien correct. Personne n’a changé d’avis.'
            : 'Entretien difficile : les bonnes questions n’ont pas eu de bonnes réponses.',
      );
    }
    case 'ads':
      q.asked = w.day;
      c.money -= pay;
      q.sweet = Math.min(60, q.sweet + (q.own === 'free' ? 24 : 40));
      q.cred = clamp(q.cred - (q.own === 'free' ? 5 : 3));
      return ok(`${name} vous trouve soudain des qualités`, pay);
    case 'gag': {
      if (!dig) return no(`${name} ne prépare rien contre vous`);
      q.asked = w.day;
      p.dig = null;
      const a = alive(w, c, dig.who);
      if (a) {
        remember(w, a, 'Son enquête a été enterrée par la mairie', -22);
        a.trust = clamp(a.trust - 30);
      }
      return caught(0.42 + (q.own === 'free' ? 0.14 : 0))
        ? ok('La pression s’est sue. C’est maintenant la pression, l’affaire.')
        : ok('L’article ne paraîtra pas. La journaliste ou le journaliste, lui, n’oubliera pas.');
    }
    case 'divert':
      if (p.noise > w.day) return no('La ville ne parle déjà que de cela');
      q.asked = w.day;
      q.cred = clamp(q.cred - 16);
      p.noise = w.day + NOISE;
      c.boost += 2;
      w.say(c.id, 'life', `${name} : « ${DECOYS[(w.day + c.id) % DECOYS.length]} »`, { big: c.player > 0 });
      return caught(0.14)
        ? ok('La ficelle était grosse : on sait d’où vient l’histoire')
        : ok('La ville ne parle plus que de cela');
    case 'buy':
      if (q.own === 'town') return no('Il est déjà à la ville');
      c.money -= pay;
      if (q.boss) {
        const a = alive(w, c, q.boss);
        if (a) a.money += pay;
      }
      Object.assign(q, { own: 'town', boss: 0, sweet: 0 });
      if (dig) p.dig = null;
      for (const a of w.people(c.id)) if (a.op[4] > 25) a.trust = clamp(a.trust - 4);
      w.say(c.id, 'politics', `La mairie de ${c.name} prend le contrôle de ${name}`, { big: true });
      return ok(`${name} est désormais municipal`, pay);
    case 'free':
      if (q.own !== 'town') return no('Il n’appartient pas à la ville');
      Object.assign(q, { own: 'free', sweet: 0 });
      q.cred = clamp(q.cred + 12);
      for (const a of w.people(c.id)) if (a.op[4] > 10) a.trust = clamp(a.trust + 3);
      w.say(c.id, 'politics', `${name} redevient indépendant à ${c.name}`, { big: c.player > 0 });
      return ok(`${name} appartient à ses journalistes`);
  }
}
const DECOYS = [
  'Un sanglier entre au conseil municipal et vote contre',
  'Le plus gros potiron de la région a disparu, la ville retient son souffle',
  'Il épouse sa rivale de belote après quarante ans de guerre',
  'Le coq du clocher indique une ville qui n’existe pas',
  'Exclusif : la recette secrète de la boulangerie enfin révélée',
];

/** NPC mayors use the press as they are: the honest talk, the others lean on it. */
export function handler(w: World, c: City, honest: number): { m: number; v: MediaAct } | null {
  const p = c.press,
    d = p.dig,
    may = (m: number) => p.l[m] && w.day - p.l[m].asked >= PATIENCE;
  if (d) {
    if (d.p < 45 || !may(d.m)) return null;
    if (honest > 45) return { m: d.m, v: 'talk' };
    return has(c, 'press') ? null : { m: d.m, v: 'gag' };
  }
  if (!w.rng.chance(0.03)) return null;
  const m = w.rng.int(0, Math.max(0, p.l.length - 1));
  if (!may(m)) return null;
  if (honest < 28 && c.trust < 45 && c.money > 9000 && p.l[m].own !== 'town' && !has(c, 'press'))
    return { m, v: 'buy' };
  if (honest > 60 && p.l[m].own === 'town') return { m, v: 'free' };
  if (c.money > 6000 && c.trust < 42) return { m, v: 'ads' };
  return { m, v: 'talk' };
}

/** The same fact, told with affection, or without. */
const SPIN: Record<NewsKind, [kind: string, plain: string, harsh: string]> = {
  war: ['la ville tient bon derrière sa mairie', 'les faits', 'à qui la faute ?'],
  politics: ['un choix courageux', 'ce qu’il faut en savoir', 'la mairie s’emmêle encore'],
  crime: ['la police déjà à l’œuvre', 'ce que l’on sait', 'où était la police ?'],
  city: ['la ville avance', 'le point sur la situation', 'et pendant ce temps, le reste attend'],
  weather: ['les services veillent', 'ce qui vous attend', 'personne n’avait rien prévu'],
  economy: ['l’économie sourit à la ville', 'les chiffres', 'qui paiera ?'],
  science: ['une fierté locale', 'comment ça marche', 'à quel prix ?'],
  region: ['on nous envie', 'chez les voisins', 'les voisins, eux, avancent'],
  life: ['il fait bon vivre ici', 'en bref', 'la mairie regarde ailleurs'],
};
const HEAVY: Record<NewsKind, number> = {
  war: 9,
  politics: 7,
  crime: 6,
  city: 5,
  economy: 5,
  weather: 4,
  science: 4,
  region: 2,
  life: 1,
};
/** News of the last days, the most striking first. A critical newsroom looks at crime first, a devoted one at works. */
function front(l: NewsDTO[], q: Outlet, told: Set<NewsDTO>): NewsDTO | undefined {
  const taste = (n: NewsDTO) =>
    HEAVY[n.kind] +
    (n.big ? 5 : 0) +
    (q.tone < -18 && (n.kind === 'crime' || n.kind === 'politics') ? 4 : 0) +
    (q.tone > 40 && (n.kind === 'city' || n.kind === 'science' || n.kind === 'life') ? 7 : 0);
  let best: NewsDTO | undefined,
    s = -99;
  for (const n of l) {
    // Newsrooms read each other: the second one looks for something else, unless it is big.
    const v = taste(n) - (told.has(n) ? (n.big ? 3 : 20) : 0);
    if (v >= s) {
      s = v;
      best = n;
    }
  }
  return best;
}
/** Without an opinion to push, each trade tells it its own way. */
const NEUTRAL = ['', 'les témoins racontent', 'les images'];
function headline(n: NewsDTO, q: Outlet, m: number): string {
  const s = q.tone > 25 ? SPIN[n.kind][0] : q.tone < -18 ? SPIN[n.kind][2] : NEUTRAL[m] || SPIN[n.kind][1];
  // One colon in a title is enough.
  return / : |[.?!…]$/.test(n.text)
    ? `${n.text}${/[.?!…]$/.test(n.text) ? '' : '.'} ${s[0].toUpperCase()}${s.slice(1)}`
    : `${n.text} : ${s}`;
}
export function pressDTO(w: World, c: City, mine: boolean): PressDTO {
  const p = c.press,
    since = w.tick - 3 * TICKS_PER_DAY,
    news = w.news.filter((n) => n.city === c.id && n.tick > since),
    named = (id: number) => {
      const a = w.agents.get(id);
      return a && { id, name: w.name(a) };
    },
    d = mine ? p.dig : null,
    told = new Set<NewsDTO>();
  return {
    l: p.l.map((q, m) => {
      const n = front(news, q, told);
      if (n) told.add(n);
      return {
        name: titleOf(c, m),
        own: q.own,
        boss: q.boss ? named(q.boss) : undefined,
        chief: named(q.chief),
        tone: Math.round(q.tone),
        cred: Math.round(q.cred),
        reach: q.reach,
        title: n ? headline(n, q, m) : 'Rien à signaler, et c’est une nouvelle',
        x: n?.x,
        y: n?.y,
        who: n?.who,
        ads: adPrice(c.pop, m),
        buy: q.own === 'town' ? 0 : buyPrice(c, m),
        next: q.asked + PATIENCE,
      };
    }),
    dig: d && {
      m: d.m,
      who: d.who,
      name: named(d.who)?.name ?? '',
      p: Math.min(100, Math.round(d.p)),
      about: 'les comptes de la mairie',
    },
    noise: p.noise,
  };
}

/**
 * Televised debates. Citizens ask about what hurts them, the candidate answers in their own words, and every adult of
 * the city judges the answer with their own life and opinions. Nothing is drawn at random: a good answer here can be a
 * disaster in the city next door.
 */
import { ADULT, AXES, PROMISES, RETIRE, type RoundDTO, type Vec, type VoiceDTO } from '@mandat/shared';
import { type Meaning, understand } from './corpus.ts';
import { align } from './people.ts';
import { isIncumbent, KEPT, personal, pushOf } from './politics.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, Candidate, City, Debate, Player, World } from './world.ts';

const ROUNDS = 3;
const ASK: Record<string, string> = {
  lowTaxes: 'Les impôts m’étranglent. Vous comptez faire quoi ?',
  healthcare: 'Où est-ce que je me fais soigner, avec vous ?',
  schooling: 'Et l’école de mes enfants, vous y pensez ?',
  safety: 'Je n’ose plus sortir le soir. Que ferez-vous ?',
  transport: 'Je perds ma vie dans les transports. Vous avez une solution ?',
  greenCity: 'On respire mal, ici. C’est normal, d’après vous ?',
  employment: 'Je cherche du travail. Qu’avez-vous à me proposer ?',
  housing: 'Se loger devient impossible. Que dites-vous à ceux qui n’ont rien ?',
  culture: 'On s’ennuie, le soir. La ville peut-elle faire mieux ?',
  cleanHands: 'Comment savoir si vous n’êtes pas à vendre, comme les autres ?',
  roots: 'Que reste-t-il de nos traditions, avec vos projets ?',
  budget: 'Tout cela, vous le payez avec quel argent ?',
};
const RIVAL: Record<string, string> = {
  lowTaxes: 'Je baisserai l’impôt dès le premier mois.',
  healthcare: 'Un médecin à moins d’un quart d’heure de chaque porte.',
  schooling: 'Aucun enfant sans place en classe.',
  safety: 'Plus de rondes, et des peines qui font réfléchir.',
  transport: 'Des bus qui arrivent, et à l’heure.',
  greenCity: 'Des arbres là où il y a du béton.',
  employment: 'Chaque entreprise qui embauche sera aidée.',
  housing: 'On construit, et vite.',
  culture: 'Une ville où l’on a envie de sortir.',
  cleanHands: 'Mes comptes seront affichés à la porte de la mairie.',
  roots: 'Je suis d’ici, et je le resterai.',
  budget: 'Pas une promesse sans son financement.',
};
const DODGE = 'Vaste question. Je dirai seulement que la ville mérite mieux.';

/** What hurts here: average concern for each subject, among adults. */
function concerns(w: World, c: City): [string, number, Agent][] {
  const s = new Map<string, [number, number, Agent | null]>(Object.keys(PROMISES).map((k) => [k, [0, -1e9, null]]));
  for (const a of w.people(c.id)) {
    if (w.age(a) < ADULT || a.jail) continue;
    for (const [k, v] of s) {
      const u = personal(w, c, a, k) + align(a, PROMISES[k].vec) * 0.2;
      v[0] += u;
      if (u > v[1]) {
        v[1] = u;
        v[2] = a;
      }
    }
  }
  return [...s].filter(([, v]) => v[2]).map(([k, v]) => [k, v[0], v[2]!]);
}
const rivalLine = (k: Candidate, theme: string) => (k.promises.includes(theme) ? RIVAL[theme] : DODGE);

export function openDebate(w: World, c: City, k: Candidate): boolean {
  const rival = [...c.candidates].filter((q) => q !== k).sort((a, b) => b.poll - a.poll)[0];
  if (!rival) return false;
  const l = concerns(w, c).sort((a, b) => b[1] - a[1]);
  if (l.length < ROUNDS) return false;
  // Two burning subjects, and one nobody expected.
  const pick = [l[0], l[1], w.rng.pick(l.slice(2))],
    seen = new Set<number>();
  const rounds: RoundDTO[] = pick.map(([theme, , first]) => {
    let a = first;
    if (seen.has(a.id)) a = [...w.people(c.id)].find((q) => w.age(q) >= ADULT && !q.jail && !seen.has(q.id)) ?? a;
    seen.add(a.id);
    return { theme, id: a.id, who: w.name(a), q: ASK[theme], rival: rivalLine(rival, theme) };
  });
  c.debate = { day: w.day, cand: k.id, rival: rival.name, against: rival.id, rounds, i: 0, gain: 0 };
  return true;
}
/** How one voter takes one answer. */
function judge(w: World, c: City, a: Agent, k: Candidate, d: Debate, m: Meaning): number {
  const asked = d.rounds[d.i].theme,
    inc = isIncumbent(c, k);
  let u = 0;
  if (m.theme === 'attack') u = (a.tr.agr - 52) * 0.45 + (inc ? -6 : (46 - a.trust) * 0.35) - 5;
  else if (m.theme === 'empathy') u = 5 + (a.id === d.rounds[d.i].id ? 14 : 0) - (a.tr.agr - 40) * 0.1 - d.i * 2;
  else if (m.theme === 'empty') u = -17;
  else {
    u = m.side * (align(a, PROMISES[m.theme].vec) * 0.4 + clamp(personal(w, c, a, m.theme), -14, 26) * 0.6);
    // People notice who dodges, who says the opposite of their programme, and who already promised.
    u += m.theme === asked ? 7 : -7;
    if (k.promises.includes(m.theme)) u += m.side > 0 ? 3 : -16;
    if (inc && m.side > 0 && c.promises.includes(m.theme) && !KEPT[m.theme](c)) u -= 9;
    if (d.rounds.slice(0, d.i).some((r) => r.got?.theme === m.theme)) u -= 6;
  }
  return u * (0.6 + 0.4 * m.p);
}
/** What the opponent's line is worth to the same voter. */
function other(w: World, c: City, a: Agent, k: Candidate, theme: string): number {
  if (!k.promises.includes(theme)) return -7;
  const who = w.agents.get(k.id);
  return (
    align(a, PROMISES[theme].vec) * 0.4 +
    clamp(personal(w, c, a, theme), -14, 26) * 0.6 +
    ((who?.tr.cha ?? 50) - 50) * 0.12 +
    3
  );
}
const CROWD: [string, (w: World, a: Agent) => boolean][] = [
  ['Jeunes', (w, a) => w.age(a) < 30],
  ['Parents', (_w, a) => a.kids.length > 0],
  ['Sans emploi', (w, a) => !a.job && w.age(a) < RETIRE],
  ['Retraités', (w, a) => w.age(a) >= RETIRE],
  ['Aisés', (_w, a) => a.money > 8000],
];
function voice(a: Agent, w: World, m: Meaning, asked: string, good: boolean): VoiceDTO {
  const t =
    m.theme === 'attack'
      ? good
        ? 'Enfin quelqu’un qui dit les choses.'
        : 'Des insultes. Et mes problèmes, dans tout ça ?'
      : m.theme === 'empathy'
        ? good
          ? 'Ça fait du bien d’être écouté·e.'
          : 'C’est gentil. Et concrètement ?'
        : m.theme === 'empty'
          ? 'Je n’ai rien retenu.'
          : m.theme !== asked && !good
            ? `On parlait d’autre chose : « ${PROMISES[asked].name} ».`
            : good
              ? m.side > 0
                ? 'Voilà ce que je voulais entendre.'
                : 'Au moins, c’est franc.'
              : m.side > 0
                ? 'Ce n’est pas ma priorité.'
                : 'Vous nous abandonnez, voilà ce que j’entends.';
  return { id: a.id, name: w.name(a), text: t, good };
}
/** Plays one round: returns the share of voters won over. */
function play(w: World, c: City, k: Candidate, rival: Candidate, d: Debate, m: Meaning): number {
  const r = d.rounds[d.i],
    n = CROWD.map(() => [0, 0]);
  let yes = 0,
    t = 0,
    best: [number, Agent | null] = [-1e9, null],
    worst: [number, Agent | null] = [1e9, null];
  for (const a of w.people(c.id)) {
    if (w.age(a) < ADULT) continue;
    // A taste for faces, stable and personal: even a poor answer keeps its faithful, even a great one leaves some cold.
    const u = judge(w, c, a, k, d, m) - other(w, c, a, rival, r.theme) + (((a.id * 7919) % 17) - 8) * 2.6,
      win = u > 0;
    t++;
    if (win) yes++;
    CROWD.forEach(([, f], i) => {
      if (!f(w, a)) return;
      n[i][1]++;
      if (win) n[i][0]++;
    });
    if (a.id === r.id) continue;
    if (u > best[0]) best = [u, a];
    if (u < worst[0]) worst = [u, a];
  }
  const share = t ? yes / t : 0.5,
    asker = w.agents.get(r.id);
  r.got = m;
  r.score = Math.round(100 * share);
  r.groups = CROWD.map(
    ([l], i) => [l, n[i][1] ? Math.round((100 * n[i][0]) / n[i][1]) : -1] as [string, number],
  ).filter((g) => g[1] >= 0);
  r.voices = [
    ...(asker ? [voice(asker, w, m, r.theme, judge(w, c, asker, k, d, m) > other(w, c, asker, rival, r.theme))] : []),
    ...(best[1] && best[0] > 0 ? [voice(best[1], w, m, r.theme, true)] : []),
    ...(worst[1] && worst[0] < 0 ? [voice(worst[1], w, m, r.theme, false)] : []),
  ];
  // Words stay: they shape the image of the candidate until the vote.
  const v: Vec = PROMISES[m.theme]?.vec ?? {};
  for (const x of AXES) k.stand[x] = clamp((k.stand[x] ?? 0) + (v[x] ?? 0) * m.side * 0.22, -40, 40);
  return share;
}
export function answerDebate(w: World, c: City, k: Candidate, p: Player, text: string): Result {
  const d = c.debate;
  if (!d || d.cand !== k.id || d.i >= d.rounds.length) return no('Aucun débat en cours');
  const rival = c.candidates.find((q) => q.id === d.against);
  if (!rival) {
    c.debate = null;
    return no('Votre adversaire a quitté la course');
  }
  const m = understand(text),
    share = play(w, c, k, rival, d, m),
    v = pushOf(p, (share - 0.45) * 13);
  d.rounds[d.i].said = text;
  k.push += v;
  rival.push -= v * 0.4;
  d.gain = Math.round((d.gain + v) * 10) / 10;
  d.i++;
  if (d.i >= d.rounds.length) {
    const mean = Math.round(d.rounds.reduce((s, r) => s + (r.score ?? 0), 0) / d.rounds.length);
    w.say(
      c.id,
      'politics',
      mean > 55
        ? `Débat à ${c.name} : ${p.name} convainc ${mean} % des téléspectateurs face à ${rival.name}`
        : mean > 42
          ? `Débat serré à ${c.name} entre ${p.name} et ${rival.name}`
          : `Débat à ${c.name} : ${rival.name} prend l’avantage sur ${p.name}`,
      { big: true },
    );
  }
  return ok(`${Math.round(share * 100)} % des électeurs préfèrent votre réponse`);
}
/** Two days before the vote, NPC candidates meet too, under the same judges. */
export function debateDaily(w: World, c: City) {
  if (c.debate && !c.candidates.length) c.debate = null;
  if (c.electionDay - w.day !== 2 || c.candidates.length < 2 || c.candidates.some((k) => k.player)) return;
  const [k, rival] = [...c.candidates].sort((a, b) => b.poll - a.poll);
  if (!openDebate(w, c, k) || !c.debate) return;
  const d = c.debate;
  let s = 0;
  for (; d.i < d.rounds.length; d.i++) {
    const asked = d.rounds[d.i].theme,
      own = k.promises.includes(asked);
    s += play(
      w,
      c,
      k,
      rival,
      d,
      own
        ? { theme: asked, side: 1, p: 0.9 }
        : { theme: k.promises[d.i % k.promises.length] ?? 'empty', side: 1, p: 0.8 },
    );
  }
  const v = (s / d.rounds.length - 0.45) * 13;
  k.push += v;
  rival.push -= v * 0.6;
  c.debate = null;
  w.say(c.id, 'politics', `Débat à ${c.name} : ${v > 0 ? k.name : rival.name} sort vainqueur`, {
    who: v > 0 ? k.id : rival.id,
  });
}

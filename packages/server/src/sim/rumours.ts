/**
 * Rumours: stories that travel from friend to friend, and grow on the way.
 *
 * Each citizen carries their own version of a story, how much they believe it and who told them. Nothing is broadcast:
 * a rumour only lives through the meetings of `mind.ts`, so it follows families, workplaces and cafés, dies in a city
 * where people trust their mayor, and can be traced back, person by person, to the one who started it.
 */
import { ADULT, MAP, REPLIES, RUMOURS, type RumourKind, type RumourReply } from '@mandat/shared';
import { scandal } from './crime.ts';
import { has } from './levers.ts';
import { fog } from './media.ts';
import { align, remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, City, Rumour, World } from './world.ts';

const MAX_CITY = 3,
  LIFE = 26;
/** Is there something behind the story? */
const TRUE: Record<RumourKind, (w: World, c: City) => boolean> = {
  till: (_w, c) => c.secret > 600 || c.dirt > 30,
  pact: (_w, c) => c.mafia.pact,
  taxes: (_w, c) => c.taxes.income > 11,
  water: (_w, c) => c.river < 45,
  beast: (w, c) => w.herds.some((h) => (h.k === 'wolf' || h.k === 'bear') && Math.hypot(h.x - c.x, h.y - c.y) < 40),
  war: (_w, c) => c.relations.some((r, i) => i !== c.id && r < 25),
  school: (_w, c) => c.money < 1500 && c.schooled < 70,
  affair: (_w, c) => (c.id * 7 + c.mandateStart) % 3 === 0,
  treasure: () => false,
  rival: () => false,
};
const text = (r: Rumour, v: number) => RUMOURS[r.kind].say[v].replaceAll('$', r.about);
export const told = (r: Rumour, v: number) => text(r, v);
/** "que" and the story, elided when French asks for it. */
export const that = (s: string) => (/^[aeiouyéêh]/i.test(s) ? `qu’${s}` : `que ${s}`);
const find = (w: World, id: number) => w.rumours.find((r) => r.id === id);

/** Starts a story in someone's mouth. */
export function whisper(
  w: World,
  c: City,
  kind: RumourKind,
  from: Agent,
  about = c.mayorName,
  target = 0,
): Rumour | null {
  if (w.opts.rumours <= 0 || w.rumours.filter((r) => r.city === c.id).length >= MAX_CITY) return null;
  if (w.rumours.some((r) => r.city === c.id && r.kind === kind)) return null;
  const r: Rumour = {
    id: w.id(),
    city: c.id,
    kind,
    about,
    target,
    from: from.id,
    day: w.day,
    real: TRUE[kind](w, c),
    curve: [],
    peak: 0,
    used: [],
    traced: false,
    heard: 0,
    bel: 0,
    ver: 0,
  };
  w.rumours.push(r);
  learn(from, r.id, 90, 0, 0);
  return r;
}
function learn(a: Agent, id: number, belief: number, ver: number, by: number) {
  a.rum.push([id, Math.round(belief), ver, by]);
  if (a.rum.length > 4) a.rum.shift();
}
/** Two people talk: each passes on what the other does not know yet. */
export function gossip(w: World, a: Agent, o: Agent) {
  if (a.rum.length) tell(w, a, o);
  if (o.rum.length) tell(w, o, a);
}
function tell(w: World, a: Agent, o: Agent) {
  if (w.age(o) < 12) return;
  for (const q of a.rum) {
    const r = find(w, q[0]);
    if (!r || r.city !== o.city) continue;
    const had = o.rum.find((k) => k[0] === q[0]);
    if (had) {
      // Hearing it twice makes it truer; a sceptic plants a doubt.
      had[1] = clamp(had[1] + (q[1] - had[1]) * 0.12 + (q[1] > 40 ? 1.5 : 0));
      continue;
    }
    // One repeats what one believes, and chatterboxes repeat the rest too.
    if (!w.rng.chance((0.12 + a.tr.soc * 0.004) * (0.3 + q[1] / 100) * w.opts.rumours)) continue;
    const ver = q[2] < 3 && w.rng.chance(0.1 + (100 - a.tr.con) * 0.0022) ? q[2] + 1 : q[2],
      d = RUMOURS[r.kind],
      bond = o.friends.find((f) => f[0] === a.id)?.[1] ?? 0;
    const belief = clamp(
      50 +
        bond * 0.3 +
        align(o, d.vec) * 0.5 +
        (d.trust > 0 && !r.target ? (48 - o.trust) * 0.7 : 0) -
        o.edu * 6 -
        [0, 0, 14, 34][ver] -
        r.used.length * 7 +
        w.rng.range(-18, 18),
    );
    learn(o, r.id, belief, ver, a.id);
  }
}
/** Weight of what a citizen believes on their trust in the mayor. */
export function doubt(w: World, a: Agent): number {
  let s = 0;
  for (const q of a.rum) {
    const r = find(w, q[0]);
    if (r && !r.target) s += RUMOURS[r.kind].trust * (q[1] / 100) * (0.6 + q[2] * 0.25);
  }
  return s;
}
export function worry(w: World, a: Agent): number {
  let s = 0;
  for (const q of a.rum) {
    const r = find(w, q[0]);
    if (r) s += (RUMOURS[r.kind].mood * q[1]) / 100;
  }
  return s;
}
/** What believers hold against a candidate. */
export function stain(w: World, a: Agent, candidate: number): number {
  let s = 0;
  for (const q of a.rum) if (find(w, q[0])?.target === candidate) s += q[1] * (0.14 + q[2] * 0.04);
  return s;
}

export function rumoursDaily(w: World, c: City) {
  const mine = w.rumours.filter((r) => r.city === c.id),
    r = w.rng;
  // Doubt fades by itself, faster in a head that has seen other stories.
  // Where nobody believes the news any more, the street tells its own.
  const calm = Math.min(0.985, (has(c, 'press') ? 0.93 : 0.965) ** (1 / fog(c))),
    n = new Map<number, [number, number, number[]]>(mine.map((q) => [q.id, [0, 0, [0, 0, 0, 0]]]));
  let pop = 0;
  for (const a of w.people(c.id)) {
    pop++;
    if (!a.rum.length) continue;
    a.rum = a.rum.filter((q) => n.has(q[0]));
    for (const q of a.rum) {
      q[1] = Math.max(0, Math.round((q[1] * calm - 0.3) * 10) / 10);
      const k = n.get(q[0])!;
      k[0]++;
      if (q[1] >= 35) k[1]++;
      k[2][q[2]]++;
    }
  }
  for (const q of mine) {
    const [heard, bel, ver] = n.get(q.id)!,
      pc = pop ? (100 * bel) / pop : 0;
    q.heard = pop ? Math.round((1000 * heard) / pop) / 10 : 0;
    q.bel = Math.round(pc * 10) / 10;
    q.ver = ver.indexOf(Math.max(...ver));
    q.curve.push(Math.round(q.bel));
    if (q.curve.length > 30) q.curve.shift();
    if (q.peak < 12 && pc >= 12)
      w.say(c.id, 'life', `On raconte à ${c.name} ${that(text(q, q.ver))}`, { who: q.from, big: c.player > 0 });
    q.peak = Math.max(q.peak, pc);
    const age = w.day - q.day;
    // Smoke with a fire underneath: once enough people repeat it, someone checks.
    if (q.real && (q.kind === 'till' || q.kind === 'pact') && pc > 22 && r.chance(0.08)) {
      close(w, q);
      if (q.used.includes('deny')) c.boost -= 5;
      c.dirt = clamp(c.dirt + 6);
      scandal(w, c);
      continue;
    }
    if (age > LIFE || (age > 6 && pc < 1.5)) close(w, q);
  }
  if (c.pop < 40 || !r.chance(0.05 * w.opts.rumours)) return;
  start(w, c);
}
/** Somebody with a grudge, or simply a sense of theatre, says it first. */
function start(w: World, c: City) {
  const r = w.rng,
    l = [...w.people(c.id)].filter((a) => w.age(a) >= ADULT && !a.jail && !a.way);
  if (!l.length) return;
  const w8 = (Object.keys(RUMOURS) as RumourKind[])
    .filter((k) => k !== 'rival')
    .map((k) => [k, (TRUE[k](w, c) ? 3 : k === 'till' || k === 'pact' ? 0.5 : 0.8) * r.range(0.2, 1)] as const)
    .sort((a, b) => b[1] - a[1]);
  let best = r.pick(l),
    s = -1e9;
  for (let i = 0; i < 12; i++) {
    const a = r.pick(l),
      v = a.tr.soc * 0.6 + (50 - a.trust) - a.tr.hon * 0.3 + r.range(0, 30);
    if (v > s) {
      s = v;
      best = a;
    }
  }
  // A disloyal right hand knows whom to talk to.
  const d = w.agents.get(c.deputy.agent);
  if (c.player && d && d.city === c.id && c.deputy.loyalty < 40 && r.chance(0.5)) best = d;
  whisper(w, c, w8[0][0], best);
}
function close(w: World, q: Rumour) {
  w.rumours = w.rumours.filter((r) => r !== q);
}
/** Someone known for lies is no longer believed: smears reuse the same path as any other rumour. */
export function smear(w: World, c: City, name: string, target: number): boolean {
  const l = [...w.people(c.id)].filter((a) => w.age(a) >= ADULT && !a.jail && a.tr.soc > 50);
  if (!l.length) return false;
  const q = whisper(w, c, 'rival', w.rng.pick(l), name, target);
  if (!q) return false;
  // Leaflets do not wait for the bakery: a few people hear it on the first evening.
  for (let i = 0; i < Math.min(14, l.length); i++) {
    const a = w.rng.pick(l);
    if (!a.rum.some((k) => k[0] === q.id)) learn(a, q.id, 60, 0, q.from);
  }
  return true;
}

export function reply(w: World, c: City, id: number, v: RumourReply): Result {
  const q = w.rumours.find((r) => r.id === id && r.city === c.id);
  if (!q) return no('Plus personne n’en parle');
  if (q.target) return no('Cette histoire vise un candidat, pas la mairie');
  if (q.used.includes(v)) return no('Vous l’avez déjà fait pour cette rumeur');
  const cost = REPLIES[v].cost;
  if (c.money < cost) return no(`Il faut ${cost} €`);
  const l = [...w.people(c.id)].filter((a) => a.rum.some((k) => k[0] === id)),
    each = (f: (a: Agent, k: Agent['rum'][0]) => number) => {
      let n = 0;
      for (const a of l) {
        const k = a.rum.find((z) => z[0] === id)!,
          was = k[1];
        k[1] = Math.round(clamp(f(a, k)));
        if (was >= 35 && k[1] < 35) n++;
      }
      return n;
    };
  switch (v) {
    case 'deny': {
      q.used.push(v);
      const n = each((a, k) => k[1] * (a.trust > 55 ? 0.4 : a.trust > 38 ? 0.8 : 1.12));
      return ok(n ? `${n} habitants vous croient sur parole` : 'Personne n’a changé d’avis');
    }
    case 'proof': {
      if (q.real) return no('Vos services n’ont trouvé aucun document qui vous donne raison');
      q.used.push(v);
      c.money -= cost;
      const n = each((_a, k) => (w.rng.chance(0.8) ? k[1] * 0.25 : k[1]));
      return ok(`Documents publiés : ${n} habitants n’y croient plus`, cost);
    }
    case 'joke': {
      q.used.push(v);
      // Laughing works on tall stories. On a plausible one, it looks like contempt.
      const n = each((_a, k) => k[1] * [1.15, 0.95, 0.45, 0.2][k[2]]);
      return ok(n ? `La ville rit avec vous : ${n} habitants passent à autre chose` : 'Personne n’a ri');
    }
    case 'admit': {
      if (!q.real) return no('Vous n’avez rien à reconnaître : c’est faux');
      for (const a of w.people(c.id)) a.trust = clamp(a.trust - 5 + (a.tr.hon > 55 ? 3 : 0));
      if (q.kind === 'till' || q.kind === 'pact') c.dirt = clamp(c.dirt - 22);
      if (q.kind === 'pact') c.mafia.pact = false;
      close(w, q);
      w.say(c.id, 'politics', `${c.mayorName} reconnaît les faits devant les habitants`, { big: true });
      return ok('Vous l’avez dit vous-même : l’histoire n’intéresse plus personne');
    }
    case 'trace': {
      q.used.push(v);
      c.money -= cost;
      q.traced = true;
      const path = chain(w, q, l),
        s = w.agents.get(q.from);
      if (!s) return ok('La piste s’arrête : la première personne n’est plus là', cost);
      remember(w, s, 'La mairie a enquêté sur mes conversations', -14);
      return ok(
        `${w.name(s)} l’a dit en premier${path > 1 ? `, au bout d’une chaîne de ${path} personnes` : ''}${s.id === c.deputy.agent ? '. C’est votre bras droit.' : ''}`,
        cost,
      );
    }
  }
}
/** Longest chain of mouths between the source and those who know. */
function chain(w: World, q: Rumour, l: Agent[]): number {
  let best = 0;
  for (const a of l.slice(0, 300)) {
    let n = 1,
      k = a.rum.find((z) => z[0] === q.id);
    while (k?.[3] && n < 60) {
      n++;
      k = w.agents.get(k[3])?.rum.find((z) => z[0] === q.id);
    }
    best = Math.max(best, n);
  }
  return best;
}
/** Where a story is believed, home by home. */
export function rumourLayer(w: World): Uint8Array {
  const out = new Uint8Array(w.height.length);
  for (const a of w.agents.values()) {
    const v = a.rum.reduce((m, q) => Math.max(m, q[1]), 0),
      b = v > 20 ? w.buildings.get(a.home) : undefined;
    if (!b) continue;
    const at = w.cellOf(b);
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) {
        const i = at + y * MAP + x;
        if (i >= 0 && i < out.length) out[i] = Math.min(160, out[i] + (v * 0.5) / (1 + x * x + y * y));
      }
  }
  return out;
}

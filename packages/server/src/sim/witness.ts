/**
 * Witnesses. A brawl, a robbery, a crash, shots: whoever is close enough to see it does something at once, each according
 * to who they are. Some run home, some help, some tell the police who did it, and all of them remember the place. That
 * memory then weighs on where they go: see `dread`, read by every decision.
 */
import { ADULT, type CallKind, CHILD, cx, cy, TICKS_PER_DAY, TICKS_PER_HOUR } from '@mandat/shared';
import { arrest, go } from './mind.ts';
import { befriend, remember } from './people.ts';
import { clamp } from './rng.ts';
import type { Agent, Building, City, World } from './world.ts';

/** How far it is seen or heard, in cells, what it does to the nerves, and what one says of it for years. */
const SCENE: Partial<Record<CallKind | 'blast', [far: number, fear: number, text: string]>> = {
  brawl: [4, 11, 'Témoin d’une rixe en pleine rue'],
  assault: [3, 14, 'Témoin d’une agression'],
  burglary: [2, 6, 'A vu un cambrioleur à l’œuvre'],
  heist: [4, 15, 'A assisté à un braquage'],
  crash: [3, 8, 'A vu un accident de la route'],
  shooting: [7, 21, 'A entendu les coups de feu, tout près'],
  gasleak: [3, 6, 'L’odeur de gaz a vidé la rue'],
  blast: [9, 18, 'A senti l’explosion jusque dans les vitres'],
};
/** What they were doing can be dropped at once. Whoever works or studies only looks through the window. */
const FREE = new Set<Agent['act']>([
  'leisure',
  'social',
  'eat',
  'shop',
  'wander',
  'dog',
  'beach',
  'worship',
  'campaign',
]);
const DEAF = new Set<Agent['act']>(['sleep', 'jail', 'crime', 'heist', 'deal', 'brawl']);
/** Crimes somebody can be recognised for. */
const KNOWN = new Set<CallKind | 'blast'>(['assault', 'burglary', 'heist', 'shooting']);
/** Nobody sees through a whole district: the first so many are enough. */
const MOST = 90;

export interface Scene {
  /** Those who were there: they do not watch themselves. */
  who?: Agent;
  by?: Agent;
  b?: Building;
}
/** Something violent has just happened in cell `i`. Returns those who saw it. */
export function startle(w: World, c: City, k: CallKind | 'blast', i: number, at: Scene = {}): Agent[] {
  const scene = SCENE[k];
  if (!scene || i < 0) return [];
  const [far, fear, text] = scene,
    [x, y] = [cx(i), cy(i)],
    r = w.rng,
    seen: Agent[] = [];
  for (const a of w.people(c.id)) {
    if (a === at.who || a === at.by || a.way || DEAF.has(a.act)) continue;
    const b = w.buildings.get(a.at);
    if (!b || Math.hypot(b.x + b.n / 2 - x - 0.5, b.y + b.n / 2 - y - 0.5) > far + b.n / 2) continue;
    // A thief at the back of a house: most of the street sees nothing.
    if (k === 'burglary' && !r.chance(0.3)) continue;
    seen.push(a);
    if (seen.length >= MOST) break;
  }
  let help = 0,
    told = 0;
  for (const a of seen) {
    const age = w.age(a),
      // Steady nerves, and a trade that has seen worse.
      job = w.buildings.get(a.job)?.type,
      used = job === 'police' || job === 'barracks' || job === 'fire' || job === 'clinic' || job === 'hospital',
      nerve = a.tr.agr * 0.4 + a.tr.con * 0.4 + (used ? 45 : 0) + r.range(0, 40),
      kind = a.tr.hon * 0.5 + a.tr.soc * 0.4 + (used ? 25 : 0) + r.range(0, 30);
    remember(w, a, text, -Math.round(fear * (age < CHILD ? 1.5 : used ? 0.5 : 1)), i);
    if (age >= ADULT && at.who && !at.who.jail && help < 2 && kind > 72 && nerve > 48) {
      help++;
      at.who.need.health = clamp(at.who.need.health + 7);
      befriend(w, a, at.who, 14);
      remember(w, a, 'A porté secours à quelqu’un dans la rue', 9, i);
      remember(w, at.who, `Secouru·e par ${w.name(a)}`, 10);
      continue;
    }
    // Honest people talk to the police, unless the one they saw is a friend of theirs.
    if (KNOWN.has(k) && at.by && age >= CHILD && kind > 62 && !a.friends.some((f) => f[0] === at.by!.id && f[1] > 0))
      told++;
    if (nerve < 62 && FREE.has(a.act) && !w.onTheWay(a.id)) flee(w, a);
  }
  if (told && at.by && !at.by.jail && w.agents.has(at.by.id) && r.chance(Math.min(0.45, 0.07 * told))) {
    w.say(c.id, 'crime', `${w.name(at.by)} reconnu·e par ${told > 1 ? `${told} témoins` : 'un témoin'}`, {
      x,
      y,
      who: at.by.id,
    });
    arrest(w, at.by, c, 'une affaire résolue grâce aux témoins');
  }
  return seen;
}
/** Home, quickly, and not back out before the heart has slowed down. */
function flee(w: World, a: Agent) {
  const home = w.buildings.get(a.home);
  if (!home) return w.wake(a, w.tick + 1);
  // Whoever lives there locks the door.
  if (a.at === home.id) return w.wake(a, Math.max(a.next, w.tick + TICKS_PER_HOUR));
  go(w, a, 'home', home, w.rng.range(1, 2.5));
  // They run.
  const t = w.trips.get(a.id);
  if (t?.m || !t || t.s !== w.tick) return;
  const quick = Math.max(1, Math.round(t.d * 0.45));
  w.wake(a, Math.max(w.tick + 1, a.next - t.d + quick));
  t.d = quick;
}
/** Days after which a place is only half as frightening, or half as dear. */
const FADES = 16;
/** Does this person carry the memory of a place? Asked once per decision, before anything else. */
export const haunted = (a: Agent): boolean => {
  for (const m of a.mem) if (m.i !== undefined) return true;
  return false;
};
/** What the memories of a person say of a place: below zero they would rather not, above they like to come back. */
export function dread(w: World, a: Agent, b: Building): number {
  let s = 0;
  const x = b.x + b.n / 2,
    y = b.y + b.n / 2,
    day = w.tick / TICKS_PER_DAY;
  for (const m of a.mem) {
    if (m.i === undefined) continue;
    const d = Math.max(Math.abs(cx(m.i) + 0.5 - x), Math.abs(cy(m.i) + 0.5 - y)) - b.n / 2;
    if (d < 4) s += m.v * (1 - Math.max(0, d) / 5) * 0.5 ** ((day - m.d) / FADES);
  }
  return clamp(s * 1.6, -45, 16);
}

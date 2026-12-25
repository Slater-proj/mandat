/** Life paths: what each person longs for, how some drift into crime or drugs, and how others leave society. */
import {
  ADULT,
  BUILDINGS,
  CROOKS,
  GOALS_OF_LIFE,
  HOBBIES,
  idx,
  inMap,
  type LifeGoal,
  MAP,
  ORIGINS,
  RETIRE,
  taken,
  WATER,
  WAYS,
  type Way,
} from '@mandat/shared';
import { die } from './city.ts';
import { mark, remember, setHome, setJob } from './people.ts';
import { clamp } from './rng.ts';
import type { Act, Agent, City, World } from './world.ts';

// --- Goals ---------------------------------------------------------------------
/** Progress towards a goal, 0 to 100. */
export function goalProgress(w: World, a: Agent): number {
  const best = a.friends.filter((f) => f[1] > 40).length;
  switch (a.goal) {
    case 'roof':
      return a.home ? 100 : 5;
    case 'job':
      return a.job ? 100 : clamp(20 + a.tr.con * 0.5);
    case 'love':
      return a.partner ? 100 : clamp(Math.max(0, ...a.friends.map((f) => f[1])) * 2);
    case 'family':
      return a.kids.length ? 100 : a.partner ? 55 : 10;
    case 'friends':
      return clamp((best / 3) * 100);
    case 'study':
      return a.edu >= 3 ? 100 : a.edu * 33;
    case 'shop':
      return w.buildings.get(a.job)?.owner === a.id ? 100 : clamp((a.money / 1500) * 80, 0, 90);
    case 'rich':
      return clamp((a.money / 15000) * 100);
    case 'star':
      return ['culture', 'stadium'].includes(w.buildings.get(a.job)?.type ?? '') ? 100 : clamp(a.tr.cha * 0.8, 0, 90);
    case 'career': {
      const b = w.buildings.get(a.job);
      return b && BUILDINGS[b.type].edu >= 2 ? 100 : a.edu * 25 + (a.job ? 15 : 0);
    }
    case 'politics': {
      const c = w.cities[a.city];
      return a.id === c.mayorAgent || a.id === c.deputy.agent || c.candidates.some((k) => k.id === a.id)
        ? 100
        : clamp(a.tr.cha * 0.7);
    }
    case 'wild':
      return a.way ? 100 : clamp((60 - a.tr.soc) * 1.6);
    case 'clean':
      return clamp(100 - a.addict);
    case 'straight':
      return a.job && !a.gang && !a.jail ? 100 : 30;
    case 'crime':
      return clamp(a.crook * 25);
    case 'health':
      return clamp(a.need.health * 1.25);
    case 'peace':
      return clamp(a.mood * 0.6 + best * 12);
    default:
      return 0;
  }
}
/** What this person needs most, given where they stand in life. */
export function chooseGoal(w: World, a: Agent): LifeGoal | '' {
  const age = w.age(a);
  if (age < ADULT) return '';
  const o: [LifeGoal, number][] = [];
  const add = (g: LifeGoal, v: number) => o.push([g, v + w.rng.range(0, 28)]);
  if (a.addict > 40) add('clean', 70);
  if (!a.home && !a.way) add('roof', 80);
  if (a.need.health < 35) add('health', 75);
  if (a.crook || a.gang) {
    if (a.crook < 5) add('crime', 20 + a.tr.amb * 0.5);
    add('straight', 20 + a.tr.hon * 0.5);
  }
  if (!a.job && age < RETIRE && !a.way) add('job', 60);
  if (age >= RETIRE) add('peace', 60);
  if (!a.partner && age < 60) add('love', 30 + a.tr.soc * 0.3);
  if (a.partner && !a.kids.length && age < 42) add('family', 48);
  if (a.friends.filter((f) => f[1] > 40).length < 3) add('friends', a.tr.soc * 0.5);
  if (a.edu === 2 && age < 26) add('study', 30 + a.tr.con * 0.4);
  if (a.job && a.edu >= 2) add('career', 18 + a.tr.amb * 0.4);
  if (a.job) add('shop', a.tr.amb * 0.6);
  add('rich', a.tr.amb * 0.55);
  add('star', a.tr.cha * 0.55);
  if (a.edu >= 2) add('politics', (a.tr.cha + a.tr.amb) * 0.3);
  if (!a.kids.length && !a.way) add('wild', (70 - a.tr.soc) * 0.7 + a.op[0] * 0.15);
  o.sort((p, q) => q[1] - p[1]);
  // Already reached dreams are not dreams.
  for (const [g] of o) {
    a.goal = g;
    if (goalProgress(w, a) < 100) return g;
  }
  return 'peace';
}
/** How a goal bends everyday decisions. Read by mind.ts at every choice. */
export const DRIVE: Partial<Record<LifeGoal, Partial<Record<Act, number>>>> = {
  job: { home: -4 },
  love: { social: 12, leisure: 5 },
  friends: { social: 14 },
  family: { home: 8, social: 4 },
  study: { study: 14 },
  career: { work: 10 },
  shop: { work: 8, shop: -5 },
  rich: { work: 10, shop: -8, leisure: -4 },
  star: { leisure: 10 },
  politics: { social: 7, campaign: 12, protest: 4, listen: 14 },
  wild: { leisure: 5, social: -8 },
  clean: { rehab: 25, clinic: 10, social: 5 },
  straight: { work: 12, crime: -40, deal: -40, heist: -60 },
  crime: { crime: 14, deal: 14, heist: 10, work: -10 },
  health: { clinic: 16 },
  peace: { home: 5, social: 6 },
};
function dreams(w: World, a: Agent) {
  if (!a.goal) {
    a.goal = chooseGoal(w, a);
    return;
  }
  if (goalProgress(w, a) >= 100) {
    if (a.goal !== 'health' && a.goal !== 'peace') {
      mark(w, a, `Rêve accompli : ${GOALS_OF_LIFE[a.goal].toLowerCase()}`);
      remember(w, a, `Rêve accompli : ${GOALS_OF_LIFE[a.goal].toLowerCase()}`, 26);
    }
    a.goal = chooseGoal(w, a);
  } else if (w.rng.chance(0.012)) a.goal = chooseGoal(w, a); // people change
}

// --- Drugs ----------------------------------------------------------------------------
function habit(w: World, c: City, a: Agent) {
  const r = w.rng,
    age = w.age(a);
  if (a.addict > 0) {
    const care =
      (c.policies.includes('injection') ? 1.2 : 0) + (w.of(c.id, 'clinic').some((b) => b.on && b.mode === 2) ? 1.5 : 0);
    // No supply, some will, or some help: dependence fades. Otherwise it digs in.
    a.addict = clamp(a.addict + (c.drugs > 6 ? 0.9 : -0.8) - care - a.tr.con * 0.008);
    a.need.health = clamp(a.need.health - a.addict * 0.02);
    if (a.addict > 30) {
      const fix = Math.min(Math.max(0, a.money), 14);
      a.money -= fix;
      c.drugs = Math.max(0, c.drugs - 0.12);
    }
    if (a.addict > 70 && a.job && r.chance(0.02)) {
      setJob(w, a, null);
      remember(w, a, 'Renvoyé·e : trop d’absences, trop de mensonges', -20);
    }
    if (a.addict > 80 && r.chance(0.0025)) {
      w.say(c.id, 'crime', `Overdose à ${c.name} : ${w.name(a)}, ${age} ans`, { who: a.id });
      die(w, c, a, 'overdose');
      return;
    }
    if (a.addict <= 0) {
      mark(w, a, 'A décroché de la drogue');
      remember(w, a, 'Enfin libre de la drogue', 30);
    }
  } else if (
    c.drugs > 8 &&
    age >= 15 &&
    age < 55 &&
    a.mood < 48 &&
    r.chance(0.00012 * c.drugs * (1.3 - a.tr.con / 100))
  ) {
    a.addict = 18;
    mark(w, a, 'A goûté à la drogue un soir de déprime');
  }
}
/** Called when a dealer finishes a round. */
export function sell(w: World, c: City, a: Agent) {
  const r = w.rng;
  c.drugs = clamp(c.drugs + 0.9);
  a.money += r.int(30, 120);
  a.deeds++;
  const f = a.friends.length ? w.agents.get(r.pick(a.friends)[0]) : undefined;
  if (f && f.city === a.city && !f.addict && w.age(f) >= 15 && f.mood < 55 && r.chance(0.05)) {
    f.addict = 15;
    mark(w, f, `Entraîné·e dans la drogue par ${w.name(a)}`);
  }
}

// --- Crime ladder -------------------------------------------------------------------------
/** Promotion in the underworld: offences, then temperament. */
export function climb(w: World, a: Agent) {
  const t = a.tr,
    next = a.crook + 1,
    ready =
      next === 1
        ? a.deeds >= 2
        : next === 2
          ? a.deeds >= 7 && t.amb > 38
          : next === 3
            ? a.deeds >= 18 && t.agr > 42
            : next === 4
              ? a.deeds >= 34 && t.amb > 58
              : false;
  if (!ready) return;
  a.crook = next;
  mark(w, a, `Devient ${CROOKS[next]}`);
}
/** The family needs a head: the most seasoned criminal takes the chair. */
function underworld(w: World, c: City) {
  const boss = w.agents.get(c.boss);
  if (boss && boss.city === c.id) {
    if (!boss.jail) {
      boss.money += c.mafia.power * 2;
      return;
    }
    // Behind bars: the organisation staggers and looks for a successor.
    c.boss = 0;
    boss.crook = 4;
    c.mafia.power *= 0.6;
    w.say(c.id, 'crime', `Coup de filet : ${w.name(boss)}, à la tête de ${c.mafia.name}, est derrière les barreaux`, {
      big: true,
      who: boss.id,
    });
    return;
  }
  c.boss = 0;
  if (c.mafia.power < 22 || !w.rng.chance(0.1)) return;
  let best: Agent | null = null,
    top = 60;
  for (const a of w.people(c.id)) {
    if (a.jail || w.age(a) < 28 || a.tr.hon > 40 || a.way || a.id === c.mayorAgent) continue;
    const s = a.crook * 22 + a.tr.amb * 0.6 + a.tr.cha * 0.4 - a.tr.hon * 0.5;
    if (s > top) {
      top = s;
      best = a;
    }
  }
  if (!best) return;
  c.boss = best.id;
  best.crook = 5;
  if (best.gang) for (const g of c.gangs) g.members = g.members.filter((x) => x !== best.id);
  best.gang = 0;
  mark(w, best, `Prend la tête de ${c.mafia.name}`);
}

// --- Life in the wild -----------------------------------------------------------------------
/** A quiet place in the woods, far from roads but not from the world. */
function clearing(w: World, c: City): [number, number] | null {
  for (let k = 0; k < 240; k++) {
    const a = w.rng.range(0, 6.28),
      d = w.rng.range(18, 44),
      x = Math.round(c.x + Math.cos(a) * d),
      y = Math.round(c.y + Math.sin(a) * d);
    if (x < 3 || y < 3 || x > MAP - 4 || y > MAP - 4) continue;
    const i = idx(x, y);
    if (
      w.at[i] ||
      w.rail[i] ||
      taken(w.span[i]) ||
      w.road[i] ||
      w.wall[i] ||
      w.height[i] < WATER + 1 ||
      w.burn[i] ||
      (w.owner[i] && w.zone[i])
    )
      continue;
    let trees = 0,
      near = 0;
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        if (!inMap(x + dx, y + dy)) continue;
        const j = idx(x + dx, y + dy);
        if (w.tree[j]) trees++;
        if (w.road[j] || w.at[j]) near++;
      }
    if (trees >= 14 && !near) return [x, y];
  }
  return null;
}
export function goWild(w: World, c: City, a: Agent, way: Way): boolean {
  const at = clearing(w, c);
  if (!at) return false;
  const b = w.addBuilding(c.id, 'cabin', at[0], at[1]);
  b.on = true;
  setJob(w, a, null);
  setHome(w, a, b);
  a.at = b.id;
  a.way = way;
  a.title = WAYS[way];
  w.wake(a, w.tick + 6);
  if (a.gang) {
    for (const g of c.gangs) g.members = g.members.filter((x) => x !== a.id);
    a.gang = 0;
  }
  mark(
    w,
    a,
    `A quitté la ville pour vivre en ${way === 'hermit' ? 'ermite' : way === 'hunter' ? 'chasseur·se' : 'cueilleur·se'}`,
  );
  return true;
}
export function comeBack(w: World, a: Agent, why: string) {
  a.way = '';
  a.title = '';
  setHome(w, a, null);
  mark(w, a, why);
}
/** Which life outside suits this character? */
export const wayFor = (a: Agent): Way =>
  a.hobby === HOBBIES.indexOf('chasse') || a.tr.agr > 45 ? 'hunter' : a.tr.soc < 32 ? 'hermit' : 'forager';
function calling(w: World, c: City, a: Agent, wild: number): boolean {
  const age = w.age(a);
  if (a.way) {
    const h = w.buildings.get(a.home);
    if (!h || h.dead) {
      comeBack(w, a, 'Sa cabane a disparu, retour en ville');
      return true;
    }
    if (a.need.health < 25 && w.rng.chance(0.15)) comeBack(w, a, 'Malade, est revenu·e se faire soigner en ville');
    return true;
  }
  if (a.jail || a.goal !== 'wild' || age < 22 || age > 74 || a.partner || a.tr.soc > 46) return false;
  if (wild > 1 + c.pop / 140 || !w.rng.chance(a.mood < 50 ? 0.03 : 0.01)) return false;
  return goWild(w, c, a, wayFor(a));
}
/** The first inhabitants of the woods were there before the city. */
export function seedHermits(w: World, c: City, make: (age: number) => Agent, n: number) {
  for (let k = 0; k < n; k++) {
    const a = make(w.rng.int(30, 68));
    a.tr.soc = w.rng.range(5, 30);
    a.origin = ORIGINS.findIndex((o) => o.drawn?.includes('lumber'));
    if (!goWild(w, c, a, wayFor(a))) {
      w.agents.delete(a.id);
      return;
    }
  }
}

/** Once a day for each city. Dreams are reviewed every fourth day to spread the load. */
export function livesDaily(w: World, c: City) {
  c.drugs = Math.max(0, c.drugs * 0.93 - 0.1);
  const all = [...w.people(c.id)];
  let wild = all.filter((a) => a.way).length;
  for (const a of all) {
    if (!w.agents.has(a.id)) continue;
    if (w.age(a) >= ADULT) {
      if (a.id % 4 === w.day % 4) dreams(w, a);
      const before = a.way;
      if (calling(w, c, a, wild) && !before) wild++;
    }
    if (a.crook && !a.gang && !a.jail && a.job && a.crook < 5 && w.rng.chance(0.01)) {
      a.crook = 0;
      a.deeds = 0;
      mark(w, a, 'S’est rangé·e');
    }
    if (w.age(a) >= 15) habit(w, c, a);
  }
  underworld(w, c);
}

/**
 * How a town begins when there is nothing: one settler, a cabin, a lane and a wheel of wind. When the last town of the
 * region dies, somebody comes; the world never stops for want of people. The same start is offered to players.
 */
import { CABIN, CELLS, CRAFT_IDS, cx, cy, hallLook, idx, MAP, packHall, TICKS_PER_DAY } from '@mandat/shared';
import { clear, reset } from './ages.ts';
import { connect, place } from './governor.ts';
import { legend, tale } from './heritage.ts';
import { hearsay } from './minerals.ts';
import { befriend, makeAgent, mark, remember, setHome } from './people.ts';
import { install, newDeputy } from './politics.ts';
import { restore } from './works.ts';
import { type Agent, type City, hallOf, type World } from './world.ts';

/** Population from which a cabin is no longer enough, and the mayor builds a real town hall. */
export const OUTGROWN = 60;
/** Savings of a settler: enough for a lane, a windmill and a pump, not for mistakes. */
const PURSE = 16000;
/** Ground too poisoned to dig a well. */
const FOUL = 20;
/** Radius of the land a settler claims, the same as any town at its birth. */
const CLAIM = 12.5;

export const isCabin = (look: number) => hallLook(look).shape === CABIN;

/** A house, a cabin and the family that lives there. Returns the settler. */
export function homestead(w: World, c: City): Agent {
  const { x, y } = c,
    hall = w.of(c.id, 'hall')[0];
  // Logs whatever the walls of tomorrow: the paint of the gable is the only luxury.
  hall.look = packHall({ ...hallLook(hallOf(c.id)), shape: CABIN });
  hall.ready = 0;
  w.dirtyBuildings.add(hall.id);
  c.cool.lone = w.day;
  c.money = PURSE;
  // The first house stands across the lane, on the driest side.
  const spots = [-1, 4].flatMap((d) => [1, 2].flatMap((k) => [idx(x + k, y + d), idx(x + d, y + k)])),
    at = spots.find((i) => !w.at[i] && !w.road[i] && !w.rail[i] && !w.isWater(i) && w.roadBeside(cx(i), cy(i), 1) >= 0),
    r = w.rng,
    age = r.int(26, 44),
    a = makeAgent(w, c.id, age);
  // Nobody timid or idle leaves everything behind for a clearing.
  a.edu = Math.max(2, a.edu);
  a.tr.con = Math.max(60, a.tr.con);
  a.tr.amb = Math.max(60, a.tr.amb);
  const fam = [a];
  if (r.chance(0.7)) {
    const b = makeAgent(w, c.id, Math.max(22, age + r.int(-5, 5)), {
      sex: r.chance(0.93) ? ((1 - a.sex) as 0 | 1) : a.sex,
    });
    a.partner = b.id;
    b.partner = a.id;
    befriend(w, a, b, 80);
    fam.push(b);
    if (r.chance(0.5)) fam.push(makeAgent(w, c.id, r.int(1, 6), { last: a.last, parents: [a, b] }));
  }
  if (at !== undefined) {
    w.zone[at] = 1;
    const h = w.addBuilding(c.id, 'res', cx(at), cy(at));
    h.ready = 0;
    for (const f of fam) setHome(w, f, h);
  }
  for (const f of fam) {
    mark(w, f, `Première famille de ${c.name}`);
    remember(w, f, `Le premier soir à ${c.name}, il n’y avait que le vent`, 25);
  }
  c.pop = fam.length;
  return a;
}
/** Somebody stops here and stays. `c` is a site without a town, ruined or never lived on. */
export function pioneer(w: World, c: City, name?: string): Agent {
  const old = [...w.lost].reverse().find((q) => q.city === c.id),
    know = c.crafts;
  if (old) {
    reset(w, c.id, c.name);
    // They find a few books in the ruins.
    for (const k of CRAFT_IDS) c.crafts[k] = Math.round(know[k] * 0.25);
  }
  clear(w, c);
  for (let i = 0; i < CELLS; i++)
    if (!w.owner[i] && Math.hypot(cx(i) - c.x, cy(i) - c.y) < CLAIM) {
      w.owner[i] = c.id + 1;
      w.touch(i);
    }
  const { x, y } = c;
  for (let b = 0; b <= 3; b++)
    for (let a = 0; a <= 3; a++) {
      const i = idx(x + a, y + b);
      w.height[i] = Math.max(4, w.height[i]);
      if (!a || !b || a === 3 || b === 3) w.setRoad(i, 1);
    }
  w.addBuilding(c.id, 'hall', x + 1, y + 1);
  c.founded = true;
  c.since = w.day;
  c.mandateStart = w.day;
  const a = homestead(w, c);
  c.name = (name ?? christen(w, a, old?.name)).slice(0, 24);
  tale(w, c, legend(w, c));
  tale(w, c, `${w.name(a)} construit une cabane, et décide que ce sera ${c.name}`);
  hearsay(w, c);
  install(w, c, 0, a.id, [], true);
  // The first vote waits until there is somebody to vote.
  c.mandate = 1;
  newDeputy(w, c);
  connect(w, c);
  place(w, c, 'wind', { reserve: 0 });
  place(w, c, 'water', { reserve: 0 });
  // The best preserved houses of the old town are opened up again.
  if (old) {
    const l = [...w.buildings.values()].filter(
      (b) => b.dead && b.type === 'res' && b.hp > 45 && w.owner[w.cellOf(b)] === c.id + 1,
    );
    for (const b of l.sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y)).slice(0, 3)) {
      b.city = c.id;
      restore(w, b);
    }
  }
  // Those who had no town left have one again.
  for (const p of w.players) if (p.city < 0 && !w.cities[p.home]?.founded) p.home = c.id;
  w.say(
    c.id,
    'region',
    old
      ? `${w.name(a)} s’arrête devant les ruines de ${old.name}, pose son sac et bâtit une cabane. ${c.name} commence`
      : `${w.name(a)} choisit une clairière et bâtit une cabane. ${c.name} commence`,
    { big: true, x, y },
  );
  return a;
}
/** A name says where one comes from, or who one is. */
function christen(w: World, a: Agent, old?: string): string {
  const root = old?.replace(/^(Nouvelle|Haute|Belle|Sainte)-/, ''),
    used = new Set(w.cities.filter((c) => c.founded).map((c) => c.name)),
    l = [
      ...(root ? [`Nouvelle-${root}`, `Belle-${root}`] : []),
      `Clos-${a.last}`,
      `Mas-${a.last}`,
      `La Croix-${a.last}`,
      `Bourg-${a.last}`,
    ].filter((n) => !used.has(n) && n.length <= 24);
  return l.length ? w.rng.pick(l) : `Bourg-${w.day}`;
}

/** Where a settler would stop: clean ground, and as few ruins as possible to clear. */
function clearing(w: World, l: City[]): City | undefined {
  const poison = (c: City) => w.fallout[c.y * MAP + c.x];
  return l.filter((c) => poison(c) <= FOUL).sort((a, b) => poison(a) - poison(b) || a.id - b.id)[0];
}
export function pioneersDaily(w: World) {
  const empty = w.cities.filter((c) => !c.founded);
  if (empty.length === w.cities.length) {
    // Nobody anywhere. A few days of silence, for the forest and for whoever is watching, then a light in a window.
    const last = w.lost.length ? w.lost[w.lost.length - 1].to : -99;
    if (w.day - last < 4 || !w.rng.chance(0.3)) return;
    const c = clearing(w, empty);
    if (c) pioneer(w, c);
  } else if (w.opts.immigration && w.agents.size < w.opts.people - 60) {
    // Land where nobody ever lived draws its own settlers, as long as one place is left for a newcomer.
    const virgin = empty.filter(
      (c) =>
        c.id &&
        !w.lost.some((q) => q.city === c.id) &&
        !(w.owner[c.y * MAP + c.x] && w.owner[c.y * MAP + c.x] !== c.id + 1),
    );
    if (empty.length > 1 && virgin.length && w.rng.chance(0.03 * w.opts.immigration)) {
      const c = clearing(w, virgin);
      if (c) pioneer(w, c);
    }
  }
  for (const c of w.cities) {
    if (!c.founded || c.player || c.pop < OUTGROWN) continue;
    const hall = w.of(c.id, 'hall')[0];
    if (!hall || !isCabin(hall.look)) continue;
    hall.look = hallOf(c.id);
    hall.ready = w.tick + 2 * TICKS_PER_DAY;
    w.dirtyBuildings.add(hall.id);
    tale(w, c, `La cabane de ${c.name} laisse la place à une vraie mairie`);
    w.say(c.id, 'city', `${c.name} démonte la cabane du premier jour et bâtit une vraie mairie`, {
      big: true,
      x: c.x,
      y: c.y,
    });
  }
}

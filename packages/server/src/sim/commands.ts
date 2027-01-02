/** Single entry point for every city change: player, NPC mayor and deputy all go through here. */

import {
  ALL_NETS,
  type Brush,
  type BType,
  BUILDABLE,
  BUILDINGS,
  buyable,
  CONSULT_COST,
  COST,
  type Command,
  callDef,
  course,
  cultureOf,
  cx,
  cy,
  DECK,
  DRESS_COST,
  DUTIES,
  FEATS,
  FIELD_KEYS,
  fallsOf,
  forecourt,
  GIFTS,
  gateOf,
  greenLook,
  groundBill,
  groundIssue,
  groundwork,
  HALL_COST,
  HAMLET,
  HIGHWAY,
  harbourAt,
  headIssue,
  heightOf,
  IN_BED,
  idx,
  inMap,
  isGreen,
  isHarbour,
  isMarvel,
  isTrack,
  isTunable,
  levelOver,
  MAINS_CARE,
  MAX_PROMISES,
  MODES,
  type Net,
  type Network,
  nextProto,
  OFFSHORE,
  outlookIssue,
  PICKY,
  type Plan,
  POLICIES,
  PROMISES,
  packGreen,
  packHall,
  packProto,
  planCost,
  planExit,
  planMotorway,
  planStreet,
  type Raze,
  REPLANT,
  RESOURCES,
  ROADWORKS,
  ROOTS,
  RULES,
  SCHOOLS,
  SERVICE_NAMES,
  STYLES,
  settled,
  skiIssue,
  steepest,
  TECHS,
  TENDERS,
  TICKS_PER_HOUR,
  TOO_FAR,
  taken,
  tooSteep,
  trailIssue,
  UNITS,
  unfit,
  WATER,
} from '@mandat/shared';
import { crisisActions } from './actions.ts';
import { contested, outcry } from './aftermath.ts';
import { disarm, forge, launch } from './atom.ts';
import { plead, revolt, ruleOver } from './bonds.ts';
import { firmName, tenderPrice } from './builders.ts';
import { sendTo } from './calls.ts';
import { amend } from './charter.ts';
import { ballot, clashOf, force, levy, lobby } from './council.ts';
import { canSpeed, craftAct, lockOf, mayorOf, pickTalent, priceHere, talent } from './crafts.ts';
import { setLine } from './creeds.ts';
import { CRISES, resolve } from './crises.ts';
import { answerDebate } from './debate.ts';
import { densify } from './densify.ts';
import { lease, setTariff, signContract, spot } from './economy.ts';
import { broke, brush, bulldoze, cells, EDITS, layNet, mine, recorded, redo, roadLine, undo } from './edit.ts';
import { landPrice } from './estate.ts';
import { improve } from './evolve.ts';
import { mayRun } from './exile.ts';
import { renewArea } from './faults.ts';
import { decideFile } from './files.ts';
import { borrow, repay } from './finance.ts';
import { planForest } from './forestry.ts';
import { setGreen } from './gardens.ts';
import { setFeasts } from './gatherings.ts';
import { remote } from './grid.ts';
import { hamletsOf, most, raise, study } from './hamlets.ts';
import { earth } from './hands.ts';
import { haul } from './haulers.ts';
import { legend, tale } from './heritage.ts';
import { setGame } from './hunting.ts';
import { lead } from './lead.ts';
import { has, lever, nestEgg, sealed, vital } from './levers.ts';
import { list } from './listing.ts';
import { inBed } from './lots.ts';
import { respond } from './marches.ts';
import { herald, marvelIssue } from './marvels.ts';
import { influence } from './media.ts';
import { gesture } from './meet.ts';
import { knowsVein, survey, veinAt } from './minerals.ts';
import { displease } from './nuisance.ts';
import { blast } from './onlookers.ts';
import { startMission } from './orbit.ts';
import { remember, setJob } from './people.ts';
import { cratesOf, giveBack, reclaim, remount, take } from './plunder.ts';
import { answerThreat } from './powers.ts';
import { knows, labAct, techAct, watch, watchLaw } from './progress.ts';
import { dropQuarter, localLaw, nameQuarter, newQuarter, paintQuarter } from './quarters.ts';
import { rescue } from './renewal.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { mendArea } from './roadworks.ts';
import { dropRoute, layRoute } from './routes.ts';
import { reply } from './rumours.ts';
import { furnish } from './settings.ts';
import { begin, siteOrder } from './sites.ts';
import { blocked } from './ski.ts';
import { announce } from './speech.ts';
import { trade } from './squadron.ts';
import { settle } from './squats.ts';
import { starAct } from './stars.ts';
import { landOf } from './trails.ts';
import { served } from './transport.ts';
import { answer, propose } from './treaties.ts';
import { treat } from './unions.ts';
import { askPeace, atWar, breakPact, canDeclare, declareWar, order, recruit, unitsOf, unqueue } from './war.ts';
import { grownTrees } from './works.ts';
import { type Building, type City, type Player, type Project, staked, type World } from './world.ts';
import { order as orderMeasure } from './wrath.ts';

export { roadLine } from './edit.ts';
export { no, ok, type Result } from './result.ts';

/** An overbilled project costs this much more. */
const RIG = 1.3;

/** Constraints specific to some buildings: shore, altitude, technology. */
/** The discovery its next prototype would show, 0 when they are all out in the streets. */
export const toShow = (w: World, c: City) =>
  nextProto(
    c.tech.done,
    w.of(c.id, 'proto').map((b) => b.look),
  );
export function siteIssue(w: World, c: City, t: BType, x: number, y: number, n = BUILDINGS[t].size): string {
  const d = BUILDINGS[t],
    gift = GIFTS[t];
  if (gift && !w.divine) {
    if (!w.players.some((p) => p.id === c.player && p.feats.includes(gift)))
      return `Ambition à réaliser : ${FEATS[gift].name}`;
    if (w.of(c.id, t).length || c.projects.some((q) => q.type === t)) return 'Un seul par ville';
  }
  if (t === 'proto' && !w.divine) {
    if (c.projects.some((q) => q.type === t)) return 'Un prototype est déjà en préparation';
    if (!toShow(w, c)) return 'Il faut une découverte « Au-delà » qui n’est pas encore exposée';
  }
  if (isMarvel(t)) {
    const why = marvelIssue(w, c, t);
    if (why) return why;
  }
  if (d.tech && !knows(c, d.tech)) return `Recherche nécessaire : ${TECHS[d.tech].name}`;
  if (t !== 'rig' && !isHarbour(t, n) && w.footprint(x, y, n).some((i) => inBed(w, i))) return IN_BED;
  if (t === 'lumber' && grownTrees(w, x, y, d.radius!).length < 12) return 'Il faut une vraie forêt à moins de 9 cases';
  if (t === 'ski') return skiIssue(w.height, (i) => blocked(w, i), x, y, n);
  if (t === 'mill')
    return headIssue(
      w.places,
      w.height,
      x,
      y,
      [...w.buildings.values()].filter((b) => b.type === t && !b.dead),
    );
  if (t === 'lookout') return outlookIssue(fallsOf(w.places, w.height), x, y, n);
  if (t === 'trail') return trailIssue(landOf(w), x, y, n);
  // On a known deposit, any ground will do.
  const vein = t === 'mine' || t === 'quarry' ? veinAt(w, t, x, y, n) : null;
  if (d.minH && !(vein && knowsVein(c, vein)) && !w.footprint(x, y, n).some((i) => w.height[i] >= d.minH!))
    return t === 'mine'
      ? 'Il faut un gisement connu, ou une colline à creuser'
      : 'Il faut un affleurement de roche, ou une montagne';
  if (t === 'well' || t === 'rig') {
    const v = veinAt(w, t, x, y, n);
    if (!v || (!knowsVein(c, v) && !w.divine)) return 'Aucun gisement de pétrole ou de gaz connu ici';
    if (t === 'rig' && !w.divine && !w.of(c.id, 'port').some((p) => Math.hypot(p.x - x, p.y - y) <= OFFSHORE))
      return `Il faut un port à moins de ${OFFSHORE} cases`;
    return '';
  }
  if (isHarbour(t, n)) {
    const kept = staked(w, c);
    return harbourAt(
      w.height,
      w.road,
      (i) => !kept.has(i) && (w.isWater(i) ? !w.road[i] && !w.at[i] : !blocked(w, i)),
      x,
      y,
      n,
    ).why;
  }
  const wrong = groundIssue(
    { places: w.places, height: w.height, home: (i) => w.buildings.get(w.at[i])?.type === 'res' },
    t,
    x,
    y,
    n,
    PICKY.has(t) ? [...w.buildings.values()].filter((b) => b.type === t && !b.dead) : [],
  );
  if (wrong) return wrong;
  if (d.shore) {
    for (let b = -1; b <= n; b++)
      for (let a = -1; a <= n; a++) if (inMap(x + a, y + b) && w.isWater(idx(x + a, y + b))) return '';
    return 'Doit toucher l’eau';
  }
  return '';
}

/** Starts works that were paid for day after day. */
export const breakGround = (w: World, c: City, q: Project) =>
  run(w, c, { k: 'build', type: q.type, x: q.x, y: q.y, rig: q.rig }, undefined, q);
/** The network as the planners of shared/carriage.ts read it. */
const site = (w: World): Network => ({
  road: w.road,
  flow: w.flow,
  span: w.span,
  over: w.over,
  rail: w.rail,
  at: w.at,
  wet: (i) => w.isWater(i),
});
/** Carries out the plan of a road, a bridge, a tunnel or a motorway, or says why it cannot be. */
function pave(w: World, c: City, q: Plan, p?: Player, swap = false): Result {
  if (q.why) return no(q.why);
  const s = site(w),
    motor = q.ground.some(([, lv]) => lv === HIGHWAY),
    // Whoever gives up its street to a slope or a motorway must not leave a house without a way out.
    lost = new Set([...q.gone, ...q.ground.filter(([i, lv]) => lv === HIGHWAY && w.road[i]).map(([i]) => i)]);
  if (lost.size)
    for (const b of w.buildings.values())
      if (lost.has(b.road)) return no('Des bâtiments donnent sur cette rue : ils perdraient leur accès');
  const kept = staked(w, c),
    ours = (i: number) => mine(w, c, i) || !w.owner[i],
    // A slip road stays one when the street that leads to it is widened.
    ground = q.ground.map(([i, lv, f]): Plan['ground'][0] => [i, lv, f || (gateOf(w.flow[i]) >= 0 ? w.flow[i] : 0)]),
    fresh = ground.filter(([i, lv, f]) => swap || isTrack(w.surf[i]) || f !== w.flow[i] || !settled(s, i, lv, f)),
    // A plain street simply stops at the border; half a bridge or half a motorway would be worse than none.
    all = motor || q.up.length > 0;
  if ([...fresh, ...q.up].some(([i]) => kept.has(i)) && (p || all))
    return no('Un projet est prévu ici : annulez-le d’abord');
  if (all && [...fresh, ...q.up].some(([i]) => !ours(i))) return no('Ce terrain appartient à une autre ville');
  const own = fresh.filter(([i]) => ours(i) && !kept.has(i));
  if (!own.length && !q.up.length)
    return no(fresh.length ? 'Ce terrain appartient à une autre ville' : 'Rien à construire ici');
  const cost = swap
    ? own.reduce((n, [, lv]) => n + [0, COST.street, COST.avenue, COST.highway][lv], 0)
    : planCost({ ...q, ground: own }, s) +
      own.filter(([i, lv, f]) => isTrack(w.surf[i]) && settled(s, i, lv, f)).length * COST.street;
  if (broke(c, cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost;
  for (const [i, lv, f] of own) {
    if (!swap && !isTrack(w.surf[i]) && settled(s, i, lv, f)) {
      // Only the slip road is new: the street under it stays as it is.
      w.flow[i] = f;
      w.touch(i);
      w.roads.bump();
    } else w.setRoad(i, swap ? lv : lv === HIGHWAY ? lv : Math.max(lv, w.flow[i] ? 0 : w.road[i]), f);
  }
  for (const i of q.gone) w.setRoad(i, 0);
  for (const [i, span, over] of q.up) {
    w.setSpan(i, span, over);
    // Cables and pipes cross with the street.
    if (levelOver(over) < HIGHWAY && !w.net[i]) w.setNet(i, ALL_NETS);
  }
  return ok('', cost);
}
/** The street goes on past the gate of a new building: no lorry cuts across the grass. Returns what it cost. */
function approach(w: World, c: City, b: Building): number {
  const kept = staked(w, c),
    free = (i: number) =>
      mine(w, c, i) && !w.at[i] && !w.rail[i] && !w.span[i] && !w.wall[i] && !w.isWater(i) && !kept.has(i);
  let cost = 0;
  for (const [from, to] of forecourt(b.type, w.road, b.x, b.y, free, b.n))
    cost += run(w, c, { k: 'road', level: 1, x0: cx(from), y0: cy(from), x1: cx(to), y1: cy(to) }).cost ?? 0;
  if (cost) b.road = w.access(b);
  return cost;
}
/** Runs a command. What a player changes on the map is recorded, so that they can take it back. */
export function apply(w: World, c: City, cmd: Command, p?: Player): Result {
  return p && EDITS.has(cmd.k) ? recorded(w, c, cmd, p.id, () => run(w, c, cmd, p)) : run(w, c, cmd, p);
}
function run(w: World, c: City, cmd: Command, p?: Player, old?: { n: number }): Result {
  const pay = (n: number) => {
    c.money -= n;
  };
  const poor = (n: number) => broke(c, n);
  switch (cmd.k) {
    case 'road': {
      const l = course(cmd);
      if (!l) return no('Tracé impossible');
      if (cmd.level === HIGHWAY && !canSpeed(w, c)) return no('Savoir-faire nécessaire : Chantier, niveau 1');
      if (cmd.swap && cmd.level < HIGHWAY) {
        // Swapping narrows as well as widens, but never lays anything new.
        const list = l.filter((i) => w.road[i] && !w.flow[i] && (w.road[i] !== cmd.level || isTrack(w.surf[i])));
        return pave(w, c, { ground: list.map((i) => [i, cmd.level, 0]), up: [], gone: [], why: '' }, p, true);
      }
      const pass = cmd.pass ?? 'auto',
        plan = cmd.level === HIGHWAY ? planMotorway(l, pass, site(w)) : planStreet(l, cmd.level, pass, site(w));
      if (!plan.why && l.some((i) => !w.road[i])) {
        const up = new Set(plan.up.map(([i]) => i));
        plan.why = tooSteep(steepest(l, w.height, (i) => up.has(i)));
      }
      return pave(w, c, plan, p);
    }
    case 'hamlet': {
      if (!w.divine && c.pop < HAMLET.pop)
        return no(`Il faut au moins ${HAMLET.pop} habitants pour peupler un village`);
      const n = most(c);
      if (!w.divine && hamletsOf(w, c).length >= n)
        return no(
          `${n} village${n > 1 ? 's' : ''} pour une ville de cette taille : le suivant à ${HAMLET.pop + n * HAMLET.each} habitants`,
        );
      const v = study(w, c, cmd.x, cmd.y);
      if (v.why) return no(v.why);
      if (poor(v.cost)) return no(`Il manque ${Math.round(v.cost - c.money).toLocaleString('fr-FR')} €`);
      pay(v.cost);
      const h = raise(w, c, v);
      return ok(`${h.name} est né : route, lieu de culte, et ${HAMLET.first} maisons en chantier`, v.cost);
    }
    case 'exit':
      if (!canSpeed(w, c)) return no('Savoir-faire nécessaire : Chantier, niveau 1');
      return pave(w, c, planExit(idx(cmd.x, cmd.y), site(w)), p);
    case 'rail': {
      const l = course(cmd),
        tracks = cmd.two === false ? 1 : 2;
      if (!l) return no('Tracé impossible');
      if (l.some((i) => w.span[i] && Math.abs(heightOf(w.span[i])) < DECK))
        return no('Une pente de route est sur le tracé');
      if (l.some((i) => w.flow[i] && w.road[i] === HIGHWAY))
        return no('Une voie ferrée ne coupe pas une autoroute : posez les rails d’abord, l’autoroute les enjambera');
      const list = l.filter((i) => w.rail[i] < tracks);
      if (list.some((i) => w.at[i])) return no('Un bâtiment est sur le tracé');
      const foreign = list.filter((i) => w.owner[i] && !mine(w, c, i));
      // Crossing a neighbour takes a decent relation, and never cuts through its districts.
      for (const i of foreign) {
        const o = w.cities[w.owner[i] - 1];
        if (w.zone[i]) return no(`Le tracé coupe un quartier de ${o.name}`);
        if (!w.divine && (c.relations[o.id] ?? 50) < 40)
          return no(`${o.name} refuse le passage : relation trop fraîche`);
      }
      if (!list.length) return no('Des rails sont déjà posés ici');
      const cost = Math.round(
        list.reduce(
          (s, i) =>
            s + ((w.isWater(i) ? COST.railBridge : COST.rail) * (tracks - w.rail[i]) * (tracks < 2 ? 1.3 : 1)) / 2,
          0,
        ),
      );
      if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      pay(cost);
      for (const i of list) w.setRail(i, tracks);
      return ok(p ? served(w, list[0]) : '', cost);
    }
    case 'zone': {
      const l = cells(cmd);
      if (!l) return no('Zone trop grande');
      const more = new Set(
        cmd.buy && cmd.zone ? buyable(w.owner, w.road, l, c.id + 1).filter((i) => !w.isWater(i)) : [],
      );
      // On ground already zoned that way, built or not, only the limit of height changes.
      const f = cmd.zone ? cmd.floors : 0,
        cap =
          f === undefined || !cmd.zone
            ? []
            : l.filter((i) => mine(w, c, i) && w.zone[i] === cmd.zone && !w.road[i] && w.tall[i] !== f);
      const t = l.filter(
        (i) =>
          (mine(w, c, i) || more.has(i)) &&
          !w.road[i] &&
          !w.rail[i] &&
          !taken(w.span[i]) &&
          !w.at[i] &&
          !w.wall[i] &&
          !w.isWater(i) &&
          w.zone[i] !== cmd.zone,
      );
      if (!t.length && !cap.length) return no('Aucun terrain libre à vous dans cette zone');
      const cost = (cmd.zone ? t.length * COST.zone : 0) + more.size * COST.annex;
      if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost);
      settleOn(w, c, more);
      for (const i of t) {
        w.zone[i] = cmd.zone;
        w.tall[i] = f ?? 0;
        w.touch(i);
      }
      for (const i of cap) {
        w.tall[i] = f!;
        w.touch(i);
      }
      return ok(
        more.size
          ? `${more.size} parcelles achetées et zonées`
          : cap.length && !t.length
            ? f
              ? `${cap.length} terrains limités à ${f} étages`
              : `${cap.length} terrains suivent de nouveau les règles de la ville`
            : '',
        cost,
      );
    }
    case 'build': {
      const t = cmd.type as BType;
      if (!BUILDABLE.includes(t)) return no('Bâtiment inconnu');
      const d = BUILDINGS[t],
        // A site approved under older rules keeps the plot it was drawn on.
        n = old?.n ?? d.size;
      if (!inMap(cmd.x + n - 1, cmd.y + n - 1)) return no('Hors de la carte');
      const f = w.footprint(cmd.x, cmd.y, n);
      // The open sea belongs to whoever plants a platform in it.
      const afloat = t === 'rig',
        // Part of a harbour is won over the water.
        wharf = isHarbour(t, n);
      const more = new Set(cmd.buy && !afloat ? buyable(w.owner, w.road, f, c.id + 1) : []);
      if (f.some((i) => !mine(w, c, i) && !more.has(i) && !(afloat && !w.owner[i])))
        return no('Hors de votre territoire');
      if (afloat && !f.every((i) => w.isWater(i))) return no('Se pose entièrement sur l’eau');
      if (!afloat && !wharf && f.some((i) => w.isWater(i))) return no('Impossible sur l’eau');
      if (f.some((i) => w.at[i] || w.road[i] || w.rail[i] || taken(w.span[i]) || w.wall[i]))
        return no('Emplacement occupé');
      if (!old && !cmd.plan) {
        const kept = staked(w, c);
        if (f.some((i) => kept.has(i))) return no('Un projet est prévu ici : annulez-le d’abord');
      }
      const lock = old ? '' : lockOf(w, c, t);
      if (lock) return no(lock);
      const issue = siteIssue(w, c, t, cmd.x, cmd.y, n);
      if (issue) return no(issue);
      const levels = f.map((i) => w.height[i]),
        // A harbour pays for what it wins over the water, the others for the earth that levels them with their street.
        works = afloat || wharf ? null : groundwork(w, cmd.x, cmd.y, n),
        barrier = works && !old && !w.divine ? unfit(works, n, t) : '',
        earth = works
          ? groundBill(works, c.soil)
          : { cost: wharf ? levels.reduce((x, h) => x + Math.abs(h - WATER), 0) * COST.terra : 0, soil: c.soil };
      if (barrier) return no(barrier);
      if (isGreen(t)) {
        if (!w.divine && w.strollFrom(cmd.x, cmd.y, n) < 0) return no(TOO_FAR);
      } else if (!w.divine && !afloat && w.roadBeside(cmd.x, cmd.y, n) < 0) {
        // Wind, sun and water can be harvested far from any street, at the end of a line or a pipe.
        const probe = { type: t, x: cmd.x, y: cmd.y, n, road: -1 } as Building;
        if (!remote(probe)) return no('Doit toucher une route');
        if (!w.grid.tap(probe, d.water > 0 ? 'water' : 'power'))
          return no(`Doit toucher une route ou une ${d.water > 0 ? 'canalisation' : 'ligne électrique'}`);
      }
      // Zoned plots belong to someone: the town hall buys them at market price.
      const land = f.reduce((s, i) => s + (w.zone[i] ? landPrice(w, i, c.realty.index) : 0), 0) * lever(c, 'land'),
        fair = priceHere(w, c, t) + earth.cost + (w.divine ? 0 : land),
        cost = Math.round(cmd.rig ? fair * RIG : fair),
        ground = more.size * COST.annex;
      const crates = cratesOf(w, c, t);
      if (cmd.plan && !crates) {
        // A large town has the offices to follow more of them.
        const most = (talent(w, c, 'works') ? 6 : 4) + Math.floor(c.pop / 2500);
        if (c.projects.length >= most) return no(`${most} projets au maximum`);
        if (c.projects.some((q) => q.x < cmd.x + n && cmd.x < q.x + q.n && q.y < cmd.y + n && cmd.y < q.y + q.n))
          return no('Un projet est déjà prévu ici');
        if (poor(more.size * COST.annex)) return no('Trésorerie insuffisante');
        pay(more.size * COST.annex);
        settleOn(w, c, more);
        c.projects.push({ id: w.id(), type: t, x: cmd.x, y: cmd.y, n, cost, paid: 0, rig: !!cmd.rig });
        herald(w, c, t, cmd.x, cmd.y, true);
        return ok(
          isMarvel(t)
            ? `Merveille réservée : ${d.name}. La ville la paie jour après jour, le chantier suivra`
            : `Projet lancé : ${d.name}, financé en huit jours`,
        );
      }
      if (poor(cost + ground)) return no(`Il manque ${Math.round(cost + ground - c.money).toLocaleString('fr-FR')} €`);
      // Two days of expenses are out of reach, except for what nobody can do without.
      if (!old && !w.divine && !vital(t) && c.money - cost < nestEgg(c) && has(c, 'golden'))
        return no(`Règle d’or : ${Math.round(nestEgg(c)).toLocaleString('fr-FR')} € doivent rester en caisse`);
      pay(cost + ground);
      c.soil = Math.min(4000, earth.soil);
      settleOn(w, c, more);
      if (afloat)
        for (const i of f) {
          w.owner[i] = c.id + 1;
          w.touch(i);
        }
      if (cmd.rig) {
        c.secret += Math.round((cost - fair) * 0.8);
        c.dirt = clamp(c.dirt + 4 + fair / 4000);
      }
      const b = w.addBuilding(c.id, t, cmd.x, cmd.y, n);
      if (isGreen(t)) b.look = furnish(w, c, b);
      if (t === 'proto') b.look = toShow(w, c) || packProto(w.rng.pick(FIELD_KEYS), w.rng.int(0, 40));
      const lane = afloat ? 0 : approach(w, c, b);
      if (crates) {
        remount(w, crates, b);
        return ok(
          `${d.name} se remonte, pierre par pierre : ${Math.ceil((b.ready - w.tick) / TICKS_PER_HOUR)} heures`,
          cost,
        );
      }
      // The crew, its price and its first orders. A friend takes his time, and cuts corners.
      const site = begin(w, b, 'new'),
        extra = site ? tenderPrice(c, cost) : 0;
      c.money -= extra;
      if (site && cmd.rig) {
        site.pace *= 0.85;
        site.risk *= 1.5;
      }
      herald(w, c, t, cmd.x, cmd.y, false);
      watch(w, c, t);
      displease(w, c, t, cmd.x, cmd.y);
      const hours = Math.ceil((b.ready - w.tick) / TICKS_PER_HOUR);
      return ok(
        `${d.name} : chantier de ${hours} heures${site ? `, ${firmName(w, site.firm)}` : ''}`,
        cost + extra + lane,
      );
    }
    case 'dropProject': {
      const q = c.projects.find((k) => k.id === cmd.id);
      if (!q) return no('Projet inconnu');
      c.projects = c.projects.filter((k) => k !== q);
      c.money += q.paid;
      return ok('Projet abandonné, sommes récupérées');
    }
    case 'tune': {
      const b = w.buildings.get(cmd.id);
      if (!b || b.city !== c.id || b.dead) return no('Ce bâtiment n’est pas à vous');
      if (b.firm) return no('Une société dirige ce site : rachetez-le d’abord');
      if (!isTunable(b.type)) return no('Ce bâtiment appartient à des habitants');
      if (cmd.mode !== undefined) {
        if (!(MODES[b.type] ?? [])[cmd.mode]) return no('Réglage inconnu');
        b.mode = cmd.mode;
      }
      if (cmd.fund !== undefined) b.fund = cmd.fund;
      if (cmd.shut !== undefined) {
        if (b.type === 'hall') return no('La mairie reste ouverte');
        b.shut = cmd.shut;
        if (b.shut) {
          for (const id of [...b.work]) {
            const a = w.agents.get(id);
            if (!a) continue;
            setJob(w, a, null);
            remember(w, a, 'Licencié·e : la mairie a fermé l’établissement', -20);
          }
          b.on = false;
          b.why = 'Fermé par la mairie';
        }
      }
      w.dirtyBuildings.add(b.id);
      return ok('Consignes transmises aux équipes');
    }
    case 'tender':
      c.tender = cmd.rule;
      return ok(`Marchés publics : ${TENDERS[cmd.rule].name.toLowerCase()}`);
    case 'site':
      return siteOrder(w, c, cmd);
    case 'improve': {
      const b = w.buildings.get(cmd.id);
      return b?.dead && b.city === c.id && b.type !== 'cabin' && cmd.do === 'repair'
        ? rescue(w, c, b)
        : improve(w, c, b, cmd.do);
    }
    case 'hall': {
      const b = w.of(c.id, 'hall')[0];
      if (!b) return no('La ville n’a plus de mairie');
      if (b.listed) return no('Votre mairie est classée : elle reste comme elle est');
      const cost = packHall(cmd) === b.look ? 0 : HALL_COST;
      if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      pay(cost);
      b.look = packHall(cmd);
      w.dirtyBuildings.add(b.id);
      return ok('La mairie change d’allure', cost);
    }
    case 'compose': {
      const b = w.buildings.get(cmd.id);
      if (!b || b.city !== c.id || !isGreen(b.type)) return no('Ce n’est ni une place ni un parc de la ville');
      if (b.listed) return no('Ce lieu est classé : il reste comme il est');
      const look = packGreen(cmd),
        cost = look === packGreen(greenLook(b.look, b.v)) ? 0 : DRESS_COST * b.n * b.n;
      if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      pay(cost);
      b.look = look;
      w.dirtyBuildings.add(b.id);
      return ok(`${BUILDINGS[b.type].name} : les jardiniers et les paveurs sont passés`, cost);
    }
    case 'permits':
      c.permits = cmd.v;
      return ok(
        ['Permis accordés automatiquement', 'Les grands permis passent par vous', 'Tous les permis passent par vous'][
          cmd.v
        ],
      );
    case 'file': {
      const open = c.files.length,
        msg = decideFile(w, c, cmd.id, cmd.v);
      return c.files.length < open ? ok(msg) : no(msg);
    }
    case 'deal':
      return propose(w, c, cmd as Parameters<typeof propose>[2]);
    case 'treaty':
      return answer(w, c, cmd.id, cmd.yes);
    case 'role':
      return no('Réservé à ceux qui ne sont pas maires');
    case 'net':
      return layNet(w, c, cmd.net as Net, cmd.on, cmd);
    case 'bulldoze':
      return bulldoze(w, c, cmd, (cmd.only ?? 'all') as Raze);
    case 'brush':
      return brush(w, c, { ...cmd, mode: cmd.mode as Brush });
    case 'earth':
      return earth(w, c, cmd);
    case 'leave':
    case 'deed':
      return no('Sans effet ici');
    case 'loan':
      return borrow(w, c, cmd.from, cmd.city, cmd.sum, cmd.days);
    case 'repay':
      return repay(w, c, cmd.id);
    case 'route':
      return layRoute(w, c, cmd);
    case 'dropRoute':
      return dropRoute(w, c, cmd.id);
    case 'survey':
      return survey(w, c, cmd.x, cmd.y);
    case 'rule':
      if (cmd.v === 'auto') delete c.rules[cmd.r];
      else c.rules[cmd.r] = cmd.v;
      return ok(`${RESOURCES[cmd.r].name} : ${RULES[cmd.v].toLowerCase()}`);
    case 'spot':
      return spot(w, c, cmd.r, cmd.n, cmd.buy);
    case 'contract':
      return signContract(w, c, cmd.id, cmd.yes);
    case 'haul':
      return haul(w, c, cmd);
    case 'tariff':
      return setTariff(w, c, cmd.v);
    case 'lease':
      return lease(w, c, cmd.id, cmd.on);
    case 'list':
      return list(w, c, cmd.id, cmd.on);
    case 'blast':
      return blast(w, c, cmd.id, cmd.on);
    case 'threat':
      return answerThreat(w, c, cmd.do);
    case 'measure':
      return orderMeasure(w, c, cmd.id);
    case 'quarter':
      return newQuarter(c, cmd.name);
    case 'quarterPaint':
      return paintQuarter(w, c, cmd.id, cmd);
    case 'quarterName':
      return nameQuarter(c, cmd.id, cmd.name);
    case 'quarterLaw':
      return localLaw(w, c, cmd.id, cmd.law, cmd.on);
    case 'quarterDrop':
      return dropQuarter(w, c, cmd.id);
    case 'undo':
      return undo(w, p?.id ?? 0, c);
    case 'redo':
      return redo(w, p?.id ?? 0, c);
    case 'tree': {
      const l = cells(cmd, 400);
      if (!l) return no('Zone trop grande');
      const t = l.filter(
        (i) =>
          mine(w, c, i) && !w.at[i] && !w.road[i] && !w.rail[i] && !taken(w.span[i]) && !w.isWater(i) && !w.tree[i],
      );
      if (!t.length) return no('Rien à planter ici');
      const cost = t.length * COST.tree;
      if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost);
      for (const i of t) {
        w.tree[i] = w.rng.int(1, 2);
        w.touch(i);
      }
      return ok('', cost);
    }
    case 'wall': {
      const t = roadLine(cmd.x0, cmd.y0, cmd.x1, cmd.y1).filter(
        (i) =>
          mine(w, c, i) &&
          !w.at[i] &&
          !w.road[i] &&
          !w.rail[i] &&
          !taken(w.span[i]) &&
          !w.isWater(i) &&
          w.wall[i] < 100,
      );
      if (!t.length) return no('Aucun terrain libre à vous ici');
      const cost = t.length * COST.wall;
      if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost);
      for (const i of t) {
        w.wall[i] = 100;
        w.zone[i] = 0;
        w.tree[i] = 0;
        w.touch(i);
      }
      return ok('Les routes qui le traversent restent des portes', cost);
    }
    case 'minefield': {
      const l = cells(cmd, 60);
      if (!l) return no('Champ de mines trop grand');
      const t = l.filter((i) => mine(w, c, i) && !w.at[i] && !w.isWater(i) && !c.mines.includes(i));
      if (!t.length) return no('Aucun terrain possible ici');
      if (c.mines.length + t.length > 200) return no('200 mines au maximum');
      const cost = t.length * COST.minefield;
      if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost);
      c.mines.push(...t);
      return ok('Mines posées. Vous seul savez où.', cost);
    }
    case 'mend':
      return mendArea(w, c, cmd);
    case 'remain':
      return renewArea(w, c, cmd);
    case 'mains':
      c.mains.care = cmd.v;
      return ok(`Réseaux : ${MAINS_CARE[cmd.v].name.toLowerCase()}`);
    case 'duty':
      c.duty[cmd.s] = cmd.v;
      return ok(`${SERVICE_NAMES[cmd.s].name} : ${DUTIES[cmd.v].name.toLowerCase()}`);
    case 'dispatch': {
      const q = w.calls.find((o) => o.id === cmd.call && o.city === c.id);
      if (!q) return no('Cet appel est déjà terminé');
      const from = cmd.from ? w.buildings.get(cmd.from) : undefined;
      if (cmd.from && from?.city !== c.id) return no('Cette équipe n’est pas à vous');
      const r = sendTo(w, q, cmd.s, from);
      if (r === 'far') return no('Aucune route ne mène là-bas');
      if (r === 'none') return no(`${SERVICE_NAMES[cmd.s].name} : aucune équipe disponible`);
      q.mine = true;
      return ok(`${SERVICE_NAMES[cmd.s].unit} en route : ${callDef(q.k).name.toLowerCase()}`);
    }
    case 'march':
      return respond(w, c, cmd.id, cmd.v);
    case 'union':
      return treat(w, c, cmd.u, cmd.v);
    case 'media':
      return influence(w, c, cmd.m, cmd.v);
    case 'creeds':
      return setLine(c, cmd.v);
    case 'feasts':
      return setFeasts(c, cmd.v, cmd.guard);
    case 'star':
      return starAct(w, c, cmd.id, cmd.v);
    case 'plane':
      return trade(w, c, cmd.b, cmd.i);
    case 'squat':
      return settle(w, c, cmd.b, cmd.v);
    case 'roadworks':
      c.roadworks = cmd.v;
      return ok(ROADWORKS[cmd.v].name);
    case 'densify':
      return densify(w, c, cmd);
    case 'forest':
      return planForest(w, c, cmd);
    case 'wild':
      if (cmd.plant !== undefined) {
        c.woods.plant = cmd.plant;
        return ok(`Après la coupe : ${REPLANT[cmd.plant].name.toLowerCase()}`);
      }
      return cmd.green !== undefined ? setGreen(c, cmd.green) : setGame(w, c, cmd);
    case 'plu': {
      const s = STYLES[cmd.style];
      if (s.tech && !knows(c, s.tech)) return no(`Recherche nécessaire : ${TECHS[s.tech].name}`);
      c.plu = { style: cmd.style, height: cmd.height, green: cmd.green, lots: cmd.lots };
      return ok('Règlement appliqué aux prochaines constructions et rénovations');
    }
    case 'tech':
      return techAct(c, cmd.id, cmd.do);
    case 'lab':
      return labAct(c, cmd.fund);
    case 'craft':
      return craftAct(w, c, cmd);
    case 'talent': {
      const who = p ?? mayorOf(w, c);
      return who ? pickTalent(who, cmd.id) : no('Réservé aux joueurs');
    }
    case 'recruit': {
      const e = recruit(w, c, cmd.unit);
      return e ? no(e) : ok(`${UNITS[cmd.unit].name} : en construction`);
    }
    case 'unqueue':
      return unqueue(c, cmd.id) ? ok('Commande annulée') : no('Cette commande est déjà livrée');
    case 'order': {
      const e = order(w, c, cmd);
      return e ? no(e) : ok('');
    }
    case 'lead':
      return lead(w, c, cmd);
    case 'disband': {
      const u = unitsOf(w, c.id).find((q) => q.k === cmd.unit);
      if (!u) return no('Aucune unité de ce type');
      w.units.delete(u.id);
      return ok('Unité démobilisée');
    }
    case 'stance':
      c.stance = cmd.v;
      return ok(atWar(w, c.id) ? 'Ordre transmis au front' : 'Consigne enregistrée');
    case 'rally':
      c.rally = [cmd.x, cmd.y];
      c.stance = 'rally';
      return ok('Point de ralliement fixé');
    case 'strike': {
      if (!atWar(w, c.id)) return no('Vous n’êtes pas en guerre');
      const k = atWar(w, c.id)!,
        foe = k.a === c.id ? k.b : k.a;
      if (w.owner[idx(cmd.x, cmd.y)] !== foe + 1) return no('La cible doit être en territoire ennemi');
      if (!unitsOf(w, c.id).some((u) => u.k === 'air')) return no('Aucune escadrille disponible');
      if (c.strikes.length > 8) return no('Trop de frappes en attente');
      c.strikes.push(idx(cmd.x, cmd.y));
      return ok('Frappe programmée');
    }
    case 'atom':
      if (cmd.do === 'answer') {
        c.answer = !!cmd.on;
        return ok(c.answer ? 'La riposte partira toute seule' : 'Aucune riposte sans votre ordre');
      }
      return cmd.do === 'forge' ? forge(w, c) : disarm(w, c);
    case 'nuke':
      return launch(w, c, cmd.x, cmd.y);
    case 'orbit':
      return startMission(w, c, cmd.id, cmd.pal);
    case 'war': {
      const o = w.cities[cmd.city],
        e = canDeclare(w, c, o);
      if (e) return no(e);
      if (cmd.goal === 'free') return no('Personne ne vous domine');
      declareWar(w, c, o, cmd.goal);
      return ok('La guerre est déclarée');
    }
    case 'peace': {
      const k = atWar(w, c.id, cmd.city);
      return k ? ok(askPeace(w, k, c)) : no('Vous n’êtes pas en guerre avec cette ville');
    }
    case 'loot':
      return cmd.do === 'take'
        ? take(w, c, w.buildings.get(cmd.id))
        : cmd.do === 'back'
          ? giveBack(w, c, cmd.id)
          : reclaim(w, c, cmd.id);
    case 'pact': {
      const o = w.cities[cmd.city];
      if (!o?.founded || o === c) return no('Ville inconnue');
      if (!cmd.on) {
        if (!c.allies.includes(o.id)) return no('Aucune alliance');
        breakPact(w, c, o);
        return ok('Alliance rompue');
      }
      if (c.allies.includes(o.id)) return no('Déjà alliées');
      if (c.bond) return no(`${w.cities[c.bond.lord].name} décide de vos alliances`);
      if (o.bond) return no(`${o.name} n’est pas libre de signer`);
      if (atWar(w, c.id, o.id)) return no('Faites d’abord la paix');
      if (c.allies.length > 1 || o.allies.length > 1) return no('Deux alliances au maximum');
      if ((o.relations[c.id] ?? 50) < 60) return no(`${o.name} refuse : il faut une relation de 60 %`);
      c.allies.push(o.id);
      o.allies.push(c.id);
      w.say(c.id, 'region', `${c.name} et ${o.name} signent une alliance défensive`, { big: true });
      return ok('Alliance signée');
    }
    case 'bond':
      if (cmd.do === 'revolt') return revolt(w, c);
      if (cmd.do === 'plead') return plead(w, c);
      return ruleOver(w, c, cmd.city, cmd.do, cmd.v);
    case 'folk':
      // Origins are chosen while the first houses go up, not rewritten afterwards.
      if (w.day - c.since > ROOTS) return no('Les origines d’une ville ne se réécrivent pas');
      if (cmd.id === c.folk) return no('C’est déjà le cas');
      c.folk = cmd.id;
      c.plu.style = cultureOf(c.folk).style;
      c.tales = [];
      tale(w, c, legend(w, c));
      return ok(`${c.name} sera la ville des ${cultureOf(c.folk).name}`);
    case 'exile':
      return no('Réservé aux anciens maires');
    case 'annex':
      return annex(w, c, cells(cmd, 900));
    case 'tax': {
      const v = levy(w, c, cmd);
      if (!v.ok) return no(`Le conseil refuse cette hausse : ${v.text}`);
      const rise = cmd.income - c.taxes.income;
      c.taxes = { income: cmd.income, property: cmd.property, business: cmd.business };
      if (rise >= 2 && cmd.income > 11) outcry(w, c, 'lowTaxes', rise * 3);
      return ok(v.text ? `Taux votés : ${v.text}` : 'Taux appliqués dès ce soir');
    }
    case 'policy': {
      if (!POLICIES[cmd.id]) return no('Ordonnance inconnue');
      if (cmd.on === c.policies.includes(cmd.id)) return no(cmd.on ? 'Déjà en vigueur' : 'Pas en vigueur');
      const clash = clashOf(c, cmd.id);
      if (cmd.on && clash) return no(`Incompatible avec : ${POLICIES[clash].name}`);
      const seal = sealed(c, cmd.id, cmd.on),
        // The charter may want everybody to be asked first.
        ask = has(c, 'people') && !w.divine ? Math.round(c.pop * CONSULT_COST) : 0;
      if (seal) return no(seal);
      if (ask && cmd.on && poor(ask)) return no(`Consultation des habitants : ${ask.toLocaleString('fr-FR')} €`);
      const v = ballot(w, c, cmd.id, cmd.on);
      if (!v.ok) return no(`Le conseil rejette le texte : ${v.text}`);
      pay(ask);
      if (cmd.on && !c.policies.includes(cmd.id)) c.policies.push(cmd.id);
      if (!cmd.on) c.policies = c.policies.filter((q) => q !== cmd.id);
      watchLaw(w, c, cmd.id, cmd.on);
      contested(w, c, cmd.id, cmd.on);
      return ok(`${POLICIES[cmd.id].name} : ${cmd.on ? 'adoptée' : 'abrogée'}${v.text ? `, ${v.text}` : ''}`, ask);
    }
    case 'school':
      if (!SCHOOLS[cmd.id]) return no('Programme inconnu');
      c.school = cmd.id;
      return ok(`Programme scolaire : ${SCHOOLS[cmd.id].name}`);
    case 'deputy':
      Object.assign(c.deputy, { active: cmd.active, taxes: cmd.taxes, policies: cmd.policies });
      return ok('Consignes transmises');
    case 'crisis': {
      const k = c.crises.find((q) => q.id === cmd.id);
      if (!k || cmd.choice >= CRISES[k.key].choices.length) return no('Cette affaire est close');
      return ok(resolve(w, c, k, cmd.choice));
    }
    case 'bid': {
      const k = w.contracts.find((q) => q.id === cmd.id);
      if (!k || k.until <= w.day || k.winner >= 0) return no('Appel d’offres clos');
      if (cmd.subsidy > Math.max(0, c.money)) return no('Trésorerie insuffisante');
      k.bids[c.id] = cmd.subsidy;
      return ok('Offre déposée');
    }
    case 'rumour':
      return reply(w, c, cmd.id, cmd.v);
    case 'meet':
      return gesture(w, c, cmd.id, cmd.do);
    case 'lobby':
      return lobby(w, c, cmd.seat, cmd.how, p);
    case 'force':
      return force(w, c, cmd.id);
    case 'charter':
      return amend(w, c, cmd.id, cmd.on, cmd.how, p);
    case 'address':
      return announce(w, c, cmd.tone, cmd.theme, cmd.vow);
    case 'speech': {
      const k = c.candidates.find((q) => q.player === p?.id);
      return p && k ? answerDebate(w, c, k, p, cmd.text) : no('Il faut être candidat');
    }
    case 'candidate':
    case 'quest':
    case 'scene':
      return no('Réservé aux joueurs');
    case 'deputyReplace':
    case 'action':
      return p ? crisisActions(w, c, cmd, p) : no('Réservé aux joueurs');
  }
}
/** Free land becomes part of the town. */
function settleOn(w: World, c: City, l: Iterable<number>) {
  for (const i of l) {
    w.owner[i] = c.id + 1;
    w.touch(i);
  }
}
/** Land purchase: neutral land at the going rate, or bought from a consenting neighbour. */
export function annex(w: World, c: City, l: number[] | null): Result {
  if (!l) return no('Zone trop grande');
  const free = l.filter((i) => !w.owner[i]),
    other = l.filter((i) => w.owner[i] && !mine(w, c, i));
  const t = new Set(free);
  let cost = free.reduce((s, i) => s + COST.annex + (w.isWater(i) ? -8 : 0), 0);
  const seller = new Map<number, number>();
  for (const i of other) {
    const o = w.cities[w.owner[i] - 1];
    if (w.at[i] || w.road[i]) continue;
    // A city only sells if it is friendly or desperate.
    if (!((o.relations[c.id] ?? 50) > 66 || o.money < 1500)) continue;
    const pr = COST.annex * 5;
    t.add(i);
    cost += pr;
    seller.set(o.id, (seller.get(o.id) ?? 0) + pr);
  }
  if (!t.size)
    return no(other.length ? 'Cette ville refuse de vendre : améliorez vos relations' : 'Rien à acquérir ici');
  if (
    ![...t].some((i) => {
      const x = cx(i),
        y = cy(i);
      return [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([a, b]) => inMap(x + a, y + b) && mine(w, c, idx(x + a, y + b)));
    })
  )
    return no('Le terrain doit toucher votre territoire');
  if (c.money < cost) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost;
  settleOn(w, c, t);
  for (const [id, v] of seller) {
    w.cities[id].money += v;
    w.say(c.id, 'region', `${c.name} rachète des terres à ${w.cities[id].name}`, { big: true });
  }
  return ok(`${t.size} parcelles acquises`, cost);
}
export function runCandidate(w: World, p: Player, city: number, promises: string[]): Result {
  const c = w.cities[city];
  if (!c?.founded) return no('Ville inconnue');
  promises = [...new Set(promises)].filter((q) => PROMISES[q]).slice(0, MAX_PROMISES);
  if (!promises.length) return no('Choisissez au moins une promesse');
  const bar = mayRun(w, p, c);
  if (bar) return no(bar);
  if (!c.candidates.length) {
    if (c.player === p.id) {
      c.promises = promises;
      return ok('Programme enregistré pour la prochaine campagne');
    }
    return no('La campagne n’est pas encore ouverte');
  }
  for (const o of w.cities) if (o.id !== city) o.candidates = o.candidates.filter((k) => k.player !== p.id);
  const k = c.candidates.find((q) => q.player === p.id);
  if (k) {
    k.promises = promises;
    k.push -= 3;
    return ok('Programme modifié (les électeurs notent le revirement)');
  }
  c.candidates.push({ id: -p.id, player: p.id, name: p.name, promises, push: 0, poll: 0, stand: {} });
  w.say(c.id, 'politics', `${p.name} se lance à la conquête de ${c.name}`, { big: true });
  return ok('Candidature déposée');
}

/** Single entry point for every city change: player, NPC mayor and deputy all go through here. */
import {
  type BType,
  BUILDABLE,
  BUILDINGS,
  COST,
  type Command,
  cx,
  cy,
  HIGHWAY,
  idx,
  inMap,
  isTunable,
  MAP,
  MAX_H,
  MAX_PROMISES,
  MODES,
  POLICIES,
  PROMISES,
  priceOf,
  SCHOOLS,
  STYLES,
  TECHS,
  TICKS_PER_HOUR,
  UNITS,
  WATER,
} from '@mandat/shared';
import { crisisActions } from './actions.ts';
import { CRISES, resolve } from './crises.ts';
import { buildingPrice, expropriation, landPrice } from './estate.ts';
import { mayRun } from './exile.ts';
import { decideFile } from './files.ts';
import { remember, setJob } from './people.ts';
import { knows, watch } from './progress.ts';
import { clamp } from './rng.ts';
import { answer, propose } from './treaties.ts';
import { askPeace, atWar, breakPact, canDeclare, declareWar, recruit, unitsOf } from './war.ts';
import { consume, grownTrees } from './works.ts';
import type { Building, City, Player, World } from './world.ts';

/** An overbilled project costs this much more. */
const RIG = 1.3;

export interface Result {
  ok: boolean;
  msg: string;
  cost: number;
}
export const ok = (msg = '', cost = 0): Result => ({ ok: true, msg, cost });
export const no = (msg: string): Result => ({ ok: false, msg, cost: 0 });

function cells(r: { x0: number; y0: number; x1: number; y1: number }, max = 1600): number[] | null {
  const x0 = Math.min(r.x0, r.x1),
    x1 = Math.max(r.x0, r.x1),
    y0 = Math.min(r.y0, r.y1),
    y1 = Math.max(r.y0, r.y1);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > max) return null;
  const l: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push(idx(x, y));
  return l;
}
/** L-shaped line: longest leg first. */
export function roadLine(x0: number, y0: number, x1: number, y1: number): number[] {
  const l: number[] = [],
    h = Math.abs(x1 - x0) >= Math.abs(y1 - y0),
    sx = Math.sign(x1 - x0) || 1,
    sy = Math.sign(y1 - y0) || 1;
  if (h) {
    for (let x = x0; x !== x1 + sx; x += sx) l.push(idx(x, y0));
    for (let y = y0; y !== y1 + sy; y += sy) l.push(idx(x1, y));
  } else {
    for (let y = y0; y !== y1 + sy; y += sy) l.push(idx(x0, y));
    for (let x = x0; x !== x1 + sx; x += sx) l.push(idx(x, y1));
  }
  return [...new Set(l)];
}
/** Constraints specific to some buildings: shore, altitude, technology. */
export function siteIssue(w: World, c: City, t: BType, x: number, y: number): string {
  const d = BUILDINGS[t];
  if (d.tech && !knows(c, d.tech)) return `Recherche nécessaire : ${TECHS[d.tech].name}`;
  if (t === 'lumber' && grownTrees(w, x, y, d.radius!).length < 12) return 'Il faut une vraie forêt à moins de 9 cases';
  if (d.minH && !w.footprint(x, y, d.size).some((i) => w.height[i] >= d.minH!)) return 'Il faut une colline à creuser';
  if (d.shore) {
    for (let b = -1; b <= d.size; b++)
      for (let a = -1; a <= d.size; a++) if (inMap(x + a, y + b) && w.isWater(idx(x + a, y + b))) return '';
    return 'Doit toucher l’eau';
  }
  return '';
}
const mine = (w: World, c: City, i: number) => w.owner[i] === c.id + 1;

export function apply(w: World, c: City, cmd: Command, p?: Player): Result {
  const pay = (n: number) => {
    c.money -= n;
  };
  const poor = (n: number) => c.money < n && !(c.money > -2000 && n <= 60);
  switch (cmd.k) {
    case 'road': {
      const list = roadLine(cmd.x0, cmd.y0, cmd.x1, cmd.y1).filter((i) => w.road[i] < cmd.level && !w.at[i]);
      if (cmd.level === HIGHWAY) {
        // A motorway serves nobody on its way: it must not cut a house off from its street.
        const cut = list.some((i) =>
          [1, -1, MAP, -MAP].some((d) => {
            const b = w.buildings.get(w.at[i + d]);
            return b && b.road === i;
          }),
        );
        if (cut) return no('Des bâtiments donnent sur cette rue : une autoroute les couperait du réseau');
      }
      const own = list.filter((i) => mine(w, c, i) || !w.owner[i]);
      if (!own.length) return no(list.length ? 'Ce terrain appartient à une autre ville' : 'Rien à construire ici');
      const cost = own.reduce(
        (s, i) => s + (w.isWater(i) ? COST.bridge : [0, COST.street, COST.avenue, COST.highway][cmd.level]),
        0,
      );
      if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      pay(cost);
      for (const i of own) w.setRoad(i, cmd.level);
      return ok('', cost);
    }
    case 'rail': {
      const list = roadLine(cmd.x0, cmd.y0, cmd.x1, cmd.y1).filter((i) => !w.rail[i]);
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
      const cost = list.reduce((s, i) => s + (w.isWater(i) ? COST.railBridge : COST.rail), 0);
      if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      pay(cost);
      for (const i of list) w.setRail(i, true);
      return ok('', cost);
    }
    case 'zone': {
      const l = cells(cmd);
      if (!l) return no('Zone trop grande');
      const t = l.filter(
        (i) =>
          mine(w, c, i) &&
          !w.road[i] &&
          !w.rail[i] &&
          !w.at[i] &&
          !w.wall[i] &&
          !w.isWater(i) &&
          w.zone[i] !== cmd.zone,
      );
      if (!t.length) return no('Aucun terrain libre à vous dans cette zone');
      const cost = cmd.zone ? t.length * COST.zone : 0;
      if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost);
      for (const i of t) {
        w.zone[i] = cmd.zone;
        w.touch(i);
      }
      return ok('', cost);
    }
    case 'build': {
      const t = cmd.type as BType;
      if (!BUILDABLE.includes(t)) return no('Bâtiment inconnu');
      const d = BUILDINGS[t];
      if (!inMap(cmd.x + d.size - 1, cmd.y + d.size - 1)) return no('Hors de la carte');
      const f = w.footprint(cmd.x, cmd.y, d.size);
      if (f.some((i) => !mine(w, c, i))) return no('Hors de votre territoire');
      if (f.some((i) => w.isWater(i))) return no('Impossible sur l’eau');
      if (f.some((i) => w.at[i] || w.road[i] || w.rail[i] || w.wall[i])) return no('Emplacement occupé');
      const issue = siteIssue(w, c, t, cmd.x, cmd.y);
      if (issue) return no(issue);
      const slope = Math.max(...f.map((i) => w.height[i])) - Math.min(...f.map((i) => w.height[i]));
      if (slope > (d.size > 2 ? 4 : 2)) return no('Terrain trop pentu : aplanissez-le');
      if (!w.divine && w.roadBeside(cmd.x, cmd.y, d.size) < 0) return no('Doit toucher une route');
      // Zoned plots belong to someone: the town hall buys them at market price.
      const land = f.reduce((s, i) => s + (w.zone[i] ? landPrice(w, i, c.realty.index) : 0), 0),
        fair =
          priceOf(cmd.type as BType, w.of(c.id, cmd.type as BType).length) +
          slope * COST.terra * 2 +
          (w.divine ? 0 : land),
        cost = Math.round(cmd.rig ? fair * RIG : fair);
      if (cmd.plan) {
        if (c.projects.length >= 4) return no('Quatre projets au maximum');
        if (c.projects.some((q) => Math.abs(q.x - cmd.x) < 2 && Math.abs(q.y - cmd.y) < 2))
          return no('Un projet est déjà prévu ici');
        c.projects.push({ id: w.id(), type: t, x: cmd.x, y: cmd.y, cost, paid: 0, rig: !!cmd.rig });
        return ok(`Projet lancé : ${d.name}, financé en huit jours`);
      }
      if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      pay(cost);
      if (cmd.rig) {
        c.secret += Math.round((cost - fair) * 0.8);
        c.dirt = clamp(c.dirt + 4 + fair / 4000);
      }
      const b = w.addBuilding(c.id, t, cmd.x, cmd.y);
      if (t !== 'park') for (const k of ['wood', 'stone'] as const) consume(w, c, k, 10 * d.size * d.size);
      watch(w, c, t);
      const hours = Math.ceil((b.ready - w.tick) / TICKS_PER_HOUR);
      return ok(`${d.name} : chantier de ${hours} heures`, cost);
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
    case 'bulldoze': {
      const l = cells(cmd, 400);
      if (!l) return no('Zone trop grande');
      let n = 0,
        res = 0,
        due = 0;
      const private_ = (b: Building) => !w.divine && !b.dead && BUILDINGS[b.type].cat === 'zone';
      // Private property is not the mayor's to take: owners must be compensated first.
      for (const id of new Set(l.map((i) => w.at[i]))) {
        const b = w.buildings.get(id);
        if (b && b.city === c.id && private_(b)) due += expropriation(w, b);
      }
      if (due > Math.max(0, c.money))
        return no(`Expropriation : ${due.toLocaleString('fr-FR')} € d’indemnités à verser`);
      pay(due);
      const seen = new Set<number>();
      for (const i of l) {
        if (!mine(w, c, i) && w.owner[i]) continue;
        const b = w.buildings.get(w.at[i]);
        if (b) {
          if (b.type === 'hall' || b.city !== c.id || seen.has(b.id)) continue;
          seen.add(b.id);
          res += b.res.length;
          for (const id of b.res) {
            const a = w.agents.get(id);
            if (a) {
              if (w.divine) continue;
              a.trust = clamp(a.trust - 25);
              a.money += 60;
              remember(w, a, 'Exproprié·e par la mairie', -30);
            }
          }
          const o = w.agents.get(b.owner);
          if (o) o.money += buildingPrice(w, b);
          if (private_(b)) c.boost -= 0.6;
          w.removeBuilding(b);
          n += 4;
        } else if (w.road[i]) {
          w.road[i] = 0;
          w.touch(i);
          w.roads.bump();
          n++;
        } else if (w.rail[i]) {
          w.setRail(i, false);
          n++;
        } else if (w.wall[i]) {
          w.wall[i] = 0;
          w.touch(i);
          n++;
        } else if (w.tree[i]) {
          w.tree[i] = 0;
          w.touch(i);
          n++;
        } else if (w.zone[i]) {
          w.zone[i] = 0;
          w.touch(i);
        }
      }
      pay(n * COST.bulldoze);
      return ok(
        res ? `${res} habitants délogés, ${due.toLocaleString('fr-FR')} € d’indemnités` : '',
        n * COST.bulldoze + due,
      );
    }
    case 'terraform': {
      const l = cells(cmd, 150);
      if (!l) return no('Chantier trop grand');
      const t = l.filter((i) => mine(w, c, i) && !w.at[i]);
      if (!t.length) return no('Aucun terrain libre à vous ici');
      const ref = w.height[idx(cmd.x0, cmd.y0)],
        ch = t
          .map((i) => [
            i,
            clamp(cmd.mode === 'up' ? w.height[i] + 1 : cmd.mode === 'down' ? w.height[i] - 1 : ref, 0, MAX_H),
          ])
          .filter(([i, h]) => w.height[i] !== h);
      const cost = ch.reduce((s, [i, h]) => s + Math.abs(w.height[i] - h) * COST.terra, 0);
      if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost);
      for (const [i, h] of ch) {
        w.height[i] = h;
        if (h < WATER) {
          w.tree[i] = 0;
          w.zone[i] = 0;
        }
        w.touch(i);
      }
      return ok('', cost);
    }
    case 'tree': {
      const l = cells(cmd, 400);
      if (!l) return no('Zone trop grande');
      const t = l.filter((i) => mine(w, c, i) && !w.at[i] && !w.road[i] && !w.rail[i] && !w.isWater(i) && !w.tree[i]);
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
        (i) => mine(w, c, i) && !w.at[i] && !w.road[i] && !w.rail[i] && !w.isWater(i) && w.wall[i] < 100,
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
    case 'plu': {
      const s = STYLES[cmd.style];
      if (s.tech && !knows(c, s.tech)) return no(`Recherche nécessaire : ${TECHS[s.tech].name}`);
      c.plu = { style: cmd.style, height: cmd.height, green: cmd.green };
      return ok('Règlement appliqué aux prochaines constructions et rénovations');
    }
    case 'tech':
      if (!TECHS[cmd.id] || knows(c, cmd.id)) return no('Recherche impossible');
      c.tech.cur = cmd.id;
      return ok(`Recherche : ${TECHS[cmd.id].name}`);
    case 'recruit': {
      const e = recruit(w, c, cmd.unit);
      return e ? no(e) : ok(`${UNITS[cmd.unit].name} : unité prête`);
    }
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
    case 'war': {
      const o = w.cities[cmd.city],
        e = canDeclare(w, c, o);
      if (e) return no(e);
      declareWar(w, c, o, cmd.goal);
      return ok('La guerre est déclarée');
    }
    case 'peace': {
      const k = atWar(w, c.id, cmd.city);
      return k ? ok(askPeace(w, k, c)) : no('Vous n’êtes pas en guerre avec cette ville');
    }
    case 'pact': {
      const o = w.cities[cmd.city];
      if (!o?.founded || o === c) return no('Ville inconnue');
      if (!cmd.on) {
        if (!c.allies.includes(o.id)) return no('Aucune alliance');
        breakPact(w, c, o);
        return ok('Alliance rompue');
      }
      if (c.allies.includes(o.id)) return no('Déjà alliées');
      if (atWar(w, c.id, o.id)) return no('Faites d’abord la paix');
      if (c.allies.length > 1 || o.allies.length > 1) return no('Deux alliances au maximum');
      if ((o.relations[c.id] ?? 50) < 60) return no(`${o.name} refuse : il faut une relation de 60 %`);
      c.allies.push(o.id);
      o.allies.push(c.id);
      w.say(c.id, 'region', `${c.name} et ${o.name} signent une alliance défensive`, { big: true });
      return ok('Alliance signée');
    }
    case 'exile':
      return no('Réservé aux anciens maires');
    case 'annex':
      return annex(w, c, cells(cmd, 900));
    case 'tax':
      c.taxes = { income: cmd.income, property: cmd.property, business: cmd.business };
      return ok('Taux appliqués dès ce soir');
    case 'policy': {
      if (!POLICIES[cmd.id]) return no('Ordonnance inconnue');
      if (cmd.on && !c.policies.includes(cmd.id)) c.policies.push(cmd.id);
      if (!cmd.on) c.policies = c.policies.filter((q) => q !== cmd.id);
      return ok(`${POLICIES[cmd.id].name} : ${cmd.on ? 'adoptée' : 'abrogée'}`);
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
    case 'candidate':
      return no('Réservé aux joueurs');
    case 'deputyReplace':
    case 'action':
      return p ? crisisActions(w, c, cmd, p) : no('Réservé aux joueurs');
  }
}
/** Talking to someone leaves a trace: five useful encounters a day at most. */
export function speak(w: World, p: Player, id: number) {
  const a = w.agents.get(id);
  if (!a) return;
  if (p.cool.parler !== w.day) {
    p.cool.parler = w.day;
    p.cool.parlerN = 0;
  }
  if (p.cool.parlerN >= 5 || a.mem.some((m) => m.d === w.day && m.t.includes('en personne'))) return;
  p.cool.parlerN++;
  a.mem.push({ d: w.day, t: `A parlé à ${p.name} en personne`, v: 9 });
  if (a.mem.length > 10) a.mem.shift();
  if (w.cities[a.city].player === p.id) a.trust = clamp(a.trust + 6);
  else if (p.city < 0 && p.home === a.city) p.anchor[a.city] = clamp(p.anchor[a.city] + 0.4);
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
  for (const i of t) {
    w.owner[i] = c.id + 1;
    w.touch(i);
  }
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
  c.candidates.push({ id: -p.id, player: p.id, name: p.name, promises, push: 0, poll: 0 });
  w.say(c.id, 'politics', `${p.name} se lance à la conquête de ${c.name}`, { big: true });
  return ok('Candidature déposée');
}

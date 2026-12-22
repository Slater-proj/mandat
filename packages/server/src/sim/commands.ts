/** Point d'entrée unique de toute modification de ville : joueur, maire PNJ et bras droit passent tous par ici. */
import { BUILDABLE, BUILDINGS, COST, MAX_H, MAX_PROMISES, POLICIES, PROMISES, SCHOOLS, WATER, cx, cy, idx, inMap, type BType, type Command } from '@mandat/shared';
import type { City, Player, World } from './world.ts';
import { crisisActions } from './actions.ts';
import { CRISES, resolve } from './crises.ts';
import { clamp } from './rng.ts';

export interface Result { ok: boolean; msg: string; cost: number }
export const ok = (msg = '', cost = 0): Result => ({ ok: true, msg, cost });
export const no = (msg: string): Result => ({ ok: false, msg, cost: 0 });

function cells(r: { x0: number; y0: number; x1: number; y1: number }, max = 1600): number[] | null {
  const x0 = Math.min(r.x0, r.x1), x1 = Math.max(r.x0, r.x1), y0 = Math.min(r.y0, r.y1), y1 = Math.max(r.y0, r.y1);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > max) return null;
  const l: number[] = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push(idx(x, y)); return l;
}
/** Tracé en L : la plus grande longueur d'abord. */
export function roadLine(x0: number, y0: number, x1: number, y1: number): number[] {
  const l: number[] = [], h = Math.abs(x1 - x0) >= Math.abs(y1 - y0), sx = Math.sign(x1 - x0) || 1, sy = Math.sign(y1 - y0) || 1;
  if (h) { for (let x = x0; x !== x1 + sx; x += sx) l.push(idx(x, y0)); for (let y = y0; y !== y1 + sy; y += sy) l.push(idx(x1, y)); }
  else { for (let y = y0; y !== y1 + sy; y += sy) l.push(idx(x0, y)); for (let x = x0; x !== x1 + sx; x += sx) l.push(idx(x, y1)); }
  return [...new Set(l)];
}
const mine = (w: World, c: City, i: number) => w.owner[i] === c.id + 1;

export function apply(w: World, c: City, cmd: Command, p?: Player): Result {
  const pay = (n: number) => { c.money -= n; };
  const poor = (n: number) => c.money < n && !(c.money > -2000 && n <= 60);
  switch (cmd.k) {
    case 'road': {
      const list = roadLine(cmd.x0, cmd.y0, cmd.x1, cmd.y1).filter((i) => w.road[i] < cmd.level && !w.at[i]);
      const own = list.filter((i) => mine(w, c, i) || !w.owner[i]);
      if (!own.length) return no(list.length ? 'Ce terrain appartient à une autre ville' : 'Rien à construire ici');
      const cost = own.reduce((s, i) => s + (w.isWater(i) ? COST.bridge : cmd.level === 2 ? COST.avenue : COST.street), 0);
      if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      pay(cost); for (const i of own) w.setRoad(i, cmd.level); return ok('', cost);
    }
    case 'zone': {
      const l = cells(cmd); if (!l) return no('Zone trop grande');
      const t = l.filter((i) => mine(w, c, i) && !w.road[i] && !w.at[i] && !w.isWater(i) && w.zone[i] !== cmd.zone); if (!t.length) return no('Aucun terrain libre à vous dans cette zone');
      const cost = cmd.zone ? t.length * COST.zone : 0; if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost); for (const i of t) { w.zone[i] = cmd.zone; w.touch(i); } return ok('', cost);
    }
    case 'build': {
      const t = cmd.type as BType; if (!BUILDABLE.includes(t)) return no('Bâtiment inconnu');
      const d = BUILDINGS[t]; if (!inMap(cmd.x + d.size - 1, cmd.y + d.size - 1)) return no('Hors de la carte');
      const f = w.footprint(cmd.x, cmd.y, d.size);
      if (f.some((i) => !mine(w, c, i))) return no('Hors de votre territoire');
      if (f.some((i) => w.isWater(i))) return no('Impossible sur l’eau');
      if (f.some((i) => w.at[i] || w.road[i])) return no('Emplacement occupé');
      const slope = Math.max(...f.map((i) => w.height[i])) - Math.min(...f.map((i) => w.height[i])); if (slope > 2) return no('Terrain trop pentu : aplanissez-le');
      const cost = d.cost + slope * COST.terra * 2; if (poor(cost)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
      if (w.roadBeside(cmd.x, cmd.y, d.size) < 0) return no('Doit toucher une route');
      pay(cost); w.addBuilding(c.id, t, cmd.x, cmd.y); return ok(`${d.name} en service dès raccordement`, cost);
    }
    case 'bulldoze': {
      const l = cells(cmd, 400); if (!l) return no('Zone trop grande'); let n = 0, res = 0; const seen = new Set<number>();
      for (const i of l) {
        if (!mine(w, c, i) && w.owner[i]) continue;
        const b = w.buildings.get(w.at[i]); if (b) { if (b.type === 'hall' || b.city !== c.id || seen.has(b.id)) continue; seen.add(b.id); res += b.res.length; for (const id of b.res) { const a = w.agents.get(id); if (a) { a.trust = clamp(a.trust - 25); a.mem.push({ d: w.day, t: 'Expulsé·e par la mairie', v: -30 }); } } w.removeBuilding(b); n += 4; }
        else if (w.road[i]) { w.road[i] = 0; w.touch(i); w.roads.bump(); n++; } else if (w.tree[i]) { w.tree[i] = 0; w.touch(i); n++; } else if (w.zone[i]) { w.zone[i] = 0; w.touch(i); }
      }
      pay(n * COST.bulldoze); return ok(res ? `${res} habitants expulsés` : '', n * COST.bulldoze);
    }
    case 'terraform': {
      const l = cells(cmd, 150); if (!l) return no('Chantier trop grand'); const t = l.filter((i) => mine(w, c, i) && !w.at[i]); if (!t.length) return no('Aucun terrain libre à vous ici');
      const ref = w.height[idx(cmd.x0, cmd.y0)], ch = t.map((i) => [i, clamp(cmd.mode === 'up' ? w.height[i] + 1 : cmd.mode === 'down' ? w.height[i] - 1 : ref, 0, MAX_H)]).filter(([i, h]) => w.height[i] !== h);
      const cost = ch.reduce((s, [i, h]) => s + Math.abs(w.height[i] - h) * COST.terra, 0); if (poor(cost)) return no('Trésorerie insuffisante');
      pay(cost); for (const [i, h] of ch) { w.height[i] = h; if (h < WATER) { w.tree[i] = 0; w.zone[i] = 0; } w.touch(i); } return ok('', cost);
    }
    case 'tree': { const l = cells(cmd, 400); if (!l) return no('Zone trop grande'); const t = l.filter((i) => mine(w, c, i) && !w.at[i] && !w.road[i] && !w.isWater(i) && !w.tree[i]); if (!t.length) return no('Rien à planter ici'); const cost = t.length * COST.tree; if (poor(cost)) return no('Trésorerie insuffisante'); pay(cost); for (const i of t) { w.tree[i] = w.rng.int(1, 2); w.touch(i); } return ok('', cost); }
    case 'annex': return annex(w, c, cells(cmd, 900));
    case 'tax': c.taxes = { income: cmd.income, property: cmd.property, business: cmd.business }; return ok('Taux appliqués dès ce soir');
    case 'policy': { if (!POLICIES[cmd.id]) return no('Ordonnance inconnue'); if (cmd.on && !c.policies.includes(cmd.id)) c.policies.push(cmd.id); if (!cmd.on) c.policies = c.policies.filter((q) => q !== cmd.id); return ok(`${POLICIES[cmd.id].name} : ${cmd.on ? 'adoptée' : 'abrogée'}`); }
    case 'school': if (!SCHOOLS[cmd.id]) return no('Programme inconnu'); c.school = cmd.id; return ok(`Programme scolaire : ${SCHOOLS[cmd.id].name}`);
    case 'deputy': Object.assign(c.deputy, { active: cmd.active, taxes: cmd.taxes, policies: cmd.policies }); return ok('Consignes transmises');
    case 'crisis': { const k = c.crises.find((q) => q.id === cmd.id); if (!k || cmd.choice >= CRISES[k.key].choices.length) return no('Cette affaire est close'); return ok(resolve(w, c, k, cmd.choice)); }
    case 'bid': { const k = w.contracts.find((q) => q.id === cmd.id); if (!k || k.until <= w.day || k.winner >= 0) return no('Appel d’offres clos'); if (cmd.subsidy > Math.max(0, c.money)) return no('Trésorerie insuffisante'); k.bids[c.id] = cmd.subsidy; return ok('Offre déposée'); }
    case 'candidate': return no('Réservé aux joueurs');
    case 'deputyReplace': case 'action': return p ? crisisActions(w, c, cmd, p) : no('Réservé aux joueurs');
  }
}
/** Achat de terrain : neutre au prix courant, ou racheté à une ville voisine consentante. */
export function annex(w: World, c: City, l: number[] | null): Result {
  if (!l) return no('Zone trop grande');
  const free = l.filter((i) => !w.owner[i]), other = l.filter((i) => w.owner[i] && !mine(w, c, i));
  const t = new Set(free); let cost = free.reduce((s, i) => s + COST.annex + (w.isWater(i) ? -8 : 0), 0); const seller = new Map<number, number>();
  for (const i of other) {
    const o = w.cities[w.owner[i] - 1]; if (w.at[i] || w.road[i]) continue;
    // Une ville ne vend que si elle est amie ou aux abois.
    if (!((o.relations[c.id] ?? 50) > 66 || o.money < 1500)) continue;
    const pr = COST.annex * 5; t.add(i); cost += pr; seller.set(o.id, (seller.get(o.id) ?? 0) + pr);
  }
  if (!t.size) return no(other.length ? 'Cette ville refuse de vendre : améliorez vos relations' : 'Rien à acquérir ici');
  if (![...t].some((i) => { const x = cx(i), y = cy(i); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inMap(x + a, y + b) && mine(w, c, idx(x + a, y + b))); })) return no('Le terrain doit toucher votre territoire');
  if (c.money < cost) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost; for (const i of t) { w.owner[i] = c.id + 1; w.touch(i); }
  for (const [id, v] of seller) { w.cities[id].money += v; w.say(c.id, 'region', `${c.name} rachète des terres à ${w.cities[id].name}`, { big: true }); }
  return ok(`${t.size} parcelles acquises`, cost);
}
export function runCandidate(w: World, p: Player, city: number, promises: string[]): Result {
  const c = w.cities[city]; if (!c?.founded) return no('Ville inconnue');
  promises = [...new Set(promises)].filter((q) => PROMISES[q]).slice(0, MAX_PROMISES); if (!promises.length) return no('Choisissez au moins une promesse');
  if (!c.candidates.length) { if (c.player === p.id) { c.promises = promises; return ok('Programme enregistré pour la prochaine campagne'); } return no('La campagne n’est pas encore ouverte'); }
  for (const o of w.cities) if (o.id !== city) o.candidates = o.candidates.filter((k) => k.player !== p.id);
  const k = c.candidates.find((q) => q.player === p.id);
  if (k) { k.promises = promises; k.push -= 3; return ok('Programme modifié (les électeurs notent le revirement)'); }
  c.candidates.push({ id: -p.id, player: p.id, name: p.name, promises, push: 0, poll: 0 }); w.say(c.id, 'politique', `${p.name} se lance à la conquête de ${c.name}`, { big: true });
  return ok('Candidature déposée');
}

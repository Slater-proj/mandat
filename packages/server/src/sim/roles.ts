/** Other lives than mayor: what each role can do in the city where the player lives. */
import { ADULT, cx, cy, idx, inMap, RANKS, ROLES, rankOf } from '@mandat/shared';
import { apply, no, ok, type Result } from './commands.ts';
import { addHerd, comfort } from './fauna.ts';
import { douse } from './hazards.ts';
import { arrest } from './mind.ts';
import { befriend, mark, remember, setJob } from './people.ts';
import { clamp } from './rng.ts';
import { isWildGround } from './works.ts';
import type { Agent, Building, City, Player, World } from './world.ts';

const PRICE = 2500;
/** Price of a business, the same for whoever buys and whoever sells. */
const worth = (b: Building) => Math.round(PRICE * (0.6 + b.lv * 0.3 + clamp(b.cash / 3000, -0.3, 0.5)));
export const rank = (p: Player) => rankOf(p.xp[p.job] ?? 0);
const adults = (w: World, c: City) => [...w.people(c.id)].filter((a) => w.age(a) >= ADULT);
const worst = (l: Agent[], score: (a: Agent) => number, n: number) => l.sort((a, b) => score(a) - score(b)).slice(0, n);

type Act = (w: World, c: City, p: Player, k: number) => Result;
/** `k` grows with the rank, from 1 to 1.8. */
const ACTS: Record<string, Act> = {
  soup(w, c, p, k) {
    if (p.fund < 120) return no('Il faut 120 € pour les marmites');
    p.fund -= 120;
    const l = worst(adults(w, c), (a) => a.money + (a.home ? 400 : 0), Math.round(12 * k));
    for (const a of l) {
      a.need.food = 100;
      a.need.social = clamp(a.need.social + 25);
      remember(w, a, `Un repas chaud servi par ${p.name}`, 14);
    }
    return ok(`${l.length} personnes ont mangé chaud`);
  },
  befriend(w, c, _p, k) {
    const homes = w.of(c.id, 'res').filter((b) => b.res.length > 1);
    if (homes.length < 2) return no('Pas assez de voisins');
    const h = w.rng.pick(homes),
      l = adults(w, c).filter((a) => {
        const b = w.buildings.get(a.home);
        return b && Math.hypot(b.x - h.x, b.y - h.y) < 7;
      });
    let n = 0;
    for (let i = 1; i < l.length && n < 14 * k; i++, n++) befriend(w, l[i], l[i - 1], 22);
    return ok(`${n} amitiés sont nées ce soir`);
  },
  portrait(w, c, p) {
    const a = w.rng.pick(adults(w, c));
    remember(w, a, `Son portrait par ${p.name} dans le journal`, 26);
    mark(w, a, `Portrait de ${p.name} dans le journal`);
    w.say(c.id, 'life', `Portrait : ${w.name(a)}, ${a.title || 'habitant·e'}, raconte sa vie`, { who: a.id });
    return ok(`${w.name(a)} découpe déjà l’article`);
  },
  underworld(w, c, p, k) {
    if (w.rng.chance(0.4 + k * 0.2)) {
      c.mafia.power = clamp(c.mafia.power - 12 * k);
      w.say(c.id, 'crime', `${p.name} publie l’organigramme de ${c.mafia.name}`, { big: true });
      return ok('Tout le monde connaît désormais leurs noms');
    }
    p.fund = Math.max(0, p.fund - 400);
    p.reputation = clamp(p.reputation - 2);
    return ok('Démasqué. Votre voiture a brûlé cette nuit.');
  },
  buyshop(w, c, p) {
    const l = w.of(c.id, 'com').filter((b) => !b.owner && !b.dead && !p.shops.includes(b.id));
    if (!l.length) return no('Aucun commerce à vendre');
    const b = l.sort((x, y) => y.work.length - x.work.length)[0],
      price = worth(b);
    if (p.fund < price) return no(`Il faut ${price.toLocaleString('fr-FR')} €`);
    p.fund -= price;
    p.shops.push(b.id);
    w.say(c.id, 'economy', `${p.name} rachète un commerce`, { x: b.x, y: b.y });
    return ok('Les clés sont à vous. Bénéfices versés chaque soir.');
  },
  sellshop(w, _c, p) {
    const b = w.buildings.get(p.shops[p.shops.length - 1]);
    if (!b) return no('Vous ne possédez aucun commerce');
    p.shops.pop();
    const v = worth(b);
    p.fund += v;
    return ok(`Vendu ${v.toLocaleString('fr-FR')} €`);
  },
  hire(w, c, p) {
    const a = adults(w, c).find((q) => !q.job && !q.jail && !q.way && w.age(q) < 60),
      b = [...p.shops.map((id) => w.buildings.get(id)), ...w.of(c.id, 'com')].find(
        (q) => q?.on && q.work.length < w.jobsOf(q),
      );
    if (!a || !b) return no(a ? 'Aucun poste libre en ville' : 'Aucun chômeur à embaucher');
    setJob(w, a, b);
    mark(w, a, `Embauché·e par ${p.name} comme ${a.title}`);
    remember(w, a, `${p.name} m’a donné ma chance`, 28);
    return ok(`${w.name(a)} commence demain comme ${a.title}`);
  },
  suggest(w, c, p) {
    if (c.player) return no('Ce maire n’écoute que lui-même');
    const l = adults(w, c),
      mean = [0, 1, 2, 3, 4].map((i) => l.reduce((s, a) => s + a.op[i], 0) / Math.max(1, l.length)),
      id = mean[2] > 5 ? 'housingAid' : mean[0] > 5 ? 'recycling' : mean[1] > 5 ? 'cctv' : 'traditions';
    if (c.policies.includes(id)) return no('Votre idée est déjà appliquée');
    const res = apply(w, c, { k: 'policy', id, on: true });
    c.boost += 2;
    p.reputation = clamp(p.reputation + 2);
    return ok(`Le maire vous a écouté. ${res.msg}`);
  },
  plant(w, c, _p, k) {
    let n = 0;
    for (let t = 0; t < 400 && n < 30 * k; t++) {
      const x = c.x + w.rng.int(-32, 32),
        y = c.y + w.rng.int(-32, 32);
      if (!inMap(x, y)) continue;
      const i = idx(x, y);
      if (w.tree[i] || w.zone[i] || !isWildGround(w, i)) continue;
      w.tree[i] = 1;
      w.touch(i);
      n++;
    }
    return ok(`${n} jeunes arbres plantés`);
  },
  release(w, c) {
    for (let t = 0; t < 40; t++) {
      const x = c.x + w.rng.int(-40, 40),
        y = c.y + w.rng.int(-40, 40);
      if (comfort(w, x, y) < 2) continue;
      addHerd(w, w.rng.chance(0.7) ? 'deer' : 'rabbit', x, y);
      return ok('La harde disparaît entre les arbres');
    }
    return no('Aucun bois assez calme aux alentours');
  },
  firebreak(w, c, _p, k) {
    const near = [...w.flames].filter((i) => Math.hypot(cx(i) - c.x, cy(i) - c.y) < 60).slice(0, Math.round(14 * k));
    if (near.length) {
      for (const i of near) douse(w, i);
      return ok(`${near.length} foyers éteints à la main`);
    }
    w.dry = clamp(w.dry - 8 * k);
    return ok('Broussailles dégagées : la forêt brûlera moins vite');
  },
  patrol(w, c, _p, k) {
    const h = w.rng.pick(w.of(c.id, 'res').length ? w.of(c.id, 'res') : w.of(c.id, 'hall'));
    for (let y = -8; y <= 8; y++)
      for (let x = -8; x <= 8; x++) if (inMap(h.x + x, h.y + y)) w.danger[idx(h.x + x, h.y + y)] *= 1 - 0.5 * k * 0.8;
    return ok('Nuit calme. Votre présence y est pour beaucoup.');
  },
  sting(w, c, p, k) {
    const l = adults(w, c).filter((a) => a.crook >= 2 && a.crook < 5 && !a.jail);
    if (!l.length) return no('Aucun criminel connu en liberté');
    const a = l.sort((x, y) => y.crook - x.crook)[0];
    if (!w.rng.chance(0.35 + k * 0.25)) return ok(`${w.name(a)} a flairé le piège`);
    arrest(w, a, c, 'trafic');
    p.fund += 300;
    w.say(c.id, 'crime', `${p.name} arrête ${w.name(a)}`, { who: a.id, big: true });
    return ok(`${w.name(a)} est sous les verrous. Prime : 300 €`);
  },
  kingpin(w, c, p, k) {
    const a = w.agents.get(c.boss);
    if (!a) return no('La mafia n’a pas de chef connu');
    if (!w.rng.chance(0.2 + k * 0.25)) {
      p.reputation = clamp(p.reputation - 3);
      return ok('Le dossier s’est évaporé au tribunal');
    }
    a.jail = w.day + 60;
    a.record++;
    mark(w, a, `Arrêté·e par ${p.name}`);
    p.reputation = clamp(p.reputation + 14);
    return ok(`${w.name(a)}, à la tête de ${c.mafia.name}, dort en cellule`);
  },
  rounds(w, c, p, k) {
    const l = worst(adults(w, c), (a) => a.need.health, Math.round(10 * k));
    for (const a of l) {
      a.need.health = clamp(a.need.health + 30);
      remember(w, a, `Soigné·e à domicile par ${p.name}`, 16);
    }
    p.fund += 60;
    return ok(`${l.length} patients vus aujourd’hui`);
  },
  detox(w, c, p, k) {
    const l = adults(w, c)
      .filter((a) => a.addict > 0)
      .slice(0, Math.round(5 * k));
    if (!l.length) return no('Aucun patient dépendant en ce moment');
    for (const a of l) {
      a.addict = clamp(a.addict - 35 * k);
      remember(w, a, `${p.name} m’aide à décrocher`, 18);
    }
    return ok(`${l.length} personnes suivies de près`);
  },
  racket(w, c, p, k) {
    const l = w.rng.shuffle([...w.of(c.id, 'com')]).slice(0, Math.round(4 * k));
    if (!l.length) return no('Aucun commerce à racketter');
    for (const b of l) {
      b.cash -= 160;
      p.fund += 160;
      w.danger[w.cellOf(b)] = 80;
    }
    c.crimes++;
    p.reputation = clamp(p.reputation - 1.5);
    return caught(w, c, p, 0.08) ?? ok(`${(l.length * 160).toLocaleString('fr-FR')} € de « protection »`);
  },
  smuggle(w, c, p, k) {
    c.drugs = clamp(c.drugs + 14);
    c.mafia.power = clamp(c.mafia.power + 3);
    p.reputation = clamp(p.reputation - 2);
    const v = Math.round(900 * k);
    p.fund += v;
    return caught(w, c, p, 0.14) ?? ok(`Cargaison écoulée : ${v.toLocaleString('fr-FR')} €`);
  },
  bribe(_w, c, p) {
    if (p.fund < 2000) return no('Il faut 2 000 €');
    p.fund -= 2000;
    c.dirt = clamp(c.dirt + 8);
    if (c.player) c.secret += 2000;
    p.cool.shielded = _w.day + 14;
    return ok('Pendant deux semaines, la police regardera ailleurs');
  },
  heist(w, c, p, k) {
    const bank = w.of(c.id, 'com').sort((a, b) => b.lv - a.lv)[0];
    if (!bank) return no('Rien à braquer');
    c.crimes += 4;
    w.danger[w.cellOf(bank)] = 100;
    if (w.rng.chance(0.25 + k * 0.2)) {
      p.fund += 6000;
      bank.cash -= 1500;
      w.say(c.id, 'crime', `Braquage spectaculaire à ${c.name} : 6 000 € envolés`, { x: bank.x, y: bank.y, big: true });
      return ok('6 000 €. Personne n’a vu votre visage.');
    }
    return caught(w, c, p, 1) ?? ok('Coup manqué, mais vous êtes libre');
  },
};
/** Crime has a price: fine, reputation, and several days without running for office. */
function caught(w: World, c: City, p: Player, risk: number): Result | null {
  const eyes = (p.cool.shielded ?? 0) > w.day ? 0.3 : 0.6 + (c.cover.police ?? 0) / 130;
  if (!w.rng.chance(risk * eyes)) return null;
  const fine = Math.round(p.fund * 0.5);
  p.fund -= fine;
  p.reputation = clamp(p.reputation - 10);
  p.ban = Math.max(p.ban, w.day + 16);
  w.say(c.id, 'crime', `${p.name} arrêté·e par la police de ${c.name}`, { big: true });
  return ok(`Arrêté·e ! Amende de ${fine.toLocaleString('fr-FR')} € et 16 jours d’inéligibilité`);
}
export function roleAct(w: World, p: Player, id: string): Result {
  if (p.city >= 0) return no('Un maire en fonction n’a pas d’autre métier');
  const c = w.cities[p.home],
    def = ROLES[p.job]?.acts[id];
  if (!c?.founded || !def) return no('Action inconnue dans votre métier');
  const key = `r:${id}`,
    wait = (p.cool[key] ?? 0) - w.day,
    r = rank(p);
  if (wait > 0) return no(`Encore ${wait} jour${wait > 1 ? 's' : ''} d’attente`);
  if (def.rank && r < def.rank) return no(`Réservé au rang « ${RANKS[def.rank - 1]} »`);
  const res = ACTS[id](w, c, p, 1 + (r - 1) * 0.2);
  if (!res.ok) return res;
  p.cool[key] = w.day + def.wait;
  p.xp[p.job] = (p.xp[p.job] ?? 0) + 1;
  p.anchor[c.id] = clamp((p.anchor[c.id] ?? 0) + (p.job === 'boss' ? 0.5 : 1.5));
  const up = rank(p);
  return up > r ? { ...res, msg: `${res.msg} Nouveau rang : ${RANKS[up - 1]} !` } : res;
}
/** Daily earnings of a role. */
export function salary(w: World, p: Player): number {
  const base: Record<string, number> = {
    doctor: 60,
    inspector: 48,
    ranger: 36,
    journalist: 32,
    advisor: 34,
    association: 18,
    boss: 10,
    entrepreneur: 25,
  };
  let v = (base[p.job] ?? 18) * (1 + (rank(p) - 1) * 0.25);
  p.shops = p.shops.filter((id) => w.buildings.has(id) && !w.buildings.get(id)!.dead);
  for (const id of p.shops) {
    const b = w.buildings.get(id)!;
    v += clamp(b.work.length * 9 + b.cash * 0.02, 0, 160);
  }
  return v;
}

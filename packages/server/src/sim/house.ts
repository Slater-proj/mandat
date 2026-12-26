/** The player's own life: a salary, a home to buy, extend and furnish, and dinners that make a reputation. */
import {
  comfortOf,
  cx,
  cy,
  FURNITURE,
  type FurnitureKey,
  fits,
  HOMES,
  type HouseDTO,
  type PlacedItem,
  roomSize,
  taken,
} from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { clamp } from './rng.ts';
import { type City, type Player, staked, type World } from './world.ts';

/** What a mayor earns: running a metropolis pays better than running a village. */
export const mayorPay = (c: City) => Math.round(35 + c.pop * 0.22 + Math.sqrt(c.pop) * 2);
export const homePrice = (c: City, tier: number) =>
  Math.round((HOMES[tier].price * (0.55 + c.realty.index * 0.45)) / 50) * 50;
export const extensionPrice = (c: City, h: HouseDTO) => Math.round((800 + homePrice(c, h.tier) * 0.28) * (h.ext + 1));
/** What a home fetches. A room rented before settling anywhere (`city` -1) is worth nothing. */
export const resale = (w: World, h: HouseDTO) =>
  Math.round(
    (h.city < 0 ? 0 : homePrice(w.cities[h.city], h.tier) * (0.85 + h.ext * 0.2)) +
      h.items.reduce((s, i) => s + FURNITURE[i.k].price * 0.5, 0),
  );
export const dinnerPrice = (h: HouseDTO) => 60 + h.tier * 70;
export const newHouse = (city: number): HouseDTO => ({
  city,
  tier: 0,
  ext: 0,
  items: [
    { k: 'bed', x: 0, y: 1, r: 0 },
    { k: 'chair', x: 3, y: 2, r: 0 },
  ],
  b: 0,
});
type Cmd =
  | { do: 'buy'; tier: number }
  | { do: 'extend' }
  | { do: 'item'; item: PlacedItem }
  | { do: 'move'; n: number; item: PlacedItem }
  | { do: 'sell'; n: number }
  | { do: 'dinner' }
  | { do: 'decorate' };

/** What a decorator buys, in this order, for somebody who lets them do. A dearer piece of the same use replaces nothing. */
const TASTE: FurnitureKey[] =
  'bed kitchen stove table chair sofa rug lamp shelf tv plant desk bath plant bigbed fireplace aquarium billiard piano statue'.split(
    ' ',
  ) as FurnitureKey[];
/** Best corner for a piece: against a wall when it can, never in front of another so tightly that nobody walks past. */
function corner(h: HouseDTO, k: FurnitureKey): PlacedItem | null {
  const room = roomSize(h);
  let best: PlacedItem | null = null,
    top = -1;
  for (const r of [0, 1] as const)
    for (let y = 0; y < room.h; y++)
      for (let x = 0; x < room.w; x++) {
        const it = { k, x, y, r };
        if (!fits(h, it)) continue;
        const f = FURNITURE[k],
          [w, d] = r ? [f.h, f.w] : [f.w, f.h];
        // A piece of kitchen stands along its wall, not across the room.
        if (f.wall && (r ? x : y) !== 0) continue;
        let s = k === 'rug' ? -Math.hypot(x + w / 2 - room.w / 2, y + d / 2 - room.h / 2) + 20 : 4;
        if (k !== 'rug') {
          s += +(x === 0) + +(y === 0) + (f.wall ? 1 : 0);
          // Room to walk: a free ring around it.
          s += +fits(
            { ...h, items: h.items.filter((o) => o.k !== 'rug') },
            { k, x: Math.min(room.w - w, x + 1), y, r },
          );
          s += +fits(
            { ...h, items: h.items.filter((o) => o.k !== 'rug') },
            { k, x, y: Math.min(room.h - d, y + 1), r },
          );
        }
        if (s > top) [top, best] = [s, it];
      }
  return best;
}
/** What a decorator would add for `budget`: used by the command, and by its price tag. */
function decor(h: HouseDTO, budget: number): { items: PlacedItem[]; cost: number } {
  const own = { ...h, items: [...h.items] },
    items: PlacedItem[] = [],
    room = roomSize(h),
    has = (k: FurnitureKey) => own.items.filter((i) => i.k === k).length;
  let cost = 0,
    floor = own.items.filter((i) => i.k !== 'rug').reduce((s, i) => s + FURNITURE[i.k].w * FURNITURE[i.k].h, 0);
  for (const k of TASTE) {
    const f = FURNITURE[k],
      most = k === 'chair' || k === 'plant' ? 2 : 1;
    if (has(k) >= most || (k === 'stove' && has('kitchen')) || (k === 'bigbed' && has('bed'))) continue;
    // Half of the floor stays free, and nobody spends their last coin on a lamp.
    if (cost + f.price > budget || (k !== 'rug' && floor + f.w * f.h > room.w * room.h * 0.5)) continue;
    const it = corner(own, k);
    if (!it) continue;
    own.items.push(it);
    items.push(it);
    cost += f.price;
    if (k !== 'rug') floor += f.w * f.h;
  }
  return { items, cost };
}
/** What somebody leaves to a decorator: never more than two thirds of their account. */
const allowance = (p: Player) => Math.floor((p.fund * 2) / 3);
const quotes = new WeakMap<Player, { key: string; n: number; cost: number }>();
/** Pieces and price of the decorator, worked out again only when the home or the account has really changed. */
export function quote(p: Player): [number, number] {
  const h = p.house,
    money = Math.floor(allowance(p) / 50) * 50,
    key = `${h.tier}/${h.ext}/${money}/${h.items.map((i) => `${i.k}${i.x},${i.y},${i.r}`).join()}`;
  let q = quotes.get(p);
  if (q?.key !== key) {
    const d = decor(h, money);
    q = { key, n: d.items.length, cost: d.cost };
    quotes.set(p, q);
  }
  return [q.n, q.cost];
}
/** Reputation earned by a dinner at home. */
export const welcome = (h: HouseDTO) => {
  const q = comfortOf(h.items);
  return clamp((q.comfort + q.style * 1.5) / 25, 0.3, 7);
};
/** A real house appears on the map from the "Maison" tier upwards. */
function settle(w: World, p: Player, c: City) {
  const old = w.buildings.get(p.house.b);
  if (old) {
    old.keep = 0;
    p.house.b = 0;
  }
  if (p.house.tier < 3) return;
  const kept = staked(w, c);
  let best = -1,
    top = -1e9;
  for (let i = 0; i < w.zone.length; i++) {
    if (kept.has(i) || w.zone[i] > 1 || w.at[i] || w.road[i] || w.rail[i] || taken(w.span[i]) || w.wall[i]) continue;
    if (w.owner[i] !== c.id + 1 || w.isWater(i)) continue;
    const x = cx(i),
      y = cy(i);
    if (w.roadBeside(x, y, 1) < 0) continue;
    // A full town still finds its new neighbour a corner of open land.
    const s = (w.zone[i] ? 0 : -60) + w.value[i] - Math.hypot(x - c.x, y - c.y) * 0.5;
    if (s > top) {
      top = s;
      best = i;
    }
  }
  if (best < 0) return;
  const b = w.addBuilding(c.id, 'res', cx(best), cy(best));
  b.q = Math.min(3, p.house.tier - 1);
  b.f = 2;
  b.keep = p.id;
  p.house.b = b.id;
}
export function houseCmd(w: World, p: Player, m: Cmd): Result {
  const h = p.house,
    c = w.cities[p.city >= 0 ? p.city : p.home];
  if (!c?.founded) return no('Installez-vous d’abord dans une ville');
  const pay = (v: number) => {
    if (p.fund < v) return false;
    p.fund -= v;
    return true;
  };
  switch (m.do) {
    case 'buy': {
      const t = HOMES[m.tier];
      if (!t) return no('Bien inconnu');
      if (h.tier === m.tier && h.city === c.id) return no('Vous y habitez déjà');
      const back = resale(w, { ...h, items: [] }),
        price = homePrice(c, m.tier);
      if (p.fund + back < price) return no(`Il manque ${Math.ceil(price - back - p.fund).toLocaleString('fr-FR')} €`);
      p.fund += back - price;
      const items = h.items;
      Object.assign(h, { city: c.id, tier: m.tier, ext: 0, items: [] });
      // The movers bring everything that fits; the rest is sold.
      for (const i of items) {
        if (fits(h, i)) h.items.push(i);
        else p.fund += FURNITURE[i.k].price * 0.5;
      }
      settle(w, p, c);
      if (m.tier > 2)
        w.say(c.id, 'life', `${p.name} emménage : ${t.name.toLowerCase()} à ${c.name}`, { big: m.tier > 3 });
      return ok(`Bienvenue chez vous : ${t.name.toLowerCase()}`);
    }
    case 'extend': {
      if (h.ext >= HOMES[h.tier].grow) return no('Impossible d’agrandir davantage : il faudra déménager');
      if (!pay(extensionPrice(c, h))) return no(`Il faut ${extensionPrice(c, h).toLocaleString('fr-FR')} €`);
      h.ext++;
      const b = w.buildings.get(h.b);
      if (b) {
        b.f = Math.min(3, b.f + 1);
        w.dirtyBuildings.add(b.id);
      }
      return ok('Les ouvriers posent leurs outils : plus grand, plus clair');
    }
    case 'item': {
      const f = FURNITURE[m.item.k];
      if (h.items.length >= 80) return no('Votre maison déborde');
      if (!fits(h, m.item)) return no('Pas de place ici');
      if (!pay(f.price)) return no(`Il faut ${f.price.toLocaleString('fr-FR')} €`);
      h.items.push(m.item);
      return ok(`${f.name} : livré et installé`);
    }
    case 'move': {
      const o = h.items[m.n];
      if (!o || o.k !== m.item.k || !fits(h, m.item, m.n)) return no('Pas de place ici');
      h.items[m.n] = m.item;
      return ok();
    }
    case 'sell': {
      const o = h.items[m.n];
      if (!o) return no('Meuble inconnu');
      h.items.splice(m.n, 1);
      p.fund += FURNITURE[o.k].price * 0.5;
      return ok(`Vendu ${Math.round(FURNITURE[o.k].price * 0.5)} €`);
    }
    case 'decorate': {
      const d = decor(h, Math.floor(allowance(p) / 50) * 50);
      if (!d.items.length) return no('Le décorateur ne voit rien à ajouter pour ce prix');
      if (!pay(d.cost)) return no(`Il faut ${d.cost.toLocaleString('fr-FR')} €`);
      h.items.push(...d.items);
      return ok(`${d.items.length} meubles livrés et installés`);
    }
    case 'dinner': {
      const wait = (p.cool.dinner ?? 0) - w.day;
      if (wait > 0) return no(`Prochain dîner possible dans ${wait} jours`);
      if (h.tier < 1) return no('Personne ne tient dans cette chambre');
      const cost = dinnerPrice(h);
      if (!pay(cost)) return no(`Il faut ${cost} €`);
      p.cool.dinner = w.day + 6;
      const v = welcome(h);
      p.reputation = clamp(p.reputation + v);
      if (p.city < 0) p.anchor[c.id] = clamp((p.anchor[c.id] ?? 0) + v);
      return ok(
        v > 4 ? 'On en parlera longtemps' : v > 1.5 ? 'Une belle soirée' : 'Vos invités sont repartis tôt',
        cost,
      );
    }
  }
}
export function houseDaily(w: World, p: Player) {
  if (p.city >= 0) p.fund += mayorPay(w.cities[p.city]);
  const h = p.house,
    c = w.cities[h.city];
  if (!c) return;
  if (h.b && !w.buildings.has(h.b)) h.b = 0;
  p.fund = Math.max(0, p.fund - (h.tier ? 3 + h.tier * 5 + h.ext * 2 : HOMES[0].rent));
  // A pleasant home restores one's spirits, and one's image.
  const { comfort } = comfortOf(h.items);
  if (p.reputation < 45 + comfort * 0.2) p.reputation = clamp(p.reputation + comfort * 0.0025);
}

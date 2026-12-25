import {
  type BUILDINGS,
  billOf,
  isTruck,
  MATERIALS,
  phaseAt,
  reachOf,
  sharesOf,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { createWorld, step } from '../src/sim/engine.ts';
import { workPrice } from '../src/sim/evolve.ts';
import { upgrade } from '../src/sim/files.ts';
import { waitText } from '../src/sim/sites.ts';
import { abandon, restore } from '../src/sim/works.ts';
import { type Building, type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

const town = () => {
  const w = createWorld(42),
    c = w.cities[1];
  run(w, 14);
  c.money = 1e6;
  w.weather.kind = 'clear';
  return { w, c };
};
/** Builds something public on the first plot that will have it. */
function build(w: World, c: City, type: keyof typeof BUILDINGS, extra = {}): Building {
  for (let r = 1; r < 26; r++)
    for (let y = c.y - r; y <= c.y + r; y++)
      for (let x = c.x - r; x <= c.x + r; x++) {
        const q = apply(w, c, { k: 'build', type, x, y, ...extra });
        if (q.ok) return [...w.buildings.values()].at(-1)!;
      }
  throw new Error('nulle part');
}
const hours = (w: World, n: number) => {
  for (let i = 0; i < n * TICKS_PER_HOUR; i++) step(w, { present: () => false });
};
const until = (w: World, ok: () => boolean, days = 12) => {
  const end = w.tick + days * TICKS_PER_DAY;
  while (!ok() && w.tick < end) step(w, { present: () => false });
  return ok();
};

describe('phases et matériaux', () => {
  it('chaque chantier a ses phases, dans l’ordre, et chaque phase ses matériaux', () => {
    for (const k of ['new', 'raise', 'fix', 'wing', 'gear', 'mend'] as const)
      expect(sharesOf(k).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(phaseAt('new', 0).phase).toBe(0);
    expect(phaseAt('new', 1).phase).toBe(4);
    expect(phaseAt('mend', 0).phase).toBe(4);
    const house = billOf({ type: 'res', lv: 1, n: 1, s: 3, gen: 0 }, 'new'),
      tower = billOf({ type: 'res', lv: 3, n: 1, s: 4, gen: 2 }, 'new');
    expect(house[1].stone).toBeGreaterThan(0);
    expect(house[2].wood).toBeGreaterThan(0);
    expect(house[2].steel).toBeUndefined();
    expect(tower[2].steel).toBeGreaterThan(2);
    expect(tower[1].stone).toBeGreaterThan(house[1].stone! * 3);
  });
  it('sans béton, on n’ira pas plus loin que les fondations', () => {
    const bill = billOf({ type: 'res', lv: 1, n: 1, s: 0, gen: 0 }, 'new');
    expect(reachOf('new', bill, {}).miss).toBe('stone');
    expect(reachOf('new', bill, {}).u).toBeCloseTo(sharesOf('new')[0]);
    const all = Object.fromEntries(MATERIALS.map((k) => [k, 999]));
    expect(reachOf('new', bill, all)).toEqual({ u: 1, miss: '' });
  });
});

describe('chantiers', () => {
  it('les matériaux arrivent par camion, puis l’immeuble avance et ouvre', () => {
    const { w, c } = town(),
      b = build(w, c, 'clinic'),
      s = b.site!;
    expect(s.due.length).toBeGreaterThan(0);
    let lorries = 0;
    expect(
      until(w, () => {
        for (const r of w.runs) if (r.b === b.id && r.k && isTruck(r.i)) lorries++;
        return !b.site;
      }),
    ).toBe(true);
    expect(lorries).toBeGreaterThan(5);
    expect(b.ready).toBeLessThanOrEqual(w.tick);
    hours(w, 4);
    expect(b.why).not.toBe('En chantier');
    // Everybody goes home in the evening.
    hours(w, 30);
    expect(w.runs.some((r) => r.b === b.id)).toBe(false);
  });
  it('ce que la ville a en stock sert d’abord, le reste est acheté', () => {
    const { w, c } = town();
    c.stock.stone = 500;
    c.stock.wood = c.stock.steel = c.stock.copper = 0;
    c.trade.imports = 0;
    const b = build(w, c, 'clinic');
    expect(c.stock.stone).toBeLessThan(500);
    expect(b.site!.due.find((q) => q.k === 'stone')).toBeDefined();
    until(w, () => (b.site?.u ?? 1) > 0.25);
    expect(b.site!.due.concat().length + Object.keys(b.site!.got).length).toBeGreaterThan(1);
  });
  it('la nuit, personne ne travaille, sauf si une équipe est payée pour cela', () => {
    const { w, c } = town(),
      b = build(w, c, 'school');
    until(w, () => Math.floor((w.tick % TICKS_PER_DAY) / 6) === 21);
    const u = b.site!.u;
    expect(b.site!.wait).toBe('night');
    hours(w, 4);
    expect(b.site!.u).toBe(u);
    until(w, () => (b.site?.got.stone ?? 0) > 10);
    until(w, () => Math.floor((w.tick % TICKS_PER_DAY) / 6) === 21);
    if (!b.site) return;
    const before = b.site.u,
      money = c.money;
    expect(apply(w, c, { k: 'site', id: b.id, do: 'night' }).ok).toBe(true);
    expect(c.money).toBeLessThan(money);
    hours(w, 3);
    expect(b.site ? b.site.u : 1).toBeGreaterThan(before);
  });
  it('sous blocus, le chantier s’arrête en disant pourquoi, une livraison d’urgence le relance', () => {
    const { w, c } = town();
    for (const k of MATERIALS) c.stock[k] = 0;
    c.linked = false;
    const b = build(w, c, 'clinic');
    for (const k of MATERIALS) c.stock[k] = 0;
    b.site!.got = {};
    b.site!.due = [];
    until(w, () => {
      c.linked = false;
      for (const k of MATERIALS) c.stock[k] = 0;
      return b.site!.wait === 'mat';
    });
    expect(b.site!.miss).toBe('stone');
    expect(waitText(b.site!)).toBe('en attente de béton');
    expect(apply(w, c, { k: 'site', id: b.id, do: 'rush' }).ok).toBe(true);
    until(w, () => b.site!.wait === '', 2);
    expect(b.site!.wait).toBe('');
  });
  it('aucun chantier ne reste bloqué pour toujours, même sans route ni argent', () => {
    const { w, c } = town(),
      b = build(w, c, 'clinic');
    b.site!.got = {};
    b.site!.due = [];
    expect(
      until(
        w,
        () => {
          c.linked = false;
          for (const k of MATERIALS) c.stock[k] = 0;
          return !b.site;
        },
        20,
      ),
    ).toBe(true);
  });
  it('une surélévation garde ses habitants et n’ouvre ses étages qu’à la fin', () => {
    const { w, c } = town(),
      b = w.of(c.id, 'res').find((q) => q.on && q.lv === 1 && q.n === 1 && q.res.length && !q.site)!,
      cap = w.cap(b),
      n = b.res.length;
    upgrade(w, b);
    expect(b.lv).toBe(2);
    expect(w.cap(b)).toBe(cap);
    expect(b.res.length).toBe(n);
    expect(until(w, () => !b.site)).toBe(true);
    expect(w.cap(b)).toBeGreaterThan(cap);
  });
  it('rénover prend du temps : l’usure part avec l’échafaudage', () => {
    const { w, c } = town(),
      b = build(w, c, 'clinic');
    b.ready = 0;
    hours(w, 4);
    expect(b.site).toBeUndefined();
    b.wear = 70;
    c.money = 1e6;
    expect(workPrice(c, b, 'repair')).toBeGreaterThan(0);
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'repair' }).ok).toBe(true);
    expect(b.on).toBe(true);
    expect(b.wear).toBeGreaterThan(60);
    expect(until(w, () => !b.site)).toBe(true);
    expect(b.wear).toBeLessThan(25);
  });
  it('de la ruine au terrain nu : réhabilitation, puis démolition et gravats emportés par camion', () => {
    const { w, c } = town(),
      b = w.of(c.id, 'res').find((q) => q.lv === 1 && q.on)!;
    abandon(w, b);
    restore(w, b);
    expect(b.site!.k).toBe('fix');
    expect(until(w, () => !b.site)).toBe(true);
    abandon(w, b);
    const i = w.cellOf(b);
    expect(apply(w, c, { k: 'bulldoze', x0: b.x, y0: b.y, x1: b.x, y1: b.y, only: 'building' }).ok).toBe(true);
    expect(w.rubble[i]).toBe(b.id);
    let seen = false;
    expect(
      until(
        w,
        () => {
          seen ||= w.runs.some((r) => r.heap && r.b === b.id);
          return !w.ruins.some((q) => q.i === b.id);
        },
        4,
      ),
    ).toBe(true);
    expect(seen).toBe(true);
    expect(w.rubble[i]).toBe(0);
  });
  it('un incendie, un séisme ou une vente en plein chantier ne laissent rien derrière', () => {
    const { w, c } = town(),
      b = build(w, c, 'clinic');
    hours(w, 9);
    w.wreck(b);
    hours(w, 24);
    expect(w.runs.some((r) => r.b === b.id && !r.heap)).toBe(false);
    sound(w);
  });
  it('une partie rechargée en plein chantier continue exactement pareil', () => {
    const { w, c } = town();
    build(w, c, 'clinic');
    build(w, c, 'school');
    hours(w, 9);
    expect(w.runs.length).toBeGreaterThan(0);
    const v = deserialize(serialize(w));
    hours(w, 40);
    hours(v, 40);
    expect(serialize(v)).toBe(serialize(w));
  });
  it('un joueur débutant voit son premier bâtiment ouvrir en deux jours', () => {
    const { w, c } = withPlayer();
    run(w, 2);
    c.money = 20000;
    const b = build(w, c, 'park');
    expect(until(w, () => !b.site, 2)).toBe(true);
  });
});

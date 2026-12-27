import { MAX_BUILDERS, TICKS_PER_DAY, YARD } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { award, buildersDaily, type Firm, firmsOf, offersFor, workplace } from '../src/sim/builders.ts';
import { apply } from '../src/sim/commands.ts';
import { createWorld, step } from '../src/sim/engine.ts';
import { upgrade } from '../src/sim/files.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, sound } from './helpers.ts';

/** A town with a firm in its first workshop. */
function setup() {
  const w = createWorld(7),
    c = w.cities[1];
  run(w, 24);
  const base = w.of(c.id, 'ind').find((b) => b.on && b.work.length > 1)!;
  const f: Firm = {
    id: 1,
    city: c.id,
    name: 'Bâtisseurs Roy',
    hue: 2,
    skill: 'house',
    base: base.id,
    n: 1,
    rep: 60,
    fund: 500,
    done: 0,
    late: 0,
    hurt: 0,
    who: base.work[0],
    red: 0,
    sites: [],
    note: '',
  };
  w.builders = [f];
  base.look = YARD;
  return { w, c, f, base };
}
const site = (w: World, city: number) => {
  const b = w.of(city, 'res').find((q) => q.on && q.lv === 1 && q.n === 1 && !q.site && q.road >= 0)!;
  upgrade(w, b);
  return b;
};
describe('entreprises de construction', () => {
  it('les chantiers privés vont aux entreprises d’ici, dans la limite de leur carnet', () => {
    const { w, c, f } = setup(),
      l = [site(w, c.id), site(w, c.id), site(w, c.id), site(w, c.id)];
    expect(l.slice(0, 3).every((b) => b.site!.firm === f.id)).toBe(true);
    expect(l[3].site!.firm).toBe(0);
    expect(f.sites).toHaveLength(3);
  });
  it('les ouvriers vont sur le chantier, pas à l’atelier', () => {
    const { w, c, base } = setup(),
      a = w.agents.get(base.work[0])!;
    expect(workplace(w, a, base)).toBe(base);
    const b = site(w, c.id);
    expect(workplace(w, a, base)).toBe(b);
  });
  it('la règle de la mairie choisit l’offre : la moins chère, la plus rapide, la plus fiable', () => {
    const { w, c, f } = setup();
    f.rep = 30;
    const b = site(w, c.id);
    b.type = 'clinic';
    const offers = offersFor(w, c, b, b.site!);
    expect(offers.length).toBe(2);
    c.tender = 'sure';
    award(w, c, b, b.site!);
    expect(b.site!.firm).toBe(0);
    c.tender = 'cheap';
    award(w, c, b, b.site!);
    expect(b.site!.firm).toBe(f.id);
    const slow = b.site!.pace;
    c.tender = 'fast';
    award(w, c, b, b.site!);
    expect(b.site!.pace).toBeGreaterThan(slow);
    expect(apply(w, c, { k: 'tender', rule: 'cheap' }).ok).toBe(true);
    expect(c.tender).toBe('cheap');
  });
  it('un bâtiment classé est confié à une entreprise du patrimoine, même sous la règle du moins cher', () => {
    const { w, c, f } = setup();
    f.skill = 'old';
    f.rep = 90;
    c.tender = 'cheap';
    const b = site(w, c.id);
    b.listed = 1;
    b.site!.firm = 0;
    award(w, c, b, b.site!);
    expect(b.site!.firm).toBe(f.id);
  });
  it('un chantier livré paie l’entreprise, la ville et la réputation', () => {
    const { w, c, f } = setup(),
      b = site(w, c.id),
      [fund, rep] = [f.fund, f.rep];
    // What the firm spends meanwhile, wages or a new lorry, is another matter: the bill is what comes in at once.
    let bill = 0,
      had = fund;
    for (let i = 0; i < 6 * TICKS_PER_DAY && b.site; i++) {
      step(w, { present: () => false });
      bill = Math.max(bill, f.fund - had);
      had = f.fund;
    }
    expect(b.site).toBeUndefined();
    expect(f.done).toBeGreaterThan(0);
    expect(bill).toBeGreaterThan(60);
    expect(f.rep).not.toBe(rep);
    expect(f.sites).not.toContain(b.id);
  });
  it('sans commandes, l’entreprise ferme, l’atelier reprend et le chantier change de mains', () => {
    const { w, c, f, base } = setup(),
      b = site(w, c.id);
    expect(b.site!.firm).toBe(f.id);
    for (let i = 0; i < 9; i++) {
      f.fund = -50;
      buildersDaily(w);
    }
    expect(w.builders).not.toContain(f);
    // The workshop is one again, unless another firm has already moved in and taken up the site.
    const next = w.builders.find((o) => o.base === base.id);
    expect(base.look > 0).toBe(!!next);
    expect(b.site!.firm).not.toBe(f.id);
    sound(w);
  });
  it('des entreprises naissent d’elles-mêmes, en nombre raisonnable, et survivent à une sauvegarde', () => {
    const w = createWorld(42);
    run(w, 60);
    expect(w.builders.length).toBeGreaterThan(0);
    for (const c of w.cities) expect(firmsOf(w, c.id).length).toBeLessThanOrEqual(MAX_BUILDERS);
    expect(w.builders.some((f) => f.done > 0)).toBe(true);
    const v = deserialize(serialize(w));
    run(w, 2);
    run(v, 2);
    same(serialize(v), serialize(w));
    sound(w);
  });
});

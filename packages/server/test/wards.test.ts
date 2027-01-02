import { TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { call, sendTo } from '../src/sim/calls.ts';
import { complete, decide } from '../src/sim/mind.ts';
import { bedsOf, care, hasRoom, patients, wardsHourly } from '../src/sim/wards.ts';
import type { Agent, Building } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A town with one staffed surgery. */
function town() {
  const x = withPlayer(42);
  run(x.w, 6);
  const { w, c } = x,
    adults = [...w.people(c.id)].filter((a) => w.age(a) > 20 && !a.jail),
    b = w.of(c.id, 'clinic')[0] ?? w.of(c.id, 'res').find((q) => q.road >= 0)!;
  Object.assign(b, { type: 'clinic', on: true, lv: 1, work: adults.slice(0, 6).map((a) => a.id), ward: 0 });
  // The first days of a town may have been rough.
  b.swamped = undefined;
  w.bVersion++;
  w.calls = [];
  w.crews = [];
  return {
    ...x,
    b,
    // A young town may hold a dozen people: the sick of the whole region come here.
    sick: [...w.agents.values()].filter((a) => !b.work.includes(a.id) && !a.jail),
  };
}
const lay = (l: Agent[], b: Building) => {
  for (const a of l) Object.assign(a, { act: 'clinic', at: b.id });
};
describe('lits', () => {
  it('au-delà des lits, on est moins bien soigné et la ville l’apprend', () => {
    const { w, c, b, sick } = town(),
      beds = bedsOf(w, b);
    expect(beds).toBeGreaterThan(1);
    lay(sick.slice(0, beds - 1), b);
    wardsHourly(w);
    expect(patients(b)).toBe(beds - 1);
    expect(hasRoom(w, b)).toBe(true);
    expect(care(w, b)).toBe(1);
    lay(sick.slice(0, beds * 3), b);
    const said = () => w.news.filter((n) => n.text.startsWith(`Urgences débordées à ${c.name}`)).length;
    wardsHourly(w);
    expect(hasRoom(w, b)).toBe(false);
    expect(care(w, b)).toBeLessThan(0.8);
    expect(said()).toBe(1);
    // Said once, not every hour.
    w.tick += TICKS_PER_HOUR;
    wardsHourly(w);
    expect(said()).toBe(1);
    const a = sick[0];
    a.need.health = 40;
    complete(w, a);
    expect(a.need.health).toBeLessThan(65);
  });
  it('les malades se répartissent au lieu de prendre tous le même lit', () => {
    const { w, c, b, sick } = town(),
      other = w.of(c.id, 'res').find((q) => q.road >= 0 && q !== b)!;
    Object.assign(other, { type: 'clinic', on: true, lv: 1, work: [...b.work], ward: 0 });
    w.bVersion++;
    for (const a of sick.slice(0, 14)) {
      a.need.health = 6;
      Object.assign(a, { act: 'home', at: a.home });
      decide(w, a);
    }
    for (const q of [b, other]) expect(patients(q)).toBeLessThanOrEqual(bedsOf(w, q) + 1);
  });
});
describe('entraide', () => {
  it('sans ambulance chez soi, une ville voisine en envoie une, contre paiement', () => {
    const { w, c, b, sick } = town(),
      road = w.of(c.id, 'res').find((q) => q.road >= 0 && q !== b)!,
      o = w.cities.find((q) => q.founded && q.id !== c.id)!;
    b.on = false;
    const q = call(w, c, 'crash', { i: road.road, who: sick[0] })!;
    for (const k of w.cities)
      if (k !== c) for (const t of ['clinic', 'hospital'] as const) for (const h of w.of(k.id, t)) h.on = false;
    expect(sendTo(w, q, 'health')).toBe('none');
    // A surgery next door, in the hands of another town. Its only ambulance stays for its own people.
    Object.assign(b, { on: true, city: o.id });
    w.bVersion++;
    expect(sendTo(w, q, 'health')).toBe('none');
    b.ext = 1;
    w.bVersion++;
    const [cash, theirs] = [c.money, o.money];
    expect(sendTo(w, q, 'health')).toBe('ok');
    expect(w.crews[0]).toMatchObject({ k: 'ambulance', base: b.id });
    expect(q.from).toBe(o.id);
    expect(c.money).toBeLessThan(cash);
    expect(o.money).toBeGreaterThan(theirs);
    // Not from somebody one is at odds with.
    w.crews = [];
    o.relations[c.id] = 5;
    expect(sendTo(w, q, 'health')).toBe('none');
  });
});

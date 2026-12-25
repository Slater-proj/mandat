import { describe, expect, it } from 'vitest';
import { Car, type Streets, Walker } from '../src/drive/car.ts';
import { Digger, SPECS } from '../src/drive/digger.ts';
import { FINE, NODES, SITE, Soil } from '../src/drive/soil.ts';

const seeded =
  (s = 7) =>
  () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
const site = (o: Partial<ConstructorParameters<typeof Soil>[0]> = {}) =>
  new Soil({ ground: () => 2, locked: () => false, sea: 1, wet: 0.1, rnd: seeded(), ...o });
const DT = 1 / 60,
  free = () => false,
  REST = { go: 0, turn: 0, lift: 0, tip: false };
/** Steepest slope between two neighbours of the site. */
const steepest = (s: Soil) => {
  let m = 0;
  for (let z = 3; z < NODES - 4; z++)
    for (let x = 3; x < NODES - 4; x++) m = Math.max(m, Math.abs(s.h[z * NODES + x] - s.h[z * NODES + x + 1]) * FINE);
  return m;
};

describe('terre, cailloux et eau du chantier', () => {
  it('un tas s’étale jusqu’à son talus naturel sans perdre un gramme', () => {
    const s = site(),
      before = s.mass();
    s.pour(6, 6, 0.2, 0.15);
    const sharp = steepest(s);
    for (let i = 0; i < 400; i++) s.step(DT, 0);
    expect(s.mass() - before).toBeCloseTo(0.2, 3);
    expect(sharp).toBeGreaterThan(3);
    expect(steepest(s)).toBeLessThan(1.1);
  });
  it('la boue tient moins bien que la terre sèche', () => {
    const top = (wet: number) => {
      const s = site({ wet });
      s.pour(6, 6, 0.2, 0.15);
      // Wetness is held constant: only the slope matters here.
      for (let i = 0; i < 300; i++) {
        s.wet.fill(wet);
        s.step(DT, 0);
      }
      return s.y(6, 6);
    };
    expect(top(1)).toBeLessThan(top(0.1) * 0.95);
  });
  it('les rues et les terrains d’autrui ne bougent pas', () => {
    const s = site({ locked: (x) => x >= 6 });
    expect(s.cut(7, 6, 0, 1, 0.3, 0.3, 1.5, 9)).toBe(0);
    s.pour(5.9, 6, 0.3, 0.1);
    for (let i = 0; i < 200; i++) s.step(DT, 0);
    expect(s.y(7, 6)).toBe(2);
  });
  it('l’eau descend, se rassemble dans le trou, et la nappe remplit ce qui est creusé sous les rivières', () => {
    const bowl = site({ ground: (x, z) => 2 + Math.min(0.5, Math.hypot(x - 6, z - 6) * 0.2) });
    for (let i = 0; i < 300; i++) bowl.step(DT, 0.03);
    expect(bowl.depth(6, 6)).toBeGreaterThan(bowl.depth(2, 2) * 3);
    const deep = site({ ground: () => 1.2 });
    deep.cut(6, 6, 0, 1, 0.3, 0.6, 0.8, 9);
    expect(deep.depth(6, 5.8)).toBe(0);
    for (let i = 0; i < 700; i++) deep.step(DT, 0);
    expect(deep.y(6, 5.8) + deep.depth(6, 5.8)).toBeCloseTo(1, 1);
    expect(deep.depth(3, 3)).toBe(0);
  });
  it('un caillou dévale la pente et s’arrête au fond', () => {
    const s = site({ ground: (x) => 2 + Math.abs(x - 6) * 0.9 }),
      o = s.stones.reduce((a, b) => (Math.abs(b.x - 6) > Math.abs(a.x - 6) ? b : a)),
      far = Math.abs(o.x - 6);
    for (let i = 0; i < 1200; i++) s.step(DT, 0);
    expect(Math.abs(o.x - 6)).toBeLessThan(far * 0.4);
    expect(Math.hypot(o.vx, o.vz)).toBeLessThan(0.05);
  });
});
describe('engins', () => {
  it('le godet se remplit en avançant, garde la terre, puis la rend ailleurs', () => {
    const s = site(),
      d = new Digger('loader', 6, 4, 0),
      all = () => s.mass() + d.load + d.armLoad,
      before = all();
    for (let i = 0; i < 60; i++) d.step(s, { ...REST, lift: -1 }, DT, free);
    for (let i = 0; i < 240; i++) {
      d.step(s, { ...REST, go: 1 }, DT, free);
      s.step(DT, 0);
    }
    expect(d.load).toBeGreaterThan(SPECS.loader.cap * 0.8);
    for (let i = 0; i < 90; i++) d.step(s, { ...REST, lift: 1 }, DT, free);
    const held = d.load;
    expect(held).toBeGreaterThan(SPECS.loader.cap * 0.8);
    for (let i = 0; i < 120; i++) {
      d.step(s, { ...REST, tip: true }, DT, free);
      s.step(DT, 0);
    }
    expect(d.load).toBe(0);
    expect(all()).toBeCloseTo(before, 2);
  });
  it('le bras creuse un trou profond derrière l’engin', () => {
    const s = site(),
      d = new Digger('loader', 6, 6, 0);
    d.tool = 'arm';
    for (let n = 0; n < 14; n++) {
      d.reach = 1;
      d.drop = 0.1;
      d.swing = 0;
      for (let i = 0; i < 90; i++) d.step(s, { ...REST, lift: -1 }, DT, free);
      for (let i = 0; i < 60; i++) d.step(s, { ...REST, go: -1, lift: -0.2 }, DT, free);
      d.drop = 0.4;
      d.swing = 1.4;
      for (let i = 0; i < 60; i++) {
        d.step(s, { ...REST, tip: true }, DT, free);
        s.step(DT, 0);
      }
    }
    expect(s.h.reduce((a, b) => Math.min(a, b))).toBeLessThan(1.75);
    expect(s.h.reduce((a, b) => Math.max(a, b))).toBeGreaterThan(2.05);
    expect(d.moved).toBeGreaterThan(0.1);
  });
  it('le bulldozer nivelle une bosse, et le relevé rend le bon volume à la carte', () => {
    const s = site({ ground: (x, z) => 2 + Math.max(0, 0.3 - Math.hypot(x - 6, z - 6) * 0.25) }),
      d = new Digger('dozer', 6, 3.5, 0);
    const top = s.y(6, 6);
    d.lift = 0.02;
    let heap = 0;
    for (let i = 0; i < 900; i++) {
      d.step(s, { ...REST, go: 1 }, DT, free);
      s.step(DT, 0);
      heap = Math.max(heap, d.push);
    }
    expect(s.y(6, 6)).toBeLessThan(top - 0.04);
    // The blade carries nothing: what it took lies on the ground, in a heap ahead and in ridges on both sides.
    expect(d.load).toBe(0);
    expect(heap).toBeGreaterThan(0.02);
    const r = s.rise();
    expect(r).toHaveLength(SITE * SITE);
    expect(r.reduce((a, b) => a + b, 0)).toBeCloseTo(-d.load, 1);
  });
  it('la pelleteuse charge le camion, qui déverse plus loin sans rien perdre', () => {
    const s = site(),
      d = new Digger('shovel', 5, 6, 0),
      t = new Digger('truck', 6.1, 6, 0),
      all = () => s.mass() + d.armLoad + t.load + s.clods.reduce((q, c) => q + c.vol, 0),
      before = all();
    s.bins.push(t.bin!);
    d.tool = 'arm';
    t.step(s, REST, DT, free);
    for (let n = 0; n < 6; n++) {
      Object.assign(d, { reach: 1.3, drop: 0.1, swing: 0 });
      for (let i = 0; i < 90; i++) d.step(s, { ...REST, lift: -1 }, DT, free);
      for (let i = 0; i < 60; i++) d.step(s, { ...REST, go: -1, lift: -0.2 }, DT, free);
      const bucket = d.armLoad;
      expect(bucket).toBeGreaterThan(0.02);
      Object.assign(d, { reach: 1.1, drop: 0.6, swing: Math.PI / 2 });
      for (let i = 0; i < 90; i++) {
        d.step(s, { ...REST, tip: true }, DT, free);
        s.step(DT, 0);
      }
    }
    expect(t.load).toBeGreaterThan(0.12);
    for (let i = 0; i < 160; i++) t.step(s, { ...REST, go: 1 }, DT, free);
    const z = t.z;
    for (let i = 0; i < 400; i++) {
      t.step(s, { ...REST, tip: true }, DT, free);
      s.step(DT, 0);
    }
    expect(t.load).toBeLessThan(0.02);
    let top = 0;
    for (let k = 0.3; k < 0.9; k += 0.05) top = Math.max(top, s.y(t.x, z - k));
    expect(top).toBeGreaterThan(2.06);
    expect(all()).toBeCloseTo(before, 2);
  });
  it('le compacteur aplanit et durcit la terre meuble', () => {
    const s = site(),
      d = new Digger('roller', 6, 3.5, 0),
      mass = s.mass();
    for (let z = 5; z < 7; z += 0.3) s.pour(6, z, 0.01, 0.06);
    const rough = () => {
        let q = 0;
        for (let z = 5; z < 7; z += 0.05) q += Math.abs(s.y(6, z + 0.05) - s.y(6, z));
        return q;
      },
      was = rough();
    for (let i = 0; i < 1500; i++) d.step(s, { ...REST, go: i % 750 < 375 ? 1 : -1 }, DT, free);
    expect(rough()).toBeLessThan(was * 0.6);
    expect(s.mass() - mass).toBeCloseTo(0.07, 2);
  });
  it('la boue et la pente ralentissent l’engin, un mur l’arrête', () => {
    const run = (o: Parameters<typeof site>[0], wall = free as (x: number, z: number) => boolean) => {
      const s = site(o),
        d = new Digger('loader', 6, 3, 0);
      for (let i = 0; i < 180; i++) d.step(s, { ...REST, go: 1 }, DT, wall);
      return d.z - 3;
    };
    const flat = run({});
    expect(run({ ground: (_, z) => 2 + z * 0.45 })).toBeLessThan(flat * 0.9);
    expect(run({}, (_, z) => z > 4)).toBeLessThan(1);
  });
});
describe('conduite', () => {
  const town = (o: Partial<Streets> = {}): Streets => ({
    y: () => 1,
    paved: () => true,
    solid: () => false,
    grip: 1,
    ...o,
  });
  const drive = (c: Car, t: Streets, n: number, q: Partial<{ go: number; turn: number; brake: boolean }>) => {
    for (let i = 0; i < n; i++) c.step({ go: 0, turn: 0, brake: false, ...q }, t, DT);
    return c;
  };
  it('accélère, tourne du bon côté, et freine bien plus loin sur la glace', () => {
    const c = drive(new Car(0, 0, 0), town(), 240, { go: 1 });
    expect(c.v).toBeGreaterThan(1.8);
    expect(drive(new Car(0, 0, 0), town(), 90, { go: 0.6, turn: 1 }).x).toBeLessThan(-0.01);
    const stop = (grip: number) => {
      const k = new Car(0, 0, 0);
      k.v = 2;
      return drive(k, town({ grip }), 400, { brake: true }).z;
    };
    expect(stop(0.3)).toBeGreaterThan(stop(1) * 2);
  });
  it('sort de la route : plus lent. Contre un mur : arrêté et cabossé', () => {
    const off = drive(new Car(0, 0, 0), town({ paved: () => false }), 400, { go: 1 });
    expect(off.v).toBeLessThan(1.3);
    const c = drive(new Car(0, 0, 0), town({ solid: (_, z) => z > 3 }), 400, { go: 1 });
    expect(c.z).toBeLessThan(3);
    expect(c.body).toBeLessThan(100);
  });
  it('à pied, on marche dans la direction du regard et les murs arrêtent', () => {
    const w = new Walker(0, 0, 0);
    for (let i = 0; i < 120; i++)
      w.step({ go: 1, turn: 0, brake: false }, town({ solid: (x) => x > 0.3 }), DT, Math.PI / 2);
    expect(w.x).toBeGreaterThan(0.2);
    expect(w.x).toBeLessThan(0.31);
  });
  it('vu par ses yeux, le marcheur recule et fait des pas de côté sans se retourner', () => {
    const go = (q: { go: number; turn: number }) => {
      const w = new Walker(0, 0, 0);
      for (let i = 0; i < 60; i++) w.step({ ...q, brake: false }, town(), DT, 0, true);
      return w;
    };
    const [front, back, right] = [go({ go: 1, turn: 0 }), go({ go: -1, turn: 0 }), go({ go: 0, turn: 1 })];
    expect(front.z).toBeGreaterThan(0.2);
    expect(back.z).toBeLessThan(-0.1);
    // Nobody walks backwards as fast as forwards.
    expect(-back.z).toBeLessThan(front.z);
    expect(right.x).toBeLessThan(-0.2);
    expect(Math.abs(right.z)).toBeLessThan(0.01);
    for (const w of [front, back, right]) expect(w.a).toBe(0);
  });
});

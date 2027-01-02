import { describe, expect, it } from 'vitest';
import { clear } from '../src/drive/bulk.ts';
import { Car, type Streets, Walker } from '../src/drive/car.ts';
import { help, layout, orders, type Seat } from '../src/drive/controls.ts';
import { Plants } from '../src/drive/plants.ts';
import { KMH, METRES } from '../src/drive/scale.ts';
import { FINE, NODES, Soil } from '../src/drive/soil.ts';
import { GEARS, type Gear, HITCHES, type Hitch, MACHINES, type Machine } from '../src/drive/specs.ts';
import { Vehicle } from '../src/drive/vehicle.ts';

const seeded =
  (s = 7) =>
  () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
const site = (o: Partial<ConstructorParameters<typeof Soil>[0]> = {}) =>
  new Soil({ ground: () => 2, locked: () => false, sea: 1, wet: 0.1, rnd: seeded(), ...o });
const DT = 1 / 60,
  free = () => false;

describe('terre, cailloux et eau du chantier', () => {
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
    s.stones.splice(0, s.stones.length, o);
    for (let i = 0; i < 1200; i++) s.step(DT, 0);
    expect(Math.abs(o.x - 6)).toBeLessThan(far * 0.4);
    expect(Math.hypot(o.vx, o.vz)).toBeLessThan(0.05);
  });
});
/** A machine at work: `go` holds some orders for a number of steps. */
const work = (k: Machine, s: Soil, x = 6, z = 4) => {
  const v = new Vehicle(k, x, z, 0, seeded(3));
  s.stones.length = 0;
  v.park = false;
  const go = (q: Record<string, number>, n: number) => {
    for (let i = 0; i < n; i++) {
      v.step(s, q, DT, free);
      s.step(DT, 0);
    }
  };
  go({}, 60);
  return { v, go };
};
/** Nose down, teeth in, stick back: one bucket of an excavator. */
const dig = (go: (q: Record<string, number>, n: number) => void) => {
  go({ stick: 1, bucket: 0.8 }, 80);
  go({ boom: -1 }, 150);
};
describe('engins', () => {
  it('la pelleteuse se soulève en appuyant, remplit son godet, pivote et vide sans perdre de terre', () => {
    const s = site(),
      m = s.mass(),
      { v, go } = work('shovel', s),
      a = v.arm!,
      flat = v.pitch;
    dig(go);
    // Twenty tons lean on the teeth: the tracks feel it, the machine does not rear up.
    expect(v.pitch).toBeLessThan(flat - 0.01);
    expect(v.pitch).toBeGreaterThan(flat - 0.07);
    go({ stick: -1, boom: 0.15 }, 200);
    go({ bucket: -1 }, 80);
    go({ boom: 1 }, 120);
    const load = a.load;
    expect(load).toBeGreaterThan(0.3);
    expect(load).toBeLessThanOrEqual(a.cap);
    go({ swing: 1 }, 120);
    expect(Math.abs(a.swing)).toBeGreaterThan(0.7);
    go({ bucket: 1 }, 150);
    expect(a.load).toBeLessThan(load * 0.2);
    expect(s.mass() + a.load / METRES ** 3).toBeCloseTo(m, 6);
  });
  it('sans savoir s’y prendre, on plante quand même les dents, on remplit et on vide sans rester coincé', () => {
    const { v, go } = work('shovel', site()),
      a = v.arm!;
    // Only the boom, from the pose it is found in: the teeth go in, the machine does not climb on its bucket.
    for (let i = 0; i < 120 && a.under < 0.15; i++) go({ boom: -1 }, 1);
    expect(a.under).toBeGreaterThan(0.12);
    expect(Math.abs(v.pitch)).toBeLessThan(0.12);
    go({ stick: -1, bucket: -1 }, 300);
    expect(a.load).toBeGreaterThan(0.22);
    // Opened too low, against the ground: the boom gives way and the bucket empties all the same.
    go({ stick: 1, bucket: 1 }, 300);
    expect(a.load).toBeLessThan(0.01);
  });
  it('une seule touche creuse, ferme et lève ; la même vide : autant de terre que de vrais engins', () => {
    for (const [k, o, least] of [
      ['shovel', {}, 2.2],
      ['shovel', { frost: 1 }, 1.8],
      ['loader', {}, 0.5],
      ['loader', { rocky: 0.8 }, 0.35],
    ] as [Machine, object, number][]) {
      const s = site(o),
        { v, go } = work(k, s),
        a = v.arm!,
        m = s.mass(),
        say = `${k} ${JSON.stringify(o)}`;
      v.arming = true;
      let steps = 0,
        out = 0,
        tilt = 0;
      const until = (q: Record<string, number>, done: () => boolean, most: number) => {
        for (let i = 0; i < most * 60 && !done(); i++, steps++) {
          go(q, 1);
          tilt = Math.max(tilt, Math.abs(v.pitch), Math.abs(v.roll));
        }
        go({}, 6);
      };
      until({ dig: 1 }, () => a.pass === 'done', 14);
      steps = 0;
      for (let n = 0; n < 2; n++) {
        const load = a.load;
        expect((load * Soil.bulk(a.tone)) / a.cap, say).toBeGreaterThan(0.75);
        until({ swing: 1 }, () => a.swing < -1.2, 7);
        until({ dig: 1 }, () => a.load < 0.01, 5);
        expect(a.load, say).toBeLessThan(0.02);
        out += load;
        until({ swing: -1 }, () => a.swing > -0.15, 7);
        until({ dig: 1 }, () => a.pass === 'done', 14);
      }
      // Cubic metres in the ground per minute: a real excavator of this size moves two to three, a backhoe nearly one.
      expect((out / steps) * 3600, say).toBeGreaterThan(least);
      // Heavy machines stay on their feet.
      expect(tilt, say).toBeLessThan(0.13);
      expect(s.mass() + a.load / METRES ** 3, say).toBeCloseTo(m, 6);
    }
  });
  it('tirer le balancier creuse toujours, même la flèche appuyée à fond', () => {
    for (const k of ['shovel', 'loader'] as const) {
      const { v, go } = work(k, site()),
        a = v.arm!;
      v.arming = true;
      go({ legs: k === 'loader' ? 1 : 0 }, 170);
      go({ stick: 1, bucket: 1 }, 110);
      go({ boom: -1 }, 260);
      const pulled = a.stick;
      go({ stick: -1 }, 200);
      expect(a.stick, k).toBeLessThan(pulled - 0.5);
      expect((a.load * Soil.bulk(a.tone)) / a.cap, k).toBeGreaterThan(0.6);
    }
  });
  it('un godet avant se remplit en quelques mètres, avec ou sans la touche unique', () => {
    for (const k of ['wheeler', 'loader'] as const)
      for (const q of [{ dig: 1 }, { go: 1, lift: -1 }] as Record<string, number>[]) {
        const { v, go } = work(k, site(), 6, 3),
          f = v.front!,
          z = v.z;
        go({ lift: -1 }, 55);
        for (let i = 0; i < 540 && f.fill < 0.94; i++) go(q, 1);
        expect(f.fill, k).toBeGreaterThan(0.93);
        expect((v.z - z) * METRES, k).toBeLessThan(11);
      }
  });
  it('la chargeuse et le bulldozer déplacent des mètres cubes, au poids qu’ils supportent', () => {
    const s = site(),
      m = s.mass(),
      { v, go } = work('wheeler', s, 6, 3);
    go({ lift: -1 }, 70);
    go({ go: 0.9 }, 210);
    go({ go: 0.4, curl: 1 }, 50);
    go({ lift: 1, curl: 0.5 }, 90);
    expect(v.front!.load).toBeGreaterThan(0.6);
    expect(s.mass() + v.front!.load / METRES ** 3).toBeCloseTo(m, 6);
    const t = site(),
      n = t.mass(),
      d = work('dozer', t, 6, 3);
    d.go({ lift: -1 }, 75);
    d.go({ go: 1 }, 420);
    expect(d.v.front!.push).toBeGreaterThan(1);
    expect(d.v.z).toBeGreaterThan(3.3);
    expect(t.mass()).toBeCloseTo(n, 6);
  });
  it('le camion chargé pèse plus lourd, puis sa benne se vide en glissant', () => {
    const s = site(),
      { v, go } = work('truck', s, 6, 5),
      b = v.bed!,
      empty = v.body.m;
    s.bins.push(b.bin);
    for (let i = 0; i < 14; i++) {
      for (let k = 0; k < 20; k++)
        s.spill(6 + ((k % 4) - 1.5) * 0.03, 2.3, 5 - 0.135 + ((k % 5) - 2) * 0.08, 0, 0, 0.00002, -0.05, 0.3);
      go({}, 20);
    }
    const full = b.load;
    expect(full).toBeGreaterThan(3);
    expect(v.body.m).toBeGreaterThan(empty + 5000);
    // A quarter of a minute to raise a loaded bed.
    go({ tip: 1 }, 1100);
    expect(b.load).toBeLessThan(full * 0.1);
  });
  it('chaque passage du compacteur tasse un peu moins, et la vibration en ajoute', () => {
    const passes = (spin: boolean) => {
      const s = site();
      for (let z = 3.5; z < 5; z += 0.04) for (let x = 5.8; x < 6.25; x += 0.04) s.pour(x, z, 0.00004, 0.06, 0.1);
      for (let i = 0; i < 120; i++) s.step(DT, 0);
      // Height of a patch under the drum: a single point only tells about its own clod.
      const mean = () => {
          let [sum, n] = [0, 0];
          for (let z = 3.9; z < 4.11; z += 0.02) for (let x = 5.95; x < 6.06; x += 0.02, n++) sum += s.y(x, z);
          return sum / n;
        },
        h = [mean()],
        { v, go } = work('roller', s, 6, 2);
      for (const way of [1, -1, 1]) {
        v.spin = spin && h.length === 3;
        go({ go: way }, 700);
        h.push(mean());
      }
      return h.slice(1).map((y, k) => h[k] - y);
    };
    const [a, b, c] = passes(false);
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
    expect(c).toBeGreaterThan(0);
    expect(passes(true)[2]).toBeGreaterThan(c * 1.1);
  });
  it('on a beau appuyer, l’engin repose sur son godet : il ne se cabre pas et ne se couche pas', () => {
    const slope = (x: number) => 2 + (x - 6) * 0.2;
    for (const ground of [() => 2, slope])
      for (const first of [{}, { swing: 1 }, { stick: 1, bucket: 0.8 }] as Record<string, number>[]) {
        const s = site({ ground }),
          { v, go } = work('shovel', s),
          [p, r] = [v.pitch, v.roll];
        go(first, 90);
        for (const q of [{ boom: -1 }, { boom: -1, stick: 1 }, { boom: -1, swing: -1 }] as Record<string, number>[])
          for (let k = 0; k < 6; k++) {
            go(q, 30);
            expect(Math.hypot(v.pitch - p, v.roll - r), JSON.stringify([first, q])).toBeLessThan(
              ground === slope ? 0.42 : 0.24,
            );
          }
        expect(v.over).toBe(false);
      }
  });
  it('la charrue ameublit, la faucheuse coupe l’herbe', () => {
    for (const h of ['plough', 'mower'] as const) {
      const s = site(),
        { v, go } = work('tractor', s, 6, 3);
      v.couple(h, s);
      v.spin = true;
      go({ hitch: -1 }, 130);
      go({ go: 1 }, 420);
      const i = Math.round((v.z - 0.6) * FINE) * NODES + Math.round(6 * FINE);
      if (h === 'plough') expect(s.loose[i]).toBeGreaterThan(0.01);
      else expect(s.grass[i]).toBe(64);
    }
  });
  it('à l’arrêt, rien ne bouge ni ne prend d’élan', () => {
    const { v, go } = work('shovel', site());
    v.park = true;
    go({}, 120);
    const [x, y, z] = [v.x, v.y, v.z];
    go({}, 300);
    expect(Math.hypot(v.x - x, v.y - y, v.z - z)).toBeLessThan(0.003);
    expect(Math.hypot(...v.body.v)).toBeLessThan(0.02);
  });
  it('couché sur le flanc, l’engin ne roule plus ; redressé, il repart', () => {
    const s = site(),
      { v, go } = work('loader', s);
    v.body.q = [0, 0, Math.sin(0.8), Math.cos(0.8)];
    v.body.p[1] += 1;
    go({}, 120);
    expect(v.over).toBe(true);
    v.recover(s);
    go({}, 60);
    expect(v.over).toBe(false);
    const z = v.z;
    v.park = false;
    v.engine.start();
    go({ go: 1 }, 240);
    expect(v.z).toBeGreaterThan(z + 0.1);
  });
  it('ni l’engin ni son bras ne traversent un mur ; au-dessus, le bras passe', () => {
    for (const high of [1.5, 0.05]) {
      const s = site(),
        { v, go } = work('shovel', s);
      go({ stick: 1, boom: 0.5 }, 90);
      const a = v.arm!,
        wall = (x: number) => x > 6.32;
      v.solid = (x, _z, y) => wall(x) && y < 2 + high;
      go({ swing: -1 }, high > 1 ? 240 : 125);
      const far = Math.max(...[a.joints().wrist, a.joints().tip].map((p) => v.body.at(a.local(p))[0] / METRES));
      if (high > 1) expect(far).toBeLessThan(6.34);
      else expect(far).toBeGreaterThan(6.43);
    }
    const s = site(),
      { v } = work('truck', s);
    for (let i = 0; i < 600; i++) {
      v.step(s, { go: 1 }, DT, (_x, z) => z > 5.5);
      s.step(DT, 0);
    }
    expect(v.z).toBeGreaterThan(4.8);
    expect(v.z + v.spec.size[2] / 2 / METRES).toBeLessThan(5.56);
  });
  it('les passants sortent par le côté le plus proche', () => {
    const o = { x: 5, z: 5, a: Math.PI / 2, w: 0.15, l: 0.3 };
    const [x, z] = clear(o, 5.1, 5.05);
    expect(x).toBeCloseTo(5.1);
    expect(z).toBeCloseTo(5.2);
    expect(clear(o, 5.4, 5)).toEqual([5.4, 5]);
  });
  it('un arbre : l’engin lourd le brise, le tracteur ne fait que le plier', () => {
    const push = (mass: number, force: number) => {
      const s = site(),
        l = new Plants(s),
        t = l.add(6, 2, 5, 0.6, 0.12, true);
      let z = 4.5,
        v = 0.12;
      for (let i = 0; i < 400; i++) {
        l.step(DT, { x: 6, z, a: 0, v, half: 0.15, nose: 0.3, tail: 0.3, high: 0.9, mass });
        // What the trunk refuses, the machine does not cover.
        v = l.force > force ? 0 : 0.12;
        z += v * DT;
      }
      return t;
    };
    expect(push(17000, 120000).rooted).toBe(false);
    const bent = push(1500, 3000);
    expect(bent.rooted).toBe(true);
    expect(bent.lean).toBeGreaterThan(0);
  });
  it('la flèche ne traverse pas un tronc, et un arbre qui tombe s’arrête sur la cabine', () => {
    const s = site(),
      l = new Plants(s),
      t = l.add(6, s.y(6, 5), 5, 0.6, 0.12, true),
      still = { z: 5, a: 0, v: 0, half: 0.1, nose: 0.15, tail: 0.15, high: 0.9, mass: 17000 },
      y = s.y(6, 5);
    // The boom sweeps sideways, two metres up.
    let first = 0;
    for (let i = 0; i < 200 && t.rooted; i++) {
      const x = 5.7 + i * 0.002,
        up = y + 0.14;
      l.step(DT, {
        ...still,
        x: 5.2,
        limbs: [
          [x, up, 4.8],
          [x, up, 5.2],
        ],
      });
      if (t.lean && !first) first = x;
    }
    expect(first).toBeGreaterThan(5.96);
    expect(t.rooted).toBe(false);
    expect(Math.sin(t.a)).toBeGreaterThan(0.9);
    // It falls over a machine parked there: the trunk lies on the roof, and comes down once the machine has left.
    const under = { ...still, x: 6.3, roof: y + 0.2 };
    for (let i = 0; i < 400; i++) l.step(DT, under);
    expect(t.lean).toBeGreaterThan(0.3);
    expect(t.y + Math.cos(t.lean) * (0.2 / Math.sin(t.lean))).toBeGreaterThan(y + 0.17);
    const held = t.lean;
    for (let i = 0; i < 400; i++) l.step(DT, { ...under, x: 3 });
    expect(t.lean).toBeGreaterThan(held + 0.2);
  });
});
describe('commandes', () => {
  const SEATS: Seat[] = MACHINES.flatMap((kind) => [
    { kind, arming: false },
    { kind, arming: true },
    ...(kind === 'shovel' ? (Object.keys(GEARS) as Gear[]).map((gear) => ({ kind, arming: true, gear })) : []),
    ...(kind === 'tractor' ? (Object.keys(HITCHES) as Hitch[]).map((hitch) => ({ kind, arming: false, hitch })) : []),
  ]);
  it('jamais deux gestes sur la même touche, le même bouton ou le même pouce', () => {
    for (const s of SEATS)
      for (const sae of [false, true]) {
        const { levers, taps } = layout({ ...s, sae, over: true }),
          keys = [...levers.flatMap((v) => v.keys), ...taps.map((t) => t.key), 'KeyV', 'Space'],
          pads = [...levers.flatMap((v) => v.pad ?? []), ...taps.flatMap((t) => t.pad ?? [])],
          thumbs = levers.flatMap((v) => v.touch ?? []);
        for (const l of [keys, pads, thumbs]) expect(l.length, JSON.stringify(s)).toBe(new Set(l).size);
      }
  });
  it('clavier, manette et pouce donnent le même ordre', () => {
    const s: Seat = { kind: 'shovel', arming: true },
      none = () => 0;
    expect(orders(s, (c) => c === 'KeyS', null, none, none).stick).toBe(-1);
    expect(
      orders(
        s,
        () => false,
        null,
        (k) => (k === 'ly' ? -0.5 : 0),
        none,
      ).stick,
    ).toBe(-0.5);
    // Pushing the right stick lowers the boom, as in a real cab; SAE moves it to the other hand.
    const stick = (k: string) => ({ axis: (q: string) => (q === k ? 1 : 0), held: () => false });
    expect(orders(s, () => false, stick('ry'), none, none).boom).toBe(-1);
    expect(orders({ ...s, sae: true }, () => false, stick('ly'), none, none).boom).toBe(-1);
    for (const q of SEATS) expect(help(q, false).every(([k, t]) => k && t)).toBe(true);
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
    // Four seconds: about seventy kilometres an hour, as a good car does.
    expect(c.v * KMH).toBeGreaterThan(50);
    expect(c.v * KMH).toBeLessThan(85);
    expect(drive(new Car(0, 0, 0), town(), 90, { go: 0.6, turn: 1 }).x).toBeLessThan(-0.01);
    const stop = (grip: number) => {
      const k = new Car(0, 0, 0);
      k.v = 1;
      return drive(k, town({ grip }), 400, { brake: true }).z;
    };
    expect(stop(0.3)).toBeGreaterThan(stop(1) * 2);
  });
  it('sort de la route : plus lent. Contre un mur : arrêté et cabossé', () => {
    const off = drive(new Car(0, 0, 0), town({ paved: () => false }), 400, { go: 1 });
    expect(off.v * KMH).toBeLessThan(46);
    const c = drive(new Car(0, 0, 0), town({ solid: (_, z) => z > 3 }), 400, { go: 1 });
    expect(c.z).toBeLessThan(3);
    expect(c.body).toBeLessThan(100);
  });
  it('deux voitures ne se traversent pas, quel que soit leur angle, et on peut repartir', () => {
    for (const a of [0, 0.7, Math.PI / 2]) {
      const c = new Car(0, 0, 0),
        o = { x: 0.05, z: 1.2, a, long: 0.15, wide: 0.07 };
      for (let i = 0; i < 300; i++) c.step({ go: 1, turn: 0, brake: false }, town(), DT, [o]);
      // Nose to side or nose to tail: half a car, and what the other one shows.
      const room = c.long / 2 + Math.abs(Math.cos(a)) * o.long + Math.abs(Math.sin(a)) * o.wide;
      expect(c.z).toBeLessThan(o.z - room + 0.02);
      const z = c.z;
      for (let i = 0; i < 60; i++) c.step({ go: -1, turn: 0, brake: false }, town(), DT, [o]);
      expect(c.z).toBeLessThan(z - 0.02);
    }
  });
  it('à pied, on longe une voiture au lieu de la traverser, et celle qui arrive vous pousse', () => {
    const o = { x: 0.02, z: 0.5, a: Math.PI / 2, w: 0.07, l: 0.15 },
      w = new Walker(0, 0, 0);
    for (let i = 0; i < 300; i++) w.step({ go: 1, turn: 0, brake: false }, town({ bulks: [o] }), DT, 0);
    expect(w.z).toBeLessThan(o.z - o.w);
    const still = new Walker(0, 0.5, 0);
    still.step({ go: 0, turn: 0, brake: false }, town({ bulks: [o] }), DT, 0);
    expect(Math.abs(still.z - o.z)).toBeGreaterThan(o.w);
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
    // A brisk step: more than two metres in a second.
    expect(front.z * METRES).toBeGreaterThan(1.8);
    expect(back.z * METRES).toBeLessThan(-1);
    // Nobody walks backwards as fast as forwards.
    expect(-back.z).toBeLessThan(front.z);
    expect(right.x * METRES).toBeLessThan(-1.8);
    expect(Math.abs(right.z)).toBeLessThan(0.01);
    for (const w of [front, back, right]) expect(w.a).toBe(0);
  });
});

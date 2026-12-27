import { describe, expect, it } from 'vitest';
import { AIR, GUNS, Gun, KITS, lungs, STILL, sway } from '../src/drive/arsenal.ts';
import {
  blastAt,
  energy,
  fly,
  G,
  glide,
  LOADS,
  launch,
  M,
  type Meet,
  MISSILE,
  type Missile,
  speedOf,
  steer,
  strike,
  type Thrown,
  toss,
  type V3,
  worth,
  zoneOf,
} from '../src/drive/ballistics.ts';

const half = () => 0.5,
  play = (sec: number, f: (t: number, dt: number) => void, fps = 60) => {
    for (let i = 0; i < Math.round(sec * fps); i++) f(i / fps, 1 / fps);
  },
  /** Fires at a wall straight ahead, or at a slant (`angle` with the surface). */
  shoot = (load: keyof typeof LOADS, matter: Meet['matter'], deep: number, angle = Math.PI / 2) => {
    const r = launch([0, 0, 0], [0, 0, 1], LOADS[load]),
      fate = strike(r, { t: 0, matter, deep, n: [0, Math.cos(angle), -Math.sin(angle)] }, half);
    return { r, fate };
  };

describe('la balle en vol', () => {
  const at = (load: keyof typeof LOADS, metres: number, fps = 60) => {
    const r = launch([0, 0, 0], [0, 0, 1], LOADS[load]);
    let t = 0;
    while (r.far < metres && t < 5) {
      const { d, l } = glide(r, 1 / fps),
        k = Math.min(1, (metres - r.far) / (l / M));
      for (let i = 0; i < 3; i++) r.p[i] += d[i] * l * k;
      r.far += (l / M) * k;
      t += k / fps;
    }
    return { v: speedOf(r.v), drop: -r.p[1] / M, t };
  };
  it('perd de la vitesse dans l’air, moins si elle est lourde', () => {
    // Printed ballistic tables: about 790 m/s left at 100 m for 5.56, 770 for 7.62.
    expect(at('light', 100).v).toBeGreaterThan(750);
    expect(at('light', 100).v).toBeLessThan(820);
    const keep = (k: 'light' | 'full') => at(k, 300).v / LOADS[k].speed;
    expect(keep('full')).toBeGreaterThan(keep('light'));
  });
  it('met un temps à arriver et tombe pendant ce temps', () => {
    const { t, drop } = at('light', 300);
    expect(t).toBeGreaterThan(300 / 880);
    expect(t).toBeLessThan(0.5);
    expect(drop).toBeGreaterThan(0.45);
    expect(drop).toBeLessThan(0.9);
    expect(at('short', 50).drop).toBeGreaterThan(at('light', 50).drop * 4);
  });
  it('suit la même courbe à 20 comme à 144 images par seconde', () => {
    const a = at('light', 300, 20),
      b = at('light', 300, 144);
    expect(Math.abs(a.drop - b.drop)).toBeLessThan(0.05);
    // The last step is only partly flown: two per cent.
    expect(Math.abs(a.v - b.v)).toBeLessThan(18);
  });
});
describe('la balle contre la matière', () => {
  it('traverse une planche, pas un tronc ; un sac de sable ou une plaque d’acier l’arrête', () => {
    expect(shoot('light', 'wood', 0.04).fate).toBe('through');
    expect(shoot('light', 'wood', 0.9).fate).toBe('stop');
    expect(shoot('light', 'sand', 0.4).fate).toBe('stop');
    expect(shoot('light', 'steel', 0.012).fate).toBe('stop');
    expect(shoot('light', 'steel', 0.002).fate).toBe('through');
  });
  it('le 7,62 perce ce qui arrête le 5,56, le 9 mm ce que rien ne justifie', () => {
    const most = (k: keyof typeof LOADS) => {
      let d = 0.01;
      while (d < 3 && shoot(k, 'wood', d).fate === 'through') d += 0.01;
      return d;
    };
    expect(most('full')).toBeGreaterThan(most('light'));
    expect(most('light')).toBeGreaterThan(most('short'));
  });
  it('en traversant, elle perd exactement l’énergie que la matière lui prend', () => {
    const { r } = shoot('full', 'brick', 0.02),
      section = Math.PI * (LOADS.full.bore / 2) ** 2,
      left = energy(LOADS.full, LOADS.full.speed) - 1e9 * section * 0.02;
    expect(energy(LOADS.full, speedOf(r.v))).toBeCloseTo(left, -2);
  });
  it('ricoche en rasant la pierre, pas de face, et repart moins vite, vers le dehors', () => {
    const { r, fate } = shoot('light', 'stone', 0.5, 0.12);
    expect(fate).toBe('bounce');
    expect(speedOf(r.v)).toBeLessThan(880 * 0.8);
    expect(r.v[1] * Math.cos(0.12) - r.v[2] * Math.sin(0.12)).toBeGreaterThan(0);
    expect(shoot('light', 'stone', 0.5, 0.8).fate).toBe('stop');
    expect(shoot('light', 'straw', 5, 0.05).fate).not.toBe('bounce');
  });
  it('enchaîne une cloison et un mur dans le même instant, sans rien sauter', () => {
    const met: string[] = [],
      r = launch([0, 0, 0], [0, 0, 1], LOADS.full),
      trace = (o: V3, _: V3, far: number): Meet | null => {
        for (const [z, matter, deep] of [
          [0.4, 'wood', 0.03],
          [0.9, 'concrete', 0.3],
        ] as const)
          if (z > o[2] && z - o[2] <= far) return { t: z - o[2], matter, deep, n: [0, 0, -1] };
        return null;
      },
      alive = fly(r, 1 / 60, trace, (m, _, f) => met.push(`${m.matter}:${f}`), half);
    expect(met).toEqual(['wood:through', 'concrete:stop']);
    expect(alive).toBe(false);
    expect(r.p[2]).toBeCloseTo(0.9, 2);
  });
  it('une balle dans la tête vaut plus qu’une dans le bras', () => {
    const j = energy(LOADS.light, 850);
    expect(worth('head', j)).toBeGreaterThan(worth('chest', j));
    expect(worth('chest', j)).toBeGreaterThan(worth('limb', j));
    expect([zoneOf(0.93, 0, false), zoneOf(0.7, 0.1, false), zoneOf(0.2, 0, false)]).toEqual(['head', 'chest', 'limb']);
  });
});
describe('la grenade et le missile', () => {
  const floor = () => 0,
    none = () => null,
    throwIt = (fps: number, v: V3 = [0, 7, 12]) => {
      const g: Thrown = { p: [0, 1.6 * M, 0], v: [...v], fuse: 9, kind: 'nade', spin: 0, bounces: 0 };
      let rest = 0,
        first = 0;
      play(
        8,
        (t, dt) => {
          const e = toss(g, dt, floor, none);
          if (e === 'knock' && !first) first = g.p[2] / M;
          if (e === 'rest' && !rest) rest = t;
        },
        fps,
      );
      return { g, rest, first };
    };
  it('vole en cloche, rebondit, roule et s’arrête', () => {
    const { g, rest, first } = throwIt(60),
      t = (7 + Math.sqrt(49 + 2 * G * 1.6)) / G;
    expect(first).toBeCloseTo(12 * t, -1);
    expect(g.bounces).toBeGreaterThan(0);
    expect(g.p[2] / M).toBeGreaterThan(first);
    expect(g.p[2] / M).toBeLessThan(first + 9);
    expect(rest).toBeGreaterThan(t);
    expect(speedOf(g.v)).toBe(0);
  });
  it('tombe au même endroit quelle que soit la cadence des images', () => {
    expect(Math.abs(throwIt(20).first - throwIt(144).first)).toBeLessThan(0.7);
  });
  it('rebondit sur un mur au lieu de le traverser', () => {
    const g: Thrown = { p: [0, 1.6 * M, 0], v: [0, 4, 14], fuse: 9, kind: 'nade', spin: 0, bounces: 0 },
      wall = (o: V3, d: V3, l: number) =>
        d[2] > 0 && o[2] < 0.6 && o[2] + d[2] * l > 0.6 ? { t: (0.6 - o[2]) / d[2], n: [0, 0, -1] as V3 } : null;
    play(4, (_, dt) => {
      toss(g, dt, floor, wall);
      expect(g.p[2]).toBeLessThan(0.61);
    });
  });
  it('l’explosion s’affaiblit avec le carré de la distance', () => {
    expect(blastAt(0, 5)).toBe(1);
    expect(blastAt(20, 5) / blastAt(10, 5)).toBeCloseTo(0.25);
  });
  it('le missile guidé suit le viseur, dans la limite de ses gouvernes', () => {
    const m: Missile = { p: [0, 1.6 * M, 0], d: [0, 0, 1], v: MISSILE.soft, t: 0, far: 0 },
      eye: V3 = [0, 0.16, 0],
      look = (t: number): V3 => {
        const a = Math.min(0.12, t * 0.08);
        return [Math.sin(a), 0, Math.cos(a)];
      };
    let turned = 0,
      was: V3 = [...m.d];
    play(3, (t, dt) => {
      steer(m, eye, look(t), dt);
      for (let i = 0; i < 3; i++) m.p[i] += m.d[i] * m.v * dt * M;
      turned = Math.max(turned, Math.acos(Math.min(1, m.d[0] * was[0] + m.d[1] * was[1] + m.d[2] * was[2])) / dt);
      was = [...m.d];
    });
    expect(m.v).toBeGreaterThan(180);
    expect(turned).toBeLessThan(MISSILE.turn * 1.05);
    const l = look(3),
      along = m.p[0] * l[0] + m.p[2] * l[2],
      off = Math.hypot(m.p[0] - l[0] * along, m.p[1] - 0.16, m.p[2] - l[2] * along) / M;
    expect(along).toBeGreaterThan(20);
    expect(off).toBeLessThan(1.2);
  });
});
describe('l’arme', () => {
  const empty = (g: Gun, sec: number, h = STILL) => {
    let n = 0;
    play(sec, (_, dt) => {
      if (g.step(true, dt, h)) n++;
    });
    return n;
  };
  it('tire à sa cadence et vide son chargeur, sans se recharger toute seule', () => {
    const g = new Gun(GUNS.rifle);
    const first = empty(g, 1);
    expect(first).toBeGreaterThanOrEqual(12);
    expect(first).toBeLessThanOrEqual(14);
    expect(first + empty(g, 5)).toBe(30);
    expect(g.left).toBe(0);
    expect(g.loading).toBe(0);
  });
  it('coup par coup, une pression fait un coup ; en rafale courte, trois', () => {
    const g = new Gun(GUNS.rifle);
    g.mode = 'semi';
    expect(empty(g, 1)).toBe(1);
    g.mode = 'burst';
    g.step(false, 1 / 60);
    expect(empty(g, 1)).toBe(3);
  });
  it('garde la cartouche chambrée et range un chargeur entamé, qu’on retrouve en dernier', () => {
    const g = new Gun(GUNS.rifle);
    g.left = 12;
    g.reload();
    play(2.4, (_, dt) => g.step(false, dt));
    expect(g.left).toBe(31);
    expect(g.pouch).toContain(11);
    expect(g.stock).toBe(5 * 30 + 11);
    g.pouch = [11, 30];
    g.left = 0;
    g.step(false, 1 / 60);
    g.step(true, 1 / 60);
    const wait = g.loading;
    expect(wait).toBeGreaterThan(GUNS.rifle.reload[0]);
    play(3.2, (_, dt) => g.step(false, dt));
    expect(g.left).toBe(30);
  });
  it('sans chargeur en réserve, plus rien', () => {
    const g = new Gun(GUNS.rifle);
    g.pouch = [];
    g.left = 0;
    expect(g.reload()).toBe(false);
    expect(empty(g, 2)).toBe(0);
  });
  it('le recul lève le canon, moins couché et sur bipied, et l’épaule le ramène', () => {
    const rise = (h = STILL, k: keyof typeof GUNS = 'mg', fps = 60) => {
      const g = new Gun(GUNS[k]);
      let top = 0;
      play(
        1,
        (_, dt) => {
          g.step(true, dt, h);
          top = Math.max(top, g.rise + g.climb[1]);
        },
        fps,
      );
      play(1.5, (_, dt) => g.step(false, dt, h), fps);
      return { top, after: g.rise };
    };
    const up = rise({ ...STILL, aim: 1 });
    expect(up.top).toBeGreaterThan(0.02);
    expect(up.after).toBeLessThan(up.top * 0.05);
    expect(rise({ ...STILL, aim: 1, low: 2 }).top).toBeLessThan(up.top * 0.7);
    expect(rise({ ...STILL, aim: 1, low: 2, rest: true }).top).toBeLessThan(up.top * 0.35);
  });
  it('se disperse à la hanche, en marchant et sous la peur ; à peine en visant', () => {
    const g = new Gun(GUNS.rifle),
      hip = g.spread(STILL);
    expect(g.spread({ ...STILL, aim: 1 })).toBeLessThan(hip / 8);
    expect(g.spread({ ...STILL, pace: 2.7 })).toBeGreaterThan(hip * 1.5);
    expect(g.spread({ ...STILL, low: 1 })).toBeLessThan(hip);
    expect(g.spread({ ...STILL, aim: 1, stress: 1 })).toBeGreaterThan(g.spread({ ...STILL, aim: 1 }));
  });
  it('retenir son souffle calme la visée, pour quelques secondes', () => {
    const wide = (holding: boolean, breath = 1, rest = false) => {
      let q = 0;
      play(6, (t) => {
        const [x, y] = sway(t, { ...STILL, aim: 1, rest }, { breath, air: 3, holding }, 0);
        q = Math.max(q, Math.hypot(x, y));
      });
      return q;
    };
    expect(wide(true)).toBeLessThan(wide(false) * 0.7);
    expect(wide(false, 0.1)).toBeGreaterThan(wide(false) * 1.8);
    expect(wide(false, 1, true)).toBeLessThan(wide(false) * 0.3);
    const l = { breath: 1, air: AIR, holding: false };
    let held = 0;
    play(12, (_, dt) => {
      lungs(l, held < 90 * 60, dt);
      if (l.holding && held < AIR + 0.5) held += dt;
    });
    expect(held).toBeGreaterThan(4);
  });
  it('chaque rôle porte de vraies armes, et le mitrailleur le plus lourd paquetage de l’escouade', () => {
    for (const k of Object.values(KITS)) for (const g of k.guns) expect(GUNS[g].model).not.toBeNull();
    expect(KITS.gunner.load).toBeGreaterThan(KITS.rifleman.load);
  });
});

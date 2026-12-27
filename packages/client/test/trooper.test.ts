import { describe, expect, it } from 'vitest';
import { G, M } from '../src/drive/ballistics.ts';
import { grade, tidy } from '../src/drive/power.ts';
import {
  type Block,
  CLIMB,
  Copter,
  EYES,
  HULLS,
  Hull,
  hits,
  PACE,
  type Steps,
  stride,
  type Terrain,
  Trooper,
  WADE,
} from '../src/drive/trooper.ts';

const flat: Terrain = { y: () => 0.5, paved: () => false, solid: () => false, grip: 1 },
  still: Steps = { go: 0, side: 0, run: false, jump: false },
  /** Plays `sec` seconds at `fps`, and calls `f` with the time. */
  play = (sec: number, f: (t: number, dt: number) => void, fps = 60) => {
    for (let i = 0; i < Math.round(sec * fps); i++) f(i / fps, 1 / fps);
  },
  ramp = (slope: number, grip = 1): Terrain => ({ ...flat, y: (_, z) => 0.5 + z * slope, grip }),
  wall = (top: number, wide = 0.024): Block => ({ x: 0, y: 0.3, a: 0, long: 0.3, wide, foot: 0.5, top: 0.5 + top * M }),
  over = (...l: Block[]): Terrain => ({ ...flat, blocks: () => l });

describe('le soldat à pied', () => {
  const walk = (o: Partial<Steps>, low = 0, t = flat, load = 22, fps = 60) => {
    const s = new Trooper(0, 0, 0, load);
    s.low = low as 0;
    play(4, (_, dt) => s.step({ ...still, go: 1, ...o }, t, dt), fps);
    return s;
  };
  it('va au pas de course, sprinte, marche accroupi et rampe aux allures d’un homme chargé', () => {
    const v = (s: Trooper) => s.v / M;
    expect(v(walk({}))).toBeGreaterThan(2.3);
    expect(v(walk({}))).toBeLessThan(3);
    expect(v(walk({ run: true }))).toBeGreaterThan(5);
    expect(v(walk({ run: true }))).toBeLessThan(6.2);
    expect(v(walk({}, 1))).toBeCloseTo(PACE.walk[1], 0);
    expect(v(walk({}, 2))).toBeLessThan(0.5);
    expect(v(walk({ aim: true }))).toBeLessThan(1.4);
  });
  it('un paquetage plus lourd ralentit, essouffle plus vite et fait sauter moins haut', () => {
    const run = (load: number) => {
        const s = new Trooper(0, 0, 0, load);
        play(14, (_, dt) => s.step({ ...still, go: 1, run: true }, flat, dt));
        return s;
      },
      jump = (load: number) => {
        const s = new Trooper(0, 0, 0, load);
        let top = 0;
        play(1, (t, dt) => {
          s.step({ ...still, jump: t === 0 }, flat, dt);
          top = Math.max(top, s.y);
        });
        return (top - 0.5) / M;
      };
    expect(run(36).z).toBeLessThan(run(20).z * 0.92);
    expect(jump(36)).toBeLessThan(jump(20) * 0.85);
    expect(jump(20)).toBeGreaterThan(0.35);
    expect(jump(20)).toBeLessThan(0.5);
  });
  it('n’avance pas plus vite en diagonale, et la droite est à droite', () => {
    const s = walk({ side: 1 });
    expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(walk({}).z * 1.02);
    expect(s.x).toBeLessThan(0);
  });
  it('ne part ni ne s’arrête d’un coup : les bottes ont l’adhérence qu’elles ont', () => {
    const s = new Trooper(0, 0, 0);
    let v = 0;
    play(0.6, (_, dt) => {
      s.step({ ...still, go: 1, run: true }, flat, dt);
      expect((s.v / M - v) / dt).toBeLessThan(0.9 * G);
      v = s.v / M;
    });
    const ice = new Trooper(0, 0, 0),
      dry = new Trooper(0, 0, 0);
    for (const [k, grip] of [
      [ice, 0.3],
      [dry, 1],
    ] as [Trooper, number][]) {
      play(3, (_, dt) => k.step({ ...still, go: 1 }, flat, dt));
      const z = k.z;
      play(3, (_, dt) => k.step(still, { ...flat, grip }, dt));
      k.x = k.z - z;
    }
    expect(ice.x).toBeGreaterThan(dry.x * 2);
  });
  it('monte moins vite qu’il ne marche à plat, et s’y fatigue', () => {
    const up = walk({}, 0, ramp(0.35)),
      level = walk({});
    expect(up.z).toBeLessThan(level.z * 0.5);
    const long = (t: Terrain) => {
      const s = new Trooper(0, 0, 0);
      s.breath = 0.5;
      play(8, (_, dt) => s.step({ ...still, go: 1 }, t, dt));
      return s.breath;
    };
    expect(long(ramp(0.3))).toBeLessThan(long(flat));
  });
  it('tient sur une pente ordinaire et glisse sur une pente raide ou gelée', () => {
    const rest = (t: Terrain) => {
      const s = new Trooper(0, 5, 0);
      play(2, (_, dt) => s.step(still, t, dt));
      return 5 - s.z;
    };
    expect(rest(ramp(0.5))).toBeCloseTo(0, 3);
    expect(rest(ramp(1.3)) / M).toBeGreaterThan(3);
    expect(rest(ramp(0.5, 0.35))).toBeGreaterThan(0.1);
  });
  it('tombe à la vitesse de la pesanteur et s’en ressent', () => {
    const cliff: Terrain = { ...flat, y: (_, z) => (z < 0 ? 0.5 + 4 * M : 0.5) },
      s = new Trooper(0, -0.05, 0);
    let from = -1,
      time = 0;
    play(3, (t, dt) => {
      s.step({ ...still, go: 1 }, cliff, dt);
      if (from < 0 && s.aloft) from = t;
      if (from >= 0 && s.thud && !time) time = t - from;
    });
    // Four metres: the square root of 2h/g, and the speed that goes with it.
    expect(time).toBeCloseTo(Math.sqrt(8 / G), 1);
    expect(s.thud).toBeCloseTo(Math.sqrt(2 * G * 4), 0);
    expect(s.lame).toBeGreaterThan(0);
  });
  it('un saut et une course donnent le même résultat à 20, 60 et 144 images par seconde', () => {
    const at = (fps: number) => {
      const s = new Trooper(0, 0, 0);
      let top = 0;
      play(
        3,
        (t, dt) => {
          s.step({ ...still, go: 1, run: true, jump: t === 1 }, flat, dt);
          top = Math.max(top, s.y);
        },
        fps,
      );
      return [s.z, top];
    };
    const [z, top] = at(60);
    for (const fps of [20, 144]) {
      expect(Math.abs(at(fps)[0] - z)).toBeLessThan(z * 0.03);
      expect(Math.abs(at(fps)[1] - top)).toBeLessThan(0.011);
    }
  });
  it('longe un mur au lieu de s’y coller, et n’entre jamais dedans', () => {
    const s = new Trooper(0, 0, 0.6);
    play(3, (_, dt) => {
      s.step({ ...still, go: 1 }, { ...flat, solid: (_x, z) => z > 0.2 }, dt);
      expect(s.z).toBeLessThan(0.2);
    });
    expect(s.x).toBeGreaterThan(0.3);
  });
  it('enjambe un muret, grimpe sur un plus haut, renonce devant un mur', () => {
    const climb = (h: number, wide?: number) => {
      const s = new Trooper(0, 0, 0),
        t = over(wall(h, wide));
      let top = 0;
      play(5, (k, dt) => {
        s.step({ ...still, go: k < 3 ? 1 : 0, jump: k > 1.5 && k < 1.52 }, t, dt);
        top = Math.max(top, (s.y - 0.5) / M);
      });
      return { s, top };
    };
    const low = climb(1);
    expect(low.s.z).toBeGreaterThan(0.34);
    expect(low.s.y).toBeCloseTo(0.5, 3);
    expect(low.top).toBeGreaterThan(0.95);
    // A wall two metres thick: up, then on it.
    const high = new Trooper(0, 0, 0),
      thick = over(wall(1.7, 0.2));
    play(5, (k, dt) => high.step({ ...still, go: k < 1 ? 1 : 0, jump: k > 1.5 && k < 1.52 }, thick, dt));
    expect(high.y).toBeCloseTo(0.5 + 1.7 * M, 2);
    expect(climb(CLIMB.top + 0.4).s.z).toBeLessThan(0.28);
  });
  it('une marche basse se prend sans y penser, un muret arrête', () => {
    const go = (h: number) => {
      const s = new Trooper(0, 0, 0);
      play(3, (_, dt) => s.step({ ...still, go: 1 }, over(wall(h)), dt));
      return s.z;
    };
    expect(go(0.25)).toBeGreaterThan(0.5);
    expect(go(0.8)).toBeLessThan(0.28);
  });
  it('patauge, ralentit, puis refuse l’eau profonde', () => {
    const sea: Terrain = { ...flat, deep: (_x, z) => Math.max(0, z * 1.2) },
      s = new Trooper(0, 0, 0);
    play(20, (_, dt) => s.step({ ...still, go: 1 }, sea, dt));
    expect(s.wet).toBeLessThanOrEqual(WADE.stop);
    expect(s.wet).toBeGreaterThan(WADE.stop * 0.8);
    expect(s.barred).toBeGreaterThan(0);
  });
  it('s’essouffle au sprint en une vingtaine de secondes, puis récupère', () => {
    const s = new Trooper(0, 0, 0);
    let out = 0;
    play(40, (t, dt) => {
      s.step({ ...still, go: 1, run: true }, flat, dt);
      if (s.breath < 0.05 && !out) out = t;
    });
    expect(out).toBeGreaterThan(9);
    expect(out).toBeLessThan(30);
    play(25, (_, dt) => s.step(still, flat, dt));
    expect(s.breath).toBeGreaterThan(0.95);
  });
  it('baisse les yeux en se couchant et met le temps de se relever', () => {
    const s = new Trooper(0, 0, 0);
    s.lie();
    play(2, (_, dt) => s.step(still, flat, dt));
    expect(s.eye).toBeCloseTo(EYES[2], 2);
    s.rise();
    s.moving = 0;
    s.rise();
    expect(s.low).toBe(0);
    let t = 0;
    play(3, (k, dt) => {
      s.step(still, flat, dt);
      if (s.eye > EYES[0] * 0.95 && !t) t = k;
    });
    expect(t).toBeGreaterThan(0.25);
  });
  it('se penche hors d’un angle, sauf contre un mur', () => {
    const s = new Trooper(0, 0, 0);
    play(1, (_, dt) => s.step({ ...still, lean: 1 }, flat, dt));
    expect(s.lean).toBeGreaterThan(0.95);
    const t = new Trooper(0, 0, 0);
    play(1, (_, dt) => t.step({ ...still, lean: 1 }, { ...flat, solid: (x) => x < -0.03 }, dt));
    expect(t.lean).toBeCloseTo(0, 3);
  });
  it('la phase du pas suit le chemin parcouru : pas de pieds qui glissent', () => {
    const s = walk({}),
      z = s.z,
      p = s.p;
    play(2, (_, dt) => s.step({ ...still, go: 1 }, flat, dt));
    const steps = (s.p - p) / Math.PI;
    expect((s.z - z) / M / steps).toBeCloseTo(stride(s.v / M), 2);
  });
  it('une ligne de tir touche un corps, pas à côté ni derrière', () => {
    expect(hits([0, 0.15, 0], [0, 0, 1], 0, 0, 2, 0.2, 0.04)).toBeCloseTo(2);
    expect(hits([0, 0.15, 0], [0, 0, 1], 0.1, 0, 2, 0.2, 0.04)).toBe(Infinity);
    expect(hits([0, 0.15, 0], [0, 0, 1], 0, 0, -2, 0.2, 0.04)).toBe(Infinity);
    expect(hits([0, 0.3, 0], [0, 0, 1], 0, 0, 2, 0.2, 0.04)).toBe(Infinity);
  });
});
describe('les blindés', () => {
  const spec = { ...HULLS.tank, long: 0.26, wide: 0.14 },
    hull = () => new Hull(0, 0, 0, spec),
    drive = (
      sec: number,
      o: { go?: number; turn?: number; brake?: boolean; worn?: number; t?: Terrain; fps?: number },
    ) => {
      const h = hull();
      play(sec, (_, dt) => h.step({ go: 1, turn: 0, ...o }, 0, 0, o.worn ?? 0, o.t ?? flat, dt), o.fps);
      return h;
    };
  it('met le temps qu’il faut à lancer cinquante tonnes, plus vite sur route', () => {
    const v = (h: Hull) => h.v / M;
    expect(v(drive(1, {}))).toBeLessThan(5);
    expect(v(drive(20, {}))).toBeGreaterThan(9);
    expect(v(drive(20, {}))).toBeLessThan(13);
    expect(v(drive(30, { t: { ...flat, paved: () => true } }))).toBeGreaterThan(14);
    expect(v(drive(20, { go: -1 }))).toBeGreaterThan(-6);
  });
  it('freine sur la distance que permet l’adhérence', () => {
    const h = drive(20, {}),
      v = h.v / M,
      z = h.z;
    play(6, (_, dt) => h.step({ go: 0, turn: 0, brake: true }, 0, 0, 0, flat, dt));
    expect(h.v).toBe(0);
    const d = (h.z - z) / M;
    expect(d).toBeGreaterThan((v * v) / (2 * 0.8 * G));
    expect(d).toBeLessThan((v * v) / (2 * 0.25 * G));
  });
  it('monte lentement une forte pente, et n’en grimpe pas une trop raide', () => {
    expect(drive(10, { t: ramp(0.3) }).z).toBeLessThan(drive(10, {}).z * 0.8);
    expect(drive(10, { t: ramp(1.1) }).z).toBeLessThan(0.3);
  });
  it('tourne sur place, moins court à pleine vitesse', () => {
    const spin = drive(4, { go: 0, turn: 1 });
    expect(Math.hypot(spin.x, spin.z)).toBeLessThan(0.05);
    expect(spin.a).toBeLessThan(-2);
    const fast = drive(20, {}),
      a = fast.a;
    play(2, (_, dt) => fast.step({ go: 1, turn: 1 }, 0, 0, 0, flat, dt));
    expect(Math.abs(fast.a - a)).toBeLessThan(1.1);
  });
  it('la tourelle s’élance, s’arrête sur la cible, et ne bouge pas quand la caisse tourne', () => {
    const h = hull();
    play(0.2, (_, dt) => h.step({ go: 0, turn: 0 }, 1.5, 0.2, 0, flat, dt));
    expect(h.top).toBeLessThan(0.2 * spec.swing);
    let most = 0;
    play(4, (_, dt) => {
      h.step({ go: 0, turn: 0 }, 1.5, 0.2, 0, flat, dt);
      most = Math.max(most, h.top);
    });
    expect(h.top).toBeCloseTo(1.5, 2);
    expect(most).toBeLessThan(1.53);
    expect(h.lift).toBeCloseTo(0.2, 2);
    play(2, (_, dt) => h.step({ go: 0, turn: 0.4 }, 1.5, 0.2, 0, flat, dt));
    expect(h.top).toBeCloseTo(1.5, 1);
  });
  it('le recul secoue la caisse, qui retrouve son calme en deux secondes', () => {
    const h = hull();
    play(1, (_, dt) => h.step({ go: 0, turn: 0 }, 0, 0, 0, flat, dt));
    h.recoil(24e3);
    let most = 0;
    play(0.5, (_, dt) => {
      h.step({ go: 0, turn: 0 }, 0, 0, 0, flat, dt);
      most = Math.min(most, h.pitch);
    });
    expect(most).toBeLessThan(-0.012);
    expect(most).toBeGreaterThan(-0.15);
    play(2.5, (_, dt) => h.step({ go: 0, turn: 0 }, 0, 0, 0, flat, dt));
    expect(Math.abs(h.pitch)).toBeLessThan(0.002);
  });
  it('touché, il ralentit ; sa chenille cassée le tire de côté', () => {
    expect(drive(6, { worn: 0.5 }).z).toBeLessThan(drive(6, {}).z);
    expect(drive(6, { worn: 0.9 }).z).toBeLessThan(drive(6, { worn: 0.5 }).z);
    expect(Math.abs(drive(6, { worn: 0.9 }).a)).toBeGreaterThan(0.05);
    expect(drive(6, {}).a).toBeCloseTo(0, 6);
  });
  it('reste stable et fidèle à 20 comme à 144 images par seconde', () => {
    const bumpy: Terrain = { ...flat, y: (x, z) => 0.5 + Math.sin(x * 9) * 0.02 + Math.sin(z * 11) * 0.02 },
      z = drive(5, { t: bumpy }).z;
    for (const fps of [20, 144]) {
      const h = drive(5, { t: bumpy, fps });
      expect(Math.abs(h.z - z)).toBeLessThan(z * 0.05);
      expect(Math.abs(h.pitch)).toBeLessThan(0.4);
    }
  });
});
describe('l’hélicoptère', () => {
  it('accélère de g fois son inclinaison, et ne traverse pas le sol', () => {
    const c = new Copter(50, 3, 50, 0);
    play(3, (_, dt) => c.step({ go: 1, side: 0, lift: 0 }, 0, () => 0, dt));
    expect(c.pitch).toBeGreaterThan(0.3);
    const z = (c.z - 50) / M;
    expect(z).toBeGreaterThan(6);
    expect(z).toBeLessThan(0.5 * G * Math.tan(0.36) * 9);
    play(12, (_, dt) => c.step({ go: 0, side: 0, lift: 0 }, 0, () => 0, dt));
    expect(Math.hypot(c.vx, c.vz) / M).toBeLessThan(2);
    play(10, (_, dt) => c.step({ go: 0, side: 0, lift: -1 }, 0, () => 0.4, dt));
    expect(c.y).toBeGreaterThan(0.4);
    expect(c.y).toBeLessThan(0.44);
  });
});
describe('la puissance de la machine', () => {
  it('sans carte graphique, on prévient', () => {
    expect(grade('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 5, false)).toBe(0);
    expect(grade('Mesa llvmpipe (LLVM 15)', 5, false)).toBe(0);
    expect(grade('NVIDIA GeForce RTX 3060', 400, false)).toBe(0);
  });
  it('un vieux circuit reste léger, un téléphone ne va pas au maximum', () => {
    expect(grade('Intel(R) UHD Graphics 620', 12, false)).toBe(1);
    expect(grade('NVIDIA GeForce RTX 3060', 6, false)).toBe(3);
    expect(grade('Adreno (TM) 740', 9, true)).toBe(2);
  });
  it('montre un nom lisible', () => {
    expect(tidy('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(
      'NVIDIA GeForce RTX 3060',
    );
  });
});

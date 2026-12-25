/**
 * Weapons and what a soldier carries, from the trigger to the last magazine: rates, weights and powders of ordinary
 * service weapons. Recoil is a push the shooter fights, sway comes from lungs, tiredness and fear. Pure calculation.
 */
import { LOADS, type Load } from './ballistics.ts';

const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b)),
  ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
export type Mode = 'auto' | 'burst' | 'semi';
export const MODES: Record<Mode, string> = { auto: 'Rafale', burst: 'Trois coups', semi: 'Coup par coup' };
export type Shell = 'arrow' | 'blast' | 'lob' | 'missile';
export type Model = 'rifle' | 'carbine' | 'mg' | 'marksman' | 'pistol' | 'tube';
export interface GunSpec {
  name: string;
  /** What is held in the hands, null for what a vehicle carries. */
  model: Model | null;
  clip: number;
  /** Full magazines, that of the weapon included. */
  mags: number;
  /** Seconds between two rounds. */
  gap: number;
  /** Seconds to change the magazine: a round still in the chamber, then an empty weapon to be cocked again. */
  reload: [number, number];
  modes: Mode[];
  /** Scatter of the barrel itself, then what holding it from the hip adds, in radians. */
  loose: number;
  hip: number;
  /** Rise and sideways walk of each round, in radians, before the shooter fights it. */
  kick: [number, number];
  /** Kilograms, and seconds to bring it to the eye. */
  weight: number;
  raise: number;
  /** Bullets; null for shells and missiles. */
  load: Load | null;
  shell?: Shell;
  /** Muzzle speed of shells, m/s. */
  speed?: number;
  /** Angle of view with the eye on the sights, in degrees; `scope`: a real one, that fills the eye. */
  view: number;
  scope?: boolean;
  /** One round in so many leaves a trail of light, 0 for none. */
  tracer: number;
  bipod?: boolean;
}
export const GUNS = {
  rifle: {
    name: 'Fusil d’assaut 5,56',
    model: 'rifle',
    clip: 30,
    mags: 7,
    gap: 60 / 800,
    reload: [2.2, 2.9],
    modes: ['auto', 'burst', 'semi'],
    loose: 0.0005,
    hip: 0.016,
    kick: [0.0088, 0.0036],
    weight: 3.9,
    raise: 0.24,
    load: LOADS.light,
    view: 40,
    tracer: 0,
  },
  carbine: {
    name: 'Carabine 5,56',
    model: 'carbine',
    clip: 30,
    mags: 6,
    gap: 60 / 780,
    reload: [2, 2.7],
    modes: ['auto', 'semi'],
    loose: 0.0008,
    hip: 0.014,
    kick: [0.0096, 0.0044],
    weight: 3.2,
    raise: 0.2,
    load: { ...LOADS.light, speed: 790 },
    view: 42,
    tracer: 0,
  },
  mg: {
    name: 'Mitrailleuse 7,62',
    model: 'mg',
    clip: 100,
    mags: 5,
    gap: 60 / 750,
    reload: [6.4, 7.4],
    modes: ['auto'],
    loose: 0.0013,
    hip: 0.03,
    kick: [0.0125, 0.0066],
    weight: 9.2,
    raise: 0.46,
    load: LOADS.full,
    view: 44,
    tracer: 5,
    bipod: true,
  },
  marksman: {
    name: 'Fusil de précision 7,62',
    model: 'marksman',
    clip: 10,
    mags: 6,
    gap: 0.24,
    reload: [2.5, 3.3],
    modes: ['semi'],
    loose: 0.00018,
    hip: 0.03,
    kick: [0.024, 0.005],
    weight: 5.6,
    raise: 0.36,
    load: LOADS.match,
    view: 9.5,
    scope: true,
    tracer: 0,
    bipod: true,
  },
  pistol: {
    name: 'Pistolet 9 mm',
    model: 'pistol',
    clip: 17,
    mags: 3,
    gap: 0.13,
    reload: [1.5, 2],
    modes: ['semi'],
    loose: 0.0024,
    hip: 0.014,
    kick: [0.02, 0.006],
    weight: 0.95,
    raise: 0.15,
    load: LOADS.short,
    view: 50,
    tracer: 0,
  },
  tube: {
    name: 'Missile filoguidé',
    model: 'tube',
    clip: 1,
    mags: 5,
    gap: 0.6,
    reload: [5.4, 5.4],
    modes: ['semi'],
    loose: 0.001,
    hip: 0.01,
    kick: [0.012, 0.006],
    weight: 13,
    raise: 0.5,
    load: null,
    shell: 'missile',
    speed: 18,
    view: 17,
    scope: true,
    tracer: 0,
  },
  cannon: {
    name: 'Canon de 120, flèche',
    model: null,
    clip: 1,
    mags: 22,
    gap: 0.3,
    reload: [4.6, 4.6],
    modes: ['semi'],
    loose: 0.0004,
    hip: 0,
    kick: [0.004, 0],
    weight: 0,
    raise: 0.3,
    load: null,
    shell: 'arrow',
    speed: 1650,
    view: 13,
    scope: true,
    tracer: 1,
  },
  shell: {
    name: 'Canon de 120, explosif',
    model: null,
    clip: 1,
    mags: 18,
    gap: 0.3,
    reload: [4.6, 4.6],
    modes: ['semi'],
    loose: 0.0007,
    hip: 0,
    kick: [0.004, 0],
    weight: 0,
    raise: 0.3,
    load: null,
    shell: 'blast',
    speed: 900,
    view: 13,
    scope: true,
    tracer: 1,
  },
  coax: {
    name: 'Mitrailleuse coaxiale',
    model: null,
    clip: 200,
    mags: 6,
    gap: 60 / 700,
    reload: [7, 7],
    modes: ['auto'],
    loose: 0.0016,
    hip: 0,
    kick: [0.0008, 0.0004],
    weight: 0,
    raise: 0.3,
    load: LOADS.full,
    view: 13,
    scope: true,
    tracer: 5,
  },
  howitzer: {
    name: 'Obusier de 155, charge réduite',
    model: null,
    clip: 1,
    mags: 24,
    gap: 0.3,
    reload: [6.8, 6.8],
    modes: ['semi'],
    loose: 0.004,
    hip: 0,
    kick: [0.006, 0],
    weight: 0,
    raise: 0.4,
    load: null,
    shell: 'lob',
    speed: 62,
    view: 24,
    scope: true,
    tracer: 1,
  },
  twin: {
    name: 'Bitube antiaérien',
    model: null,
    clip: 80,
    mags: 6,
    gap: 60 / 850,
    reload: [4.5, 4.5],
    modes: ['auto'],
    loose: 0.0035,
    hip: 0,
    kick: [0.001, 0.0006],
    weight: 0,
    raise: 0.3,
    load: LOADS.heavy,
    view: 20,
    scope: true,
    tracer: 3,
  },
  pods: {
    name: 'Mitrailleuse de nez',
    model: null,
    clip: 120,
    mags: 5,
    gap: 60 / 650,
    reload: [4, 4],
    modes: ['auto'],
    loose: 0.005,
    hip: 0,
    kick: [0.0006, 0.0006],
    weight: 0,
    raise: 0.3,
    load: LOADS.heavy,
    view: 26,
    tracer: 3,
  },
} satisfies Record<string, GunSpec>;
export type GunKey = keyof typeof GUNS;

/** What the shooter's body does to the weapon. */
export interface Hold {
  /** 1 with the eye on the sights. */
  aim: number;
  /** Speed on foot, m/s. */
  pace: number;
  low: 0 | 1 | 2;
  /** Weapon laid on its bipod or on a wall. */
  rest: boolean;
  aloft: boolean;
  /** Fear, 0 to 1. */
  stress: number;
}
export const STILL: Hold = { aim: 0, pace: 0, low: 0, rest: false, aloft: false, stress: 0 };
const POSTURE = [1, 0.78, 0.52];
export type Phase = 'ready' | 'out' | 'in' | 'cock' | 'draw';
export class Gun {
  left: number;
  /** Magazines in the pouches, by what is left in each. The best one goes in first. */
  pouch: number[];
  mode: Mode;
  /** Seconds before the next round. */
  wait = 0;
  /** Seconds of reloading left, 0 when ready. */
  loading = 0;
  private full = 1;
  private empty = false;
  heat = 0;
  /** 1 at the moment of a shot, 0 a little later. */
  jolt = 0;
  /** Rounds of this burst. */
  row = 0;
  /** Seconds before the weapon is in the hands. */
  drawing = 0;
  private held = false;
  private burst = 0;
  private count = 0;
  /** Shots not yet fought by the shoulder: angular speeds, rad/s. */
  private push = { up: 0, side: 0 };
  /** Barrel above and beside the line held by the shooter, in radians. */
  rise = 0;
  drift = 0;
  /** What the shooter has to bring back by hand, to the side and up: taken by whoever holds the weapon. */
  climb: [number, number] = [0, 0];
  constructor(readonly spec: GunSpec) {
    this.left = spec.clip;
    this.mode = spec.modes[0];
    this.pouch = Array.from({ length: spec.mags - 1 }, () => spec.clip);
  }
  get stock() {
    return this.pouch.reduce((s, n) => s + n, 0);
  }
  /** Where the hands are in the change of magazine. */
  get phase(): Phase {
    if (this.drawing) return 'draw';
    if (!this.loading) return 'ready';
    const k = this.done;
    return k < 0.36 ? 'out' : k < (this.empty ? 0.72 : 0.86) ? 'in' : 'cock';
  }
  /** 0 to 1 while reloading. */
  get done() {
    return this.loading ? 1 - this.loading / this.full : 0;
  }
  /** Radius of the cone the next round falls in. */
  spread(h: Hold) {
    const s = this.spec,
      p = h.rest ? 0.3 : POSTURE[h.low],
      move = Math.min(1.6, h.pace / 2.4);
    return (
      s.loose * (1 + this.heat * 1.4) +
      s.hip * (1 - h.aim) ** 1.5 * p * (0.7 + move * 1.5 + Math.min(1, this.row / 9)) +
      h.aim * (move * 0.012 + h.stress * 0.0016) +
      (h.aloft ? 0.05 : 0)
    );
  }
  reload(): boolean {
    if (this.loading || this.drawing || this.left >= this.spec.clip || !this.pouch.length) return false;
    this.empty = !this.left;
    this.full = this.loading = this.spec.reload[this.empty ? 1 : 0];
    this.burst = 0;
    return true;
  }
  /** Interrupted by a sprint, a fall or another weapon: the magazine is still in the pouch. */
  drop() {
    if (this.loading && this.done < 0.86) this.loading = 0;
  }
  draw() {
    this.drawing = 0.35 + Math.min(0.75, this.spec.weight * 0.055);
    this.drop();
  }
  next(): Mode {
    const l = this.spec.modes;
    return (this.mode = l[(l.indexOf(this.mode) + 1) % l.length]);
  }
  /** True when a round leaves the barrel. */
  step(trigger: boolean, dt: number, h: Hold = STILL): boolean {
    this.wait = Math.max(0, this.wait - dt);
    this.heat = Math.max(0, this.heat - dt * 0.045);
    this.jolt = Math.max(0, this.jolt - dt * 9);
    this.settle(dt, h);
    const press = trigger && !this.held;
    this.held = trigger;
    if (!trigger) this.row = 0;
    if (this.drawing) {
      this.drawing = Math.max(0, this.drawing - dt);
      return false;
    }
    if (this.loading) {
      this.loading = Math.max(0, this.loading - dt);
      if (!this.loading) {
        // The round already in the chamber stays there; a magazine with something left goes back to the pouch.
        this.pouch.sort((a, b) => b - a);
        const m = this.pouch.shift() ?? 0,
          belt = this.spec.clip === 1 || this.spec.model === 'mg' || !this.spec.model;
        if (this.left > 1 && !belt) this.pouch.push(this.left - 1);
        this.left = m + (this.left && !belt ? 1 : 0);
        this.empty = false;
      }
      return false;
    }
    if (press && this.mode === 'burst') this.burst = 3;
    if (!trigger) this.burst = 0;
    const go = this.mode === 'auto' ? trigger : this.mode === 'burst' ? this.burst > 0 : press;
    if (!this.left) {
      if (press) this.reload();
      return false;
    }
    if (!go || this.wait > 0) return false;
    this.left--;
    this.burst = Math.max(0, this.burst - 1);
    this.wait = this.spec.gap;
    this.heat = Math.min(1, this.heat + 0.0045);
    this.jolt = 1;
    this.row++;
    this.count++;
    this.shove(h);
    if (!this.left && this.spec.clip === 1) this.reload();
    return true;
  }
  get tracer() {
    return this.spec.tracer > 0 && this.count % this.spec.tracer === 0;
  }
  /** The first rounds climb, then the barrel walks to one side and the other: always the same way for a weapon. */
  private shove(h: Hold) {
    const [up, side] = this.spec.kick,
      // Body behind the weapon, elbows on the ground, or nothing but arms.
      firm = (h.rest ? 0.26 : [1, 0.8, 0.55][h.low]) * (h.aim > 0.5 ? 1 : 1.25) * (h.aloft ? 1.6 : 1),
      n = this.row,
      walk = Math.sin(n * 0.83 + 0.4) * 0.75 + Math.sin(n * 0.31 + 1.1) * 0.6;
    this.push.up += up * firm * (n < 4 ? 1.15 : n < 12 ? 0.85 : 0.6) * RATE;
    this.push.side += side * firm * walk * (0.5 + Math.min(1, n / 6)) * RATE;
  }
  /** The weapon goes up by itself; the shoulder brings back most of it, not all. */
  private settle(dt: number, h: Hold) {
    const k = Math.exp(-dt * RATE);
    // Distance covered by a speed that dies away: the same whatever the step.
    const u = (this.push.up * (1 - k)) / RATE,
      s = (this.push.side * (1 - k)) / RATE;
    this.rise += u * 0.7;
    this.drift += s * 0.7;
    this.climb[0] += s * 0.3;
    this.climb[1] += u * 0.3;
    this.push.up *= k;
    this.push.side *= k;
    const back = ease(dt, (this.row ? 2.4 : 7) * (h.rest ? 1.5 : 1));
    this.rise -= this.rise * back;
    this.drift -= this.drift * back;
  }
}
/** How fast the push of a round is spent, per second. */
const RATE = 26;

// --- Breathing ---
export interface Lungs {
  /** 0: exhausted, 1: rested. */
  breath: number;
  /** Seconds of held breath left. */
  air: number;
  holding: boolean;
}
/** Longest breath a rested shooter holds. */
export const AIR = 5;
export function lungs(l: Lungs, want: boolean, dt: number) {
  // Once empty, the lungs want more than a sip before they stop again.
  l.holding = want && l.air > (l.holding ? 0 : 1.2) && l.breath > 0.12;
  l.air = clamp(l.air + (l.holding ? -dt * (1.6 - l.breath * 0.6) : dt * 0.9), 0, AIR);
}
/** Where the barrel wanders while one aims, in radians: chest, pulse and shaking hands. */
export function sway(t: number, h: Hold, l: Lungs, hurt: number): [number, number] {
  const tired = 1 - l.breath,
    calm = (h.rest ? 0.14 : [1, 0.62, 0.34][h.low]) * (1 + h.stress * 1.4 + hurt * 1.2),
    chest = (l.holding ? 0.1 : 1) * (0.0021 + tired * 0.0062),
    rate = 1.5 + tired * 2.6,
    shake = 0.00055 * (1 + tired * 1.6 + h.stress * 2 + (l.air < 0.8 ? 1.8 : 0));
  return [
    calm *
      (Math.sin(t * rate * 0.5 + 1.3) * chest * 0.55 +
        shake * (Math.sin(t * 7.3) + Math.sin(t * 11.9 + 2) * 0.6 + Math.sin(t * 3.1) * 0.9)),
    calm *
      (Math.sin(t * rate) * chest +
        shake * (Math.sin(t * 8.7 + 1) + Math.sin(t * 13.1) * 0.5) +
        // The heart lifts the barrel a hair, twice a second when it races.
        Math.max(0, Math.sin(t * (6.4 + tired * 5))) ** 6 * 0.0004 * (1 + tired * 2)),
  ];
}

// --- Kits ---
export type Kit = 'rifleman' | 'gunner' | 'marksman' | 'medic' | 'antitank' | 'engineer';
export interface KitSpec {
  name: string;
  desc: string;
  guns: [GunKey, GunKey];
  nades: number;
  fogs: number;
  /** Dressings, and seconds to put one on. */
  aid: number;
  dress: number;
  /** Everything on the back, weapon included, in kilograms. */
  load: number;
}
export const KITS: Record<Kit, KitSpec> = {
  rifleman: {
    name: 'Voltigeur',
    desc: 'Fusil d’assaut, quatre grenades. Le plus polyvalent.',
    guns: ['rifle', 'pistol'],
    nades: 4,
    fogs: 2,
    aid: 2,
    dress: 4,
    load: 24,
  },
  gunner: {
    name: 'Mitrailleur',
    desc: 'Cent cartouches par bande : cloue l’ennemi au sol. Lourd, à poser sur son bipied.',
    guns: ['mg', 'pistol'],
    nades: 1,
    fogs: 1,
    aid: 2,
    dress: 4,
    load: 35,
  },
  marksman: {
    name: 'Tireur de précision',
    desc: 'Lunette et cartouches de match : une balle, une cible. Retenez votre souffle.',
    guns: ['marksman', 'pistol'],
    nades: 1,
    fogs: 2,
    aid: 2,
    dress: 4,
    load: 23,
  },
  medic: {
    name: 'Infirmier',
    desc: 'Carabine légère, six pansements posés deux fois plus vite.',
    guns: ['carbine', 'pistol'],
    nades: 1,
    fogs: 4,
    aid: 6,
    dress: 2,
    load: 25,
  },
  antitank: {
    name: 'Tireur antichar',
    desc: 'Missile guidé : gardez la cible dans le viseur jusqu’à l’impact.',
    guns: ['tube', 'carbine'],
    nades: 1,
    fogs: 2,
    aid: 2,
    dress: 4,
    load: 36,
  },
  engineer: {
    name: 'Sapeur',
    desc: 'Carabine, grenades en nombre, et une pelle : dresse un muret de sacs de sable.',
    guns: ['carbine', 'pistol'],
    nades: 5,
    fogs: 3,
    aid: 2,
    dress: 4,
    load: 29,
  },
};
/** Who the player can be in each unit that walks. */
export const ROLES: Record<string, Kit[]> = {
  inf: ['rifleman', 'gunner', 'marksman', 'medic'],
  rocket: ['antitank'],
  eng: ['engineer'],
};
/** Weapons of each vehicle, main one first. */
export const TURRETS: Record<string, GunKey[]> = {
  tank: ['cannon', 'shell', 'coax'],
  heavy: ['cannon', 'shell', 'coax'],
  art: ['howitzer'],
  aa: ['twin'],
  heli: ['pods'],
};

/** Figures of the machines, close to those of real ones. Metres, kilos, kilowatts. All face +z, their left is +x. */
import type { BoxSpec, EngineSpec, Ram } from './engine.ts';

export type Machine =
  | 'shovel'
  | 'dozer'
  | 'wheeler'
  | 'loader'
  | 'truck'
  | 'tractor'
  | 'roller'
  | 'grader'
  | 'crane'
  | 'paver'
  | 'marker'
  | 'poler';
export const MACHINES: Machine[] = [
  'shovel',
  'dozer',
  'wheeler',
  'loader',
  'truck',
  'tractor',
  'roller',
  'grader',
  'crane',
  'paver',
  'marker',
  'poler',
];

export interface WheelSpec {
  /** Half track, place along the machine, radius and width. */
  x: number;
  z: number;
  r: number;
  w: number;
  drive: boolean;
  /** Share of the steering angle, negative for a rear wheel that turns the other way. */
  steer: number;
}
export interface ArmSpec {
  /** Foot of the boom behind or ahead of the slewing ring, and height. */
  pz: number;
  py: number;
  /** Slewing ring along the machine; the house weighs `house` at `hz` behind it. */
  ring: number;
  house: number;
  hz: number;
  /** Boom, stick, and their weights. */
  A: number;
  B: number;
  mA: number;
  mB: number;
  boom: [number, number];
  /** Stick, relative to the boom, and tool, relative to the stick. */
  stick: [number, number];
  /** How far it slews on each side; infinite for an excavator. `back`: it points behind at rest. */
  sweep: number;
  back: boolean;
  slew: number;
  torque: number;
  rams: { boom: Ram; stick: Ram; bucket: Ram };
}
/** A lift arm with a bucket, or a blade pushed ahead. */
export interface FrontSpec {
  kind: 'bucket' | 'blade' | 'mid';
  /** Foot of the arm, length to the pin, and from the pin to the lip. A blade is only given by where it stands. */
  py: number;
  pz: number;
  A: number;
  C: number;
  /** Pin above the floor of the bucket. */
  up: number;
  wide: number;
  tall: number;
  /** Cubic metres of loose earth, heaped. */
  cap: number;
  mass: number;
  /** Angle of the arm, or height of the lip of a blade in metres. */
  lift: [number, number];
  rams: { lift: Ram; curl: Ram };
}
export interface CraneSpec {
  pz: number;
  py: number;
  ring: number;
  house: number;
  hz: number;
  long: [number, number];
  luff: [number, number];
  boom: number;
  /** Strongest pull of the winch, in kilos. */
  winch: number;
  /** Stabilisers: half spread across and along. */
  legs: [number, number];
}
export interface Spec {
  mass: number;
  /** Balance of the machine without its tools. */
  com: [number, number];
  /** Width, height, length, for its inertia and for what it bumps into. */
  size: [number, number, number];
  engine: EngineSpec;
  pump: [number, number];
  tracks?: { x: number; l: number; w: number; force: number; top: number };
  wheels?: WheelSpec[];
  box?: BoxSpec;
  /** A hydrostatic drive needs no gears: force and speed. */
  hydro?: { force: number; top: number };
  steer: number;
  /** Bends in the middle, at this place along the machine. */
  bend?: number;
  brake: number;
  arm?: ArmSpec;
  front?: FrontSpec;
  crane?: CraneSpec;
  /** Tipping bed: middle along the machine, half width, half length, height of the floor, cubic metres. */
  bed?: { z: number; w: number; l: number; y: number; cap: number };
  /** Where the driver sits: x, floor, z. */
  cab: [number, number, number];
}
const wheels = (l: [number, number, number, number, boolean, number][]): WheelSpec[] =>
  l.flatMap(([x, z, r, w, drive, steer]) => [1, -1].map((s) => ({ x: x * s, z, r, w, drive, steer })));
const km = (l: number[]) => l.map((v) => v / 3.6);

export const SPECS: Record<Machine, Spec> = {
  // Twenty-two tons on tracks.
  shovel: {
    mass: 9200,
    com: [0.75, 0],
    size: [2.9, 2.95, 4.4],
    engine: { power: 118, idle: 850, rated: 1900, tank: 400 },
    pump: [7.4, 350],
    tracks: { x: 1.2, l: 3.7, w: 0.6, force: 105000, top: 5.6 / 3.6 },
    steer: 0,
    brake: 0,
    arm: {
      pz: 0.12,
      py: 1.75,
      ring: 0,
      house: 8600,
      hz: -1.35,
      A: 5.7,
      B: 2.9,
      mA: 1750,
      mB: 900,
      boom: [-0.75, 1.1],
      stick: [-2.62, -0.62],
      sweep: Infinity,
      back: false,
      slew: 1.15,
      torque: 66000,
      // 120 kN at the teeth from the stick, 145 from the bucket.
      rams: { boom: { oil: 21, fast: 0.44 }, stick: { oil: 14.5, fast: 0.62 }, bucket: { oil: 6, fast: 1.2 } },
    },
    cab: [0.93, 1.12, 0.62],
  },
  dozer: {
    mass: 18600,
    com: [0.95, -0.15],
    size: [2.75, 3.1, 4.6],
    engine: { power: 160, idle: 800, rated: 2000, tank: 340 },
    pump: [3.6, 210],
    tracks: { x: 1.0, l: 3.0, w: 0.61, force: 165000, top: 11 / 3.6 },
    steer: 0,
    brake: 0,
    front: {
      kind: 'blade',
      py: 0.62,
      pz: 0.1,
      A: 2.35,
      C: 0.12,
      up: 0.35,
      wide: 3.6,
      tall: 1.25,
      cap: 5.6,
      mass: 2600,
      lift: [-0.5, 1.05],
      rams: { lift: { oil: 9, fast: 0.36 }, curl: { oil: 3, fast: 0.12 } },
    },
    cab: [0, 1.42, -0.62],
  },
  // Articulated wheel loader, three cubic metres.
  wheeler: {
    mass: 15200,
    com: [1.15, -0.75],
    size: [2.65, 3.3, 5.6],
    engine: { power: 145, idle: 800, rated: 2100, tank: 250 },
    pump: [5.4, 250],
    wheels: wheels([
      [1.02, 1.55, 0.72, 0.6, true, 0],
      [1.02, -1.55, 0.72, 0.6, true, 0],
    ]),
    box: { converter: true, up: km([7, 13, 25, 40]), back: km([7, 13, 26]) },
    steer: 0.68,
    bend: 0,
    brake: 90000,
    front: {
      kind: 'bucket',
      py: 1.95,
      pz: 0.75,
      A: 2.45,
      C: 1.25,
      up: 0.28,
      wide: 2.75,
      tall: 1.15,
      cap: 3,
      mass: 2300,
      lift: [-0.88, 0.78],
      rams: { lift: { oil: 13, fast: 0.32 }, curl: { oil: 7.5, fast: 0.75 } },
    },
    cab: [0, 1.5, -0.35],
  },
  loader: {
    mass: 7100,
    com: [0.92, -0.3],
    size: [2.3, 2.95, 4.6],
    engine: { power: 74, idle: 800, rated: 2200, tank: 150 },
    pump: [2.7, 250],
    wheels: wheels([
      [0.92, 1.35, 0.46, 0.33, true, 1],
      [0.86, -0.82, 0.72, 0.47, true, 0],
    ]),
    box: { converter: true, up: km([6, 10, 20, 40]), back: km([6, 10, 24]) },
    steer: 0.75,
    brake: 52000,
    front: {
      kind: 'bucket',
      py: 1.35,
      pz: 0.35,
      A: 2.1,
      C: 0.98,
      up: 0.2,
      wide: 2.35,
      tall: 0.9,
      cap: 1.1,
      mass: 780,
      lift: [-0.73, 0.88],
      rams: { lift: { oil: 4.6, fast: 0.42 }, curl: { oil: 2.6, fast: 0.95 } },
    },
    arm: {
      pz: 0.18,
      py: 0.95,
      ring: -1.72,
      house: 0,
      hz: 0,
      A: 2.75,
      B: 1.95,
      mA: 340,
      mB: 260,
      boom: [-0.9, 1.35],
      stick: [-2.75, -0.35],
      sweep: 1.55,
      back: true,
      slew: 0.9,
      torque: 15500,
      // 32 kN at the teeth from the stick, 55 from the bucket, as on a real one.
      rams: { boom: { oil: 4.6, fast: 0.6 }, stick: { oil: 3.6, fast: 0.8 }, bucket: { oil: 2, fast: 1.45 } },
    },
    cab: [0, 1.12, -0.55],
  },
  // Six-wheel tipper of the building sites.
  truck: {
    mass: 12600,
    com: [1.05, 0.35],
    size: [2.5, 3.2, 7.6],
    engine: { power: 300, idle: 600, rated: 1900, tank: 300 },
    pump: [1.8, 200],
    wheels: wheels([
      [1.05, 2.45, 0.52, 0.36, false, 1],
      [0.98, -1.2, 0.52, 0.58, true, 0],
      [0.98, -2.55, 0.52, 0.58, true, 0],
    ]),
    box: { converter: true, up: km([9, 14, 22, 34, 52, 80]), back: km([8, 13]) },
    steer: 0.72,
    brake: 170000,
    bed: { z: -1.35, w: 1.2, l: 2.55, y: 1.28, cap: 11.5 },
    cab: [0.55, 1.25, 2.55],
  },
  tractor: {
    mass: 6900,
    com: [0.95, -0.15],
    size: [2.4, 2.95, 4.5],
    engine: { power: 125, idle: 800, rated: 2100, tank: 300 },
    pump: [2.2, 200],
    wheels: wheels([
      [0.92, 1.45, 0.67, 0.46, true, 1],
      [0.92, -1.25, 0.94, 0.62, true, 0],
    ]),
    box: { converter: false, up: km([2.6, 4.2, 6, 8, 10.5, 14, 19, 27, 40]), back: km([3.4, 7, 13]) },
    steer: 0.85,
    brake: 52000,
    cab: [0, 1.22, -0.75],
  },
  roller: {
    mass: 11800,
    com: [0.95, 0.25],
    size: [2.25, 3.0, 5.4],
    engine: { power: 84, idle: 850, rated: 2200, tank: 220 },
    pump: [1.6, 200],
    wheels: wheels([
      [0.54, 1.5, 0.75, 1.1, true, 0],
      [0.78, -1.45, 0.74, 0.58, true, 0],
    ]),
    hydro: { force: 92000, top: 12 / 3.6 },
    steer: 0.6,
    bend: 0,
    brake: 70000,
    cab: [0, 1.42, -0.55],
  },
  grader: {
    mass: 16400,
    com: [1.05, -1.0],
    size: [2.5, 3.2, 8.4],
    engine: { power: 150, idle: 800, rated: 2100, tank: 380 },
    pump: [3.2, 210],
    wheels: wheels([
      [1.02, 3.55, 0.66, 0.36, false, 1],
      [1.05, -1.8, 0.66, 0.37, true, 0],
      [1.05, -3.3, 0.66, 0.37, true, 0],
    ]),
    box: { converter: true, up: km([5, 8, 13, 20, 30, 45]), back: km([5, 9, 18]) },
    steer: 0.8,
    brake: 95000,
    front: {
      kind: 'mid',
      py: 1.35,
      pz: 0,
      A: 1.35,
      C: 0.06,
      up: 0.35,
      wide: 3.7,
      tall: 0.62,
      cap: 2,
      mass: 1500,
      lift: [-0.3, 0.45],
      rams: { lift: { oil: 6, fast: 0.26 }, curl: { oil: 3, fast: 0.25 } },
    },
    cab: [0, 1.5, -0.75],
  },
  // Rough terrain crane, thirty tons.
  crane: {
    mass: 17500,
    com: [0.95, 0],
    size: [2.6, 3.5, 6.2],
    engine: { power: 160, idle: 700, rated: 2000, tank: 300 },
    pump: [4.6, 240],
    wheels: wheels([
      [1.05, 1.9, 0.76, 0.6, true, 1],
      [1.05, -1.9, 0.76, 0.6, true, -1],
    ]),
    box: { converter: true, up: km([5, 10, 20, 38]), back: km([5, 10, 20]) },
    steer: 0.6,
    brake: 120000,
    crane: {
      pz: -0.85,
      py: 2.35,
      ring: 0,
      house: 6800,
      hz: -1.6,
      long: [9.2, 27],
      luff: [0.02, 1.36],
      boom: 5200,
      winch: 4500,
      legs: [2.95, 3.05],
    },
    cab: [0.82, 1.55, 0.35],
  },
  // Paver on tracks: the hopper in front, the heated screed behind.
  paver: {
    mass: 16800,
    com: [0.85, 0.1],
    size: [2.55, 3.1, 5.9],
    engine: { power: 129, idle: 850, rated: 2000, tank: 300 },
    pump: [2.4, 210],
    tracks: { x: 0.98, l: 2.7, w: 0.32, force: 118000, top: 9 / 3.6 },
    steer: 0,
    brake: 0,
    cab: [0.5, 1.6, -0.9],
  },
  // Ride-on line marker: a tank of paint, a gun on an arm at its side.
  marker: {
    mass: 980,
    com: [0.5, -0.05],
    size: [1.15, 1.9, 2.3],
    engine: { power: 26, idle: 1000, rated: 2600, tank: 30 },
    pump: [0.6, 120],
    wheels: wheels([
      [0.44, 0.72, 0.24, 0.16, false, 1],
      [0.46, -0.68, 0.26, 0.2, true, 0],
    ]),
    hydro: { force: 7200, top: 14 / 3.6 },
    steer: 0.75,
    brake: 9000,
    cab: [0, 0.72, -0.45],
  },
  // Lorry with an auger on its boom and a rack of poles.
  poler: {
    mass: 14800,
    com: [1.1, 0.1],
    size: [2.5, 3.3, 7.8],
    engine: { power: 235, idle: 600, rated: 1900, tank: 300 },
    pump: [2.4, 210],
    wheels: wheels([
      [1.05, 2.45, 0.52, 0.36, false, 1],
      [0.98, -1.2, 0.52, 0.58, true, 0],
      [0.98, -2.55, 0.52, 0.58, true, 0],
    ]),
    box: { converter: true, up: km([9, 14, 22, 34, 52, 80]), back: km([8, 13]) },
    steer: 0.72,
    brake: 170000,
    cab: [0.55, 1.25, 2.55],
  },
};

/** Tools one can hang on an excavator. */
export type Gear = 'bucket' | 'ditch' | 'trench' | 'hammer' | 'grapple' | 'saw';
export interface GearSpec {
  name: string;
  /** Width, length from the pin to the teeth, cubic metres, kilos. */
  wide: number;
  C: number;
  cap: number;
  mass: number;
  use: string;
}
export const GEARS: Record<Gear, GearSpec> = {
  bucket: { name: 'Godet terrassement', wide: 1.25, C: 1.45, cap: 1.15, mass: 950, use: 'le travail courant' },
  ditch: {
    name: 'Godet de curage inclinable',
    wide: 1.9,
    C: 1.25,
    cap: 1.0,
    mass: 900,
    use: 'fossés, talus et finitions',
  },
  trench: { name: 'Godet tranchée', wide: 0.6, C: 1.4, cap: 0.45, mass: 520, use: 'tranchées étroites, sol dur' },
  hammer: { name: 'Brise-roche', wide: 0.16, C: 2.0, cap: 0, mass: 1500, use: 'casser la roche et les blocs' },
  grapple: { name: 'Grappin', wide: 0.9, C: 1.35, cap: 0, mass: 1050, use: 'saisir blocs et troncs' },
  saw: { name: 'Tête d’abattage', wide: 0.8, C: 1.1, cap: 0, mass: 1150, use: 'couper un arbre et le tenir' },
};
/** What a tractor pulls or carries. */
export type Hitch = 'none' | 'plough' | 'harrow' | 'mower' | 'trailer';
export const HITCHES: Record<
  Hitch,
  { name: string; wide: number; mass: number; z: number; pto: boolean; use: string }
> = {
  none: { name: 'Sans outil', wide: 0, mass: 0, z: 0, pto: false, use: '' },
  plough: { name: 'Charrue 4 socs', wide: 1.7, mass: 1350, z: -3.35, pto: false, use: 'retourner la terre' },
  harrow: { name: 'Herse rotative', wide: 3, mass: 1250, z: -2.75, pto: true, use: 'émietter et niveler le labour' },
  mower: { name: 'Faucheuse', wide: 2.8, mass: 700, z: -2.85, pto: true, use: 'couper l’herbe' },
  trailer: { name: 'Remorque benne', wide: 2.3, mass: 3900, z: -5.6, pto: false, use: 'transporter 9 m³ de terre' },
};

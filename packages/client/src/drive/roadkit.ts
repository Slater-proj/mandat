/**
 * What road builders carry: the hopper and the screed of a paver, the gun of a line marker, the auger and the rack of a
 * pole lorry. They act on the ground; the machine under them only drives. Lengths in cells unless said otherwise.
 */
import {
  LANE,
  MAT,
  type Marks,
  PATTERN_LIST,
  PATTERNS,
  type Pattern,
  type Pole,
  SCREED,
  type Survey,
} from './roadwork.ts';
import { clamp, METRES } from './scale.ts';
import { FINE, NODES, SITE, type Soil } from './soil.ts';
import type { Vehicle } from './vehicle.ts';

/** Hopper of a paver, in cubic metres, and how fast a lorry fills it. */
export const HOPPER = 8,
  FILL = 1.6;
/** Screed behind the middle of the paver, gun of the marker beside it, auger behind the lorry, in metres. */
export const SCREED_AT = -3.05,
  GUN_AT: [number, number] = [0.72, -0.1],
  AUGER_AT = -5.1;
/** Seconds to drill the hole, to raise the pole and to pack the earth around it. */
export const DRILL = 4,
  RAISE = 2.6,
  PACK = 1.4;
/** Poles on the rack, and how deep one stands. */
export const RACK = 8,
  BURIED = 0.15;

const spot = (d: Vehicle, side: number, along: number) => {
  const [s, c] = [Math.sin(d.a), Math.cos(d.a)];
  return { x: d.x + (c * side + s * along) / METRES, z: d.z + (-s * side + c * along) / METRES, dx: s, dz: c };
};
export class RoadKit {
  /** Paver: tarmac on board in m³, a lorry is tipping, and height of the screed. */
  mix = HOPPER * 0.75;
  filling = false;
  private lip: number | null = null;
  private was: [number, number] | null = null;
  /** It lays right now: for the steam and the noise. */
  laying = false;
  /** Marker. */
  pattern: Pattern = 'axis';
  gun = { x: 0, z: 0 };
  painting = false;
  /** Line the gun follows by itself: how far from the string. */
  private hug: number | null = null;
  /** Pole lorry: what it is doing, for how long, and where. */
  stage: '' | 'drill' | 'raise' | 'pack' = '';
  t = 0;
  hole = { x: 0, z: 0, y: 0 };
  rack = RACK;
  /** Why it does nothing although the player asks. */
  why = '';
  constructor(readonly d: Vehicle) {}

  step(soil: Soil, v: Survey | null, marks: Marks, poles: Pole[], dt: number) {
    this.why = '';
    if (this.d.kind === 'paver') this.lay(soil, v, dt);
    else if (this.d.kind === 'marker') this.paint(soil, v, marks);
    else if (this.d.kind === 'poler') this.plant(soil, poles, dt);
  }
  private lay(soil: Soil, v: Survey | null, dt: number) {
    const d = this.d;
    this.laying = false;
    if (this.filling) {
      this.mix = Math.min(HOPPER, this.mix + FILL * dt);
      if (this.mix >= HOPPER) this.filling = false;
    }
    const p = spot(d, 0, SCREED_AT),
      was = this.was;
    this.was = [p.x, p.z];
    if (!d.spin || !d.engine.on) {
      this.lip = null;
      return;
    }
    if (this.mix <= 0.02) {
      this.why = 'Trémie vide : appelez un camion d’enrobé';
      return;
    }
    if (soil.grass[at(p.x + p.dx * 0.05, p.z + p.dz * 0.05)] > 0)
      this.why = 'Il reste de l’herbe : nivelez avant de poser';
    if (!was) return;
    const run = Math.hypot(p.x - was[0], p.z - was[1]),
      ahead = d.v > 0;
    if (!ahead || run < 1e-6) return;
    const fix = v?.at(p.x, p.z, LANE + 0.12) ?? null;
    let mean = 0,
      left = 0;
    // The tarmac already there on one side is the reference for the next strip: no step in the middle of the street.
    for (const o of [-0.9, -0.45, 0, 0.45, 0.9]) {
      const y = soil.y(p.x + p.dz * o * SCREED + p.dx * 0.03, p.z - p.dx * o * SCREED + p.dz * 0.03);
      mean += y / 5;
      left += (y * o) / 5 / SCREED / 0.405;
    }
    const to = fix ? fix.y + MAT : mean + MAT;
    // The screed floats at the end of long arms: it irons out bumps instead of following them.
    this.lip = this.lip === null ? to : this.lip + (to - this.lip) * (1 - Math.exp(-run / (fix ? 0.06 : 0.3)));
    const vol = soil.asphalt(
      ...([
        p.x,
        p.z,
        p.dx,
        p.dz,
        SCREED,
        this.lip,
        MAT,
        this.mix / METRES ** 3,
        fix ? 0 : clamp(left, -0.08, 0.08),
      ] as const),
    );
    this.mix = Math.max(0, this.mix - vol * METRES ** 3);
    this.laying = vol > 0;
  }
  private paint(soil: Soil, v: Survey | null, marks: Marks) {
    const d = this.d,
      p = spot(d, ...GUN_AT),
      fix = v?.at(p.x, p.z, LANE + 0.1) ?? null;
    // The gun slides on its arm: close to the string or to the edge, it follows them, however the driver shakes.
    let hug: number | null = null;
    if (fix && this.pattern !== 'zebra')
      for (const o of [0, LANE - 0.025, 0.025 - LANE])
        if (Math.abs(fix.off - o) < 0.055) {
          const q = v!.along(fix.s);
          p.x = q.x + q.dz * o;
          p.z = q.z - q.dx * o;
          hug = o;
        }
    if (hug !== this.hug) marks.lift();
    this.hug = hug;
    this.gun = { x: p.x, z: p.z };
    const n = marks.version;
    marks.spray(soil, p.x, p.z, this.pattern, d.spin && Math.abs(d.v) > 0.004);
    this.painting = marks.version !== n;
    if (d.spin && Math.abs(d.v) > 0.03 && !this.painting && !soil.hard(at(p.x, p.z)))
      this.why = 'La peinture ne tient que sur l’enrobé';
  }
  nextPattern() {
    this.pattern = PATTERN_LIST[(PATTERN_LIST.indexOf(this.pattern) + 1) % PATTERN_LIST.length];
    return PATTERNS[this.pattern];
  }
  /** Why no pole can be planted here, or nothing. */
  barred(soil: Soil, poles: readonly Pole[]): string {
    const p = spot(this.d, 0, AUGER_AT);
    if (Math.abs(this.d.v) > 0.02) return 'Arrêtez-vous d’abord';
    if (!this.rack) return 'Plus de poteaux sur le râtelier';
    if (p.x < 0.3 || p.z < 0.3 || p.x > SITE - 0.3 || p.z > SITE - 0.3) return 'Trop près du bord du chantier';
    if (soil.hard(at(p.x, p.z))) return 'On ne plante pas un poteau dans une chaussée : reculez sur la terre';
    if (poles.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.5)) return 'Un poteau est déjà là';
    return '';
  }
  private plant(soil: Soil, poles: Pole[], dt: number) {
    const d = this.d;
    if (!d.spin) {
      if (this.stage === 'drill') this.stage = '';
      return;
    }
    if (!this.stage) {
      const why = this.barred(soil, poles);
      if (why) {
        this.why = why;
        d.spin = false;
        return;
      }
      const p = spot(d, 0, AUGER_AT);
      this.hole = { x: p.x, z: p.z, y: soil.y(p.x, p.z) };
      this.stage = 'drill';
      this.t = 0;
    }
    d.park = true;
    this.t += dt;
    const { x, z, y } = this.hole;
    if (this.stage === 'drill') {
      // The screw brings the earth up and leaves it in a ring around the hole. Rock takes twice as long.
      const slow = soil.tough(x, z) > 300 ? 0.5 : 1;
      this.t -= dt * (1 - slow);
      const vol = soil.cut(x, z, 0, 1, 0.032, 0.032, y - (this.t / DRILL) * BURIED, 1);
      if (vol) {
        const a = this.t * 9;
        soil.pour(x + Math.sin(a) * 0.075, z + Math.cos(a) * 0.075, vol, 0.03, soil.taken);
      }
      if (this.t >= DRILL) this.next('raise');
    } else if (this.stage === 'raise') {
      if (this.t >= RAISE) this.next('pack');
    } else if (this.stage === 'pack') {
      const s = Math.min(1, dt / PACK);
      soil.pour(x, z, BURIED * 0.0032 * s, 0.03, 0.3);
      for (const [a, b] of [
        [1, 0],
        [0, 1],
      ])
        soil.pack(x, z, a, b, 0.05, 160, 0);
      if (this.t >= PACK) {
        const near = poles.reduce<Pole | null>(
          (b, q) => (!b || Math.hypot(q.x - x, q.z - z) < Math.hypot(b.x - x, b.z - z) ? q : b),
          null,
        );
        // Its arm goes across the wire that comes from the pole before.
        poles.push({ x, z, y, a: near ? Math.atan2(x - near.x, z - near.z) : d.a });
        this.rack--;
        this.stage = '';
        d.spin = false;
      }
    }
  }
  private next(s: 'raise' | 'pack') {
    this.stage = s;
    this.t = 0;
  }
}
const at = (x: number, z: number) => Math.round(z * FINE) * NODES + Math.round(x * FINE);

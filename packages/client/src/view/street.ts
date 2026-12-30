/**
 * The street around a player who leads a resident: who stands in front of them, which door is at hand, what can be done
 * there, and what a car does to those it meets. The town hall decides of the consequences; here, bodies fall and cars
 * are pushed aside.
 */
import { BUILDINGS, type Command, idx, inMap, venueOf } from '@mandat/shared';
import type { Block, Car } from '../drive/car.ts';
import { METRES } from '../drive/scale.ts';
import { ask, notify, openAgent, S, send, tags } from '../state.ts';

export interface Offer {
  text: string;
  run: () => void;
}
/** Somebody who has stopped for the player, or lies where they fell. */
interface Held {
  x: number;
  z: number;
  a: number;
  down: boolean;
  /** Seconds left, once nobody holds them any more. */
  left: number;
}
/** A car pushed out of its place: how far, how fast. */
interface Shoved {
  x: number;
  z: number;
  a: number;
  vx: number;
  vz: number;
  spin: number;
  rest: number;
}
/** Within reach of a voice, of an arm, and of a door, in cells. */
const VOICE = 3 / METRES,
  DOOR = 3.5 / METRES;
/** Speed, in m/s, from which a bumper knocks somebody down. */
export const KNOCK = 3;
/** What locked tyres hold, in cells/s². */
const RUB = 7 / METRES;

type Do = Extract<Command, { k: 'deed' }>['do'];
type Solid = (x: number, z: number) => boolean;

/** Two cars of the same weight: what the one that comes keeps, what the other takes. A little of it is lost in the metal. */
export const share = (v: number) => ({ kept: v * 0.42, given: v * 0.55 });
/** Is this point under the bumpers of a car, or just ahead of them? */
export function under(c: Pick<Car, 'x' | 'z' | 'a' | 'long' | 'wide' | 'v'>, x: number, z: number): boolean {
  const s = Math.sin(c.a),
    k = Math.cos(c.a),
    X = (x - c.x) * k - (z - c.z) * s,
    Z = ((x - c.x) * s + (z - c.z) * k) * Math.sign(c.v || 1);
  return Math.abs(X) < c.wide / 2 + 0.02 && Z > 0 && Z < c.long / 2 + 0.06;
}

export class Street {
  /** The person and the door at hand. */
  who = 0;
  door = 0;
  private held = new Map<number, Held>();
  private shoved = new Map<number, Shoved>();
  private spots: number[] = [];
  private cool = 0;
  constructor(
    private me: () => { id: number; x: number; z: number; a: number },
    private solid: Solid,
    /** Back to the map: the resident has been arrested. */
    private taken: () => void,
    private leave: () => void,
  ) {}

  /** One picture. `people`: everybody drawn on the last one. */
  step(dt: number, people: { each(f: (id: number, x: number, y: number, z: number) => void): void }, foot: boolean) {
    this.cool = Math.max(0, this.cool - dt);
    const me = this.me();
    this.spots.length = 0;
    people.each((id, x, _y, z) => {
      if (id > 0 && id !== me.id && Math.abs(x - me.x) + Math.abs(z - me.z) < 1.2) this.spots.push(id, x, z);
    });
    for (const [id, h] of this.held) {
      // Somebody in conversation stays, until one of the two walks away.
      if (!h.down && S.agent?.id === id && foot && Math.hypot(h.x - me.x, h.z - me.z) < VOICE * 1.8) {
        h.left = 1;
        h.a = Math.atan2(me.x - h.x, me.z - h.z);
      } else h.left -= dt;
      if (h.left <= 0) this.held.delete(id);
    }
    if (S.agent && (!foot || !this.held.has(S.agent.id) || this.held.get(S.agent.id)!.down)) S.agent = null;
    for (const [id, s] of this.shoved) {
      const v = Math.hypot(s.vx, s.vz);
      if (v > 0.004) {
        const k = Math.max(0, 1 - (RUB * dt) / v);
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        s.a += s.spin * dt;
        s.vx *= k;
        s.vz *= k;
        s.spin *= k;
        s.rest = 0;
      } else if (id > 0) {
        // Its driver gathers their wits, then steers back into their lane.
        s.rest += dt;
        if (s.rest > 3) {
          const k = Math.exp(-dt * 0.9);
          s.x *= k;
          s.z *= k;
          s.a *= k;
          if (Math.abs(s.x) + Math.abs(s.z) < 0.004) this.shoved.delete(id);
        }
      }
    }
    if (foot) this.look(me);
    else this.who = this.door = 0;
  }
  /** Who and what is in front of the player, those they look at first. */
  private look(me: { x: number; z: number; a: number }) {
    let best = 0,
      bd = VOICE;
    for (let i = 0; i < this.spots.length; i += 3) {
      const [id, x, z] = [this.spots[i], this.spots[i + 1], this.spots[i + 2]],
        d = Math.hypot(x - me.x, z - me.z),
        ahead = Math.cos(Math.atan2(x - me.x, z - me.z) - me.a),
        far = d * (1.25 - ahead * 0.35);
      if (far < bd) [best, bd] = [id, far];
    }
    if (best !== this.who && best && !tags.has(best)) send({ t: 'tag', id: best });
    let door = 0,
      dd = DOOR;
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        const X = Math.floor(me.x) + x,
          Z = Math.floor(me.z) + y,
          b = inMap(X, Z) ? S.buildings.get(S.at[idx(X, Z)]) : undefined;
        if (!b || b.st === 1) continue;
        const d = Math.hypot(Math.max(b.x - me.x, 0, me.x - b.x - b.n), Math.max(b.y - me.z, 0, me.z - b.y - b.n));
        if (d < dd) [door, dd] = [b.id, d];
      }
    if (best === this.who && door === this.door) return;
    this.who = best;
    this.door = door;
    notify();
  }
  /** What can be done from here, in the order of the keys. */
  offers(): Offer[] {
    const l: Offer[] = [],
      b = S.buildings.get(this.door),
      add = (text: string, act: Do, on: { who?: number; b?: number }) => l.push({ text, run: () => this.act(act, on) });
    if (this.who) {
      const who = this.who,
        t = tags.get(who)?.a,
        name = t?.name.split(' ')[0] ?? '',
        down = this.held.get(who)?.down;
      if (down) add(name ? `Porter secours à ${name}` : 'Porter secours', 'aid', { who });
      else {
        if (S.agent?.id !== who) add(name ? `Parler à ${name}` : 'Parler', 'talk', { who });
        if ((t?.age ?? 0) >= 18) {
          add('Lui faire les poches', 'rob', { who });
          add('Donner un coup', 'hit', { who });
        }
      }
    }
    if (b) {
      const name = BUILDINGS[b.type].name;
      if (b.type === 'com' || venueOf(b.type)) add(`Acheter : ${name}`, 'buy', { b: b.id });
      if (b.type === 'com' || b.type === 'res') add(`Cambrioler : ${name}`, 'rob', { b: b.id });
      l.push({ text: `Entrer : ${name}`, run: this.leave });
    }
    return l;
  }
  take(n: number) {
    this.offers()[n]?.run();
  }
  private act(act: Do, on: { who?: number; b?: number }, v?: number) {
    if (this.cool > 0) return;
    this.cool = 0.4;
    const me = this.me(),
      h = on.who ? (v === undefined ? this.stop(on.who) : (this.held.get(on.who) ?? null)) : null;
    if (act === 'talk' && on.who) openAgent(on.who);
    const c: Command = {
      k: 'deed',
      id: me.id,
      do: act,
      ...on,
      v,
      foot: v === undefined ? undefined : !!h?.down,
      x: Math.floor(me.x),
      y: Math.floor(me.z),
    };
    ask(c, (ok, taken) => {
      // Back on their feet, with a hand to lean on.
      if (ok && act === 'aid' && h) h.left = Math.min(h.left, 2);
      if (taken) this.taken();
    });
  }
  /** Makes somebody stand still where they are drawn, facing the player. */
  private stop(id: number): Held | null {
    const was = this.held.get(id);
    if (was) return was;
    const i = this.spots.indexOf(id),
      me = this.me();
    if (i < 0 || i % 3) return null;
    const [x, z] = [this.spots[i + 1], this.spots[i + 2]],
      h = { x, z, a: Math.atan2(me.x - x, me.z - z), down: false, left: 3 };
    this.held.set(id, h);
    return h;
  }
  /** A car on its way: whoever is under its bumpers goes down, thrown the way it went. */
  run(c: Car) {
    const v = Math.abs(c.v) * METRES;
    if (v > KNOCK)
      for (let i = 0; i < this.spots.length; i += 3) {
        const [id, x, z] = [this.spots[i], this.spots[i + 1], this.spots[i + 2]];
        if (this.held.get(id)?.down || !under(c, x, z)) continue;
        const dir = c.a + (c.v < 0 ? Math.PI : 0);
        let far = (v * v) / (2 * 6 * METRES);
        while (far > 0.02 && this.solid(x + Math.sin(dir) * far, z + Math.cos(dir) * far)) far *= 0.6;
        this.held.set(id, {
          x: x + Math.sin(dir) * far,
          z: z + Math.cos(dir) * far,
          a: dir,
          down: true,
          left: 14 + v * 2,
        });
        c.v *= 0.86;
        c.bump = Math.max(c.bump, 0.35);
        this.cool = 0;
        this.act('crash', { who: id }, Math.min(80, v));
      }
    const m = c.met;
    c.met = null;
    if (m?.o.who) this.push(m.o, c, m.v);
  }
  /** A parked car, or one that was driving by, takes its share of the blow. */
  private push(o: Block, c: Car, v: number) {
    const id = o.who!,
      s = this.shoved.get(id) ?? { x: 0, z: 0, a: 0, vx: 0, vz: 0, spin: 0, rest: 0 },
      [dx, dz] = [Math.sin(c.a) * Math.sign(v), Math.cos(c.a) * Math.sign(v)],
      give = share(Math.abs(v)).given,
      // Hit away from its middle, it turns.
      arm = (o.x - c.x) * dz - (o.z - c.z) * dx;
    s.vx = dx * give;
    s.vz = dz * give;
    s.spin = -arm * give * 14;
    this.shoved.set(id, s);
    if (id > 0 && Math.abs(v) * METRES > 5) {
      this.cool = 0;
      this.act('crash', { who: id }, Math.min(80, Math.abs(v) * METRES));
    }
  }
  /** Where a car really is, once pushed. Stops against walls. */
  moved(id: number, x: number, z: number): Shoved | null {
    const s = this.shoved.get(id);
    if (!s) return null;
    if (Math.abs(s.vx) + Math.abs(s.vz) > 0.01 && this.solid(x + s.x + s.vx * 0.12, z + s.z + s.vz * 0.12))
      s.vx = s.vz = s.spin = 0;
    return s;
  }
  at(id: number): Held | undefined {
    return this.held.get(id);
  }
  clear() {
    this.held.clear();
    this.shoved.clear();
    this.who = this.door = 0;
  }
}

/** Soldiers, wherever they are drawn: the nearest ones by the actors of cast.ts, all the others in the ranks. */
import type * as T from 'three';
import { Cast, type Who } from './cast.ts';
import type { Pose } from './poses.ts';
import { Ranks } from './ranks.ts';
import { carried } from './weapons.ts';

export type Role = 'soldier' | 'gunner' | 'leader' | 'medic' | 'support';
/** Trades of a squad, in the order its members line up. */
export const SQUAD: Role[] = ['leader', 'soldier', 'support', 'soldier', 'medic'];
export class Puppets {
  /** The eye of a player on the ground: whoever is close gets the detailed body. */
  eye: { x: number; z: number } | null = null;
  /** Scanned bodies for the nearest ones, once their files are there. */
  readonly cast: Cast;
  /** The same bodies for all the others. */
  readonly ranks: Ranks;
  constructor(scene: T.Scene) {
    this.cast = new Cast(scene, carried);
    this.ranks = new Ranks(scene, carried);
  }
  begin(sec: number, cell: number) {
    this.ranks.begin(sec, cell);
  }
  put(role: Role, x: number, y: number, z: number, a: number, sc: number, p: Pose, who: Who) {
    const o = this.eye;
    if (o && this.cast.put(who, x, y, z, a, sc, p, Math.hypot(x - o.x, z - o.z))) return;
    this.ranks.put(who, x, y, z, a, sc, p, role === 'gunner');
  }
  end(hidden: boolean) {
    this.ranks.end(hidden);
  }
}

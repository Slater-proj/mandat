/** Aircraft that belong to a town: each is followed from its delivery to its last flight, on an airfield of its own. */
import { airfieldOf, homeStands } from './airfields.ts';
import type { BType } from './catalog.ts';

/** Side of the airfield of the water bombers since 1.9: before, their base had no runway. */
export const FIELD = 5;
/** Where they stand, seen from the middle of the plot, street towards +z. One plane each. */
export const STANDS: readonly [x: number, z: number][] = [
  [-1.75, -0.55],
  [-0.58, -0.55],
  [0.58, -0.55],
  [1.75, -0.55],
];
export const RUNWAY = -1.9;
/** On the small bases of before, side by side in front of the shed. */
export const OLD_STANDS: readonly [x: number, z: number][] = [
  [0.2, 0.35],
  [1.05, 0.35],
];
export const FLEET_BASES = ['rescue', 'airport', 'intl'] as const;
export type FleetBase = (typeof FLEET_BASES)[number];
export interface FleetRule {
  name: string;
  /** Price of a new plane, upkeep a day, and what a dealer gives for one that never flew. */
  price: number;
  keep: number;
  sale: number;
  /** Days before a delivery, planes that come with the airfield, days in the workshop at each check. */
  wait: number;
  first: number;
  shop: number;
  /** Hours in the air between two checks, and those after which a plane asks to retire. */
  check: number;
  old: number;
}
export const FLEETS: Record<FleetBase, FleetRule> = {
  rescue: {
    name: 'Bombardiers d’eau',
    price: 9000,
    keep: 34,
    sale: 3200,
    wait: 3,
    first: 2,
    shop: 1,
    check: 24,
    old: 260,
  },
  airport: { name: 'Flotte', price: 7000, keep: 22, sale: 3000, wait: 4, first: 3, shop: 1, check: 110, old: 900 },
  intl: { name: 'Flotte', price: 15000, keep: 60, sale: 6500, wait: 6, first: 5, shop: 1, check: 150, old: 1200 },
};
export const isFleetBase = (t: BType): t is FleetBase => (FLEET_BASES as readonly BType[]).includes(t);
/** Planes that may be based in a building of this size. */
export function fleetRoom(type: BType, n: number): number {
  if (type === 'rescue') return (n >= FIELD ? STANDS : OLD_STANDS).length;
  const f = airfieldOf(type, n);
  return f ? homeStands(f) : 0;
}
export interface PlaneDTO {
  i: number;
  /** Airfield, stand, hours flown, drops or flights made. */
  b: number;
  s: number;
  h: number;
  n: number;
  /** Mission under way (id of the crew), or line it flies (its name), or day it comes back from workshop or factory. */
  o?: number;
  l?: string;
  d?: number;
}
const BIRDS = ['Pélican', 'Cormoran', 'Martin-pêcheur', 'Héron', 'Balbuzard', 'Fou de Bassan'],
  STARS = ['Alizé', 'Sirocco', 'Mistral', 'Boréale', 'Zéphyr', 'Tramontane'];
/** Its name on the nose: birds that fish for those that scoop, winds for the others. */
export const planeName = (i: number, base: BType) => `${(base === 'rescue' ? BIRDS : STARS)[i % 6]} ${10 + (i % 89)}`;

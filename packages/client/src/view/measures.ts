/**
 * The measures every building shares, whoever draws it: how high a storey is, how big a door, a garage or a car, and on
 * which line houses that touch each other stand. In cells: `m` turns metres into them.
 */
import { METRES } from '../drive/scale.ts';

export const m = (metres: number) => metres / METRES;
/** Storeys from floor to floor: homes, offices with their ducts, and what opens on the street. */
export const HOME = m(2.87),
  OFFICE = m(3.3),
  GROUND = m(3.1);
/** A door for people, its leaf only. */
export const DOOR = { w: m(0.95), h: m(2.1) };
/** A car of the town, bumper to bumper; what shelters one, walls included, and the door it goes through. */
export const CAR = { l: m(4.3), w: m(1.8) },
  GARAGE = { w: m(3.3), l: m(5.3), h: m(2.55), door: m(2.45), rise: m(2.05) };
/**
 * Terraced streets: where the front of every house is, from the middle of the plot, and how deep it goes. Drawn by chance
 * for a building that stands alone, the same for all as soon as two of them share a wall.
 */
export const TERRACE = { front: 0.36, deep: 0.64 };

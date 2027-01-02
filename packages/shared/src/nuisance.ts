/**
 * What nobody wants under their windows. Every town needs a landfill and a prison; where they go is the mayor's
 * problem. `r` in cells, `v` at the door (0 to 100), `name` as residents say it.
 */
import type { BType } from './catalog.ts';

export interface Nuisance {
  r: number;
  v: number;
  name: string;
  /** What it does to those who live next to it. */
  how: string;
}
const n = (r: number, v: number, name: string, how: string): Nuisance => ({ r, v, name, how });
export const NUISANCE: Partial<Record<BType, Nuisance>> = {
  dump: n(10, 62, 'la déchèterie', 'odeurs, mouches, camions'),
  recycler: n(6, 30, 'le centre de recyclage', 'bruit des broyeurs'),
  sewer: n(7, 40, 'la station d’épuration', 'odeurs'),
  biogas: n(6, 34, 'le méthaniseur', 'odeurs'),
  prison: n(11, 54, 'la prison', 'sentiment d’insécurité'),
  coal: n(10, 48, 'la centrale thermique', 'fumées et poussière'),
  gasplant: n(7, 28, 'la centrale à gaz', 'bruit et fumées'),
  wind: n(5, 16, 'l’éolienne', 'souffle des pales, ombre qui tourne, vue gâchée'),
  gasworks: n(8, 34, 'le terminal gazier', 'crainte d’une explosion'),
  refinery: n(11, 56, 'la raffinerie', 'odeurs, torchères'),
  steelworks: n(10, 48, 'l’aciérie', 'vacarme et poussière'),
  mine: n(9, 44, 'la mine', 'tirs et poussière'),
  quarry: n(8, 40, 'la carrière', 'tirs et camions'),
  well: n(5, 26, 'le forage', 'bruit et odeurs'),
  lumber: n(5, 18, 'la scierie', 'bruit des scies'),
  arms: n(8, 34, 'l’usine d’armement', 'crainte d’un accident'),
  silo: n(12, 48, 'le silo atomique', 'peur du nucléaire'),
  barracks: n(6, 20, 'la base militaire', 'manœuvres'),
  airbase: n(11, 40, 'la base aérienne', 'avions de chasse'),
  airport: n(10, 38, 'l’aérodrome', 'bruit des avions'),
  intl: n(14, 50, 'l’aéroport', 'bruit des avions'),
  spaceport: n(22, 54, 'le centre spatial', 'vacarme et ondes de choc des lancements, crainte d’un accident'),
  stadium: n(4, 14, 'le stade', 'soirs de match'),
  fair: n(7, 26, 'le parc d’attractions', 'cris, musique et foule'),
  zoo: n(3, 8, 'le parc animalier', 'odeurs, cris d’animaux la nuit'),
  depot: n(4, 16, 'l’entrepôt', 'camions'),
};

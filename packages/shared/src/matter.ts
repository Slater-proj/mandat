/**
 * What walls are made of. A town builds with what it knows and with what it can get: stone and brick anywhere, concrete
 * and steel as long as they can be made or brought in, then the materials its own research invents, without end. Cut
 * off, bombed and with no workshop left, it goes back to boards and sheet metal taken from its ruins.
 */
import { depth, eraHue } from './evolve.ts';

export interface Matter {
  name: string;
  /** What changes for whoever lives inside. */
  note: string;
  /** Hits, fires and years it withstands, 1 for steel and glass. */
  tough: number;
  /** Current drawn from the grid by the building, 1 for an ordinary one. */
  draw: number;
  /** Highest building it can carry. */
  floors: number;
  /** Discovery that opens it. */
  by?: string;
}
export const MATTERS: readonly Matter[] = [
  {
    name: 'Planches et tôle',
    note: 'De la récupération : deux étages au plus, et chaque coup se paie.',
    tough: 0.6,
    draw: 1.15,
    floors: 2,
  },
  {
    name: 'Pierre et brique',
    note: 'Solide et faite sur place, mais pas au-delà de sept étages.',
    tough: 0.95,
    draw: 1.05,
    floors: 7,
  },
  {
    name: 'Béton armé',
    note: 'Des immeubles hauts sans aciérie, lourds et gourmands en chauffage.',
    tough: 1,
    draw: 1.03,
    floors: 20,
  },
  { name: 'Acier et verre', note: 'Ce que bâtit toute ville bien reliée au monde.', tough: 1, draw: 1, floors: 40 },
  {
    name: 'Bois lamellé',
    note: 'Léger et chaud : 6 % de courant en moins.',
    tough: 1.05,
    draw: 0.94,
    floors: 40,
    by: 'prefab',
  },
  {
    name: 'Verre solaire',
    note: 'Les façades produisent : 20 % de courant en moins.',
    tough: 1.1,
    draw: 0.8,
    floors: 40,
    by: 'solarRoofs',
  },
  {
    name: 'Façades vivantes',
    note: 'Des murs plantés qui isolent et se réparent : 24 % de courant en moins.',
    tough: 1.2,
    draw: 0.76,
    floors: 40,
    by: 'materials',
  },
  {
    name: 'Céramique auto-réparante',
    note: 'Les fissures se referment seules : un tiers plus solide.',
    tough: 1.35,
    draw: 0.74,
    floors: 40,
    by: 'robotics',
  },
];
/** Boards and sheets, stone, concrete, steel: what a town may fall back on. */
export const SALVAGE = 0,
  STONE = 1,
  CONCRETE = 2,
  STEEL = 3;
/** Walls drawn by the shader: `timber` to `ceramic` are named above, `aura` only comes with the far ages. */
export const COATS = ['timber', 'solar', 'living', 'ceramic', 'aura'] as const;
export type Coat = (typeof COATS)[number];

const FAR = [
  ['Verre', 'Bois', 'Mousse', 'Céramique', 'Nacre', 'Résine', 'Soie', 'Corail'],
  ['de lumière', 'à mémoire', 'de brume', 'de graphène', 'sonore', 'd’étoile', 'sans poids'],
] as const;
/** Any material, however far. Every pair of words comes up once before any returns, then they are numbered. */
export function matterOf(n: number): Matter {
  const known = MATTERS[Math.max(0, Math.min(MATTERS.length - 1, n))];
  if (n < MATTERS.length) return known;
  const k = n - MATTERS.length,
    [H, T] = FAR,
    turn = Math.floor(k / (H.length * T.length));
  return {
    name: `${H[k % H.length]} ${T[k % T.length]}${turn ? ` ${turn + 1}` : ''}`,
    note: 'Une matière qui n’existait pas : plus solide et plus sobre que la précédente.',
    tough: Math.min(3, known.tough + (k + 1) * 0.08),
    draw: Math.max(0.35, known.draw * 0.97 ** (k + 1)),
    floors: 40,
  };
}
/** Pattern and colour of its walls. Far materials mix a pattern already seen with the light of their own age. */
export function coatOf(n: number): { coat: Coat | null; hue: number } {
  if (n <= STEEL) return { coat: null, hue: 0 };
  if (n < MATTERS.length) return { coat: COATS[n - STEEL - 1], hue: 0 };
  const k = n - MATTERS.length;
  return { coat: COATS[(4 + k * 3) % COATS.length], hue: eraHue(n + 3) };
}
/** What the knowledge of a town allows, whatever it can lay its hands on. Each material rests on the one before. */
export function matterKnown(done: readonly string[]): number {
  let n = STEEL;
  while (n + 1 < MATTERS.length && done.includes(MATTERS[n + 1].by!)) n++;
  return n < MATTERS.length - 1 ? n : n + depth(done as string[], 'build');
}

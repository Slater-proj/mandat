/**
 * A building is never finished: it wears out, gets repaired, grows a wing, and is brought up to the technology of its
 * time. Technology itself has no end: once the great discoveries are made, each breakthrough opens three more, whose
 * names and effects come from their rank alone, so that no list ever runs out.
 */
import { TECHS, type TechDef } from './catalog.ts';

/** Extensions a public building can receive, and what each one brings. */
export const MAX_EXT = 3;
export const EXT = { output: 0.35, jobs: 0.25, upkeep: 0.28 };
/** What one generation of equipment brings to the output, and saves in upkeep and pollution. */
export const GEN = { output: 0.06, thrift: 0.96, clean: 0.88 };
export const WORKS = {
  extend: { name: 'Agrandir', note: 'Une aile de plus : 35 % de capacité, 25 % de postes, 28 % d’entretien.' },
  renew: { name: 'Moderniser', note: 'Équipements de l’époque : plus efficace, moins cher, plus propre.' },
  repair: { name: 'Rénover', note: 'Efface l’usure et les dégâts.' },
} as const;
export type Work = keyof typeof WORKS;

// --- Technology without end ------------------------------------------------------------------
export const FIELDS = {
  energy: { name: 'Énergie', gain: 'Centrales et réseaux : 6 % de courant en plus.' },
  build: { name: 'Architecture', gain: 'Un matériau jamais vu pour les façades, terrains 2 % plus attractifs.' },
  move: { name: 'Transports', gain: 'Véhicules nouveaux, trafic 10 % moins polluant.' },
  life: { name: 'Santé', gain: 'Maladies 8 % plus rares.' },
  work: { name: 'Industrie', gain: 'Usines : 8 % de production en plus.' },
} as const;
export type Field = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as Field[];
const HEAD: Record<Field, string[]> = {
  energy: ['Batteries', 'Filaments', 'Voiles solaires', 'Réseaux', 'Cœurs', 'Miroirs', 'Turbines', 'Condensateurs'],
  build: ['Façades', 'Charpentes', 'Verrières', 'Bétons', 'Tours', 'Jardins', 'Alliages', 'Voûtes'],
  move: ['Capsules', 'Rails', 'Navettes', 'Ailes', 'Moteurs', 'Chaussées', 'Rotors', 'Coques'],
  life: ['Vaccins', 'Capteurs', 'Organes', 'Thérapies', 'Enzymes', 'Tissus', 'Diagnostics', 'Sérums'],
  work: ['Essaims', 'Imprimantes', 'Ateliers', 'Automates', 'Alliages', 'Fonderies', 'Chaînes', 'Outils'],
};
const TAIL: Record<Field, string[]> = {
  energy: ['à sel fondu', 'quantiques', 'orbitaux', 'à antimatière', 'de graphène', 'océaniques', 'stellaires'],
  build: ['photosynthétiques', 'à mémoire de forme', 'en lévitation', 'de lumière', 'vivants', 'de nuage'],
  move: ['magnétiques', 'sans chauffeur', 'à hydrogène', 'antigravité', 'sous vide', 'silencieux', 'à voile'],
  life: ['sur mesure', 'régénératifs', 'à ARN', 'nanométriques', 'préventifs', 'symbiotiques'],
  work: ['auto-réparants', 'moléculaires', 'coopératifs', 'sans déchet', 'à froid', 'conscients'],
};
/** Adjectives agree with the feminine nouns of the lists. */
const FEM =
  /^(Batteries|Voiles|Turbines|Façades|Charpentes|Verrières|Tours|Voûtes|Capsules|Navettes|Ailes|Chaussées|Coques|Thérapies|Enzymes|Imprimantes|Fonderies|Chaînes)/;
const agree = (head: string, tail: string) =>
  !FEM.test(head)
    ? tail
    : tail.replace(
        /^([\p{L}-]+?)(eurs|ifs|aux|ants|ents|eux|és|iens)\b/u,
        (_, a, b) =>
          `${a}${
            (
              {
                eurs: 'euses',
                ifs: 'ives',
                aux: 'ales',
                ants: 'antes',
                ents: 'entes',
                eux: 'euses',
                és: 'ées',
                iens: 'iennes',
              } as Record<string, string>
            )[b]
          }`,
      );
const mix = (n: number, k: number) => {
  const x = Math.sin(n * 127.1 + k * 311.7 + 74.7) * 43758.5453;
  return x - Math.floor(x);
};
export const farId = (f: Field, n: number) => `x:${f}:${n}`;
const read = (id: string): [Field, number] | null => {
  const m = /^x:(\w+):(\d{1,4})$/.exec(id);
  return m && m[1] in FIELDS ? [m[1] as Field, +m[2]] : null;
};
/** Any technology, written by hand or not. `n`: how many far discoveries came before it. */
export function techOf(id: string): TechDef | undefined {
  const known = Object.hasOwn(TECHS, id) ? TECHS[id] : undefined;
  if (known) return known;
  const k = read(id);
  if (!k) return undefined;
  const [f, n] = k,
    F = FIELD_KEYS.indexOf(f),
    H = HEAD[f],
    L = TAIL[f],
    // Every pair is used once before any comes back, then numbered.
    all = H.length * L.length,
    at = (n * 11 + F * 7) % all,
    head = H[at % H.length],
    turn = Math.floor(n / all);
  return {
    name: `${head} ${agree(head, L[Math.floor(at / H.length)])}${turn ? ` ${turn + 1}` : ''}`,
    desc: FIELDS[f].gain,
    cost: Math.round((1600 * 1.09 ** Math.min(n, 60)) / 50) * 50,
    year: 2075 + n * 3,
  };
}
export const farOf = (done: string[]) => done.reduce((n, k) => n + (k.startsWith('x:') ? 1 : 0), 0);
/** Discoveries made in one field. */
export const depth = (done: string[], f: Field) => done.reduce((n, k) => n + (k.startsWith(`x:${f}:`) ? 1 : 0), 0);
/** The three doors open after the last discovery: fields rotate, so that each one comes up. */
export function horizon(done: string[]): string[] {
  if (Object.keys(TECHS).some((k) => !done.includes(k))) return [];
  const n = farOf(done);
  return [0, 1, 2].map((i) => farId(FIELD_KEYS[(n * 2 + i) % FIELD_KEYS.length], n));
}
/** Generation of a town's technology: 0 today, 4 once the great discoveries are made, then one more every two. */
export const genOf = (done: string[]) =>
  Math.min(4, Math.floor(((done.length - farOf(done)) / Object.keys(TECHS).length) * 4.05)) +
  Math.floor(farOf(done) / 2);
/** Name of an age of technology. The first ones are ours; the next ones have no end. */
export function eraName(gen: number): string {
  const first = ['Ère numérique', 'Ère connectée', 'Ère des drones', 'Ère des robots', 'Ère de la fusion'];
  if (gen < first.length) return first[gen];
  const A = ['Ère', 'Âge', 'Siècle'],
    B = [
      'des villes-jardins',
      'du verre vivant',
      'de la lumière',
      'des nuages',
      'des marées',
      'du silence',
      'des étoiles',
      'des essaims',
      'de l’air pur',
      'du cristal',
      'des géants doux',
      'de la mémoire',
    ],
    n = gen - first.length;
  return `${A[Math.floor(mix(n, 3) * A.length)]} ${B[(n * 5) % B.length]}${n >= B.length ? ` ${Math.floor(n / B.length) + 1}` : ''}`;
}
/** Signature colour of an age: the one of its lights and edges. */
export const eraHue = (gen: number) => (gen < 3 ? 0.55 : (0.47 + gen * 0.381966) % 1);

// --- Appearance of a town hall ---------------------------------------------------------------
/** Price of a new look. */
export const HALL_COST = 800;
export const HALLS = ['Classique', 'Beffroi', 'Château', 'Dôme', 'Moderne', 'Belle Époque', 'Cabane'] as const;
/** What a settler builds with their own hands, before there is a town to build a hall for. */
export const CABIN = HALLS.indexOf('Cabane');
/** Limestone, golden sandstone, brick, granite, then renders (sage, white, ochre), and dark basalt. */
export const HALL_WALLS = [
  '#f4ecd8',
  '#e2c08c',
  '#a5523c',
  '#cfd0cc',
  '#c3cbb4',
  '#f4f3ec',
  '#e6c58f',
  '#99a0a4',
] as const;
/** Blue slate, red tiles, green copper, dark slate, old ochre tiles, brown tiles, stone slabs, zinc. */
export const HALL_ROOFS = [
  '#5d7180',
  '#b4553b',
  '#5f9c86',
  '#434a53',
  '#b98548',
  '#7d4a38',
  '#8a8272',
  '#b3bdc3',
] as const;
export const HALL_YARDS = ['Fontaine', 'Jardin', 'Statue', 'Parvis', 'Arbre géant', 'Bassin'] as const;
export interface HallLook {
  shape: number;
  wall: number;
  roof: number;
  yard: number;
}
/** Look of a home made in an old workshop (see renewal.ts). Ordinary homes have 0. */
export const LOFT = 1;
export const packHall = (l: HallLook) => l.shape + l.wall * 8 + l.roof * 64 + l.yard * 512;
export const hallLook = (v: number): HallLook => ({
  shape: (v & 7) % HALLS.length,
  wall: (v >> 3) & 7,
  roof: (v >> 6) & 7,
  yard: ((v >> 9) & 7) % HALL_YARDS.length,
});

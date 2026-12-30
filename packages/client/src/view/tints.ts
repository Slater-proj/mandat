/** One colour of its own for each layer of the map: the ground, the signs over the roofs, the buttons and the legend share it. */
type Rgb = [number, number, number];
export interface Tint {
  name: string;
  /** From little to a lot. */
  from: Rgb;
  to: Rgb;
  /** What the two ends of the scale mean. */
  low: string;
  high: string;
  /** What the layer answers, in one sentence. */
  tells: string;
}
const tint = (name: string, from: string, to: string, low: string, high: string, tells: string): Tint => ({
  ...{ name, low, high, tells },
  from: rgb(from),
  to: rgb(to),
});
const rgb = (h: string): Rgb => [1, 3, 5].map((k) => Number.parseInt(h.slice(k, k + 2), 16)) as Rgb;
export const css = (c: Rgb) => `rgb(${c.join(' ')})`;
const FAR = 'En limite de zone',
  NEAR = 'Bien couvert';
export const TINTS: Record<string, Tint> = {
  territory: tint('Territoires', '#ffc933', '#ffc933', '', '', 'À quelle ville appartient chaque terrain.'),
  veins: tint('Gisements', '#141e32', '#141e32', '', '', 'Ce que le sous-sol contient.'),
  needs: tint(
    'Besoins',
    '#b9e4d6',
    '#0b7a5c',
    'Il manque presque tout',
    'Rien ne manque',
    'Si chaque quartier a ce qu’il lui faut.',
  ),
  value: tint(
    'Attractivité',
    '#fff0c2',
    '#d08a00',
    'Peu recherché',
    'Très recherché',
    'Où les gens ont envie d’habiter, et jusqu’où l’on peut construire haut.',
  ),
  standing: tint(
    'Niveau de vie',
    '#dff2c0',
    '#4f8f12',
    'Modeste',
    'Aisé',
    'Le niveau de vie des habitants de chaque rue.',
  ),
  price: tint('Prix du terrain', '#dcd6f7', '#4b2fb3', 'Bon marché', 'Cher', 'Ce que vaut chaque terrain.'),
  pollution: tint(
    'Pollution',
    '#e6d8b8',
    '#5b3a12',
    'Air sain',
    'Air pollué',
    'D’où vient la pollution, et jusqu’où elle va.',
  ),
  noise: tint('Bruit', '#f3d3f0', '#a3199a', 'Calme', 'Très bruyant', 'Routes, usines, avions et éoliennes.'),
  nuisance: tint('Nuisances', '#efe3a4', '#8a7300', 'Aucune gêne', 'Invivable', 'Tout ce qui gêne les voisins.'),
  danger: tint(
    'Insécurité',
    '#ffd0c4',
    '#b3121f',
    'Tranquille',
    'Dangereux',
    'Où ont lieu les vols et les agressions.',
  ),
  traffic: tint('Trafic', '#ffe08a', '#d01c1c', 'Fluide', 'Bouché', 'Les rues trop petites pour leurs voitures.'),
  rumour: tint(
    'Rumeurs',
    '#d5dcf0',
    '#33408a',
    'Personne n’en parle',
    'Tout le monde en parle',
    'Jusqu’où une rumeur est allée.',
  ),
  power: tint('Électricité', '#ffe680', '#e6a700', '', '', 'Qui produit le courant, qui en manque.'),
  water: tint('Eau', '#a9ddff', '#1286d8', '', '', 'Qui donne l’eau, qui n’en a pas.'),
  gas: tint('Gaz', '#c9c2ff', '#6a4be0', '', '', 'Où passe le gaz.'),
  underground: tint('Vue en coupe', '#ebf0f5', '#66707c', '', '', 'Les réseaux sous les rues.'),
  police: tint('Police', '#c3d4ff', '#1c3fc4', FAR, NEAR, 'Jusqu’où vont les patrouilles.'),
  fire: tint('Pompiers', '#ffd9a8', '#e06500', FAR, NEAR, 'Jusqu’où les pompiers arrivent à temps.'),
  health: tint('Soins', '#ffc9dc', '#d81b60', FAR, NEAR, 'Qui peut se faire soigner près de chez soi.'),
  edu: tint('Écoles', '#eef2a8', '#8a9a00', FAR, NEAR, 'Quels enfants ont une école assez proche.'),
  study: tint('Université', '#d7c7ff', '#4a1a86', FAR, NEAR, 'Qui peut faire des études sans déménager.'),
  green: tint('Parcs', '#cdeebb', '#2b8a1e', FAR, NEAR, 'Qui a un coin de verdure près de chez soi.'),
  leisure: tint('Loisirs', '#ffcdf3', '#c21fa3', FAR, NEAR, 'Qui peut sortir près de chez soi.'),
  transit: tint('Bus', '#b4eef0', '#00868c', FAR, NEAR, 'Qui a un arrêt à distance de marche.'),
  faith: tint('Spirituel', '#ead9c4', '#8a5a2b', FAR, NEAR, 'Qui a un lieu de culte près de chez soi.'),
};
/** Colour of a cell worth `v`, from 0 to 1, with how much of the ground it hides. */
export function shade(id: string, v: number): [number, number, number, number] {
  const { from, to } = TINTS[id],
    k = Math.min(1, Math.max(0, v)) ** 0.85;
  return [...(from.map((a, c) => a + (to[c] - a) * k) as Rgb), 120 + 95 * k];
}

/**
 * Painted names of shops: a sheet of invented names, each in a hand of its own, drawn once with the fonts of the game. The
 * card shrinks it by itself, so a name far away turns into a soft stripe and never into flickering dots. Read by `board`
 * in facade.ts.
 */
import * as T from 'three';

/** None of these exists. */
const NAMES =
  `Belorso|Miravelle|Tillou & Fils|Kobalt 12|Zéphyrine|Brindille|Oh Olmo|Safranelle|Pixelou|Fil d’Anouk|Chez Baptistin|Nonna Pia|Vinylica|Bijou Bijou|Romarine|Fjordane|Tempolino|Corallo|Opti’Koz|Daim & Dandy|Lilibelle|Gustave & Zoé|Atelier Nord|Moka Moka|Papyrus & Co|Pédalou|Marmelade|Tournesol|Pim Pam Pom|Sept Lieues|Azur 27|Colibri|Mistigri|Ginkgo|Panache|Malle Bleue|Ribambelle|Castor & Cie|Ondinette|Pommier|Volubile|Bergamote|Pistache|Kiosque 8|Minuit Douze|Tricotin|Sésame|Carambole|Boréale|Domino|Fanfare|Girouette|Jonquille|Luciole|Nectarine|Origan|Quenouille|Rosalba|Tangerine|Verveine|Aldémar|Bricobel|Sofanelle|Trotti`.split(
    '|',
  );
/** Columns and rows of the sheet, and size of a place in it, in dots. */
export const SHEET = { across: 4, down: 16, wide: 256, high: 32 } as const;
const HANDS: ((name: string) => [font: string, text: string, spacing: number])[] = [
  (n) => ['700 23px "Bricolage Grotesque Variable", sans-serif', n, 0.5],
  (n) => ['italic 700 23px Georgia, serif', n, 0.5],
  (n) => ['700 19px "Figtree Variable", sans-serif', n.toUpperCase(), 4],
  (n) => ['700 22px Georgia, serif', n, 1],
  (n) => ['800 20px "Bricolage Grotesque Variable", sans-serif', n.toUpperCase(), 1.5],
];
let made: T.Texture | null = null;
/** The sheet: white on black. Outside a browser it stays blank. */
export function sheet(): T.Texture {
  if (made) return made;
  if (typeof document === 'undefined') {
    made = new T.DataTexture(new Uint8Array(4), 1, 1);
    return made;
  }
  const c = document.createElement('canvas'),
    { across, down, wide, high } = SHEET;
  c.width = across * wide;
  c.height = down * high;
  const t = new T.CanvasTexture(c),
    g = c.getContext('2d');
  t.anisotropy = 8;
  const draw = () => {
    if (!g) return;
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < across * down; i++) {
      const [font, text, spacing] = HANDS[(i * 7 + ((i / 5) | 0)) % HANDS.length](NAMES[i % NAMES.length]);
      g.font = font;
      g.letterSpacing = `${spacing}px`;
      // Never into the next place.
      g.fillText(text, ((i % across) + 0.5) * wide, (((i / across) | 0) + 0.54) * high, wide - 24);
    }
    t.needsUpdate = true;
  };
  draw();
  // The fonts of the game may arrive after the first picture.
  Promise.all(HANDS.map((h) => document.fonts?.load(h('A')[0]))).then(draw, draw);
  made = t;
  return t;
}

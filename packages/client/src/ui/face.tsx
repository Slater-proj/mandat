/** Portraits: every inhabitant has a face, drawn from their number. Same person, same face, on every screen. */
import type { Feeling } from '@mandat/shared';
import type { ComponentChildren } from 'preact';
import { S } from '../state.ts';
import { likeness } from './portrait.ts';

const SKIN = ['#f8dcc6', '#f3cbab', '#e8b792', '#d9a176', '#c58a5e', '#a86f48', '#85543a', '#653d29'],
  HAIR = ['#17161a', '#2a201c', '#4a3324', '#6b4529', '#8f6236', '#b98d4e', '#d8b878', '#94431f', '#b8622e'],
  GREY = ['#c9ccd0', '#a7abb1', '#e8e8e4', '#8f939a'],
  IRIS = ['#4a2f1c', '#6b4424', '#7a6a2c', '#4f7345', '#4a7a9c', '#5d6c78', '#36241a'],
  CLOTH = [
    '#2f5fa8',
    '#b5473c',
    '#3f7f5c',
    '#d79a2b',
    '#6a4a86',
    '#3a4452',
    '#c96f8c',
    '#4f8f9c',
    '#8a5a3c',
    '#5b6b2f',
    '#23314f',
    '#d9d4c6',
  ],
  BACK = ['#dfe8f5', '#f3e6cf', '#e0eee3', '#f1dfe0', '#e6e2f1', '#d6e6ea', '#f0ead9'],
  LIP = ['#b0564e', '#c4685c', '#9c4a44', '#c03f4a', '#8a3f3a'];
/** Independent draws from one number. */
const draw = (id: number) => {
  let s = (id * 2654435761) % 2147483647 || 1;
  for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const pick = <T,>(l: readonly T[], r: number) => l[Math.min(l.length - 1, Math.floor(l.length * r))];
/** Blend of two colours: every shade of a face comes from its own skin or hair, never from plain grey. */
const mix = (a: string, b: string, t: number) => {
  const n = (h: string, i: number) => Number.parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(n(a, i) * (1 - t) + n(b, i) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

/** Head outlines: oval, round, long, square, heart. `w` is half the width at the cheekbones, `y` the chin. */
const HEADS = [
  {
    w: 22,
    y: 71,
    d: (w: number, y: number) =>
      `M${50 - w} 40C${50 - w} 25 ${50 - w * 0.6} 18 50 18S${50 + w} 25 ${50 + w} 40C${50 + w} 58 ${50 + w * 0.5} ${y} 50 ${y}S${50 - w} 58 ${50 - w} 40Z`,
  },
  {
    w: 23.5,
    y: 69,
    d: (w: number, y: number) =>
      `M${50 - w} 42C${50 - w} 26 ${50 - w * 0.6} 18 50 18S${50 + w} 26 ${50 + w} 42C${50 + w} 60 ${50 + w * 0.62} ${y} 50 ${y}S${50 - w} 60 ${50 - w} 42Z`,
  },
  {
    w: 20.5,
    y: 74,
    d: (w: number, y: number) =>
      `M${50 - w} 39C${50 - w} 24 ${50 - w * 0.6} 17 50 17S${50 + w} 24 ${50 + w} 39C${50 + w} 60 ${50 + w * 0.5} ${y} 50 ${y}S${50 - w} 60 ${50 - w} 39Z`,
  },
  {
    w: 22.5,
    y: 71,
    d: (w: number, y: number) =>
      `M${50 - w} 40C${50 - w} 25 ${50 - w * 0.6} 18 50 18S${50 + w} 25 ${50 + w} 40C${50 + w} 54 ${50 + w * 0.9} 61 ${50 + w * 0.62} 66Q${50 + 6} ${y + 1} 50 ${y}Q44 ${y + 1} ${50 - w * 0.62} 66C${50 - w * 0.9} 61 ${50 - w} 54 ${50 - w} 40Z`,
  },
  {
    w: 23,
    y: 72,
    d: (w: number, y: number) =>
      `M${50 - w} 38C${50 - w} 24 ${50 - w * 0.6} 18 50 18S${50 + w} 24 ${50 + w} 38C${50 + w} 52 ${50 + w * 0.35} ${y} 50 ${y}S${50 - w} 52 ${50 - w} 38Z`,
  },
];
/** Hair seen behind the head, then the part that falls on the forehead. An empty string: nothing there. */
const LONG: [back: string, front: string][] = [
  [
    'M22 46C16 22 34 14 50 14s34 8 28 32c-1 12 4 22 2 34H20c-2-12 3-22 2-34Z',
    'M27 42C27 24 38 18 50 18s23 6 23 24c-6-2-10-7-13-13-7 7-20 11-33 13Z',
  ],
  [
    'M24 44C20 20 36 13 50 13s30 7 26 31c0 8 0 14-3 20H27c-3-6-3-12-3-20Z',
    'M27 40c0-16 10-23 23-23s23 7 23 23c-4-6-9-9-23-9s-19 3-23 9Z',
  ],
  [
    'M50 4c7 0 11 4 11 9 12 4 17 15 15 32H24c-2-17 3-28 15-32 0-5 4-9 11-9Z',
    'M27 43C26 24 37 17 51 17s23 8 22 26c-3-8-7-12-12-14-11 3-27 2-34 14Z',
  ],
  // Curls.
  [
    'M50 9c9-3 17 1 20 7 8 1 12 9 9 16 5 5 4 13-1 16 3 7-1 13-7 14H29c-6-1-10-7-7-14-5-3-6-11-1-16-3-7 1-15 9-16 3-6 11-10 20-7Z',
    'M27 41c-1-8 3-12 7-13 1-5 8-8 12-5 5-4 12-2 14 2 6 0 11 5 11 9 2 2 2 5 2 7-4-1-5-5-8-6-4 2-7-1-9-4-4 4-10 3-13 0-3 4-8 4-10 3-2 4-4 6-6 7Z',
  ],
  // A plait over the shoulder.
  [
    'M25 45C21 22 35 13 50 13s29 9 25 32c1 5 6 8 4 14 3 4 2 9-1 12 2 5 0 10-4 14-4-3-6-8-4-13-4-4-4-9-1-13L27 58c-2-4-2-8-2-13Z',
    'M27 42C26 25 36 18 48 18c14-1 26 7 25 24-4-9-12-15-24-18-5 9-13 14-22 18Z',
  ],
  // Short and swept.
  ['', 'M26 45c-3-19 8-29 25-29s26 11 23 29c-2-4-3-8-4-11-6 0-12-2-16-6-6 6-16 8-22 8-2 2-4 5-6 9Z'],
  // Afro.
  [
    'M50 5c20 0 32 14 31 30 0 14-9 24-14 26H33c-5-2-14-12-14-26C18 19 30 5 50 5Z',
    'M27 41c-1-13 9-19 23-19s24 6 23 19c-4-7-12-10-23-10s-19 3-23 10Z',
  ],
  // Straight bob with a fringe.
  [
    'M23 44C20 21 35 13 50 13s30 8 27 31l1 19c-6 2-8 1-10 0H32c-2 1-4 2-10 0Z',
    'M26 41c0-16 11-24 24-24s24 8 24 24l-3-4H29Z',
  ],
];
const SHORT: string[] = [
  'M27 41c-2-17 8-26 23-26s25 9 23 26c-3-4-4-9-6-12-8 2-24 2-34 0-3 3-4 8-6 12Z',
  'M27 40c-3-14 4-25 20-26 17-1 28 9 26 26-3-3-4-7-6-11-9-1-14-5-17-8-3 6-15 8-18 10-2 3-3 6-5 9Z',
  'M28 36c1-13 10-20 22-20s21 7 22 20c-4-6-11-9-22-9s-18 3-22 9Z',
  // Brushed up.
  'M27 41c-3-10 0-17 5-20 0-6 9-11 18-11 12 0 21 5 21 13 4 5 4 12 2 18-2-5-3-9-6-12-10 1-20 0-33-1-4 3-5 8-7 13Z',
  // Curls.
  'M27 41c-4-3-4-9-1-12-1-6 4-11 9-11 3-5 11-6 15-3 5-3 12-1 14 3 6 0 10 6 9 11 3 4 2 9 0 12-3-2-3-7-5-9-5 1-8-2-10-4-4 3-9 3-12 0-3 3-7 4-11 3-3 2-5 7-8 10Z',
  // Side parting.
  'M27 41C24 26 33 15 50 15c16 0 26 10 23 26-2-4-4-8-5-12-10 0-22-3-29-9 0 7-5 13-12 21Z',
  // Cropped very short.
  'M28 38c0-14 10-21 22-21s22 7 22 21c-2-5-3-8-6-10-5-3-10-4-16-4s-11 1-16 4c-3 2-4 5-6 10Z',
  // Thick and long on the neck.
  'M24 52c-4-24 5-38 26-38s30 14 26 38c-3-1-4-5-4-9-1-6-3-11-6-14-11 3-22 1-32 0-3 4-5 8-6 14 0 4-1 8-4 9Z',
];
const BEARD = [
  // Full, short, moustache, goatee, long.
  'M28 46c1 17 9 27 22 27s21-10 22-27c-3 7-6 10-10 10-3-3-8-3-12-3s-9 0-12 3c-4 0-7-3-10-10ZM43 61.5q7 5 14 0-7-2.5-14 0Z',
  'M29 50c2 14 9 22 21 22s19-8 21-22c-2 7-5 10-9 10-3-3-8-3-12-3s-9 0-12 3c-4 0-7-3-9-10ZM43 61.5q7 5 14 0-7-2.5-14 0Z',
  'M40 58.5c3-3.5 7-3.5 10-1.6 3-1.9 7-1.9 10 1.6-3 1-7 .6-10-.4-3 1-7 1.4-10 .4Z',
  'M43 64c0 7 3 10 7 10s7-3 7-10c-3 2.5-11 2.5-14 0ZM41 58.5c3-3 6-3 9-1.4 3-1.6 6-1.6 9 1.4-6 .6-12 .6-18 0Z',
  'M28 46c-1 22 8 40 22 42 14-2 23-20 22-42-3 7-6 10-10 10-3-3-8-3-12-3s-9 0-12 3c-4 0-7-3-10-10ZM43 61.5q7 5 14 0-7-2.5-14 0Z',
];

/** How each emotion pulls a face. `inner`: inner end of the brows, up when positive. `open`: opening of the eyes. */
const LOOKS: Record<
  Feeling,
  {
    mouth: number;
    inner: number;
    lift: number;
    open: number;
    blush: number;
    shape?: 'o' | 'teeth';
    mark?: 'tear' | 'sweat' | 'frown' | 'rings' | 'green';
  }
> = {
  calm: { mouth: 0.8, inner: 0, lift: 0, open: 1, blush: 0 },
  joy: { mouth: 6.8, inner: 0.4, lift: 1.4, open: 0.94, blush: 0.22 },
  proud: { mouth: 3.4, inner: -0.6, lift: 1.5, open: 0.84, blush: 0.06 },
  love: { mouth: 5, inner: 1, lift: 1.2, open: 1.06, blush: 0.42 },
  sad: { mouth: -5, inner: 3.2, lift: -0.2, open: 0.76, blush: 0, mark: 'tear' },
  rage: { mouth: -4, inner: -3.6, lift: -1.4, open: 0.92, blush: 0.36, shape: 'teeth', mark: 'frown' },
  fear: { mouth: -2, inner: 2.8, lift: 2.4, open: 1.34, blush: 0, shape: 'o', mark: 'sweat' },
  worry: { mouth: -2.6, inner: 2.4, lift: 0.7, open: 1.04, blush: 0, mark: 'sweat' },
  tired: { mouth: -1.2, inner: 0.9, lift: -0.4, open: 0.52, blush: 0, mark: 'rings' },
  sick: { mouth: -3.2, inner: 1.6, lift: 0, open: 0.66, blush: 0, mark: 'green' },
  bored: { mouth: -0.8, inner: 0, lift: -0.8, open: 0.64, blush: 0 },
};

export function Face({
  id,
  sex,
  age = 40,
  mood = 60,
  feel,
  size = 84,
  name,
}: {
  id: number;
  sex: number;
  age?: number;
  mood?: number;
  /** Emotion shown. Without it, the mood alone draws the mouth. */
  feel?: Feeling;
  size?: number;
  name?: string;
}) {
  // Residents look like themselves in the street; the rest of the face is drawn from their number.
  const like = likeness(id, S.looks.get(id)),
    r = draw(id),
    any = pick(SKIN, r()),
    skin = like?.skin ?? any,
    dark = like ? Number.parseInt(skin.slice(3, 5), 16) < 125 : SKIN.indexOf(any) > 4,
    tress = pick(dark ? HAIR.slice(0, 3) : HAIR, r()),
    young = like?.hair ?? tress,
    white = r() * 26 + 48,
    // Hair turns grey over a few years, not overnight.
    grey = like?.grey ? 0 : Math.max(0, Math.min(like ? 0.5 : 1, (age - white) / 9)),
    hair = mix(young, pick(GREY, r()), grey),
    [c1, c2] = [pick(CLOTH, r()), pick(CLOTH, r())],
    cloth = like?.cloth ?? c1,
    second = like && (like.hat !== 'none' || like.veil) ? like.second : c2,
    cut = r(),
    head = pick(HEADS, r()),
    child = age < 14,
    W = head.w + (r() - 0.5) * 2 + (child ? 1.2 : 0),
    chin = head.y + (r() - 0.5) * 2 - (child ? 5 : 0),
    bald = !sex && age > 34 && r() < 0.12 + age * 0.004,
    beard = !sex && age > 21 && (like ? like.beard : r() < 0.46) ? pick(BEARD, r()) : '',
    glasses = r() < (age > 50 ? 0.5 : 0.2) ? 1 + Math.floor(r() * 3) : 0,
    collar = r(),
    // The same collar as their clothes: a tie with the suit, stripes on the jersey.
    wear = !like
      ? collar
      : like.collar === 'tie'
        ? 0.1
        : like.collar === 'stripes'
          ? 0.7
          : 0.2 + collar * 0.68 + (collar > 0.61 ? 0.12 : 0),
    apart = 9 + r() * 2.6,
    big = (child ? 1.22 : 1) * (0.88 + r() * 0.26),
    tilt = (r() - 0.5) * 2.4,
    iris = pick(dark ? [IRIS[0], IRIS[6], IRIS[1]] : IRIS, r()),
    nose = r(),
    noseW = 2 + r() * 2.2,
    lip = sex && r() < 0.5 ? pick(LIP, r()) : mix(skin, '#8c3a34', 0.42),
    full = 1 + r() * 1.6,
    brow = 1.5 + r() * (sex ? 0.9 : 1.9),
    hat = r(),
    mark = r(),
    ring = r() < (sex ? 0.45 : 0.08),
    back = pick(BACK, r()),
    shade = mix(skin, '#5a2b1c', 0.24),
    light = mix(skin, '#ffffff', 0.28),
    // The corners of the mouth, the brows and the lids follow the mood.
    look = LOOKS[feel ?? 'calm'],
    m = feel && feel !== 'calm' ? look.mouth : (Math.max(0, Math.min(100, mood)) - 48) * 0.13,
    ey = 45,
    my = chin - 11,
    ny = 45 + (my - 45) * 0.56,
    veil = like ? like.veil : !!sex && age > 14 && hat < 0.07,
    // Cap, woollen hat or beret.
    cap = !like ? hat : like.hat === 'none' ? 1 : like.hat === 'beanie' ? 0.12 : 0.08,
    capped = !veil && cap < 0.17,
    // Under a cap or a scarf, no topknot.
    [behind, fringe] = sex
      ? pick(like ? like.cuts.map((i) => LONG[i]) : LONG, cut)
      : ['', pick(like ? like.cuts.map((i) => SHORT[i]) : SHORT, cut)],
    g = `g${id}-${size}`,
    eye = (s: number) => {
      const x = 50 + s * apart,
        open = 2.9 * big * (age > 68 ? 0.85 : 1) * look.open;
      return (
        <g transform={`rotate(${s * tilt} ${x} ${ey})`}>
          <path
            d={`M${x - 4.6 * big} ${ey + 0.4}Q${x} ${ey - open * 1.55} ${x + 4.6 * big} ${ey + 0.4}Q${x} ${ey + open * 1.05} ${x - 4.6 * big} ${ey + 0.4}Z`}
            fill="#fbf8f3"
          />
          <circle cx={x} cy={ey - 0.1} r={2.35 * big} fill={iris} />
          <circle cx={x} cy={ey - 0.1} r={1.15 * big} fill="#15110f" />
          <circle cx={x + 0.9} cy={ey - 1.1} r={0.65 * big} fill="#fff" />
          <path
            d={`M${x - 4.8 * big} ${ey + 0.5}Q${x} ${ey - open * 1.65} ${x + 4.8 * big} ${ey + 0.5}`}
            stroke={sex ? '#1d1614' : mix(shade, '#1d1614', 0.6)}
            stroke-width={sex ? 1.5 : 1.1}
            fill="none"
            stroke-linecap="round"
          />
          {/* Lowered lids of the tired and the sad: a fold of skin over the eye. */}
          {look.open < 0.8 && (
            <path
              d={`M${x - 4.8 * big} ${ey - 0.6}Q${x} ${ey - 5.6 * big} ${x + 4.8 * big} ${ey - 0.6}Q${x} ${ey - open * 1.5} ${x - 4.8 * big} ${ey - 0.6}Z`}
              fill={mix(skin, shade, 0.45)}
            />
          )}
          {age > 45 && (
            <path
              d={`M${x - 3.6} ${ey + 4.4}q3.6 1.8 7 0`}
              stroke={shade}
              stroke-width="0.8"
              fill="none"
              opacity={Math.min(1, (age - 45) / 25)}
            />
          )}
          <path
            d={`M${x - s * 5.2} ${ey - 6.2 - look.inner - look.lift}Q${x + s} ${ey - 9 - look.lift - look.inner * 0.3} ${x + s * 5.6} ${ey - 6 - look.lift * 0.6 + look.inner * 0.35}`}
            stroke={mix(hair, '#1a1412', 0.25)}
            stroke-width={brow}
            fill="none"
            stroke-linecap="round"
          />
        </g>
      );
    };
  let outfit: ComponentChildren;
  if (wear < 0.2)
    // Shirt collar and tie.
    outfit = (
      <>
        <path d="M39 77l11 11 11-11 5 3-16 17-16-17Z" fill="#fff" />
        <path d="M47.5 88l2.5-2 2.5 2 1.5 14h-8Z" fill={second} />
      </>
    );
  else if (wear < 0.36) outfit = <path d="M39 77l11 11 11-11 5 3-16 17-16-17Z" fill={mix(second, '#ffffff', 0.55)} />;
  else if (wear < 0.5)
    outfit = <path d="M37 78c4 8 22 8 26 0l3 2c-4 12-28 12-32 0Z" fill={mix(cloth, '#ffffff', 0.4)} />;
  else if (wear < 0.62)
    // Roll neck.
    outfit = <path d="M40 72c5 5 15 5 20 0l1 9c-6 5-16 5-22 0Z" fill={mix(cloth, '#000000', 0.12)} />;
  else if (wear < 0.74)
    // Stripes.
    outfit = [84, 90, 96].map((y) => (
      <path key={y} d={`M12 ${y + 3}q38-9 76 0`} stroke="#fff" stroke-width="2.2" fill="none" opacity="0.75" />
    ));
  else if (wear < 0.84)
    // Scarf.
    outfit = <path d="M36 74c6 7 22 7 28 0l5 6c-4 7-12 9-19 9l4 13-9 1-2-14c-6-1-11-4-13-9Z" fill={second} />;
  else if (wear < 0.92)
    // Hood behind the neck.
    outfit = <path d="M34 80c2-6 6-6 7-4 4 6 14 6 18 0 1-2 5-2 7 4-6 9-26 9-32 0Z" fill={mix(cloth, '#000000', 0.2)} />;
  return (
    <svg
      class="face"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={name ? `Portrait de ${name}` : 'Portrait'}
    >
      <defs>
        <radialGradient id={g} cx="0.42" cy="0.38" r="0.75">
          <stop offset="0" stop-color={light} />
          <stop offset="0.55" stop-color={skin} />
          <stop offset="1" stop-color={shade} />
        </radialGradient>
        <linearGradient id={`${g}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={mix(hair, '#ffffff', 0.2)} />
          <stop offset="0.5" stop-color={hair} />
          <stop offset="1" stop-color={mix(hair, '#000000', 0.25)} />
        </linearGradient>
        <clipPath id={`${g}c`}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="50" fill={back} />
      <g clip-path={`url(#${g}c)`}>
        {behind && !veil && <path d={behind} fill={`url(#${g}h)`} />}
        {veil && <path d="M20 88C14 40 26 10 50 10s36 30 30 78Z" fill={mix(second, '#000000', 0.18)} />}
        <path
          d={child ? 'M20 104c0-17 12-25 30-25s30 8 30 25Z' : 'M14 104c0-19 14-27 36-27s36 8 36 27Z'}
          fill={cloth}
        />
        <path d="M14 104c0-19 14-27 36-27 4 0 8 .3 11 .8-16 3-24 10-24 26Z" fill="#fff" opacity="0.08" />
        <path d="M41.5 60h17v16.5c0 6-17 6-17 0Z" fill={mix(skin, shade, 0.35)} />
        <path d="M41.5 67c5 6 12 6 17 0v5c-5 5-12 5-17 0Z" fill={shade} opacity="0.55" />
        {outfit}
        {!veil && (
          <>
            <ellipse cx={50 - W} cy="47" rx="3.6" ry="5" fill={mix(skin, shade, 0.3)} />
            <ellipse cx={50 + W} cy="47" rx="3.6" ry="5" fill={mix(skin, shade, 0.3)} />
            {ring && (
              <g fill="#e2b84a">
                <circle cx={50 - W - 0.6} cy="53" r="1.5" />
                <circle cx={50 + W + 0.6} cy="53" r="1.5" />
              </g>
            )}
          </>
        )}
        <path d={head.d(W, chin)} fill={`url(#${g})`} />
        <g fill={mix(skin, '#d4503e', 0.4)} opacity={(sex || child ? 0.34 : 0.18) + look.blush}>
          <ellipse cx={50 - W * 0.6} cy={ny + 2} rx="4.6" ry="3" />
          <ellipse cx={50 + W * 0.6} cy={ny + 2} rx="4.6" ry="3" />
        </g>
        {mark < 0.13 && !dark && (
          <g fill={mix(skin, '#8a4a24', 0.5)}>
            {[-9, -6.5, -4, 4, 6.5, 9, -7.5, 7.5, 0].map((x, i) => (
              <circle key={x} cx={50 + x} cy={ny - 1.5 + (i % 3) * 1.3} r="0.55" />
            ))}
          </g>
        )}
        {mark > 0.93 && <circle cx={50 + W * 0.42} cy={my - 2} r="0.9" fill={mix(skin, '#2a1712', 0.8)} />}
        {mark > 0.87 && mark < 0.9 && <path d={`M${50 + W * 0.5} ${ny - 4}l3 8`} stroke={light} stroke-width="1.2" />}
        {age > 48 && (
          <g
            stroke={shade}
            stroke-width="1"
            fill="none"
            stroke-linecap="round"
            opacity={Math.min(0.95, (age - 44) / 32)}
          >
            <path d={`M42 ${ny + 1}q-3.5 3-3 7M58 ${ny + 1}q3.5 3 3 7`} />
            <path d="M40 30q10-2.5 20 0M42 26.5q8-2 16 0" />
            <path
              d={`M${50 - W + 3} 43.5l-2.5-1.6M${50 - W + 3} 46l-3 .4M${50 + W - 3} 43.5l2.5-1.6M${50 + W - 3} 46l3 .4`}
            />
          </g>
        )}
        {beard && <path d={beard} fill={`url(#${g}h)`} fill-rule="evenodd" opacity={age < 26 ? 0.75 : 0.96} />}
        {!sex && !beard && age > 20 && mark > 0.5 && (
          <path d={BEARD[0]} fill={young} fill-rule="evenodd" opacity="0.14" />
        )}
        {eye(-1)}
        {eye(1)}
        {/* Nose: bridge, wings and a touch of light. */}
        <path
          d={
            nose < 0.34
              ? `M50 ${ey + 2}l${-noseW} ${ny - ey + 0.5}q${noseW} 2.4 ${noseW * 2} 0`
              : nose < 0.67
                ? `M${50 - noseW - 0.6} ${ny + 1}q-.6 2.2 1.6 1.8 ${noseW - 1} 1.6 ${noseW * 2 - 2} 0 2.2.4 1.6-1.8`
                : `M51 ${ey}q-1.5 ${(ny - ey) * 0.5} ${-noseW - 1} ${ny - ey + 1.6}q2 1.8 ${noseW + 3} .8`
          }
          stroke={shade}
          stroke-width="1.5"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <ellipse cx="50.6" cy={ny - 1.5} rx="1.1" ry="2" fill={light} opacity="0.7" />
        {/* Mouth: open smile when life is good. */}
        {look.shape === 'o' ? (
          <ellipse cx="50" cy={my + 0.4} rx="3.4" ry="4.4" fill="#5a1a1a" stroke={lip} stroke-width={full} />
        ) : look.shape === 'teeth' ? (
          <>
            <path
              d={`M42.5 ${my + 2.4}q7.5 -6.4 15 0q-1 2.6 -7.5 2.2t-7.5 -2.2Z`}
              fill="#fff"
              stroke={lip}
              stroke-width={full}
            />
            <path d={`M46.6 ${my - 0.2}v4M50 ${my - 0.8}v5M53.4 ${my - 0.2}v4`} stroke="#b9a9a0" stroke-width="0.6" />
          </>
        ) : m > 4.2 ? (
          <>
            <path d={`M42.5 ${my - 1.6}q7.5 ${m * 1.5} 15 0q-7.5 1.6-15 0Z`} fill="#6d1f1f" />
            <path d={`M43.6 ${my - 1.2}q6.4 ${m * 0.62} 12.8 0q-6.4 1.3-12.8 0Z`} fill="#fff" />
            <path
              d={`M42.5 ${my - 1.6}q7.5 ${m * 1.5} 15 0`}
              stroke={lip}
              stroke-width={full}
              fill="none"
              stroke-linecap="round"
            />
          </>
        ) : (
          <>
            <path
              d={`M43 ${my - m * 0.4}q3.5 ${-full + m * 0.5} 7 ${m * 0.62 - 0.2}q3.5 ${-full - m * 0.12} 7 ${-m * 0.62 + 0.2}q-7 ${m * 1.4 + full * 2} -14 0Z`}
              fill={lip}
            />
            <path
              d={`M43 ${my - m * 0.4}q7 ${m * 1.4} 14 0`}
              stroke={mix(lip, '#2a0f0d', 0.55)}
              stroke-width="1.1"
              fill="none"
              stroke-linecap="round"
            />
          </>
        )}
        {look.mark === 'tear' && (
          <path
            d={`M${50 - apart - 1} ${ey + 5}q-2.6 5 0 6.4 2.6-1.4 0-6.4Z`}
            fill="#8fd0f5"
            stroke="#fff"
            stroke-width="0.5"
          />
        )}
        {look.mark === 'sweat' && (
          <path d={`M${50 + W - 4} 31q-3 5.4 0 7 3-1.6 0-7Z`} fill="#9fd6f2" stroke="#fff" stroke-width="0.5" />
        )}
        {look.mark === 'frown' && (
          <path
            d={`M48.4 ${ey - 9}l.8 4M51.6 ${ey - 9}l-.8 4`}
            stroke={shade}
            stroke-width="1.1"
            stroke-linecap="round"
          />
        )}
        {look.mark === 'rings' && (
          <path
            d={`M${50 - apart - 4} ${ey + 4}q4 3.4 8 0M${50 + apart - 4} ${ey + 4}q4 3.4 8 0`}
            stroke="#6b4a66"
            stroke-width="1.5"
            fill="none"
            opacity="0.45"
          />
        )}
        {look.mark === 'green' && <path d={head.d(W, chin)} fill="#7fae5a" opacity="0.22" />}
        {veil ? (
          <path
            d={`M22 62C18 24 32 13 50 13s32 11 28 49c-2 16-14 24-28 24S24 78 22 62ZM${50 - W + 1} 44c0 17 9 ${chin - 44} ${W - 1} ${chin - 43}s${W - 1}-${chin - 60} ${W - 1}-${chin - 43}C${50 + W - 1} 28 60 22 50 22S${50 - W + 1} 28 ${50 - W + 1} 44Z`}
            fill={second}
            fill-rule="evenodd"
          />
        ) : bald ? (
          <path d="M27 48c-2-7 0-13 3-16 0 6 0 11-3 16ZM73 48c2-7 0-13-3-16 0 6 0 11 3 16Z" fill={`url(#${g}h)`} />
        ) : (
          <path
            d={fringe}
            fill={`url(#${g}h)`}
            stroke={behind ? mix(hair, '#ffffff', 0.12) : 'none'}
            stroke-width="2.6"
            stroke-linejoin="round"
          />
        )}
        {capped &&
          (cap < 0.1 ? (
            // Cap.
            <>
              <path d="M26 34C26 18 36 11 50 11s24 7 24 23Z" fill={second} />
              <path
                d="M24 35c8-5 44-5 52 0 1 3-1 4-3 4-12-4-34-4-46 0-2 0-4-1-3-4Z"
                fill={mix(second, '#000000', 0.25)}
              />
            </>
          ) : cap < 0.135 ? (
            // Woollen hat.
            <>
              <path d="M26 33C25 14 36 8 50 8s25 6 24 25Z" fill={second} />
              <path d="M24 31c14-4 38-4 52 0v6c-14-4-38-4-52 0Z" fill={mix(second, '#ffffff', 0.28)} />
              <circle cx="50" cy="7" r="4" fill={mix(second, '#ffffff', 0.5)} />
            </>
          ) : (
            // Beret.
            <path
              d="M25 31c-6-12 8-21 27-20 17 1 28 10 24 18-3 4-9 3-14 2-13-3-26-3-37 0Z"
              fill={mix(second, '#000000', 0.1)}
            />
          ))}
        {glasses > 0 && (
          <g stroke={glasses === 3 ? '#b08a3c' : '#262b38'} stroke-width={glasses === 1 ? 1.9 : 1.2} fill="#ffffff2e">
            {[-1, 1].map((s) =>
              glasses === 2 ? (
                <rect key={s} x={50 + s * apart - 7} y={ey - 4.8} width="14" height="10" rx="2.5" />
              ) : (
                <circle key={s} cx={50 + s * apart} cy={ey + 0.3} r={glasses === 3 ? 6.4 : 7} />
              ),
            )}
            <path
              d={`M${50 - apart + 6.8} ${ey - 0.6}q${apart - 6.8}-2.4 ${(apart - 6.8) * 2} 0M${50 - apart - 7} ${ey - 1}L${50 - W} ${ey}M${50 + apart + 7} ${ey - 1}L${50 + W} ${ey}`}
              fill="none"
            />
          </g>
        )}
      </g>
    </svg>
  );
}
